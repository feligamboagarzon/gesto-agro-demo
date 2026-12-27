// Los primeros segundos con una red lenta: la persona ya puede tocar el acceso, los menús, el mapa y las tarjetas, pero los
// módulos no han llegado. Cada acción se hace dos veces, con los módulos retenidos y con todo descargado, y tiene que terminar
// igual: la misma ruta, el mismo texto, la misma tarjeta, los mismos avisos y el foco en el mismo sitio.
// La hora está quieta y los módulos llegan cuando la prueba lo dice: no hay esperas que dependan del equipo.
import { describe, test } from 'node:test';
import { abrir, servir, expect, despues, HAY_MODULOS } from './ayudas.mjs';

const HORA = new Date('2026-11-02T16:20:00Z');
const quieta = async page => {
  await page.clock.install({ time: HORA });
  await page.clock.pauseAt(new Date(HORA.getTime() + 1000));
  await page.addInitScript(() => {
    let s = 7; Math.random = () => (s = s * 16807 % 2147483647) / 2147483647;
    window.avisos = []; // todos los que salen, aunque duren poco
    new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => n.matches?.('.toast') && window.avisos.push(n.textContent.trim())))).observe(document, { childList: true, subtree: true });
  });
};
const leer = page => page.evaluate(() => {
  const limpio = t => t.replace(/[\s\u00a0\u202f\u00ad]+/g, ' ').trim(), a = document.activeElement;
  return {
    ruta: location.hash, quien: JSON.parse(sessionStorage.getItem('gesto.sesion') || '{}').nombre || null,
    texto: document.getElementById('app').innerText.split('\n').map(limpio).filter(Boolean),
    dialogo: [...document.querySelectorAll('[role=dialog]')].map(d => limpio(d.innerText)),
    avisos: window.avisos, foco: a === document.body ? 'nada' : limpio(`${a.tagName} ${a.id} ${a.getAttribute('aria-label') || a.innerText}`).slice(0, 80),
  };
});

// Abre la ruta, hace la acción y lee cómo queda. Con a medias, los módulos llegan solo después de la acción.
async function hacer(ruta, sesion, accion, aMedias) {
  let llegan; const puerta = new Promise(r => { llegan = r; });
  const servidor = await servir(async r => { if (aMedias && despues(r)) await puerta; return null; });
  const v = await abrir(ruta, { sesion, origen: servidor.url, preparar: quieta, hasta: 'domcontentloaded' }), { page } = v;
  // Avanza la hora a tramos, dejando terminar antes lo que venga por la red.
  const avanzar = async (veces = 4) => { for (let k = 0; k < veces; k++) { await v.quieto(); await page.clock.runFor(1000); } await v.quieto(); };
  try {
    if (aMedias) await page.clock.runFor(300);
    else { await page.evaluate(() => Promise.all([...Gesto.areas.flatMap(a => a.apps.map(p => p.id)), 'reporte'].map(id => Gesto.archivosDe(id).map(Gesto.traer)).flat())); await avanzar(2); }
    await page.addStyleTag({ content: '*,*::before,*::after{transition:none!important}*{content-visibility:visible!important}' });
    const antes = await leer(page), llegados = await page.evaluate(() => Object.keys(Gesto.vendor));
    await accion(page);
    await page.clock.runFor(300);
    const enseguida = await leer(page), ocupado = await page.locator('[aria-busy=true], .cargando-mod').count();
    llegan();
    await avanzar();
    return { fin: await leer(page), respondio: ocupado > 0 || JSON.stringify(enseguida) !== JSON.stringify(antes), llegados, errores: v.errores };
  } finally { llegan(); await v.cerrar(); servidor.cerrar(); }
}

const AREAS = ['direccion', 'comercial', 'logistica', 'compras']; // Finanzas y Mercadeo no agregan un camino distinto
const casos = [
  ...AREAS.map(p => [`entrar como ${p}`, 'entrar', page => page.locator(`[data-entrar-como=${p}]`).click()]),
  ['entrar escribiendo el usuario', 'entrar', async page => { await page.locator('#f-acc input[name=u]').fill('nrios'); await page.locator('#f-acc input[name=u]').press('Enter'); }],
  ['entrar con Microsoft', 'entrar', page => page.locator('[data-ms]').click()],
  ...AREAS.map(a => [`abrir el área ${a} con el teclado`, 'inicio', page => page.locator(`a[data-area=${a}]`).first().press('Enter')]),
  ['abrir la tarjeta de un camión', 'inicio', page => page.getByRole('button', { name: /^Camión SXT 418/ }).press('Enter')],
  ['abrir la tarjeta de un barco', 'inicio', page => page.locator('[data-barco=HapagLloyd1]').press('Enter')],
  ['pedir el informe de la junta', 'inicio', page => page.locator('[data-reporte=junta]').click()],
  ['cambiar de persona', 'inicio', async page => { await page.locator('[data-menu]').last().click(); await page.locator('[data-persona=finanzas]').click(); }],
  ['salir', 'inicio', async page => { await page.locator('[data-menu]').last().click(); await page.locator('[data-salir]').click(); }],
];

describe('Con la descarga a medias', { concurrency: 4, skip: !HAY_MODULOS && 'esta versión no carga módulos .js aparte' }, () => {
  for (const [nombre, ruta, accion] of casos) test(nombre, async () => {
    const [medias, completo] = await Promise.all([hacer(ruta, ruta !== 'entrar', accion, true), hacer(ruta, ruta !== 'entrar', accion, false)]);
    expect(medias.llegados, 'la acción tenía que ocurrir sin módulos').toEqual([]);
    expect(medias.respondio, 'nada cambió al tocar: la persona no sabe si la demo la oyó').toBe(true);
    expect(medias.fin).toEqual(completo.fin);
    expect([...medias.errores, ...completo.errores]).toEqual([]);
  });
});
