// Pruebas de la demo en un navegador real: que no se pierda ninguna función ni cambie ninguna cifra.
//
// Cómo correrlas, desde la carpeta de index.html (Node 22 y Playwright global con su Chromium; no se instala nada en el proyecto):
//   node --test                                   todas, entre 40 y 60 segundos
//   RAIZ=/ruta/a/otra/copia node --test           las mismas sobre otra versión (la carpeta que tiene su index.html)
//   node --test pruebas/flujos.test.mjs           un solo archivo
//   ACTUALIZAR=1 node --test pruebas/cifras.test.mjs   vuelve a generar cifras.json, solo si el texto cambió a propósito
//
//   humo.test.mjs        las 16 rutas montan sin errores: con y sin sesión, por http y con doble clic (file://), en computador y celular
//   operacion.test.mjs   acceso, menús, portada, Comercial y Logística
//   gestion.test.mjs     Dirección, Finanzas, Compras, Mercadeo e informes
//   flujos.test.mjs      lo que pasa en un área y se ve en otra: despachos, órdenes, barcos, reinicio
//   cifras.test.mjs      el texto de cada vista, informe y respuesta, línea por línea contra cifras.json
//   red-lenta.test.mjs   módulos que tardan o que fallan
//   cargador.test.mjs    la carga por partes y la versión de un solo archivo
//   a-medias.test.mjs    lo que se toca antes de que terminen de llegar los módulos
//   rendimiento.test.mjs peso de la primera carga y trabajo con la vista quieta
//
// El navegador no sale a internet: three, maplibre y d3 no cargan y cada vista muestra su respaldo sin conexión.
// Por eso aquí NO se prueban la bodega 3D, los mapas con relieve ni las burbujas de cartera hechas con d3.
import { test, after } from 'node:test';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const RAIZ = path.resolve(process.env.RAIZ || path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
if (!fs.existsSync(path.join(RAIZ, 'index.html'))) throw new Error(`No hay index.html en ${RAIZ}. Revisa la variable RAIZ.`);

const require = createRequire(import.meta.url);
const global = () => {
  const junto = path.join(path.dirname(process.execPath), '..', 'lib', 'node_modules');
  return fs.existsSync(path.join(junto, 'playwright')) ? junto : execSync('npm root -g', { encoding: 'utf8' }).trim();
};
const traer = m => { try { return require(m); } catch { return require(path.join(global(), m)); } };
const { chromium } = traer('playwright');
export const expect = traer('playwright/test').expect.configure({ timeout: 10_000 });

// ---------- servidor ----------
// Sirve RAIZ tal cual. plan(ruta) puede devolver { demora: ms }, { estado: 503 } o { cabeceras }, o una promesa que se resuelve
// cuando la prueba decide que el archivo llega: así "a medias" no depende de qué tan rápido sea el equipo.
const TIPO = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' };
export async function servir(plan = () => null) {
  const servidor = http.createServer(async (req, res) => {
    const ruta = decodeURIComponent(new URL(req.url, 'http://local').pathname);
    const { demora = 0, estado, cabeceras } = await plan(ruta) || {};
    if (demora) await new Promise(r => setTimeout(r, demora));
    if (estado) return res.writeHead(estado).end();
    const archivo = path.join(RAIZ, ruta.endsWith('/') ? ruta + 'index.html' : ruta);
    fs.readFile(archivo, (e, datos) => e || !archivo.startsWith(RAIZ) ? res.writeHead(404).end()
      : res.writeHead(200, { 'content-type': `${TIPO[path.extname(archivo)] || 'application/octet-stream'}; charset=utf-8`, ...cabeceras }).end(datos));
  });
  await new Promise(r => servidor.listen(0, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${servidor.address().port}/`, cerrar: () => { servidor.closeAllConnections(); servidor.close(); } };
}

// ---------- módulos aparte ----------
// Los .js del primer pintado son los <script src> escritos en index.html; los demás llegan después.
const html = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
const primeros = new Set([...html.matchAll(/<script\b[^>]*\bsrc\s*=\s*["']?([^"'\s>]+)/gi)].map(m => new URL(m[1], 'http://local/').pathname));
export const despues = ruta => ruta.endsWith('.js') && !primeros.has(ruta);
// Verdadero si esta versión carga módulos después; en la de un solo archivo no hay nada que demorar.
export const HAY_MODULOS = fs.readdirSync(RAIZ, { recursive: true }).map(f => '/' + f.split(path.sep).join('/')).some(f => despues(f) && !/^\/(pruebas|node_modules|\.git)\//.test(f));
export const lento = ruta => despues(ruta) ? { demora: 1500 } : null;

// ---------- navegador ----------
const servidor = await servir();
// Nada sale a internet: cada petición externa se atiende o se corta en la página y, por si algo se escapa (preconnect), el navegador
// usa un proxy que no existe: así tampoco toma el del sistema.
const navegador = await chromium.launch({ proxy: { server: 'http://127.0.0.1:9', bypass: '127.0.0.1' } });
const externa = u => /^(https?|wss?):$/.test(u.protocol) && u.hostname !== '127.0.0.1';
after(async () => { await navegador.close(); servidor.cerrar(); });
export const POR_HTTP = servidor.url, POR_ARCHIVO = pathToFileURL(path.join(RAIZ, 'index.html')).href;

const GERENCIA = { personaId: 'direccion', areaId: 'direccion', nombre: 'Carolina Restrepo', cargo: 'Gerencia general', gerencia: true };
// Abre una ruta en un contexto limpio.
//   sesion: true entra como Gerencia general; false llega sin sesión (un enlace a un área entra como su persona).
//   reducir: movimiento reducido, para no esperar animaciones; con false la demo corre como en una presentación.
//   preparar(page): lo que haga falta antes de cargar, por ejemplo fijar el reloj.
//   hasta: 'domcontentloaded' si la prueba retiene módulos; 'load' los esperaría.
export async function abrir(ruta, { sesion = true, origen = POR_HTTP, reducir = true, ancho = 1440, alto = 900, preparar, hasta = 'load' } = {}) {
  const contexto = await navegador.newContext({ locale: 'es-CO', timezoneId: 'America/Bogota', viewport: { width: ancho, height: alto }, reducedMotion: reducir ? 'reduce' : 'no-preference' });
  // Las fotos y logos del catálogo responden un cuadro vacío; lo demás (librerías, letras, mapas) falla como sin conexión.
  await contexto.route(externa, r => r.request().resourceType() === 'image' ? r.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>' }) : r.abort());
  const page = await contexto.newPage(), errores = [], cargando = new Set();
  page.setDefaultTimeout(10_000);
  page.on('pageerror', e => errores.push(e.message));
  page.on('request', r => cargando.add(r));
  for (const fin of ['requestfinished', 'requestfailed']) page.on(fin, r => cargando.delete(r));
  if (sesion) await page.addInitScript(s => { if (location.protocol !== 'about:' && !sessionStorage.getItem('gesto.sesion')) sessionStorage.setItem('gesto.sesion', s); }, JSON.stringify(GERENCIA));
  await preparar?.(page);
  await page.goto(`${origen}#${ruta}`, { waitUntil: hasta });
  // Espera a que no quede nada por cargar; tres vistazos seguidos dan tiempo a lo que se pide en cadena.
  const quieto = async () => {
    for (let k = 0, n = 0; k < 3; n++) {
      if (n > 300) throw new Error(`Sigue cargando: ${[...cargando].map(r => r.url()).join(', ')}`);
      await new Promise(r => setTimeout(r, 30));
      k = cargando.size ? 0 : k + 1;
    }
  };
  return { page, errores, quieto, cerrar: () => contexto.close() };
}
// Cambia de vista como un enlace, sin recargar: la sesión de la demo (despachos, órdenes, reloj) sigue viva.
export const ir = (page, ruta) => page.evaluate(r => { location.hash = r; }, ruta);
export const enRuta = (page, ruta) => expect(page).toHaveURL(new RegExp(`#${ruta}(/|$)`));
export const aviso = page => page.locator('.toast').last();
export const dialogo = page => page.getByRole('dialog').last();

// Una prueba sobre una vista: la abre, corre el guion y exige que la página no haya lanzado errores.
export const prueba = (nombre, ruta, opciones, guion = opciones) => test(nombre, async () => {
  const v = await abrir(ruta, typeof opciones === 'object' ? opciones : {});
  try {
    await guion(v.page, v);
    await expect(v.page.getByText('Esta vista no cargó completa'), 'una vista falló al montar').toHaveCount(0);
    if (v.errores.length) throw new Error('la página lanzó errores');
  } catch (e) {
    if (v.errores.length) e.message += `\n\nErrores de la página:\n  ${v.errores.join('\n  ')}`;
    throw e;
  } finally { await v.cerrar(); }
});
