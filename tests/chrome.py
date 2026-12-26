"""Drives Google Chrome over its debugging protocol using only the standard library."""
import base64, json, os, socket, struct, subprocess, tempfile, threading, time, urllib.request
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

class Page:
    def __init__(self, width=1280, height=800, mobile=False):
        self.server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=ROOT))
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.url = f'http://localhost:{self.server.server_port}/'
        self.tmp = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.proc = subprocess.Popen(['google-chrome-stable', '--headless=new', '--remote-debugging-port=0', '--no-first-run',
            f'--user-data-dir={self.tmp.name}', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', 'about:blank'],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        port_file = Path(self.tmp.name, 'DevToolsActivePort')
        for _ in range(100):
            if port_file.exists() and port_file.read_text().count('\n'): break
            time.sleep(.1)
        port = int(port_file.read_text().split()[0])
        tab = next(t for t in json.load(urllib.request.urlopen(f'http://127.0.0.1:{port}/json')) if t['type'] == 'page')
        self.sock = socket.create_connection(('127.0.0.1', port), timeout=60)
        self.sock.sendall((f"GET {tab['webSocketDebuggerUrl'].split(str(port))[1]} HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nUpgrade: websocket\r\n"
            f"Connection: Upgrade\r\nSec-WebSocket-Key: {base64.b64encode(os.urandom(16)).decode()}\r\nSec-WebSocket-Version: 13\r\n\r\n").encode())
        self.buf = b''
        while b'\r\n\r\n' not in self.buf: self.buf += self.sock.recv(4096)
        self.buf = self.buf.split(b'\r\n\r\n', 1)[1]
        self.n, self.log = 0, []
        for d in ('Page', 'Runtime', 'DOM', 'Log', 'Network'): self.send(f'{d}.enable')
        self.send('Emulation.setDeviceMetricsOverride', width=width, height=height, deviceScaleFactor=1, mobile=mobile)
        if mobile: self.send('Emulation.setTouchEmulationEnabled', enabled=True)

    def _take(self, n):
        while len(self.buf) < n:
            more = self.sock.recv(1 << 20)
            if not more: raise ConnectionError('Chrome closed')
            self.buf += more
        out, self.buf = self.buf[:n], self.buf[n:]
        return out

    def _read(self):
        data = b''
        while True:
            a, b = self._take(2); size = b & 127
            if size == 126: size = struct.unpack('>H', self._take(2))[0]
            elif size == 127: size = struct.unpack('>Q', self._take(8))[0]
            data += self._take(size)
            if a & 128: return json.loads(data)

    def send(self, method, **params):
        self.n += 1
        raw, mask = json.dumps({'id': self.n, 'method': method, 'params': params}).encode(), os.urandom(4)
        size = len(raw)
        head = bytes([129, 128 | size]) if size < 126 else bytes([129, 254]) + struct.pack('>H', size) if size < 65536 else bytes([129, 255]) + struct.pack('>Q', size)
        self.sock.sendall(head + mask + bytes(c ^ mask[i & 3] for i, c in enumerate(raw)))
        while True:
            m = self._read()
            if m.get('id') == self.n:
                if 'error' in m: raise RuntimeError(m['error'])
                return m['result']
            if m.get('method') == 'Runtime.exceptionThrown':
                d = m['params']['exceptionDetails']; self.log.append('EXCEPTION ' + d.get('exception', {}).get('description', d['text']))
            elif m.get('method') == 'Runtime.consoleAPICalled' and m['params']['type'] in ('error', 'warning'):
                self.log.append('CONSOLE ' + ' '.join(str(a.get('value', a.get('description'))) for a in m['params']['args']))
            elif m.get('method') == 'Page.javascriptDialogOpening':
                raw = json.dumps({'id': 10**9, 'method': 'Page.handleJavaScriptDialog', 'params': {'accept': True}}).encode()
                self.sock.sendall(bytes([129, 128 | len(raw)]) + b'\0\0\0\0' + raw if len(raw) < 126 else bytes([129, 254]) + struct.pack('>H', len(raw)) + b'\0\0\0\0' + raw)

    def js(self, code):
        r = self.send('Runtime.evaluate', expression=f'(async()=>{{{code}}})()', awaitPromise=True, returnByValue=True)
        if 'exceptionDetails' in r: raise RuntimeError(r['exceptionDetails'].get('exception', {}).get('description'))
        return r['result'].get('value')

    def wait(self, cond, seconds=20):
        end = time.time() + seconds
        while time.time() < end:
            try:
                if self.js(f'try{{return !!({cond})}}catch{{return false}}'): return  # not on screen yet
            except RuntimeError as e:
                if 'navigated' not in str(e): raise  # the page was just reloading
            time.sleep(.1)
        raise AssertionError(f'never happened: {cond}\n{self.log}\n' + str(self.js('return document.body.innerText.slice(0,500)')))

    def open(self, path=''):
        self.send('Page.navigate', url=self.url + path); time.sleep(.3)

    def click(self, text, within='body'):
        """Really clicks the visible button that says `text`, so covered buttons are caught."""
        find = f'''[...document.querySelectorAll({json.dumps(within)}+' :is(button,label,a)')].find(b=>(b.innerText.trim()+' '+(b.ariaLabel||'')).includes({json.dumps(text)})&&b.checkVisibility({{visibilityProperty:true}}))'''
        self.wait(find)
        for _ in range(20):  # the page may still be scrolling; a button that stays covered fails
            x, y, ok = self.js(f'''const b={find};b.scrollIntoView({{block:'center',behavior:'instant'}});await Promise.all(document.getAnimations().filter(a=>a.effect.target.contains(b)).map(a=>a.finished.catch(()=>0)));let was='';for(let i=0;i<60;i++){{const q=b.getBoundingClientRect(),now=q.x+','+q.y;if(now===was)break;was=now;await new Promise(r=>setTimeout(r,50))}}
              const r=b.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2,t=document.elementFromPoint(x,y);return [x,y,b.contains(t)]''')
            if ok: break
            time.sleep(.1)
        assert ok, f'"{text}" is covered by something'
        self.tap(x, y)

    def tap(self, x, y):
        for t in ('mousePressed', 'mouseReleased'):
            self.send('Input.dispatchMouseEvent', type=t, x=x, y=y, button='left', clickCount=1)

    def tap_map(self, lng, lat):
        x, y = self.js(f"const p=safarnamaMap.project([{lng},{lat}]),r=safarnamaMap.getContainer().getBoundingClientRect();return [p.x+r.x,p.y+r.y]")
        self.tap(x, y)

    def type(self, selector, text):
        self.wait(f'document.querySelector({json.dumps(selector)})')
        self.js(f"document.querySelector({json.dumps(selector)}).focus()"); self.send('Input.insertText', text=text)

    def files(self, selector, *paths):
        self.wait(f'document.querySelector({json.dumps(selector)})')
        root = self.send('DOM.getDocument')['root']['nodeId']
        node = self.send('DOM.querySelector', nodeId=root, selector=selector)['nodeId']
        self.send('DOM.setFileInputFiles', nodeId=node, files=[str(p) for p in paths])

    def shot(self, path):
        Path(path).write_bytes(base64.b64decode(self.send('Page.captureScreenshot')['data']))

    def idle(self):
        self.js('await Promise.race([new Promise(r=>safarnamaMap.loaded()&&!safarnamaMap.isMoving()?r():safarnamaMap.once("idle",r)),new Promise(r=>setTimeout(r,8000))])')

    def close(self):
        self.proc.terminate(); self.proc.wait(10); self.server.shutdown(); self.tmp.cleanup()
