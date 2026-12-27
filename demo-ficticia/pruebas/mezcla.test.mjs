// Compara la demo ficticia con la demo actual sin mostrar nada de esta última:
// los mensajes de error solo citan palabras o cifras que ya están en la demo ficticia.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { armar, leer } from '../herramientas/construir.mjs';

const rutaActual = new URL('../../index.html', import.meta.url);
const hayActual = existsSync(rutaActual);
// La demo actual puede venir en un solo index.html o partida en archivos (reporte.js, apps/, vendor/): se compara con todo su código.
const leerActual = () => {
  const raiz = new URL('./', rutaActual), js = (d) => existsSync(new URL(d, raiz)) ? readdirSync(new URL(d, raiz)).filter((f) => f.endsWith('.js')).map((f) => d + f) : [];
  return ['index.html', ...js('./'), ...js('apps/'), ...js('vendor/')].map((f) => readFileSync(new URL(f, raiz), 'utf8')).join('\n');
};
const omitir = hayActual ? false : 'no está el index.html de la demo actual junto a esta carpeta';
const normal = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

// Palabras comunes del español que pueden estar en las dos demos sin identificar a nadie.
const GENERICAS = new Set(`campo comercial semilla semillas enmienda compost cinta goteo aspersor filtro azada tijera poda malla costal cubierta cubiertas valle costa
  altos llano ribera almacen cooperativa finca deposito tienda provisiones granero surtidora huerta suelo riego herramientas empaque
  saco rollo caja unidad paquete camion distribuidora inventada insumos para`.split(/\s+/));
const PALABRAS_DE_INTERFAZ = new Set(`accion acciones aprobado aprobar atras avance bien cada cartera cliente cobertura cupo debe demo despacho despachos entrar entraron
  enviar estado este etapa etapas existencias faltan gesto hace inicio inventario marca marcar meta modulos nada pago parte pedido pedidos producto productos recibir region
  registrar reiniciar reponer saldo solo todo valor vehiculo vencido ventas vistas empresa genera intl math numberformat object string error content estilos nucleo`.split(/\s+/));

export function indexar(texto) {
  const limpio = normal(texto.replace(/base64,[A-Za-z0-9+/=]+/g, ''));
  const cifras = new Set();
  for (const t of limpio.match(/\d[\d._]*(?:e\d+)?/g) || []) { cifras.add(Number(t.replace(/_/g, ''))); cifras.add(Number(t.replace(/[._]/g, ''))); }
  return { texto: limpio.replace(/\s+/g, ' '), palabras: new Set(limpio.match(/[a-z0-9]+/g)), cifras };
}

export function buscarMezcla(fixture, indice) {
  const hallazgos = [];
  const recorrer = (v, campo) => {
    if (Array.isArray(v)) v.forEach((x) => recorrer(x, campo));
    else if (v && typeof v === 'object') Object.entries(v).forEach(([k, x]) => recorrer(x, k));
    else if (typeof v === 'number') { if (v >= 1000 && indice.cifras.has(v)) hallazgos.push('cifra ' + v); }
    else if (typeof v === 'string' && !v.startsWith('FIC-') && !['sello', 'estado', 'etapa'].includes(campo)) {
      const palabras = normal(v).match(/[a-z]{4,}/g) || [];
      if (campo === 'nombre' && indice.texto.includes(normal(v))) hallazgos.push('nombre ' + v);
      for (const p of palabras) if (indice.palabras.has(p) && !GENERICAS.has(p)) hallazgos.push('palabra ' + p);
      if (campo === 'nombre' && !palabras.some((p) => !GENERICAS.has(p))) hallazgos.push('nombre sin palabra inventada: ' + v);
    }
  };
  recorrer(fixture, '');
  return hallazgos;
}

const fixture = JSON.parse(leer('fuente/fixture.json'));

test('ningún nombre ni cifra del fixture aparece en la demo actual', { skip: omitir }, () => {
  assert.deepEqual(buscarMezcla(fixture, indexar(leerActual())), []);
});

test('el detector de mezcla sí detecta nombres, palabras y cifras compartidas', () => {
  const ajena = indexar('const x = { nombre: "ALMACÉN  farolindo", v: 58_500_000, t: "$ 186.400", m: "Zurimela" }');
  const h = buscarMezcla(fixture, ajena);
  for (const esperado of ['nombre Almacén Farolindo', 'palabra farolindo', 'cifra 58500000', 'cifra 186400', 'nombre Zurimela']) assert.ok(h.includes(esperado), esperado);
  assert.deepEqual(buscarMezcla(fixture, indexar('texto sin relación')), []);
});

test('los textos de la interfaz tampoco traen nombres propios de la demo actual', { skip: omitir }, () => {
  const { palabras } = indexar(leerActual());
  const propias = new Set(((leer('fuente/vistas.js') + leer('fuente/plantilla.html')).match(/(?<![\p{L}\d_$])\p{Lu}\p{L}{3,}/gu) || []).map(normal));
  assert.deepEqual([...propias].filter((p) => palabras.has(p) && !PALABRAS_DE_INTERFAZ.has(p) && !GENERICAS.has(p)), []);
});

test('la demo ficticia no trae imágenes, enlaces externos ni recursos de otro archivo', () => {
  const html = armar();
  for (const patron of [/<img|<image|<iframe|<link|<object|<embed|<video|<audio|<form/i, /\bsrc\s*=/i, /\bhref\s*=/i, /url\(|@import/i, /[A-Za-z0-9+/]{120,}/, /\.\.\/index\.html/])
    assert.doesNotMatch(html, patron);
  // La única mención de "data:", "https:" y "//" en el código está en la lista de patrones prohibidos y en comentarios.
  assert.doesNotMatch(html, /["'`(]\s*(?:https?:)?\/\/[a-z0-9]/i);
});

test('el código no usa red, almacenamiento ni ejecución dinámica', () => {
  const codigo = leer('fuente/nucleo.js') + leer('fuente/vistas.js');
  assert.doesNotMatch(codigo, /\bfetch\b|XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts|\bimport\s*\(|localStorage|sessionStorage|indexedDB|\bcookie\b|serviceWorker|postMessage|BroadcastChannel|MessageChannel|FileReader|clipboard|dataTransfer|\bfiles\b|['"]message['"]|onmessage|\beval\b|new Function|window\.open/);
});

test('la demo actual no depende de esta carpeta', { skip: omitir }, () => {
  assert.equal(leerActual().includes('demo-ficticia'), false);
});

test('index.html corresponde exactamente a fuente/', () => assert.equal(leer('index.html') === armar(), true, 'vuelve a ejecutar construir.mjs'));
