// Módulos que tardan o que fallan. En la versión de un solo archivo no hay nada que demorar y pasan igual; la última
// prueba solo aplica cuando index.html carga otros .js locales.
import { describe, test } from 'node:test';
import { abrir, servir, expect, ir, enRuta, lento, despues, HAY_MODULOS } from './ayudas.mjs';

// Sirve la demo con una red a la medida y exige que la página no lance errores.
const conRed = (nombre, plan, ruta, opciones, guion) => test(nombre, opciones, async () => {
  const servidor = await servir(plan), v = await abrir(ruta, { sesion: opciones.sesion ?? true, origen: servidor.url });
  try {
    await guion(v.page);
    await expect(v.page.getByText('Esta vista no cargó completa')).toHaveCount(0);
    expect(v.errores, 'la página lanzó errores').toEqual([]);
  } finally { await v.cerrar(); servidor.cerrar(); }
});

describe('Red lenta', { concurrency: 4 }, () => {
  conRed('entrar, saltar rápido entre dos vistas y volver atrás no mezcla nada', lento, 'entrar', { sesion: false }, async page => {
    await page.locator('[data-entrar-como=direccion]').click();
    await enRuta(page, 'inicio');
    await ir(page, 'finanzas/cartera');
    await ir(page, 'compras/cobertura'); // sin esperar a que monte la anterior
    await expect(page.locator('.cob-fila')).toHaveCount(23);
    await expect(page.locator('[data-cobrar], #cm-d-nombre')).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Días de inventario');
    await page.goBack();
    await enRuta(page, 'finanzas/cartera');
    await expect(page.locator('#cm-d-nombre')).toHaveText('Distrimascotas del Caribe');
    await expect(page.locator('.cob-fila')).toHaveCount(0);
    await expect(page.locator('main')).toHaveCount(1);
    await expect(page.locator('#lienzo')).toContainText('$3.820 M');
    await page.goBack();
    await expect(page.locator('[data-vivo=camiones]').first()).toHaveText('9');
    await expect(page.locator('[data-vivo=carg-total]').first()).toHaveText('12');
    await expect(page.locator('[data-vivo=ocupacion]').first()).toHaveText('83 %');
  });
  conRed('despachar antes de que cargue Andenes igual libera el andén', lento, 'comercial/flota', {}, async page => {
    await page.locator('#fl-envs [data-i="9"]').click();
    await page.getByRole('dialog').getByRole('button', { name: 'Despachar ya' }).click();
    await ir(page, 'logistica/andenes');
    await expect(page.locator('.gnt-turno[data-turno=c-olimpica]')).toHaveAttribute('aria-label', /Terminado/);
    await expect(page.locator('#lienzo')).toContainText('10 de 24');
  });
  conRed('el informe de la junta y el barco esperan los datos de las otras áreas', lento, 'inicio', {}, async page => {
    await page.locator('[data-reporte=junta]').click();
    await expect(page.locator('.rep-hojas')).toContainText('perdió la conexión en Kingston');
    await page.keyboard.press('Escape');
    await page.locator('[data-barco=HapagLloyd1]').press('Enter');
    await page.getByRole('dialog').getByRole('button', { name: 'Ver en Cargamentos en camino' }).click();
    await enRuta(page, 'compras/importaciones/C1');
    await expect(page.locator('[data-c=C1].on, [data-v=C1].on')).toBeVisible();
  });

  // El reloj pone al día a Andenes cada segundo: si Pedidos (flota.js) o la Bodega llegan de últimos, no puede armar los turnos sin ellos.
  for (const tarde of ['flota', 'bodega'])
    conRed(`si ${tarde}.js llega de último, Andenes no se queda con turnos de respaldo`, r => r === `/apps/${tarde}.js` ? { demora: 3500 } : null, 'inicio',
      { skip: !HAY_MODULOS && 'esta versión no carga módulos .js aparte' }, async page => {
        const consola = []; page.on('console', m => m.type() === 'error' && consola.push(m.text()));
        await page.waitForFunction(() => Gesto.lista('andenes'));
        // Los que quedaron contra los que se arman de nuevo con todo cargado.
        const [quedaron, completos] = await page.evaluate(() => {
          const foto = () => Gesto.logistica.turnos().map(t => `${t.id} ${t.ini.toFixed(3)} ${t.fin.toFixed(3)}`), antes = foto();
          Gesto.reiniciarDemo(); return [antes, foto()];
        });
        expect(quedaron).toEqual(completos);
        expect(consola.filter(t => !/net::ERR_|Failed to load/.test(t))).toEqual([]);
      });

  let caido = true;
  conRed('si un módulo falla, la vista lo dice y permite reintentar', r => caido && despues(r) ? { estado: 503 } : null, 'inicio',
    { skip: !HAY_MODULOS && 'esta versión no carga módulos .js aparte' }, async page => {
      await ir(page, 'finanzas/caja');
      const reintentar = page.locator('#app').getByRole('button', { name: /reintentar|intentar de nuevo|volver a (cargar|intentar)/i });
      await expect(page.locator('#app')).toContainText(/no (se pudo )?(des)?carg/i);
      await expect(reintentar.first()).toBeVisible();
      caido = false;
      await reintentar.first().click();
      await expect(page.locator('input[data-k=usd]')).toBeVisible();
    });
});
