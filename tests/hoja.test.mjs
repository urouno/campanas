import test from 'node:test';
import assert from 'node:assert/strict';
import { hojaSimulada } from './hoja-simulada.mjs';
import { Datos, C, red, conecta, DIR } from './comun.mjs';

const CLAVE = '4826';
const nueva = async () => { const h = hojaSimulada(); h.menu('ponerClave', CLAVE); conecta(h); await Datos.conectar(DIR, CLAVE); return h; };
const ren = (f, g, r, x = {}) => ({ inicio: f, fin: f, campana: 'Camp A', campana_id: '1', conjunto: 'Conj', conjunto_id: '2', anuncio: 'Foto 1', anuncio_id: '3', gasto: g, resultados: r, impresiones: 1000, alcance: 500, clics: 20, clics_enlace: 10, indicador: 'actions:onsite_conversion.messaging_conversation_started_7d', atribucion: '', ...x });
const listo = () => Datos.sincronizar();
const gasto = () => C.sumar(Datos.rendimiento.filter((r) => r.vigente)).gasto;
async function base() { const h = await nueva(); const m = Datos.guardar('marca', { nombre: 'Marca' }); const cu = Datos.guardar('cuenta', { nombre: 'Cuenta', moneda: 'MXN' }, null, m.id); await listo(); return { h, m, cu }; }

test('sin clave o con otra clave no entrega nada', () => {
  const h = hojaSimulada();
  assert.equal(h.manda({ accion: 'leer' }).error, 'sin_clave');
  for (const mala of ['123', '12345', 'abcd', '']) { h.menu('ponerClave', mala); assert.equal(h.manda({ accion: 'entrar', clave: mala }).error, 'sin_clave'); }
  h.menu('ponerClave', CLAVE);
  for (const clave of ['', '0000', null, CLAVE + '1']) assert.deepEqual(h.manda({ accion: 'entrar', clave }), { ok: false, error: 'clave' });
  for (const x of [{ clave: CLAVE }, { pase: '' }, { pase: CLAVE }, { pase: 'x'.repeat(64) }]) assert.deepEqual(h.manda({ accion: 'leer', ...x }), { ok: false, error: 'clave' });
  const { pase } = h.manda({ accion: 'entrar', clave: CLAVE });
  assert.equal(pase.length, 64); assert.equal(h.manda({ accion: 'leer', pase }).ok, true);
  assert.equal(h.manda('{roto').ok, false);
});

test('cada 5 fallos bloquea cada vez más, sin sacar a los conectados', () => {
  const reloj = { ms: Date.parse('2026-12-23T16:42:00Z') }, h = hojaSimulada({ reloj }), entra = (clave) => h.manda({ accion: 'entrar', clave });
  h.menu('ponerClave', CLAVE); const { pase } = entra(CLAVE);
  for (const min of [15, 60, 240, 960, 1440, 1440]) {
    for (let i = 0; i < 5; i++) assert.equal(entra('0000').error, 'clave');
    assert.deepEqual(entra(CLAVE), { ok: false, error: 'bloqueada', minutos: min });
    assert.equal(h.manda({ accion: 'leer', pase }).ok, true);
    reloj.ms += min * 60000;
  }
  assert.equal(entra(CLAVE).ok, true);
  h.menu('ponerClave', '1111'); assert.equal(h.manda({ accion: 'leer', pase }).error, 'clave');
  assert.equal(entra(CLAVE).error, 'clave'); assert.equal(entra('1111').ok, true);
});

test('si cambia la clave, lo pendiente se sube al volver a entrar', async () => {
  const { h, m } = await base(); h.menu('ponerClave', '1111');
  Datos.guardar('campana', { nombre: 'Pendiente', estado: 'planeada' }, null, m.id); await listo();
  assert.equal(Datos.estado, 'clave'); assert.equal(Datos.pendientes, 1);
  await assert.rejects(Datos.conectar(DIR, CLAVE)); assert.equal(Datos.pendientes, 1);
  await Datos.conectar(DIR, '1111'); await listo();
  assert.equal(Datos.pendientes, 0); assert.equal(h.ver('Registros').filter((f) => String(f).includes('Pendiente')).length, 1);
});

test('lo guardado regresa igual al abrir en otro dispositivo', async () => {
  const { h, m, cu } = await base();
  const c = Datos.guardar('campana', { nombre: '=PELIGRO()', estado: 'planeada', cuenta: cu.id, notas: 'Línea 1\nLínea 2 "ñ"' }, null, m.id);
  await listo(); assert.equal(h.formulas().length, 0);
  await Datos.desconectar(); await Datos.conectar(DIR, CLAVE);
  assert.deepEqual(Datos.leer(c.id), c); assert.equal(Datos.pendientes, 0);
});

test('sin internet se queda pendiente y luego se guarda una sola vez', async () => {
  const { h, m } = await base();
  red.cae = true; const c = Datos.guardar('campana', { nombre: 'X', estado: 'planeada' }, null, m.id); await listo();
  assert.equal(Datos.estado, 'sinred'); assert.equal(Datos.pendientes, 1);
  red.cae = false; red.caeDespues = true; await listo(); assert.equal(Datos.pendientes, 1);
  await listo(); assert.equal(Datos.pendientes, 0);
  assert.equal(h.ver('Registros').filter((f) => f[0] === c.id).length, 1);
});

test('una carga repetida no duplica, una corrección reemplaza y deshacer regresa', async () => {
  const { h, cu } = await base();
  const f = [ren('2026-12-01', 100, 4), ren('2026-12-02', 50, 2)];
  const a = await Datos.cargar(cu.id, f, 'a.csv', 'Meta Ads'); assert.equal(a.nuevos, 2); assert.equal(gasto(), 150);
  await assert.rejects(Datos.cargar(cu.id, f, 'a.csv', 'Meta Ads'), /nada nuevo/); assert.equal(gasto(), 150);
  const p = Datos.previa(cu.id, [ren('2026-12-02', 55, 3), ren('2026-12-03', 10, 1)]); assert.deepEqual([p.nuevos, p.cambian, p.iguales], [1, 1, 0]);
  const b = await Datos.cargar(cu.id, [ren('2026-12-02', 55, 3), ren('2026-12-03', 10, 1)], 'b.csv', 'Meta Ads'); assert.equal(gasto(), 165);
  await assert.rejects(Datos.deshacer(a.carga), /más reciente/); assert.equal(gasto(), 165);
  await Datos.deshacer(b.carga); assert.equal(gasto(), 150);
  await Datos.desconectar(); await Datos.conectar(DIR, CLAVE); assert.equal(gasto(), 150); assert.equal(Datos.lista('campana')[0].estado, 'activa');
  await Datos.deshacer(a.carga); assert.equal(gasto(), 0); assert.equal(Datos.lista('campana').length, 0);
  assert.equal(h.formulas().length, 0);
});

test('no cuenta doble un día con otro detalle', async () => {
  const { cu } = await base(); await Datos.cargar(cu.id, [ren('2026-12-01', 100, 4)], 'a.csv', 'Meta Ads');
  const p = Datos.previa(cu.id, [ren('2026-12-01', 100, 4, { conjunto: '', conjunto_id: '', anuncio: '', anuncio_id: '' })]); assert.equal(p.chocan, 1);
  const q = Datos.previa(cu.id, [ren('2026-12-01', 100, 4, { fin: '2026-12-07' })]); assert.equal(q.chocan, 1);
});

test('si la conexión se corta a media carga, no queda a medias ni se duplica al reintentar', async () => {
  const { h, cu } = await base(); red.caeDespues = false; const f = [ren('2026-12-01', 100, 4)];
  const buena = globalThis.fetch; globalThis.fetch = async (u, o) => { const r = await buena(u, o); if (JSON.parse(o.body).rendimiento) throw new TypeError('corte'); return r; };
  await assert.rejects(Datos.cargar(cu.id, f, 'a.csv', 'Meta Ads'), /cortó/); assert.equal(gasto(), 0);
  globalThis.fetch = buena; await assert.rejects(Datos.cargar(cu.id, f, 'a.csv', 'Meta Ads'), /nada nuevo/);
  assert.equal(gasto(), 100); assert.equal(h.ver('Rendimiento').length, 2);
});

test('si otro dispositivo cambió la hoja, la carga se recalcula', async () => {
  const { h, m, cu } = await base();
  h.manda({ pase: h.manda({ accion: 'entrar', clave: CLAVE }).pase, accion: 'guardar', envio: 'z', registros: [{ id: 'otra', tipo: 'campana', marca: m.id, nombre: 'De otro', datos: '{"nombre":"De otro","estado":"planeada"}', creado: '2026-12-01 10:00:00', modificado: '2026-12-01 10:00:00', borrado: 0 }] });
  await Datos.cargar(cu.id, [ren('2026-12-01', 100, 4)], 'a.csv', 'Meta Ads');
  assert.equal(Datos.lista('campana').length, 2); assert.equal(gasto(), 100);
});

test('reglas: no borra con historial, un plan por mes, fechas y cantidades válidas', async () => {
  const { m, cu } = await base(); await Datos.cargar(cu.id, [ren('2026-12-01', 100, 4)], 'a.csv', 'Meta Ads');
  const c = Datos.lista('campana')[0];
  assert.throws(() => Datos.borrar(c.id), /historial/);
  assert.throws(() => Datos.guardar('campana', { nombre: ' ', estado: 'activa' }, null, m.id), /nombre/);
  assert.throws(() => Datos.guardar('campana', { nombre: 'a', estado: 'activa', inicio: '2026-12-10', fin: '2026-12-01' }, null, m.id), /fin/);
  assert.throws(() => Datos.guardar('cargo', { fecha: '2026-02-31', importe: 1 }, null, m.id), /fecha/);
  Datos.guardar('presupuesto', { mes: '2026-12', monto: 4000, reparto: { x: 10 } }, null, m.id); Datos.guardar('presupuesto', { mes: '2026-12', monto: 5000 }, null, m.id);
  const p = Datos.lista('presupuesto'); assert.equal(p.length, 1); assert.equal(p[0].monto, 5000); assert.deepEqual(p[0].reparto, { x: 10 });
  Datos.guardar('campana', { ...c, presupuesto_planeado: '1200' }, c.id); assert.ok(Datos.lista('cambio').some((x) => /1200/.test(x.texto)));
  await listo();
});

test('las versiones anteriores quedan en la hoja', async () => {
  const { h, m } = await base(); const c = Datos.guardar('campana', { nombre: 'Uno', estado: 'planeada' }, null, m.id); await listo();
  Datos.guardar('campana', { ...c, nombre: 'Dos' }, c.id); await listo(); Datos.borrar(c.id); await listo();
  const v = h.ver('Versiones').filter((f) => f[0] === c.id); assert.equal(v.length, 2); assert.match(v[0][1], /Uno/);
  Datos.borrar(c.id, false); await listo(); assert.equal(Datos.leer(c.id).borrado, false);
});

test('los leads salen sin teléfono, nombre ni plática', async () => {
  const { h, m } = await base(); const id = 'x'.repeat(30);
  const s = new h.Hoja('Seguimiento'); h.otras.set(id, { getSheetByName: () => s, getSpreadsheetTimeZone: () => 'America/Mexico_City' });
  s.getRange(1, 1, 3, 11).setNumberFormat('@').setValues([['Teléfono', 'Coordinador', 'Origen', 'Folio', 'Nombre', 'Asignado el', 'Último estatus', 'Fecha del estatus', 'Información obtenida', 'Preguntar el', 'Preguntas sin respuesta'], ['4610000000', 'Ana', 'Campaña', '', 'Pedro Secreto', '01/12/2026', 'Sí le alcanza · cita', '05/12/2026', 'dato privado', '', '0'], ['4611111111', 'Ana', 'Messenger', '', '', '02/12/2026', '', '', '', '', '0']]);
  h.mundo.escribe_(h.ss.insertSheet('Ajustes', 1), 2, [['leads:' + m.id, 'https://docs.google.com/spreadsheets/d/' + id + '/edit']], 'Ajustes');
  const r = await Datos.traerLeads(); const t = JSON.stringify(r);
  assert.deepEqual(r[m.id], [['Ana', 'Campaña', '2026-12-01', 'Sí le alcanza', '2026-12-05'], ['Ana', 'Messenger', '2026-12-02', '', '']]);
  assert.doesNotMatch(t, /461|Pedro|privado|cita/);
});

test('lo que se escribe directo en la hoja llega sin volver a conectar', async () => {
  const { h, m, cu } = await base();
  h.mundo.poner_('Registros', [['pagox1', 'cargo', m.id, '', JSON.stringify({ fecha: '2026-11-30', concepto: 'Cobro de Meta', importe: 4500, moneda: 'MXN', cuenta: cu.id }), '2026-12-26 12:15:00', '2026-12-26 12:15:00', 0]], false);
  assert.equal(await Datos.sincronizar(), false); assert.equal(Datos.lista('cargo').length, 0);
  assert.equal(await Datos.sincronizar(true), true); assert.equal(Datos.lista('cargo')[0].importe, 4500);
  assert.equal(await Datos.sincronizar(true), false);
  const n = Datos.lista('cargo').length; Datos.guardar('cargo', { fecha: '2026-12-01', importe: 10, concepto: 'Ajuste' }, null, m.id); await Datos.sincronizar(true);
  assert.equal(Datos.lista('cargo').length, n + 1); assert.equal(Datos.pendientes, 0);
});

test('el saldo dice cuánto queda y avisa a tiempo', async () => {
  const { createRequire } = await import('node:module'); const An = createRequire(import.meta.url)('../js/analisis.js');
  const filas = []; for (let d = '2026-12-10'; d <= '2026-12-25'; d = C.mas(d, 1)) filas.push({ inicio: d, fin: d, gasto: 100, resultados: 4 });
  const x = An.saldo({ saldo: 1950, fecha: '2026-12-26', filas, corte: '2026-12-25' });
  assert.deepEqual([x.queda, x.ritmo, x.dias, x.hasta], [1950, 100, 19, '2027-01-14']);
  assert.equal(An.saldo({ saldo: 500, fecha: '2026-12-23', filas, corte: '2026-12-25' }).queda, 300);
  assert.equal(An.saldo({ filas, corte: '2026-12-25' }), null);
  const av = (saldo) => An.alertas({ saldos: [{ id: 'c', ...An.saldo({ saldo, fecha: '2026-12-26', filas, corte: '2026-12-25' }) }], filas, campanas: [], conjuntos: [], anuncios: [], corte: '2026-12-25', hoy: '2026-12-26', par: {}, pesos: String }).lista.filter((a) => a.clave === 'saldo:c')[0]?.nivel;
  assert.deepEqual([av(1950), av(600), av(200), av(0)], [undefined, 'atento', 'mal', 'mal']);
});
