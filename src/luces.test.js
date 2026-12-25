import assert from 'node:assert'; import { ShaderChunk as S } from '../vendor/three.module.min.js'; import { aligeraLuces } from './luces.js';
const n = (t, x) => t.split(x).length - 1, sombra = S.shadowmap_pars_fragment; aligeraLuces(false);
assert.equal(n(S.lights_fragment_begin, '> 0. ) RE_Direct( directLight'), 3); assert.equal(n(S.lights_fragment_begin, 'directLight.direction ) > 0. )'), 3); assert.equal(S.shadowmap_pars_fragment, sombra); // el PC conserva sus sombras
Object.assign(S, { lights_fragment_begin: 'RE_Direct( directLight ( directLight.visible && receiveShadow )' }); aligeraLuces(true); assert.equal(n(S.shadowmap_pars_fragment, 'float esq'), 1);
assert.throws(() => { S.lights_fragment_begin = ''; aligeraLuces(true); }); console.log('luces OK');
