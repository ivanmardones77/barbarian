# python herramientas/espada.py -> arte/espada_fria.webp y espada_viva.webp: el mandoble de Ivan tumbado, frío y al rojo, para la pantalla de carga
import numpy as np
from PIL import Image
from scipy import ndimage as nd
a = np.asarray(Image.open('drive/BIBLIOTECA_ARMAS_MANDOBLE_V02/biblioteca-armas-turnaround/coloso/A01_mandoble_frente_v02.webp').convert('RGB')).astype('f4')[:, 800:1250]
fondo = np.median(np.concatenate([a[:, :30], a[:, -30:]], 1), 1)[:, None]; d = np.abs(a - fondo).max(2)
et, n = nd.label(d > 30); m = nd.binary_opening(nd.binary_fill_holes(et == np.bincount(et.ravel())[1:].argmax() + 1), iterations=1)
al = nd.gaussian_filter(nd.binary_erosion(m, iterations=1).astype('f4'), .9); lum = a.mean(2) / 255
frio = a / 255 * [.62, .66, .74] * 1.25
y = np.arange(a.shape[0])[:, None]; hoja = np.clip((775 - y) / 25, 0, 1) # solo arde la hoja; la guarda recibe el resplandor
det = np.clip((lum - nd.gaussian_filter(lum * al, 9) / np.maximum(nd.gaussian_filter(al, 9), .05)) * 3.2 + .62, 0, 1); borde = np.clip(nd.distance_transform_edt(m) / 26, 0, 1); q = np.clip(det * .8 + borde * .35, 0, 1)
vivo = np.dstack([np.clip(q * 2.1, 0, 1), np.clip(q * 1.5 - .5, 0, 1) ** 1.3, np.clip(q * 1.9 - 1.25, 0, 1) ** 1.6]); cerca = np.clip(1 - (y - 775) / 330, 0, 1)
vivo = vivo * hoja[..., None] + (a / 255 * np.array([1.5, 1.05, .7])) * (.55 + .6 * cerca[..., None]) * (1 - hoja[..., None])
P = 40; pad = lambda x: np.pad(x, ((P, P), (P, P)) + ((0, 0),) * (x.ndim - 2)); al, vivo, frio, h2 = pad(al), pad(vivo), pad(frio), pad(np.broadcast_to(hoja, al.shape))
hal = np.clip(nd.gaussian_filter(al * h2, 13) * .85, 0, 1); A = np.maximum(al, hal); V = (vivo * al[..., None] + np.array([1., .27, .04]) * (hal * (1 - al))[..., None]) / np.maximum(al + hal * (1 - al), 1e-3)[..., None]
for nom, c, alfa in (('fria', frio, al), ('viva', V, A)):
    i = Image.fromarray((np.dstack([c, alfa]).clip(0, 1) * 255).astype('u1')).transpose(Image.ROTATE_270); i.save(f'arte/espada_{nom}.webp', quality=86, method=6); print(nom, i.size)
