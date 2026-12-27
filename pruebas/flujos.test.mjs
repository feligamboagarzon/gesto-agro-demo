// Lo que pasa en un área y se ve en otra. Es lo que más se rompe al cargar los módulos por partes: cada prueba entra por
// enlace directo y solo abre las vistas que usa, así que un módulo que llegue tarde no puede haberse perdido nada.
import { describe } from 'node:test';
import { prueba, expect, ir, enRuta, dialogo } from './ayudas.mjs';

const vivo = (page, dato) => page.locator(`[data-vivo=${dato}]`).first();
const turno = (page, id) => page.locator(`.gnt-turno[data-turno=${id}]`);
const lienzo = page => page.locator('#lienzo');
const accion = (page, texto) => dialogo(page).getByRole('button', { name: texto, exact: true }).click();
// Inventario de una referencia, como lo ve Compras.
const stockEn = async (page, sku, unidades) => { await ir(page, `compras/cobertura/${sku}`); await expect(page.locator('#cob-det')).toContainText(new RegExp(`Stock en Cota\\s*${unidades}`)); };
const despacharEnBodega = async (page, pedido) => {
  await page.locator(`[data-ped="${pedido}"]`).click();
  await page.locator(`[data-despachar="${pedido}"]`).click();
  await expect(page.locator('.bod-salio')).toContainText('Salió TKS 318');
};
const despacharOlimpica = async page => {
  await page.locator('#fl-envs [data-i="9"]').click();
  await accion(page, 'Despachar ya');
  await expect(page.locator('#fl-envs [data-i="9"]')).toContainText('faltan');
};

// Lo que salió de la bodega por despachos: una línea por movimiento.
const salidas = page => page.evaluate(() => Gesto.inventario.registro.filter(m => m.motivo === 'Despacho').map(m => `${m.sku} ${m.delta}`).sort());

describe('Entre áreas', { concurrency: 4 }, () => {
  prueba('un despacho de Bodega se ve en la portada, Pedidos en ruta, Pulso y el inventario', 'logistica/bodega', async page => {
    await despacharEnBodega(page, 45321);
    await expect(page.locator('#bod-ped .chip')).toHaveText('5');
    await ir(page, 'inicio');
    await expect(vivo(page, 'camiones')).toHaveText('10');
    await expect(vivo(page, 'ocupacion')).toHaveText('82 %');
    await expect(page.locator('.pt-desp-aviso')).toContainText('TKS 318');
    await page.getByRole('button', { name: /Camión TKS 318/ }).press('Enter');
    await expect(dialogo(page)).toContainText('Pet Market Santander');
    await accion(page, 'Ver en Pedidos en ruta');
    await enRuta(page, 'comercial/flota');
    await expect(page.locator('#fl-envs .fl-env').first()).toContainText('pedido 45321');
    await ir(page, 'direccion/pulso');
    await page.locator('.pul-lista [data-reg=santanderes]').click();
    await page.locator('[data-dist=santanderes]').first().click();
    await expect(page.locator('[data-dist-card]')).toContainText('TKS 318');
    await stockEn(page, 'TOMD-ADU-15', '840'); // tenía 940
    await ir(page, 'direccion/copiloto');
    await expect(page.locator('[data-enviar]')).toBeEnabled();
    await page.locator('#cop-q').fill('¿Cuánto Tommy Dog Adulto 15 kg tenemos disponible?');
    await page.locator('#cop-q').press('Enter');
    await expect(page.locator('.cop-ia').last()).toContainText('Hay 840 bolsas');
  });

  prueba('despachar Olímpica desde Pedidos en ruta libera su andén aunque nadie haya abierto Andenes', 'comercial/flota', async page => {
    await despacharOlimpica(page);
    await ir(page, 'logistica/andenes');
    await expect(turno(page, 'c-olimpica')).toHaveAttribute('aria-label', /de 11:00 a 11:2\d, Terminado/);
    await expect(lienzo(page)).toContainText('10 de 24');
    await ir(page, 'inicio');
    await expect(vivo(page, 'camiones')).toHaveText('10');
    await expect(page.locator('[data-andenes] [title="Andén 2: libre"]')).toHaveCount(1);
  });

  // El mismo pedido vive en Pedidos en ruta y en Órdenes de cadenas: salga de donde salga, se descuenta una vez.
  prueba('Olímpica despachada en Pedidos en ruta no se descuenta otra vez en Órdenes de cadenas', 'comercial/flota', async page => {
    await despacharOlimpica(page);
    const antes = await salidas(page);
    expect(antes.length).toBeGreaterThan(0);
    await ir(page, 'comercial/cen');
    await expect(page.locator('.cn-col').nth(4)).toContainText('99812301');
    expect(await salidas(page)).toEqual(antes);
  });
  prueba('Olímpica despachada en Órdenes de cadenas se descuenta, y Pedidos en ruta no la repite', 'comercial/cen', async page => {
    await page.locator('.cn-card[data-oc="99812301"]').press('Shift+ArrowRight');
    await accion(page, 'Despachar'); // la tarjeta cambia de columna antes de que terminen los pasos: se espera el descuento
    await expect.poll(async () => (await salidas(page)).length).toBeGreaterThan(0);
    const antes = await salidas(page);
    await ir(page, 'comercial/flota');
    await expect(page.locator('#fl-envs')).toContainText('Olímpica');
    expect(await salidas(page)).toEqual(antes);
  });
  prueba('la Bodega en 3D abre con lo que quedó después de un despacho de Pedidos en ruta', 'comercial/flota', async page => {
    const ocupadas = () => page.evaluate(() => Gesto.logistica.resumen().ocupadas);
    const antes = await ocupadas();
    await despacharOlimpica(page);
    await ir(page, 'logistica/bodega');
    await expect(page.locator('[data-ped="45321"]')).toBeVisible();
    expect(await ocupadas()).toBeLessThan(antes);
    await expect(lienzo(page)).toContainText(`${await ocupadas()} de 560 posiciones`);
  });

  prueba('un pedido despachado en Bodega no vuelve a la lista cuando sale otro camión', 'logistica/bodega', async page => {
    await despacharEnBodega(page, '45321');
    await ir(page, 'comercial/flota');
    await despacharOlimpica(page);
    await ir(page, 'logistica/bodega');
    await expect(page.locator('[data-ped="45322"]')).toBeVisible();
    await expect(page.locator('[data-ped="45321"]')).toHaveCount(0);
  });

  prueba('despachar Olímpica y mirar primero la portada', 'comercial/flota', async page => {
    await despacharOlimpica(page);
    await ir(page, 'inicio');
    await expect(page.locator('[data-andenes] [title="Andén 2: libre"]')).toHaveCount(1);
    await expect(page.locator('[data-andenes]')).toContainText('4 de 6 en uso');
  });

  prueba('un pedido listo sale desde Pedidos en ruta y descuenta el inventario', 'comercial/flota', async page => {
    await page.locator('[data-despachar]').click();
    await page.locator('[data-listo="45221"]').click();
    await accion(page, 'Despachar');
    await expect(page.locator('#fl-envs .fl-env').first()).toContainText('pedido 45221');
    await expect(page.locator('[data-despachar]')).toContainText('2 listos');
    await ir(page, 'inicio');
    await expect(vivo(page, 'camiones')).toHaveText('10');
    await stockEn(page, 'TOMD-ADU-15', '800'); // tenía 940
  });

  prueba('un camión despachado en Andenes sale en la portada y en Pedidos en ruta', 'logistica/andenes', async page => {
    await page.locator('[data-acc=camion]').click();
    await accion(page, 'Despachar');
    await expect(turno(page, 'm2')).toHaveAttribute('aria-label', /Terminado/);
    await ir(page, 'inicio');
    await expect(vivo(page, 'camiones')).toHaveText('10');
    await ir(page, 'comercial/flota');
    await expect(page.locator('#fl-envs .fl-env').first()).toContainText('Tiendas de barrio');
  });

  prueba('una orden nueva por CEN sube los pedidos en la portada, en Pulso y en el copiloto', 'comercial/cen', async page => {
    await page.locator('[data-simular]').click();
    await expect(page.locator('.cn-card[data-oc="CP-26-11910"]')).toBeVisible();
    await ir(page, 'inicio');
    await expect(vivo(page, 'cen')).toHaveText('4');
    await expect(vivo(page, 'pedidos')).toHaveText('187');
    await ir(page, 'direccion/pulso');
    await expect(lienzo(page)).toContainText('187');
    await ir(page, 'direccion/copiloto');
    await expect(page.locator('[data-enviar]')).toBeEnabled();
    await page.locator('#cop-q').fill('¿Cuántos pedidos van hoy?');
    await page.locator('#cop-q').press('Enter');
    await expect(page.locator('.cop-ia').last()).toContainText('187');
  });

  prueba('una orden de cadena se despacha con el teclado y su camión aparece en ruta', 'comercial/cen', async page => {
    await page.locator('.cn-card[data-oc="0098755"]').press('Shift+ArrowRight');
    await accion(page, 'Despachar');
    await expect(page.locator('.cn-col').nth(4)).toContainText('0098755');
    await expect(page.locator('.cn-toast')).toContainText('Ver en Pedidos en ruta');
    await page.locator('[data-accion=flota]').first().click();
    await enRuta(page, 'comercial/flota');
    await expect(page.locator('#fl-envs .fl-env').first()).toContainText('Agrocampo, CEDI Fontibón');
    expect(await page.locator('.cn-toast').count(), 'el aviso con enlace se va con su vista').toBe(0);
    await ir(page, 'inicio');
    await expect(vivo(page, 'camiones')).toHaveText('10');
  });

  for (const [desde, ruta] of [['Pedidos en ruta', 'comercial/flota'], ['Bodega', 'logistica/bodega']]) {
    prueba(`reiniciar desde ${desde} devuelve todas las áreas a las 11:20`, 'logistica/bodega', async page => {
      await despacharEnBodega(page, 45321);
      await ir(page, 'comercial/cen');
      await page.locator('[data-simular]').click();
      await expect(page.locator('.cn-card[data-oc="CP-26-11910"]')).toBeVisible();
      await ir(page, 'comercial/flota');
      await despacharOlimpica(page);
      await ir(page, ruta);
      await page.locator('[data-reiniciar]').click();
      await ir(page, 'inicio');
      await expect(vivo(page, 'camiones')).toHaveText('9');
      await expect(vivo(page, 'cen')).toHaveText('3');
      await expect(vivo(page, 'pedidos')).toHaveText('186');
      await expect(vivo(page, 'ocupacion')).toHaveText('83 %');
      await ir(page, 'logistica/andenes');
      await expect(turno(page, 'c-olimpica')).toHaveAttribute('aria-label', /En el andén/);
      await ir(page, 'logistica/bodega');
      await expect(page.locator('#bod-ped .chip')).toHaveText('6');
      await ir(page, 'comercial/flota');
      await expect(page.locator('#fl-envs .fl-env')).toHaveCount(11);
      await stockEn(page, 'TOMD-ADU-15', '940');
    });
  }

  prueba('del barco de la portada a su contenedor en Cargamentos', 'inicio', async page => {
    await page.locator('[data-barco=HapagLloyd1]').press('Enter');
    await accion(page, 'Ver en Cargamentos en camino');
    await enRuta(page, 'compras/importaciones/C1');
    await expect(page.locator('.imp-card[data-c=C1], .col-card[data-v=C1]')).toHaveClass(/\bon\b/);
  });
  prueba('del camión de la portada a su envío en Pedidos en ruta', 'inicio', async page => {
    await page.getByRole('button', { name: /Camión SXT 418/ }).press('Enter');
    await accion(page, 'Ver en Pedidos en ruta');
    await enRuta(page, 'comercial/flota');
    await expect(page.locator('#fl-envs [aria-current=true]')).toContainText('pedido 45201');
  });
  prueba('de un turno en Andenes a su envío', 'logistica/andenes', async page => {
    await turno(page, 'c-olimpica').click();
    await accion(page, 'Verlo en Pedidos en ruta');
    await enRuta(page, 'comercial/flota');
    await expect(page.locator('#fl-envs [aria-current=true]')).toContainText('pedido 45210');
  });
  const cerrarVia = async page => {
    await page.locator('.col-card[data-v=N1]').click();
    await page.locator('[data-col-cierre]').click();
    await expect(page.locator('.col-card[data-v=N1]')).toContainText('19:00');
    await page.locator('[data-acc=camion]').click();
    await accion(page, 'Ver en Andenes');
    await enRuta(page, 'logistica/andenes');
    await expect(turno(page, 'r-N1')).toHaveAttribute('aria-label', /1\d\d minutos tarde/, { timeout: 3000 });
  };
  prueba('un cierre de vía en Cargamentos atrasa el turno en Andenes', 'compras/importaciones', cerrarVia);
  // El cierre solo corre el recibo que no ha empezado: ni lo ya descargado ni los demás turnos (alguno se pudo haber movido a mano).
  prueba('un cierre de vía no toca un turno que ya empezó ni los de los demás', 'logistica/andenes', async page => {
    const [antes, despues] = await page.evaluate(() => {
      const turnos = Gesto.logistica.turnos(), foto = () => turnos.map(t => `${t.id} ${t.ini} ${t.fin}`);
      const mio = turnos.find(t => t.id === 'r-N3'), otro = turnos.find(t => t.id !== 'r-N3' && t.ini > Gesto.logistica.horaReloj());
      Object.assign(mio, { ini: 5, fin: 6 }); Object.assign(otro, { ini: otro.ini + .25, fin: otro.fin + .25 });
      const antes = foto(); Gesto.emitir('cargamento', { id: 'N3' });
      return [antes, Gesto.logistica.turnos().map(t => `${t.id} ${t.ini} ${t.fin}`)];
    });
    expect(despues).toEqual(antes);
  });
  // SNW 338 y SXT 482 descargan en el andén 5: el que se atrasa no puede quedar encima del otro.
  prueba('un cierre de vía no deja dos camiones a la vez en un andén', 'compras/importaciones', async page => {
    const choques = await page.evaluate(() => ['C10', 'N3', 'N1'].flatMap(id => {
      Gesto.reiniciarDemo();
      const turnos = Gesto.logistica.turnos().filter(t => !t.noLlega);
      Gesto.compras.simularCierre(Gesto.compras.viaje(id), Gesto.compras.ahoraDias());
      return turnos.flatMap(t => turnos.filter(o => o !== t && o.anden === t.anden && o.ini <= t.ini && t.ini < o.fin - .001).map(o => `${o.placa} y ${t.placa} en el andén ${t.anden}`));
    }));
    expect(choques).toEqual([]);
  });
  prueba('«Avisar a la bodega» en Cargamentos queda en la nota del turno en Andenes', 'compras/importaciones', async page => {
    await page.locator('.col-card[data-v=N1]').click();
    await page.locator('[data-acc=avisar]').first().click();
    await ir(page, 'logistica/andenes');
    await turno(page, 'r-N1').click();
    await expect(page.getByText(/Compras avisó a las 11:2\d/).first()).toBeVisible();
  });
  // El reloj mueve el inventario aunque nadie abra Pedidos, Órdenes ni Andenes: llegan en segundo plano y se ponen al día solos.
  prueba('un camión que sale a su hora se descuenta una vez sin abrir su vista', 'finanzas/cartera', async page => {
    await page.evaluate(() => { const t = new Date(2026, 10, 2, 13).getTime(); Gesto.reloj.ahora = () => t; });
    const lineas = () => page.evaluate(() => Gesto.inventario.registro.filter(m => /45210/.test(m.doc)).map(m => m.sku));
    await expect.poll(async () => (await lineas()).length).toBeGreaterThan(0);
    await ir(page, 'comercial/cen'); await ir(page, 'comercial/flota'); await ir(page, 'logistica/andenes');
    await expect(turno(page, 'c-olimpica')).toBeVisible();
    await page.waitForTimeout(1200); // otra vuelta del reloj
    const l = await lineas();
    expect(new Set(l).size).toBe(l.length);
  });
  prueba('el cierre de vía llega a Andenes también si antes se pasó por la portada', 'inicio', async page => {
    await expect(page.locator('[data-andenes]')).toContainText('en uso');
    await ir(page, 'compras/importaciones');
    await cerrarVia(page);
  });
  prueba('de Cargamentos a Días de inventario y de vuelta al contenedor', 'compras/importaciones', async page => {
    await page.locator('a[href="#compras/cobertura/MICH-TOFU-25"]').first().click();
    await expect(page.locator('#cob-det')).toContainText('Michiko Tofu');
    await ir(page, 'compras/cobertura/CANL-SA-18');
    await page.locator('#cob-det a[href="#compras/importaciones/C3"], #lienzo a[href="#compras/importaciones/C3"]').first().click();
    await expect(page.locator('.imp-card[data-c=C3]')).toHaveClass(/\bon\b/);
  });
  prueba('Logística despacha y Gerencia lo ve al entrar', 'logistica/bodega', { sesion: false }, async page => {
    await despacharEnBodega(page, 45321);
    await page.getByLabel('Menú de Luisa Mejía').click();
    await page.locator('[data-persona=direccion]').click();
    await enRuta(page, 'inicio');
    await expect(vivo(page, 'camiones')).toHaveText('10');
  });
});
