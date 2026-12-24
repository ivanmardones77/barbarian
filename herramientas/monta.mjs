// node herramientas/monta.mjs -> juego/index.html (con servidor), BARBARIAN.html (todo dentro, doble clic) y la web: index.html ligero + web/
import { createRequire } from 'node:module'; import fs from 'node:fs'; import { createHash } from 'node:crypto'; import { gzipSync } from 'node:zlib';
const esbuild = createRequire('D:/WORK/CLAUDE/OpenMontage/remotion-composer/')('esbuild');
const lee = f => f.endsWith('.glb') ? gzipSync(fs.readFileSync(f), { level: 9 }) : fs.readFileSync(f); // los modelos viajan comprimidos y main.js los abre: la mitad de peso sin perder nada
const js = (await esbuild.build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2022', charset: 'utf8', write: false })).outputFiles[0].text.replaceAll('</script', '<\\/script');
const html = fs.readFileSync('src/index.html', 'utf8'), tipo = f => ({ glb: 'application/gzip', webp: 'image/webp', woff2: 'font/woff2' })[f.split('.').pop()], b64 = f => `data:${tipo(f)};base64,${lee(f).toString('base64')}`;
const SUELTOS = { FUENTE: 'cormorant-garamond.woff2', LOGO: 'logo.webp', PORTADA: 'portada.webp', VERTICAL: 'portada_vertical.webp', FRIA: 'espada_fria.webp', VIVA: 'espada_viva.webp' };
const pon = (de, c) => Object.entries({ ...Object.fromEntries(Object.entries(SUELTOS).map(([k, f]) => [k, de(f)])), CODIGO: c }).reduce((h, [k, v]) => h.replace(`%${k}%`, () => v), html), mb = f => (fs.statSync(f).size / 2 ** 20).toFixed(1) + ' MiB';
fs.mkdirSync('juego', { recursive: true }); fs.writeFileSync('juego/index.html', pon(f => '../arte/' + f, `<script>${js}</script>`));
if (!process.argv.includes('rapido')) {
  const R = [...['arena.glb', 'cripta.glb', 'trono.glb', 'barbaro.glb', 'orco.glb', 'verdugo.glb', 'veterano.glb'], ...fs.readdirSync('arte/tex').map(f => 'tex/' + f)];
  fs.writeFileSync('BARBARIAN.html', pon(f => b64('arte/' + f), `<script>window.RECURSOS=${JSON.stringify(Object.fromEntries(R.map(f => [f, b64('arte/' + f)])))}</script><script>${js}</script>`));
  // la web: portada al instante y lo pesado en un solo paquete, sin modelos ni animaciones de Mixamo sueltos en el repo
  const datos = R.map(f => lee('arte/' + f)), indice = Buffer.from(JSON.stringify(R.map((f, i) => [f, tipo(f), datos[i].length]))), n = Buffer.alloc(4); n.writeUInt32LE(indice.length); const P = Buffer.concat([n, indice, ...datos]);
  if (P.length > 95 * 2 ** 20) throw new Error('GitHub no admite archivos de más de 100 MB: parte el paquete');
  fs.mkdirSync('web', { recursive: true }); fs.writeFileSync('web/datos.bin', P); const v = b => createHash('sha256').update(b).digest('hex').slice(0, 10); // el sello evita mezclar una web nueva con datos viejos del navegador
  for (const f of Object.values(SUELTOS)) fs.copyFileSync('arte/' + f, 'web/' + f);
  fs.writeFileSync('index.html', pon(f => `web/${f}?v=${v(fs.readFileSync('arte/' + f))}`, `<script>window.PAQUETE={url:"web/datos.bin?v=${v(P)}",bytes:${P.length}}</script><script>${js}</script>`));
  console.log('BARBARIAN.html', mb('BARBARIAN.html'), '| web: index.html', mb('index.html'), '+ datos.bin', mb('web/datos.bin'));
}
console.log('juego/index.html', (js.length / 1024).toFixed(0), 'KiB');
