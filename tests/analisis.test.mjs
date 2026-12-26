import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const pide = createRequire(import.meta.url), An = pide('../js/analisis.js'), C = pide('../js/calculos.js');
const HOY = '2026-06-30', CORTE = C.mas(HOY, -1), pesos = (n) => '$' + n.toFixed(2);
let n = 0;
// Un anuncio con el mismo gasto y mensajes cada día, entre dos fechas contadas hacia atrás desde el corte.
const dias = (anuncio, conjunto, campana, de, a, gasto, res) => Array.from({ length: de - a + 1 }, (_, i) => { const f = C.mas(CORTE, -de + i); return { id: 'r' + n++, campana, conjunto, anuncio, inicio: f, fin: f, gasto, resultados: typeof res === 'function' ? res(i) : res, impresiones: 1000, clics: 20, clics_enlace: 10, indicador: 'mensajes' }; });
const campanas = [{ id: 'c1', nombre: 'Uno' }, { id: 'c2', nombre: 'Dos' }], conjuntos = [{ id: 'j1', nombre: 'Caro', campana: 'c1', presupuesto: 50 }, { id: 'j2', nombre: 'Barato', campana: 'c2', presupuesto: 40 }], anuncios = [{ id: 'a1', nombre: 'A1', conjunto: 'j1', campana: 'c1' }, { id: 'a2', nombre: 'A2', conjunto: 'j2', campana: 'c2' }];
const base = { campanas, conjuntos, anuncios, corte: CORTE, ref: 25 };
const caro = dias('a1', 'j1', 'c1', 20, 0, 50, 1), barato = dias('a2', 'j2', 'c2', 20, 0, 40, 4);
const alertas = (filas, x = {}) => An.alertas({ ...base, filas, hoy: HOY, pesos, ...x }).lista.map((a) => a.clave.split(':')[0]);

test('recomienda pasar dinero del conjunto caro al barato, poco a poco', () => {
  const [r, ...mas] = An.recomienda({ ...base, filas: [...caro, ...barato] });
  assert.equal(mas.length, 0); assert.equal(r.clave, 'mover:j1:j2'); assert.equal(r.conf, 'alta'); assert.equal(r.monto, 10);
  assert.ok(r.min > 0 && r.min < r.max);
});
test('no recomienda con poca diferencia, pocos datos o conjuntos recién abiertos', () => {
  assert.equal(An.recomienda({ ...base, filas: [...caro, ...dias('a2', 'j2', 'c2', 20, 0, 40, 1)] }).length, 0);
  assert.equal(An.recomienda({ ...base, filas: [...caro, ...dias('a2', 'j2', 'c2', 5, 0, 40, 4)] }).length, 0);
  assert.equal(An.recomienda({ ...base, filas: [...caro, ...dias('a2', 'j2', 'c2', 20, 0, 4, (i) => (i % 5 ? 0 : 1))] }).length, 0);
});
test('un cambio a la vez: espera a medir el anterior', () => {
  const filas = [...caro, ...barato], con = (d) => An.recomienda({ ...base, filas, hechas: [{ aplicada: C.mas(CORTE, -d) }] }).length;
  assert.equal(con(3), 0); assert.equal(con(13), 0); assert.equal(con(14), 1);
  assert.equal(An.recomienda({ ...base, filas, cambios: [{ campana: 'c1', fecha: C.mas(CORTE, -2) }] })[0].espera, C.mas(CORTE, 5));
});
test('señala el anuncio que jala hacia abajo a su conjunto', () => {
  const x = [{ id: 'a2', nombre: 'A2', conjunto: 'j2', campana: 'c2' }, { id: 'a3', nombre: 'A3', conjunto: 'j2', campana: 'c2' }];
  const r = An.recomienda({ ...base, anuncios: x, filas: [...barato, ...dias('a3', 'j2', 'c2', 20, 0, 30, 0)] });
  assert.deepEqual(r.map((y) => y.clave), ['apagar:a3']);
});
test('avisa si el gasto se detuvo, y no por un día flojo', () => {
  assert.ok(alertas([...caro, ...dias('a2', 'j2', 'c2', 20, 1, 40, 4)].filter((r) => r.inicio < CORTE)).includes('parado'));
  assert.ok(!alertas(caro.map((r) => (r.inicio === CORTE ? { ...r, gasto: 15 } : r))).includes('parado'));
});
test('avisa de varios días sin mensajes', () => {
  assert.ok(alertas(dias('a1', 'j1', 'c1', 20, 0, 50, (i) => (i > 16 ? 0 : 2))).includes('cero'));
  assert.ok(!alertas(dias('a1', 'j1', 'c1', 20, 0, 50, (i) => (i > 19 ? 0 : 2))).includes('cero'));
});
test('avisa si un anuncio perdió fuerza contra su arranque', () => {
  const v = [...dias('a1', 'j1', 'c1', 40, 20, 50, 4), ...dias('a1', 'j1', 'c1', 19, 0, 50, 1)];
  assert.ok(alertas(v).includes('cansado')); assert.ok(!alertas(dias('a1', 'j1', 'c1', 40, 0, 50, 2)).includes('cansado'));
});
test('meta del mes en riesgo', () => {
  const plan = { mes: '2026-06', monto: 3000, meta: 100 }, con = (esp, opt) => An.alertas({ ...base, filas: caro, hoy: HOY, pesos, plan, cierreM: { faltan: 1, esp, opt, real: { resultados: 50 } } }).lista.find((a) => a.clave.startsWith('meta'))?.nivel;
  assert.equal(con(80, 110), 'atento'); assert.equal(con(80, 90), 'mal'); assert.equal(con(120, 130), undefined);
});
test('seguimiento: compara 14 días antes y después, sin contar el día del cambio', () => {
  const ap = C.mas(CORTE, -14), v = (r2) => [...dias('a1', 'j1', 'c1', 28, 15, 50, 1), ...dias('a1', 'j1', 'c1', 14, 0, 50, r2)], s = (r2, a = ap) => An.seguimiento({ filas: v(r2), aplicada: a, corte: CORTE });
  assert.equal(s(3).fue, 'mejor'); assert.equal(s(1).fue, 'igual'); assert.equal(s(0).fue, 'peor'); assert.equal(s(3).x.n, 14); assert.equal(s(3).y.n, 14);
  assert.equal(s(3, C.mas(CORTE, -4)).faltan, 10); assert.equal(s(3, HOY).van, 0);
});
test('costo por lead que califica solo con estatus suficientes', () => {
  const l = (n_, si, con) => Array.from({ length: n_ }, (_, i) => ['Ana', 'Campaña', C.mas(CORTE, -9), i < si ? 'Sí le alcanza' : i < con ? 'No contesta' : '', '']);
  const k = An.califican({ leads: [...l(20, 5, 12), ['Ana', 'Messenger', CORTE, 'Sí le alcanza', '']], filas: caro, corte: CORTE });
  assert.equal(k.n, 20); assert.equal(k.listo, true); assert.equal(k.costo, 100);
  assert.equal(An.califican({ leads: l(20, 1, 3), filas: caro, corte: CORTE }).listo, false); assert.equal(An.califican({ leads: [], filas: caro, corte: CORTE }), null);
});
test('el resumen no repite el mismo tema', () => {
  const rec = { de: { id: 'j1' }, a: { id: 'j2' } }, r = An.resumen([{ clave: 'bueno:j2', nivel: 'bien' }, { clave: 'parado', nivel: 'mal' }, { clave: 'ctr:c1', nivel: 'atento' }], [rec]);
  assert.deepEqual(r.map((x) => x.k), ['mal', 'rec', 'atento']);
});
