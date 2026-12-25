import * as T from '../vendor/three.module.min.js';
// Sin nada del navegador al cargar: los tests de node también pasan por aquí
// las luces dibujan la versión ligera que va detrás en el índice (sombra.py)
export const sombraLigera = o => { const lod = o.geometry, corte = lod.userData.cuerpo; if (!corte) return; lod.setDrawRange(0, corte); o.onBeforeShadow = () => lod.setDrawRange(corte, Infinity); o.onAfterShadow = () => lod.setDrawRange(0, corte); };
export const ESLABON = globalThis.matchMedia?.('(pointer:coarse)').matches ? [4, 8] : [6, 12]; // caras de cada eslabón: en el trono las cadenas eran 60.000 triángulos por cuadro
// Cada luchador son hasta 11 piezas y cada luz las dibujaba una a una. Comparten esqueleto y corte, así que para las luces van juntas en una malla que en pantalla no pinta nada
export const sombraJunta = mallas => { for (const side of [T.FrontSide, T.DoubleSide]) {
  const L = mallas.filter(o => o.material.side === side && !o.material.alphaTest); if (L.length < 2) continue;
  const ix = [], A = { position: [], skinIndex: [], skinWeight: [], aCorte: [] }, origen = [];
  for (const o of L) {
    const { index, attributes: a, userData } = o.geometry, de = new Map(); o.castShadow = false;
    for (let i = userData.cuerpo || 0; i < index.count; i++) { const v = index.getX(i); if (!de.has(v)) { de.set(v, A.position.length / 3); origen.push([o.geometry, v]); for (const k in A) for (let c = 0; c < a[k].itemSize; c++) A[k].push(a[k].getComponent(v, c)); } ix.push(de.get(v)); }
  }
  const g = new T.BufferGeometry(); for (const k in A) g.setAttribute(k, k === 'skinIndex' ? new T.Uint16BufferAttribute(A[k], 4) : new T.Float32BufferAttribute(A[k], { position: 3, aCorte: 1 }[k] || 4)); g.userData.de = origen; g.setIndex(ix); g.setDrawRange(0, 0);
  const [o] = L, m = new T.SkinnedMesh(g, new T.MeshBasicMaterial({ side, colorWrite: false, depthWrite: false })); m.position.copy(o.position); m.quaternion.copy(o.quaternion); m.scale.copy(o.scale); m.frustumCulled = false; m.castShadow = true; m.customDepthMaterial = o.customDepthMaterial;
  m.onBeforeShadow = () => g.setDrawRange(0, Infinity); m.onAfterShadow = () => g.setDrawRange(0, 0); o.parent.add(m); m.bind(o.skeleton, o.bindMatrix);
} };
