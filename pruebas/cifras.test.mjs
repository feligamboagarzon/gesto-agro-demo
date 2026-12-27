// Paridad de cifras: el texto que ve la persona, línea por línea, contra cifras.json (generado desde la versión de referencia).
// La hora y el azar quedan fijos, así que cualquier diferencia es un cambio del código. Cada caso entra por enlace directo:
// si un informe o una respuesta usa un respaldo porque el módulo de otra área no había cargado, aquí se nota.
import { describe, test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { abrir, servir, expect, lento, despues, HAY_MODULOS } from './ayudas.mjs';

const ARCHIVO = new URL('cifras.json', import.meta.url);
const ACTUALIZAR = !!process.env.ACTUALIZAR;
const referencia = fs.existsSync(ARCHIVO) ? JSON.parse(fs.readFileSync(ARCHIVO, 'utf8')) : {};
const nueva = {};

// La hora queda quieta desde antes de cargar: los módulos pueden tardar lo que quieran sin que avance la demo.
const HORA = new Date('2026-11-02T16:20:00Z');
const quieta = async page => {
  await page.clock.install({ time: HORA });
  await page.clock.pauseAt(new Date(HORA.getTime() + 1000));
  await page.addInitScript(() => { let s = 7; Math.random = () => (s = s * 16807 % 2147483647) / 2147483647; });
};
// Avanza la hora de la página un tramo fijo, dejando terminar antes lo que venga por la red.
const avanzar = async ({ page, quieto }, ms, tramos = 4) => {
  for (let k = 0; k < tramos; k++) { await quieto(); await page.clock.runFor(ms / tramos); }
  await quieto();
};
// Las transiciones de CSS no usan la hora de la página: se apagan para leer el estado final. Y lo que no está a la vista puede
// no dibujarse (content-visibility: hojas de un informe, filas de inventario); innerText lo daría vacío.
const lineas = async nodo => {
  await nodo.page().addStyleTag({ content: '*,*::before,*::after{transition:none!important}*{content-visibility:visible!important}' });
  return (await nodo.innerText()).split('\n').map(l => l.replace(/[\s\u00a0\u202f\u00ad]+/g, ' ').trim()).filter(Boolean);
};

// Diferencia corta: las líneas que faltan y las que sobran, con la anterior para ubicarse.
function comparar(caso, antes, ahora) {
  const n = antes.length, m = ahora.length, L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = antes[i] === ahora[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const dif = []; let i = 0, j = 0, cifras = false, junto = -1;
  while (i < n || j < m) {
    if (i < n && j < m && antes[i] === ahora[j]) { i++; j++; continue; }
    if (junto !== i + j && i) dif.push(`    ${antes[i - 1]}`);
    const quita = j >= m || (i < n && L[i + 1][j] >= L[i][j + 1]), linea = quita ? antes[i++] : ahora[j++];
    dif.push(`  ${quita ? '- antes' : '+ ahora'}: ${linea}`); cifras ||= /\d/.test(linea); junto = i + j;
  }
  if (dif.length) assert.fail(`${caso}: ${cifras ? 'CAMBIARON CIFRAS' : 'cambió el texto, no las cifras'}\n${dif.slice(0, 60).join('\n')}${dif.length > 60 ? `\n  … y ${dif.length - 60} líneas más` : ''}`);
}

const caso = (nombre, ruta, leer, red) => test(red ? `${nombre}, ${red.como}` : nombre, { skip: red && !HAY_MODULOS && 'esta versión no carga módulos .js aparte' }, async () => {
  const v = await abrir(ruta, { preparar: quieta, origen: red?.url });
  try {
    await avanzar(v, 4000);
    const texto = await leer(v.page, v);
    assert.deepEqual(v.errores, [], 'la página lanzó errores');
    assert.ok(texto.length > 3, 'la vista no mostró nada');
    nueva[nombre] = texto;
    if (ACTUALIZAR) return;
    assert.ok(referencia[nombre], `falta "${nombre}" en cifras.json: genera la referencia con ACTUALIZAR=1`);
    comparar(nombre, referencia[nombre], texto);
  } finally { await v.cerrar(); }
});

const redes = [], conRed = async (como, plan) => { const r = { como, ...await servir(plan) }; redes.push(r); return r; };
after(() => redes.forEach(r => r.cerrar()));
const lenta = await conRed('con red lenta', lento);
// Lo que cada vista declara necesitar (USA, en index.html): con eso, y sin nada más, tiene que mostrar lo mismo.
const soloLoSuyo = {};
if (HAY_MODULOS) {
  const v = await abrir('entrar', { sesion: false });
  const declara = await v.page.evaluate(() => Gesto.areas.flatMap(a => a.apps.map(p => [`${a.id}/${p.id}`, Gesto.archivosDe(p.id)])));
  await v.cerrar();
  for (const [ruta, archivos] of declara) soloLoSuyo[ruta] = await conRed('solo con lo que declara', r => despues(r) && !archivos.includes(r.slice(1)) ? { estado: 503 } : null);
}

describe('Cifras', { concurrency: 4 }, () => {
  for (const ruta of ['entrar', 'inicio', 'direccion/pulso', 'direccion/copiloto', 'direccion/idea', 'comercial/flota', 'comercial/cen', 'logistica/bodega', 'logistica/andenes',
    'finanzas/cartera', 'finanzas/caja', 'compras/importaciones', 'compras/importaciones/internacional', 'compras/cobertura', 'mercadeo/marcas', 'mercadeo/calor'])
    caso(`vista ${ruta}`, ruta, page => lineas(page.locator('#app')));
  // Las vistas que leen otras áreas terminan igual aunque sus módulos lleguen tarde.
  for (const ruta of ['entrar', 'inicio', 'direccion/pulso', 'direccion/copiloto', 'comercial/cen', 'logistica/andenes', 'compras/cobertura', 'mercadeo/calor'])
    caso(`vista ${ruta}`, ruta, page => lineas(page.locator('#app')), lenta);
  for (const [ruta, red] of Object.entries(soloLoSuyo)) caso(`vista ${ruta}`, ruta, page => lineas(page.locator('#app')), red);

  for (const [clave, ruta] of [['junta', 'inicio'], ['pulso', 'direccion/pulso'], ['cen', 'comercial/cen'], ['andenes', 'logistica/andenes'], ['cartera', 'finanzas/cartera'],
    ['cobertura', 'compras/cobertura'], ['marcas', 'mercadeo/marcas']])
    caso(`informe ${clave}`, ruta, async (page, v) => {
      await page.locator(`[data-reporte=${clave}]`).click();
      await avanzar(v, 1000, 2);
      return lineas(page.locator('.rep-hojas'));
    });

  // Cada pregunta lee datos de otra área: Compras, Comercial, Logística, Finanzas y Mercadeo.
  for (const q of ['¿Cuánto Br For Cat Vet Urinary 3 kg tenemos disponible?', '¿A cómo le vendemos el Tommy Dog 25 kg a una veterinaria?', '¿Cómo van las ventas de Arena Fofi Cat?',
    '¿Qué clientes tienen cartera vencida a más de 60 días?', '¿Qué pedidos abiertos tiene D1?', '¿Qué producto vence en los próximos 60 días?', '¿Cuándo llega Arena Canada Litter sin aroma 18 kg?', '¿Cuántos pedidos van hoy?'])
    caso(`copiloto ${q}`, 'direccion/copiloto', async (page, v) => {
      const listo = async () => { for (let k = 0; k < 20 && await page.locator('[data-enviar]').isDisabled(); k++) await page.clock.runFor(500); await expect(page.locator('[data-enviar]')).toBeEnabled(); };
      await listo();
      await page.locator('#cop-q').fill(q);
      await page.locator('#cop-q').press('Enter');
      await listo();
      await v.quieto();
      return lineas(page.locator('.cop-ia').last());
    });

  if (ACTUALIZAR) process.on('exit', () => {
    const orden = Object.fromEntries(Object.keys(nueva).sort().map(k => [k, nueva[k]]));
    fs.writeFileSync(ARCHIVO, JSON.stringify(orden, null, 1) + '\n');
  });
});
