// La carga por partes: lo que la portada pinta antes de que lleguen los módulos, lo que ninguno le puede pisar a otro y la
// versión de un solo archivo.
import { describe, test } from 'node:test';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { abrir, servir, expect, ir, aviso, despues, RAIZ, HAY_MODULOS } from './ayudas.mjs';

const VISTAS = ['direccion/pulso', 'direccion/copiloto', 'comercial/flota', 'comercial/cen', 'logistica/bodega', 'logistica/andenes', 'finanzas/cartera',
  'finanzas/caja', 'compras/importaciones', 'compras/cobertura', 'mercadeo/marcas', 'mercadeo/calor'];
const conModulos = { skip: !HAY_MODULOS && 'esta versión no carga módulos .js aparte' };
const HERRAMIENTA = path.join(RAIZ, 'herramientas', 'un-archivo.mjs');

describe('Carga por partes', { concurrency: 3 }, () => {
  // La portada pinta con espejos (CONT_ESPEJO, CARG_ESPEJO, BODEGA_RESPALDO en index.html). Si alguien cambia un dato en un
  // módulo y no en su espejo, las cifras saltarían a los ojos de quien mira.
  // Las marcas quedan por fuera: sus logos (vendor/logos.js) se ven cuando llegan.
  // La de Gerencia muestra las cifras; la de cada área, su resumen grande. La hora está quieta: solo pueden cambiar por los módulos.
  for (const persona of ['direccion', 'comercial', 'logistica', 'finanzas', 'compras', 'mercadeo']) test(`la portada de ${persona} dice lo mismo antes y después de que lleguen los módulos`, conModulos, async () => {
    const servidor = await servir(r => despues(r) ? { demora: 400 } : null);
    const preparar = async page => {
      const hora = new Date('2026-11-02T16:20:00Z');
      await page.clock.install({ time: hora });
      await page.clock.pauseAt(new Date(hora.getTime() + 1000));
      await page.addInitScript(id => {
        if (location.protocol !== 'about:') sessionStorage.setItem('gesto.sesion', JSON.stringify({ personaId: id, areaId: id, nombre: 'Prueba', cargo: '', gerencia: id === 'direccion' }));
        window.leer = () => [document.getElementById('app').innerText, ...[...document.querySelectorAll('#app [title], #app [aria-label]')].filter(e => !e.closest('.pt-marcas')).map(e => `${e.getAttribute('title') || ''} | ${e.getAttribute('aria-label') || ''}`).sort()].join('\n');
        addEventListener('DOMContentLoaded', () => { window.primera = { texto: window.leer(), modulos: Object.keys(Gesto.vendor || {}) }; });
      }, persona);
    };
    const v = await abrir('inicio', { sesion: false, origen: servidor.url, preparar });
    try {
      await v.page.evaluate(() => Promise.all([...Gesto.areas.flatMap(a => a.apps.map(p => p.id)), 'reporte'].flatMap(id => Gesto.archivosDe(id).map(Gesto.traer))));
      // Se sale y se vuelve: los resúmenes se pintan al montar, y ahora con los datos de los módulos.
      for (const ruta of ['entrar', 'inicio']) { await ir(v.page, ruta); for (let k = 0; k < 2; k++) { await v.quieto(); await v.page.clock.runFor(1000); } }
      const { antes, modulos, ahora } = await v.page.evaluate(() => ({ antes: window.primera.texto, modulos: window.primera.modulos, ahora: window.leer() }));
      const limpio = t => t.split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
      expect(modulos, 'la primera lectura tiene que ser sin módulos').toEqual([]);
      expect(limpio(antes).length).toBeGreaterThan(10);
      expect(limpio(ahora)).toEqual(limpio(antes));
      expect(v.errores).toEqual([]);
    } finally { await v.cerrar(); servidor.cerrar(); }
  });

  // La bodega y los turnos se arman una sola vez, con lo que haya: si se armaran con un módulo solo quedarían 472 posiciones.
  for (const primero of ['bodega', 'andenes']) test(`entrar cuando apenas llegó ${primero}.js no cambia las cifras de la bodega`, conModulos, async () => {
    const servidor = await servir(r => despues(r) && r !== `/apps/${primero}.js` ? { demora: 1200 } : null);
    const v = await abrir('entrar', { sesion: false, origen: servidor.url });
    try {
      await v.page.waitForFunction(f => Gesto.vendor[f], `apps/${primero}.js`);
      await v.page.locator('[data-entrar-como=direccion]').click();
      await v.page.waitForFunction(() => Gesto.lista('bodega') && Gesto.lista('andenes'), null, { timeout: 30_000 });
      await ir(v.page, 'logistica/bodega');
      await expect(v.page.locator('#lienzo')).toContainText('464 de 560 posiciones');
      expect(v.errores).toEqual([]);
    } finally { await v.cerrar(); servidor.cerrar(); }
  });

  // Los módulos llevan el sello de cuándo se publicó index.html: después de publicar, nadie se queda con un módulo viejo guardado.
  test('los módulos se piden con el sello de la publicación', conModulos, async () => {
    const servidor = await servir(r => r === '/' ? { cabeceras: { 'last-modified': 'Mon, 02 Nov 2026 12:00:00 GMT' } } : null), pedidos = [];
    const v = await abrir('finanzas/caja', { origen: servidor.url, preparar: page => page.on('request', r => { if (r.url().startsWith(servidor.url) && despues(new URL(r.url()).pathname)) pedidos.push(r.url()); }) });
    try {
      await expect(v.page.locator('input[data-k=usd]')).toBeVisible();
      expect(pedidos.length).toBeGreaterThan(1);
      expect([...new Set(pedidos.map(u => new URL(u).search))], 'un solo sello para todos').toEqual([expect.stringMatching(/^\?v=\d{13}$/)]);
    } finally { await v.cerrar(); servidor.cerrar(); }
  });

  // Lo que la persona abrió va primero: la precarga del resto espera a que llegue. (Si algo se adelantara, sería enseguida.)
  test('la precarga le cede la red a la vista que se abrió', conModulos, async () => {
    const llega = {}, puerta = r => new Promise(ok => { llega[r] = ok; }), pedidos = [];
    const servidor = await servir(async r => { if (!despues(r)) return null; pedidos.push(r); if (r === '/apps/cartera.js' || r === '/apps/flota.js') await puerta(r); return null; });
    const v = await abrir('inicio', { origen: servidor.url, hasta: 'domcontentloaded' });
    try {
      await expect.poll(() => !!llega['/apps/flota.js']).toBe(true); // la precarga ya empezó, por Operación
      await ir(v.page, 'finanzas/cartera');
      await expect.poll(() => !!llega['/apps/cartera.js']).toBe(true);
      llega['/apps/flota.js']();
      await v.page.waitForFunction(() => Gesto.lista('flota'));
      await v.page.evaluate(async () => { for (let k = 0; k < 4; k++) await new Promise(ok => requestIdleCallback(ok, { timeout: 600 })); });
      expect(pedidos.filter(r => /pulso|caja|calor|cobertura|reporte/.test(r)), 'la precarga siguió sin esperar').toEqual([]);
      llega['/apps/cartera.js']();
      await v.page.waitForFunction(() => Gesto.lista('reporte'), null, { timeout: 30_000 });
      expect(v.errores).toEqual([]);
    } finally { Object.values(llega).forEach(f => f()); await v.cerrar(); servidor.cerrar(); }
  });

  test('una vista que llega tarde no interrumpe a la que se abrió después', conModulos, async () => {
    let llega; const puerta = new Promise(ok => { llega = ok; });
    const servidor = await servir(async r => { if (r === '/apps/cartera.js') await puerta; return null; }), v = await abrir('inicio', { origen: servidor.url, hasta: 'domcontentloaded' });
    try {
      await ir(v.page, 'finanzas/cartera');
      await expect(v.page.locator('.cargando-mod')).toContainText('Abriendo');
      await ir(v.page, 'compras/cobertura');
      await v.page.locator('#cob-marca').focus();
      llega();
      await v.page.waitForFunction(() => Gesto.lista('cartera'));
      await v.page.evaluate(() => new Promise(ok => requestAnimationFrame(() => setTimeout(ok))));
      expect(await v.page.evaluate(() => document.activeElement.id), 'le quitó el foco a la vista abierta').toBe('cob-marca');
      expect(v.errores).toEqual([]);
    } finally { llega(); await v.cerrar(); servidor.cerrar(); }
  });

  // El motor de informes atiende los clics apenas se evalúa: si llegara antes que un área, un segundo clic armaría cifras a medias.
  test('el informe espera a todas las áreas que resume', conModulos, async () => {
    let llega; const puerta = new Promise(ok => { llega = ok; }), pedidos = [];
    const servidor = await servir(async r => { pedidos.push(r); if (r === '/apps/caja.js') await puerta; return null; }), v = await abrir('inicio', { origen: servidor.url, hasta: 'domcontentloaded' });
    try {
      await v.page.locator('[data-reporte=junta]').click();
      await v.page.waitForFunction(() => Gesto.archivosDe('reporte').every(f => Gesto.vendor[f] || f === 'apps/caja.js' || f === 'reporte.js'));
      expect(pedidos).not.toContain('/reporte.js');
      llega();
      await expect(v.page.locator('.rep-hojas')).toContainText('perdió la conexión en Kingston');
      expect(v.errores).toEqual([]);
    } finally { llega(); await v.cerrar(); servidor.cerrar(); }
  });

  for (const menu of [true, false]) test(`cuando llega la vista, el foco ${menu ? 'se queda en el menú que se abrió mientras tanto' : 'pasa a su título'}`, conModulos, async () => {
    let llega; const puerta = new Promise(ok => { llega = ok; });
    const servidor = await servir(async r => { if (r === '/apps/cartera.js') await puerta; return null; }), v = await abrir('inicio', { origen: servidor.url, hasta: 'domcontentloaded' });
    const foco = () => v.page.evaluate(() => (document.activeElement.closest('.menu-pop') ? 'menú' : document.activeElement.closest('#app [data-foco]') ? 'título' : 'otra parte'));
    try {
      await ir(v.page, 'finanzas/cartera');
      await expect(v.page.locator('.cargando-mod')).toContainText('Abriendo');
      if (menu) await v.page.locator('[data-menu]').last().press('Enter');
      llega();
      await expect(v.page.locator('#cm-d-nombre')).toBeVisible();
      expect(await foco()).toBe(menu ? 'menú' : 'título');
      expect(v.errores).toEqual([]);
    } finally { llega(); await v.cerrar(); servidor.cerrar(); }
  });

  // La hora está quieta: el aviso sale a los 400 ms de la página, no del equipo.
  for (const tarda of [true, false]) test(`el informe que ${tarda ? 'tarda avisa que se está preparando' : 'llega pronto no avisa nada'}`, conModulos, async () => {
    let llega; const puerta = new Promise(ok => { llega = ok; });
    const servidor = await servir(async r => { if (r === '/reporte.js') await puerta; return null; });
    const v = await abrir('inicio', { origen: servidor.url, hasta: 'domcontentloaded', preparar: async page => { await page.clock.install({ time: new Date('2026-11-02T16:20:00Z') }); await page.clock.pauseAt(new Date('2026-11-02T16:20:01Z')); } });
    const preparando = () => v.page.locator('.toast', { hasText: 'Preparando el informe' }).count();
    try {
      await v.page.locator('[data-reporte=junta]').click();
      if (!tarda) { llega(); await expect.poll(() => v.page.evaluate(() => !!Gesto.reporte.abrir && !document.querySelector('[data-reporte=junta][aria-busy]'))).toBe(true); }
      await v.page.clock.runFor(1000);
      expect(await preparando()).toBe(tarda ? 1 : 0);
      expect(v.errores).toEqual([]);
    } finally { llega(); await v.cerrar(); servidor.cerrar(); }
  });

  test('si el informe no se puede descargar, lo dice y deja intentarlo otra vez', conModulos, async () => {
    let caido = true;
    const servidor = await servir(r => caido && r === '/reporte.js' ? { estado: 503 } : null), v = await abrir('inicio', { origen: servidor.url });
    try {
      const boton = v.page.locator('[data-reporte=junta]');
      await boton.click();
      await expect(aviso(v.page)).toContainText('No se pudo descargar el informe');
      await expect(boton).not.toHaveAttribute('aria-busy', 'true');
      caido = false;
      await boton.click();
      await expect(v.page.locator('.rep-hojas')).toContainText('perdió la conexión en Kingston');
    } finally { await v.cerrar(); servidor.cerrar(); }
  });

  // Cada módulo deja sus estilos puestos al abrirse. Si dos usan la misma clase, el que se abre después cambia al primero.
  test('ningún módulo pisa las clases ni las animaciones de otro', conModulos, async () => {
    // Qué archivo escribe cada hoja: G.estilo('id', …).
    const archivoDe = {};
    for (const f of ['index.html', 'reporte.js', ...fs.readdirSync(path.join(RAIZ, 'apps')).map(a => `apps/${a}`)]) {
      for (const [, id] of fs.readFileSync(path.join(RAIZ, f), 'utf8').matchAll(/G\.estilo\('([^']+)'/g)) archivoDe[id] = f;
    }
    const v = await abrir('inicio');
    try {
      for (const ruta of VISTAS) { await ir(v.page, ruta); await v.quieto(); }
      const choques = await v.page.evaluate(archivoDe => {
        const porNombre = new Map(), repetidas = [];
        const anota = (nombre, hoja) => { if (!porNombre.has(nombre)) porNombre.set(nombre, new Set()); porNombre.get(nombre).add(hoja); };
        // .app y .lienzo son del núcleo: un módulo las usa delante de lo suyo.
        const ver = (reglas, hoja) => { for (const r of reglas) {
          if (r.type === CSSRule.KEYFRAMES_RULE) { // dos con el mismo nombre en un archivo: la segunda apaga la primera
            const nombre = '@keyframes ' + r.name; if (porNombre.get(nombre)?.has(hoja)) repetidas.push(`${nombre}: dos veces en ${hoja}`); anota(nombre, hoja); continue; }
          for (const s of r.selectorText?.split(',') || []) { const c = s.trim().replace(/^\.(app\s+|lienzo:has\([^)]*\)\s*)/, '').match(/^\.[\w-]+/); if (c) anota(c[0], hoja); }
          if (r.cssRules) ver(r.cssRules, hoja);
        } };
        for (const e of document.querySelectorAll('style[data-app]')) ver(e.sheet.cssRules, archivoDe[e.dataset.app] || e.dataset.app);
        return [...repetidas, ...[...porNombre].filter(([, h]) => h.size > 1).map(([n, h]) => `${n}: ${[...h].join(', ')}`)];
      }, archivoDe);
      expect(choques).toEqual([]);
    } finally { await v.cerrar(); }
  });

  test('la versión de un solo archivo abre todo con doble clic y sin pedir nada', { skip: !fs.existsSync(HERRAMIENTA) && 'falta herramientas/un-archivo.mjs' }, async () => {
    const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'gesto-')), archivo = path.join(carpeta, 'gesto.html');
    execFileSync(process.execPath, [HERRAMIENTA, archivo]);
    const locales = [], v = await abrir('inicio', { origen: pathToFileURL(archivo).href, preparar: page => page.on('request', r => { if (/^file:/.test(r.url())) locales.push(r.url()); }) });
    try {
      for (const ruta of VISTAS) {
        await ir(v.page, ruta);
        await expect(v.page.locator('#lienzo > *').first()).toBeVisible();
        await expect(v.page.locator('.cargando-mod')).toHaveCount(0);
      }
      await ir(v.page, 'inicio');
      await v.page.locator('[data-reporte=junta]').click();
      await expect(v.page.locator('.rep-hojas')).toContainText('perdió la conexión en Kingston');
      expect(await v.page.evaluate(() => Gesto.comercial.ordenes?.length ?? 0), 'cen.js quedó antes que flota.js: sus órdenes se pierden').toBeGreaterThan(0);
      expect(locales.length, `solo se abre el archivo: ${locales}`).toBe(1);
      expect(v.errores).toEqual([]);
    } finally { await v.cerrar(); fs.rmSync(carpeta, { recursive: true }); }
  });
});
