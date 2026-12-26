#!/usr/bin/env python3
"""End-to-end checks in a real, separate Chrome.  usage: tests/run.py [name ...]   (SHOTS=dir saves screenshots)
Each check has its own browser and server, and three run at a time."""
import os, struct, subprocess, sys, tempfile, time, traceback, base64, zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from chrome import Page

SHOTS = os.environ.get('SHOTS')
def shot(p, name, settle=0):
    if SHOTS: time.sleep(settle); p.idle(); p.shot(f'{SHOTS}/{name}.png')

SCENE = '''const c=document.createElement('canvas');c.width=1600;c.height=1200;const g=c.getContext('2d');
const s=g.createLinearGradient(0,0,0,800);s.addColorStop(0,'hsl(%d 60%% 45%%)');s.addColorStop(1,'#ffd9a0');g.fillStyle=s;g.fillRect(0,0,1600,1200);
g.fillStyle='#fff3c9';g.beginPath();g.arc(1100,480,110,0,7);g.fill();
[['#56798f',620,150],['#2f5870',760,110],['#183a4a',930,60]].forEach(([f,y,h],i)=>{g.fillStyle=f;g.beginPath();g.moveTo(0,1200);for(let x=0;x<=1600;x+=10)g.lineTo(x,y+Math.sin(x/(170-i*30)+i*2)*h+Math.sin(x/47)*h/5);g.lineTo(1600,1200);g.fill()});
return c.toDataURL('image/jpeg',.9).split(',')[1]'''

def exif(lat, lng, date):
    """A minimal camera header with position and date."""
    def dms(v):
        v = abs(v); d = int(v); m = int((v-d)*60); s = round(((v-d)*60-m)*6000)
        return struct.pack('<6I', d, 1, m, 1, s, 100)
    e = lambda tag, kind, n, val: struct.pack('<HHI', tag, kind, n) + val
    I = lambda x: struct.pack('<I', x)
    # header 8, main ifd 30 -> 38, exif ifd 18 -> 56, gps ifd 54 -> 110, data
    t = b'II*\0' + I(8)
    t += struct.pack('<H', 2) + e(0x8769, 4, 1, I(38)) + e(0x8825, 4, 1, I(56)) + I(0)
    t += struct.pack('<H', 1) + e(0x9003, 2, 20, I(110)) + I(0)
    t += struct.pack('<H', 4) + e(1, 2, 2, b'N\0\0\0') + e(2, 5, 3, I(130)) + e(3, 2, 2, b'E\0\0\0') + e(4, 5, 3, I(154)) + I(0)
    t += date.encode() + b'\0' + dms(lat) + dms(lng)
    body = b'Exif\0\0' + t
    return b'\xff\xe1' + struct.pack('>H', len(body) + 2) + body

def photo(p, d, name, hue, info=None):
    raw = base64.b64decode(p.js(SCENE % hue))
    f = Path(d, name); f.write_bytes(raw[:2] + (exif(*info) if info else b'') + raw[2:]); return f

def start(p, path=''):
    p.open(path); time.sleep(.3); p.js('return 1'); assert not any('SyntaxError' in l for l in p.log), p.log
    p.wait("document.querySelector('.view,.detail') && window.safarnamaMap", 30)

def put(p, *rows):
    """Adds memories straight to storage, then reloads."""
    p.js('''const {saveMany}=await import('/js/store.js');await saveMany(%s.map(([id,title,lat,lng,state,date])=>({id,title,lat,lng,state,date,place:title,story:'',tips:'',photos:[],created:1})))''' % __import__('json').dumps(rows))
    p.send('Page.reload'); time.sleep(.3); p.wait("document.querySelector('.tripcard')", 30)

def write(p):
    """Opens the page for writing about one place."""
    p.click('Add', '.tabs'); p.click('Write about one place'); p.wait("document.querySelector('.editor')")

def back(p):
    """From a story to the list of trips."""
    p.click('Back', '.detail'); p.click('Trips', '.trip'); p.wait("document.querySelector('.trips')")

KEPT = "document.querySelector('.kept')?.innerText==='Saved'"
def finish(p):
    """Leaves the writing page and closes the arrival card."""
    p.click('Finish my safarnama'); p.click('Read my safarnama'); p.wait("document.querySelector('.detail') && !document.querySelector('.arrival')")

text = 'document.body.innerText'

def write_and_reopen(p, d):
    start(p); p.idle()
    a = photo(p, d, 'lake.jpg', 210, (24.572, 73.679, '2024:11:03 06:30:00')); b = photo(p, d, 'fort.jpg', 340); c = photo(p, d, 'ghat.jpg', 30)
    write(p); shot(p, 'write1', .8); p.files('#photos', a, b, c)
    p.wait("document.querySelector('.write .board')?.innerText.toLowerCase().includes('pichola') && document.querySelector('.datebtn').innerText.includes('3 November 2024')")
    p.wait("document.querySelectorAll('.plates img').length===2 && " + KEPT); shot(p, 'write2', 1.2)
    p.type('#title', 'Sunrise on Lake Pichola'); p.type('#story', 'We took the first boat of the day.\n\nनमस्ते झील!'); p.click('The best thing I ate')
    p.wait("document.activeElement.id==='story' && document.activeElement.value.includes('झील!\\n\\nThe best thing')")
    p.click('Photo 2', '.write'); p.click('Write under this photo'); time.sleep(.2); p.wait("document.activeElement.classList.contains('slim')"); p.send('Input.insertText', text='The old fort.')  # between the two photos
    p.type('#tips', 'Go before 7 in the morning. The ghats are quiet then.'); p.wait(KEPT); shot(p, 'write3', .5)
    p.click('Finish my safarnama'); p.wait("document.querySelector('.arrival')?.innerText.includes('Rajasthan is now on your map')"); shot(p, 'arrival', 1.2)
    p.click('Read my safarnama'); p.wait("document.querySelector('.detail h1')?.textContent==='Sunrise on Lake Pichola'"); shot(p, 'detail', .5)
    assert p.js("return safarnamaMap.getFeatureState({source:'states',id:'Rajasthan'}).visited")
    p.click('Open photo 1'); p.wait("document.querySelector('.viewer img')?.naturalWidth===1600"); p.click('Close photo')
    p.send('Page.reload'); time.sleep(.5); p.wait("document.querySelector('.detail h1')", 30)
    p.wait("document.querySelectorAll('.plate img[src]').length===3 && document.querySelector('.detail').innerText.includes('नमस्ते')")
    order = "return [...document.querySelectorAll('.tale>.para,.tale>.plates')].map(e=>e.className.slice(0,3)).join()"; assert p.js(order) == 'par,par,par,pla,par,pla', p.js(order)
    # edit: change the title, use another photo as the main one, drop one, change the place
    p.click('Edit', '.detail'); p.wait("document.querySelector('.write')"); p.wait("document.querySelector('#title').value.includes('Pichola')"); p.type('#title', '!')
    was = p.js("return document.querySelector('.hero img').src"); p.click('Photo 2', '.write'); p.click('Make it the main photo'); p.wait(f"document.querySelector('.hero img[src]') && document.querySelector('.hero img').src!=='{was}'")
    p.click('Photo 3', '.write'); p.click('Remove photo'); p.wait("document.querySelectorAll('.plates img').length===1")
    p.click('Change place', '.write'); p.type('#place', 'udaipur'); p.click('Udaipur', '.found'); p.wait("document.querySelector('.write .board')?.innerText.toLowerCase().includes('udaipur')"); p.click('Done', '.topbar')
    p.wait("document.querySelector('.detail h1')?.textContent.includes('!') && document.querySelectorAll('.plate').length===2"); assert 'UDAIPUR' in p.js("return document.querySelector('.detail .board').innerText.toUpperCase()"); time.sleep(.4)
    count = "const {loadAll}=await import('/js/store.js');const d=await new Promise(r=>{const q=indexedDB.open('safarnama');q.onsuccess=()=>r(q.result)});const c=s=>new Promise(r=>{const q=d.transaction(s).objectStore(s).count();q.onsuccess=()=>r(q.result)});return [(await loadAll()).stops.length,await c('photos'),await c('thumbs')]"
    assert p.js(count) == [1, 2, 2], p.js(count)
    # putting it back undoes everything, even after it was saved, and leaves no photo behind
    p.click('Edit', '.detail'); p.type('#title', ' oops'); p.files('#photos', c); p.wait("document.querySelectorAll('.plates img').length===2 && " + KEPT); p.wait("(async()=>true)()"); p.click('Put it back')
    p.wait("document.querySelector('.detail h1')?.textContent==='Sunrise on Lake Pichola!'"); time.sleep(.4); assert p.js(count) == [1, 2, 2], p.js(count)
    # delete, undo
    p.click('Delete', '.detail'); p.click('Delete', '.ask'); p.wait("document.querySelector('.trips .empty')")
    p.click('Undo'); p.wait("document.querySelector('.tripcard img[src]')")

def search_and_point(p, d):
    start(p); p.idle(); write(p); p.wait("document.querySelector('#place')")
    for q, want in [('taj', 'Taj Mahal'), ('bangalore', 'Bengaluru'), ('banaras', 'Varanasi'), ('ooty', 'Udhagamandalam'), ('मुंबई', 'Mumbai'), ('pangong', 'Pangong Tso'), ('goa', 'Goa')]:
        p.js("const i=document.querySelector('#place');i.value='';i.dispatchEvent(new Event('input',{bubbles:true}))"); p.type('#place', q)
        p.wait(f"document.querySelector('.found')?.innerText.includes('{want}')")
        lefts = p.js("return [...document.querySelectorAll('.found b, .found span')].map((x) => Math.round(x.getBoundingClientRect().left))")
        assert len(set(lefts)) == 1, f'results not lined up: {lefts}'
    p.js("const i=document.querySelector('#place');i.value='';i.dispatchEvent(new Event('input',{bubbles:true}))")
    p.type('#place', 'zz'); p.click('Point to it on the map'); p.wait("document.querySelector('.banner')"); shot(p, 'pointing')
    p.tap_map(68, 20); p.wait(f"{text}.includes('outside India')")
    p.tap_map(77.58, 34.16); p.wait("document.querySelector('.write .board') && !document.querySelector('.where')")
    p.type('#title', 'Kept while pointing'); p.click('Change place', '.write'); p.tap_map(77.58, 34.16); p.wait("document.querySelector('.write .board') && !document.querySelector('.where')")  # no button needed beside the map
    assert p.js("return document.querySelector('#title').value") == 'Kept while pointing'
    # throwing it away asks first, and leaves nothing
    p.wait(KEPT); p.click('Throw this away'); p.click('Keep writing'); p.wait("!document.querySelector('.ask')"); p.click('Throw this away'); p.click('Throw away', '.ask'); p.wait("document.querySelector('.empty')")
    assert p.js("const {loadAll}=await import('/js/store.js');return (await loadAll()).stops.length") == 0
    # choosing a place and changing your mind saves nothing either
    write(p); p.type('#place', 'munnar'); p.click('Munnar', '.found'); p.wait("document.querySelector('.write')"); p.click('Trips', '.tabs'); p.wait("document.querySelector('.trips .empty')")

def villages(p, d):
    start(p); p.wait("document.querySelector('.empty')")
    find = "const {searchPlaces}=await import('/js/places.js');let r;await searchPlaces(%r,(l)=>r=l,new AbortController().signal);return r.map(x=>x.name+' / '+x.near+' / '+x.state)"
    for q, want in [('sainj', 'Himachal'), ('Shangarh', 'Himachal'), ('Connour', 'Coonoor'), ('jibhi', 'Himachal'), ('kasol', 'Himachal'), ('malana himachal', 'Himachal'), ('chitkul', 'Himachal'), ('tosh', 'Himachal'), ('landour', 'Uttarakhand')]:
        got = p.js(find % q); print('  ', q, '->', got[:4]); assert want in got[0], (q, got)
    p.click('Discover', '.tabs'); p.type('#explore', 'shangarh'); p.wait("document.querySelector('.found')?.innerText.includes('Himachal')"); shot(p, 'find', .5); p.click('Shangarh', '.found')
    p.wait("document.querySelector('.spot h2')?.innerText==='Shangarh'"); time.sleep(1.5); p.js("safarnamaMap.jumpTo({center:[77.37,31.75],zoom:11})"); p.idle(); time.sleep(.5)
    name, x, y = p.js("const f=safarnamaMap.queryRenderedFeatures({layers:['villages']}).map(f=>[f.properties['name:en']??f.properties['name:latin']??f.properties.name,safarnamaMap.project(f.geometry.coordinates)]).find(([,q])=>q.x>460&&q.x<780&&q.y>90&&q.y<650);const r=safarnamaMap.getContainer().getBoundingClientRect();return [f[0],f[1].x+r.x,f[1].y+r.y]")
    p.tap(x, y); p.wait(f"document.querySelector('.spot h2')?.innerText==={name!r}")

def places_and_states(p, d):
    start(p); p.wait("document.querySelector('.empty')", 30)
    bad = p.js('''const {describe}=await import('/js/places.js');const {FACTS}=await import('/js/facts.js');const d=await(await fetch('/data/places.json')).json();
      const out=[];for(const s of d.states)if(!FACTS[s])out.push('no facts '+s);if(Object.keys(FACTS).length!==36)out.push('count');
      for(const [la,ln,s] of [[34.6,73.9,'Jammu and Kashmir'],[35.3,79.5,'Ladakh'],[35.9,74.3,'Ladakh'],[28.6,77.2,'Delhi'],[30.74,76.78,'Chandigarh'],[11.93,79.83,'Puducherry'],[20.42,72.85,'Dadra and Nagar Haveli and Daman and Diu'],[10.57,72.64,'Lakshadweep'],[7.0,93.9,'Andaman and Nicobar Islands'],[27.6,91.9,'Arunachal Pradesh'],[31.55,74.34,null],[23.8,90.4,null],[27.7,85.3,null],[15,68,null]]){const g=describe(la,ln)?.state??null;if(g!==s)out.push([la,ln,s,g].join())}
      return out''')
    assert not bad, bad
    p.idle(); p.tap_map(79.0, 21.0); p.wait("document.querySelector('.spot h2')?.innerText==='Nagpur'")
    p.click('Begin a safarnama here'); p.wait("document.querySelector('.write .board')?.innerText.toLowerCase().includes('nagpur')")

ROWS = [['a', 'Udaipur', 24.58, 73.71, 'Rajasthan', '2025-02-01'], ['b', 'Jaipur', 26.91, 75.79, 'Rajasthan', '2025-02-05'], ['c', 'Hampi', 15.335, 76.46, 'Karnataka', '2024-01-02'],
        ['d', 'Leh', 34.15, 77.58, 'Ladakh', '2023-07-07'], ['e', 'Leh again', 34.15, 77.58, 'Ladakh', ''], ['f', 'Ziro', 27.59, 93.83, 'Arunachal Pradesh', '2022-09-25'], ['g', 'Munnar', 10.09, 77.06, 'Kerala', '2022-01-10']]

def pins_and_groups(p, d):
    start(p); put(p, *ROWS); p.idle(); shot(p, 'journal', .5)
    assert '5 of 36' in p.js("return document.querySelector('.progress').innerText")
    x, y = p.js("const q=safarnamaMap.project([77.58,34.15]),r=safarnamaMap.getContainer().getBoundingClientRect();return [q.x+r.x,q.y+r.y-30]")
    p.tap(x, y); p.wait("document.querySelectorAll('.ask .card').length===2"); p.click('Close', '.ask'); p.wait("!document.querySelector('.ask')")
    p.click('Trips', '.tabs'); p.wait("document.querySelectorAll('.tripcard').length===6")  # Udaipur and Jaipur are one trip
    p.type('#find', 'ziro'); p.wait("document.querySelectorAll('.card').length===1"); p.click('Map', '.tabs'); p.wait("document.querySelector('.home')"); time.sleep(.5); p.idle()
    x, y = p.js("const q=safarnamaMap.project([76.46,15.335]),r=safarnamaMap.getContainer().getBoundingClientRect();return [q.x+r.x,q.y+r.y-30]")
    p.tap(x, y); p.wait("document.querySelector('.detail h1')?.textContent==='Hampi'")

def copy_and_share(p, d):
    start(p); f = photo(p, d, 'x.jpg', 100)
    write(p); p.type('#place', 'munnar'); p.click('Munnar', '.found'); p.files('#photos', f); p.wait("document.querySelector('.hero img')")
    p.type('#title', 'Tea <img src=x onerror=alert(1)>/..'); p.type('#story', '<script>bad()</script>'); finish(p)
    p.send('Browser.setDownloadBehavior', behavior='allow', downloadPath=d)
    def got(ext):
        for _ in range(100):
            r = list(Path(d).glob(f'*.{ext}'))
            if r and (n := r[0].stat().st_size) and (time.sleep(.3) or r[0].stat().st_size == n): return r[0]  # wholly written
            time.sleep(.1)
        raise AssertionError(f'no {ext} file')
    p.click('Share'); page = got('html').read_text()
    assert '<script>' not in page and 'onerror=alert(1)>' not in page and '&lt;script&gt;' in page and 'data:image/jpeg' in page and 'About Kerala' in page
    back(p); p.click('Settings', '.tabs'); p.click('Save a copy'); z = got('zip')
    with zipfile.ZipFile(z) as f: assert f.testzip() is None and len(f.namelist()) == 3, f.namelist()
    p.click('Trips', '.tabs'); p.click('Tea', '.triplist'); p.click('Delete trip'); p.click('Delete', '.ask'); p.wait("document.querySelector('.trips .empty')")
    p.click('Settings', '.tabs'); p.files('#restore', z); p.wait(f"{text}.includes('1 stop added')"); p.files('#restore', z); time.sleep(1); p.click('Trips', '.tabs')
    p.wait("document.querySelector('.tripcard img')?.naturalWidth>0"); assert p.js("return document.querySelectorAll('.tripcard').length") == 1; p.click('Settings', '.tabs')
    p.files('#restore', d + '/x.jpg'); p.wait(f"{text}.includes('isn’t a Safarnama copy')")

def phone(p, d):
    start(p); put(p, *ROWS); p.idle(); shot(p, 'phone-map', .5)
    b = p.js("const m=safarnamaMap,t=document.querySelector('.sheet').getBoundingClientRect().top;return [m.project([77.5,8.1]).y<=t, m.project([77,35.5]).y>0]"); assert all(b), b  # all India is visible above the sheet
    p.click('Trips', '.tabs'); p.wait("document.querySelector('.trips')"); shot(p, 'phone-list')
    p.click('Rajasthan', '.triplist'); p.wait("document.querySelector('.trip')"); time.sleep(1.5); p.idle(); shot(p, 'phone-trip')
    p.tap_map(75.79, 26.6); time.sleep(.2); assert p.js("return document.querySelector('.panel').scrollTop") == 0  # the map above the sheet can be touched
    p.js("location.hash='#/trips'"); p.click('Hampi', '.triplist'); p.click('Show more'); p.wait("document.querySelector('.panel').scrollTop>200"); p.click('HAMPI', '.line'); p.wait("document.querySelector('.detail')"); p.click('Edit', '.detail'); p.wait("document.querySelector('.write')"); shot(p, 'phone-write', .8); p.type('#story', 'x'); p.wait(KEPT); assert p.js("return document.querySelector('.panel').scrollWidth") <= 390
    p.click('Done', '.topbar'); p.click('Back', '.detail'); p.click('Map', '.tabs'); p.wait("document.querySelector('.home')"); time.sleep(.5); p.idle(); p.js("safarnamaMap.jumpTo({center:[80,16],zoom:3.6})"); p.idle()
    p.tap_map(82, 21.5); p.wait("document.querySelector('.spot')"); shot(p, 'phone-spot', .8)
    p.wait("document.querySelector('.maplibregl-marker').getBoundingClientRect().bottom <= document.querySelector('.spot').getBoundingClientRect().top + 2", 5)  # the card never hides the spot
    p.click('Begin a safarnama here'); p.wait("document.querySelector('.write')")
    assert p.js('return document.documentElement.scrollWidth') <= 390

def discover(p, d):
    start(p); p.wait("document.querySelector('.empty')")
    bad = p.js("const {FAMOUS}=await import('/js/famous.js');const {famousPlaces}=await import('/js/places.js');const n=famousPlaces().map(p=>p.name);return [...n.filter(x=>!FAMOUS[x]),...Object.keys(FAMOUS).filter(x=>!n.includes(x))]")
    assert not bad, bad
    p.idle(); p.js("safarnamaMap.jumpTo({center:[76.46,15.6],zoom:6.5})"); p.idle(); shot(p, 'discover-map')
    p.tap_map(76.46, 15.335); p.wait("document.querySelector('.spot h2')?.innerText==='Hampi' && document.querySelector('.spot').innerText.includes('boulders')")
    p.click('Want to go', '.spot'); p.wait("document.querySelector('.wishbtn').innerText.includes('On your')"); shot(p, 'discover-spot')
    p.click('Discover', '.tabs'); p.wait("document.querySelector('.mood h2').innerText.includes('Want to go') && document.querySelector('.shelf').innerText.includes('Hampi')"); shot(p, 'discover-list', .8)
    missing = p.js("const {MOODS}=await import('/js/moods.js');const {PICTURES}=await import('/js/pictures.js');const {FAMOUS}=await import('/js/famous.js');const all=MOODS.flatMap(m=>m[2]);const out=Object.keys(FAMOUS).filter(n=>all.filter(x=>x===n).length!==1);for(const [n,[f,by,lic,url]] of Object.entries(PICTURES)){if(!FAMOUS[n]||!by||!lic||!url.startsWith('https://commons.wikimedia.org/'))out.push(n);const r=await fetch(`/data/famous/${f}.jpg`,{method:'HEAD'});if(!r.ok)out.push(f)}return out")
    assert not missing, missing  # every place is on one shelf, and every photo is there with its credit
    p.send('Page.reload'); time.sleep(.5); p.wait("document.querySelector('.view') && window.safarnamaMap", 30); p.click('Hampi', '.shelf'); p.wait("document.querySelector('.spot .spotpic img')?.naturalWidth>0 && document.querySelector('.spot .credit').innerText.includes('CC')")
    p.click('Begin a safarnama here'); p.click('Done', '.topbar'); p.click('Read my safarnama')
    back(p); p.click('Discover', '.tabs'); p.wait("!document.querySelector('.mood h2').innerText.includes('Want to go') && document.querySelectorAll('.passport .stamped').length===1 && document.querySelectorAll('.passport li').length===36")
    p.click('Karnataka', '.passport'); p.wait("document.querySelector('.state h1')?.textContent==='Karnataka' && document.querySelectorAll('.wall li').length>=5 && document.querySelector('.state .stops').innerText.includes('Hampi')"); shot(p, 'state', .8)
    p.click('Hampi', '.stops'); p.wait("document.querySelector('.detail h1')?.textContent==='Hampi'")

def example(p, d):
    """The example trip can be opened, read and played, and never ends up in the journal."""
    start(p); p.click('Four days around Jibhi'); p.wait("document.querySelectorAll('.line>li').length===4 && document.querySelector('.example')"); assert not p.js("return /Rename|Delete|Arrange/.test(document.querySelector('.trip').innerText)")
    p.click('JIBHI', '.line'); p.wait("document.querySelectorAll('.plate img[src]').length===3 && document.querySelector('.credit').innerText.includes('CC BY-SA')"); assert not p.js("return /Edit|Delete/.test(document.querySelector('.detail').innerText)")
    p.click('Back', '.detail'); p.send('Browser.setDownloadBehavior', behavior='allow', downloadPath=d); p.click('Picture', '.trip'); p.wait("document.querySelector('.chooser .main:enabled')"); p.click('Photo 1,', '.picks'); p.wait("document.querySelector('.picks button').ariaPressed==='true' && document.querySelector('.chooser .main:enabled')"); p.click('Save picture', '.chooser')
    for _ in range(100):
        got = list(Path(d).glob('*.jpg'))
        if got: break
        time.sleep(.1)
    time.sleep(.3); assert got[0].stat().st_size > 60000; p.click('Trips', '.trip'); p.wait("document.querySelector('.empty')")
    assert p.js("const {loadAll}=await import('/js/store.js');const a=await loadAll();return a.stops.length+a.trips.length") == 0

TRIP = [['a', 'Jaipur', 26.91, 75.79, 'Rajasthan', '2024-02-01'], ['b', 'Agra', 27.18, 78.01, 'Uttar Pradesh', '2024-02-04'], ['c', 'Hampi', 15.335, 76.46, 'Karnataka', '2025-01-10'], ['z', 'Someday', 10.09, 77.06, 'Kerala', '']]
LIT = "return safarnamaMap.getSource('states')&&%s.filter(s=>safarnamaMap.getFeatureState({source:'states',id:s}).visited).length" % "['Rajasthan','Uttar Pradesh','Karnataka','Kerala']"

def replay(p, d):
    start(p); put(p, *TRIP); p.idle(); assert p.js(LIT) == 4
    assert p.js("return (await safarnamaMap.getSource('trips').getData()).features.length") == 1  # Jaipur and Agra are one trip, Hampi is not
    p.click('Replay all my travels'); p.click('Pause', '.player'); p.wait("document.querySelector('.halt')?.textContent.includes('Jaipur')"); assert p.js(LIT) == 1 and p.js("return document.querySelectorAll('.tally').length") == 1; p.click('Carry on', '.player')
    p.wait("document.querySelector('.onway')?.innerText.includes('Agra') && document.querySelector('.mapbus')"); p.click('Pause', '.player'); shot(p, 'replay-drive')
    p.wait("document.querySelector('.halt')?.textContent.includes('Agra')"); assert p.js(LIT) == 2; shot(p, 'replay-stop'); time.sleep(4); assert 'Agra' in p.js("return document.querySelector('.halt').textContent")
    p.click('Next stop', '.player'); p.click('Carry on', '.player'); p.wait("document.querySelector('.finale')", 15); assert p.js(LIT) == 3
    got = p.js("return document.querySelector('.finale').innerText"); assert '1,5' in got and '3' in got, got; time.sleep(1.3); shot(p, 'replay-end')
    p.click('2024', '.years'); p.wait("document.querySelector('.tally')?.innerText.includes('of 2')"); p.click('Next stop', '.player'); p.click('Previous stop', '.player')
    p.wait("document.querySelector('.halt')?.textContent.includes('Jaipur')"); p.click('Close', '.player')
    p.wait("!document.querySelector('.replay') && !document.querySelector('.mapbus')"); time.sleep(.3); assert p.js(LIT) == 4
    p.click('Trips', '.tabs'); p.click('Rajasthan to Uttar Pradesh'); p.click('Replay', '.trip'); p.wait("document.querySelector('.tally')?.innerText.includes('of 2')"); p.click('Close', '.player'); p.wait("document.querySelector('.trip')")

def reading(p, d):
    start(p); put(p, *TRIP)
    pics = [str(photo(p, d, f'{h}.jpg', h)) for h in (200, 340, 20, 120)]
    p.click('Trips', '.tabs'); p.click('Rajasthan to'); p.click('AGRA', '.line'); p.click('Edit', '.detail'); p.wait("document.querySelector('.write')"); p.files('#photos', *pics); p.wait("document.querySelectorAll('.plates img').length===3")
    p.type('#story', 'The boulders looked as if giants had been playing with them and then gone home for lunch.\n\nWe crossed the river in a round boat, turning slowly the whole way.\n\nAt sunset the whole valley went quiet.')
    p.wait(KEPT); p.click('Done', '.topbar'); p.js("const {loadAll,saveMany}=await import('/js/store.js');const m=(await loadAll()).stops.find(x=>x.id==='b');delete m.parts;await saveMany([m])"); p.send('Page.reload'); time.sleep(.5)  # as stories were kept before they had an order
    p.wait("document.querySelectorAll('.plate img[src]').length===4 && document.querySelectorAll('.para').length===3")
    order = p.js("return [...document.querySelectorAll('.tale>.para,.tale>.plates')].map(e=>e.className[0]+e.className[1]+e.className[2]).join()"); assert order == 'par,pla,par,pla,par,pla', order
    time.sleep(1.3); shot(p, 'story-top'); p.js("document.querySelector('.panel').scrollTo(0,620)"); shot(p, 'story-mid', .3); p.js("document.querySelector('.panel').scrollTo(0,99999)"); shot(p, 'story-end', .3)
    p.click('The stop before'); p.wait("document.querySelector('.detail h1').textContent==='Jaipur' && document.querySelector('.panel').scrollTop===0"); p.click('Next stop', '.stops'); p.wait("document.querySelector('.detail h1').textContent==='Agra'")
    p.send('Emulation.setDeviceMetricsOverride', width=390, height=844, deviceScaleFactor=1, mobile=True); time.sleep(.5); shot(p, 'story-phone')
    assert p.js("return document.querySelector('.panel').scrollWidth") <= 390
    p.click('Replay this trip'); p.wait("document.querySelector('.halt')"); shot(p, 'replay-phone')

def picture(p, d):
    """Choosing the photo of the picture to share: the preview is what is saved, and the trip's cover follows."""
    start(p); p.click('Add', '.tabs'); p.files('#many', *[photo(p, d, f'{n}.jpg', hue, (lat, lng, when)) for n, hue, lat, lng, when in
        [('a', 0, 24.58, 73.68, '2025:02:01 09:00:00'), ('b', 90, 26.92, 75.79, '2025:02:03 09:00:00'), ('c', 180, 26.92, 75.79, '2025:02:03 10:00:00'), ('d', 270, 26.24, 73.02, '2025:02:05 09:00:00')]])
    p.wait("document.querySelector('.sorting')", 30); p.click('Looks right'); p.wait("document.querySelector('.trip')")
    ready = "document.querySelector('.proof img')?.naturalWidth===1080 && !document.querySelector('.drawing')"; chosen = "[...document.querySelectorAll('.picks button')].findIndex(b=>b.ariaPressed==='true')"
    top = "const i=document.querySelector('.proof img'),c=document.createElement('canvas');c.width=c.height=1;const g=c.getContext('2d');g.drawImage(i,900,20,40,40,0,0,1,1);return [...g.getImageData(0,0,1,1).data]"
    p.click('Picture', '.trip'); p.wait(ready); assert p.js(f'return {chosen}') == 1; before = p.js(top); shot(p, 'picture', .5)  # the stop in the middle
    p.click('Photo 4', '.picks'); p.wait(f'{chosen}===3 && {ready}'); after = p.js(top); assert sum(abs(a - b) for a, b in zip(before, after)) > 40, (before, after); shot(p, 'picture-chosen', .5)
    p.send('Browser.setDownloadBehavior', behavior='allow', downloadPath=d); size = p.js("return (await (await fetch(document.querySelector('.proof img').src)).blob()).size")
    p.click('Save picture', '.chooser'); p.wait("!document.querySelector('.chooser')"); end = time.time() + 10
    while time.time() < end and not any(f.stat().st_size == size for f in Path(d).glob('*2025.jpg')): time.sleep(.1)
    assert any(f.stat().st_size == size for f in Path(d).glob('*2025.jpg')), [f.name for f in Path(d).iterdir()]
    cover = "const {trips,stops}=await (await import('/js/store.js')).loadAll();const {buildTrips}=await import('/js/trips.js');const t=buildTrips(stops,trips)[0];return [t.cover===t.stops.at(-1).photos[0],trips[0].cover===t.cover]"
    assert p.js(cover) == [True, True]; p.send('Page.reload'); time.sleep(.5); p.wait("document.querySelector('.trip')", 30); p.click('Picture', '.trip'); p.wait(f'{chosen}===3 && {ready}'); p.click('Close', '.chooser')
    p.js("const s=await import('/js/store.js');const {stops}=await s.loadAll();const last=stops.find(m=>m.date==='2025-02-05');await s.saveMany([{...last,photos:[]}])"); assert p.js(cover)[0] is False  # its photo is gone: back to the automatic one
    p.send('Page.reload'); time.sleep(.5); p.wait("document.querySelector('.trip')", 30); p.click('Picture', '.trip'); p.wait(f'{chosen}===1 && {ready}')
    p.click('Photo 3', '.picks'); p.wait(f'{chosen}===2 && {ready}'); p.click('Close', '.chooser')
    p.click('Replay', '.trip')
    for _ in range(3): p.click('Next stop', '.player')
    p.click('Share picture', '.finale+.row'); p.wait(f'{chosen}===2 && {ready}')  # the same photo after a replay

FITS = r"""const vis=e=>e.checkVisibility({visibilityProperty:true}),out=[];
for(const b of [...document.querySelectorAll('button,label.button,label.drop')].filter(vis)){const r=b.getBoundingClientRect(),w=document.createTreeWalker(b,4);
 while(w.nextNode()){const n=w.currentNode;if(!n.data.trim()||!vis(n.parentElement)||n.parentElement.closest('.sr,.replaybtn'))continue;const g=document.createRange();g.selectNodeContents(n);
  let h=n.parentElement;while(h!==b&&getComputedStyle(h).overflowX!=='hidden')h=h.parentElement;const q=h.getBoundingClientRect();
  for(const x of g.getClientRects())if(Math.min(x.right,q.right)>r.right+1||x.left<r.left-1||(h===b&&(x.top<r.top-2||x.bottom>r.bottom+2))){out.push(b.innerText.slice(0,40));break}}}
if(document.scrollingElement.scrollWidth>innerWidth)out.push('the page is too wide');return [...new Set(out)]"""

def fits(p, d):
    """On phones 320 to 412 wide: the dock lines up, and no words leave their button, even long ones."""
    start(p); p.js("const {saveMany}=await import('/js/store.js');const s=(id,place,state,lat,lng,date,trip)=>({id,title:place,place,state,lat,lng,date,trip,story:'',tips:'',photos:[],created:1});await saveMany([{id:'T',kind:'trip',title:'Grandmother’s seventieth birthday journey through Thiruvananthapuram',created:1},s('a','Thiruvananthapuram','Kerala',8.52,76.93,'2025-01-28','T'),s('b','Silvassa','Dadra and Nagar Haveli and Daman and Diu',20.27,73.0,'2025-02-03','T')])")
    p.send('Page.reload'); time.sleep(.5); p.wait("document.querySelector('.tripcard') && window.safarnamaMap", 30)
    for w, h in (412, 780), (360, 640), (320, 568):
        p.send('Emulation.setDeviceMetricsOverride', width=w, height=h, deviceScaleFactor=1, mobile=True)
        for path in ('', 'trips', 'trip/T', 'm/b', 'discover', 'bring', 'edit/b', 'settings'):
            p.js(f"location.hash='#/{path}'"); time.sleep(.6); bad = p.js(FITS); assert not bad, (w, path, bad)
        dock = p.js("return [...document.querySelectorAll('.tabs button')].filter(b=>b.checkVisibility()).map(b=>{const r=b.getBoundingClientRect(),i=b.querySelector('svg').getBoundingClientRect(),g=document.createRange();g.selectNodeContents(b.lastChild);const t=g.getBoundingClientRect();return [b.innerText,(r.left+r.right)/2,(i.left+i.right)/2,(t.left+t.right)/2,i.top,t.top]})")
        assert [x[0] for x in dock] == ['Map', 'Trips', 'Add', 'Discover', 'Settings'] and abs(dock[2][1] - w / 2) < 1, dock
        for x in dock: assert max(x[1:4]) - min(x[1:4]) < 1 and abs(x[4] - dock[0][4]) < 1 and abs(x[5] - dock[0][5]) < 1, dock  # one line, each word under its icon
    p.js("location.hash='#/'")

def small_things(p, d):
    """On a phone: a place found by search shows above its card, messages stay clear of buttons, photos have their buttons below."""
    start(p); put(p, *ROWS); p.idle(); p.click('Discover', '.tabs'); p.type('#explore', 'man'); p.wait("document.querySelectorAll('.found button').length>3")
    names = p.js("return [...document.querySelectorAll('.found button')].map(b=>b.innerText).filter(t=>t.startsWith('Manali'))"); assert 'Himachal' in names[0], names
    p.click('Himachal', '.found'); clear = "(()=>{const k=document.querySelector('.maplibregl-marker').getBoundingClientRect(),c=document.querySelector('.spot').getBoundingClientRect();return !safarnamaMap.isMoving()&&k.bottom<c.top&&k.top>50})()"
    p.wait("document.querySelector('.spot')"); time.sleep(1.5); p.wait(clear, 5)
    p.click('Want to go', '.spot'); bad = p.js(FITS); assert not bad, bad; p.js("document.querySelector('.about').scrollTo(0,1e5)"); p.click('Close', '.spot')  # Close is there however far one reads
    p.wait("!document.querySelector('.spot')"); time.sleep(.8); p.js("safarnamaMap.jumpTo({center:[60,20],zoom:4})"); p.idle(); p.tap(80, 300)
    p.wait("document.querySelector('.toast')"); time.sleep(.4); spots = p.js("return [document.querySelector('.toast').getBoundingClientRect().bottom,document.querySelector('.sheet').getBoundingClientRect().top]"); assert spots[0] <= spots[1], spots
    p.js("location.hash='#/m/sample-stop-1'"); p.click('Open photo 1', '.detail'); p.wait("document.querySelector('.viewer .prev').disabled"); p.click('Next photo', '.viewer'); p.wait("document.querySelector('.viewer .nth').innerText.startsWith('2 of')")

def drag(p, name, rows):
    """Drags a stop by its handle with a finger, `rows` places down (or up)."""
    x, y, step = p.js("const l=[...document.querySelectorAll('.arrange>li')],e=l.find(x=>x.innerText.includes('%s')).querySelector('.grip');e.scrollIntoView({block:'center'});await new Promise(r=>setTimeout(r,300));const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2,l[1].offsetTop-l[0].offsetTop]" % name)
    touch = lambda kind, y: p.send('Input.dispatchTouchEvent', type=kind, touchPoints=[{'x': x, 'y': y}] if kind != 'touchEnd' else [])
    touch('touchStart', y)
    for i in range(1, 9): touch('touchMove', y + step * rows * i / 8); time.sleep(.03)
    time.sleep(.2); shot(p, 'dragging'); touch('touchEnd', 0); time.sleep(.3)

def arrange(p, d):
    """Putting stops in order by finger, by buttons and by keyboard; on a trip and while adding to one."""
    start(p); put(p, ['a','Udaipur',24.58,73.68,'Rajasthan','2025-02-01'], ['b','Jaipur',26.92,75.79,'Rajasthan','2025-02-03'], ['c','Pushkar',26.49,74.55,'Rajasthan','2025-02-05'])
    order = "[...document.querySelectorAll('.arrange .who>span b')].map(x=>x.textContent).join()"; line = "[...document.querySelectorAll('.line .mini')].map(x=>x.textContent).join()"
    p.js("location.hash='#/trips'"); p.click('Rajasthan', '.triplist'); p.wait(line + "==='Udaipur,Jaipur,Pushkar'"); p.click('Arrange', '.trip'); p.wait(order + "==='Udaipur,Jaipur,Pushkar'")
    drag(p, 'Pushkar', -2); p.wait(order + "==='Pushkar,Udaipur,Jaipur'"); shot(p, 'arranged', .8)
    p.click('Done', '.ordering'); p.wait(line + "==='Pushkar,Udaipur,Jaipur'")
    p.send('Page.reload'); time.sleep(.5); p.wait(line + "==='Pushkar,Udaipur,Jaipur'", 30); assert '1 to 5 February' in p.js("return document.querySelector('.trip header').innerText")
    p.click('Arrange', '.trip'); p.click('Pushkar', '.arrange'); p.click('Later', '.arrange'); p.wait(order + "==='Udaipur,Pushkar,Jaipur'")
    p.js("const g=document.querySelectorAll('.grip')[0];g.focus();g.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true}))"); p.wait(order + "==='Pushkar,Udaipur,Jaipur'")
    p.wait("document.querySelector('.ordering').innerText.includes('Put back')"); p.click('Put back in date order'); p.wait(order + "==='Udaipur,Jaipur,Pushkar'"); p.click('Done', '.ordering')
    p.click('Add to this trip'); p.files('#many', photo(p, d, 'new.jpg', 200, (26.24, 73.02, '2025:02:02 09:00:00'))); p.wait(order + "==='Udaipur,Jodhpur,Jaipur,Pushkar'", 15); shot(p, 'arrange-new', .5)
    drag(p, 'Jodhpur', 2); p.wait(order + "==='Udaipur,Jaipur,Pushkar,Jodhpur'"); p.click('Add to trip', '.save'); p.wait(line + "==='Udaipur,Jaipur,Pushkar,Jodhpur'", 10)
    p.js("location.hash='#/replay/'+(await (await import('/js/store.js')).loadAll()).trips[0].id"); p.wait("document.querySelector('.tally')?.innerText.includes('of 4')")

def details(p, d):
    """Small things: the map returns after a tapped place, dead links, search order, station boards, the photo viewer."""
    start(p); put(p, *ROWS); p.idle(); time.sleep(1.5)
    centre = "return safarnamaMap.getCenter().toArray()"; before = p.js(centre)
    p.tap_map(73.71, 24.58); p.wait(f"document.querySelector('.spot') && Math.abs(safarnamaMap.getCenter().lng-({before[0]}))>1")  # moved out from under the card
    p.js("dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))"); p.wait("!document.querySelector('.spot')"); back_ = f"!safarnamaMap.isMoving() && Math.abs(safarnamaMap.getCenter().lng-({before[0]}))<.1"; p.wait(back_)
    p.tap_map(73.71, 24.58); p.wait("document.querySelector('.spot') && safarnamaMap.isMoving()"); p.js("dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))"); p.wait(back_)  # closed while still sliding aside
    p.js("location.hash='#/trip/nothere'"); p.wait("location.hash==='#/' && document.querySelector('.toast')?.innerText.includes('journal')")
    p.click('Discover', '.tabs'); p.type('#explore', 'man'); p.wait("document.querySelector('.found')?.innerText.includes('Manali')")
    p.js("location.hash='#/m/sample-stop-1'"); p.wait("document.querySelector('.opening .board small')?.innerText.includes('हिमाचल')"); assert not p.js("return document.querySelector('.opening .board>span')")
    p.js("location.hash='#/state/Goa'"); p.wait("document.querySelector('.board>span')?.innerText==='गोवा'")

def drafts(p, d):
    """Writing is saved a moment after it is typed, so a browser that dies loses nothing."""
    start(p); write(p); p.type('#place', 'munnar'); p.click('Munnar', '.found'); p.type('#title', 'Half a story'); p.type('#story', 'It began to rain'); time.sleep(.6)
    p.send('Page.navigate', url='about:blank'); time.sleep(.5)  # nothing gets a chance to ask or tidy up
    p.open(); p.wait("document.querySelector('.tripcard')?.innerText.includes('Half a story')", 30); p.click('Half a story'); p.click('Half a story', '.line'); p.wait("document.querySelector('.para')?.innerText==='It began to rain'")
    # writing left behind by an earlier version of the app is still offered
    p.js("localStorage.setItem('safarnama.draft', JSON.stringify({step:3,place:{name:'Hampi',state:'Karnataka',lat:15.335,lng:76.46},f:{title:'Old draft',date:'2024-01-02',story:'From before',tips:''},photos:0}))")
    p.js("location.hash='#/'"); p.send('Page.reload'); time.sleep(.5); p.wait("document.querySelector('.home .tips')?.innerText.includes('Old draft')", 30); p.click('Continue'); p.wait("document.querySelector('#story')?.value==='From before' && " + KEPT)
    finish(p); p.wait("document.querySelector('.detail h1')?.textContent==='Old draft'"); assert p.js("return localStorage.getItem('safarnama.draft')") is None
    write(p); assert p.js("return !document.querySelector('#title')")

def offline(p, d):
    start(p); p.js('await navigator.serviceWorker.ready'); p.wait("(await (await caches.open((await caches.keys())[0])).keys()).length>35")
    p.server.shutdown(); p.server.server_close()
    p.send('Page.reload'); time.sleep(.5); p.wait("document.querySelector('.empty') && window.safarnamaMap", 30)
    p.click('Four days'); p.wait("[...document.querySelectorAll('.line img')].filter(i=>i.naturalWidth).length>=6")  # the example's photos too

def code(p, d):
    """The modules fit together: every import exists and is used, nothing shared is used without importing it, and fixed values stay in config.js."""
    import re; root = Path(__file__).resolve().parent.parent / 'js'; src = {f.name: f.read_text() for f in root.glob('*.js')}; bad = []
    exports = {n: set(re.findall(r'^export (?:async )?(?:const|let|function) (\w+)', s, re.M)) | {x for l in re.findall(r'^export const .*', s, re.M) for x in re.findall(r', (\w+) = ', l)} for n, s in src.items()}
    shared = {e for n in ('ui.js', 'util.js', 'config.js', 'media.js', 'keep.js', 'send.js', 'screens.js', 'device.js', 'facts.js', 'trips.js') for e in exports[n]}
    used = {}
    for n, s in src.items():
        names, rest = set(), re.sub(r'^import .*$', '', s, flags=re.M)
        for what, frm in re.findall(r"^import \{([^}]*)\} from '\./([\w-]+\.js)'", s, re.M):
            for x in filter(None, (x.strip() for x in what.split(','))):
                theirs, mine = (x.split(' as ') + [x])[:2] if ' as ' in x else (x, x); names.add(mine); used.setdefault(frm, set()).add(theirs)
                if theirs not in exports.get(frm, ()): bad.append(f'{n}: {frm} has no {theirs}')
                if not re.search(rf'\b{mine}\b', rest): bad.append(f'{n}: {mine} is imported but not used')
        for x in shared - names - exports[n]:
            if re.search(rf'(?<![\w.\'"-]){x}(?=\(|\.matches|\}} )', re.sub(r'//.*|/\*.*?\*/', '', rest)) and not re.search(rf'(?:const|let|function|,|\(|\{{|\[) ?{x}\b(?: =|\(|,| ?\}}|\]|\))', rest) and not re.search(rf'^ +{x}\([^)]*\) \{{', rest, re.M): bad.append(f'{n}: uses {x} without importing it')
        if n not in ('config.js', 'keep.js', 'media.js'):
            for x in re.findall(r"localStorage|matchMedia|'en-IN'|https://(?:tiles|en\.wikipedia)[\w.]*|of 36\b", rest): bad.append(f'{n}: {x} belongs in a shared module')
    assert not bad, bad

def device(p, d):
    """What phones offer: vibration, a screen that stays on, the back gesture, gallery sharing; and opening from saved files."""
    sys.path.insert(0, str(Path(__file__).resolve().parent.parent / 'tools')); from stamp import stamped
    assert stamped() == Path(__file__).resolve().parent.parent.joinpath('sw.js').read_text(), 'run tools/stamp.py'
    p.url = p.url.replace('localhost', '127.0.0.1')  # as on the web: saved files first
    p.send('Page.addScriptToEvaluateOnNewDocument', source="window.felt=[];navigator.vibrate=x=>felt.push(x);window.locks=0;const q=navigator.wakeLock.request.bind(navigator.wakeLock);navigator.wakeLock.request=async t=>{const l=await q(t);locks++;l.addEventListener('release',()=>locks--);return l}")
    start(p); p.click('Show more'); p.wait("document.querySelector('.pull').ariaExpanded==='true'"); p.click('Map', '.tabs'); p.wait("document.querySelector('.panel').scrollTop<5")  # even when the sheet is short
    p.js('await navigator.serviceWorker.ready'); p.wait("navigator.serviceWorker.controller")
    p.idle(); p.tap_map(75.79, 26.6); p.wait("document.querySelector('.spot')"); time.sleep(.2)  # nobody goes back in the very instant it appears
    for kind in ('keyDown', 'keyUp'): p.send('Input.dispatchKeyEvent', type=kind, key='Escape', code='Escape', windowsVirtualKeyCode=27)
    p.wait("!document.querySelector('.spot')")
    f = photo(p, d, 'gallery.jpg', 200, (26.24, 73.02, '2025:02:02 09:00:00'))
    p.js("const b=Uint8Array.from(atob('%s'),c=>c.charCodeAt(0));const t=new DataTransfer();t.items.add(new File([b],'gallery.jpg',{type:'image/jpeg'}));const f=document.createElement('form');f.method='post';f.action='shared';f.enctype='multipart/form-data';const i=document.createElement('input');i.type='file';i.name='photos';i.files=t.files;f.append(i);document.body.append(f);setTimeout(()=>f.submit(),50)" % base64.b64encode(f.read_bytes()).decode())
    p.wait("document.querySelector('.sorting') && document.querySelector('.sorting').innerText.includes('JODHPUR')", 30); assert not p.js("return caches.has('shared')")
    p.js("location.hash='#/'"); p.click('Leave', '.ask'); p.wait("document.querySelector('.home')")
    p.js("location.hash='#/replay/trip-sample'"); p.click('Pause', '.player'); p.wait('locks===0'); p.click('Carry on', '.player'); p.wait('locks===1'); p.wait('felt.includes(22)', 30)
    p.click('Close', '.player'); p.wait('locks===0')
    p.server.shutdown(); p.server.server_close(); p.send('Page.reload'); time.sleep(.5); p.wait("document.querySelector('.trip') && window.safarnamaMap", 30)

def learn_online(p, d):
    start(p); p.idle(); p.tap_map(73.71, 24.58); p.click('Show famous places'); p.wait("document.querySelectorAll('.nearby li').length>=3", 25); shot(p, 'learn', 1)
    p.click('Close', '.spot'); p.js("safarnamaMap.jumpTo({center:[73.69,24.58],zoom:12})"); p.idle(); shot(p, 'city', 1)
    assert p.js("return safarnamaMap.queryRenderedFeatures({layers:['roads']}).length") > 20

def bring(p, d):
    """A whole trip from photos: sorted by the place and time inside them."""
    start(p); P = lambda n, lat, lng, when: str(photo(p, d, f'{n}.jpg', len(n) * 40, (lat, lng, when)))
    jibhi = [P(f'j{i}', 31.592 + i * .001, 77.353, f'2026:03:12 1{i}:00:00') for i in range(3)]
    pics = [*jibhi, P('car', 31.565, 77.362, '2026:03:14 09:00:00'), *[P(f's{i}', 31.757, 77.377, f'2026:03:13 1{i}:00:00') for i in range(2)], *[P(f'p{i}', 31.536, 77.371, f'2026:03:14 1{i}:00:00') for i in range(3)], str(photo(p, d, 'nothing.jpg', 10)), P('nepal', 27.71, 85.32, '2026:03:20 10:00:00')]
    p.click('Add your first trip'); shot(p, 'bring1', .4); p.files('#many', *pics); p.wait("document.querySelector('.sorting')", 40); shot(p, 'bring2', .5)
    got = p.js("return [...document.querySelectorAll('.line .board')].map(b=>b.textContent)"); assert got[0] == 'Jibhi' and got[1] == 'Shangarh' and len(got) == 3, got
    assert 'We found 3 stops in your 11 photos' in p.js("return document.querySelector('.sorting h1').textContent")
    assert p.js("return document.querySelectorAll('.lost').length") == 2  # no place inside, and outside India
    p.click('Jibhi', '.lost'); p.wait("document.querySelectorAll('.lost').length===1"); p.click('Leave these out'); p.wait("!document.querySelector('.lost')")
    p.click('Change place', '.line'); p.type('.line input', 'banjar'); p.click('Banjar', '.found'); p.wait("document.querySelector('.line .board').textContent==='Banjar'")
    p.type('#tripname', 'Tirthan in spring'); p.click('Looks right'); p.wait("document.querySelector('.trip h1')?.textContent==='Tirthan in spring'"); p.wait("document.querySelectorAll('.line>li').length===3")
    n = p.js("const {loadAll}=await import('/js/store.js');const a=await loadAll();return [a.trips.length,...a.stops.sort((x,y)=>x.date.localeCompare(y.date)).map(s=>s.photos.length)]"); assert n == [1, 4, 2, 4], n
    time.sleep(1); shot(p, 'bring3', .5)
    # more photos from the same place on the same day join that stop
    p.click('Add to this trip'); p.files('#many', P('more', 31.758, 77.377, '2026:03:13 15:00:00')); p.wait(f"document.querySelector('.sorting')?.innerText.includes('Joins Shangarh')"); p.click('Add to trip', '.save')
    p.wait("document.querySelector('.trip')"); assert p.js("const {loadAll}=await import('/js/store.js');return (await loadAll()).stops.map(s=>s.photos.length).sort()") == [3, 4, 4]
    # nothing inside the photos: sorted by day, and we ask
    p.click('Add', '.tabs'); p.files('#many', str(photo(p, d, 'plain.jpg', 90))); p.wait("document.querySelector('.sorting h1')?.textContent.startsWith('Where were')")
    p.type('.lost input', 'munnar'); p.click('Munnar', '.found'); p.click('Looks right'); p.wait("document.querySelector('.trip h1')?.textContent==='Munnar'")

def trips(p, d):
    """Journals from before trips existed are grouped, and nothing in them changes."""
    start(p); put(p, *ROWS); p.wait("document.querySelector('.progress')")
    a = p.js("const {loadAll}=await import('/js/store.js');return await loadAll()"); assert len(a['stops']) == 7 and len(a['trips']) == 6, a
    for (id, title, lat, lng, state, date), s in zip(sorted(ROWS), sorted(a['stops'], key=lambda s: s['id'])): assert [s[k] for k in ('id', 'title', 'lat', 'lng', 'state', 'date')] == [id, title, lat, lng, state, date] and s['trip']
    p.send('Page.reload'); time.sleep(.5); p.wait("document.querySelector('.tripcard') && window.safarnamaMap", 30); assert p.js("const {loadAll}=await import('/js/store.js');return await loadAll()") == a  # settled once, then left alone
    p.click('Trips', '.tabs'); p.click('Rajasthan', '.triplist'); p.click('Rename'); p.type('#tripname', 'Winter forts'); p.click('Save name'); p.wait("document.querySelector('.trip h1').textContent==='Winter forts'")
    p.click('Arrange', '.trip'); p.click('Jaipur', '.arrange'); p.click('To another trip'); p.click('Hampi', '.ask')
    p.wait("document.querySelectorAll('.arrange>li').length===1"); p.click('Udaipur', '.arrange'); p.click('To another trip'); p.click('Karnataka', '.ask'); p.wait("document.querySelectorAll('.line>li').length===3")  # an emptied trip goes away
    assert p.js("const {loadAll}=await import('/js/store.js');return (await loadAll()).trips.length") == 5
    p.send('Browser.setDownloadBehavior', behavior='allow', downloadPath=d); p.click('Share trip')
    for _ in range(80):  # until it is all written, under its final name
        page = [f for f in Path(d).glob('*.html') if f.name != 'downloads.html']
        if page and page[0].read_bytes().rstrip().endswith(b'</html>'): break
        time.sleep(.1)
    page = page[0].read_text(); assert page.index('Hampi') < page.index('Udaipur') < page.index('Jaipur') and 'About Rajasthan' in page

def colours(p, d):
    start(p); put(p, *ROWS); at = "document.documentElement.dataset.theme"
    assert p.js(f'return {at}') == 'jodhpur'
    p.click('Trips', '.tabs'); p.click('Kerala' if False else 'Munnar', '.triplist'); p.wait(f"{at}==='kerala'"); time.sleep(.4)
    from_map = "return safarnamaMap.getPaintProperty('sea','background-color')"; assert p.js(from_map) == '#3f9a8c', p.js(from_map)
    p.click('Settings', '.tabs'); p.wait(f"{at}==='jodhpur'"); p.click('Use each place’s own colours')
    p.click('Change colours'); p.wait("document.querySelectorAll('.postcards button').length===23 && document.querySelector('.postcards [aria-pressed=true]').innerText.includes('Jodhpur')")
    p.click('Ladakh night', '.postcards'); p.wait(f"{at}==='ladakh' && document.querySelector('.looks .glitch')"); p.wait("document.querySelector('.looks .wm.hi') && document.querySelector('.brand').textContent.startsWith('सस')")
    p.click('Done', '.looks'); assert not p.js("return !!document.querySelector('.looks')")
    p.wait("document.querySelector('.brand').textContent==='SaSafafarrnanamama'")  # and back to rest
    p.js("window.turns=0;new MutationObserver(()=>turns++).observe(document.querySelector('.brand'),{childList:true,subtree:true})"); p.click('Trips', '.tabs'); time.sleep(2.5); assert p.js('return turns') == 0  # it stays still
    p.click('Colours', '.stage'); p.wait("document.querySelector('.looks')"); p.click('Settings', '.tabs'); p.wait("!document.querySelector('.looks')")
    p.send('Page.reload'); time.sleep(.5); p.wait("document.querySelector('.settings') && window.safarnamaMap", 30); assert p.js(f'return {at}') == 'ladakh'
    p.click('Trips', '.tabs'); p.click('Munnar', '.triplist'); time.sleep(.4); assert p.js(f'return {at}') == 'ladakh'  # switched off
    p.wait("document.title.includes('Munnar') && safarnamaMap.getZoom()>7 && !safarnamaMap.isMoving()", 20)
    p.click('Discover', '.tabs'); p.wait("document.title.startsWith('Discover') && safarnamaMap.getZoom()<5.5", 20)  # all of India again

def smooth(p, d):
    """500 memories: time to redraw and JavaScript cost per frame while the map moves."""
    import random; r = random.Random(4)
    start(p); put(p, *[[f'm{i}', f'Place {i}', r.uniform(12, 27), r.uniform(75, 82), 'Karnataka', '2025-01-01'] for i in range(500)]); p.idle()
    ms = p.js('''const m=safarnamaMap;const t=[];let on=true;const orig=m._render.bind(m);m._render=(...a)=>{const s=performance.now();const r=orig(...a);t.push(performance.now()-s);return r};
      m.easeTo({center:[80,20],zoom:6.5,duration:2500});await new Promise(r=>m.once('moveend',r));t.sort((a,b)=>a-b);return [t.length,t[t.length>>1],t[Math.floor(t.length*.95)]]''')
    print(f'   smooth: {ms[0]} frames, script per frame median {ms[1]:.1f} ms, 95% under {ms[2]:.1f} ms (software graphics)')
    assert ms[1] < 16, ms

ALL = [write_and_reopen, villages, reading, replay, search_and_point, places_and_states, pins_and_groups, copy_and_share, phone, discover, bring, trips, colours, picture, fits, small_things, arrange, details, drafts, offline, device, code, learn_online, example, smooth]
def run(t):
    began = time.time(); p = Page(390, 844, True) if t in (phone, picture, fits, small_things, arrange, device) else Page()
    with tempfile.TemporaryDirectory() as d:
        try:
            t(p, d); bad = [l for l in p.log if 'EXCEPTION' in l]; assert not bad, bad
            return True, f'ok    {t.__name__} ({time.time()-began:.0f}s)' + ''.join(f'\n      note: {l[:200]}' for l in p.log)
        except Exception:
            if SHOTS: p.shot(f'{SHOTS}/FAILED-{t.__name__}.png')
            return False, f'FAIL  {t.__name__}\n{traceback.format_exc()}\n{p.log}'
        finally: p.close()

if __name__ == '__main__':
    todo = [t for t in ALL if not sys.argv[1:] or t.__name__ in sys.argv[1:]]
    good = True
    with ThreadPoolExecutor(3) as pool:
        for ok, line in pool.map(run, todo): good &= ok; print(line, flush=True)
    sys.exit(not good)
