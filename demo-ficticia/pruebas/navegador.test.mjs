// Comprueba en Chromium lo que el código promete: sin red, sin almacenamiento y sin arranque fuera del modo ficticio.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { leer } from '../herramientas/construir.mjs';

let chromium; try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { /* opcional */ }
const omitir = chromium ? false : 'Playwright no está instalado';
const URL_DEMO = new URL('../index.html', import.meta.url).href;
const VISTAS = ['inicio', 'pedidos', 'inventario', 'despachos', 'cartera', 'ventas'];
let nav, carpeta;
before(async () => { if (chromium) { nav = await chromium.launch(); carpeta = mkdtempSync(join(tmpdir(), 'demo-ficticia-')); } });
after(async () => { await nav?.close(); if (carpeta) rmSync(carpeta, { recursive: true }); });

async function abrir(url, { ancho = 1280, alto = 800, previo } = {}) {
  const pagina = await nav.newPage({ viewport: { width: ancho, height: alto } });
  pagina.setDefaultTimeout(4000);
  const visto = { pedidos: [], errores: [] };
  pagina.on('request', (r) => visto.pedidos.push(r.url()));
  pagina.on('pageerror', (e) => visto.errores.push(String(e)));
  pagina.on('console', (m) => { if (m.type() === 'error') visto.errores.push(m.text()); });
  await pagina.addInitScript(() => {
    window.__almacen = 0;
    for (const m of ['getItem', 'setItem', 'removeItem', 'clear', 'key']) { const o = Storage.prototype[m]; Storage.prototype[m] = function (...a) { window.__almacen++; return o.apply(this, a); }; }
    window.__csp = []; document.addEventListener('securitypolicyviolation', (e) => window.__csp.push(e.effectiveDirective));
  });
  if (previo) await pagina.addInitScript(previo);
  await pagina.goto(url);
  return { pagina, visto };
}
const texto = (pagina) => pagina.locator('body').innerText();

test('sin modo muestra la entrada, sin ningún dato; al aceptar, arranca', { skip: omitir }, async () => {
  const { pagina } = await abrir(URL_DEMO);
  assert.match(await texto(pagina), /datos inventados/);
  assert.doesNotMatch(await pagina.locator('#app').innerText(), /Orvandela|FIC-/);
  await pagina.click('text=Entrar a la demo ficticia');
  assert.equal(await pagina.locator('h1').innerText(), 'Inicio');
  await pagina.close();
});

test('un modo distinto o la demo actual en la misma página impiden el arranque', { skip: omitir }, async () => {
  for (const [url, previo, codigo] of [[URL_DEMO + '?modo=real', undefined, 'MODO_NO_PERMITIDO'], [URL_DEMO + '?modo=ficticio', () => { window.Gesto = {}; }, 'MEZCLA_DE_DEMOS']]) {
    const { pagina } = await abrir(url, { previo });
    const t = await pagina.locator('#app').innerText();
    assert.match(t, new RegExp(codigo)); assert.doesNotMatch(t, /Orvandela|FIC-/);
    await pagina.close();
  }
});

test('la demo actual tampoco puede aparecer entre la portada y la entrada', { skip: omitir }, async () => {
  const { pagina } = await abrir(URL_DEMO);
  await pagina.evaluate(() => { window.Gesto = {}; });
  await pagina.click('text=Entrar a la demo ficticia');
  assert.match(await pagina.locator('#app').innerText(), /MEZCLA_DE_DEMOS/);
  await pagina.close();
});

test('un doble clic actúa una sola vez, reiniciar corrige "Atrás" y saldar todo no rompe Inicio', { skip: omitir }, async () => {
  const { pagina } = await abrir(URL_DEMO + '?modo=ficticio');
  await pagina.click('nav [data-ir="pedidos"]');
  await pagina.dblclick('[data-hacer="aprobar"][data-id="FIC-PED-101"]');
  assert.equal(await pagina.locator('[data-hacer="aprobar"]').count(), 2);
  // La fila aprobada conserva su lugar.
  assert.match(await pagina.locator('.pedidos > li').first().innerText(), /FIC-PED-101[\s\S]*Aprobado/);
  await pagina.click('nav [data-ir="cartera"]'); await pagina.dblclick('[data-hacer="pagar"][data-id="FIC-CLI-03"]');
  assert.match(await pagina.locator('tbody tr').first().innerText(), /Comercial Lirondel[\s\S]*13,6/);
  await pagina.click('text=Reiniciar demo'); await pagina.click('nav [data-ir="ventas"]'); await pagina.goBack();
  assert.equal(await pagina.locator('h1').innerText(), 'Inicio');
  await pagina.click('nav [data-ir="cartera"]');
  for (let i = 0; i < 40 && await pagina.locator('[data-hacer="pagar"]').count(); i++) await pagina.locator('[data-hacer="pagar"]').first().press('Enter');
  assert.equal(await pagina.locator('[data-hacer="pagar"]').count(), 0);
  await pagina.click('nav [data-ir="inicio"]');
  assert.doesNotMatch(await pagina.locator('main').innerText(), /NaN|Infinity/);
  await pagina.close();
});

test('el recorrido completo no pide nada a la red, no toca el almacenamiento y siempre muestra el aviso', { skip: omitir }, async () => {
  const { pagina, visto } = await abrir(URL_DEMO + '?modo=ficticio');
  for (const v of VISTAS) {
    await pagina.click(`nav [data-ir="${v}"]`);
    assert.ok(await pagina.locator('#franja').isVisible(), v);
    assert.ok((await pagina.locator('main').innerText()).length > 100, v);
  }
  await pagina.click('nav [data-ir="pedidos"]');
  await pagina.click('[data-hacer="aprobar"][data-id="FIC-PED-101"]');
  await pagina.click('nav [data-ir="cartera"]'); await pagina.click('[data-hacer="pagar"][data-id="FIC-CLI-03"]');
  await pagina.click('nav [data-ir="pedidos"]'); await pagina.click('[data-hacer="aprobar"][data-id="FIC-PED-102"]');
  await pagina.click('nav [data-ir="despachos"]');
  assert.match(await pagina.locator('main').innerText(), /FIC-DES-45/);
  await pagina.goBack(); assert.equal(await pagina.locator('h1').innerText(), 'Pedidos');
  await pagina.click('text=Reiniciar demo');
  assert.match(await pagina.locator('main').innerText(), /Hay 6 pedidos por revisar y 3 se pueden aprobar/);
  assert.deepEqual(visto.pedidos, [URL_DEMO + '?modo=ficticio']);
  assert.deepEqual(visto.errores, []);
  assert.equal(await pagina.evaluate(() => window.__almacen), 0);
  await pagina.close();
});

test('la política del navegador bloquea red, archivos vecinos y scripts ajenos', { skip: omitir }, async () => {
  const { pagina } = await abrir(URL_DEMO + '?modo=ficticio');
  // Los destinos son de esta misma máquina: aunque la política fallara, la prueba no saldría a internet.
  const r = await pagina.evaluate(async () => {
    const intento = (u) => fetch(u).then(() => 'pasó', () => 'bloqueado');
    const salida = [await intento('http://127.0.0.1:9/'), await intento('../index.html')];
    const poner = (e, p) => { Object.assign(e, p); document.body.append(e); };
    poner(document.createElement('script'), { src: '../index.html' });
    poner(document.createElement('script'), { textContent: 'window.__inyectado = true' });
    poner(document.createElement('img'), { src: 'http://127.0.0.1:9/logo.png' });
    poner(document.createElement('iframe'), { src: '../index.html' });
    await new Promise((ok) => setTimeout(ok, 300));
    return { salida, csp: window.__csp, inyectado: !!window.__inyectado };
  });
  assert.deepEqual(r.salida, ['bloqueado', 'bloqueado']);
  assert.equal(r.inyectado, false);
  for (const d of ['connect-src', 'script-src-elem', 'img-src', 'frame-src']) assert.ok(r.csp.includes(d), d + ' en ' + r.csp);
  await pagina.close();
});

test('si alguien cambia un dato a mano en index.html, la demo no arranca', { skip: omitir }, async () => {
  const alterado = leer('index.html').replace('"nombre":"Zurimela"', '"nombre":"Marca Colada"');
  assert.notEqual(alterado, leer('index.html'));
  const ruta = join(carpeta, 'alterado.html'); writeFileSync(ruta, alterado);
  const { pagina } = await abrir(pathToFileURL(ruta).href + '?modo=ficticio');
  assert.match(await texto(pagina), /cambió sin pasar por la validación/);
  assert.doesNotMatch(await pagina.locator('#app').innerText(), /Marca Colada|FIC-/);
  await pagina.close();
});

test('todos los módulos y "Reiniciar demo" están a la vista sin desplazarse', { skip: omitir }, async () => {
  for (const [ancho, alto] of [[1280, 720], [390, 844], [360, 640]]) {
    const { pagina } = await abrir(URL_DEMO + '?modo=ficticio', { ancho, alto });
    for (const v of VISTAS) {
      await pagina.click(`nav [data-ir="${v}"]`);
      const fuera = await pagina.locator('nav button').evaluateAll((bs) => bs.filter((b) => { const r = b.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight; }).map((b) => b.textContent));
      assert.deepEqual(fuera, [], v + ' a ' + ancho);
    }
    await pagina.close();
  }
});

test('ninguna vista se desborda a lo ancho en celular ni en portátil', { skip: omitir }, async () => {
  for (const ancho of [360, 390, 768, 1024, 1280]) {
    const { pagina } = await abrir(URL_DEMO + '?modo=ficticio', { ancho });
    for (const v of VISTAS) { await pagina.click(`nav [data-ir="${v}"]`); assert.deepEqual(await pagina.evaluate(() => [document.documentElement, ...document.querySelectorAll('.desliza')].map((e) => e.scrollWidth - e.clientWidth).filter((d) => d > 0)), [], v + ' a ' + ancho); }
    await pagina.close();
  }
});
