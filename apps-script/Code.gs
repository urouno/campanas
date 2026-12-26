/**
 * Campañas · datos en Google
 *
 * Guarda en esta hoja los datos de la app Campañas y los entrega solo a quien manda la clave.
 * Aquí no hay datos, claves ni direcciones: este archivo puede ser público.
 *
 * Cómo se instala: LEEME.md, en esta misma carpeta.
 * Si cambias este archivo: Implementar → Administrar implementaciones → lápiz → Versión: «Nueva versión» → Implementar.
 */

const TABLAS = {
  Registros: ['id', 'tipo', 'marca', 'nombre', 'datos', 'creado', 'modificado', 'borrado'],
  Rendimiento: ['id', 'marca', 'cuenta', 'campana', 'conjunto', 'anuncio', 'nombre de la campaña', 'nombre del anuncio', 'inicio', 'fin', 'gasto', 'resultados', 'impresiones', 'alcance', 'clics', 'clics_enlace', 'indicador', 'atribucion', 'carga', 'vigente', 'reemplaza'],
  Cargas: ['id', 'marca', 'cuenta', 'archivo', 'fuente', 'hecha', 'detalle', 'deshecha'],
  Versiones: ['id', 'datos', 'borrado', 'guardado'],
  Ajustes: ['clave', 'valor'],
};
const NUMEROS = ['gasto', 'resultados', 'impresiones', 'alcance', 'clics', 'clics_enlace', 'vigente', 'borrado'];
const TIPOS = ['marca', 'cuenta', 'campana', 'conjunto', 'anuncio', 'cambio', 'cargo', 'presupuesto', 'diagnostico'];
const CLAVE_VALIDA = /^\d{4}$/;

// ───────── Menú de la hoja ─────────
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Campañas').addItem('Poner o cambiar la clave', 'ponerClave').addToUi();
}

function ponerClave() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('Clave de Campañas', 'Escribe 4 números. Los dispositivos ya conectados tendrán que escribirla de nuevo.', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const clave = r.getResponseText().trim();
  if (!CLAVE_VALIDA.test(clave)) {
    ui.alert('No la cambié', 'Deben ser 4 números, sin letras ni espacios.', ui.ButtonSet.OK);
    return;
  }
  const p = propiedades_();
  p.setProperty('CLAVE', huella_('campanas:' + clave)); // se guarda su huella, no la clave
  ['PASES', 'FALLOS', 'BLOQUEO'].forEach((x) => p.deleteProperty(x));
  ui.alert('Clave guardada', 'Escríbela igual en la app.', ui.ButtonSet.OK);
}

// ───────── Entrar ─────────
/**
 * La clave de 4 números solo sirve para conectar un dispositivo. Si es correcta, la hoja le da un pase largo, que es lo
 * que usa después. Cada 5 intentos fallidos nadie puede conectar otro dispositivo por un rato, cada vez más largo; los
 * que ya tienen pase siguen trabajando.
 */
function entrar_(p, clave) {
  const pr = propiedades_();
  const espera = Number(pr.getProperty('BLOQUEO')) - Date.now();
  if (espera > 0) return { ok: false, error: 'bloqueada', minutos: Math.ceil(espera / 60000) };
  if (huella_('campanas:' + String(p.clave || '').trim()) !== clave) {
    const fallos = (Number(pr.getProperty('FALLOS')) || 0) + 1;
    pr.setProperty('FALLOS', String(fallos));
    if (fallos % 5 === 0) pr.setProperty('BLOQUEO', String(Date.now() + Math.min(15 * Math.pow(4, fallos / 5 - 1), 1440) * 60000));
    return { ok: false, error: 'clave' };
  }
  const pase = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  pr.setProperty('PASES', JSON.stringify([huella_('pase:' + pase)].concat(pases_()).slice(0, 12)));
  pr.deleteProperty('FALLOS');
  return { ok: true, pase: pase };
}

function pases_() {
  return JSON.parse(propiedades_().getProperty('PASES') || '[]');
}

// ───────── Lo que contesta a la app ─────────
function doGet() {
  return ContentService.createTextOutput('La hoja de Campañas está lista. Pega esta dirección en la app.');
}

function doPost(e) {
  try {
    const p = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const clave = propiedades_().getProperty('CLAVE');
    if (!clave) return json_({ ok: false, error: 'sin_clave' });
    if (p.accion === 'entrar') return json_(aSolas_(() => entrar_(p, clave)));
    if (pases_().indexOf(huella_('pase:' + String(p.pase || ''))) < 0) return json_({ ok: false, error: 'clave' });
    if (p.accion === 'leer') return json_(aSolas_(() => leer_(p)));
    if (p.accion === 'guardar') return json_(aSolas_(() => guardar_(p)));
    if (p.accion === 'leads') return json_(leads_());
    return json_({ ok: false, error: 'accion' });
  } catch (err) {
    return json_({ ok: false, error: 'hoja', detalle: String((err && err.message) || err).slice(0, 200) });
  }
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function propiedades_() {
  return PropertiesService.getScriptProperties();
}

function rev_() {
  return Number(propiedades_().getProperty('REV')) || 1;
}

/** Una petición a la vez: dos guardados juntos no se mezclan. */
function aSolas_(haz) {
  const candado = LockService.getScriptLock();
  if (!candado.tryLock(20000)) return { ok: false, error: 'ocupada' };
  try {
    return haz();
  } finally {
    SpreadsheetApp.flush();
    candado.releaseLock();
  }
}

// ───────── Leer ─────────
function leer_(p) {
  const rev = rev_();
  if (Number(p.rev) === rev) return { ok: true, igual: true, rev: rev };
  return { ok: true, rev: rev, registros: filas_('Registros'), rendimiento: { columnas: TABLAS.Rendimiento, filas: crudo_('Rendimiento') }, cargas: filas_('Cargas') };
}

function hoja_(nombre) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let h = ss.getSheetByName(nombre);
  if (!h) {
    const cols = TABLAS[nombre];
    h = ss.insertSheet(nombre, ss.getNumSheets());
    h.getRange(1, 1, 1, cols.length).setNumberFormat('@').setValues([cols]).setFontWeight('bold');
    h.setFrozenRows(1);
  }
  return h;
}

function crudo_(nombre) {
  const h = hoja_(nombre);
  const n = h.getLastRow() - 1;
  if (n < 1) return [];
  const cols = TABLAS[nombre];
  return h.getRange(2, 1, n, cols.length).getValues().map((f) => f.map((v, i) => {
    if (NUMEROS.indexOf(cols[i]) >= 0) return v === '' ? null : Number(v);
    return v instanceof Date ? Utilities.formatDate(v, SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone(), 'yyyy-MM-dd') : String(v);
  }));
}

function filas_(nombre) {
  const cols = TABLAS[nombre];
  return crudo_(nombre).map((f) => {
    const o = {};
    cols.forEach((c, i) => { o[c] = f[i]; });
    return o;
  }).filter((o) => o.id);
}

// ───────── Guardar ─────────
/**
 * p.registros: fichas completas. p.rendimiento: renglones nuevos. p.apagar y p.encender: cuáles dejan de contar o vuelven.
 * p.cargas: archivos cargados o deshechos. p.base: la revisión con la que se hicieron las cuentas; si la hoja ya cambió, no se toca nada.
 * p.envio: número único. Si la app repite un envío porque se fue el internet, no se guarda dos veces.
 */
function guardar_(p) {
  const pr = propiedades_();
  const rev = rev_();
  if (p.envio && pr.getProperty('ENVIO') === String(p.envio)) return { ok: true, rev: rev, repetido: true };
  if (p.base !== undefined && Number(p.base) !== rev) return { ok: false, error: 'atrasada', rev: rev };
  const registros = (p.registros || []).map(registro_);
  const nuevos = (p.rendimiento || []).map((r) => {
    if (!id_(r.id) || !fecha_(r.inicio) || !fecha_(r.fin)) throw new Error('Un renglón de resultados no es válido.');
    return TABLAS.Rendimiento.map((c) => (NUMEROS.indexOf(c) >= 0 ? numero_(r[c]) : texto_(r[c])));
  });
  const cargas = (p.cargas || []).map((c) => {
    if (!id_(c.id)) throw new Error('Una carga no es válida.');
    return TABLAS.Cargas.map((k) => texto_(c[k]));
  });
  if (!registros.length && !nuevos.length && !cargas.length && !(p.apagar || []).length && !(p.encender || []).length) return { ok: true, rev: rev };

  if (registros.length) poner_('Registros', registros, true);
  if (nuevos.length || (p.apagar || []).length || (p.encender || []).length) rendimiento_(nuevos, p.apagar || [], p.encender || []);
  if (cargas.length) poner_('Cargas', cargas, false);
  if (p.envio) pr.setProperty('ENVIO', String(p.envio));
  pr.setProperty('REV', String(rev + 1));
  return { ok: true, rev: rev + 1 };
}

function registro_(r) {
  if (!id_(r.id) || TIPOS.indexOf(r.tipo) < 0) throw new Error('Un registro no es válido.');
  const datos = JSON.stringify(JSON.parse(r.datos || '{}'));
  if (datos.length > 45000) throw new Error('Una ficha tiene demasiado texto.');
  return [r.id, r.tipo, texto_(r.marca), texto_(r.nombre), datos, texto_(r.creado), texto_(r.modificado), r.borrado ? 1 : 0];
}

/** Actualiza por id o agrega al final. Con versiones, lo que había antes se anota en «Versiones». */
function poner_(nombre, filas, versiones) {
  const h = hoja_(nombre);
  const n = Math.max(0, h.getLastRow() - 1);
  const ancho = TABLAS[nombre].length;
  const hay = n ? h.getRange(2, 1, n, ancho).getValues() : [];
  const lugar = {};
  hay.forEach((f, i) => { lugar[String(f[0])] = i; });
  const altas = [];
  const antes = [];
  const enAltas = {};
  filas.forEach((f) => {
    const i = lugar[f[0]];
    if (i === undefined) {
      if (enAltas[f[0]] === undefined) { enAltas[f[0]] = altas.length; altas.push(f); } else altas[enAltas[f[0]]] = f;
      return;
    }
    const v = hay[i];
    if (f.every((x, k) => String(x) === String(v[k]))) return;
    if (versiones && (String(v[4]) !== f[4] || Number(v[7]) !== f[7])) antes.push([f[0], String(v[4]), Number(v[7]), f[6]]);
    hay[i] = f;
    escribe_(h, i + 2, [f], nombre);
  });
  if (altas.length) escribe_(h, n + 2, altas, nombre);
  if (antes.length) {
    const hv = hoja_('Versiones');
    escribe_(hv, Math.max(2, hv.getLastRow() + 1), antes, 'Versiones');
  }
}

function rendimiento_(nuevos, apagar, encender) {
  const h = hoja_('Rendimiento');
  const cols = TABLAS.Rendimiento;
  const n = Math.max(0, h.getLastRow() - 1);
  const ids = n ? h.getRange(2, 1, n, 1).getValues().map((f) => String(f[0])) : [];
  if (ids.length && (apagar.length || encender.length)) {
    const rango = h.getRange(2, cols.indexOf('vigente') + 1, n, 1);
    const v = rango.getValues();
    const off = conjunto_(apagar);
    const on = conjunto_(encender);
    ids.forEach((id, i) => { if (off[id]) v[i][0] = 0; if (on[id]) v[i][0] = 1; });
    rango.setValues(v);
  }
  const ya = conjunto_(ids);
  const faltan = nuevos.filter((f) => !ya[f[0]]);
  if (faltan.length) escribe_(h, n + 2, faltan, 'Rendimiento');
}

function conjunto_(l) {
  const o = {};
  l.forEach((x) => { o[String(x)] = true; });
  return o;
}

function escribe_(h, fila, filas, nombre) {
  const cols = TABLAS[nombre];
  const ultima = fila + filas.length - 1;
  if (h.getMaxRows() < ultima) h.insertRowsAfter(h.getMaxRows(), ultima - h.getMaxRows());
  if (h.getMaxColumns() < cols.length) h.insertColumnsAfter(h.getMaxColumns(), cols.length - h.getMaxColumns());
  const formatos = cols.map((c) => (NUMEROS.indexOf(c) < 0 ? '@' : c === 'gasto' ? '#,##0.00' : '0'));
  h.getRange(fila, 1, filas.length, cols.length).setNumberFormats(filas.map(() => formatos)).setValues(filas);
}

// ───────── Leads ─────────
/**
 * Lee la hoja de seguimiento de cada marca (Ajustes: «leads:<marca>» y su enlace) y entrega solo coordinador, origen,
 * fecha y etiqueta del estatus. Nunca salen teléfonos, nombres ni lo que se platicó.
 */
const ESTATUS = ['No contesta', 'No le interesa', 'Interesado, falta revisar crédito', 'Sí le alcanza', 'No le alcanza', 'No contactado'];

function leads_() {
  const r = {};
  crudo_('Ajustes').forEach((f) => {
    const m = /^leads:(\w+)$/.exec(f[0]);
    const id = m && /[-\w]{25,}/.exec(f[1]);
    if (!id) return;
    const ss = SpreadsheetApp.openById(id[0]);
    const h = ss.getSheetByName('Seguimiento');
    if (!h) return;
    const v = h.getDataRange().getValues();
    const cab = v[0].map((c) => String(c).trim());
    const col = (n) => cab.indexOf(n);
    const zona = ss.getSpreadsheetTimeZone();
    const dia = (x) => {
      if (x instanceof Date) return Utilities.formatDate(x, zona, 'yyyy-MM-dd');
      const d = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(x).trim());
      return d ? d[3] + '-' + ('0' + d[2]).slice(-2) + '-' + ('0' + d[1]).slice(-2) : '';
    };
    r[m[1]] = v.slice(1).filter((x) => String(x[0]).trim()).map((x) => {
      const e = String(x[col('Último estatus')] || '').trim();
      return [String(x[col('Coordinador')] || ''), String(x[col('Origen')] || ''), dia(x[col('Asignado el')]), e ? ESTATUS.filter((t) => e.indexOf(t) === 0)[0] || 'Otro' : '', dia(x[col('Fecha del estatus')])];
    });
  });
  return { ok: true, leads: r };
}

// ───────── Revisión de lo que llega ─────────
function id_(v) {
  return /^[\w-]{1,60}$/.test(String(v || ''));
}

function fecha_(v) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(v || ''));
}

function numero_(v) {
  if (v === null || v === undefined || v === '') return '';
  const n = Number(v);
  if (!isFinite(n)) throw new Error('Llegó una cantidad que no es un número.');
  return n;
}

/** Un texto que empieza como fórmula lleva un espacio antes: la hoja lo enseña, no lo ejecuta. */
function texto_(v) {
  const t = String(v === null || v === undefined ? '' : v).slice(0, 45000);
  return /^[=+\-@']/.test(t) ? ' ' + t : t;
}

function huella_(texto) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, texto, Utilities.Charset.UTF_8)
    .map((b) => ('0' + (b & 255).toString(16)).slice(-2)).join('');
}
