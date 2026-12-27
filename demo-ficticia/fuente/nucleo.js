// Núcleo de la demo ficticia. Sin red, sin almacenamiento y sin dependencias.
// Falla cerrado: si el modo, el entorno o los datos no son los previstos, no arranca.
(function (raiz) {
  'use strict';

  const SELLO = 'GESTO-DEMO-FICTICIA-V1';
  const MODO = 'ficticio';
  const ESTADOS = ['por revisar', 'aprobado'];
  const ETAPAS = ['Preparando', 'En ruta', 'Entregado'];

  class ErrorDemo extends Error {
    constructor(codigo, detalle) { super(codigo + ': ' + detalle); this.codigo = codigo; this.detalle = detalle; }
  }
  const fallar = (codigo, detalle) => { throw new ErrorDemo(codigo, detalle); };

  // Sin parámetro devuelve null (pantalla de entrada). Cualquier valor distinto de "ficticio" se rechaza.
  function resolverModo(busqueda) {
    const valores = new URLSearchParams(busqueda || '').getAll('modo');
    if (!valores.length) return null;
    if (valores.length > 1 || valores[0] !== MODO) fallar('MODO_NO_PERMITIDO', 'este archivo solo admite modo=' + MODO);
    return MODO;
  }

  // window.Gesto es el espacio de nombres de la demo actual: si existe, las dos se están mezclando.
  function verificarEntorno(ventana) {
    if ('Gesto' in ventana) fallar('MEZCLA_DE_DEMOS', 'la demo actual está cargada en la misma página');
  }

  // Contrato cerrado: un campo que no esté aquí (nit, teléfono, correo, logo, chat...) invalida todo el fixture.
  const CONTRATO = {
    marcas: { id: 'id:MAR', nombre: 'texto', categoria: 'texto' },
    productos: { id: 'id:PRO', marca: 'ref:marcas', nombre: 'texto', presentacion: 'texto', precio: 'precio', existencias: 'entero', ventaMes: 'positivo' },
    regiones: { id: 'id:REG', nombre: 'texto', participacion: 'positivo', meta: 'precio' },
    clientes: { id: 'id:CLI', nombre: 'texto', region: 'ref:regiones', cupo: 'precio', porVencer: 'dinero', vencido: 'dinero', vencidoMas60: 'dinero' },
    pedidos: { id: 'id:PED', cliente: 'ref:clientes', estado: 'estado', lineas: 'lineas' },
    despachos: { id: 'id:DES', pedido: 'ref:pedidos', vehiculo: 'texto', etapa: 'etapa' },
  };
  const CONTRATO_EMPRESA = { id: 'id:EMP', nombre: 'texto', actividad: 'texto' };
  const RAIZ = ['sello', 'empresa', 'historicoVentas', ...Object.keys(CONTRATO)];

  // Primero una lista cerrada de caracteres (deja fuera @, /, <, dígitos de otros alfabetos y espacios invisibles);
  // después, formas que solo tienen sentido en datos reales.
  const CARACTERES = /^[\p{Script=Latin}0-9 .,-]+$/u;
  const PROHIBIDO = [
    ['más de 4 dígitos: parece documento, teléfono o cuenta', /(?:\d\D*){5}/],
    ['documento tributario o de identidad', /\b(?:nit|rut|c[eé]dula|c\.\s?c)(?![\p{L}])/iu],
    ['razón social', /(?:^|\s)(?:s\.?\s?a\.?\s?s?\.?|ltda\.?|e\.?\s?s\.?\s?p\.?|inc\.?|corp\.?)(?=\s|$)/i],
    ['dirección web', /www\.|[\p{L}\d]\.\p{L}{2,}/iu],
    ['archivo incrustado', /base64/i],
    ['sistema o canal real', /\b(?:sap|sapb1|sap-?hana|hana|cen|edi|whatsapp|chats?)\b/i],
    ['placa de vehículo', /\b[A-Z]{3}[\s-]?\d{3}\b|\b[a-z]{3}-?\d{3}\b/],
  ];

  // Los montos son múltiplos de 100: un documento o teléfono guardado como número no suele serlo.
  const esDinero = (v) => Number.isSafeInteger(v) && v >= 0 && v % 100 === 0;
  const esObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

  function validarTexto(valor, ruta) {
    if (typeof valor !== 'string' || !valor.trim() || valor.length > 80) fallar('TEXTO_INVALIDO', ruta);
    if (!CARACTERES.test(valor)) fallar('PATRON_PROHIBIDO', ruta + ' (carácter no permitido)');
    for (const [motivo, patron] of PROHIBIDO) if (patron.test(valor)) fallar('PATRON_PROHIBIDO', ruta + ' (' + motivo + ')');
  }

  function validarRegistro(registro, contrato, ruta, ids) {
    if (!esObjeto(registro)) fallar('REGISTRO_INVALIDO', ruta);
    for (const campo of Object.keys(registro)) if (!Object.hasOwn(contrato, campo)) fallar('CAMPO_NO_PERMITIDO', ruta + '.' + campo);
    for (const [campo, tipo] of Object.entries(contrato)) {
      const valor = registro[campo], aqui = ruta + '.' + campo, [clase, extra] = tipo.split(':');
      if (clase === 'id') { if (typeof valor !== 'string' || !new RegExp('^FIC-' + extra + '-\\d{2,3}$').test(valor)) fallar('ID_NO_FICTICIO', aqui); }
      else if (clase === 'ref') { if (!ids[extra].has(valor)) fallar('REFERENCIA_ROTA', aqui); }
      else if (clase === 'texto') validarTexto(valor, aqui);
      else if (clase === 'entero') { if (!Number.isSafeInteger(valor) || valor < 0) fallar('NUMERO_INVALIDO', aqui); }
      else if (clase === 'positivo') { if (!Number.isSafeInteger(valor) || valor <= 0) fallar('NUMERO_INVALIDO', aqui); }
      else if (clase === 'dinero') { if (!esDinero(valor)) fallar('NUMERO_INVALIDO', aqui); }
      else if (clase === 'precio') { if (!esDinero(valor) || !valor) fallar('NUMERO_INVALIDO', aqui); }
      else if (clase === 'estado') { if (!ESTADOS.includes(valor)) fallar('ESTADO_INVALIDO', aqui); }
      else if (clase === 'etapa') { if (!ETAPAS.includes(valor)) fallar('ESTADO_INVALIDO', aqui); }
      else if (clase === 'lineas') {
        if (!Array.isArray(valor) || !valor.length) fallar('REGISTRO_INVALIDO', aqui);
        valor.forEach((l, i) => validarRegistro(l, { producto: 'ref:productos', cantidad: 'positivo' }, aqui + '[' + i + ']', ids));
      }
    }
  }

  function validarFixture(f) {
    if (!esObjeto(f) || f.sello !== SELLO) fallar('SELLO_FALTANTE', 'el conjunto de datos no lleva el sello ficticio');
    for (const campo of Object.keys(f)) if (!RAIZ.includes(campo)) fallar('CAMPO_NO_PERMITIDO', campo);
    validarRegistro(f.empresa, CONTRATO_EMPRESA, 'empresa', {});
    if (!Array.isArray(f.historicoVentas) || f.historicoVentas.length !== 11 || f.historicoVentas.some((v) => !esDinero(v) || !v)) fallar('NUMERO_INVALIDO', 'historicoVentas');
    const ids = {};
    for (const coleccion of Object.keys(CONTRATO)) {
      if (!Array.isArray(f[coleccion]) || !f[coleccion].length) fallar('COLECCION_VACIA', coleccion);
      ids[coleccion] = new Set();
      f[coleccion].forEach((r, i) => {
        validarRegistro(r, CONTRATO[coleccion], coleccion + '[' + i + ']', ids);
        if (ids[coleccion].has(r.id)) fallar('ID_REPETIDO', coleccion + '[' + i + ']');
        ids[coleccion].add(r.id);
      });
    }
    if (f.regiones.reduce((s, r) => s + r.participacion, 0) !== 100) fallar('NUMERO_INVALIDO', 'las participaciones por región no suman 100');
    return f;
  }

  const copia = (v) => JSON.parse(JSON.stringify(v));
  const suma = (lista, fn) => lista.reduce((s, x) => s + fn(x), 0);

  // Todo cambio vive en memoria: reiniciar o recargar devuelve la demo a su punto de partida.
  function crearDemo(fixture) {
    const origen = JSON.stringify(validarFixture(fixture));
    let e;
    const reiniciar = () => { e = JSON.parse(origen); e.aprobadosEnVivo = []; };
    reiniciar();

    const buscar = (coleccion, id) => e[coleccion].find((x) => x.id === id) || fallar('REFERENCIA_ROTA', coleccion + ' ' + id);
    const producto = (id) => buscar('productos', id), cliente = (id) => buscar('clientes', id), pedido = (id) => buscar('pedidos', id);
    const valorLinea = (l) => producto(l.producto).precio * l.cantidad;
    const totalPedido = (id) => suma(pedido(id).lineas, valorLinea);
    const saldo = (id) => { const c = cliente(id); return c.porVencer + c.vencido + c.vencidoMas60; };
    const cobertura = (id) => { const p = producto(id); return p.existencias / (p.ventaMes / 30); };
    const nivel = (id) => { const d = cobertura(id); return d < 7 ? 'critico' : d < 14 ? 'reponer' : 'bien'; };

    const ventaBase = () => suma(e.productos, (p) => p.precio * p.ventaMes);
    const enVivo = (filtro) => suma(e.aprobadosEnVivo.filter(filtro), (v) => v.valor);
    const ventasMes = () => ventaBase() + enVivo(() => true);
    const ventasMarca = (id) => suma(e.productos.filter((p) => p.marca === id), (p) => p.precio * p.ventaMes) + enVivo((v) => v.marca === id);
    const ventasRegion = (id) => ventaBase() * buscar('regiones', id).participacion / 100 + enVivo((v) => v.region === id);

    function revisarPedido(id) {
      const p = pedido(id), c = cliente(p.cliente), motivos = [];
      if (c.vencidoMas60 > 0) motivos.push({ tipo: 'cartera', id: c.id, valor: c.vencidoMas60 });
      const exceso = saldo(c.id) + totalPedido(id) - c.cupo;
      if (exceso > 0) motivos.push({ tipo: 'cupo', id: c.id, valor: exceso });
      for (const id of new Set(p.lineas.map((l) => l.producto))) { const falta = suma(p.lineas.filter((l) => l.producto === id), (l) => l.cantidad) - producto(id).existencias; if (falta > 0) motivos.push({ tipo: 'inventario', id, valor: falta }); }
      return { aprobable: p.estado === 'por revisar' && !motivos.length, motivos };
    }

    function aprobarPedido(id) {
      const p = pedido(id);
      if (!revisarPedido(id).aprobable) fallar('PEDIDO_NO_APROBABLE', id);
      const c = cliente(p.cliente);
      c.porVencer += totalPedido(id);
      for (const l of p.lineas) {
        const pr = producto(l.producto);
        pr.existencias -= l.cantidad;
        e.aprobadosEnVivo.push({ region: c.region, marca: pr.marca, valor: valorLinea(l) });
      }
      p.estado = 'aprobado';
      const n = Math.max(...e.despachos.map((d) => Number(d.id.slice(8)))) + 1;
      const despacho = { id: 'FIC-DES-' + n, pedido: id, vehiculo: 'Camión ' + 'ABCD'[e.despachos.length % 4], etapa: ETAPAS[0] };
      e.despachos.unshift(despacho);
      return despacho.id;
    }

    // El pago cubre primero lo vencido; si no hay nada vencido, cubre lo que está por vencer.
    function registrarPago(id) {
      const c = cliente(id), vencido = c.vencido + c.vencidoMas60, pagado = vencido || c.porVencer;
      if (vencido) { c.vencido = 0; c.vencidoMas60 = 0; } else c.porVencer = 0;
      return pagado;
    }
    const recibirReposicion = (id) => { const p = producto(id); p.existencias += p.ventaMes; return p.ventaMes; };
    function avanzarDespacho(id) {
      const d = buscar('despachos', id), i = ETAPAS.indexOf(d.etapa);
      if (i === ETAPAS.length - 1) fallar('DESPACHO_CERRADO', id);
      return (d.etapa = ETAPAS[i + 1]);
    }

    return {
      leer: () => copia(e), producto: (id) => copia(producto(id)), cliente: (id) => copia(cliente(id)), pedido: (id) => copia(pedido(id)),
      totalPedido, saldo, cobertura, nivel, ventasMes, ventasMarca, ventasRegion, revisarPedido,
      aprobarPedido, registrarPago, recibirReposicion, avanzarDespacho, reiniciar,
      metaMes: () => suma(e.regiones, (r) => r.meta),
      vencidoTotal: () => suma(e.clientes, (c) => c.vencido + c.vencidoMas60),
      saldoTotal: () => suma(e.clientes, (c) => saldo(c.id)),
    };
  }

  raiz.GestoFicticio = Object.freeze({ SELLO, MODO, ETAPAS, ErrorDemo, resolverModo, verificarEntorno, validarFixture, crearDemo });
})(globalThis);
