// Sin nada del navegador al cargar: los tests de node también pasan por aquí
// las luces dibujan la versión ligera que va detrás en el índice (sombra.py)
export const sombraLigera = o => { const lod = o.geometry, corte = lod.userData.cuerpo; if (!corte) return; lod.setDrawRange(0, corte); o.onBeforeShadow = () => lod.setDrawRange(corte, Infinity); o.onAfterShadow = () => lod.setDrawRange(0, corte); };
export const ESLABON = globalThis.matchMedia?.('(pointer:coarse)').matches ? [4, 8] : [6, 12]; // caras de cada eslabón: en el trono las cadenas eran 60.000 triángulos por cuadro
