# python herramientas/sangre.py -> arte/tex/sangre.webp: 16 salpicaduras de Ivan en rejilla 4x4, todas volando hacia la derecha
import glob, numpy as np
from PIL import Image
from scipy import ndimage as nd
L = 448
# el orden es el de CELDA en src/efectos.js; '-' = volteada
ORDEN = '33 02 -40 37 03 -38 36 39 18 25 09 08 32 23 16 01'.split()
hoja = np.zeros((L * 4, L * 4, 4), 'u1')
for k, n in enumerate(ORDEN):
    f, = glob.glob(f'drive/SPRITES_SANGRE_GORE_V05/sprites-sangre/SANGRE_{n.lstrip("-")}_*.png'); a = np.asarray(Image.open(f)).astype('f4')
    et, m = nd.label(nd.binary_dilation(a[..., 3] > 24, iterations=2)); tam = np.bincount(et.ravel()); tam[0] = 0
    for i, c in enumerate(nd.find_objects(et), 1): # restos de la celda vecina: tocan el borde y no son la mancha principal
        if i != tam.argmax() and (c[0].start == 0 or c[1].start == 0 or c[0].stop == a.shape[0] or c[1].stop == a.shape[1]): a[et == i] = 0
    r, g, b = a[..., 0], a[..., 1], a[..., 2]; g[:] = np.minimum(g, np.maximum(b, r * .16)); b[:] = np.minimum(b, np.maximum(g, r * .1)) # verde del croma y brillos rosas
    h, w = a.shape[:2]; x, y = np.minimum(np.arange(w), np.arange(w)[::-1]), np.minimum(np.arange(h), np.arange(h)[::-1]); a[..., 3] *= np.clip(x / 14, 0, 1) * np.clip(y / 14, 0, 1)[:, None] # sin cortes rectos
    s = Image.fromarray(a.clip(0, 255).astype('u1')); s = s.transpose(Image.FLIP_LEFT_RIGHT) if n[0] == '-' else s; s.thumbnail((L - 8, L - 8), Image.LANCZOS)
    X, Y = k % 4 * L + (L - s.width) // 2, k // 4 * L + (L - s.height) // 2; hoja[Y:Y + s.height, X:X + s.width] = np.asarray(s)
Image.fromarray(hoja).save('arte/tex/sangre.webp', quality=84, method=6)
