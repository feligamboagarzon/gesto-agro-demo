// Dirección, Finanzas, Compras, Mercadeo e informes: una prueba por función, mirando lo que ve la persona.
import { describe } from 'node:test';
import { prueba, expect, ir, enRuta, aviso, dialogo } from './ayudas.mjs';

const conReloj = { preparar: page => page.clock.install() };
const lienzo = page => page.locator('#lienzo');

describe('Gestión', { concurrency: 4 }, () => {
  // ---------- pulso nacional ----------
  prueba('pulso: cambiar la métrica del mapa', 'direccion/pulso', async page => {
    await page.locator('[data-metrica=cumpl]').click();
    await expect(page.locator('[data-metrica=cumpl]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-tit]')).not.toHaveText('Ventas frente a la meta');
    await expect(page.locator('.pul-lista [data-reg]').first()).toHaveAttribute('data-reg', 'eje'); // la que más cumple
  });
  prueba('pulso: filtrar por marca y volver a todas', 'direccion/pulso', async page => {
    await page.locator('[data-marcas]').click();
    await page.locator('[data-pop] [data-marca=brfor-cat]').click();
    await expect(page.locator('[data-marcas]')).toContainText('Br For Cat');
    await expect(page.locator('.pul-lista [data-reg=bogota]')).toContainText('$1.043 M');
    await page.locator('[data-marcas]').click();
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-pop]')).toBeHidden();
    await expect(page.locator('[data-marcas]')).toBeFocused();
  });
  prueba('pulso: ver una región, compararla y volver', 'direccion/pulso', async page => {
    await page.locator('.pul-lista [data-reg=caribe]').click();
    await expect(lienzo(page)).toContainText('Barranquilla');
    await page.locator('[data-comparar]').first().click();
    await page.locator('[data-con=antioquia]').click();
    await page.locator('[data-intercambiar]').click();
    await expect(lienzo(page)).toContainText('Antioquia');
    await page.keyboard.press('Escape');
    await expect(page.locator('.pul-lista')).toBeVisible();
  });
  prueba('pulso: la oportunidad de Cali', 'direccion/pulso', async page => {
    await page.locator('[data-oport]').first().click();
    await expect(lienzo(page)).toContainText('$780 M');
    await page.locator('[data-cerrar]').first().click();
    await expect(page.locator('.pul-lista')).toBeVisible();
  });
  prueba('pulso: sin la librería de mapas, tocar un departamento abre su región', 'direccion/pulso', async page => {
    const b = await page.locator('path[data-depto=Antioquia]').boundingBox();
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    await expect(page.locator('.pul-lista')).toBeHidden({ timeout: 1000 });
    await expect(lienzo(page)).toContainText('Agroinsumos Paisa');
  });
  prueba('pulso: recorrer los meses con el teclado y con el botón', 'direccion/pulso', conReloj, async page => {
    const pista = page.locator('[data-pista]');
    await pista.press('Home');
    await expect(pista).toHaveAttribute('aria-valuenow', '0');
    await pista.press('End');
    await expect(pista).toHaveAttribute('aria-valuenow', '11');
    await page.locator('[data-play]').click();
    await page.clock.runFor(3_000);
    await expect(pista).toHaveAttribute('aria-valuenow', /^[12]$/);
    await page.locator('[data-play]').click();
  });
  prueba('pulso: el recorrido guiado avanza y se detiene', 'direccion/pulso', conReloj, async page => {
    await page.locator('[data-tour]').click();
    await expect(page.locator('[data-tour]')).toContainText('1/10');
    await page.clock.runFor(4_500);
    await expect(page.locator('[data-tour]')).toContainText('2/10');
    await page.locator('[data-tour]').click();
    await expect(page.locator('[data-tour]')).toContainText('Recorrido');
  });

  // ---------- copiloto ----------
  const respuesta = page => page.locator('.cop-ia').last();
  const preguntar = async (page, q) => {
    await expect(page.locator('[data-enviar]')).toBeEnabled();
    await page.locator('#cop-q').fill(q);
    await page.locator('#cop-q').press('Enter');
    await expect(page.locator('.cop-yo').last()).toHaveText(q);
    await expect(page.locator('[data-enviar]')).toBeEnabled();
  };
  prueba('copiloto: abre con las tres cosas del día y responde una sugerida', 'direccion/copiloto', async page => {
    await expect(respuesta(page)).toContainText('Tres cosas que debes saber hoy');
    await expect(page.locator('[data-enviar]')).toBeEnabled();
    await page.locator('[data-sug] [data-q]').first().click();
    await expect(page.locator('.cop-yo').last()).toContainText('Br For Cat Vet Urinary 3 kg');
    await expect(respuesta(page).locator('.cop-traza')).toContainText('stock_producto');
    await expect(page.locator('[data-c=resp]')).toHaveText('1.286');
  });
  prueba('copiloto: el hilo baja solo hasta el final de la respuesta', 'direccion/copiloto', { ancho: 390, alto: 844 }, async page => {
    await expect(page.locator('.cop-tarjetas').first()).toBeVisible();
    await expect.poll(() => page.locator('[data-hilo]').evaluate(h => h.scrollHeight - h.clientHeight > 0 && h.scrollHeight - h.clientHeight - h.scrollTop < 2)).toBe(true);
  });
  prueba('copiloto: sigue el hilo, no escribe en SAP y reconoce lo que no sabe', 'direccion/copiloto', async page => {
    await preguntar(page, '¿Qué pedidos abiertos tiene D1?');
    await preguntar(page, '¿y qué facturas vencidas tiene?');
    await expect(respuesta(page)).toContainText('D1');
    await preguntar(page, 'Crea un pedido para CebaPets');
    await expect(respuesta(page)).toContainText('No puedo hacer cambios en SAP');
    await preguntar(page, '¿Quién ganó el partido de anoche?');
    await expect(respuesta(page)).toContainText('no está en el guion');
  });

  prueba('copiloto: los pedidos abiertos de cada cliente salen con sus unidades y sin repetirse', 'direccion/copiloto', async page => {
    for (const cliente of ['D1', 'Olímpica', 'CebaPets', 'Agrocampo']) {
      await preguntar(page, `¿Qué pedidos abiertos tiene ${cliente}?`);
      await expect(respuesta(page)).toContainText(`${cliente} tiene`);
      await expect(respuesta(page)).not.toContainText(/NaN|undefined/);
      const pedidos = await respuesta(page).locator('tbody tr td:first-child').allInnerTexts();
      expect(pedidos.length).toBeGreaterThan(0);
      expect(new Set(pedidos).size, `${cliente}: ${pedidos}`).toBe(pedidos.length);
    }
  });

  // ---------- cartera y caja ----------
  prueba('cartera: elegir un cliente muestra sus facturas', 'finanzas/cartera', async page => {
    await page.locator('[data-cli="2"]').last().click();
    await expect(page.locator('#cm-d-nombre')).toHaveText('CebaPets');
    await expect(lienzo(page)).toContainText('$980 M');
  });
  prueba('cartera: cobrar por WhatsApp con otro tono y otras facturas', 'finanzas/cartera', async page => {
    await page.locator('[data-cobrar]').click();
    const total = await page.locator('#cm-wa-tot').innerText();
    await page.locator('.cm-wa [data-tono]').last().click();
    await page.locator('.cm-wa input[data-f]:checked').first().uncheck();
    await expect(page.locator('#cm-wa-tot')).not.toHaveText(total);
    await page.locator('#cm-wa-env').click();
    await expect(page.locator('#cm-wa-estado')).toContainText('Envío simulado completo');
    await page.keyboard.press('Escape');
    await expect(page.locator('.cm-wa')).toHaveCount(0);
    await page.locator('[data-ver]').click();
    await expect(dialogo(page)).toBeVisible();
  });
  prueba('cartera: estado de cuenta', 'finanzas/cartera', async page => {
    await page.locator('[data-estado]').click();
    await expect(dialogo(page)).toContainText('Distrimascotas del Caribe');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
  prueba('caja: mover el dólar, probar escenarios y volver a hoy', 'finanzas/caja', async page => {
    const cierre = page.locator('#cj-k-cierre');
    await expect(cierre).toHaveText(/5\.418/);
    await page.locator('input[data-k=usd]').fill('4400');
    await expect(cierre).not.toHaveText(/5\.418/);
    await page.locator('[data-esc=base]').click();
    await expect(cierre).toHaveText(/5\.418/);
    for (const b of ['[data-esc=lento]', '[data-esc=pronto]', '[data-esc=fx]', '[data-accion=partir]', '[data-accion=desc]']) {
      const antes = await lienzo(page).innerText();
      await page.locator(b).click();
      await expect(lienzo(page)).not.toHaveText(antes, { useInnerText: true });
    }
  });

  // ---------- cargamentos ----------
  prueba('cargamentos: elegir uno, ver el camión y avisar a la bodega', 'compras/importaciones', async page => {
    await page.locator('[data-v=C10]').first().click();
    await expect(lienzo(page)).toContainText('SXT 482');
    await page.locator('[data-acc=camion]').click();
    await expect(dialogo(page)).toContainText('SXT 482');
    await page.keyboard.press('Escape');
    await page.locator('[data-acc=avisar]').click();
    await expect(aviso(page)).toContainText('Le avisamos a Luisa Mejía');
  });
  prueba('cargamentos: un clic en el camión del mapa abre su tarjeta', 'compras/importaciones', async page => {
    await page.locator('#col-mapa g[data-v=N1]').click();
    await expect(dialogo(page)).toContainText('WPN 760');
    await expect(page.locator('button[data-v=N1]')).toHaveClass(/\bon\b/);
  });
  prueba('cargamentos: simular un cierre de vía corre la llegada', 'compras/importaciones', async page => {
    await page.locator('[data-v=N1]').first().click();
    await page.locator('[data-col-cierre]').click();
    await expect(aviso(page)).toContainText('más tarde de lo previsto');
    await expect(page.locator('[data-v=N1]').first()).not.toContainText('16:00');
  });
  prueba('cargamentos: el enlace directo abre ese contenedor', 'compras/importaciones/C3', async page => {
    await expect(page.locator('.imp-card[data-c=C3], .col-card[data-v=C3]')).toHaveClass(/\bon\b/);
    await expect(lienzo(page)).toContainText('CMAU 731045-0');
  });
  prueba('internacional: elegir un contenedor, proyectar y simular la llegada', 'compras/importaciones/internacional', async page => {
    await page.locator('.imp-card[data-c=C2]').click();
    await expect(lienzo(page)).toContainText('MSCU 552190-2');
    await page.locator('#imp-t').fill('10');
    await expect(page.locator('#imp-fecha')).toContainText('12 nov');
    await page.locator('button[data-hoy]').first().click();
    await expect(page.locator('#imp-fecha')).toHaveText('Hoy, 2 nov');
    await page.locator('[data-llegar]').click();
    await expect(aviso(page)).toContainText('MSCU 552190-2 llegó a Cartagena');
    await expect(page.locator('#imp-fecha')).toContainText('8 nov');
    await page.locator('[data-play]').click();
    await expect(page.locator('#imp-fecha')).not.toContainText('8 nov');
  });
  // En pantallas angostas solo se veía el mapa: la lista y la ficha quedaban en unos pocos píxeles.
  for (const [ruta, otro, dice] of [['compras/importaciones', '.col-lista [data-v=C10]', 'SXT 482'], ['compras/importaciones/internacional', '.imp-cards [data-c=C2]', 'MSCU 552190-2']]) {
    prueba(`${ruta}: en el celular se ve la lista y el toque llena la ficha`, ruta, { ancho: 390, alto: 844 }, async page => {
      const lista = page.locator('.col-lista, .imp-cards'), ficha = page.getByLabel(/^Detalle del/), alto = async parte => (await parte.boundingBox()).height;
      await expect(page.locator(otro)).toBeAttached();
      expect(await alto(lista)).toBeGreaterThan(200);
      await page.locator(otro).click();
      await expect(ficha).toContainText(dice);
      expect(await alto(ficha)).toBeGreaterThan(400);
    });
  }

  // ---------- días de inventario ----------
  prueba('cobertura: filtrar por urgentes, marca y proveedor', 'compras/cobertura', async page => {
    const filas = page.locator('.cob-fila');
    await expect(filas).toHaveCount(23);
    await page.locator('[data-ver=urgentes]').click();
    await expect.poll(() => filas.count()).toBeLessThan(23);
    await page.locator('[data-ver=todas]').click();
    await page.locator('#cob-marca').selectOption({ label: 'Michiko' });
    await expect(filas).toHaveCount(3);
    await page.locator('#cob-marca').selectOption({ index: 0 });
    await page.locator('#cob-prov').selectOption({ index: 1 });
    await expect.poll(() => filas.count()).toBeLessThan(23);
  });
  prueba('cobertura: sugerir órdenes, ver el efecto y guardar el borrador', 'compras/cobertura', async page => {
    await page.locator('[data-sugerir]').click();
    await expect(page.locator('#cob-oc')).toHaveClass(/\bon\b/);
    await page.locator('[data-aplicar]').click();
    await expect(page.locator('#cob-sim')).toContainText('Simulación con el borrador');
    await page.locator('[data-quitar]').click();
    await expect(page.locator('#cob-sim')).toBeHidden();
    await page.locator('[data-sugerir]').click();
    await page.locator('[data-guardar]').click();
    await expect(page.locator('[data-abrir-guardado]')).toContainText('Borrador guardado');
    await page.locator('[data-abrir-guardado]').click();
    await page.keyboard.press('Escape');
    await expect(page.locator('#cob-oc')).not.toHaveClass(/\bon\b/);
  });
  // Lo que no está a la vista no se dibuja (content-visibility), pero guarda su alto: si no, la lista saltaría al bajar.
  prueba('cobertura: solo se dibujan las filas a la vista y la lista no salta', 'compras/cobertura', { alto: 420 }, async page => {
    const mira = () => page.evaluate(() => { const f = [...document.querySelectorAll('.cob-fila')]; return { alto: f.at(-1).getBoundingClientRect().bottom - f[0].getBoundingClientRect().top, sinDibujar: f.filter(e => !e.firstElementChild.checkVisibility({ contentVisibilityAuto: true })).length }; });
    await expect(page.locator('.cob-fila')).toHaveCount(23);
    await expect.poll(async () => (await mira()).sinDibujar).toBeGreaterThan(0);
    const { alto } = await mira();
    await page.addStyleTag({ content: '.cob-fila{content-visibility:visible!important}' });
    expect((await mira()).alto).toBe(alto);
  });
  prueba('cobertura: la fila que recibe el foco no queda debajo del encabezado fijo', 'compras/cobertura', { alto: 420 }, async page => {
    await expect(page.locator('.cob-fila')).toHaveCount(23);
    const tapado = await page.evaluate(() => {
      const c = document.querySelector('#cob-scroll'), f = c.querySelectorAll('.cob-fila')[8];
      c.scrollTop += f.getBoundingClientRect().top - c.getBoundingClientRect().top; f.focus();
      return Math.round(c.querySelector('.cob-sticky').getBoundingClientRect().bottom - f.getBoundingClientRect().top);
    });
    expect(tapado, 'píxeles de la fila que tapa el encabezado').toBeLessThanOrEqual(0);
  });
  prueba('cobertura: el enlace directo abre esa referencia', 'compras/cobertura/MICH-TOFU-25', async page => {
    await expect(page.locator('.cob-fila[data-sku="MICH-TOFU-25"]')).toHaveClass(/\bon\b/);
    await page.locator('.cob-fila[data-sku="KING-CAF-45"]').press('Enter');
    await expect(page.locator('#cob-det')).toContainText('King Cat');
  });

  // ---------- mercadeo ----------
  prueba('marcas: elegir una, moverse en el tiempo y cambiar de canal', 'mercadeo/marcas', async page => {
    await page.locator('.mm-bola-c[data-i="0"]').press('Enter');
    await expect(page.locator('#mm-ficha')).toContainText('Br For Cat');
    await enRuta(page, 'mercadeo/marcas/brfor-cat');
    const pista = page.locator('#mm-pista-m'), hoy = await pista.getAttribute('aria-valuetext');
    await pista.press('Home');
    await expect(pista).not.toHaveAttribute('aria-valuetext', hoy);
    await page.locator('[data-canal=vet]').click();
    await expect(page.locator('[data-canal=vet]')).toHaveAttribute('aria-pressed', 'true');
  });
  prueba('marcas: ver los seis trimestres y volver a hoy', 'mercadeo/marcas', conReloj, async page => {
    const pista = page.locator('#mm-pista-m'), hoy = await pista.getAttribute('aria-valuetext');
    await page.locator('#mm-play').click();
    await expect(page.locator('#mm-play')).toHaveAttribute('aria-pressed', 'true');
    await page.clock.runFor(1_000);
    await expect(pista).not.toHaveAttribute('aria-valuetext', hoy);
    await page.clock.runFor(6_000);
    await expect(page.locator('#mm-play')).toHaveAttribute('aria-pressed', 'false');
    await expect(pista).toHaveAttribute('aria-valuetext', hoy);
    await pista.press('Home');
    await page.locator('[data-hoy]').first().click();
    await expect(pista).toHaveAttribute('aria-valuetext', hoy);
  });
  prueba('marcas: simular precio e inventario y deshacer', 'mercadeo/marcas/brfor-cat', async page => {
    const ficha = page.locator('#mm-ficha');
    await expect(ficha).toContainText('Br For Cat');
    await ficha.locator('input[data-esc=precio]').fill('5');
    await ficha.locator('[data-esc-x]').click();
    await expect(ficha.locator('input[data-esc=precio]')).toHaveValue('0');
    await ficha.locator('.mm-aislar').click();
    await expect(ficha.locator('.mm-aislar')).toHaveText('Ver todas');
    await page.locator('.mm-q').first().click();
    await page.keyboard.press('Escape');
    await expect(ficha.locator('.mm-aislar')).toHaveText('Aislar');
  });
  prueba('marcas: en el celular las cifras del eje no se pegan', 'mercadeo/marcas', { ancho: 390, alto: 844 }, async page => {
    await expect(page.locator('.mm-svg .tick').first()).toBeVisible();
    const huecos = await page.evaluate(() => {
      const cifras = [...document.querySelectorAll('.mm-svg .tick')].map(e => e.getBoundingClientRect()), eje = cifras.filter(c => Math.abs(c.top - cifras[0].top) < 2);
      return eje.slice(1).map((c, i) => c.left - eje[i].right);
    });
    expect(huecos.length).toBeGreaterThan(1);
    expect(Math.min(...huecos)).toBeGreaterThan(6);
  });
  // La letra llega después que la vista: si los nombres ya quedaron bien puestos, volver a medir todo (reiniciar) no los mueve.
  prueba('marcas: los nombres quedan en su sitio aunque la letra llegue tarde', 'mercadeo/marcas', {
    preparar: page => page.route('https://fonts.googleapis.com/**', async r => {
      await new Promise(ok => setTimeout(ok, 1200));
      await r.fulfill({ contentType: 'text/css', body: '@font-face{font-family:"Instrument Sans";font-weight:400 700;size-adjust:104%;src:local("Arial"),local("Liberation Sans"),local("DejaVu Sans")}' });
    }),
  }, async page => {
    const nombres = () => page.locator('.mm-etq').evaluateAll(es => es.map(e => `${e.textContent} ${e.style.transform}`));
    await expect.poll(() => page.evaluate(() => [...document.fonts].some(f => /^"?Instrument Sans"?$/.test(f.family) && f.status === 'loaded'))).toBe(true);
    await page.waitForTimeout(100);
    const puestos = await nombres();
    expect(puestos).toHaveLength(12);
    await page.evaluate(() => Gesto.emitir('reinicio'));
    expect(await nombres()).toEqual(puestos);
  });
  // La ficha queda encima de la matriz: por eso filas y columnas se eligen con el teclado.
  prueba('marcas por región: métrica, celda, fila y columna', 'mercadeo/calor', async page => {
    const celda = page.locator('.mc-c[data-m="0"][data-r=bogota]'), ficha = page.locator('#mc-ficha');
    await page.locator('[data-met=part]').click();
    await expect(celda).toContainText('%');
    await page.locator('[data-met=ventas]').click();
    await expect(celda).toHaveText('1.043');
    await celda.press('ArrowDown');
    await expect(page.locator('.mc-c[data-m="1"][data-r=bogota]')).toBeFocused();
    await celda.press('Enter');
    await expect(ficha).toContainText('Br For Cat');
    await page.locator('.mc-rh[data-r=caribe] button').press('Enter');
    await expect(ficha).toContainText('Costa Caribe');
    await page.locator('.mc-mh[data-m="3"] button').press('Enter');
    await expect(ficha).toContainText('Tommy Dog');
  });
  prueba('marcas por región: ordenar por una región, volver y abrir un hallazgo', 'mercadeo/calor', async page => {
    // Las filas se mueven sin cambiar de lugar en el documento: cuenta cuál se ve más arriba.
    const arriba = () => page.locator('.mc-mh').evaluateAll(f => f.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)[0].innerText);
    await page.locator('.mc-rh[data-r=caqueta] button').press('Enter');
    await expect.poll(arriba).toContain('Tommy Dog');
    await page.locator('.mc-esq.mc-ordenable').press('Enter');
    await expect.poll(arriba).toContain('Br For Cat');
    await page.locator('.mc-h[data-k="1"]').click();
    await expect(page.locator('.mc-h[data-k="1"]')).toHaveClass(/\bon\b/);
  });
  prueba('marcas por región: la ficha se cierra', 'mercadeo/calor', async page => {
    await page.locator('.mc-c[data-m="0"][data-r=bogota]').click();
    await page.locator('#mc-ficha [data-cerrar]').click();
    await expect(page.locator('#mc-ficha')).toBeHidden({ timeout: 1000 });
  });

  // ---------- informes ----------
  prueba('informes: los siete se arman y Esc devuelve el foco al botón', 'inicio', async page => {
    for (const [clave, ruta, titulo] of [
      ['junta', 'inicio', 'Informe semanal de operación'], ['pulso', 'direccion/pulso', 'Informe de ventas por región'], ['cen', 'comercial/cen', 'Reporte de cumplimiento a cadenas'],
      ['andenes', 'logistica/andenes', 'Reporte de operación del día'], ['cartera', 'finanzas/cartera', 'Informe de cartera para comité'],
      ['cobertura', 'compras/cobertura', 'Plan de compras de la semana'], ['marcas', 'mercadeo/marcas', 'Desempeño del portafolio de marcas'],
    ]) {
      await ir(page, ruta);
      const boton = page.locator(`[data-reporte=${clave}]`);
      await boton.click();
      await expect(page.getByRole('dialog', { name: titulo })).toBeVisible();
      await expect(page.locator('.rep-hoja').last()).toContainText(/Página \d+ de \d+/);
      await page.keyboard.press('Escape');
      await expect(page.locator('.rep')).toHaveCount(0);
      await expect(boton).toBeFocused();
    }
  });
  prueba('informe: enviar, programar, acercar, ver todas las hojas e imprimir', 'inicio', async page => {
    await page.evaluate(() => { window.print = () => { document.title = 'imprimió'; }; });
    await page.locator('[data-reporte=junta]').click();
    const rep = page.locator('.rep'), acc = a => rep.locator(`[data-acc=${a}]`).click();
    await acc('correo');
    await expect(aviso(page)).toContainText('Enviado por correo');
    await acc('wa');
    await expect(aviso(page)).toContainText('Compartido por WhatsApp');
    await acc('prog');
    await expect(rep.locator('[data-prox]')).toContainText('lunes 9 de noviembre');
    const zoom = await rep.locator('[data-zoom-v]').innerText();
    await rep.locator('[data-zoom="1"]').click();
    await expect(rep.locator('[data-zoom-v]')).not.toHaveText(zoom);
    await rep.locator('[data-vista=mosaico]').click();
    await expect(rep.locator('[data-vista=mosaico]')).toHaveAttribute('aria-pressed', 'true');
    await rep.locator('[data-ir="2"]').click();
    await expect(rep.locator('[data-vista=lectura]')).toHaveAttribute('aria-pressed', 'true');
    await acc('pdf');
    await expect(page).toHaveTitle('imprimió');
  });
  prueba('informe: salir con «atrás» lo cierra y deja el foco en el título de la vista', 'inicio', async page => {
    await ir(page, 'finanzas/cartera');
    await page.locator('[data-reporte=cartera]').click();
    await expect(page.locator('.rep-hojas')).toContainText('Cartera');
    await page.goBack();
    await enRuta(page, 'inicio');
    await expect(page.locator('.rep-hojas')).toHaveCount(0);
    await expect(page.locator('h1[data-foco]')).toBeFocused();
  });
  prueba('informe: con animación también termina de armarse', 'finanzas/cartera', { ...conReloj, reducir: false }, async page => {
    await page.locator('[data-reporte=cartera]').click();
    await expect(page.locator('.rep [data-estado]')).toContainText('Generando');
    for (let s = 0; s < 14; s++) await page.clock.runFor(1_000);
    await expect(page.locator('.rep [data-estado]')).not.toContainText('Generando');
    await page.locator('.rep [data-cerrar]').click();
    await page.clock.runFor(1_000);
    await expect(page.locator('.rep')).toHaveCount(0);
  });
});
