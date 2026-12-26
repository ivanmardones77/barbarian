# python herramientas/sonidos.py <carpeta con nombre_semilla_*.flac> [nombre=semilla,semilla ...] -> arte/son/*.mp3
# De las tomas de MOSS-SoundEffect (varias por sonido) elige las mejores, recorta al ataque, nivela y pasa a mp3. Imprime la tabla para revisar.
import sys, glob, os, subprocess, numpy as np
from scipy.signal import butter, sosfilt
S = 48000; DE = sys.argv[1]
# elegidas a mano mirando la tabla; de hacha solo salieron retumbos y usa los silbidos más graves de la espada. En los fondos se suman las tomas: cuerpo grave y detalle agudo
FIJO = {'corte': [12, 13], 'hacha': [1, 11], 'fuego': [2, 11], 'cripta': [1, 11], 'trono': [11], 'puente': [2, 11], 'grada': [1], 'rie': [1]} | {k: [int(x) for x in v.split(',')] for k, v in (a.split('=') for a in sys.argv[2:])}
# nombre: (cuántas, segundos máximos, nivel dB RMS en 50 ms del ataque)
QUE = dict(acero=(3, 1.8, -11), desvio=(2, 1.6, -10), corte=(2, .5, -10), hacha=(2, .6, -11), carne=(3, .6, -10), tajo=(2, 1.4, -9), hueso=(2, .6, -11), bombo=(1, 1.6, -6), timbal=(2, .8, -6), paso=(3, .4, -13),
           cadena=(1, 2.2, -14), cuerno=(1, 4, -11), vitor=(2, 4, -12), ruge=(1, 2.8, -6), jadeo=(3, .6, -7), quejaB=(2, .8, -6), muereB=(1, 2.4, -6), quejaO=(2, .9, -7), rie=(1, 4, -6), muereO=(1, 2.8, -7), gruñe=(3, 1.2, -7))
CICLO, MARGEN = 7, .25; LECHO = ('grada', 'fuego', 'cripta', 'trono', 'puente')  # CICLO igual que en src/audio.js

def abre(f): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(S), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(float)
def env(d, ms): n = int(S * ms / 1000); return np.sqrt(np.convolve(d * d, np.ones(n) / n, 'same') + 1e-12)
db = lambda x: 20 * np.log10(x + 1e-9)
def guarda(d, nom, kb):
    os.makedirs('arte/son', exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(S), '-ac', '1', '-i', '-', '-b:a', f'{kb}k', f"arte/son/{nom.replace('ñ', 'n')}.mp3"], input=d.astype(np.float32).tobytes(), check=True)
def techo(d): return np.where(abs(d) > .8, np.sign(d) * (.8 + .18 * np.tanh((abs(d) - .8) / .18)), d)

def golpe(d, nom, dura, nivel):
    d = sosfilt(butter(2, 35, 'high', fs=S, output='sos'), d); e = env(d, 5); p = e.max(); fuerte = np.nonzero(e > p * .12)[0]
    i = max(0, fuerte[0] - int(.004 * S)); pico = int(np.argmax(env(d, 20)))
    atras = dict(acero=.02, desvio=.02, carne=.02, tajo=.02, hueso=.02, paso=.02, quejaO=.12, quejaB=.12).get(nom)
    if atras: i = max(i, int(np.argmax(e)) - int(atras * S))  # el impacto, al instante: algunas tomas traen antes un roce flojo
    if nom in ('corte', 'hacha'): i = pico - int(.12 * S); d = np.pad(d, (max(0, -i), 0)); i = max(0, i)  # el silbido culmina siempre a los 120 ms: main.js lo adelanta esa cuenta
    q = d[i:i + int(dura * S)].copy(); f = min(len(q), int(.25 * dura * S)); q[-f:] *= np.linspace(1, 0, f) ** 2; q[:96] *= np.linspace(0, 1, 96)
    vivo = np.nonzero(env(q, 20) > 10 ** (-50 / 20) * p)[0]; q = q[:min(len(q), vivo[-1] + 960)]
    q *= 10 ** (nivel / 20) / env(q, 50).max(); return techo(q)
def mide(d):  # limpieza: un solo ataque, energía por encima de 300 Hz y poco ruido de fondo
    e = env(d, 15); p = e.max(); alto = e > p * .4; ataques = int(np.sum(np.diff(alto.astype(int)) == 1) + alto[0]); w = abs(np.fft.rfft(d)) ** 2; fr = np.fft.rfftfreq(len(d), 1 / S)
    return dict(ataques=ataques, pico=np.argmax(e) / S, agudo=100 * w[fr > 300].sum() / w.sum(), centro=(w * fr).sum() / w.sum(), fondo=db(np.percentile(e, 5) / p), max=db(abs(d).max()))
def bucle(tomas, nivel):
    n, x = CICLO * S, S; c = 0
    for d in tomas:
        d = sosfilt(butter(2, [140, 5000], 'band', fs=S, output='sos'), d)  # los graves de un fondo solo gastan volumen y el aire agudo suena a siseo
        i = min(S // 2, len(d) - n - x); assert i >= 0, 'toma corta'; q = d[i:i + n + x].copy(); k = np.sqrt(np.linspace(0, 1, x)); q[:x] = q[:x] * k + q[n:] * k[::-1]; q = q[:n]  # la cola se funde con el principio
        c = c + q * min(1 / np.sqrt((q * q).mean()), 8 / abs(q).max())  # las gotas y chispas sueltas no se aplastan
    m = int(MARGEN * S); c = np.concatenate([c[-m:], c, c[:m]]); return techo(c * min(10 ** (nivel / 20) / np.sqrt((c * c).mean()), .95 / abs(c).max()))

for nom in [*QUE, *LECHO]:
    T = {}
    for f in sorted(glob.glob(f"{glob.escape(DE)}/{'corte' if nom == 'hacha' else nom}_*.flac")): T[int(os.path.basename(f).split('_')[1])] = abre(f)
    if not T: print('FALTA', nom); continue
    M = {s: mide(d) for s, d in T.items()}; es = nom in LECHO; cuantas = 1 if es else QUE[nom][0]
    nota = lambda s: (0 if es else abs(M[s]['ataques'] - 1) * 10 + max(0, M[s]['fondo'] + 40) * .5) - M[s]['agudo'] * .05 + (1000 if nom not in ('bombo', 'timbal') and M[s]['agudo'] < 20 else 0)  # sin nada por encima de 300 Hz es un retumbo: un móvil no lo suena
    elige = FIJO.get(nom) or sorted(T, key=nota)[:cuantas]
    for s, m in M.items(): print(f"{nom:8}{s} {'*' if s in elige else ' '} ataques {m['ataques']:2} pico {m['pico']:.2f}s  >300Hz {m['agudo']:3.0f}%  centro {m['centro']:5.0f} Hz  fondo {m['fondo']:4.0f} dB")
    if es: guarda(bucle([T[s] for s in elige], -14 if nom == 'grada' else -20), nom + '1', 80)
    else:
        for i, s in enumerate(elige): guarda(golpe(T[s], nom, *QUE[nom][1:]), f'{nom}{i + 1}', 112)
