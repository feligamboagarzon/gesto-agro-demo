// Modo explícito, contrato cerrado de datos y reglas del recorrido.
import test from 'node:test';
import assert from 'node:assert/strict';
import { armar, cargarNucleo, leer, revisarFuentes } from '../herramientas/construir.mjs';

const N = cargarNucleo();
const fixture = () => JSON.parse(leer('fuente/fixture.json'));
const codigo = (c) => (error) => { assert.equal(error.codigo, c, error.message); return true; };
const rechaza = (cambio, c) => { const f = fixture(); cambio(f); assert.throws(() => N.validarFixture(f), codigo(c)); assert.throws(() => armar(f), codigo(c)); };

test('el modo es explícito: sin parámetro no hay modo y solo se admite "ficticio"', () => {
  assert.equal(N.resolverModo(''), null);
  assert.equal(N.resolverModo('?otra=1'), null);
  assert.equal(N.resolverModo('?modo=ficticio'), 'ficticio');
  for (const q of ['?modo=real', '?modo=', '?modo=FICTICIO', '?modo=ficticio&modo=real', '?modo=ficticio%20']) assert.throws(() => N.resolverModo(q), codigo('MODO_NO_PERMITIDO'), q);
});

test('no arranca si la demo actual está en la misma página', () => {
  assert.doesNotThrow(() => N.verificarEntorno({}));
  assert.throws(() => N.verificarEntorno({ Gesto: {} }), codigo('MEZCLA_DE_DEMOS'));
});

test('el fixture entregado cumple el contrato', () => assert.doesNotThrow(() => N.validarFixture(fixture())));

test('se rechazan datos sin sello, sin identificador ficticio o con campos ajenos', () => {
  rechaza((f) => { delete f.sello; }, 'SELLO_FALTANTE');
  rechaza((f) => { f.sello = 'OTRO'; }, 'SELLO_FALTANTE');
  for (const id of ['C-1001', 'CLI-01', 'FIC-MAR-01', 'FIC-CLI-1', 'FIC-CLI-0001', 'FIC-CLI-01x', 'x FIC-CLI-01', 101, null, undefined]) rechaza((f) => { f.clientes[0].id = id; }, 'ID_NO_FICTICIO');
  rechaza((f) => { f.clientes[1].id = f.clientes[0].id; }, 'ID_REPETIDO');
  rechaza((f) => { f.pedidos[0].cliente = 'FIC-CLI-99'; }, 'REFERENCIA_ROTA');
  rechaza((f) => { f.chats = []; }, 'CAMPO_NO_PERMITIDO');
  for (const campo of ['nit', 'correo', 'telefono', 'logo', 'chat', 'contacto']) rechaza((f) => { f.clientes[0][campo] = 'x'; }, 'CAMPO_NO_PERMITIDO');
  rechaza((f) => { f.empresa.nit = 'x'; }, 'CAMPO_NO_PERMITIDO');
  rechaza((f) => { f.clientes[0].constructor = 'x'; }, 'CAMPO_NO_PERMITIDO');
  rechaza((f) => { f.pedidos[0].estado = 'importado'; }, 'ESTADO_INVALIDO');
  rechaza((f) => { f.despachos[0].etapa = 'importado'; }, 'ESTADO_INVALIDO');
  const sinSello = fixture(); delete sinSello.sello; assert.throws(() => N.crearDemo(sinSello), codigo('SELLO_FALTANTE'));
  rechaza((f) => { f.pedidos[0].lineas[0].lote = 'x'; }, 'CAMPO_NO_PERMITIDO');
});

test('se rechazan textos con forma de dato real', () => {
  // Todos los ejemplos son sintéticos.
  for (const texto of ['Empresa 000.000.000-0', 'Empresa 000000000', 'NIT pendiente', 'a@b.invalid', 'https://ejemplo.invalid', 'www.ejemplo.invalid', 'data:image/png', 'Pedido desde SAP', 'Archivo CEN', 'Chat de ventas', 'ZZZ 000', 'zzz000', '<b>Marca</b>',
    '000 000 00 00', '000-000-000-0', "00'000.000", '０００００００', '0\u200b0\u200b0\u200b0\u200b0', 'C.C. 000', 'Ejemplo S.A.', 'Ejemplo SAS', 'Ejemplo Ltda', 'ejemplo.invalid', 'SAPB1', 'Marca®'])
    rechaza((f) => { f.clientes[0].nombre = texto; }, 'PATRON_PROHIBIDO');
  rechaza((f) => { f.despachos[0].vehiculo = 'ZZZ-000'; }, 'PATRON_PROHIBIDO');
});

test('se rechazan números que no son montos ni cantidades', () => {
  for (const v of [-100, 0.5, '100', null, NaN, 1000000001]) rechaza((f) => { f.clientes[0].cupo = v; }, 'NUMERO_INVALIDO');
  rechaza((f) => { f.productos[0].precio = 0; }, 'NUMERO_INVALIDO');
  rechaza((f) => { f.productos[0].existencias = -1; }, 'NUMERO_INVALIDO');
  rechaza((f) => { f.pedidos[0].lineas[0].cantidad = 0; }, 'NUMERO_INVALIDO');
  rechaza((f) => { f.historicoVentas[0] = 1000000001; }, 'NUMERO_INVALIDO');
  rechaza((f) => { f.regiones[0].participacion += 1; }, 'NUMERO_INVALIDO');
});

test('el armador también revisa la plantilla, las vistas y las claves repetidas', () => {
  assert.doesNotThrow(() => revisarFuentes());
  const con = (ruta, cambio) => () => revisarFuentes((r) => r === ruta ? cambio(leer(r)) : leer(r));
  for (const texto of ['000.000.000-0', '000 000 00 00', 'NIT', 'a@b.invalid', 'https://ejemplo.invalid', 'Ejemplo S.A.'])
    for (const ruta of ['fuente/plantilla.html', 'fuente/vistas.js']) assert.throws(con(ruta, (t) => t + texto), /FUENTE_NO_PERMITIDA/, ruta + ' ' + texto);
  assert.throws(con('fuente/fixture.json', (t) => t.replace('"nombre": "Zurimela"', '"nombre": "Otra", "nombre": "Zurimela"')), /FUENTE_NO_PERMITIDA/);
});

test('un producto repetido en varias líneas no deja el inventario en negativo', () => {
  const f = fixture(); f.pedidos[0].lineas = [{ producto: 'FIC-PRO-04', cantidad: 600 }, { producto: 'FIC-PRO-04', cantidad: 600 }]; f.clientes[0].cupo = 900000000;
  const d = N.crearDemo(f);
  assert.equal(JSON.stringify(d.revisarPedido('FIC-PED-101').motivos), '[{"tipo":"inventario","id":"FIC-PRO-04","valor":70}]');
  assert.throws(() => d.aprobarPedido('FIC-PED-101'), codigo('PEDIDO_NO_APROBABLE'));
});

test('las cifras cuadran: regiones y marcas suman las ventas del mes, antes y después de aprobar', () => {
  const d = N.crearDemo(fixture()), e = d.leer();
  const cuadra = () => {
    const total = d.ventasMes();
    assert.ok(Math.abs(e.regiones.reduce((s, r) => s + d.ventasRegion(r.id), 0) - total) < 1);
    assert.equal(e.marcas.reduce((s, m) => s + d.ventasMarca(m.id), 0), total);
  };
  cuadra();
  const antes = d.ventasMes();
  d.aprobarPedido('FIC-PED-104');
  assert.equal(d.ventasMes() - antes, d.totalPedido('FIC-PED-104'));
  cuadra();
});

test('aprobar descuenta inventario, sube el saldo y crea el despacho una sola vez', () => {
  const d = N.crearDemo(fixture()), stock = d.producto('FIC-PRO-01').existencias, saldo = d.saldo('FIC-CLI-01');
  assert.equal(d.aprobarPedido('FIC-PED-101'), 'FIC-DES-44');
  assert.equal(d.producto('FIC-PRO-01').existencias, stock - 45);
  assert.equal(d.saldo('FIC-CLI-01'), saldo + d.totalPedido('FIC-PED-101'));
  assert.equal(d.leer().despachos[0].pedido, 'FIC-PED-101');
  assert.throws(() => d.aprobarPedido('FIC-PED-101'), codigo('PEDIDO_NO_APROBABLE'));
});

test('cada pedido frenado se puede destrabar durante la presentación', () => {
  const d = N.crearDemo(fixture()), motivos = (id) => d.revisarPedido(id).motivos.map((m) => m.tipo).join();
  assert.equal(motivos('FIC-PED-102'), 'cartera'); assert.throws(() => d.aprobarPedido('FIC-PED-102'), codigo('PEDIDO_NO_APROBABLE'));
  assert.equal(motivos('FIC-PED-103'), 'inventario');
  assert.equal(motivos('FIC-PED-105'), 'cupo');
  d.registrarPago('FIC-CLI-03'); d.recibirReposicion('FIC-PRO-07'); d.registrarPago('FIC-CLI-06');
  for (const id of ['FIC-PED-102', 'FIC-PED-103', 'FIC-PED-105']) { assert.equal(motivos(id), ''); d.aprobarPedido(id); }
});

test('reiniciar deja la demo exactamente como al principio y leer() no expone el estado interno', () => {
  const d = N.crearDemo(fixture()), inicio = JSON.stringify(d.leer());
  d.leer().clientes[0].nombre = 'Cambiado';
  assert.equal(JSON.stringify(d.leer()), inicio);
  d.aprobarPedido('FIC-PED-101'); d.avanzarDespacho('FIC-DES-42'); d.registrarPago('FIC-CLI-02');
  assert.notEqual(JSON.stringify(d.leer()), inicio);
  d.reiniciar();
  assert.equal(JSON.stringify(d.leer()), inicio);
});
