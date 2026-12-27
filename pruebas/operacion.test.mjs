// Acceso, menús, portada, Comercial y Logística: una prueba por función, mirando lo que ve la persona.
import { describe } from 'node:test';
import { prueba, expect, ir, enRuta, aviso, dialogo } from './ayudas.mjs';

// Reloj de la página que se puede adelantar, para lo que pasa solo con el tiempo.
const conReloj = { preparar: page => page.clock.install() };

describe('Operación', { concurrency: 4 }, () => {
  // ---------- acceso y sesión ----------
  prueba('acceso: cada persona entra a su inicio y puede cerrar la sesión', 'entrar', { sesion: false }, async page => {
    for (const [area, inicio, persona] of [
      ['direccion', 'inicio', 'Carolina Restrepo'], ['comercial', 'comercial/flota', 'Andrés Gómez'], ['logistica', 'logistica/bodega', 'Luisa Mejía'],
      ['finanzas', 'finanzas/cartera', 'Natalia Ríos'], ['compras', 'compras/importaciones', 'Julián Ospina'], ['mercadeo', 'mercadeo/marcas', 'Valentina Cruz'],
    ]) {
      await page.locator(`[data-entrar-como=${area}]`).click();
      await enRuta(page, inicio);
      await page.getByLabel(`Menú de ${persona}`).click();
      await page.locator('[data-salir]').click();
      await enRuta(page, 'entrar');
    }
    await ir(page, 'inicio'); // sin sesión no hay portada
    await enRuta(page, 'entrar');
  });
  prueba('acceso: entrar con Microsoft usa la persona del enlace', 'entrar/finanzas', { sesion: false }, async page => {
    await page.locator('[data-ms]').click();
    await enRuta(page, 'finanzas/cartera');
  });
  prueba('acceso: entrar con el correo de una persona; sin correo, pide elegir', 'entrar', { sesion: false }, async page => {
    await page.locator('[data-ms]').click();
    await expect(aviso(page)).toContainText('elige arriba con qué persona entrar');
    await page.locator('input[name=u]').fill('agomez@gestoagro.net');
    await page.locator('#f-acc').getByRole('button', { name: 'Entrar' }).click();
    await enRuta(page, 'comercial/flota');
  });
  prueba('acceso: la sesión sigue al recargar y se puede cambiar de persona', 'entrar', { sesion: false }, async page => {
    await page.locator('[data-entrar-como=direccion]').click();
    await enRuta(page, 'inicio');
    await page.reload();
    await page.getByLabel('Menú de Carolina Restrepo').click();
    await page.locator('[data-persona=compras]').click();
    await enRuta(page, 'compras/importaciones');
    await expect(page.getByLabel('Menú de Julián Ospina')).toBeVisible();
  });
  prueba('acceso: el aviso de con quién entraste alcanza a leerse', 'inicio', async page => {
    await page.getByLabel('Menú de Carolina Restrepo').click();
    await page.locator('[data-persona=compras]').click();
    await expect(page.getByLabel('Menú de Julián Ospina')).toBeVisible();
    await expect(aviso(page)).toContainText('Entraste como Julián Ospina', { timeout: 1000 });
    await expect(page.getByRole('status').filter({ hasText: 'Entraste como' }), 'el lector de pantalla no lo anuncia').toHaveCount(1);
  });
  prueba('acceso: una persona no ve las áreas de las demás', 'logistica/bodega', { sesion: false }, async page => {
    await ir(page, 'finanzas/cartera');
    await expect(page.getByRole('heading', { name: 'No tienes acceso a esta área' })).toBeVisible();
    await expect(page.locator('#lienzo')).not.toContainText('$');
    await page.locator('a[href="#entrar/finanzas"]').click();
    await expect(page.locator('[data-entrar-como=finanzas]')).toBeVisible();
  });
  prueba('acceso: los menús se usan con teclado', 'direccion/pulso', async page => {
    const boton = page.getByLabel('Cambiar de área');
    await boton.press('Enter');
    await expect(boton).toHaveAttribute('aria-expanded', 'true');
    const primero = page.getByRole('menuitem').and(page.locator(':focus'));
    const texto = await primero.innerText();
    await page.keyboard.press('ArrowDown');
    await expect(primero).not.toHaveText(texto);
    await page.keyboard.press('Escape');
    await expect(boton).toHaveAttribute('aria-expanded', 'false');
    await expect(boton).toBeFocused();
  });
  prueba('acceso: menú de áreas, pestañas, logo y enlaces cortos llevan a su vista', 'direccion/pulso', async page => {
    await page.getByLabel('Cambiar de área').click();
    await page.locator('.menu-pop:visible a[href="#logistica/andenes"]').click();
    await enRuta(page, 'logistica/andenes');
    await page.locator('nav a[href="#logistica/bodega"], .tabs a[href="#logistica/bodega"]').first().click();
    await enRuta(page, 'logistica/bodega');
    await page.getByLabel('Inicio de la empresa').click();
    await enRuta(page, 'inicio');
    await ir(page, 'comercial');
    await enRuta(page, 'comercial/flota');
    await ir(page, 'ruta-que-no-existe');
    await enRuta(page, 'inicio');
    await page.goBack(); // la redirección no deja rastro en el historial
    await enRuta(page, 'comercial/flota');
  });

  // Cuánto se sale un elemento de la caja que lo recorta, en píxeles.
  const fuera = (dentro, caja) => dentro.evaluate((e, c) => { const a = e.getBoundingClientRect(), b = e.closest(c).getBoundingClientRect(); return Math.round(Math.max(0, b.left - a.left, a.right - b.right, b.top - a.top, a.bottom - b.bottom)); }, caja);
  prueba('acceso: en el celular la pestaña de la vista abierta queda entera a la vista', 'direccion/pulso', { ancho: 390, alto: 844 }, async page => {
    for (const ruta of ['direccion/copiloto', 'compras/cobertura', 'finanzas/caja']) {
      await ir(page, ruta);
      await expect(page.locator('.tab.on')).toHaveAttribute('href', `#${ruta}`);
      await expect.poll(() => fuera(page.locator('.tab.on'), 'nav'), ruta).toBe(0);
    }
  });

  // ---------- portada ----------
  prueba('portada: un camión y un barco abren su tarjeta con teclado y Esc la cierra', 'inicio', async page => {
    await page.getByRole('button', { name: /Camión SXT 418/ }).press('Enter');
    await expect(dialogo(page)).toContainText('Agroinsumos Paisa');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.locator('[data-barco=MSC6]').press('Enter');
    await expect(dialogo(page)).toContainText('Amberes');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
  prueba('portada: las tarjetas de área entran a su primera aplicación', 'inicio', async page => {
    for (const [area, destino] of [['direccion', 'direccion/pulso'], ['finanzas', 'finanzas/cartera'], ['mercadeo', 'mercadeo/marcas']]) {
      await page.locator(`a[data-area=${area}]`).click();
      await enRuta(page, destino);
      await ir(page, 'inicio');
    }
  });
  prueba('portada: al pasar por una región muestra su venta', 'inicio', async page => {
    await page.locator('[data-region=antioquia]').hover();
    await expect(page.locator('.tip.on, [role=tooltip]').first()).toContainText('$1.210 M');
  });
  prueba('portada: los pedidos de hoy suben solos, uno cada 45 segundos', 'inicio', conReloj, async page => {
    await expect(page.locator('[data-vivo=pedidos]').first()).toHaveText('186');
    await page.clock.fastForward(46_000);
    await expect(page.locator('[data-vivo=pedidos]').first()).toHaveText('187');
  });
  prueba('portada: el inicio de Comercial abre el camión de cada entrega', 'comercial/flota', { sesion: false }, async page => {
    await ir(page, 'inicio');
    await page.locator('[data-placa]').first().click();
    await expect(dialogo(page)).toContainText('D1, CEDI Funza');
  });

  // ---------- pedidos en ruta ----------
  prueba('flota: elegir un envío muestra su detalle y la tarjeta del camión', 'comercial/flota', async page => {
    await page.locator('[data-i="1"]').click();
    await expect(dialogo(page)).toContainText('SXT 418');
    await dialogo(page).getByRole('button', { name: 'Cerrar' }).click();
    await expect(page.locator('#lienzo')).toContainText('Pedido de venta 45201');
    await page.locator('[data-i="1"]').press('ArrowDown');
    await expect(page.locator('#lienzo')).toContainText('Pedido de venta 45199');
  });
  prueba('flota: al bajar con las flechas, la lista sigue al envío elegido', 'comercial/flota', async page => {
    await page.locator('[data-i="0"]').focus();
    for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowDown');
    const elegido = page.locator('.fl-lista [aria-current=true]');
    await expect(elegido).toBeFocused();
    await expect.poll(() => fuera(elegido, '.fl-lista')).toBe(0);
  });
  prueba('flota: enviar el rastreo por WhatsApp', 'comercial/flota', async page => {
    await page.locator('[data-wa]').click();
    await page.locator('[data-wa-no]').click();
    await expect(page.locator('[data-wa-si]')).toHaveCount(0);
    await page.locator('[data-wa]').click();
    await page.locator('[data-wa-si]').click();
    await expect(aviso(page)).toContainText('Enviamos a Llanopets por WhatsApp el rastreo del pedido 45208');
  });
  prueba('flota: la velocidad acelera la simulación y al salir vuelve al tiempo real', 'comercial/flota', conReloj, async page => {
    await page.locator('[data-vel="120"]').click();
    await expect(page.locator('[data-vel="120"]')).toHaveAttribute('aria-pressed', 'true');
    await page.clock.fastForward(5_000); // 5 segundos a ×120 son 10 minutos
    await expect(page.locator('#lienzo')).toContainText(/11:3\d/);
    await ir(page, 'inicio');
    const minuto = async () => { const [h, m] = (await page.locator('[data-vivo=hora]').first().innerText()).match(/\d+/g).map(Number); return h * 60 + m; };
    const antes = await minuto();
    await page.clock.fastForward(5_000); // en la portada, 5 segundos son 5 segundos
    await page.clock.runFor(1_000);
    expect(await minuto() - antes).toBeLessThanOrEqual(1);
  });
  prueba('flota: la lista de pedidos listos abre, se cierra con Esc y muestra el camión', 'comercial/flota', async page => {
    await expect(page.locator('[data-despachar]')).toContainText('3 listos');
    await page.locator('[data-despachar]').click();
    await expect(page.locator('[data-listo]')).toHaveCount(3);
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-listo]')).toHaveCount(0);
    await page.locator('[data-despachar]').click();
    await page.locator('[data-listo="45222"]').click();
    await expect(dialogo(page)).toContainText('Café Pets');
  });
  prueba('flota: de un envío de cadena se pasa a su orden', 'comercial/flota', async page => {
    await page.locator('[data-i="3"]').click();
    await page.keyboard.press('Escape');
    await page.locator('[data-orden]').click();
    await enRuta(page, 'comercial/cen');
    await expect(page.locator('.cn-card[data-oc="4500912345"]')).toHaveClass(/\bon\b/);
  });

  // ---------- órdenes de cadenas ----------
  const columna = (page, k) => page.locator('.cn-col').nth(k);
  const orden = (page, oc) => page.locator(`.cn-card[data-oc="${oc}"]`);
  // El tablero ignora los clics de los primeros 400 ms de la página (los toma como el final de un arrastre).
  const elegir = (page, oc) => expect(async () => { await orden(page, oc).click(); await expect(orden(page, oc)).toHaveClass(/\bon\b/, { timeout: 200 }); }).toPass();
  prueba('cen: filtrar por cadena', 'comercial/cen', async page => {
    await page.locator('[data-f=D1]').click();
    await expect(page.locator('[data-f=D1]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-oc]')).toHaveCount(3);
    await page.locator('[data-f=Todas]').click();
    await expect(page.locator('[data-oc="99812440"]')).toBeVisible();
  });
  prueba('cen: a los pocos segundos llega sola una orden', 'comercial/cen', conReloj, async page => {
    await expect(columna(page, 0)).toContainText('3 órdenes');
    await page.clock.runFor(8_000);
    await expect(orden(page, '4500913412')).toBeVisible();
    await expect(columna(page, 0)).toContainText('4 órdenes');
    await expect(aviso(page)).toContainText('Llegó por CEN la orden');
  });
  prueba('cen: de la orden al pedido en SAP y a la cita en el CEDI', 'comercial/cen', async page => {
    await elegir(page, '4500913390');
    await page.locator('[data-accion=sap]').click();
    await expect(columna(page, 2).locator('[data-oc="4500913390"]')).toBeVisible();
    await expect(columna(page, 2).locator('[data-oc="4500913390"]')).toContainText(/Pedido 452\d\d/);
    await page.locator('[data-slot]:not([disabled])').first().click();
    await page.locator('[data-accion=cita]').click();
    await expect(columna(page, 3).locator('[data-oc="4500913390"]')).toContainText('Cita');
    expect(await page.locator('.toast').count(), 'en CEN un aviso reemplaza al anterior').toBe(1);
  });
  prueba('cen: ver el mensaje EDI de la orden', 'comercial/cen', async page => {
    await elegir(page, '4500913390');
    await page.locator('[data-vista=edi]').click();
    await expect(page.locator('#lienzo')).toContainText('BGM+220+4500913390+9');
    await page.locator('[data-vista=doc]').click();
    await expect(page.locator('#lienzo')).not.toContainText('BGM+220');
  });
  prueba('cen: arrastrar una orden a otra etapa', 'comercial/cen', async page => {
    const a = await page.locator('[data-oc="CP-26-11873"]').boundingBox(), b = await columna(page, 1).boundingBox();
    await page.mouse.move(a.x + 40, a.y + 20);
    await page.mouse.down();
    await page.mouse.move(a.x + 80, a.y + 40, { steps: 4 });
    await page.mouse.move(b.x + b.width / 2, b.y + 120, { steps: 8 });
    await page.mouse.up();
    await expect(columna(page, 1).locator('[data-oc="CP-26-11873"]')).toBeVisible();
    await expect(aviso(page)).toContainText('validada');
  });
  prueba('cen: simular una orden y reiniciar', 'comercial/cen', async page => {
    await page.locator('[data-simular]').click();
    await expect(orden(page, 'CP-26-11910')).toBeVisible(); // la simulada, no la que llega sola a los pocos segundos
    await page.locator('[data-reiniciar]').click();
    await expect(aviso(page)).toContainText('Demo reiniciada');
    await expect(columna(page, 0)).toContainText('3 órdenes');
  });
  prueba('cen: mover la orden con Mayús y flecha', 'comercial/cen', async page => {
    await page.locator('[data-oc="0098817"]').press('Shift+ArrowRight');
    await expect(columna(page, 1).locator('[data-oc="0098817"]')).toBeVisible();
  });

  // ---------- bodega ----------
  prueba('bodega: buscar una referencia y limpiar', 'logistica/bodega', async page => {
    await page.locator('#bod-q').fill('king cat');
    await expect(page.locator('#bod-sug [data-sug]').first()).toContainText('King Cat');
    await page.locator('#bod-q').press('Enter');
    await expect(page.locator('#bod-res')).toContainText('12');
    await page.locator('#bod-limpiar').click();
    await expect(page.locator('#bod-q')).toHaveValue('');
    await expect(page.locator('#bod-limpiar')).toBeHidden();
  });
  prueba('bodega: ver un pasillo y los pallets de una marca', 'logistica/bodega', async page => {
    await page.locator('[data-pasillo="0"]').click();
    await expect(page.locator('#bod-q')).toHaveValue('Pasillo A');
    await page.locator('[data-ver=brfor]').click();
    await expect(page.locator('#bod-res')).toContainText('118');
  });
  prueba('bodega: colorear por vencimiento y por rotación', 'logistica/bodega', async page => {
    for (const modo of ['vence', 'rot']) {
      await page.locator(`[data-modo=${modo}]`).click();
      await expect(page.locator(`[data-modo=${modo}]`)).toHaveAttribute('aria-pressed', 'true');
      await page.locator(`[data-ver=${modo}]`).click();
      await expect(page.locator('#bod-limpiar')).toBeVisible();
    }
  });
  prueba('bodega: tocar un pallet abre su ficha', 'logistica/bodega', async page => {
    await page.locator('[data-pila]').first().click();
    await expect(page.locator('#bod-ficha')).toContainText(/lote/i);
    await page.locator('#bod-ficha [data-acc=cerrar]').click();
    await expect(page.locator('#bod-ficha')).not.toContainText(/lote/i);
  });
  prueba('bodega: elegir una sugerencia y ver los pallets de la misma referencia', 'logistica/bodega', async page => {
    await page.locator('#bod-q').fill('michiko');
    await page.locator('#bod-sug [data-sug]').first().click();
    await expect(page.locator('#bod-limpiar')).toBeVisible();
    await page.locator('#bod-limpiar').click();
    await page.locator('[data-pila]').first().click();
    await page.locator('#bod-ficha [data-ver-sku]').click();
    await expect(page.locator('#bod-limpiar')).toBeVisible();
    await expect(page.locator('#bod-q')).not.toHaveValue('');
  });
  prueba('bodega: un pedido por despachar muestra sus pallets', 'logistica/bodega', async page => {
    await page.locator('[data-ped="45321"]').click();
    await expect(page.locator('[data-despachar="45321"]')).toBeVisible();
    await expect(page.locator('#bod-ped')).toContainText('Se quedó sin Tommy Dog de 15 kg el sábado.');
    await page.locator('[data-ped-cerrar]').click();
    await expect(page.locator('[data-despachar="45321"]')).toHaveCount(0);
  });

  // ---------- andenes ----------
  const turno = (page, id) => page.locator(`.gnt-turno[data-turno=${id}]`);
  const arrastrar = async (page, id, dx) => {
    await turno(page, id).scrollIntoViewIfNeeded();
    const b = await turno(page, id).boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx / 2, y, { steps: 5 });
    await page.mouse.move(x + dx, y, { steps: 5 });
    await page.mouse.up();
  };
  prueba('andenes: elegir un turno muestra su detalle y la tarjeta del camión', 'logistica/andenes', async page => {
    await turno(page, 'm5').click();
    await expect(dialogo(page)).toContainText('UPQ 902');
    await page.keyboard.press('Escape');
    await expect(page.locator('#lienzo')).toContainText('Cargue en el andén 1');
  });
  prueba('andenes: en el celular la programación abre en la hora actual', 'logistica/andenes', { ancho: 390, alto: 844 }, async page => {
    await expect.poll(() => page.locator('.gnt-caja').evaluate(c => c.scrollLeft)).toBeGreaterThan(0);
    await expect.poll(() => fuera(page.locator('.gnt-ahora'), '.gnt-caja')).toBe(0);
  });
  prueba('andenes: arrastrar un turno programado lo mueve de a 15 minutos', 'logistica/andenes', async page => {
    await arrastrar(page, 'm10', 60);
    await expect(aviso(page)).toContainText('Turno de TJX 845 movido a las');
    await expect(turno(page, 'm10')).not.toHaveAttribute('aria-label', /de 14:30/);
  });
  prueba('andenes: un turno no se puede montar sobre otro', 'logistica/andenes', async page => {
    const b = await turno(page, 'm6').boundingBox(), a = await turno(page, 'm5').boundingBox();
    await arrastrar(page, 'm6', a.x - b.x);
    await expect(aviso(page)).toContainText('No se movió');
    await expect(turno(page, 'm6')).toHaveAttribute('aria-label', /de 13:30/);
  });
  prueba('andenes: despachar un camión cargado termina su turno', 'logistica/andenes', async page => {
    await page.locator('[data-acc=camion]').click();
    await dialogo(page).getByRole('button', { name: 'Despachar' }).click();
    await expect(turno(page, 'm2')).toHaveAttribute('aria-label', /Terminado/);
    await ir(page, 'inicio');
    await ir(page, 'logistica/andenes');
    await expect(page.locator('#and-kpis')).toContainText('10 de 24');
  });
  prueba('andenes: el indicador cuenta de una vez el camión despachado', 'logistica/bodega', {
    preparar: async page => { await page.clock.install({ time: new Date('2026-11-02T16:20:00Z') }); await page.clock.pauseAt(new Date('2026-11-02T16:20:01Z')); },
  }, async (page, v) => {
    await v.quieto();
    await page.clock.runFor(200); // el tic de Andenes queda corrido 200 ms del segundo
    await ir(page, 'logistica/andenes');
    await v.quieto();
    await page.clock.runFor(4_900);
    await page.locator('[data-acc=camion]').click();
    await dialogo(page).getByRole('button', { name: 'Despachar' }).click();
    for (let k = 0; k < 40 && !/Terminado/.test(await turno(page, 'm2').getAttribute('aria-label')); k++) await page.clock.runFor(50);
    await expect(turno(page, 'm2')).toHaveAttribute('aria-label', /Terminado/);
    await expect(page.locator('#and-kpis')).toContainText('10 de 24', { timeout: 1000 });
  });
  prueba('andenes: cada turno ofrece lo suyo según cómo va', 'logistica/andenes', async page => {
    for (const [id, accion, respuesta] of [['m1', 'remision', 'Abrimos la remisión'], ['m3', 'avisar', 'su turno es en el andén 4'], ['m10', 'reprogramar', 'Propuesta enviada']]) {
      await turno(page, id).click();
      await page.keyboard.press('Escape');
      await page.locator(`[data-acc=${accion}]`).click();
      await expect(aviso(page)).toContainText(respuesta);
    }
    await turno(page, 'm8').click();
    await page.keyboard.press('Escape');
    await page.locator('[data-acc=bodega]').click();
    await enRuta(page, 'logistica/bodega');
  });
  prueba('andenes: mover la hora de la vista en el eje y con las flechas', 'logistica/andenes', async page => {
    await page.locator('#gnt-eje').click({ position: { x: 300, y: 6 } });
    const hora = page.locator('#gnt-cursor [role=slider]'), antes = await hora.getAttribute('aria-valuetext');
    await hora.press('ArrowRight');
    await expect(hora).not.toHaveAttribute('aria-valuetext', antes);
    await expect(page.locator('#and-hora')).not.toContainText('En vivo');
  });
  prueba('andenes: avisar al cliente y asignar turno para mañana', 'logistica/andenes', async page => {
    await page.locator('[data-acc=cliente]').click();
    await expect(aviso(page)).toContainText('Le avisamos a Tiendas de barrio');
    await turno(page, 'r-C9').click();
    await dialogo(page).getByRole('button', { name: 'Asignarle turno mañana' }).click();
    await expect(aviso(page)).toContainText('Turno propuesto para TTQ 205: mañana a las 7:00');
  });
  prueba('andenes: reproducir el día y volver a ahora', 'logistica/andenes', conReloj, async page => {
    await page.locator('#and-play').click();
    await page.clock.runFor(3_000);
    await expect(page.locator('#and-hora')).not.toContainText('En vivo');
    await page.locator('#and-ahora').click();
    await expect(page.locator('#and-hora')).toContainText('En vivo');
    await expect(page.locator('#and-hora')).toContainText('11:20');
  });
});
