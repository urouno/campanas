// Une la app con la hoja simulada, sin internet.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
export const Lector = require('../js/lector.js');
const memoria = new Map();
globalThis.localStorage = { getItem: (k) => memoria.get(k) ?? null, setItem: (k, v) => memoria.set(k, String(v)), removeItem: (k) => memoria.delete(k) };
globalThis.location = { hostname: 'localhost' };
export const Datos = require('../js/datos.js');
export const C = require('../js/calculos.js');
export const red = { cae: false, caeDespues: false, veces: 0 };
export function conecta(hoja) {
  globalThis.fetch = async (u, o) => {
    red.veces++;
    if (red.cae) throw new TypeError('sin red');
    const r = hoja.manda(o.body);
    if (red.caeDespues) { red.caeDespues = false; throw new TypeError('se cortó al contestar'); }
    return { json: async () => r };
  };
}
export const DIR = 'http://localhost:9/hoja';
