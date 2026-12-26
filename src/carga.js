// La pantalla de carga: la espada se pone al rojo con el progreso real
const $ = i => document.getElementById(i), cl = document.body.classList, espera = ms => new Promise(r => setTimeout(r, ms));
const CONSEJOS = [
  'Bloquea justo antes del golpe: desvías el acero y el rival queda abierto.',
  'Si los aceros se traban, espera al destello y empuja. Quien se adelanta, pierde el pulso.',
  'Con el rival abierto, contraataca: le quitas media vida. El segundo contraataque es una ejecución.',
  'El golpe bajo no se bloquea: desvíalo o rueda. Su aviso es un anillo, no una estrella.',
  'El giro corta la cabeza si el filo llega justo al cuello: ni pegado ni lejos.',
  'Si te agachas, el golpe alto y el giro te pasan por encima.',
  'Una patada rompe el bloqueo del rival y lo deja aturdido. A ti también te lo pueden hacer.',
  'Cuando el rival se tambalea, vencido, tienes un instante para rematarlo.',
  'Cada remate corta por un sitio: giro, la cabeza; alto, el brazo; medio, el torso; bajo, la pierna.',
  'El giro es lento. Si fallas, quedas vendido.',
  'No aporrees: un golpe parado te frena el brazo y el rival contesta. Para, espera y castiga.',
  'El rival aprende: si repites siempre el mismo golpe, te lo espera.'];
let hecho = 0, nombre = '', k = Math.floor(Math.random() * CONSEJOS.length);
$('consejo').textContent = CONSEJOS[k];
const gira = setInterval(async () => { $('consejo').style.opacity = 0; await espera(350); if (cl.contains('fallo')) return; $('consejo').textContent = CONSEJOS[k = (k + 1) % CONSEJOS.length]; $('consejo').style.opacity = 1; }, 5500);
$('fallo').onclick = () => location.reload();

export function avance(p, etapa = nombre) {
  if (cl.contains('fallo')) return;
  hecho = Math.max(hecho, Math.min(1, p)); nombre = etapa; const n = Math.round(hecho * 100);
  $('portada').style.setProperty('--p', hecho); $('etapa').textContent = `${nombre} · ${n} %`; $('forja').setAttribute('aria-valuenow', n);
}
// deja pintar la barra antes de un trabajo pesado; con la pestaña oculta no hay cuadros, así que también vale el reloj
export const respira = () => Promise.race([new Promise(r => requestAnimationFrame(() => setTimeout(r))), espera(120)]);
export async function listo() { avance(1, 'Al rojo vivo'); await espera(550); clearInterval(gira); cl.remove('cargando'); }
export function falla() {
  if (cl.contains('fallo')) return; cl.add('fallo'); clearInterval(gira);
  $('etapa').textContent = 'La forja se ha apagado'; $('consejo').style.opacity = 1; $('consejo').textContent = 'No se ha podido cargar el juego. Comprueba la conexión y vuelve a intentarlo.'; $('fallo').focus();
}

// el paquete: 4 bytes con el largo del índice, el índice [[nombre, tipo, bytes]] y los archivos seguidos
export async function abre(blob) {
  const n = new DataView(await blob.slice(0, 4).arrayBuffer()).getUint32(0, true), R = {}; let i = 4 + n;
  for (const [nom, tipo, largo] of JSON.parse(await blob.slice(4, i).text())) { R[nom] = blob.slice(i, i + largo, tipo); i += largo; }
  if (i !== blob.size) throw new Error('paquete incompleto'); return R;
}
// lo bajado se queda en el navegador: la caché normal no guarda archivos tan grandes. Sin sitio o en privado, se baja y ya está
const caja = () => caches.open('barbarian');
export const barre = async urls => { try { const c = await caja(), q = urls.map(u => new URL(u, location).href); for (const k of await c.keys()) if (!q.includes(k.url)) await c.delete(k); } catch {} }; // versiones viejas
export async function baja({ url, bytes }, alAvanzar) {
  let b; try { b = await (await (await caja()).match(url))?.blob(); } catch {}
  if (b?.size !== bytes) { b = await trae(url, bytes, alAvanzar); caja().then(c => c.put(url, new Response(b))).catch(() => {}); } alAvanzar(1);
  return Object.fromEntries(Object.entries(await abre(b)).map(([n, b]) => [n, URL.createObjectURL(b)]));
}
async function trae(url, bytes, alAvanzar) {
  const corta = new AbortController(); let reloj; const vigila = () => { clearTimeout(reloj); reloj = setTimeout(() => corta.abort(new Error('la descarga se ha parado')), 25000); };
  try {
    vigila(); const r = await fetch(url, { signal: corta.signal }); if (!r.ok) throw new Error('descarga ' + r.status);
    const trozos = [], lee = r.body.getReader(); let van = 0;
    for (let t; !(t = await lee.read()).done;) { vigila(); trozos.push(t.value); van += t.value.length; alAvanzar(van / bytes); }
    if (van !== bytes) throw new Error('descarga incompleta');
    return new Blob(trozos);
  } finally { clearTimeout(reloj); }
}
