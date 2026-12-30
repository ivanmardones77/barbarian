# python herramientas/carteles.py -> arte/{descenso,paso}_{alta,ancha}.webp: los carteles del inicio, con el arte de cada juego (solo se leen sus carpetas)
import json, random
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter
D, R = Path('D:/WORK/CLAUDE/BARBARIAN-DESCENSO/arte/iconos'), Path('D:/WORK/CLAUDE/BARBARIAN-RASTAN/arte')
abre = lambda f: Image.open(f).convert('RGBA')
def cubre(im, W, H, x=.5, y=.5): # como object-fit: cover
    k = max(W / im.width, H / im.height); im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS); a, b = round((im.width - W) * x), round((im.height - H) * y); return im.crop((a, b, a + W, b + H))
def alto(im, h): return im.resize((round(im.width * h / im.height), h), Image.LANCZOS)
def cuadro(n, m, i): # un fotograma de la hoja: sus medidas van a escala completa y el dibujo al 80 %
    t = (R / f'{n}.js').read_text(encoding='utf8'); x, y, w, h, _, _, p = (json.JSONDecoder().raw_decode(t, t.index('{', t.index('.' + n)))[0][m]['f'][i] + [0])[:7]
    return abre(R / f'{n}{p or ""}.webp').crop([round(v * .8) for v in (x, y, x + w, y + h)])
def figura(lienzo, im, x, y, h, luz=1, color=None): # con un filo de luz del color del fondo, para que no parezca pegada
    im = alto(im, h).filter(ImageFilter.UnsharpMask(1.6, 70, 2)); a = im.getchannel('A'); im = ImageEnhance.Brightness(im).enhance(luz); im.putalpha(a)
    if color:
        filo = ImageChops.subtract(a, ImageChops.offset(a, 0, -max(3, h // 130)).filter(ImageFilter.GaussianBlur(3))).point(lambda v: v * .5); c = Image.new('RGBA', im.size, color); c.putalpha(filo); im.alpha_composite(c)
    lienzo.alpha_composite(im, (max(0, x), max(0, y)), (max(0, -x), max(0, -y)))
def brillo(lienzo, x, y, r, color, fuerza): # halo: suma luz
    m = Image.new('L', lienzo.size); ImageDraw.Draw(m).ellipse((x - r, y - r, x + r, y + r), fill=round(255 * fuerza)); m = m.filter(ImageFilter.GaussianBlur(r / 2.2))
    capa = Image.composite(Image.new('RGB', lienzo.size, color), Image.new('RGB', lienzo.size), m); return ImageChops.screen(lienzo.convert('RGB'), capa).convert('RGBA')
def roto(im, izq, der): # cantos de piedra partida en vez de un corte recto
    az = random.Random(7); m = Image.new('L', im.size, 255); d = ImageDraw.Draw(m); h = im.height
    for si, X, s in ((izq, 0, 1), (der, im.width, -1)):
        if si: d.polygon([(X - s, -1)] + [(X + s * (az.uniform(.02, .16) + .5 * (y / h) ** 2) * h, y) for y in range(0, h + 12, 12)] + [(X - s, h)], fill=0)
    im.putalpha(ImageChops.multiply(im.getchannel('A'), m.filter(ImageFilter.GaussianBlur(.8)))); return im
def guarda(im, n): im.convert('RGB').save(f'arte/{n}.webp', quality=84, method=6); print(n, im.size, Path(f'arte/{n}.webp').stat().st_size // 1024, 'KB')

def descenso(W, H, hero, x, y, fx):
    c = ImageEnhance.Brightness(cubre(abre(D / 'portada.webp'), W, H, fx, .3)).enhance(1.35); c = brillo(c, x + hero // 2, y + hero // 3, hero // 2, (20, 120, 110), .55)
    figura(c, abre(D / 'carga_heroe.webp'), x, y, hero); return c
guarda(descenso(1000, 1500, 1040, -20, 500, .52), 'descenso_alta'); guarda(descenso(1400, 760, 860, 560, 20, .5), 'descenso_ancha')

def paso(W, H, suelo, salto, uruk):
    c = Image.new('RGBA', (W, H)); cielo = abre(R / 'cielo.webp'); c.alpha_composite(cubre(cielo, W, round(suelo * .8), .72, 1)); k = H / 1008
    pega = lambda n, h, x, y, luz=1: c.alpha_composite((lambda im: im.crop((x, 0, x + W, im.height)))(ImageEnhance.Brightness(alto(abre(R / f'{n}.webp'), h)).enhance(luz)), (0, y))
    hr = max(round(H * .74), round(W * .5)); pega('montes', round(H * .34), min(round(H * .75), round(H * .34 * 4.19) - W), round(suelo * .8 - H * .30), 1.5); pega('ruinas', hr, min(round(H * .62), round(hr * 2.33) - W), round(suelo - hr * .76), 1.35)
    c = brillo(c, W // 2, suelo + H // 12, min(W, H) // 2, (255, 92, 20), .6)
    hl = H - suelo - round(H * .07); pega('lava', hl, 300, H - hl, 1.25)
    piso = alto(abre(R / 'puente.webp'), round(H * .2)); corte = round(W * .56) # el hueco que salta: camino a los dos lados y lava en medio
    for a, x in ((roto(piso.crop((0, 0, round(W * .19), piso.height)), 0, 1), 0), (roto(piso.crop((500, 0, 500 + W - corte, piso.height)), 1, 0), corte)): c.alpha_composite(ImageEnhance.Brightness(a).enhance(1.35), (x, suelo))
    h, x = uruk; figura(c, cuadro('orco', 'golpe', 12), x, suelo + round(H * .035) - h, h, 1.35, (255, 120, 40, 255))
    h, x, y = salto; figura(c, cuadro('barbaro', 'salto', 4), x, y, h, 1.3, (255, 150, 70, 255)); return brillo(c, W // 2, H, min(W, H) // 2, (255, 80, 10), .3)
guarda(paso(1000, 1500, 1010, (690, 90, 400), (440, 600)), 'paso_alta'); guarda(paso(1400, 760, 560, (510, 500, 30), (430, 960)), 'paso_ancha')

# Runas de guerra: el Coloso en la sala del trono y las cinco runas del tablero
import base64, io, re
def runas(W, H, hero, x, y, sitios):
    c = ImageEnhance.Brightness(cubre(abre(R / 'fondo.webp'), W, H, .5, .5)).enhance(.85)
    c = brillo(c, x + hero // 3, y + hero // 3, hero // 2, (90, 30, 150), .45)
    figura(c, cuadro('barbaro', 'reto', 14), x, y, hero, 1.3, (255, 150, 70, 255))
    t = Path('D:/WORK/CLAUDE/BARBARIAN-MATCH3/original_v21.html').read_text(encoding='utf8')
    fichas = json.loads(re.search(r'const A=(\{.*?\});const \$', t).group(1))['icons']
    for f, (fx, fy, lado), color in zip(fichas, sitios, [(255, 140, 30), (220, 60, 40), (255, 200, 40), (40, 160, 255), (170, 80, 255)]):
        c = brillo(c, fx, fy, round(lado * .75), color, .8)
        im = abre(io.BytesIO(base64.b64decode(f.split(',')[1]))).resize((lado, lado), Image.LANCZOS)
        c.alpha_composite(im, (fx - lado // 2, fy - lado // 2))
    return c
guarda(runas(1000, 1500, 840, 90, 250, [(280, 420, 170), (300, 840, 180), (500, 1040, 200), (710, 830, 180), (720, 410, 170)]), 'runas_alta')
guarda(runas(1400, 760, 640, 500, 40, [(330, 300, 150), (400, 520, 170), (1010, 180, 150), (1080, 410, 190), (950, 590, 160)]), 'runas_ancha')
