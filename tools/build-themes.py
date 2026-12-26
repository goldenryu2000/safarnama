"""Writes js/themes.js. A palette is six chosen colours, each from something real in that place; the supporting
tints are worked out in OKLCH so all palettes behave alike. Stops if one is hard to read or too like another."""
import itertools, json, math, pathlib, re, sys
root = pathlib.Path(__file__).resolve().parent.parent
def lin(h): return [(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4) for c in (int(h[i:i + 2], 16) / 255 for i in (1, 3, 5))]
def lab(h):
    r, g, b = lin(h)
    l, m, s = (x ** (1 / 3) for x in (.4122214708*r+.5363325363*g+.0514459929*b, .2119034982*r+.6806995451*g+.1073969566*b, .0883024619*r+.2817188376*g+.6299787005*b))
    return .2104542553*l+.793617785*m-.0040720468*s, 1.9779984951*l-2.428592205*m+.4505937099*s, .0259040371*l+.7827717662*m-.808675766*s
def lch(h): L, a, b = lab(h); return L, math.hypot(a, b), math.atan2(b, a)
def hexa(L, C, H):
    while True:
        a, b = C * math.cos(H), C * math.sin(H)
        l, m, s = ((L+.3963377774*a+.2158037573*b)**3, (L-.1055613458*a-.0638541728*b)**3, (L-.0894841775*a-1.291485548*b)**3)
        rgb = (4.0767416621*l-3.3077115913*m+.2309699292*s, -1.2684380046*l+2.6097574011*m-.3413193965*s, -.0041960863*l-.7034186147*m+1.707614701*s)
        if C < .002 or all(-.0005 <= x <= 1.0005 for x in rgb): break
        C *= .95
    f = lambda x: round(255 * (12.92*x if x <= .0031308 else 1.055*x**(1/2.4)-.055))
    return '#' + ''.join(f'{f(min(1, max(0, x))):02x}' for x in rgb)
def ratio(a, b):
    a, b = sorted(.2126*r+.7152*g+.0722*b_ for r, g, b_ in (lin(a), lin(b))); return (b + .05) / (a + .05)
def tint(h, L, C): l, c, H = lch(h); return hexa(L, min(c, C), H)

NIGHT = 1
# key, name, page, sea, visited, button, ink, what each colour is, states[, NIGHT]
P = [
 ('jodhpur', 'Jodhpur blue', '#2f56b8', '#3f69cf', '#ffc14d', '#ffab1a', '#12224f', 'Blue house walls, evening sky, brass, marigold garlands, indigo dye', []),
 ('himalaya', 'Himalayan morning', '#dfe9ee', '#8fc3d1', '#ffb56e', '#f26a1b', '#0f2b2a', 'Mist, glacier water, first light, prayer-flag orange, deodar forest', ['Himachal Pradesh', 'Uttarakhand', 'Sikkim']),
 ('jaipur', 'Jaipur pink', '#efb3a2', '#7fbcbd', '#f0937e', '#0b6e74', '#46160f', 'Old city walls, faded shutters, sandstone, peacock gate, henna', ['Rajasthan']),
 ('kerala', 'Kerala monsoon', '#bfdc8e', '#3f9a8c', '#a3d04f', '#c81f3f', '#12331c', 'Young paddy, backwaters, banana leaf, hibiscus, wet palms', ['Kerala']),
 ('rann', 'Rann at dusk', '#cfc6ec', '#a79bdc', '#f7a6c4', '#b5177f', '#2a1a4a', 'Salt under violet sky, dusk, flamingos, Kutch embroidery, nightfall', ['Gujarat', 'Dadra and Nagar Haveli and Daman and Diu']),
 ('ladakh', 'Ladakh night', '#0b1424', '#0a1a33', '#e09a3a', '#ffb03a', '#eef3fb', 'High desert after dark, Pangong at night, lit windows, butter lamps, snow', ['Ladakh'], NIGHT),
 ('kashmir', 'Kashmir autumn', '#a5bed0', '#6f97b0', '#ec7d48', '#5b2f82', '#1c2b3a', 'Dal Lake haze, deep water, chinar leaves, saffron crocus, walnut wood', ['Jammu and Kashmir']),
 ('punjab', 'Mustard fields', '#f0c931', '#6fb0c4', '#f3cb3c', '#1d6238', '#23300f', 'Mustard in flower, canal water, ripe wheat, field green, furrows', ['Punjab', 'Haryana', 'Chandigarh']),
 ('delhi', 'Delhi sandstone', '#cf8168', '#8fa8a0', '#e88a6a', '#20483f', '#33130b', 'Red Fort walls, winter haze, jharokha stone, garden cypress, old brick', ['Delhi']),
 ('ganga', 'Ganga ghats', '#f4a95c', '#7f9fae', '#ffb347', '#9c241c', '#3a1c0c', 'Lamps at dusk, the river, saffron cloth, sindoor, wooden boats', ['Uttar Pradesh', 'Bihar']),
 ('kolkata', 'Kolkata autumn', '#a9d3f5', '#5f9fd0', '#ff9b52', '#c4162c', '#13263f', 'Clear puja-season sky, the Hooghly, shiuli stems, red saree border, ink', ['West Bengal']),
 ('tea', 'Tea hills', '#a9cdb9', '#6fa9ad', '#f29ab8', '#a11f55', '#10332c', 'Cloud on tea gardens, the Brahmaputra, foxtail orchid, rhododendron, shade trees', ['Assam', 'Tripura']),
 ('meghalaya', 'Living root bridge', '#1d6468', '#2d8a88', '#8fd6a0', '#ff8f45', '#0d2e2c', 'Forest pools, clear Dawki water, wet moss, Khasi oranges, bark', ['Meghalaya', 'Mizoram', 'Manipur']),
 ('naga', 'Naga hills', '#170f0e', '#1f1615', '#d8493a', '#ff6a55', '#f8efec', 'Log-fire dark, charcoal, shawl red, embers, white weave', ['Nagaland', 'Arunachal Pradesh'], NIGHT),
 ('bastar', 'Sal forest', '#1f5a3c', '#3c7f6a', '#e08a58', '#e8ae3c', '#12291c', 'Sal trees, shaded river, red earth, dhokra brass, deep forest', ['Chhattisgarh', 'Jharkhand']),
 ('kanha', 'Tiger country', '#b3b763', '#6f9c8a', '#e79a3c', '#7a3416', '#2a2208', 'Tall dry grass, waterhole, tiger coat, wet clay, tree shade', ['Madhya Pradesh']),
 ('odisha', 'Pattachitra', '#b8321f', '#3d5f8f', '#f0b23a', '#1f1a17', '#2a0f0a', 'Painted red ground, indigo, yellow ochre, lampblack, burnt shell', ['Odisha']),
 ('mumbai', 'Mumbai monsoon', '#4d6173', '#5f7f95', '#f5b935', '#f2ac00', '#1a2630', 'Rain cloud, the Arabian Sea, Marine Drive lights, taxi roofs, wet road', ['Maharashtra']),
 ('coast', 'Goan coast', '#5fd0bd', '#22a7ae', '#ffa48c', '#bf4a14', '#073b44', 'Shallows, open bay, painted balconies, laterite rock, deep water', ['Goa', 'Lakshadweep', 'Puducherry']),
 ('hampi', 'Hampi boulders', '#d3a283', '#6fa3a0', '#e9b04f', '#2c6433', '#36200f', 'Granite at sunset, the Tungabhadra, late sun, banana groves, temple shadow', ['Karnataka']),
 ('hyderabad', 'Hyderabad pearls', '#dedbe4', '#a9b4c4', '#e3a0b0', '#38323f', '#25212b', 'Pearl, moonlit lime plaster, rose attar, bidri metal, black inlay', ['Telangana', 'Andhra Pradesh']),
 ('silk', 'Kanchipuram silk', '#7d1734', '#a83e58', '#f5bd3d', '#f2b01e', '#410b1c', 'Arakku maroon, kumkum, turmeric, gold zari, deep weave', ['Tamil Nadu']),
 ('andaman', 'Andaman deep', '#04202a', '#06303c', '#2fae9d', '#45e0c0', '#e6f7f5', 'Deep water at night, reef edge, lagoon, glowing plankton, foam', ['Andaman and Nicobar Islands'], NIGHT),
]
out, places, bad, note = {}, {}, [], []
for key, name, page, sea, lit, act, ink, src, states, *night in P:
    best = lambda bg, dark: max(('#ffffff', dark), key=lambda c: ratio(c, bg))
    dark = tint(act, .2, .04); o = dict(page=page)
    if night:
        L = lch(page)[0]
        o |= dict(pageInk=ink, surf=tint(page, L + .055, .05), soft=tint(page, L + .13, .055), soft2=tint(page, L + .19, .06), ink=ink, quiet=tint(sea, .8, .035), act=act, actInk=dark, strong=act,
                  sea=sea, world=tint(sea, L + .11, .045), india=tint(sea, L + .22, .055), lit=lit, litInk=tint(lit, .17, .04), line=tint(sea, .75, .06), shade=tint(page, max(.1, L - .06), .03))
    else:
        strong, l = act, lch(act)[0]
        while ratio(strong, tint(page, .95, .026)) < 5: l -= .01; strong = tint(act, l, .2)
        o |= dict(pageInk=best(page, ink), surf='#ffffff', soft=tint(page, .95, .026), soft2=tint(page, .895, .045), ink=ink, quiet=tint(ink, .45, .045), act=act, actInk=best(act, dark), strong=strong,
                  sea=sea, world=tint(sea, min(.88, lch(sea)[0] + .12), .055), india=tint(page, .982, .014), lit=lit, litInk=ink, line=tint(ink, .4, .08), shade=tint(sea, .42, .07))
        if ratio(ink, lit) < 4.5: o['litInk'] = best(lit, ink)
    for label, a, b, need in [('text', 'ink', 'surf', 7), ('text on tint', 'ink', 'soft2', 7), ('quiet', 'quiet', 'surf', 4.5), ('quiet on tint', 'quiet', 'soft', 4.5), ('button', 'actInk', 'act', 4.5), ('page', 'pageInk', 'page', 4.5),
                              ('accent text', 'strong', 'surf', 4.5), ('visited label', 'litInk', 'lit', 4.5), ('button edge', 'act', 'surf', 1.8), ('visited or not', 'lit', 'india', 1.45), ('coast', 'sea', 'india', 1.5 if not night else 1.3), ('borders', 'line', 'india', 3)]:
        r = ratio(o[a], o[b])
        if r < need: bad.append(f'{name}: {label} {r:.2f}, needs {need}')
    out[key] = dict(name=name, src=src.split(', '), night=bool(night), **o)
    for s in states: places[s] = key
def apart(a, b): return sum(w * math.dist(lab(a[k]), lab(b[k])) for k, w in (('page', .45), ('act', .3), ('sea', .15), ('lit', .1)))
pairs = sorted((apart(a, b), a['name'], b['name']) for a, b in itertools.combinations(out.values(), 2))
bad += [f'{a} and {b} are too alike ({d:.3f})' for d, a, b in pairs if d < .07]
known = {g['properties']['name'] for g in json.loads((root / 'data/india.topo.json').read_text())['objects']['states']['geometries']}
if known ^ set(places): bad.append(f'states without a palette, or misspelt: {sorted(known ^ set(places))}')
print(len(out), 'palettes for', len(places), 'states and territories. Closest pairs:', [(round(d, 3), a, b) for d, a, b in pairs[:4]])
if bad: sys.exit('\n'.join(bad))
f = root / 'js/themes.js'; tail = f.read_text(); tail = tail[tail.index('export function loadLook'):]
f.write_text('// Written by tools/build-themes.py: change palettes there.\n// src says what page, sea, lit, act and ink come from. lit: visited states, act: main buttons, strong: accent as text.\nimport { read, write } from \'./keep.js\';\n\nexport const THEMES = {\n'
  + ''.join(f'  {k}: {json.dumps(v, ensure_ascii=False)},\n' for k, v in out.items()) + '};\n\nconst BY_STATE = ' + json.dumps(places) + ';\nexport const themeOf = (state) => BY_STATE[state];\n\n' + tail.replace('look.dark', 'look.night'))
