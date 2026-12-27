// Humo: cada ruta monta por enlace directo, sin errores y con su contenido propio.
// Por http y con sesión de Gerencia las abre, y además las compara, cifras.test.mjs.
import { describe } from 'node:test';
import { prueba, expect, ir, POR_ARCHIVO } from './ayudas.mjs';

// Ruta → algo que solo existe cuando esa vista terminó de montar.
const RUTAS = {
  'entrar': '#f-acc input[name=u]',
  'inicio': '[data-reporte=junta]',
  'direccion/pulso': '[data-metrica=ventas]',
  'direccion/copiloto': '#cop-q',
  'direccion/idea': 'text=Todavía no tiene pantalla',
  'comercial/flota': '[data-despachar]',
  'comercial/cen': '[data-oc="4500913390"]',
  'logistica/bodega': '[data-ped="45321"]',
  'logistica/andenes': '[data-turno="c-olimpica"]',
  'finanzas/cartera': '[data-reporte=cartera]',
  'finanzas/caja': 'input[data-k=usd]',
  'compras/importaciones': '[data-acc=avisar]',
  'compras/importaciones/internacional': '#imp-t',
  'compras/cobertura': '[data-sku="BRFC-VURI-3"]',
  'mercadeo/marcas': '#mm-pista-m',
  'mercadeo/calor': '[data-met=ventas]',
};

describe('Humo', { concurrency: 5 }, () => {
  for (const [ruta, propio] of Object.entries(RUTAS)) {
    prueba(`${ruta}, con doble clic (file://)`, ruta, { origen: POR_ARCHIVO }, async page => {
      await expect(page.locator(propio).first()).toBeVisible();
      await expect(page.locator('h1, [aria-level="1"]'), 'cada vista tiene un solo título principal').toHaveCount(1);
    });
    // Sin sesión, el enlace de un área abre como su persona y la portada pide entrar.
    if (ruta !== 'entrar') prueba(`${ruta}, por http sin sesión`, ruta, { sesion: false }, async page => {
      await expect(page.locator(ruta === 'inicio' ? RUTAS.entrar : propio).first()).toBeVisible();
    });
  }
  // Como en una presentación: con animaciones, en una pantalla de celular y pasando por todas las vistas sin recargar.
  for (const [equipo, medida] of [['computador', {}], ['celular', { ancho: 390, alto: 844 }]]) {
    prueba(`recorrido completo con animaciones en ${equipo}`, 'inicio', { reducir: false, ...medida }, async page => {
      for (const [ruta, propio] of Object.entries(RUTAS).slice(1)) {
        await ir(page, ruta);
        await expect(page.locator(propio).first()).toBeAttached();
      }
    });
  }
});
