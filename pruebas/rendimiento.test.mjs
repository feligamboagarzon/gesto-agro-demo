// Presupuesto de rendimiento: cuenta bytes y pasadas de layout, que no dependen de qué tan ocupado esté el equipo.
import { describe, test } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { abrir, ir, expect, RAIZ, HAY_MODULOS } from './ayudas.mjs';

describe('Rendimiento', { concurrency: 4 }, () => {
  test('la primera pantalla sale de index.html, sin esperar otros archivos y con menos de 130 KB', { skip: !HAY_MODULOS && 'la versión de un solo archivo lo trae todo adentro' }, () => {
    const html = fs.readFileSync(path.join(RAIZ, 'index.html'));
    expect(zlib.gzipSync(html).length / 1024).toBeLessThan(130);
    const cabeza = html.toString().replace(/<script(?![^>]*\bsrc=)[^>]*>[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<noscript>[\s\S]*?<\/noscript>/g, '');
    expect([...cabeza.matchAll(/<script\b[^>]*\bsrc=[^>]*>/g)].map(m => m[0]).filter(t => !/\b(async|defer)\b/.test(t)), 'scripts que frenan el primer pintado').toEqual([]);
    expect([...cabeza.matchAll(/<link\b[^>]*rel="?stylesheet[^>]*>/g)].map(m => m[0]).filter(t => !/media="?print/.test(t)), 'hojas de estilo que frenan el primer pintado').toEqual([]);
  });

  test('mercadeo/marcas: la gráfica se arma una sola vez al abrir', async () => {
    const v = await abrir('inicio', { preparar: page => page.addInitScript(() => {
      window.armadas = 0;
      new MutationObserver(cs => cs.forEach(c => c.addedNodes.forEach(n => { if (n.querySelector?.(':scope > #mm-rastros')) window.armadas++; }))).observe(document, { childList: true, subtree: true });
    }) });
    try {
      await v.quieto(); // con la letra ya puesta: si llega después, la gráfica se rehace a propósito
      await ir(v.page, 'mercadeo/marcas');
      await expect(v.page.locator('.mm-svg .tick').first()).toBeVisible();
      await v.quieto();
      expect(await v.page.evaluate(() => window.armadas)).toBe(1);
      expect(v.errores).toEqual([]);
    } finally { await v.cerrar(); }
  });

  // Una animación de radio, sombra o relleno obliga a rehacer la página 60 veces por segundo, aunque no se vea.
  for (const ruta of ['entrar', 'inicio', 'direccion/pulso', 'compras/importaciones', 'mercadeo/calor']) {
    test(`${ruta}: con la vista quieta no se rehace el layout en cada cuadro`, async () => {
      const v = await abrir(ruta, { sesion: ruta !== 'entrar', reducir: false });
      try {
        await v.quieto();
        const cdp = await v.page.context().newCDPSession(v.page);
        await cdp.send('Performance.enable');
        const pasadas = async () => (await cdp.send('Performance.getMetrics')).metrics.find(m => m.name === 'LayoutCount').value;
        await expect.poll(async () => { const antes = await pasadas(); await v.page.waitForTimeout(1000); return await pasadas() - antes; }, { timeout: 15_000, intervals: [0] }).toBeLessThan(20);
        expect(v.errores).toEqual([]);
      } finally { await v.cerrar(); }
    });
  }
});
