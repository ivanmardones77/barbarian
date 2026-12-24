# python herramientas/sangre.py -> arte/tex/sangre.webp: 39 de las 40 salpicaduras de Ivan en rejilla 8x5, todas volando hacia la derecha
import glob, numpy as np
from PIL import Image
from scipy import ndimage as nd
L, C, F = 384, 8, 5
# el orden es el de CELDA en src/efectos.js; '-' = volteada
# la 26 (corazón) queda fuera: en el foso daba risa
ORDEN = '''33 02 -40 -34 31  37 03 21 35 07  -38 36 06  39 18 24 15 13  25 09 27
 08 32 23 16 01 14 28 19 10  20 11 30 05  04 17 12 29 22'''.split()
hoja = np.zeros((L * F, L * C, 4), 'u1')
for k, n in enumerate(ORDEN):
    f, = glob.glob(f'drive/SPRITES_SANGRE_GORE_V05/sprites-sangre/SANGRE_{n.lstrip("-")}_*.png'); a = np.asarray(Image.open(f)).astype('f4')
    et, m = nd.label(nd.binary_dilation(a[..., 3] > 24, iterations=2)); tam = np.bincount(et.ravel()); tam[0] = 0
    for i, c in enumerate(nd.find_objects(et), 1): # restos de la celda vecina: tocan el borde y no son la mancha principal
        if i != tam.argmax() and (c[0].start == 0 or c[1].start == 0 or c[0].stop == a.shape[0] or c[1].stop == a.shape[1]): a[et == i] = 0
    r, g, b = a[..., 0], a[..., 1], a[..., 2]; hueso = (np.minimum(g, b) > r * .4) & (r > 140) if n == '14' else np.zeros(r.shape, bool); luz = r.copy(); g[:] = np.minimum(g, np.maximum(b, r * .16)); b[:] = np.minimum(b, np.maximum(g, r * .1)) # verde del croma y brillos rosas
    a[hueso, :3] = luz[hueso, None] * [.86, .78, .63]
    h, w = a.shape[:2]; x, y = np.minimum(np.arange(w), np.arange(w)[::-1]), np.minimum(np.arange(h), np.arange(h)[::-1]); a[..., 3] *= np.clip(x / 14, 0, 1) * np.clip(y / 14, 0, 1)[:, None] # sin cortes rectos
    s = Image.fromarray(a.clip(0, 255).astype('u1')); s = s.transpose(Image.FLIP_LEFT_RIGHT) if n[0] == '-' else s; s.thumbnail((L - 8, L - 8), Image.LANCZOS)
    X, Y = k % C * L + (L - s.width) // 2, k // C * L + (L - s.height) // 2; hoja[Y:Y + s.height, X:X + s.width] = np.asarray(s)
Image.fromarray(hoja).save('arte/tex/sangre.webp', quality=84, method=6)
