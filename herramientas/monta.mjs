// node herramientas/monta.mjs -> juego/index.html (con servidor), BARBARIAN.html (todo dentro, doble clic) y la web: index.html ligero + web/
import { createRequire } from 'node:module'; import fs from 'node:fs'; import { createHash } from 'node:crypto'; import { gzipSync } from 'node:zlib'; import { execFileSync } from 'node:child_process';
const esbuild = createRequire('D:/WORK/CLAUDE/OpenMontage/remotion-composer/')('esbuild');
const lee = f => f.endsWith('.glb') ? gzipSync(fs.readFileSync(f), { level: 9 }) : fs.readFileSync(f); // los modelos viajan comprimidos y main.js los abre: la mitad de peso sin perder nada
const js = (await esbuild.build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2022', charset: 'utf8', write: false })).outputFiles[0].text.replaceAll('</script', '<\\/script');
const html = fs.readFileSync('src/index.html', 'utf8'), tipo = f => ({ glb: 'application/gzip', webp: 'image/webp', woff2: 'font/woff2', mp3: 'audio/mpeg' })[f.split('.').pop()], b64 = f => `data:${tipo(f)};base64,${lee(f).toString('base64')}`;
const SUELTOS = { FUENTE: 'cormorant-garamond.woff2', LOGO: 'logo.webp', PORTADA: 'portada.webp', VERTICAL: 'portada_vertical.webp', FRIA: 'espada_fria.webp', VIVA: 'espada_viva.webp', DESCENSO_ALTA: 'descenso_alta.webp', DESCENSO_ANCHA: 'descenso_ancha.webp', PASO_ALTA: 'paso_alta.webp', PASO_ANCHA: 'paso_ancha.webp', RUNAS_ALTA: 'runas_alta.webp', RUNAS_ANCHA: 'runas_ancha.webp' };
const pon = (de, c) => Object.entries({ ...Object.fromEntries(Object.entries(SUELTOS).map(([k, f]) => [k, de(f)])), CODIGO: c }).reduce((h, [k, v]) => h.replaceAll(`%${k}%`, () => v), html), mb = f => (fs.statSync(f).size / 2 ** 20).toFixed(1) + ' MiB';
// con doble clic (file:) el navegador no deja leer los datos sueltos: se salta al archivo que lo lleva todo dentro
const salta = d => `<script>if(location.protocol==='file:')location.replace('${d}BARBARIAN.html')</script>`;
fs.mkdirSync('juego', { recursive: true }); fs.writeFileSync('juego/index.html', pon(f => '../arte/' + f, `${salta('../')}<script>${js}</script>`));
if (!process.argv.includes('rapido')) {
  const R = [...['arena.glb', 'cripta.glb', 'trono.glb', 'puente.glb', 'barbaro.glb', 'orco.glb', 'verdugo.glb', 'veterano.glb', 'duelista.glb'], ...['tex', 'puente', 'son'].flatMap(d => fs.readdirSync('arte/' + d).map(f => d + '/' + f))];
  fs.writeFileSync('BARBARIAN.html', pon(f => b64('arte/' + f), `<script>window.RECURSOS=${JSON.stringify(Object.fromEntries(R.map(f => [f, b64('arte/' + f)])))}</script><script>${js}</script>`));
  // la web: portada al instante y lo pesado en paquetes, unos para PC y otros para móvil, sin modelos ni animaciones de Mixamo sueltos en el repo. El 0 es lo común; luego uno por rival con su escenario, en el orden de RIVALES
  const DE = [/^orco\.glb/, /^(verdugo|cripta)\.glb|\/(campana|gargola|columna|sarcofago|antorcha|verja)/, /^(veterano|trono)\.glb|\/(pilar|trono_calavera|colgante|candelabro)/, /^(duelista|puente)\.glb|^puente\/|\/(estatua|rocalava)/], v = b => createHash('sha256').update(b).digest('hex').slice(0, 10); // el sello evita mezclar una web nueva con datos viejos del navegador
  const lotes = [R.filter(f => !DE.some(d => d.test(f))), ...DE.map(d => R.filter(f => d.test(f)))]; lotes[2 + 1].push('tex/estandarte.webp'); // el trono lo comparte con el foso
  fs.mkdirSync('web', { recursive: true }); execFileSync('python', ['../herramientas/paquete.py', '../juego/paquetes', ...R], { cwd: 'arte', stdio: 'inherit' });
  const empaqueta = quien => lotes.map((fs_, k) => { // cada equipo baja solo sus mallas, y el móvil las texturas ya a su tamaño
    const datos = fs_.map(f => lee(`juego/paquetes/${quien}/${f}`)), indice = Buffer.from(JSON.stringify(fs_.map((f, i) => [f, tipo(f), datos[i].length]))), n = Buffer.alloc(4); n.writeUInt32LE(indice.length); const P = Buffer.concat([n, indice, ...datos]);
    if (P.length > 95 * 2 ** 20) throw new Error('GitHub no admite archivos de más de 100 MB: parte el paquete');
    fs.writeFileSync(`web/${quien}${k}.bin`, P); return { url: `web/${quien}${k}.bin?v=${v(P)}`, bytes: P.length };
  }), paquetes = { pc: empaqueta('pc'), movil: empaqueta('movil') };
  for (const f of Object.values(SUELTOS)) fs.copyFileSync('arte/' + f, 'web/' + f);
  fs.writeFileSync('index.html', pon(f => `web/${f}?v=${v(fs.readFileSync('arte/' + f))}`, `${salta('')}<script>window.PAQUETES=${JSON.stringify(paquetes)}</script><script>${js}</script>`));
  console.log('BARBARIAN.html', mb('BARBARIAN.html'), '| web: index.html', mb('index.html'), ...Object.entries(paquetes).flatMap(([q, l]) => ['|', q, l.map(p => (p.bytes / 2 ** 20).toFixed(1)).join(' · '), '=', (l.reduce((s, p) => s + p.bytes, 0) / 2 ** 20).toFixed(1), 'MiB']));
}
console.log('juego/index.html', (js.length / 1024).toFixed(0), 'KiB');
