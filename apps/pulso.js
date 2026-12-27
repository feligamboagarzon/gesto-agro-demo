//# allFunctionsCalledOnLoad
// Pulso nacional (Dirección): la primera pantalla de la junta.
// Mapa real de Colombia (MapLibre, globo + positron + relieve) con los departamentos extruidos y coloreados según la
// métrica elegida (ventas, cumplimiento de la meta o crecimiento frente a 2025), para todo el portafolio o para una sola
// marca, en cualquiera de los últimos 12 meses. Arcos animados de despachos desde la bodega de Cota con los camiones en
// ruta encima (los mismos de Pedidos en ruta y los despachos que se crean durante la demo, G.despachos); tarjeta del
// distribuidor; panel lateral por región, comparación de dos regiones y un recorrido guiado de cámara.
// Si MapLibre no carga, queda un mapa SVG plano con la misma interacción.
//
// Cómo se usa en la presentación:
//   - Ventas / Cumplimiento / Crecimiento (tarjeta de arriba a la izquierda): los bloques cambian de altura y de color.
//   - "Todas las marcas": elige una marca y el mapa se repinta con sus ventas por región.
//   - Línea de tiempo (abajo): ▶ reproduce de nov 2025 a hoy; también se arrastra o se mueve con las flechas.
//   - Recorrido: vuelo automático región por región con el panel cambiando. Cualquier clic en el mapa lo detiene.
//   - Clic en una ciudad o en un arco: tarjeta del distribuidor con sus camiones; clic en un camión: el camioncito.
//   - En el panel de una región: "Comparar" y luego otra región (en el panel o en el mapa).
(() => {
  'use strict';
  const G = window.Gesto;
  const ID = 'pulso';
  const IMG = 'https://gestoagro.net/img/';

  // ---------------------------------------------------------------------------------------------------------------
  // Datos del módulo (inventados, coherentes con datos.js: la suma de las regiones es G.ventasMes).
  // ---------------------------------------------------------------------------------------------------------------
  // Peso de cada departamento dentro de las ventas de su región.
  const PESO = {
    'Bogotá, D.C.': 0.64, Cundinamarca: 0.26, Boyacá: 0.10,
    Atlántico: 0.34, Bolívar: 0.24, Magdalena: 0.12, Córdoba: 0.10, Cesar: 0.09, Sucre: 0.06, 'La Guajira': 0.05,
    Santander: 0.68, 'Norte de Santander': 0.32, Risaralda: 0.45, Caldas: 0.32, Quindío: 0.23, Huila: 0.55, Tolima: 0.45,
  };
  // Departamento donde está la ciudad de cada región (para que el arco llegue al techo de su bloque).
  const DEPTO_CIUDAD = { bogota: 'Bogotá, D.C.', antioquia: 'Antioquia', caribe: 'Atlántico', santanderes: 'Santander', eje: 'Risaralda', meta: 'Meta', huila: 'Huila', casanare: 'Casanare', caqueta: 'Caquetá' };
  const PEDIDOS = { bogota: 85, antioquia: 24, caribe: 20, santanderes: 15, eje: 13, meta: 9, huila: 8, casanare: 7, caqueta: 5 }; // 186 hoy
  const SERVICIO = { bogota: 96.4, antioquia: 95.1, caribe: 93.2, santanderes: 97.0, eje: 96.8, meta: 97.4, huila: 94.1, casanare: 96.9, caqueta: 92.5 }; // promedio ponderado 95,8 %
  const LOGO_EXTRA = { moustache: IMG + 'logo-moustache.webp', artu: IMG + 'logo-artu.webp' };
  const FOTO_EXTRA = { 'fofi-cat': IMG + 'arena-sanitaria-foficat-aroma-manzana-verde.webp' };

  const REG = G.regiones.map((r, i) => ({ ...r, i, cumpl: r.ventas / r.meta, tono: G.tono(r), pedidos: PEDIDOS[r.id] ?? 0, servicio: SERVICIO[r.id] ?? 95.8 }));
  const regPor = id => REG.find(r => r.id === id);

  // Ventas por marca y región: la matriz de Mercadeo (G.mercadeo.datos().v, marcas.js), la misma de "Marcas por región".
  // marcas.js se carga después de este archivo, por eso se lee al abrir el panel. Respaldo propio solo si no existe.
  let respaldo = null;
  const matriz = () => {
    try { const v = G.mercadeo?.datos?.().v; if (v) return v; } catch (e) { /* sin Mercadeo: respaldo */ }
    return (respaldo ??= (() => {
      let m = G.marcas.map(b => REG.map(r => b.ventas * r.ventas));
      for (let it = 0; it < 40; it++) {
        m = m.map((fila, bi) => { const s = fila.reduce((a, b) => a + b, 0); return fila.map(v => v * G.marcas[bi].ventas / s); });
        REG.forEach((r, ri) => { const s = m.reduce((a, f) => a + f[ri], 0); m.forEach(f => { f[ri] *= r.ventas / s; }); });
      }
      return m;
    })());
  };
  const marcasDe = r => { const v = matriz(); return G.marcas.map((b, bi) => ({ ...b, v: v[bi][r.i] })).sort((a, b) => b.v - a.v); };

  // Tendencia de 12 semanas (lunes de inicio: 10 ago a 26 oct). El promedio de las últimas 4 semanas x 30/7 = ventas del mes.
  const SEMANAS = Array.from({ length: 12 }, (_, k) => G.masDias(-7 * (12 - k)));
  REG.forEach(r => {
    const rnd = G.rng(101 + r.i * 13);
    const crece = 0.006 + (r.cumpl - 0.95) * 0.07;
    const crudo = SEMANAS.map((_, k) => (1 + crece * (k - 11)) * (1 + (rnd() - 0.5) * 0.09) * (k === 7 ? 0.95 : 1));
    const media4 = crudo.slice(8).reduce((a, b) => a + b, 0) / 4;
    const escala = (r.ventas * 7 / 30) / media4;
    r.semanas = crudo.map(v => v * escala);
    r.metaSemana = r.meta * 7 / 30;
  });
  const NAC_SEM = SEMANAS.map((_, k) => REG.reduce((s, r) => s + r.semanas[k], 0));
  const suma = (a, i, j) => a.slice(i, j).reduce((x, y) => x + y, 0);
  const CRECE_NAC = (suma(NAC_SEM, 8, 12) / suma(NAC_SEM, 4, 8) - 1) * 100;

  // Cartera vencida en la región (clientes de la ciudad de la región).
  const carteraReg = r => G.clientes.filter(c => r.id === 'bogota' ? /Bogotá/.test(c.ciudad) : c.ciudad === r.ciudad).reduce((s, c) => s + c.vencido, 0);

  // Series para los KPI (sparklines).
  const SPARK = {
    ventas: NAC_SEM,
    pedidos: [171, 178, 169, 182, 175, 188, 179, 173, 184, 190, 177, 181, 179, 186],
    servicio: [94.6, 95.1, 95.4, 94.9, 95.6, 96.1, 95.8, 96.3, 95.2, 95.5, 96.0, 95.8],
    cartera: [3410, 3460, 3390, 3520, 3580, 3550, 3640, 3610, 3700, 3740, 3790, G.carteraVencida],
  };
  // Pedidos del día: contador común (G.pedidosHoy, 186 al corte y uno más cada 45 s). Lo que entra después del corte
  // se suma a Bogotá y Sabana, donde está la bodega; los pendientes suben igual.
  const pedidosHoy = () => G.pedidosHoy ? G.pedidosHoy() : REG.reduce((s, r) => s + r.pedidos, 0);
  const extraHoy = () => pedidosHoy() - REG.reduce((s, r) => s + r.pedidos, 0);
  const pendientesHoy = () => 42 + extraHoy();
  const pedidosReg = r => r.pedidos + (r.id === 'bogota' ? extraHoy() : 0);
  const NACIONAL_VENCIDO = G.clientes.filter(c => c.ciudad === 'Nacional').reduce((s, c) => s + c.vencido, 0);
  const SERV_NAC = REG.reduce((s, r) => s + r.servicio * r.ventas, 0) / G.ventasMes;
  const COTA = G.ciudades.cota;
  const SC = G.sinCobertura;
  const K_ALTO = 120; // metros de altura por cada millón vendido en 30 días

  // Departamentos con propiedades para el mapa.
  const DEPTOS = (() => {
    const feats = Gesto.geo.colombia.features.map((f, id) => {
      const nombre = f.properties.nombre, r = G.regionDe(nombre);
      const ventas = r ? r.ventas * (PESO[nombre] ?? 1) : nombre === SC.region ? SC.ventasEnLinea : 0;
      const tipo = r ? 'red' : nombre === SC.region ? 'valle' : 'sin';
      return { type: 'Feature', id, geometry: f.geometry, properties: { nombre, region: r ? r.id : '', tipo, tono: r ? G.tono(r) : tipo, ventas, alto: tipo === 'red' ? ventas * K_ALTO : tipo === 'valle' ? SC.potencial * K_ALTO : 0, orden: 0 } };
    });
    // Orden de aparición: de la bodega hacia afuera.
    const centro = f => { const c = f.geometry.coordinates[0]; let x = 0, y = 0; c.forEach(p => { x += p[0]; y += p[1]; }); return [x / c.length, y / c.length]; };
    feats.forEach(f => { const [x, y] = centro(f); f.properties.orden = Math.hypot(x - COTA[0], y - COTA[1]); });
    return { type: 'FeatureCollection', features: feats };
  })();
  const cajaDe = nombres => {
    let a = [180, 90, -180, -90];
    DEPTOS.features.filter(f => nombres.includes(f.properties.nombre)).forEach(f => f.geometry.coordinates[0].forEach(([x, y]) => { a = [Math.min(a[0], x), Math.min(a[1], y), Math.max(a[2], x), Math.max(a[3], y)]; }));
    return [[a[0], a[1]], [a[2], a[3]]];
  };
  const CAJA_CO = [[-79.2, -4.3], [-66.8, 12.6]];
  const CAJA_VALLE = [[-77.4, 2.6], [-74.0, 5.1]]; // Valle con Cota a la vista, para que se lea la ruta posible

  // Colores de estado para el mapa (los tokens de base.css, un poco más suaves para las caras en 3D).
  const COL = { ok: '#3A9F64', alerta: '#D9A12B', mal: '#D2554A', sin: '#C3CDC6', valle: '#F3E3BC', apagado: '#E2E7E3' };
  const TONO_HEX = { '': '#1F6B43', ac: '#1F6B43', ok: '#2E9E5B', alerta: '#C98A0E', mal: '#D2463C' };
  const COMP_A = '#1F6B43', COMP_B = '#2F62B5'; // colores de las dos regiones al comparar

  // ---------------------------------------------------------------------------------------------------------------
  // Utilidades: números, colores
  // ---------------------------------------------------------------------------------------------------------------
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const signo = (v, d = 1) => { const r = Math.round(v * 10 ** d) / 10 ** d; return (r > 0 ? '+' : r < 0 ? '−' : '') + G.pct(Math.abs(r), d); };
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mezclaHex = (a, b, t) => { const A = hex(a), B = hex(b), k = clamp(t, 0, 1); return '#' + A.map((x, i) => Math.round(x + (B[i] - x) * k).toString(16).padStart(2, '0')).join(''); };
  const rampa = (st, x) => {
    if (x <= st[0][0]) return st[0][1];
    for (let i = 1; i < st.length; i++) if (x <= st[i][0]) return mezclaHex(st[i - 1][1], st[i][1], (x - st[i - 1][0]) / (st[i][0] - st[i - 1][0]));
    return st[st.length - 1][1];
  };
  const gradCss = st => `linear-gradient(90deg,${st.map(([x, c]) => `${c} ${Math.round((x - st[0][0]) / (st[st.length - 1][0] - st[0][0]) * 100)}%`).join(',')})`;
  const RAMPA_CUMPL = [[88, COL.mal], [95, COL.alerta], [100, '#7CB86E'], [108, '#1F7A48']];
  const RAMPA_CRECE = [[-8, COL.mal], [0, '#E6D3A0'], [8, '#8DC291'], [18, '#1F6B43']];
  const BASE_MARCA = '#E8ECE7';
  const hm = ms => { const d = new Date(ms); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const cuando = ms => { try { return G.comercial?.cuando ? G.comercial.cuando(ms) : hm(ms); } catch (e) { return hm(ms); } };

  // ---------------------------------------------------------------------------------------------------------------
  // Lo que muestra el mapa: métrica, marca y mes (se reinicia cada vez que se abre la vista).
  // ---------------------------------------------------------------------------------------------------------------
  const est = { metrica: 'ventas', marca: null, mes: 11 };
  const TITULO = { ventas: 'Ventas frente a la meta', cumpl: 'Cumplimiento de la meta', crece: 'Crecimiento frente a 2025' };
  const MESES_L = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const MESES12 = Array.from({ length: 12 }, (_, k) => new Date(2025, 10 + k, 1)); // nov 2025 … oct 2026; el último = últimos 30 días
  const mesCorto = k => k === 11 ? 'Hoy' : G.MESES[MESES12[k].getMonth()];
  const mesLargo = k => k === 11 ? 'Últimos 30 días' : `${MESES_L[MESES12[k].getMonth()].replace(/^./, c => c.toUpperCase())} de ${MESES12[k].getFullYear()}`;
  // Estacionalidad del negocio de mascotas: pico en diciembre, enero flojo.
  const ESTACION = [0.97, 1.13, 0.88, 0.92, 0.97, 0.96, 1.0, 0.97, 1.01, 1.02, 0.99, 1.0];

  // Serie mensual sintética por región, coherente con los totales: el último mes es exactamente ventas y meta de
  // datos.js, y el crecimiento del último mes es el de Mercadeo (G.mercadeo.datos().gReg).
  let MOD = null;
  const modelo = () => (MOD ??= (() => {
    let D = null;
    try { D = G.mercadeo?.datos?.() || null; } catch (e) { /* sin Mercadeo: respaldo */ }
    const v = D?.v || matriz();
    const gReg = D?.gReg || REG.map(r => Math.round((4 + (r.cumpl - 1) * 80) * 10) / 10);
    const gMar = D?.g || G.marcas.map(m => REG.map(() => m.crece));
    const reg = REG.map((r, j) => {
      const rnd = G.rng(733 + j * 31), g = gReg[j];
      const ruido = MESES12.map((_, k) => k === 11 ? 0 : rnd() - 0.5);
      return {
        ventas: MESES12.map((_, k) => r.ventas * ESTACION[k] / ESTACION[11] * Math.pow(1 + g / 100, (k - 11) / 12) * (1 + ruido[k] * 0.08)),
        meta: MESES12.map((_, k) => r.meta * ESTACION[k] / ESTACION[11] * Math.pow(1 + (g * 0.8 + 1.5) / 100, (k - 11) / 12)),
        crece: MESES12.map((_, k) => k === 11 ? g : g * (0.55 + 0.45 * k / 11) + ruido[k] * 4.5),
      };
    });
    return { v, gReg, gMar, reg, T: G.ventasMes };
  })());
  const iMarca = id => G.marcas.findIndex(m => m.id === id);
  // Ventas, meta y crecimiento de una región en el mes k, para todo el portafolio o una marca. La meta de una marca es
  // la meta de la región por el peso de la marca en el país.
  function datoReg(r, marca, k) {
    const M = modelo(), s = M.reg[r.i];
    if (!marca) return { ventas: s.ventas[k], meta: s.meta[k], crece: s.crece[k] };
    const bi = iMarca(marca), vb = M.v[bi][r.i], gb = M.gMar[bi][r.i], g = M.gReg[r.i];
    return {
      ventas: vb * s.ventas[k] / r.ventas * Math.pow((1 + gb / 100) / (1 + g / 100), (k - 11) / 12),
      meta: s.meta[k] * G.marcas[bi].ventas / M.T,
      crece: s.crece[k] + gb - g,
    };
  }
  const dato = (r, k = est.mes) => datoReg(r, est.marca, k);
  const valorMetrica = d => est.metrica === 'ventas' ? d.ventas : est.metrica === 'cumpl' ? d.ventas / d.meta * 100 : d.crece;
  const fmtMetrica = v => est.metrica === 'ventas' ? G.mill(v) : est.metrica === 'cumpl' ? G.pct(v, 0) : signo(v);
  function nacional(k = est.mes) {
    let v = 0, m = 0, ant = 0;
    REG.forEach(r => { const d = dato(r, k); v += d.ventas; m += d.meta; ant += d.ventas / (1 + d.crece / 100); });
    return { ventas: v, meta: m, crece: (v / ant - 1) * 100 };
  }
  // Peso de la marca en la región frente a su peso en el país (1 = igual que en el país).
  function indiceMarca(r, k = est.mes) {
    let sb = 0, sr = 0;
    REG.forEach(x => { sb += datoReg(x, est.marca, k).ventas; sr += datoReg(x, null, k).ventas; });
    return (datoReg(r, est.marca, k).ventas / datoReg(r, null, k).ventas) / (sb / sr);
  }
  const rango = r => [...REG].sort((a, b) => valorMetrica(dato(b)) - valorMetrica(dato(a))).indexOf(r) + 1;

  // Altura y color de cada departamento según lo elegido.
  const H_MAX = Math.max(...DEPTOS.features.map(f => f.properties.tipo === 'red' ? f.properties.alto : 0));
  const H_REL = H_MAX * 0.6;
  const escalas = {};
  const escalaMarca = id => (escalas[id] ??= Math.min(6, H_MAX / Math.max(...DEPTOS.features.filter(f => f.properties.tipo === 'red')
    .map(f => datoReg(regPor(f.properties.region), id, 11).ventas * (PESO[f.properties.nombre] ?? 1) * K_ALTO))));
  function alturaDe(f) {
    const p = f.properties;
    if (p.tipo === 'valle') return est.metrica === 'ventas' && !est.marca ? p.alto : 0;
    if (p.tipo !== 'red') return 0;
    const d = dato(regPor(p.region));
    if (est.metrica === 'cumpl') return clamp((d.ventas / d.meta - 0.84) / 0.26, 0.05, 1) * H_REL;
    if (est.metrica === 'crece') return clamp((d.crece + 10) / 32, 0.04, 1) * H_REL;
    return d.ventas * (PESO[p.nombre] ?? 1) * K_ALTO * (est.marca ? escalaMarca(est.marca) : 1);
  }
  function colorDe(f) {
    const p = f.properties;
    if (p.tipo !== 'red') return p.tipo === 'valle' ? COL.valle : COL.sin;
    const r = regPor(p.region), d = dato(r), c = d.ventas / d.meta;
    if (est.metrica === 'cumpl') return rampa(RAMPA_CUMPL, c * 100);
    if (est.metrica === 'crece') return rampa(RAMPA_CRECE, d.crece);
    if (est.marca) return mezclaHex(BASE_MARCA, G.marca(est.marca).color, clamp((indiceMarca(r) - 0.55) / 0.9, 0.12, 1));
    return c >= 1 ? COL.ok : c >= 0.95 ? COL.alerta : COL.mal;
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Camiones hacia cada región: los envíos de Pedidos en ruta (G.comercial.envios) y los despachos creados en la demo.
  // ---------------------------------------------------------------------------------------------------------------
  const CIUDAD_REG = { Bogotá: 'bogota', Funza: 'bogota', Medellín: 'antioquia', Barranquilla: 'caribe', Bucaramanga: 'santanderes', Pereira: 'eje', Villavicencio: 'meta', Neiva: 'huila', Yopal: 'casanare', Florencia: 'caqueta' };
  const DESTINO_REG = { cota: 'bogota', bogota: 'bogota', tunja: 'bogota', girardot: 'bogota', medellin: 'antioquia', barranquilla: 'caribe', cartagena: 'caribe', santaMarta: 'caribe', bucaramanga: 'santanderes', cucuta: 'santanderes', pereira: 'eje', manizales: 'eje', armenia: 'eje', villavicencio: 'meta', neiva: 'huila', ibague: 'huila', honda: 'huila', yopal: 'casanare', florencia: 'caqueta' };
  const NOMBRE_DESTINO = { santaMarta: 'Santa Marta', cucuta: 'Cúcuta', medellin: 'Medellín', bogota: 'Bogotá', ibague: 'Ibagué' };
  const nombreDestino = k => NOMBRE_DESTINO[k] || String(k).replace(/^./, c => c.toUpperCase());
  function calcularCamiones() {
    const t = G.reloj?.ahora ? G.reloj.ahora() : G.HOY.getTime(), out = [];
    (G.comercial?.envios || []).forEach(e => {
      const reg = CIUDAD_REG[e.ciudad] || REG.find(r => r.ciudad === e.ciudad)?.id;
      if (!reg || !e.km) return;
      let s, alerta = null;
      try { s = G.comercial.estadoEn(e, t); } catch (err) { return; }
      try { alerta = G.comercial.alertaDe?.(e, s, t) || null; } catch (err) { /* opcional */ }
      const sale = t < e.salida, entregado = s.k === 'entregado';
      out.push({ clave: 'e:' + e.id, reg, f: clamp(s.km / e.km, 0, 1), sale, entregado, enRuta: !sale && !entregado, placa: e.placa, cliente: e.cliente,
        ciudad: e.ciudad, tono: s.tono === 'ac' ? '' : s.tono || '', estado: s.txt, eta: cuando(e.llegada), alerta: alerta?.titulo || '', e });
    });
    (G.despachos?.lista || []).forEach(d => {
      const reg = DESTINO_REG[d.destino]; if (!reg || (d.envio && G.comercial?.envio?.(d.envio))) return; // ya va entre los envíos
      const f = G.despachos.avance(d), entregado = f >= 1;
      out.push({ clave: 'd:' + d.id, reg, f, sale: false, entregado, enRuta: !entregado, nuevo: true, placa: d.placa, cliente: d.cliente || 'Despacho ' + d.id,
        ciudad: nombreDestino(d.destino), tono: '', estado: entregado ? 'Entregado' : 'En ruta', eta: cuando(d.salida + d.horas * 36e5), alerta: '', d });
    });
    return out;
  }
  let camCache = null, camT = 0;
  const camiones = fresco => { const n = performance.now(); if (fresco || !camCache || n - camT > 1000) { camCache = calcularCamiones(); camT = n; } return camCache; };
  const camionesDe = id => camiones().filter(c => c.reg === id);
  function abrirCamion(c) {
    if (!G.camion?.mostrar) return;
    if (c.e) {
      const e = c.e;
      G.camion.mostrar({ placa: e.placa, titulo: e.cliente, sub: `Pedido ${e.pedido} · ${e.camion || 'Camión'} · ${G.n(e.km)} km${c.alerta ? ' · ' + c.alerta : ''}`,
        estado: c.sale ? `Sale a las ${hm(e.salida)}` : c.estado, tono: c.tono, avance: c.f, origen: 'Bodega Cota', destino: e.ciudad, eta: c.eta,
        conductor: e.conductor, carga: (e.prods || []).map(l => ({ nombre: `${l.p.nombre} ${l.p.pres}`, unidades: l.q })),
        acciones: [{ texto: 'Ver en Pedidos en ruta', fn: () => G.ir('comercial/flota'), principal: true }] });
    } else {
      const d = c.d;
      G.camion.mostrar({ placa: d.placa, titulo: c.cliente, sub: `${d.id} · salió de Cota a las ${hm(d.salida)} · ${G.n(d.km)} km`, estado: c.estado,
        avance: c.f, origen: 'Bodega Cota', destino: c.ciudad, eta: c.eta, conductor: d.conductor,
        carga: (d.carga || []).map(x => ({ nombre: x.nombre || x.sku, unidades: x.unidades })) });
    }
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Estilos
  // ---------------------------------------------------------------------------------------------------------------
  G.estilo(ID, `
    .pul{height:100%;display:grid;grid-template-rows:auto minmax(0,1fr);gap:14px;min-height:560px}
    .pul-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}
    .pul-kpi{position:relative;background:var(--panel);border:1px solid var(--linea);border-radius:var(--radio);padding:14px 18px 13px;display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:12px;align-items:end;overflow:hidden}
    .pul-kpi-l{grid-column:1/-1;font-size:12.5px;color:var(--tinta-2);display:flex;align-items:center;gap:7px}
    .pul-kpi-v{font-size:30px;font-weight:600;letter-spacing:-.025em;line-height:1.12;font-variant-numeric:tabular-nums;white-space:nowrap}
    .pul-kpi-n{grid-column:1/-1;font-size:12px;color:var(--tinta-3);margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .pul-kpi-n.ok{color:var(--ok-t)} .pul-kpi-n.alerta{color:var(--alerta-t)} .pul-kpi-n.mal{color:var(--mal-t)}
    .pul-kpi svg{width:96px;height:34px;overflow:visible;align-self:center}
    .pul-kpi svg path.l{fill:none;stroke:var(--c,var(--verde));stroke-width:1.6;stroke-linejoin:round;stroke-linecap:round}
    .pul-kpi svg path.a{fill:var(--c,var(--verde));opacity:.08}
    .pul-kpi svg circle{fill:var(--c,var(--verde));stroke:#fff;stroke-width:1.5}
    .pul-vivo{position:relative;width:6px;height:6px;border-radius:50%;background:var(--ok)}
    .pul-vivo::after{content:'';position:absolute;inset:0;border-radius:50%;background:rgba(46,158,91,.5);animation:pul-vivo 2s infinite}
    @keyframes pul-vivo{70%{transform:scale(3);opacity:0}100%{transform:none;opacity:0}}

    .pul-escena{position:relative;border:1px solid var(--linea);border-radius:14px;overflow:hidden;background:#EEF1EE;min-height:0;isolation:isolate}
    .pul-escena>.pul-mapa{position:absolute;inset:0}
    .pul-mapa:empty{pointer-events:none}
    .pul-mapa .maplibregl-canvas{outline:none}
    .pul-arcos{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:2}
    .pul-puntos{position:absolute;inset:0;pointer-events:none;z-index:3;overflow:hidden}
    .pul-escena .maplibregl-ctrl-bottom-right{z-index:4}
    .pul-escena .maplibregl-ctrl-attrib{font-size:10px;background:rgba(255,255,255,.7)!important}

    .pul-pt{position:absolute;left:0;top:0;pointer-events:auto;display:flex!important;align-items:center;gap:6px;transform:translate3d(-100px,-100px,0);will-change:transform;white-space:nowrap;opacity:0;transition:opacity .5s}
    .pul-pt.on{opacity:1}
    .pul-pt i{position:relative;width:10px;height:10px;margin:-5px 0 0 -5px;border-radius:50%;background:var(--verde);border:2px solid #fff;box-shadow:0 1px 3px rgba(24,33,28,.35);flex:none}
    .pul-pt i::after{content:'';position:absolute;inset:-2px;border-radius:50%;border:2px solid var(--verde);animation:pul-onda 2.6s cubic-bezier(.2,.6,.3,1) infinite;animation-delay:var(--d,0s);opacity:0}
    @keyframes pul-onda{0%{transform:scale(1);opacity:.7}100%{transform:scale(3.6);opacity:0}}
    .pul-pt span{font-size:12px;font-weight:600;color:var(--tinta);background:rgba(255,255,255,.88);padding:1px 7px 1px 6px;border-radius:6px;box-shadow:0 1px 2px rgba(24,33,28,.12);margin-top:-5px}
    .pul-pt span small{font-weight:500;color:var(--tinta-2);margin-left:5px;font-size:11.5px;font-variant-numeric:tabular-nums}
    .pul-pt.izq{flex-direction:row-reverse}
    .pul-pt.izq i{margin:-5px -5px 0 0}
    .pul-pt.izq{translate:-100% 0}
    .pul-pt.arriba{flex-direction:column-reverse;gap:4px;translate:-50% calc(-100% + 7px)}
    .pul-pt.arriba i{margin:0}
    .pul-pt.arriba span{margin-top:0}
    .pul-pt:hover span,.pul-pt.sel span{background:var(--tinta);color:#fff}
    .pul-pt:hover span small,.pul-pt.sel span small{color:rgba(255,255,255,.75)}
    .pul-pt.apagado{opacity:.35}
    .pul-pt span{transition:opacity .25s,background .15s}
    .pul-pt.tapado span{opacity:0}
    .pul-pt.bodega i{width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:4px;background:var(--tinta);border-color:#fff}
    .pul-pt.bodega i::after{border-color:var(--tinta);border-radius:6px}
    .pul-pt.cali i{background:#fff;border:2px dashed var(--alerta);box-shadow:none}
    .pul-pt.cali i::after{border-color:var(--alerta)}
    .pul-pt.cali span{background:#FFF7E6;color:#8A5E06}
    .pul-pt.cali span small{color:#9A6A08}
    .pul-pt.cali.sel span,.pul-pt.cali:hover span{background:#9A6A08;color:#fff}
    .pul-pt.cali.sel span small,.pul-pt.cali:hover span small{color:rgba(255,255,255,.8)}
    .pul-pt.pot{pointer-events:none}
    .pul-pt.pot i{display:none}
    .pul-pt.pot span{background:#fff;color:#8A5E06;border:1px dashed var(--alerta);box-shadow:var(--sombra);translate:-50% -100%;margin:0}
    .pul-pt.pot:not(.ver){opacity:0}
    .pul-pt.cmp-a span{box-shadow:inset 3px 0 0 ${COMP_A},0 1px 2px rgba(24,33,28,.12)}
    .pul-pt.cmp-b span{box-shadow:inset 3px 0 0 ${COMP_B},0 1px 2px rgba(24,33,28,.12)}
    .pul-pt.cmp-b.sel span{background:${COMP_B}}

    .pul-flot{position:absolute;z-index:5;background:rgba(255,255,255,.94);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);border:1px solid var(--linea);border-radius:12px;box-shadow:var(--sombra)}
    .pul-cab{left:14px;top:14px;padding:11px 14px 12px;display:grid;gap:7px;width:min(372px,calc(100% - 28px))}
    .pul-cab.abierta{z-index:8}
    .pul-cab-fila{display:flex;align-items:center;gap:12px;justify-content:space-between}
    .pul-cab h2{font-size:16.5px}
    .pul-cab p{font-size:12.5px;color:var(--tinta-2)}
    .pul-ley{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:11.5px;color:var(--tinta-2)}
    .pul-ley span{display:inline-flex;align-items:center;gap:5px}
    .pul-ley-alto{color:var(--tinta)}
    .pul-ley i{width:10px;height:10px;border-radius:3px;background:var(--c)}
    .pul-ley i.raya{background:#fff;border:1.5px dashed var(--alerta)}
    .pul-ley i.arco{width:16px;height:3px;border-radius:2px;background:var(--verde)}
    .pul-ley i.cam{width:9px;height:9px;border-radius:50%;background:var(--tinta);box-shadow:0 0 0 2px #fff,0 0 0 3px rgba(24,33,28,.2)}
    .pul-ley i.grad{width:64px;height:9px;border-radius:5px;background:var(--g)}
    .pul-ley .pul-esc em{font-style:normal;font-variant-numeric:tabular-nums}
    .pul-segm{flex:none}
    .pul-segm button{min-width:42px}
    .pul-metricas{display:flex;width:100%}
    .pul-metricas button{flex:1;text-align:center!important;white-space:nowrap;padding:6px 6px!important;transition:background .2s,box-shadow .2s}
    .pul-cab-f2{display:flex;gap:8px;align-items:stretch}
    .pul-mbtn{flex:1;min-width:0;display:flex!important;align-items:center;gap:8px;border:1px solid var(--linea-2)!important;border-radius:10px;padding:3px 10px 3px 4px!important;background:#fff!important;font-size:13px;font-weight:600;transition:border-color .15s,background .15s}
    .pul-mbtn:hover,.pul-mbtn[aria-expanded="true"]{background:var(--verde-suave)!important;border-color:color-mix(in srgb,var(--verde) 40%,var(--linea-2))!important}
    .pul-mbtn .pul-logo{width:46px;height:28px;border-radius:7px;flex:none}
    .pul-mbtn .pul-logo img{max-width:42px;max-height:24px}
    .pul-mbtn-t{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:left}
    .pul-mbtn>svg{flex:none;color:var(--tinta-3);transition:transform .2s}
    .pul-mbtn[aria-expanded="true"]>svg{transform:rotate(180deg)}
    .pul-logo.todas{background:var(--verde-claro);border-color:transparent;color:var(--verde)}
    .pul-pop{position:absolute;left:0;right:0;top:calc(100% + 8px);padding:11px;background:#fff;border:1px solid var(--linea);border-radius:12px;box-shadow:var(--sombra-alta);animation:pul-pop .22s cubic-bezier(.2,.8,.3,1)}
    .pul-pop[hidden]{display:none}
    .pul-pop-t{font-size:12px;color:var(--tinta-2);margin:0 2px 8px}
    .pul-pop-g{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
    .pul-chipm{display:grid!important;justify-items:center;align-content:start;gap:4px;padding:6px 4px 5px!important;border:1px solid var(--linea)!important;border-radius:10px;background:#fff!important;font-size:11.5px;line-height:1.2;color:var(--tinta-2)!important;transition:border-color .15s,box-shadow .15s,transform .15s;min-width:0}
    .pul-chipm:hover{border-color:var(--c)!important;transform:translateY(-1px)}
    .pul-chipm.on{border-color:var(--c)!important;box-shadow:inset 0 0 0 1.5px var(--c);color:var(--tinta)!important;font-weight:600}
    .pul-chipm .pul-logo{width:100%;height:30px;border:0}
    .pul-chipm .pul-logo img{max-width:86%;max-height:28px}
    .pul-chipm>span:last-child{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    @keyframes pul-pop{from{opacity:0;transform:translateY(-6px) scale(.98)}}

    .pul-lado{right:14px;top:14px;max-height:calc(100% - 50px);width:clamp(300px,27cqi,372px);display:flex;flex-direction:column;overflow:hidden}
    .pul-vista{position:relative;flex:0 1 auto;min-height:0;display:flex;flex-direction:column;transition:transform .45s cubic-bezier(.2,.7,.2,1),opacity .3s}
    .pul-vista.sale{position:absolute;inset:0}
    .pul-vista.fuera-izq{transform:translateX(-24px);opacity:0;pointer-events:none}
    .pul-vista.fuera-der{transform:translateX(24px);opacity:0;pointer-events:none}
    .pul-vista-cab{padding:14px 16px 10px;border-bottom:1px solid var(--linea);flex:none}
    .pul-vista-cuerpo{flex:1 1 auto;overflow:auto;padding:4px 16px 14px;min-height:0}
    .pul-lista{list-style:none;margin:0;padding:0}
    .pul-lista li{position:relative;background:transparent}
    .pul-reg{display:grid!important;grid-template-columns:minmax(0,1fr) minmax(26px,.6fr) 62px 44px;gap:8px;width:100%;padding:8px 6px!important;border-bottom:1px solid var(--linea)!important;border-radius:0;align-items:center}
    .pul-reg:hover{background:var(--verde-suave)!important}
    .pul-reg-n{font-weight:600;font-size:13.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .pul-reg-n small{display:block;font-weight:400;color:var(--tinta-3);font-size:11.5px;line-height:1.25}
    .pul-reg-v{font-size:13px;font-variant-numeric:tabular-nums;text-align:right}
    .pul-reg-b{position:relative;height:5px;border-radius:3px;background:var(--panel-2)}
    .pul-reg-b i{position:absolute;left:0;top:0;bottom:0;border-radius:3px;background:var(--c);transition:width .6s cubic-bezier(.2,.7,.2,1),background .4s}
    .pul-reg-b b{position:absolute;top:-3px;bottom:-3px;width:2px;background:var(--tinta);opacity:.55;border-radius:1px;transition:left .4s}
    .pul-reg-p{font-size:12px;font-weight:600;text-align:right;font-variant-numeric:tabular-nums;color:var(--ct,var(--tinta));white-space:nowrap}
    .pul-reg.valle{background:#FFFBF2!important;border:1px dashed rgba(201,138,14,.55)!important;border-radius:9px;margin-top:8px}
    .pul-reg.valle:hover{background:#FFF5E0!important}
    .pul-reg.valle .pul-reg-p{color:var(--alerta-t);font-weight:500;font-size:11px;white-space:nowrap}

    .pul-volver{font-size:12.5px;color:var(--tinta-2);display:inline-flex!important;align-items:center;gap:6px;margin-bottom:8px}
    .pul-volver:hover{color:var(--tinta)}
    .pul-det-t{display:flex;align-items:flex-start;justify-content:space-between;gap:10px}
    .pul-det-t h3{font-size:21px;letter-spacing:-.02em;line-height:1.15}
    .pul [data-titulo]:focus{outline:none}
    .pul-det-t p,.pul-lista-sub{font-size:12.5px;color:var(--tinta-2);margin-top:2px}
    .pul-acc{display:flex;gap:6px;margin-top:10px}
    .pul-acc-b{flex:1;min-width:0;display:inline-flex!important;align-items:center;justify-content:center;gap:6px;padding:6px 8px!important;border:1px solid var(--linea-2)!important;border-radius:9px;font-size:12.5px;font-weight:600;background:#fff!important;white-space:nowrap;transition:background .15s,border-color .15s}
    .pul-acc-b span{overflow:hidden;text-overflow:ellipsis}
    .pul-acc-b+.pul-acc-b{flex:none;padding:6px 12px!important}
    .pul-acc-b:hover{background:var(--verde-suave)!important}
    .pul-acc-b svg{color:var(--verde);flex:none}
    .pul-acc-b[aria-pressed="true"]{background:var(--verde-claro)!important;border-color:var(--verde)!important}
    .pul-elegir{display:flex;flex-wrap:wrap;gap:5px;margin-top:9px;padding:9px 10px 10px;border-radius:10px;background:var(--verde-suave);font-size:12px;color:var(--tinta-2);animation:pul-pop .2s}
    .pul-elegir[hidden]{display:none}
    .pul-elegir>span{width:100%;margin-bottom:1px}
    .pul-elegir .chip{cursor:pointer;background:#fff;border:1px solid var(--linea-2);color:var(--tinta);padding:3px 10px}
    .pul-elegir .chip:hover{border-color:var(--verde);color:var(--verde)}
    .pul-sec{padding:12px 0;border-bottom:1px solid var(--linea)}
    .pul-sec:last-child{border-bottom:0}
    .pul-sec h4{font-size:12.5px;font-weight:600;color:var(--tinta-2);margin-bottom:7px;display:flex;justify-content:space-between;gap:8px}
    .pul-sec h4 small{font-weight:400;color:var(--tinta-3);text-align:right}
    .pul-grande{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}
    .pul-grande b{font-size:28px;font-weight:600;letter-spacing:-.025em;font-variant-numeric:tabular-nums}
    .pul-grande span{color:var(--tinta-2);font-size:13px}
    .pul-meta{position:relative;height:10px;border-radius:5px;background:var(--panel-2);margin:10px 0 6px}
    .pul-meta i{position:absolute;left:0;top:0;bottom:0;border-radius:5px;background:var(--c);transform-origin:left;animation:pul-crece .9s cubic-bezier(.2,.7,.2,1) both}
    .pul-meta b{position:absolute;top:-4px;bottom:-4px;width:2px;background:var(--tinta);border-radius:1px}
    .pul-meta em{position:absolute;top:-19px;transform:translateX(-50%);font-size:10.5px;font-style:normal;color:var(--tinta-2);white-space:nowrap}
    @keyframes pul-crece{from{transform:scaleX(0)}}
    @keyframes pul-traza{to{stroke-dashoffset:0}}
    .pul-mini{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:10px}
    .pul-mini div{background:var(--hundido);border-radius:9px;padding:8px 10px;display:grid;gap:1px}
    .pul-mini span{font-size:11px;color:var(--tinta-2);line-height:1.25}
    .pul-mini b{font-size:15px;font-weight:600;font-variant-numeric:tabular-nums}
    .pul-tend svg,.pul-meses svg,.pul-cmp-g svg{width:100%;height:auto;display:block;overflow:visible}
    .pul-tend .eje,.pul-meses .eje,.pul-cmp-g .eje{font-size:10px;fill:var(--tinta-3)}
    .pul-tend .meta-l{stroke:var(--tinta);stroke-width:1;stroke-dasharray:3 3;opacity:.5}
    .pul-tend .linea{fill:none;stroke:var(--verde);stroke-width:2;stroke-linejoin:round;stroke-linecap:round}
    .pul-tend .area{fill:var(--verde);opacity:.09}
    .pul-tend .pt{fill:var(--verde);stroke:#fff;stroke-width:2}
    .pul-tend .val{font-size:11px;font-weight:600;fill:var(--tinta)}
    .pul-meses .hit{fill:transparent;cursor:pointer}
    .pul-meses .b{transition:opacity .25s}
    .pul-mes:hover .b{opacity:.75}
    .pul-meses .m{stroke:var(--tinta);stroke-width:1.5;opacity:.5}
    .pul-mes.on .eje{fill:var(--tinta);font-weight:600}
    .pul-mes.on .b{stroke:var(--tinta);stroke-width:1}
    .pul-marcas{display:grid;gap:6px}
    .pul-marca{display:grid;grid-template-columns:64px minmax(0,1fr) auto;gap:10px;align-items:center;border-radius:9px}
    .pul-marca.on{background:var(--verde-suave);box-shadow:0 0 0 4px var(--verde-suave)}
    .pul-logo{width:64px;height:38px;border-radius:7px;background:#fff;border:1px solid var(--linea);display:grid;place-items:center;overflow:hidden}
    .pul-logo img{max-width:60px;max-height:34px;object-fit:contain;display:block}
    .pul-logo.mono{background:var(--c);border-color:transparent;color:#fff;font-weight:700;font-size:12px;letter-spacing:.02em}
    .pul-marca-n{font-size:13px;font-weight:500;display:grid;gap:4px;min-width:0}
    .pul-marca-n span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .pul-marca-n i{display:block;height:4px;border-radius:2px;background:var(--verde);opacity:.75;transform-origin:left;animation:pul-crece .8s cubic-bezier(.2,.7,.2,1) both}
    .pul-marca-v{font-size:12.5px;text-align:right;font-variant-numeric:tabular-nums;line-height:1.25}
    .pul-marca-v small{display:block;color:var(--tinta-3);font-size:11px}
    .pul-fuente{font-size:11.5px;color:var(--tinta-3);padding-top:10px}
    .pul-fuente code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;background:var(--panel-2);padding:1px 5px;border-radius:4px;color:var(--tinta-2)}
    .pul-comp{display:grid;gap:7px}
    .pul-comp div{display:grid;grid-template-columns:118px minmax(0,1fr) 64px;gap:8px;align-items:center;font-size:12.5px}
    .pul-comp i{display:block;height:8px;border-radius:4px;background:var(--c);transform-origin:left;animation:pul-crece .9s cubic-bezier(.2,.7,.2,1) both}
    .pul-comp i.raya{background:repeating-linear-gradient(90deg,var(--alerta) 0 6px,transparent 6px 9px);opacity:.9}
    .pul-comp b{font-weight:600;text-align:right;font-variant-numeric:tabular-nums}
    .pul-paso{background:var(--verde-suave);border-radius:10px;padding:11px 12px;font-size:12.8px;color:var(--tinta)}
    .pul-paso b{display:block;margin-bottom:2px}
    .pul-quieto *{animation:none!important}

    /* comparación de dos regiones */
    .pul-cmp-t{display:flex;align-items:center;gap:8px;margin-top:2px}
    .pul-cmp-t h3{flex:1;min-width:0;font-size:17px!important;line-height:1.2;padding-left:9px;border-left:3px solid ${COMP_A}}
    .pul-cmp-t h3+button+span{flex:1;min-width:0;font-size:17px;font-weight:600;letter-spacing:-.02em;line-height:1.2;text-align:right;padding-right:9px;border-right:3px solid ${COMP_B}}
    .pul-cmp-t button{flex:none;width:30px;height:30px;border-radius:50%;display:grid!important;place-items:center;border:1px solid var(--linea-2)!important;background:#fff!important;color:var(--tinta-2)}
    .pul-cmp-t button:hover{color:var(--verde);border-color:var(--verde)!important}
    .pul-cmp-f{padding:6px 0 7px;border-bottom:1px solid var(--linea)}
    .pul-cmp-l{display:block;text-align:center;font-size:11.5px;color:var(--tinta-2);margin-bottom:3px}
    .pul-cmp-r{display:grid;grid-template-columns:70px minmax(0,1fr) minmax(0,1fr) 70px;gap:6px;align-items:center;font-size:13px;font-variant-numeric:tabular-nums}
    .pul-cmp-r b{font-weight:500;white-space:nowrap}
    .pul-cmp-r b:last-child{text-align:right}
    .pul-cmp-r b.gana{font-weight:700}
    .pul-cmp-r b.gana::after{content:' ●';font-size:8px;vertical-align:2px;color:var(--ok)}
    .pul-cmp-r b:first-child.gana::after{content:''}
    .pul-cmp-r b:first-child.gana::before{content:'● ';font-size:8px;vertical-align:2px;color:var(--ok)}
    .pul-cmp-r .ba,.pul-cmp-r .bb{height:8px;border-radius:4px;background:var(--panel-2);position:relative;overflow:hidden}
    .pul-cmp-r .ba i,.pul-cmp-r .bb i{position:absolute;top:0;bottom:0;border-radius:4px;animation:pul-crece .8s cubic-bezier(.2,.7,.2,1) both}
    .pul-cmp-r .ba i{right:0;background:${COMP_A};transform-origin:right}
    .pul-cmp-r .bb i{left:0;background:${COMP_B};transform-origin:left}
    .pul-cmp-r i.neg{opacity:.45}
    .pul-cmp-g .la{fill:none;stroke:${COMP_A};stroke-width:2;stroke-linejoin:round}
    .pul-cmp-g .lb{fill:none;stroke:${COMP_B};stroke-width:2;stroke-linejoin:round}
    .pul-cmp-g .sel{stroke:var(--tinta);stroke-width:1;stroke-dasharray:2 3;opacity:.45}
    .pul-cmp-m{display:grid;grid-template-columns:1fr 1fr;gap:10px}
    .pul-cmp-m>div{display:grid;gap:6px;align-content:start}
    .pul-cmp-m .pul-marca{grid-template-columns:42px minmax(0,1fr);gap:7px}
    .pul-cmp-m .pul-logo{width:42px;height:28px}
    .pul-cmp-m .pul-logo img{max-width:38px;max-height:24px}
    .pul-cmp-m .pul-marca-n{font-size:12px}
    .pul-cmp-m .pul-marca-n small{color:var(--tinta-3);font-size:11px;font-variant-numeric:tabular-nums}

    .pul-oport{left:14px;bottom:14px;width:min(380px,calc(100% - 28px));padding:13px 15px;display:grid;grid-template-columns:auto minmax(0,1fr);gap:4px 12px;align-items:start;cursor:pointer;text-align:left;transition:box-shadow .2s,border-color .2s,transform .35s,opacity .35s}
    .pul-oport.oculta{opacity:0;transform:translateY(10px);pointer-events:none}
    .pul-oport:hover{border-color:rgba(201,138,14,.6);box-shadow:var(--sombra-alta)}
    .pul-oport-i{grid-row:span 3;width:34px;height:34px;border-radius:10px;border:1.5px dashed var(--alerta);display:grid;place-items:center;color:var(--alerta);background:#FFF9EC}
    .pul-oport-t{font-weight:600;font-size:13.5px;line-height:1.3}
    .pul-oport-d{font-size:12.5px;color:var(--tinta-2);line-height:1.4}
    .pul-oport-d b{color:var(--tinta);font-weight:600}
    .pul-oport-a{font-size:12.5px;font-weight:600;color:var(--verde);margin-top:3px}

    /* línea de tiempo y recorrido */
    .pul-tiempo{bottom:14px;left:406px;right:calc(clamp(300px,27cqi,372px) + 28px);max-width:600px;margin-inline:auto;padding:9px 14px 4px;display:grid;gap:3px}
    .pul-t-f{display:flex;align-items:center;gap:10px}
    .pul-play{width:34px;height:34px;border-radius:50%;display:grid!important;place-items:center;background:var(--verde)!important;color:#fff!important;flex:none;box-shadow:0 2px 8px rgba(31,107,67,.28);transition:transform .15s,filter .15s}
    .pul-play:hover{transform:scale(1.06);filter:brightness(1.08)}
    .pul-play.on{background:var(--tinta)!important;box-shadow:0 2px 8px rgba(24,33,28,.28)}
    .pul-t-info{flex:1;min-width:0;display:grid;line-height:1.25}
    .pul-t-info>b{font-size:14px;font-weight:600}
    .pul-t-info>span{font-size:12px;color:var(--tinta-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}
    .pul-t-info>span b{color:var(--tinta);font-weight:600}
    .pul-tour{display:inline-flex!important;align-items:center;gap:7px;padding:7px 13px 7px 11px!important;border-radius:999px;border:1px solid var(--linea-2)!important;background:#fff!important;font-size:12.5px;font-weight:600;white-space:nowrap;flex:none;transition:background .15s,border-color .15s}
    .pul-tour svg{color:var(--verde)}
    .pul-tour:hover{background:var(--verde-suave)!important;border-color:color-mix(in srgb,var(--verde) 40%,var(--linea-2))!important}
    .pul-tour.on{background:var(--tinta)!important;color:#fff!important;border-color:var(--tinta)!important}
    .pul-tour.on svg{color:#fff}
    .pul-pista{position:relative;height:34px;cursor:pointer;touch-action:none;user-select:none;-webkit-user-select:none;border-radius:8px}
    .pul-pista:focus-visible{outline:2px solid var(--verde);outline-offset:1px}
    .pul-pista-l{position:absolute;left:14px;right:14px;top:9px;height:4px;border-radius:2px;background:var(--linea)}
    .pul-pista-l i{position:absolute;left:0;top:0;bottom:0;width:var(--p,100%);border-radius:2px;background:var(--verde);transition:width .45s cubic-bezier(.2,.7,.2,1)}
    .pul-pista-m{position:absolute;left:14px;right:14px;top:0;bottom:0;display:flex;justify-content:space-between;pointer-events:none}
    .pul-pista-m span{position:relative;width:0;display:flex;flex-direction:column;align-items:center}
    .pul-pista-m span::before{content:'';flex:none;width:8px;height:8px;margin-top:7px;border-radius:50%;background:#fff;border:1.5px solid var(--linea-2);transition:all .25s}
    .pul-pista-m span.pas::before{border-color:var(--verde);background:var(--verde-claro)}
    .pul-pista-m span.on::before{width:15px;height:15px;margin-top:3px;background:var(--verde);border:3px solid #fff;box-shadow:0 1px 5px rgba(24,33,28,.4)}
    .pul-pista-m em{font-style:normal;font-size:10.5px;color:var(--tinta-3);margin-top:3px;white-space:nowrap}
    .pul-pista-m span.on em{color:var(--tinta);font-weight:600;margin-top:0}
    .pul-pista:hover .pul-pista-m em{color:var(--tinta-2)}
    .pul-cap{top:14px;left:406px;right:calc(clamp(300px,27cqi,372px) + 28px);max-width:470px;margin-inline:auto;padding:10px 15px 11px;display:grid;gap:2px;animation:pul-baja .45s cubic-bezier(.2,.8,.3,1);box-shadow:var(--sombra-alta)}
    .pul-cap small{font-size:11.5px;color:var(--tinta-2);display:flex;justify-content:space-between;gap:10px}
    .pul-cap>b{font-size:16px;letter-spacing:-.015em}
    .pul-cap p{font-size:12.8px;color:var(--tinta-2);line-height:1.4}
    .pul-cap .prog{margin-top:6px;height:3px}
    .pul-cap .prog i{width:100%;transform-origin:left;animation:pul-crece var(--dur,6s) linear both}
    @keyframes pul-baja{from{opacity:0;transform:translateY(-10px)}}

    /* tarjeta del distribuidor (sigue a su ciudad en el mapa) */
    .pul-dist{position:absolute;left:0;top:0;z-index:6;width:292px;padding:12px 14px 10px;background:rgba(255,255,255,.97);border:1px solid var(--linea);border-radius:14px;box-shadow:var(--sombra-alta);opacity:0;pointer-events:none;transition:opacity .25s;will-change:transform}
    .pul-dist.on{opacity:1;pointer-events:auto}
    .pul-dist-x{position:absolute;right:8px;top:7px;width:26px;height:26px;border-radius:50%;display:grid!important;place-items:center;font-size:18px;line-height:1;color:var(--tinta-2)!important}
    .pul-dist-x:hover{background:var(--panel-2)!important}
    .pul-dist-k{font-size:11.5px;color:var(--tinta-3)}
    .pul-dist h4{font-size:16px;margin:1px 26px 0 0;letter-spacing:-.015em}
    .pul-dist .pul-mini{margin-top:8px;gap:6px}
    .pul-dist .pul-mini div{padding:6px 8px}
    .pul-dist-l{font-size:12px;font-weight:600;color:var(--tinta-2);margin:10px 0 3px}
    .pul-cams{list-style:none;margin:0;padding:0;display:grid;gap:1px}
    .pul-cam{display:grid!important;grid-template-columns:auto minmax(0,1fr);gap:9px;align-items:center;width:100%;padding:6px!important;border-radius:9px}
    .pul-cam:hover{background:var(--verde-suave)!important}
    .pul-cam .cm-placa{font-size:10.5px;padding:3px 5px}
    .pul-cam-t{display:grid;gap:2px;min-width:0}
    .pul-cam-t b{font-size:12.8px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .pul-cam-t b em{font-style:normal;font-size:10.5px;font-weight:600;color:#fff;background:var(--verde);border-radius:4px;padding:0 5px;margin-left:4px;vertical-align:1px}
    .pul-cam-t small{font-size:11.5px;line-height:1.3;color:var(--tinta-2);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
    .pul-cam-b{display:block;height:4px;border-radius:2px;background:var(--panel-2);overflow:hidden}
    .pul-cam-b i{display:block;height:100%;border-radius:2px;background:var(--c);transition:width .6s}
    .pul-dist-v{font-size:12.5px;color:var(--tinta-2)}
    .pul-dist .pul-fuente{padding-top:6px}

    /* globo de ayuda del mapa */
    .pul-escena .tip{max-width:300px}
    .tip .pul-tt-s{display:block;color:rgba(255,255,255,.72);font-size:11.5px;margin-top:1px}
    .tip .pul-tt-g{display:block;font-size:19px;font-weight:600;letter-spacing:-.02em;margin:6px 0 3px;font-variant-numeric:tabular-nums}
    .tip .pul-tt-g em{font-style:normal;font-size:11px;font-weight:600;background:rgba(255,255,255,.16);padding:1px 6px;border-radius:5px;vertical-align:3px;margin-right:4px}
    .tip .pul-tt-f{display:flex;align-items:center;gap:10px;font-size:11px;color:rgba(255,255,255,.72);line-height:1.35}
    .tip .pul-tt-sp{flex:none;overflow:visible}
    .tip .pul-tt-sp path{fill:none;stroke:#8FD3A8;stroke-width:1.6;stroke-linejoin:round;stroke-linecap:round}
    .tip .pul-tt-sp circle{fill:#fff;stroke:#8FD3A8;stroke-width:1.5}
    .tip .pul-tt-r{display:flex;gap:10px;margin-top:7px;padding-top:6px;border-top:1px solid rgba(255,255,255,.14);font-size:11.5px;color:rgba(255,255,255,.72);white-space:nowrap}
    .tip .pul-tt-r strong{color:#fff;font-weight:600}
    .tip .pul-tt-p{display:block;margin-top:6px;font-size:11px;color:rgba(255,255,255,.55)}

    .pul-aviso{left:50%;top:14px;transform:translateX(-50%);padding:9px 14px;font-size:12.5px;color:#7A5306;background:#FFF7E6!important;border-color:rgba(201,138,14,.35)!important}
    .pul-svg{position:absolute;inset:0;display:grid;place-items:center;padding:20px 400px 110px 20px}
    .pul-svg svg{width:100%;height:100%}
    .pul-svg path{stroke:#fff;stroke-width:.8;cursor:pointer;transition:opacity .2s,fill .6s}
    .pul-svg path:hover{opacity:.8}
    .pul-carga{position:absolute;inset:0;display:grid;place-items:center;color:var(--tinta-2);font-size:13px;z-index:1}

    @media (max-height:860px){.pul-reg{padding:5px 6px!important}.pul-vista-cab{padding:11px 14px 8px}.pul-vista-cuerpo{padding:2px 14px 10px}.pul-fuente{padding-top:6px}.pul-kpi{padding:11px 16px 10px}.pul-kpi-v{font-size:27px}.pul-cab{gap:6px;padding:10px 13px 11px}}
    @container (max-width:1180px){.pul-kpi svg{width:70px}.pul-kpi-v{font-size:26px}}
    @container (max-width:900px){.pul-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.pul-lado{width:300px}.pul-oport{display:none}.pul-tiempo,.pul-cap{left:14px;right:328px}}
    /* en el teléfono las tarjetas dejan de flotar: controles, mapa, meses y regiones, una debajo de otra */
    @container (max-width:760px){.pul{height:auto;min-height:0}.pul-escena{display:grid;grid-template:'cab' auto 'mapa' 380px 'mes' auto 'lado' auto 'oport' auto/minmax(0,1fr);gap:10px;padding:10px}
      .pul-escena>*{grid-area:mapa}.pul-escena>.pul-mapa,.pul-svg{inset:0 -10px}.pul-svg{padding:58px 6px 6px}.pul-kpi svg{grid-column:1/-1;width:100%;height:26px}.pul-cab,.pul-tiempo,.pul-lado,.pul-oport{position:relative;inset:auto;width:auto;max-width:none;margin:0}
      .pul-escena>.pul-cab{grid-area:cab}.pul-escena>.pul-tiempo{grid-area:mes}.pul-escena>.pul-lado{grid-area:lado;max-height:none}.pul-escena>.pul-oport{grid-area:oport;display:grid}.pul-cap{left:0;right:0;top:0}.pul-aviso{width:max-content;max-width:100%;top:0}}
    @media (prefers-reduced-motion:reduce){.pul-pt i::after{animation:none}.pul-vivo::after{display:none}}
  `);

  // ---------------------------------------------------------------------------------------------------------------
  // Piezas de HTML
  // ---------------------------------------------------------------------------------------------------------------
  const ICO = {
    alto: '<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 11h8M4 11V5h4v6M6 1v2" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
    play: '<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M4.2 2.3v9.4L11.7 7z" fill="currentColor"/></svg>',
    pausa: '<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M3.6 2.6h2.5v8.8H3.6zM7.9 2.6h2.5v8.8H7.9z" fill="currentColor"/></svg>',
    tour: '<svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.3" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M10.9 5.1 9.1 9.1 5.1 10.9 6.9 6.9z" fill="currentColor"/></svg>',
    detener: '<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><rect x="2" y="2" width="8" height="8" rx="1.5" fill="currentColor"/></svg>',
    camion: '<svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true"><path d="M1.5 4h8v7h-8zM9.5 6.5h3l2 2.2V11h-5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><circle cx="4.5" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/></svg>',
    comparar: '<svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 5h9m0 0L8.5 2.5M11 5 8.5 7.5M14 11H5m0 0 2.5-2.5M5 11l2.5 2.5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    flecha: '<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    todas: '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="2" width="5" height="5" rx="1.3" fill="currentColor"/><rect x="9" y="2" width="5" height="5" rx="1.3" fill="currentColor" opacity=".55"/><rect x="2" y="9" width="5" height="5" rx="1.3" fill="currentColor" opacity=".55"/><rect x="9" y="9" width="5" height="5" rx="1.3" fill="currentColor"/></svg>',
    volver: '<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  };

  const spark = (serie, color) => {
    const w = 96, h = 34, mn = Math.min(...serie), mx = Math.max(...serie), r = mx - mn || 1;
    const pts = serie.map((v, i) => [i / (serie.length - 1) * w, h - 3 - (v - mn) / r * (h - 8)]);
    const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('');
    const u = pts[pts.length - 1];
    return `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true" style="--c:${color}"><path class="a" d="${d}L${w} ${h}L0 ${h}Z"/><path class="l" d="${d}"/><circle cx="${u[0]}" cy="${u[1]}" r="3"/></svg>`;
  };
  const kpi = (l, v, fmt, nota, tono, serie, color, vivo) => `<div class="pul-kpi">
      <span class="pul-kpi-l">${vivo ? '<i class="pul-vivo" aria-hidden="true"></i>' : ''}${l}</span>
      <span class="pul-kpi-v" data-cuenta="${v}" data-fmt="${fmt}">${formatear(fmt, v)}</span>${spark(serie, color)}
      <span class="pul-kpi-n ${tono}">${nota}</span></div>`;
  function formatear(fmt, v) {
    if (fmt === 'mill') return G.mill(v);
    if (fmt === 'pct') return G.pct(v, 1);
    return G.n(v);
  }

  // Leyenda y textos de la tarjeta de arriba, según la métrica y la marca.
  const codHtml = () => {
    const m = est.marca && G.marca(est.marca);
    const alto = est.metrica === 'ventas' ? (m ? `ventas de ${G.esc(m.nombre)}` : 'ventas del mes') : est.metrica === 'cumpl' ? 'cumplimiento de la meta' : 'crecimiento frente a 2025';
    const color = est.metrica === 'ventas' ? (m ? 'peso de la marca en la región' : 'cumplimiento de la meta') : 'igual que la altura';
    return `<span>${ICO.alto}Altura: ${alto}</span><span>Color: ${color}</span>`;
  };
  const leyendaHtml = () => {
    const m = est.marca && G.marca(est.marca);
    const fin = `<span><i style="--c:${COL.sin}"></i>Sin distribuidor</span><span><i class="arco"></i>Despachos</span><span><i class="cam"></i>Camión en ruta</span>`;
    if (est.metrica === 'cumpl') return `<span class="pul-esc"><em>88 %</em><i class="grad" style="--g:${gradCss(RAMPA_CUMPL)}"></i><em>108 % de la meta</em></span>${fin}`;
    if (est.metrica === 'crece') return `<span class="pul-esc"><em>−8 %</em><i class="grad" style="--g:${gradCss(RAMPA_CRECE)}"></i><em>+18 % vs. 2025</em></span>${fin}`;
    if (m) return `<span class="pul-esc"><em>Pesa menos</em><i class="grad" style="--g:linear-gradient(90deg,${mezclaHex(BASE_MARCA, m.color, 0.12)},${m.color})"></i><em>pesa más que en el país</em></span>${fin}`;
    return `<span><i style="--c:${COL.ok}"></i>Sobre la meta</span><span><i style="--c:${COL.alerta}"></i>95 a 100 %</span><span><i style="--c:${COL.mal}"></i>Debajo de 95 %</span>${fin}<span><i class="raya"></i>Oportunidad por confirmar</span>`;
  };

  const logoHtml = m => {
    const src = G.logoMarca?.(m.id) || m.logo || LOGO_EXTRA[m.id] || m.foto || FOTO_EXTRA[m.id];
    const ini = m.nombre.split(' ').map(p => p[0]).join('').slice(0, 3);
    return src
      ? `<span class="pul-logo" style="--c:${m.color}"><img loading="lazy" src="${src}" alt="${G.esc(m.nombre)}" data-ini="${G.esc(ini)}"></span>`
      : `<span class="pul-logo mono" style="--c:${m.color}" aria-hidden="true">${ini}</span>`;
  };
  const marcaBtnHtml = () => {
    const m = est.marca && G.marca(est.marca);
    return m ? `${logoHtml(m)}<span class="pul-mbtn-t">${G.esc(m.nombre)}</span>${ICO.flecha}`
      : `<span class="pul-logo todas" aria-hidden="true">${ICO.todas}</span><span class="pul-mbtn-t">Todas las marcas</span>${ICO.flecha}`;
  };
  const popHtml = () => `<p class="pul-pop-t">Ver el mapa de una sola marca</p><div class="pul-pop-g">
      <button class="pul-chipm${!est.marca ? ' on' : ''}" data-marca="" style="--c:var(--verde)" aria-pressed="${!est.marca}"><span class="pul-logo todas">${ICO.todas}</span><span>Todas</span></button>
      ${G.marcas.map(m => `<button class="pul-chipm${est.marca === m.id ? ' on' : ''}" data-marca="${m.id}" style="--c:${m.color}" aria-pressed="${est.marca === m.id}">${logoHtml(m)}<span>${G.esc(m.nombre)}</span></button>`).join('')}</div>`;

  // Lista de regiones: se ordena y se llena según la métrica, la marca y el mes.
  function filaLista(r) {
    const d = dato(r), c = d.ventas / d.meta, m = est.marca && G.marca(est.marca);
    if (est.metrica === 'crece') {
      const nac = nacional().crece, tono = d.crece >= nac ? 'ok' : d.crece >= 0 ? 'alerta' : 'mal';
      return { r, col: `var(--${tono})`, colT: `var(--${tono}-t)`, ancho: clamp((d.crece + 10) / 40, 0.02, 1), marca: 0.25, valor: G.mill(d.ventas), der: signo(d.crece), orden: d.crece, aria: `${signo(d.crece)} frente a 2025` };
    }
    if (est.metrica === 'ventas' && m) {
      const idx = indiceMarca(r), part = d.ventas / datoReg(r, null, est.mes).ventas;
      return { r, col: mezclaHex(BASE_MARCA, m.color, clamp((idx - 0.55) / 0.9, 0.12, 1)), colT: 'var(--tinta)', ancho: clamp(idx / 2, 0.02, 1), marca: 0.5, valor: G.mill(d.ventas), der: G.pct(part * 100, 0), orden: d.ventas, aria: `${G.pct(part * 100, 0)} de las ventas de la región` };
    }
    const tono = c >= 1 ? 'ok' : c >= 0.95 ? 'alerta' : 'mal';
    return { r, col: `var(--${tono})`, colT: `var(--${tono}-t)`, ancho: Math.min(c, 1.15) / 1.15, marca: 1 / 1.15, valor: G.mill(d.ventas), der: G.pct(c * 100, 0), orden: est.metrica === 'cumpl' ? c : d.ventas, aria: `${G.pct(c * 100, 0)} de la meta` };
  }
  const filasLista = () => REG.map(filaLista).sort((a, b) => b.orden - a.orden);
  const subLista = () => {
    const m = est.marca && G.marca(est.marca);
    if (est.metrica === 'crece') return `Crecimiento frente a 2025${m ? ' de ' + m.nombre : ''}. La raya es 0 %.`;
    if (est.metrica === 'cumpl') return `Por cumplimiento${m ? ' de ' + m.nombre : ''}. La raya es la meta.`;
    return m ? `Ventas de ${m.nombre}; la raya es su peso en el país.` : 'Ventas frente a la meta. La raya es la meta.';
  };
  const listaHtml = () => {
    const filas = filasLista().map(f => `<li data-li="${f.r.id}"><button class="pul-reg" data-reg="${f.r.id}" style="--c:${f.col};--ct:${f.colT}" aria-label="${f.r.nombre}: ${f.valor}, ${f.aria}">
        <span class="pul-reg-n">${f.r.nombre}<small>${f.r.ciudad}</small></span>
        <span class="pul-reg-b" aria-hidden="true"><i style="width:${f.ancho * 100}%"></i><b style="left:${f.marca * 100}%"></b></span>
        <span class="pul-reg-v">${f.valor}</span><span class="pul-reg-p">${f.der}</span></button></li>`).join('');
    return `<div class="pul-vista-cab"><div class="pul-det-t" style="align-items:center"><h3 style="font-size:16.5px">Regiones</h3><span class="chip" data-lista-mes>${mesLargo(est.mes)}</span></div><p class="pul-lista-sub" data-lista-sub>${subLista()}</p></div>
      <div class="pul-vista-cuerpo"><ol class="pul-lista">${filas}
        <li data-li="valle"><button class="pul-reg valle" data-oport style="--c:var(--alerta)" aria-label="Valle del Cauca: escenario sin distribuidor en Cali. Ver la oportunidad">
          <span class="pul-reg-n">Valle del Cauca<small>Por confirmar</small></span>
          <span class="pul-reg-b" aria-hidden="true"><i style="width:${SC.ventasEnLinea / SC.potencial * 100}%;background:var(--alerta)"></i></span>
          <span class="pul-reg-v">${G.mill(SC.ventasEnLinea)}</span><span class="pul-reg-p" aria-hidden="true">en línea</span></button></li></ol>
        <p class="pul-fuente">Fuente: <code>ventas_periodo</code>, cálculo de anoche. Lo del Valle en línea ya está en Bogotá.</p></div>`;
  };

  const tendHtml = r => {
    const W = 320, H = 112, pl = 4, pr = 44, pt = 14, pb = 18;
    const vals = r.semanas, mx = Math.max(...vals, r.metaSemana) * 1.06, mn = Math.min(...vals, r.metaSemana) * 0.86;
    const x = i => pl + i / 11 * (W - pl - pr), y = v => pt + (1 - (v - mn) / (mx - mn)) * (H - pt - pb);
    const d = vals.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join('');
    const ym = y(r.metaSemana), u = vals[11];
    const ant = suma(vals, 4, 8), act = suma(vals, 8, 12), cambio = (act / ant - 1) * 100;
    const etiquetas = [0, 4, 8, 11].map(i => `<text class="eje" x="${x(i)}" y="${H - 4}" text-anchor="${i === 11 ? 'end' : i ? 'middle' : 'start'}">${G.fecha(SEMANAS[i])}</text>`).join('');
    return `<h4>Tendencia de 12 semanas <small>${cambio >= 0 ? '+' : ''}${G.pct(cambio, 1)} vs. las 4 anteriores</small></h4>
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Ventas semanales de ${r.nombre}, últimas 12 semanas. La última semana: ${G.mill(u)}.">
        <line class="meta-l" x1="${pl}" x2="${W - pr}" y1="${ym}" y2="${ym}"/><text class="eje" x="${pl + 2}" y="${u >= r.metaSemana ? ym + 12 : ym - 5}">Meta semanal</text>
        <path class="area" d="${d}L${x(11)} ${H - pb}L${x(0)} ${H - pb}Z"/>
        <path class="linea" d="${d}" pathLength="1" style="stroke-dasharray:1;stroke-dashoffset:1;animation:pul-traza 1.1s .15s cubic-bezier(.3,.6,.2,1) forwards"/>
        <circle class="pt" cx="${x(11)}" cy="${y(u)}" r="4"/><text class="val" x="${x(11) + 7}" y="${y(u) + 4}">${G.mill(u)}</text>
        ${etiquetas}</svg>`;
  };

  // Barras de los últimos 12 meses de una región (con la marca elegida); el mes que muestra el mapa queda resaltado.
  const mesesHtml = r => {
    const W = 320, H = 92, pt = 8, pb = 15, bw = W / 12;
    const s = MESES12.map((_, k) => dato(r, k)), mx = Math.max(...s.map(d => Math.max(d.ventas, d.meta))) * 1.04;
    const y = v => H - pb - v / mx * (H - pt - pb);
    const barras = s.map((d, k) => {
      const c = d.ventas / d.meta, col = c >= 1 ? COL.ok : c >= 0.95 ? COL.alerta : COL.mal, on = k === est.mes, x = k * bw + 3, w = bw - 6;
      return `<g class="pul-mes${on ? ' on' : ''}" data-mes-k="${k}"><rect class="hit" x="${k * bw}" y="0" width="${bw}" height="${H}"/>
        <rect class="b" x="${x}" y="${y(d.ventas).toFixed(1)}" width="${w}" height="${(H - pb - y(d.ventas)).toFixed(1)}" rx="2.5" fill="${col}" opacity="${on ? 1 : 0.4}"/>
        <line class="m" x1="${x - 1}" x2="${x + w + 1}" y1="${y(d.meta).toFixed(1)}" y2="${y(d.meta).toFixed(1)}"/>
        <text class="eje" x="${x + w / 2}" y="${H - 3}" text-anchor="middle">${mesCorto(k)}</text></g>`;
    }).join('');
    const d = s[est.mes], m = est.marca && G.marca(est.marca);
    return `<h4>Últimos 12 meses${m ? ' · ' + G.esc(m.nombre) : ''} <small>${mesLargo(est.mes)}: ${G.mill(d.ventas)}, ${G.pct(d.ventas / d.meta * 100, 0)} de la meta</small></h4>
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Ventas mensuales de ${r.nombre} frente a la meta">${barras}</svg>
      <p class="pul-fuente" style="padding-top:5px">Toca un mes para verlo en el mapa. La raya de cada barra es la meta del mes.</p>`;
  };

  const detalleHtml = (r, quieto) => {
    const c = `var(--${r.tono})`, dif = r.ventas - r.meta, max = Math.max(r.ventas, r.meta) * 1.08;
    const todas = marcasDe(r), top = todas.slice(0, 5), mxv = top[0].v;
    const elegida = est.marca && !top.some(m => m.id === est.marca) ? todas.find(m => m.id === est.marca) : null;
    const filasMarca = elegida ? [...top, elegida] : top;
    const enRuta = camionesDe(r.id).filter(x => x.enRuta).length;
    return `<div class="${quieto ? 'pul-quieto' : ''}" style="display:contents"><div class="pul-vista-cab">
        <button class="pul-volver" data-cerrar>${ICO.volver}Todas las regiones</button>
        <div class="pul-det-t"><div><h3 tabindex="-1" data-titulo>${r.nombre}</h3><p>${G.esc(r.distribuidor)} · ${r.ciudad}</p></div><span class="chip ${r.tono}">${G.pct(r.cumpl * 100, 0)} de la meta</span></div>
        <div class="pul-acc"><button class="pul-acc-b" data-dist="${r.id}">${ICO.camion}<span>${r.id === 'bogota' ? 'Despachos' : 'Distribuidor'}${enRuta ? ` · ${enRuta} en ruta` : ''}</span></button><button class="pul-acc-b" data-comparar="${r.id}" aria-pressed="false">${ICO.comparar}<span>Comparar</span></button></div>
        <div class="pul-elegir" data-elegir hidden><span>Comparar ${r.nombre} con… (o haz clic en otra región del mapa)</span>${REG.filter(x => x.id !== r.id).map(x => `<button class="chip" data-con="${x.id}">${x.nombre}</button>`).join('')}</div></div>
      <div class="pul-vista-cuerpo">
        <div class="pul-sec"><h4>Ventas frente a meta <small>30 días</small></h4>
          <div class="pul-grande"><b>${G.mill(r.ventas)}</b><span>de ${G.mill(r.meta)}</span></div>
          <div class="pul-meta" style="--c:${c}" aria-hidden="true"><i style="width:${r.ventas / max * 100}%"></i><b style="left:${r.meta / max * 100}%"></b><em style="left:${r.meta / max * 100}%">Meta</em></div>
          <p class="peq ${dif >= 0 ? 'ok-t' : 'mal-t'}">${dif >= 0 ? `${G.mill(dif)} por encima de la meta` : `Faltan ${G.mill(-dif)} para la meta`}</p>
          <div class="pul-mini"><div><span>Pedidos hoy</span><b>${G.n(pedidosReg(r))}</b></div><div><span>Nivel de servicio</span><b class="${r.servicio >= 96.5 ? 'ok-t' : r.servicio >= 95 ? 'alerta-t' : 'mal-t'}">${G.pct(r.servicio, 1)}</b></div><div><span>Cartera vencida</span><b>${G.mill(carteraReg(r))}</b></div></div>
          <p class="pul-fuente">Cartera de los clientes con sede en la región. ${G.mill(NACIONAL_VENCIDO)} vencidos de Mercado Libre son nacionales y no se asignan a ninguna región.</p></div>
        <div class="pul-sec pul-meses" data-sec-meses>${mesesHtml(r)}</div>
        <div class="pul-sec"><h4>Marcas que más venden <small>30 días</small></h4><div class="pul-marcas">
          ${filasMarca.map((m, k) => `<div class="pul-marca${m.id === est.marca ? ' on' : ''}">${logoHtml(m)}<span class="pul-marca-n"><span>${m.nombre}</span><i style="width:${m.v / mxv * 100}%;animation-delay:${0.1 + k * 0.06}s"></i></span><span class="pul-marca-v">${G.mill(m.v)}<small>${G.pct(m.v / r.ventas * 100, 0)}</small></span></div>`).join('')}
        </div><p class="pul-fuente">Fuente: <code>ventas_periodo</code> agrupado por marca y región; las mismas cifras de Marcas por región.</p></div>
        <div class="pul-sec pul-tend">${tendHtml(r)}</div>
      </div></div>`;
  };

  // Dos regiones lado a lado, con la métrica, la marca y el mes que muestra el mapa.
  const compHtml = (a, b, quieto) => {
    const da = dato(a), db = dato(b), m = est.marca && G.marca(est.marca);
    const filas = [
      ['Ventas', da.ventas, db.ventas, G.mill, 1],
      ['Meta', da.meta, db.meta, G.mill, 0],
      ['Cumplimiento de la meta', da.ventas / da.meta * 100, db.ventas / db.meta * 100, v => G.pct(v, 0), 1],
      ['Crecimiento frente a 2025', da.crece, db.crece, v => signo(v), 1],
      ['Pedidos hoy', pedidosReg(a), pedidosReg(b), G.n, 1],
      ['Nivel de servicio', a.servicio, b.servicio, v => G.pct(v, 1), 1],
      ['Cartera vencida', carteraReg(a), carteraReg(b), G.mill, -1],
    ];
    const fila = ([l, va, vb, f, mejor]) => {
      const mx = Math.max(Math.abs(va), Math.abs(vb)) || 1, ga = mejor && (mejor > 0 ? va > vb : va < vb), gb = mejor && (mejor > 0 ? vb > va : vb < va);
      return `<div class="pul-cmp-f"><span class="pul-cmp-l">${l}</span><div class="pul-cmp-r">
        <b class="${ga ? 'gana' : ''}">${f(va)}</b><span class="ba"><i class="${va < 0 ? 'neg' : ''}" style="width:${Math.abs(va) / mx * 100}%"></i></span>
        <span class="bb"><i class="${vb < 0 ? 'neg' : ''}" style="width:${Math.abs(vb) / mx * 100}%"></i></span><b class="${gb ? 'gana' : ''}">${f(vb)}</b></div></div>`;
    };
    // 12 meses de ventas de las dos regiones.
    const Wg = 320, Hg = 96, pt = 10, pb = 16;
    const sa = MESES12.map((_, k) => dato(a, k).ventas), sb = MESES12.map((_, k) => dato(b, k).ventas);
    const mx = Math.max(...sa, ...sb) * 1.08, mn = Math.min(...sa, ...sb) * 0.8;
    const x = k => 4 + k / 11 * (Wg - 8), y = v => pt + (1 - (v - mn) / (mx - mn)) * (Hg - pt - pb);
    const linea = s => s.map((v, k) => (k ? 'L' : 'M') + x(k).toFixed(1) + ' ' + y(v).toFixed(1)).join('');
    const ejes = [0, 3, 6, 9, 11].map(k => `<text class="eje" x="${x(k)}" y="${Hg - 3}" text-anchor="${k === 11 ? 'end' : k ? 'middle' : 'start'}">${mesCorto(k)}</text>`).join('');
    const top = r => marcasDe(r).slice(0, 3).map(mm => `<div class="pul-marca">${logoHtml(mm)}<span class="pul-marca-n"><span>${mm.nombre}</span><small>${G.mill(mm.v)}</small></span></div>`).join('');
    return `<div class="${quieto ? 'pul-quieto' : ''}" style="display:contents"><div class="pul-vista-cab">
        <button class="pul-volver" data-cerrar>${ICO.volver}Todas las regiones</button>
        <div class="pul-cmp-t"><h3 tabindex="-1" data-titulo>${a.nombre}</h3><button data-intercambiar aria-label="Intercambiar las regiones" title="Intercambiar">${ICO.comparar}</button><span>${b.nombre}</span></div>
        <p class="peq sutil" style="margin-top:6px">${mesLargo(est.mes)}${m ? ' · solo ' + G.esc(m.nombre) : ''}. Pedidos, servicio y cartera son de hoy.</p></div>
      <div class="pul-vista-cuerpo">
        <div class="pul-sec" style="padding-top:4px">${filas.map(fila).join('')}</div>
        <div class="pul-sec pul-cmp-g"><h4>Ventas de los últimos 12 meses <small><span style="color:${COMP_A}">━</span> ${a.ciudad} · <span style="color:${COMP_B}">━</span> ${b.ciudad}</small></h4>
          <svg viewBox="0 0 ${Wg} ${Hg}" role="img" aria-label="Ventas mensuales de ${a.nombre} y ${b.nombre}"><line class="sel" x1="${x(est.mes)}" x2="${x(est.mes)}" y1="${pt - 4}" y2="${Hg - pb}"/>
            <path class="la" d="${linea(sa)}"/><path class="lb" d="${linea(sb)}"/>
            <circle cx="${x(est.mes)}" cy="${y(sa[est.mes])}" r="3.5" fill="${COMP_A}" stroke="#fff" stroke-width="1.5"/><circle cx="${x(est.mes)}" cy="${y(sb[est.mes])}" r="3.5" fill="${COMP_B}" stroke="#fff" stroke-width="1.5"/>${ejes}</svg></div>
        <div class="pul-sec"><h4>Marcas que más venden <small>30 días</small></h4><div class="pul-cmp-m"><div>${top(a)}</div><div>${top(b)}</div></div></div>
      </div></div>`;
  };

  const oportHtml = () => {
    const ant = regPor('antioquia'), eje = regPor('eje');
    const filas = [['Antioquia hoy', ant.ventas, 'var(--ok)'], ['Valle, supuesto', SC.potencial, 'raya'], ['Eje Cafetero hoy', eje.ventas, 'var(--ok)'], ['Valle, en línea', SC.ventasEnLinea, 'var(--alerta)']];
    const mx = Math.max(...filas.map(f => f[1]));
    return `<div class="pul-vista-cab">
        <button class="pul-volver" data-cerrar>${ICO.volver}Todas las regiones</button>
        <div class="pul-det-t"><div><h3 tabindex="-1" data-titulo>${SC.region}</h3><p>${G.esc(SC.nota || 'En el sitio de Gesto Agro no figura distribuidor en Cali.')}</p></div><span class="chip alerta">Escenario</span></div></div>
      <div class="pul-vista-cuerpo">
        <div class="pul-sec"><h4>Si el escenario se confirma <small>al mes</small></h4>
          <div class="pul-grande"><b>${G.mill(SC.potencial)}</b><span>potencial supuesto</span></div>
          <p class="peq sutil" style="margin-top:6px">Es un supuesto de la demostración para discutir, no un cálculo ni un estudio de mercado. Equivale a cerca del ${G.pct(SC.potencial / G.ventasMes * 100, 0)} de las ventas de 30 días. En el escenario, unos ${G.mill(SC.ventasEnLinea)} al mes ya llegan a Cali por pedidos en línea que salen de Cota y se cuentan en Bogotá y Sabana.</p></div>
        <div class="pul-sec"><h4>Comparado con regiones parecidas</h4><div class="pul-comp">
          ${filas.map(([t, v, c], k) => `<div><span>${t}</span><i class="${c === 'raya' ? 'raya' : ''}" style="--c:${c};width:${v / mx * 100}%;animation-delay:${k * 0.07}s"></i><b>${G.mill(v)}</b></div>`).join('')}
        </div></div>
        <div class="pul-sec"><h4>Cómo llegaríamos</h4>
          <div class="pul-mini" style="margin-top:0"><div><span>Distancia desde Cota</span><b>465 km</b></div><div><span>Camión por La Línea</span><b>10 h</b></div><div><span>Habitantes del Valle</span><b>4,6 M</b></div></div></div>
        <div class="pul-sec"><div class="pul-paso"><b>Siguiente paso sugerido</b>Confirmar con Comercial si hoy hay algún aliado en Cali. Si no lo hay, explorar distribuidores en Cali y Palmira y probar con un par de marcas, por ejemplo Br For Cat y Tommy Cats.</div>
          <p class="pul-fuente">Con SAP conectado, saldría de <code>ventas_periodo</code> por canal en línea y ciudad de entrega. El potencial es un supuesto de la demostración.</p></div>
      </div>`;
  };

  // Tarjeta del distribuidor: sus cifras de hoy y los camiones que van (o fueron) desde Cota.
  const distHtml = r => {
    const cs = camionesDe(r.id).slice().sort((a, b) => (b.enRuta - a.enRuta) || (a.sale - b.sale) || (b.f - a.f));
    const enRuta = cs.filter(c => c.enRuta).length;
    const fila = c => `<li><button class="pul-cam" data-camion="${G.esc(c.clave)}" aria-label="Camión ${G.esc(c.placa)}, ${G.esc(c.cliente)}: ${G.esc(c.estado)}">
        <span class="cm-placa">${G.esc(c.placa)}</span>
        <span class="pul-cam-t"><b>${G.esc(c.cliente)}${c.nuevo ? '<em>nuevo</em>' : ''}</b>
          <small class="${c.tono && c.tono !== 'ok' ? c.tono + '-t' : ''}">${G.esc(c.sale ? `En el andén · sale a las ${hm(c.e.salida)}` : c.entregado ? 'Entregado hoy' : `${c.estado} · llega ${c.eta}${c.alerta ? '. ' + c.alerta : ''}`)}</small>
          <i class="pul-cam-b"><i style="width:${(c.f * 100).toFixed(1)}%;--c:${TONO_HEX[c.tono] || TONO_HEX['']}"></i></i></span></button></li>`;
    return `<button class="pul-dist-x" data-dist-cerrar aria-label="Cerrar la tarjeta del distribuidor">×</button>
      <span class="pul-dist-k">${r.id === 'bogota' ? 'Cobertura propia desde Cota' : 'Distribuidor'} · ${r.ciudad}</span>
      <h4>${G.esc(r.id === 'bogota' ? 'Bogotá y la Sabana' : r.distribuidor)}</h4>
      <div class="pul-mini"><div><span>Pedidos hoy</span><b>${G.n(pedidosReg(r))}</b></div><div><span>En ruta</span><b>${enRuta}</b></div><div><span>Servicio</span><b>${G.pct(r.servicio, 1)}</b></div></div>
      <p class="pul-dist-l">Camiones desde Cota</p>
      ${cs.length ? `<ul class="pul-cams">${cs.slice(0, 4).map(fila).join('')}</ul>` : `<p class="pul-dist-v">Hoy no hay camiones hacia ${r.ciudad}. Lo pedido hoy sale mañana en la primera ruta.</p>`}
      <p class="pul-fuente">Toca un camión para ver su carga. Son los mismos de Pedidos en ruta.</p>`;
  };

  // ---- globos de ayuda ----
  const sparkTip = (serie, k) => {
    const w = 120, h = 30, mn = Math.min(...serie), mx = Math.max(...serie), rg = mx - mn || 1;
    const pts = serie.map((v, i) => [i / 11 * w, h - 4 - (v - mn) / rg * (h - 8)]);
    const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('');
    return `<svg class="pul-tt-sp" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><path d="${d}"/><circle cx="${pts[k][0].toFixed(1)}" cy="${pts[k][1].toFixed(1)}" r="3"/></svg>`;
  };
  function tipDepto(p) {
    const r = regPor(p.region);
    if (!r) return p.tipo === 'valle'
      ? `<b>${p.nombre}</b>No figura distribuidor en Cali.<br>Potencial supuesto: ${G.mill(SC.potencial)} al mes.<span class="pul-tt-p">Escenario a confirmar. Clic para verlo.</span>`
      : `<b>${p.nombre}</b>Sin distribuidor registrado en esta demo.`;
    const d = dato(r), c = d.ventas / d.meta, m = est.marca && G.marca(est.marca);
    const serie = MESES12.map((_, k) => valorMetrica(dato(r, k)));
    const grande = est.metrica === 'ventas' ? G.mill(d.ventas) : est.metrica === 'cumpl' ? `${G.pct(c * 100, 0)} de la meta` : `${signo(d.crece)} vs. 2025`;
    const peso = PESO[p.nombre];
    return `<b>${p.nombre}</b><span class="pul-tt-s">${r.nombre} · ${G.esc(r.distribuidor)}</span>
      <span class="pul-tt-g">${m ? `<em>${G.esc(m.nombre)}</em>` : ''}${grande}</span>
      <span class="pul-tt-f">${sparkTip(serie, est.mes)}<span>${mesLargo(est.mes)}<br>Puesto ${rango(r)} de 9</span></span>
      <span class="pul-tt-r"><span>Meta <strong>${G.pct(c * 100, 0)}</strong></span><span>Crece <strong>${signo(d.crece)}</strong></span><span>Pedidos hoy <strong>${G.n(pedidosReg(r))}</strong></span></span>
      ${peso && est.metrica === 'ventas' ? `<span class="pul-tt-s" style="margin-top:5px">${p.nombre} aporta el ${G.pct(peso * 100, 0)} de la región (${G.mill(d.ventas * peso)}).</span>` : ''}
      <span class="pul-tt-p">Clic para abrir la región</span>`;
  }
  const tipArco = r => {
    const n = camionesDe(r.id).filter(c => c.enRuta).length;
    return `<b>Cota → ${r.ciudad}</b><span class="pul-tt-s">${G.esc(r.distribuidor)}</span>${n ? (n === 1 ? 'Un camión en ruta' : n + ' camiones en ruta') : 'Ningún camión en ruta ahora'} · ${G.n(pedidosReg(r))} pedidos hoy<span class="pul-tt-p">Clic para ver el distribuidor y sus camiones</span>`;
  };
  const tipCamion = c => `<b>${G.esc(c.placa)} · ${G.esc(c.cliente)}</b>${G.esc(c.estado)} · ${G.pct(c.f * 100, 0)} del camino<br>Llega ${G.esc(c.eta)} a ${G.esc(c.ciudad)}${c.alerta ? `<span class="pul-tt-s" style="color:#F5C26B">${G.esc(c.alerta)}</span>` : ''}<span class="pul-tt-p">Clic para ver el camión y su carga</span>`;

  // Frase del recorrido para cada parada.
  function frase(id) {
    if (id === 'valle') return `No figura distribuidor en Cali, la tercera ciudad del país. Si se confirma, el supuesto de la demo es ${G.mill(SC.potencial)} al mes.`;
    const r = regPor(id), d = dato(r), c = d.ventas / d.meta, m = est.marca && G.marca(est.marca);
    const n = camionesDe(id).filter(x => x.enRuta).length;
    const meta = c >= 1 ? `va en el ${G.pct(c * 100, 0)} de la meta, ${G.mill(d.ventas - d.meta)} por encima` : `va en el ${G.pct(c * 100, 0)} de la meta: faltan ${G.mill(d.meta - d.ventas)}`;
    const top = m ? '' : ` ${marcasDe(r)[0].nombre} es la marca que más vende.`;
    const cam = n ? ` ${n === 1 ? 'Un camión va' : n + ' camiones van'} en camino desde Cota.` : '';
    return `${m ? G.esc(m.nombre) + ' ' : ''}${G.mill(d.ventas)}: ${meta}, y crece ${signo(d.crece)} frente a 2025.${top}${cam}`;
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Registro
  // ---------------------------------------------------------------------------------------------------------------
  G.registrar(ID, {
    html: () => {
      Object.assign(est, { metrica: 'ventas', marca: null, mes: 11 });
      return `<div class="pul">
      <section class="pul-kpis" aria-label="Indicadores del día">
        ${kpi('Ventas en 30 días', G.ventasMes, 'mill', `${CRECE_NAC >= 0 ? '+' : ''}${G.pct(CRECE_NAC, 1)}: últimas 4 semanas vs. las 4 anteriores`, CRECE_NAC >= 0 ? 'ok' : 'mal', SPARK.ventas, 'var(--verde)')}
        ${kpi('Pedidos de hoy', pedidosHoy(), 'n', `<span data-pend>${G.n(pendientesHoy())}</span> siguen por despachar desde Cota`, '', SPARK.pedidos, 'var(--verde)', true)}
        ${kpi('Nivel de servicio', SERV_NAC, 'pct', 'La meta es 97 %', 'alerta', SPARK.servicio, 'var(--alerta)')}
        ${kpi('Cartera vencida', G.carteraVencida, 'mill', `${G.pct(G.carteraVencida / G.carteraTotal * 100, 0)} de ${G.mill(G.carteraTotal)} por cobrar`, 'mal', SPARK.cartera, 'var(--mal)')}
      </section>
      <section class="pul-escena" aria-label="Mapa de ventas por región">
        <div class="pul-carga" data-carga><span><span class="girando"></span> Cargando el mapa de Colombia</span></div>
        <div class="pul-mapa" data-mapa></div>
        <canvas class="pul-arcos" data-arcos aria-hidden="true"></canvas>
        <div class="pul-flot pul-cab">
          <div class="pul-cab-fila"><h2 data-foco tabindex="-1" aria-level="1" data-tit>${TITULO.ventas}</h2>
            <div class="segm pul-segm" role="group" aria-label="Vista del mapa"><button class="on" data-modo="3d" aria-pressed="true">3D</button><button data-modo="2d" aria-pressed="false">2D</button></div></div>
          <div class="segm pul-metricas" role="group" aria-label="Qué muestra el mapa"><button class="on" data-metrica="ventas" aria-pressed="true">Ventas</button><button data-metrica="cumpl" aria-pressed="false">Cumplimiento</button><button data-metrica="crece" aria-pressed="false">Crecimiento</button></div>
          <div class="pul-cab-f2"><button class="pul-mbtn" data-marcas aria-expanded="false" aria-haspopup="true" aria-label="Filtrar el mapa por marca">${marcaBtnHtml()}</button>${G.reporte?.boton('pulso', 'Informe', 'Informe de ventas por región') || ''}</div>
          <div class="pul-ley pul-ley-alto" data-cod>${codHtml()}</div>
          <div class="pul-ley" data-ley>${leyendaHtml()}</div>
          <div class="pul-pop" data-pop hidden role="group" aria-label="Marcas">${popHtml()}</div>
        </div>
        <aside class="pul-flot pul-lado" data-lado aria-live="polite"><div class="pul-vista" data-v="lista">${listaHtml()}</div></aside>
        <button class="pul-flot pul-oport" data-oport>
          <span class="pul-oport-i" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 16 16"><path d="M8 1.5v13M1.5 8h13" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></span>
          <span class="pul-oport-t">Oportunidad por confirmar: Cali sin distribuidor</span>
          <span class="pul-oport-d">En el sitio de Gesto Agro no figura distribuidor en Cali, la tercera ciudad del país. Supuesto de la demo si se confirma: <b>${G.mill(SC.potencial)}</b> al mes.</span>
          <span class="pul-oport-a">Ver la oportunidad</span>
        </button>
        <div class="pul-flot pul-tiempo" data-tiempo>
          <div class="pul-t-f">
            <button class="pul-play" data-play aria-label="Reproducir los últimos 12 meses">${ICO.play}</button>
            <div class="pul-t-info"><b data-mes>${mesLargo(11)}</b><span data-mes-v></span></div>
            <button class="pul-tour" data-tour title="Vuelo automático por las nueve regiones">${ICO.tour}<span>Recorrido</span></button>
          </div>
          <div class="pul-pista" data-pista role="slider" tabindex="0" aria-label="Mes que muestra el mapa" aria-valuemin="0" aria-valuemax="11" aria-valuenow="11" aria-valuetext="${mesLargo(11)}" style="--p:100%">
            <span class="pul-pista-l"><i></i></span>
            <span class="pul-pista-m">${MESES12.map((_, k) => `<span data-tick class="${k === 11 ? 'on' : 'pas'}"><em>${mesCorto(k)}</em></span>`).join('')}</span>
          </div>
        </div>
        <div class="pul-dist" data-dist-card role="dialog" aria-label="Distribuidor" aria-hidden="true"></div>
        <div class="pul-puntos" data-puntos></div>
      </section></div>`;
    },

    async montar(root, ctx) {
      let vivo = true;
      ctx.alSalir(() => { vivo = false; });
      const reducir = G.reducir;
      const escena = G.$('.pul-escena', root), lado = G.$('[data-lado]', root), cab = G.$('.pul-cab', root);
      const dock = G.$('[data-tiempo]', root), pop = G.$('[data-pop]', root), dist = G.$('[data-dist-card]', root), pista = G.$('[data-pista]', root);
      const rafs = new Set(), timers = new Set();
      const raf = fn => { const id = requestAnimationFrame(t => { rafs.delete(id); if (vivo) fn(t); }); rafs.add(id); return id; };
      const timer = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); if (vivo) fn(); }, ms); timers.add(id); return id; };
      const quitarTimer = id => { clearTimeout(id); timers.delete(id); };
      ctx.alSalir(() => { rafs.forEach(cancelAnimationFrame); timers.forEach(clearTimeout); });

      // Imágenes de marcas: si fallan, monograma con el color de la marca.
      const alFallarImg = e => {
        const img = e.target;
        if (!(img instanceof HTMLImageElement) || !img.closest('.pul-logo')) return;
        const caja = img.parentElement; caja.classList.add('mono'); caja.textContent = img.dataset.ini || '';
      };
      root.addEventListener('error', alFallarImg, true);

      // ---- KPI: conteo animado ----
      // El contador de pedidos sigue vivo mientras la vista está abierta.
      const vivoPedidos = setInterval(() => {
        const v = G.$('.pul-kpi [data-fmt="n"]', root), pend = G.$('[data-pend]', root);
        if (v && !v.dataset.contando) v.textContent = G.n(pedidosHoy());
        if (pend) pend.textContent = G.n(pendientesHoy());
      }, 5000);
      ctx.alSalir(() => clearInterval(vivoPedidos));
      G.$$('[data-cuenta]', root).forEach((el, k) => {
        const fin = +el.dataset.cuenta, fmt = el.dataset.fmt;
        if (reducir) return;
        const dur = 1500, t0 = performance.now() + k * 120;
        el.textContent = formatear(fmt, 0); el.dataset.contando = '1';
        const paso = t => {
          const p = Math.min(Math.max((t - t0) / dur, 0), 1), e = 1 - Math.pow(1 - p, 4);
          el.textContent = formatear(fmt, fin * e);
          if (p < 1) raf(paso); else delete el.dataset.contando;
        };
        raf(paso);
      });

      // ---- estado ----
      let mapa = null, svgPlano = null, modo3d = true, factor = reducir ? 1 : 0, sel = null, revelado = reducir ? 1 : 0, otros = 1, focoAlt = null, entrada = false;
      let mez = 1, mezPintado = -1, comp = null, eligiendo = null, distAbierta = null, distDim = [292, 280];
      let tour = 0, tourSeq = 0, jugando = false, playT = 0, arcoHover = null, popAbierto = false, arrastre = false, ultimaMarca = null;
      let W = 0, H = 0, dpr = 1, arcosOn = false, t0Arcos = 0, capFin = 0, dockAlto = 0;
      const entradaT = [], anims = {}, destellos = new Map();
      const puntos = G.$('[data-puntos]', root);
      const anchoLado = () => apilado() ? 0 : lado.offsetWidth + 14;
      // La tarjeta de arriba a la izquierda es alta: el país se corre un poco a la derecha para no tapar Medellín.
      const apilado = () => getComputedStyle(lado).position !== 'absolute';
      const relleno = () => apilado() ? { top: 24, bottom: 24, left: 24, right: 24 } : ({ top: Math.min(cab.offsetHeight + 24, 140), bottom: Math.min(dock.offsetHeight + 20, 96), left: Math.min(cab.offsetWidth * 0.5, 190), right: anchoLado() + 30 });

      // Altura y color de cada departamento: de (a0, c0) a (a1, c1) según "mez" (0..1). Viven en el feature-state del
      // mapa para que un cambio de métrica, marca o mes se anime sin volver a cargar los polígonos.
      const AL = DEPTOS.features.map(f => { const a = alturaDe(f), c = colorDe(f); return { a0: a, a1: a, c0: c, c1: c, hc: mezclaHex(c, '#FFFFFF', 0.22) }; });
      const IDX = Object.fromEntries(DEPTOS.features.map(f => [f.properties.nombre, f.id]));
      const altoAhora = nombre => { const s = AL[IDX[nombre]]; return s ? s.a0 + (s.a1 - s.a0) * mez : 0; };
      const escribirEstados = () => {
        if (!mapa || !mapa.getSource('deptos')) return;
        DEPTOS.features.forEach(f => { const s = AL[f.id]; mapa.setFeatureState({ source: 'deptos', id: f.id }, { a0: s.a0, a1: s.a1, c0: s.c0, c1: s.c1, hc: s.hc }); });
      };
      const suave = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      function aplicarEstado(dur = 950) {
        AL.forEach((s, id) => {
          const f = DEPTOS.features[id];
          s.a0 += (s.a1 - s.a0) * mez; s.c0 = mezclaHex(s.c0, s.c1, mez);
          s.a1 = alturaDe(f); s.c1 = colorDe(f); s.hc = mezclaHex(s.c1, '#FFFFFF', 0.22);
        });
        recolorSvg();
        if (!mapa || reducir) { AL.forEach(s => { s.a0 = s.a1; s.c0 = s.c1; }); mez = 1; escribirEstados(); aplicarAltura(); return; }
        mez = 0; anims.m = (anims.m || 0) + 1; // corta una transición en curso: arranca desde lo que se ve
        escribirEstados(); aplicarAltura();
        animar('m', () => 0, v => { mez = v; }, 1, dur, suave);
      }

      // ---- panel lateral ----
      let vistaActual = G.$('.pul-vista', lado);
      const cambiarVista = (html, haciaDetalle) => {
        const nueva = document.createElement('div');
        nueva.className = 'pul-vista ' + (haciaDetalle ? 'fuera-der' : 'fuera-izq');
        nueva.innerHTML = html;
        lado.appendChild(nueva);
        const vieja = vistaActual; vistaActual = nueva;
        vieja.classList.add('sale', haciaDetalle ? 'fuera-izq' : 'fuera-der');
        nueva.offsetWidth; // fuerza el estilo inicial antes de la transición
        nueva.classList.remove('fuera-der', 'fuera-izq');
        timer(() => vieja.remove(), reducir ? 0 : 480);
        G.$('[data-titulo]', nueva)?.focus({ preventScroll: true });
      };

      const focoIds = () => sel === null ? [] : sel === 'cmp' ? comp : [sel];
      function abrirRegion(id, o = {}) {
        const r = regPor(id); if (!r) return;
        if (eligiendo && id !== eligiendo && !o.tour) return abrirComparacion(eligiendo, id);
        cancelarEntrada();
        if (sel === id) { if (o.tarjeta) abrirDist(id); return; }
        sel = id; comp = null; eligiendo = null; ultimaMarca = est.marca;
        cambiarVista(detalleHtml(r), true);
        marcarSeleccion(); enfocarAltura();
        if (o.tarjeta) abrirDist(id); else cerrarDist();
        volarSel(o.bearing);
      }
      function abrirOportunidad(o = {}) {
        cancelarEntrada();
        if (sel === 'valle') return;
        sel = 'valle'; comp = null; eligiendo = null;
        cambiarVista(oportHtml(), true);
        marcarSeleccion(); enfocarAltura(); cerrarDist();
        volarSel(o.bearing);
      }
      function abrirComparacion(a, b, quieto) {
        if (!regPor(a) || !regPor(b) || a === b) return;
        cancelarEntrada(); cerrarDist();
        eligiendo = null; comp = [a, b]; sel = 'cmp';
        cambiarVista(compHtml(regPor(a), regPor(b)), true);
        marcarSeleccion(); enfocarAltura();
        if (!quieto) volarSel();
      }
      function mostrarElegir(id) {
        const el = G.$('[data-elegir]', vistaActual), b = G.$('[data-comparar]', vistaActual);
        if (!el) return;
        eligiendo = el.hidden ? id : null;
        el.hidden = !eligiendo; b?.setAttribute('aria-pressed', String(!!eligiendo));
        if (eligiendo) { cerrarDist(); G.$('.chip', el)?.focus({ preventScroll: true }); }
      }
      const cerrar = () => {
        if (sel === null) return;
        sel = null; comp = null; eligiendo = null;
        cerrarDist();
        cambiarVista(listaHtml(), false);
        marcarSeleccion(); enfocarAltura();
        vistaNacional(1500);
      };

      // Detiene el recorrido con cualquier clic que no sea de los controles que lo acompañan (métrica, marca, tiempo).
      root.addEventListener('click', e => {
        if (tour && !e.target.closest('[data-tour],[data-tiempo],[data-metrica],[data-marcas],[data-pop],[data-modo],[data-dist-cerrar],.pul-cap')) detenerRecorrido(false);
      }, true);
      root.addEventListener('click', e => {
        if (popAbierto && !e.target.closest('[data-pop],[data-marcas]')) cerrarPop();
        const t = e.target.closest('[data-reg],[data-oport],[data-cerrar],[data-modo],[data-metrica],[data-marcas],[data-marca],[data-play],[data-tour],[data-comparar],[data-con],[data-intercambiar],[data-dist],[data-dist-cerrar],[data-camion],[data-mes-k]');
        if (!t) return;
        const ds = t.dataset;
        if (ds.reg) abrirRegion(ds.reg, { tarjeta: t.classList.contains('pul-pt') });
        else if (t.hasAttribute('data-oport')) abrirOportunidad();
        else if (t.hasAttribute('data-cerrar')) cerrar();
        else if (ds.modo) cambiarModo(ds.modo === '3d');
        else if (ds.metrica) ponerMetrica(ds.metrica);
        else if (t.hasAttribute('data-marcas')) { if (popAbierto) cerrarPop(); else abrirPop(); }
        else if (t.hasAttribute('data-marca')) { cerrarPop(); ponerMarca(ds.marca || null); }
        else if (t.hasAttribute('data-play')) reproducir();
        else if (t.hasAttribute('data-tour')) { if (tour) detenerRecorrido(true); else iniciarRecorrido(); }
        else if (ds.comparar) mostrarElegir(ds.comparar);
        else if (ds.con) abrirComparacion(eligiendo || sel, ds.con);
        else if (t.hasAttribute('data-intercambiar')) { if (comp) abrirComparacion(comp[1], comp[0], true); }
        else if (ds.dist) { if (distAbierta === ds.dist) cerrarDist(); else abrirDist(ds.dist); }
        else if (t.hasAttribute('data-dist-cerrar')) cerrarDist();
        else if (ds.camion) { const c = camiones(true).find(x => x.clave === ds.camion); if (c) abrirCamion(c); }
        else if (ds.mesK !== undefined) { pausar(); ponerMes(+ds.mesK); }
      });
      // Esc: primero lo que está encima (marcas, recorrido, tarjeta, elegir), luego el panel. Va en captura para que
      // la tarjeta del camión (nucleo.js) se cierre sola sin cerrar también lo de abajo.
      const alTeclear = e => {
        if (e.key !== 'Escape' || document.querySelector('.cm-capa')) return;
        if (popAbierto) return cerrarPop();
        if (tour) return detenerRecorrido(true);
        if (distAbierta) return cerrarDist();
        if (eligiendo) return mostrarElegir(eligiendo);
        if (sel !== null) cerrar();
      };
      document.addEventListener('keydown', alTeclear, true);
      ctx.alSalir(() => document.removeEventListener('keydown', alTeclear, true));

      // ---- métrica, marca y mes ----
      function ponerMetrica(m) {
        if (!TITULO[m] || m === est.metrica) return;
        est.metrica = m;
        G.$$('[data-metrica]', root).forEach(b => { const on = b.dataset.metrica === m; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
        refrescar(1050);
      }
      function ponerMarca(id) {
        if (id === est.marca) return;
        est.marca = id && G.marca(id) ? id : null;
        G.$('[data-marcas]', root).innerHTML = marcaBtnHtml();
        pop.innerHTML = popHtml();
        refrescar(1100);
        if (est.marca) G.toast(`Mapa de ${G.marca(est.marca).nombre}: ventas por región y su peso frente al país.`);
      }
      function ponerMes(k, dur = 850) {
        k = clamp(Math.round(k), 0, 11);
        if (k === est.mes) return;
        est.mes = k; refrescar(dur);
      }
      function abrirPop() { popAbierto = true; pop.hidden = false; cab.classList.add('abierta'); G.$('[data-marcas]', root).setAttribute('aria-expanded', 'true'); G.$('.pul-chipm.on', pop)?.focus({ preventScroll: true }); }
      function cerrarPop() { if (!popAbierto) return; popAbierto = false; if (pop.contains(document.activeElement)) G.$('[data-marcas]', root).focus({ preventScroll: true }); pop.hidden = true; cab.classList.remove('abierta'); G.$('[data-marcas]', root).setAttribute('aria-expanded', 'false'); }
      function refrescar(dur) {
        aplicarEstado(dur);
        G.$('[data-tit]', root).textContent = TITULO[est.metrica];
        G.$('[data-cod]', root).innerHTML = codHtml();
        G.$('[data-ley]', root).innerHTML = leyendaHtml();
        actualizarTiempo(); actualizarEtiquetas();
        if (sel === null) actualizarLista();
        else if (sel === 'cmp') { vistaActual.innerHTML = compHtml(regPor(comp[0]), regPor(comp[1]), true); }
        else if (sel !== 'valle') {
          if (ultimaMarca !== est.marca) { ultimaMarca = est.marca; eligiendo = null; vistaActual.innerHTML = detalleHtml(regPor(sel), true); }
          else { const s = G.$('[data-sec-meses]', vistaActual); if (s) s.innerHTML = mesesHtml(regPor(sel)); }
        }
        if (tour) { const cp = G.$('.pul-cap [data-frase]', escena); if (cp) cp.innerHTML = frase(cp.closest('.pul-cap').dataset.pid); }
      }
      function actualizarLista() {
        const ol = G.$('.pul-lista', vistaActual); if (!ol) return;
        const sub = G.$('[data-lista-sub]', vistaActual), mes = G.$('[data-lista-mes]', vistaActual);
        if (sub) sub.textContent = subLista();
        if (mes) mes.textContent = mesLargo(est.mes);
        const lis = new Map(G.$$('li[data-li]', ol).map(li => [li.dataset.li, li]));
        const antes = new Map([...lis].map(([k, li]) => [k, li.getBoundingClientRect().top]));
        const valle = lis.get('valle');
        filasLista().forEach(f => {
          const li = lis.get(f.r.id); if (!li) return;
          const b = li.firstElementChild;
          b.style.setProperty('--c', f.col); b.style.setProperty('--ct', f.colT);
          b.setAttribute('aria-label', `${f.r.nombre}: ${f.valor}, ${f.aria}`);
          G.$('.pul-reg-b i', b).style.width = f.ancho * 100 + '%';
          G.$('.pul-reg-b b', b).style.left = f.marca * 100 + '%';
          G.$('.pul-reg-v', b).textContent = f.valor;
          G.$('.pul-reg-p', b).textContent = f.der;
          ol.insertBefore(li, valle);
        });
        if (reducir) return;
        // FLIP: cada fila se desliza desde donde estaba hasta su nuevo puesto.
        lis.forEach((li, k) => { const dy = antes.get(k) - li.getBoundingClientRect().top; if (Math.abs(dy) > 1) li.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 560, easing: 'cubic-bezier(.2,.7,.2,1)' }); });
      }
      function actualizarTiempo() {
        const n = nacional(), m = est.marca && G.marca(est.marca);
        G.$('[data-mes]', dock).textContent = mesLargo(est.mes);
        G.$('[data-mes-v]', dock).innerHTML = `${m ? G.esc(m.nombre) : 'País'}: <b>${G.mill(n.ventas)}</b> · ${G.pct(n.ventas / n.meta * 100, 0)} de la meta · ${signo(n.crece)} vs. 2025`;
        pista.style.setProperty('--p', est.mes / 11 * 100 + '%');
        pista.setAttribute('aria-valuenow', est.mes); pista.setAttribute('aria-valuetext', mesLargo(est.mes));
        G.$$('[data-tick]', pista).forEach((s, k) => { s.classList.toggle('on', k === est.mes); s.classList.toggle('pas', k < est.mes); });
      }
      function actualizarEtiquetas() {
        PTS.forEach(p => {
          if (!p.reg || !p.small) return;
          const r = regPor(p.reg), d = dato(r);
          p.small.textContent = fmtMetrica(valorMetrica(d)); p.w = 0;
          p.el.setAttribute('aria-label', `${r.nombre}, ${r.ciudad}: ${G.mill(d.ventas)}, ${G.pct(d.ventas / d.meta * 100, 0)} de la meta. Ver el distribuidor`);
        });
      }
      actualizarTiempo();

      // ---- línea de tiempo ----
      function reproducir() {
        if (jugando) return pausar();
        jugando = true; pintarPlay();
        const paso = () => {
          if (!jugando) return;
          if (est.mes >= 11) return pausar();
          ponerMes(est.mes + 1, 950); playT = timer(paso, 1350);
        };
        if (est.mes >= 11) { ponerMes(0, 900); playT = timer(paso, 1500); } else paso();
      }
      function pausar() { if (!jugando) return; jugando = false; quitarTimer(playT); pintarPlay(); }
      function pintarPlay() {
        const b = G.$('[data-play]', dock);
        b.innerHTML = jugando ? ICO.pausa : ICO.play; b.classList.toggle('on', jugando);
        b.setAttribute('aria-label', jugando ? 'Pausar' : 'Reproducir los últimos 12 meses');
      }
      const mesEn = x => { const b = pista.getBoundingClientRect(), l = b.left + 14, w = b.width - 28; return Math.round(clamp((x - l) / w, 0, 1) * 11); };
      pista.addEventListener('pointerdown', e => { pausar(); arrastre = true; try { pista.setPointerCapture(e.pointerId); } catch (err) { /* opcional */ } ponerMes(mesEn(e.clientX), 600); });
      pista.addEventListener('pointermove', e => { if (arrastre) ponerMes(mesEn(e.clientX), 480); });
      const soltar = () => { arrastre = false; };
      pista.addEventListener('pointerup', soltar); pista.addEventListener('pointercancel', soltar);
      pista.addEventListener('keydown', e => {
        const k = { ArrowLeft: est.mes - 1, ArrowDown: est.mes - 1, ArrowRight: est.mes + 1, ArrowUp: est.mes + 1, Home: 0, End: 11 }[e.key];
        if (k === undefined) return;
        e.preventDefault(); pausar(); ponerMes(k);
      });

      // ---- tarjeta del distribuidor ----
      function abrirDist(id) {
        if (!regPor(id)) return;
        distAbierta = id; pintarDist();
        dist.classList.add('on'); dist.setAttribute('aria-hidden', 'false');
        if (!mapa) dist.style.transform = `translate3d(${Math.max(10, W - anchoLado() - distDim[0] - 16)}px,80px,0)`;
      }
      function pintarDist() { if (!distAbierta) return; dist.innerHTML = distHtml(regPor(distAbierta)); distDim = [dist.offsetWidth || 292, dist.offsetHeight || 280]; }
      function cerrarDist() { if (!distAbierta) return; distAbierta = null; dist.classList.remove('on'); dist.setAttribute('aria-hidden', 'true'); }
      const refrescoDist = setInterval(() => { if (vivo && distAbierta) { camiones(true); pintarDist(); } }, 5000);
      ctx.alSalir(() => clearInterval(refrescoDist));
      // Un despacho nuevo (desde la Bodega o Pedidos en ruta) aparece de inmediato en su arco.
      ctx.alSalir(G.escuchar?.('despacho', d => {
        camiones(true);
        if (!vivo) return;
        const reg = DESTINO_REG[d.destino];
        if (reg) destellos.set(reg, performance.now());
        if (distAbierta && distAbierta === reg) pintarDist();
        G.toast(`Salió ${d.placa} de Cota hacia ${nombreDestino(d.destino)}: ya va en el mapa.`);
      }));

      // ---- recorrido guiado ----
      const RUMBOS = [-16, 10, -6, 16, -12, 6, -20, 12, -4, -10];
      const esperar = ms => new Promise(ok => timer(ok, ms));
      async function iniciarRecorrido() {
        cancelarEntrada(); pausar(); cerrarPop(); cerrarDist();
        eligiendo = null;
        const id = ++tourSeq; tour = id;
        const paradas = [...REG].sort((a, b) => b.ventas - a.ventas).map(r => r.id).concat('valle');
        for (let k = 0; k < paradas.length; k++) {
          if (tour !== id) return;
          const pid = paradas[k], dwell = reducir ? 4200 : 6400;
          if (pid === 'valle') abrirOportunidad({ tour: true, bearing: RUMBOS[k] });
          else abrirRegion(pid, { tour: true, bearing: RUMBOS[k] });
          pintarTour(k, paradas.length, pid, dwell);
          await esperar(1900); if (tour !== id) return;
          // Ya en la región: si hay camiones hacia allá, aparece la tarjeta del distribuidor.
          if (pid !== 'valle' && camionesDe(pid).some(c => c.enRuta)) timer(() => { if (tour === id && sel === pid) abrirDist(pid); }, 500);
          if (mapa && !reducir && modo3d) mapa.easeTo({ bearing: mapa.getBearing() + (k % 2 ? -8 : 8), duration: dwell - 2000, easing: t => t, essential: true });
          await esperar(dwell - 1900);
        }
        if (tour !== id) return;
        detenerRecorrido(true);
        G.toast('Fin del recorrido: nueve regiones y una oportunidad.');
      }
      function pintarTour(k, n, pid, dwell) {
        const b = G.$('[data-tour]', dock);
        b.classList.add('on'); b.innerHTML = `${ICO.detener}<span>Detener · ${k + 1}/${n}</span>`;
        let cp = G.$('.pul-cap', escena);
        if (!cp) { cp = document.createElement('div'); cp.className = 'pul-flot pul-cap'; cp.setAttribute('role', 'status'); escena.appendChild(cp); }
        cp.dataset.pid = pid;
        timer(() => { capFin = cp.isConnected ? cp.offsetTop + cp.offsetHeight : 0; }, 0);
        cp.innerHTML = `<small><span>Recorrido · ${k + 1} de ${n}</span><span>${mesLargo(est.mes)}</span></small><b>${pid === 'valle' ? SC.region + ', oportunidad' : regPor(pid).nombre}</b><p data-frase>${frase(pid)}</p><span class="prog"><i style="--dur:${dwell}ms"></i></span>`;
      }
      function detenerRecorrido(volver) {
        if (!tour) return;
        tour = 0; capFin = 0;
        G.$('.pul-cap', escena)?.remove();
        const b = G.$('[data-tour]', dock); b.classList.remove('on'); b.innerHTML = `${ICO.tour}<span>Recorrido</span>`;
        try { mapa?.stop(); } catch (e) { /* sin mapa */ }
        if (volver) cerrar();
      }

      // ---- puntos de ciudades (HTML encima del mapa) ----
      const IZQ = ['eje', 'antioquia'];
      const PTS = [
        { id: 'cota', coord: COTA, depto: 'Cundinamarca', foco: 'bogota', clase: 'bodega arriba', html: 'Bodega Cota', etiqueta: 'Bodega de Cota, de donde salen los despachos' },
        ...REG.map((r, k) => ({ id: r.id, reg: r.id, foco: r.id, coord: r.coord, depto: DEPTO_CIUDAD[r.id], clase: IZQ.includes(r.id) ? 'izq' : '', html: `${r.ciudad}<small>${G.mill(r.ventas)}</small>`, etiqueta: `${r.nombre}, ${r.ciudad}: ${G.mill(r.ventas)}, ${G.pct(r.cumpl * 100, 0)} de la meta. Ver el distribuidor`, d: k * 0.29 })),
        { id: 'cali', coord: SC.coord, depto: SC.region, clase: 'cali izq', html: 'Cali<small>por confirmar</small>', etiqueta: 'Cali, Valle del Cauca: no figura distribuidor. Ver el escenario', oport: true },
        { id: 'pot', coord: [-76.35, 3.95], depto: SC.region, clase: 'pot', html: `Potencial supuesto ${G.mill(SC.potencial)} al mes`, etiqueta: '' },
      ];
      PTS.forEach(p => {
        const b = document.createElement('button');
        b.className = 'pul-pt ' + p.clase;
        b.innerHTML = `<i style="--d:${p.d || 0}s"></i><span>${p.html}</span>`;
        b.setAttribute('aria-label', p.etiqueta);
        if (p.reg) b.dataset.reg = p.reg;
        if (p.oport) b.dataset.oport = '';
        if (p.id === 'cota' || p.id === 'pot') { b.tabIndex = -1; b.removeAttribute('aria-label'); b.setAttribute('aria-hidden', 'true'); }
        puntos.appendChild(b);
        p.el = b; p.small = p.reg ? G.$('small', b) : null;
      });
      const marcarSeleccion = () => {
        const ids = focoIds(), hay = ids.length > 0, valle = ids[0] === 'valle';
        const en = p => ids.includes(p.reg) || (valle && p.id === 'cali');
        G.$('.pul-oport', root).classList.toggle('oculta', hay);
        PTS.find(p => p.id === 'pot')?.el.classList.toggle('ver', valle);
        PTS.forEach(p => {
          p.el.classList.toggle('sel', hay && en(p));
          p.el.classList.toggle('apagado', hay && p.id !== 'cota' && p.id !== 'pot' && !en(p));
          p.el.classList.toggle('cmp-a', sel === 'cmp' && p.reg === comp[0]);
          p.el.classList.toggle('cmp-b', sel === 'cmp' && p.reg === comp[1]);
        });
        if (mapa && mapa.getSource('deptos')) {
          DEPTOS.features.forEach(f => {
            const on = !hay || ids.includes(f.properties.region) || (valle && f.properties.tipo === 'valle');
            mapa.setFeatureState({ source: 'deptos', id: f.id }, { apagado: !on });
          });
        }
        if (svgPlano) G.$$('path[data-depto]', svgPlano).forEach(p => { p.style.opacity = !hay || ids.includes(p.dataset.region) || (valle && p.dataset.tipo === 'valle') ? 1 : 0.3; });
      };

      // ---- lienzo de los arcos (2D, encima del mapa) ----
      const lienzo = G.$('[data-arcos]', root), c2 = lienzo.getContext('2d'), franja = G.$('[data-mapa]', root);
      const medir = () => {
        dpr = Math.min(devicePixelRatio || 1, 2);
        W = franja.clientWidth; H = franja.clientHeight; dockAlto = apilado() ? 0 : dock.offsetHeight;
        lienzo.width = Math.round(W * dpr); lienzo.height = Math.round(H * dpr);
      };
      medir();
      const ro = new ResizeObserver(() => { medir(); });
      ro.observe(escena);
      ctx.alSalir(() => ro.disconnect());
      const tip = G.tip(escena);

      // ---- carga de MapLibre ----
      let maplibregl;
      try { maplibregl = await G.lib.maplibre(); }
      catch (err) { console.error(err); }
      if (!ctx.vigente()) return;
      if (!maplibregl) { planoSvg('No se pudo cargar la librería de mapas. Se muestra un mapa simplificado.'); return; }

      // Prueba de WebGL antes de crear el mapa.
      const prueba = document.createElement('canvas');
      if (!(prueba.getContext('webgl2') || prueba.getContext('webgl'))) { planoSvg('Este equipo no tiene WebGL activo. Se muestra un mapa simplificado.'); return; }

      const contMapa = G.$('[data-mapa]', root);
      const camInicial = { center: [-70.5, 3.5], zoom: 3.1, pitch: 0, bearing: 12 };
      try {
        mapa = new maplibregl.Map({
          container: contMapa, style: G.MAPA_ESTILO, ...camInicial, attributionControl: { compact: true },
          maxPitch: 70, minZoom: 1.2, maxZoom: 9, fadeDuration: 0, dragRotate: true, pitchWithRotate: true, renderWorldCopies: false,
          cancelPendingTileRequestsWhileZooming: true,
        });
      } catch (err) { console.error(err); planoSvg('El mapa 3D no pudo arrancar en este equipo. Se muestra un mapa simplificado.'); return; }
      ctx.alSalir(() => { try { mapa.remove(); } catch (e) { /* ya removido */ } mapa = null; });
      mapa.keyboard.disable(); // las flechas no deben mover el mapa mientras se navega el panel con teclado

      let estiloListo = false, caido = false;
      const caer = motivo => {
        if (caido || !vivo) return;
        caido = true;
        try { mapa?.remove(); } catch (e) { /* ya removido */ }
        mapa = null;
        planoSvg(motivo);
      };
      mapa.on('error', ev => {
        const msg = String(ev?.error?.message || '');
        if (!estiloListo && !ev.sourceId && !/sprite|glyph|image/i.test(msg)) caer('El mapa no cargó (conexión lenta o sin acceso). Se muestra un mapa simplificado con los mismos datos.');
      });
      // Sin estilo en 10 s: mapa SVG. Sin teselas del mapa base en 15 s: el mapa sigue con los departamentos y se avisa.
      G.conPlazo(new Promise(ok => mapa.once('style.load', ok)), 10000, 'el mapa').catch(() => caer('La conexión está lenta: el mapa no cargó. Se muestra un mapa simplificado con los mismos datos.'));
      G.conPlazo(new Promise(ok => mapa.once('load', ok)), 15000, 'el mapa base').catch(() => { if (mapa && !caido) aviso('El mapa base carga lento. Los departamentos y los datos ya están.'); });

      // Filtros de positron sin propiedades faltantes (evita avisos en consola). Ver G.limpiarEstilo en nucleo.js.
      mapa.once('load', () => { if (vivo && mapa) try { G.limpiarEstilo?.(mapa); } catch (e) { /* opcional */ } });
      mapa.on('style.load', () => {
        if (!vivo || !mapa) return;
        estiloListo = true;
        try { prepararEstilo(); } catch (err) { console.error(err); }
        G.$('[data-carga]', root)?.remove();
        if (reducir) { mapa.jumpTo(camaraNacional()); aplicarAltura(); arrancarArcos(); return; }
        // Vuelo de entrada: del continente a Colombia, inclinando la cámara mientras crecen los bloques.
        // Cualquier interacción (arrastrar, rueda, 2D/3D, abrir una región) la cancela; nunca pisa el modo elegido.
        entrada = true;
        entradaT.push(timer(() => {
          if (!entrada || !mapa) return;
          mapa.flyTo({ ...camaraNacional(), duration: 4600, curve: 1.25, speed: 0.6, essential: true, easing: t => 1 - Math.pow(1 - t, 3) });
          mapa.once('moveend', () => { entrada = false; encenderRelieve(); });
          entradaT.push(timer(() => animarFactor(modo3d ? 1 : 0, 2400), 2100));
          entradaT.push(timer(() => arrancarArcos(), 2600));
        }, 350));
        ['mousedown', 'wheel', 'touchstart'].forEach(t => mapa.getCanvasContainer().addEventListener(t, () => {
          if (tour) detenerRecorrido(false);
          if (entrada) { mapa.stop(); cancelarEntrada(); }
        }, { passive: true }));
      });

      // Zoom para que Colombia quepa en el área libre (sin el panel lateral). En 3D la inclinación acorta el país: se acerca más.
      function zoomPais() {
        const pad = relleno(), w = Math.max(W - pad.left - pad.right, 200), h = Math.max(H - pad.top - pad.bottom, 200);
        const merc = l => Math.log(Math.tan(Math.PI / 4 + l * Math.PI / 360));
        const fy = (merc(CAJA_CO[1][1]) - merc(CAJA_CO[0][1])) / (2 * Math.PI) * 512, fx = (CAJA_CO[1][0] - CAJA_CO[0][0]) / 360 * 512;
        return Math.log2(Math.min(w / fx, h / fy));
      }
      // El relieve se enciende al llegar: así no se piden (y cancelan) teselas de relieve durante el vuelo.
      function encenderRelieve() { if (vivo && mapa && mapa.getLayer('pul-relieve')) mapa.setLayoutProperty('pul-relieve', 'visibility', 'visible'); }
      function cancelarEntrada() {
        if (!entrada) return;
        entrada = false;
        entradaT.forEach(clearTimeout); entradaT.length = 0;
        encenderRelieve(); arrancarArcos();
        animarFactor(modo3d ? 1 : 0, 900);
      }
      function camaraNacional() {
        return { center: modo3d ? [-73.6, 3.2] : [-73.4, 4.3], zoom: zoomPais() + (modo3d ? 1.0 : 0.15), pitch: modo3d ? 52 : 0, bearing: modo3d ? -14 : 0, padding: relleno() };
      }
      function vistaNacional(dur) {
        if (!mapa) return;
        const cam = camaraNacional();
        reducir ? mapa.jumpTo(cam) : mapa.flyTo({ ...cam, duration: dur, curve: 1.2, essential: true });
      }
      function volarA(caja, maxZoom, rumbo) {
        if (!mapa) return;
        const pad = relleno(), w = Math.max(W - pad.left - pad.right, 200), h = Math.max(H - pad.top - pad.bottom, 200);
        const merc = l => Math.log(Math.tan(Math.PI / 4 + l * Math.PI / 360));
        const fy = (merc(caja[1][1]) - merc(caja[0][1])) / (2 * Math.PI) * 512, fx = (caja[1][0] - caja[0][0]) / 360 * 512;
        const z = Math.min(Math.log2(Math.min(w / fx, h / fy)) + (modo3d ? 0.25 : 0), maxZoom);
        const centro = [(caja[0][0] + caja[1][0]) / 2, (caja[0][1] + caja[1][1]) / 2 - (modo3d ? (caja[1][1] - caja[0][1]) * 0.18 : 0)];
        const destino = { center: centro, zoom: z, pitch: modo3d ? 50 : 0, bearing: modo3d ? (rumbo ?? -10) : 0, padding: pad };
        reducir ? mapa.jumpTo(destino) : mapa.flyTo({ ...destino, duration: 1700, curve: 1.3, essential: true });
      }
      function volarSel(rumbo) {
        if (sel === null) return vistaNacional(1300);
        if (sel === 'valle') return volarA(CAJA_VALLE, 6.6, rumbo);
        const ids = focoIds();
        volarA(cajaDe(ids.flatMap(id => regPor(id).departamentos)), ids.length > 1 ? 6.2 : 6.6, rumbo);
      }

      function prepararEstilo() {
        // Menos ruido: sin etiquetas de ciudades, estados ni vías (las ciudades de Gesto se dibujan aparte).
        ['label_city', 'label_city_capital', 'label_state', 'label_town', 'label_village', 'label_other', 'airport',
          'highway-name-path', 'highway-name-minor', 'highway-name-major', 'highway-shield-non-us', 'highway-shield-us-interstate', 'road_shield_us']
          .forEach(id => { if (mapa.getLayer(id)) mapa.setLayoutProperty(id, 'visibility', 'none'); });
        ['label_country_1', 'label_country_2', 'label_country_3', 'water_name_point_label', 'water_name_line_label'].forEach(id => {
          if (!mapa.getLayer(id)) return;
          mapa.setLayoutProperty(id, 'text-field', ['coalesce', ['get', 'name:es'], ['get', 'name']]);
          if (/country/.test(id)) { const f = mapa.getFilter(id); mapa.setFilter(id, f ? ['all', f, ['!=', ['get', 'name'], 'Colombia']] : ['!=', ['get', 'name'], 'Colombia']); }
        });
        try {
          mapa.setSky({ 'sky-color': '#EEF2EE', 'horizon-color': '#F4F6F3', 'fog-color': '#F4F6F3', 'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.7, 'fog-ground-blend': 0.85, 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.9, 4, 0.5, 7, 0] });
        } catch (e) { /* cielo opcional */ }
        const antes = mapa.getLayer('waterway') ? 'waterway' : undefined;
        const antes2 = mapa.getLayer('boundary_3') ? 'boundary_3' : undefined;
        mapa.addSource('relieve', { type: 'raster-dem', tiles: [G.TERRENO], encoding: 'terrarium', tileSize: 256, maxzoom: 10 });
        mapa.addLayer({ id: 'pul-relieve', type: 'hillshade', source: 'relieve', layout: { visibility: reducir ? 'visible' : 'none' }, paint: { 'hillshade-exaggeration': 0.38, 'hillshade-shadow-color': '#7C877F', 'hillshade-highlight-color': '#FFFFFF', 'hillshade-accent-color': '#9AA59D', 'hillshade-illumination-direction': 315 } }, antes);
        mapa.addSource('deptos', { type: 'geojson', data: DEPTOS });
        escribirEstados();
        mapa.addLayer({ id: 'pul-plano', type: 'fill', source: 'deptos', filter: ['!=', ['get', 'tipo'], 'red'],
          paint: { 'fill-color': ['match', ['get', 'tipo'], 'valle', COL.valle, COL.sin], 'fill-opacity': ['case', ['boolean', ['feature-state', 'hover'], false], 1, ['match', ['get', 'tipo'], 'valle', 0.9, 0.78]] } }, antes);
        mapa.addLayer({ id: 'pul-borde', type: 'line', source: 'deptos', paint: { 'line-color': ['match', ['get', 'tipo'], 'red', '#FFFFFF', '#F7F9F7'], 'line-width': ['interpolate', ['linear'], ['zoom'], 3, 0.4, 7, 1.4], 'line-opacity': 0.9 } }, antes2);
        mapa.addLayer({ id: 'pul-valle-borde', type: 'line', source: 'deptos', filter: ['==', ['get', 'tipo'], 'valle'], paint: { 'line-color': '#C98A0E', 'line-width': 1.6, 'line-dasharray': [2, 1.6] } }, antes2);
        mapa.addLayer({ id: 'pul-3d', type: 'fill-extrusion', source: 'deptos', filter: ['==', ['get', 'tipo'], 'red'],
          paint: { 'fill-extrusion-color': colorExpr(), 'fill-extrusion-height': alturaExpr(factor), 'fill-extrusion-base': 0, 'fill-extrusion-opacity': 0.94, 'fill-extrusion-vertical-gradient': true } }, antes2);
        mapa.addLayer({ id: 'pul-valle-3d', type: 'fill-extrusion', source: 'deptos', filter: ['==', ['get', 'tipo'], 'valle'],
          paint: { 'fill-extrusion-color': '#E2B04A', 'fill-extrusion-height': alturaExpr(factor), 'fill-extrusion-opacity': 0.32 } }, antes2);
        mezPintado = mez;
        try { mapa.setLight({ anchor: 'viewport', color: '#FFFFFF', intensity: 0.42, position: [1.3, 200, 40] }); } catch (e) { /* luz opcional */ }

        // Interacción: camiones y arcos (dibujados en el lienzo) primero, luego los departamentos.
        let hoverId = null;
        const ponerHover = id => {
          if (hoverId === id) return;
          if (hoverId !== null) mapa.setFeatureState({ source: 'deptos', id: hoverId }, { hover: false });
          hoverId = id;
          if (id !== null) mapa.setFeatureState({ source: 'deptos', id }, { hover: true });
        };
        mapa.on('mousemove', e => {
          const { x, y } = e.point, cv = mapa.getCanvas();
          const c = camionEn(x, y);
          if (c) { ponerHover(null); arcoHover = c.reg; tip.mostrar(tipCamion(c), x, y); cv.style.cursor = 'pointer'; return; }
          const A = arcoEn(x, y);
          if (A) { ponerHover(null); arcoHover = A.r.id; tip.mostrar(tipArco(A.r), x, y); cv.style.cursor = 'pointer'; return; }
          arcoHover = null;
          const f = mapa.queryRenderedFeatures(e.point, { layers: ['pul-3d', 'pul-plano'] })[0];
          if (!f) { ponerHover(null); tip.ocultar(); cv.style.cursor = ''; return; }
          ponerHover(f.id);
          tip.mostrar(tipDepto(f.properties), x, y);
          cv.style.cursor = f.properties.region || f.properties.tipo === 'valle' ? 'pointer' : '';
        });
        mapa.getCanvas().addEventListener('mouseleave', () => { ponerHover(null); arcoHover = null; tip.ocultar(); });
        mapa.on('click', e => {
          const { x, y } = e.point;
          const c = camionEn(x, y); if (c) { tip.ocultar(); return abrirCamion(c); }
          const A = arcoEn(x, y); if (A) { tip.ocultar(); return abrirRegion(A.r.id, { tarjeta: true }); }
          const f = mapa.queryRenderedFeatures(e.point, { layers: ['pul-3d', 'pul-plano'] })[0];
          if (!f) return;
          if (f.properties.region) abrirRegion(f.properties.region);
          else if (f.properties.tipo === 'valle') abrirOportunidad();
        });
        marcarSeleccion();
      }

      // Altura con aparición escalonada desde Cota: cada departamento arranca un poco después según su distancia.
      // La altura base mezcla a0 y a1 (feature-state) con "mez". Con regiones abiertas, las demás bajan casi al piso.
      function alturaExpr(f) {
        const p = ['min', 1, ['max', 0, ['-', f * 1.9, ['*', ['get', 'orden'], 0.065]]]];
        const e = ['-', 1, ['^', ['-', 1, p], 3]];
        const alto = mez >= 1 ? ['coalesce', ['feature-state', 'a1'], 0]
          : ['+', ['*', ['coalesce', ['feature-state', 'a0'], 0], 1 - mez], ['*', ['coalesce', ['feature-state', 'a1'], 0], mez]];
        const base = ['*', alto, f >= 1 ? 1 : e];
        if (otros >= 0.999 || !focoAlt) return base;
        const es = focoAlt[0] === 'valle' ? ['==', ['get', 'tipo'], 'valle'] : ['in', ['get', 'region'], ['literal', focoAlt]];
        return ['*', base, ['case', es, selK(), otros]];
      }
      function colorExpr() {
        const col = k => ['to-color', ['coalesce', ['feature-state', k], COL.sin]];
        return ['case',
          ['boolean', ['feature-state', 'apagado'], false], COL.apagado,
          ['boolean', ['feature-state', 'hover'], false], col('hc'),
          mez >= 1 ? col('c1') : ['interpolate', ['linear'], mez, 0, col('c0'), 1, col('c1')]];
      }
      // Al acercarse a una región su bloque baja a menos de la mitad (de cerca, la altura nacional tapa la vista);
      // las demás bajan casi al piso.
      const selK = () => 0.38 + 0.62 * otros;
      const fFoco = reg => !focoAlt ? 1 : focoAlt.includes(reg) ? selK() : otros;
      function aplicarAltura() {
        if (!mapa || !mapa.getLayer('pul-3d')) return;
        const ex = alturaExpr(factor);
        mapa.setPaintProperty('pul-3d', 'fill-extrusion-height', ex);
        mapa.setPaintProperty('pul-valle-3d', 'fill-extrusion-height', ex);
        if (mez !== mezPintado) { mezPintado = mez; mapa.setPaintProperty('pul-3d', 'fill-extrusion-color', colorExpr()); }
      }
      function animar(nombre, leer, poner, meta, dur, ease) {
        const ini = leer(), t0 = performance.now(), id = (anims[nombre] = (anims[nombre] || 0) + 1);
        if (reducir || Math.abs(ini - meta) < 1e-4) { poner(meta); aplicarAltura(); return; }
        const paso = t => {
          if (id !== anims[nombre]) return;
          const p = clamp((t - t0) / dur, 0, 1);
          poner(ini + (meta - ini) * (ease ? ease(p) : meta > ini ? p : 1 - Math.pow(1 - p, 2)));
          aplicarAltura();
          if (p < 1) raf(paso);
        };
        raf(paso);
      }
      const animarFactor = (meta, dur) => animar('f', () => factor, v => { factor = v; }, meta, dur);
      function enfocarAltura() {
        const ids = focoIds();
        if (ids.length) { focoAlt = ids.slice(); animar('o', () => otros, v => { otros = v; }, 0, 900); }
        else animar('o', () => otros, v => { otros = v; if (v >= 0.999) focoAlt = null; }, 1, 1100);
      }
      function cambiarModo(es3d) {
        if (es3d === modo3d) return;
        modo3d = es3d;
        cancelarEntrada();
        G.$$('[data-modo]', root).forEach(b => { const on = (b.dataset.modo === '3d') === es3d; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
        if (!mapa) return;
        animarFactor(es3d ? 1 : 0, es3d ? 1600 : 900);
        volarSel();
      }

      // ---- arcos de despacho y camiones en ruta ----
      // Altura en píxeles de un bloque de "m" metros en ese punto de la pantalla (perspectiva incluida).
      const MPG = 111320;
      function elevar(ll, metros) {
        const p = mapa.project(ll);
        if (!metros) return p;
        const pe = mapa.project([ll[0] + 0.05, ll[1]]), pn = mapa.project([ll[0], ll[1] + 0.05]);
        const pitch = mapa.getPitch() * Math.PI / 180;
        const dE = Math.hypot(pe.x - p.x, pe.y - p.y) / (0.05 * MPG * Math.cos(ll[1] * Math.PI / 180));
        const dN = Math.hypot(pn.x - p.x, pn.y - p.y) / (0.05 * MPG);
        const s = Math.sqrt((dE * dE + dN * dN) / (1 + Math.cos(pitch) ** 2));
        return { x: p.x, y: p.y - metros * s * Math.sin(pitch) };
      }
      const VERDE = [31, 107, 67];
      const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
      const ARCOS = REG.filter(r => r.id !== 'bogota').map(r => ({ r, peso: r.ventas / 1300, cometas: r.ventas > 900 ? 3 : r.ventas > 500 ? 2 : 1, vel: 0.16 + (r.i % 3) * 0.02 }));
      ARCOS.unshift({ r: regPor('bogota'), peso: 1.1, cometas: 3, vel: 0.5 });
      const arcoPor = Object.fromEntries(ARCOS.map(A => [A.r.id, A]));

      const bez = (a, c, b, t) => { const u = 1 - t; return { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y }; };
      function control(a, b) {
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
        const pitch = mapa.getPitch() * Math.PI / 180;
        let nx = -dy / d, ny = dx / d; if (ny > 0) { nx = -nx; ny = -ny; }
        const lado = d * (0.16 + 0.1 * Math.cos(pitch)), alza = d * 0.32 * Math.sin(pitch);
        return { x: (a.x + b.x) / 2 + nx * lado, y: (a.y + b.y) / 2 + ny * lado - alza };
      }
      function trazo(a, c, b, t0, t1) {
        c2.beginPath();
        const N = 28;
        for (let k = 0; k <= N; k++) { const p = bez(a, c, b, t0 + (t1 - t0) * k / N); k ? c2.lineTo(p.x, p.y) : c2.moveTo(p.x, p.y); }
      }
      // Detección de clic y paso del puntero sobre lo que se dibuja en el lienzo.
      const distSeg = (x, y, a, b) => { const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy || 1, t = clamp(((x - a.x) * dx + (y - a.y) * dy) / l, 0, 1); return Math.hypot(x - a.x - t * dx, y - a.y - t * dy); };
      function arcoEn(x, y) {
        if (!arcosOn) return null;
        let mejor = null, md = 7;
        ARCOS.forEach(A => {
          if (!A.geo || !A.listo) return;
          const { a, c, b } = A.geo; let prev = a;
          for (let k = 1; k <= 24; k++) { const p = bez(a, c, b, k / 24), d = distSeg(x, y, prev, p); if (d < md) { md = d; mejor = A; } prev = p; }
        });
        return mejor;
      }
      function camionEn(x, y) {
        if (!arcosOn) return null;
        let mejor = null, md = 11;
        camiones().forEach(c => { if (!c.q) return; const d = Math.hypot(c.q.x - x, c.q.y - y); if (d < md) { md = d; mejor = c; } });
        return mejor;
      }
      // Etiquetas que se pisan: se oculta el texto de la de menor prioridad (queda su punto). Prioridad: lo
      // seleccionado, la bodega y luego las regiones que más venden.
      const cajaEtiqueta = p => {
        const w = p.w || (p.w = p.el.offsetWidth), h = p.h || (p.h = p.el.offsetHeight), q = p.q;
        if (p.clase.includes('arriba')) return [q.x - w / 2, q.y - h + 7, q.x + w / 2, q.y + 7];
        if (p.clase.includes('izq')) return [q.x - w, q.y - 9, q.x + 6, q.y + 11];
        return [q.x - 6, q.y - 9, q.x + w, q.y + 11];
      };
      function despejar(ids) {
        const prio = p => (ids.includes(p.reg) || (ids[0] === 'valle' && p.id === 'cali') ? 1e6 : 0) + (p.id === 'cota' ? 1e5 : p.reg ? regPor(p.reg).ventas : 1);
        const puestas = [];
        PTS.filter(p => p.id !== 'pot' && p.q).sort((a, b) => prio(b) - prio(a)).forEach(p => {
          const c = cajaEtiqueta(p), choca = puestas.some(d => c[0] < d[2] && c[2] > d[0] && c[1] < d[3] && c[3] > d[1]);
          if (p.tapado !== choca) { p.tapado = choca; p.el.classList.toggle('tapado', choca); }
          if (!choca) puestas.push(c);
        });
      }
      function arrancarArcos() {
        if (arcosOn) return; arcosOn = true; t0Arcos = performance.now();
        PTS.forEach((p, k) => timer(() => p.el.classList.add('on'), reducir ? 0 : 120 + k * 90));
        raf(cuadro);
      }
      function cuadro(t) {
        raf(cuadro);
        if (!mapa || document.hidden) return;
        const tt = (t - t0Arcos) / 1000, ahora = performance.now();
        revelado = reducir ? 1 : Math.min(tt / 1.6, 1);
        c2.setTransform(dpr, 0, 0, dpr, 0, 0);
        c2.clearRect(0, 0, W, H);
        const ids = focoIds(), hay = ids.length > 0;
        const a = elevar(COTA, altoAhora('Cundinamarca') * factor * fFoco('bogota'));
        // posiciones de las etiquetas (sobre el techo de su bloque, que cambia con la métrica y el mes)
        PTS.forEach(p => {
          const alto = p.id === 'cali' ? 0 : altoAhora(p.depto) * factor * (p.id === 'pot' ? (focoAlt?.[0] === 'valle' ? selK() : 1) : p.foco ? fFoco(p.foco) : 1);
          const q = elevar(p.coord, alto);
          p.el.style.transform = `translate3d(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px,0)`;
          p.q = q;
        });
        despejar(ids);
        c2.lineCap = 'round';
        // ruta posible a Cali (punteada)
        const qc = PTS.find(p => p.id === 'cali').q, cc = control(a, qc);
        c2.setLineDash([5, 6]); c2.lineDashOffset = reducir ? 0 : -tt * 14;
        c2.strokeStyle = !hay || sel === 'valle' ? 'rgba(201,138,14,.85)' : 'rgba(201,138,14,.25)';
        c2.lineWidth = sel === 'valle' ? 2.4 : 1.6;
        trazo(a, cc, qc, 0, revelado); c2.stroke();
        c2.setLineDash([]);
        // despachos
        ARCOS.forEach((A, k) => {
          const b = PTS.find(p => p.reg === A.r.id).q;
          const atenuado = hay && !ids.includes(A.r.id), encima = arcoHover === A.r.id;
          const c = control(a, b);
          A.geo = { a, c, b };
          const fin = Math.min(Math.max(revelado * 1.4 - k * 0.04, 0), 1);
          A.listo = fin >= 1;
          if (fin <= 0) return;
          const ancho = (atenuado ? 1 : 1.2 + A.peso * 1.6) + (encima ? 1.6 : 0);
          trazo(a, c, b, 0, fin);
          if (!atenuado || encima) { c2.strokeStyle = 'rgba(255,255,255,.75)'; c2.lineWidth = ancho + 3; c2.stroke(); }
          c2.strokeStyle = rgba(VERDE, encima ? 0.95 : atenuado ? 0.14 : 0.7); c2.lineWidth = ancho; c2.stroke();
          if (reducir || (atenuado && !encima) || fin < 1) return;
          for (let j = 0; j < A.cometas; j++) {
            const ph = ((tt * A.vel + j / A.cometas + k * 0.137) % 1 + 1) % 1;
            const cola = 0.14, t1 = ph, t0 = Math.max(0, ph - cola);
            const pa = bez(a, c, b, t0), pb = bez(a, c, b, t1);
            const g = c2.createLinearGradient(pa.x, pa.y, pb.x, pb.y);
            g.addColorStop(0, rgba(VERDE, 0)); g.addColorStop(1, rgba(VERDE, 0.95));
            c2.strokeStyle = g; c2.lineWidth = 2.2 + A.peso * 1.4;
            trazo(a, c, b, t0, t1); c2.stroke();
            c2.beginPath(); c2.arc(pb.x, pb.y, 2.4 + A.peso * 0.8, 0, Math.PI * 2);
            c2.fillStyle = '#fff'; c2.fill(); c2.lineWidth = 1.6; c2.strokeStyle = rgba(VERDE, 1); c2.stroke();
          }
        });
        // destello de un despacho recién creado: anillos en Cota y en el destino
        destellos.forEach((t1, reg) => {
          const s = (ahora - t1) / 1000, A = arcoPor[reg];
          if (s > 3.2 || !A?.geo) { destellos.delete(reg); return; }
          [A.geo.a, A.geo.b].forEach((p, i) => {
            const u = clamp(s - i * 0.6, 0, 2.6) / 2.6; if (u <= 0 || u >= 1) return;
            c2.beginPath(); c2.arc(p.x, p.y, 6 + u * 34, 0, Math.PI * 2);
            c2.strokeStyle = rgba(VERDE, 0.7 * (1 - u)); c2.lineWidth = 2.5; c2.stroke();
          });
        });
        // camiones en ruta, sobre su arco según lo recorrido
        const lista = camiones();
        lista.forEach(cm => {
          cm.q = null;
          const A = arcoPor[cm.reg];
          if (!cm.enRuta || !A?.listo) return;
          const atenuado = hay && !ids.includes(cm.reg);
          const p = bez(A.geo.a, A.geo.c, A.geo.b, clamp(cm.f, 0.03, 0.97));
          cm.q = p;
          const col = cm.tono === 'mal' ? '#D2463C' : cm.tono === 'alerta' ? '#C98A0E' : '#18211C';
          c2.globalAlpha = atenuado ? 0.3 : 1;
          if (!reducir && !atenuado) {
            const u = ((tt + cm.f * 3) % 2) / 2;
            c2.beginPath(); c2.arc(p.x, p.y, 6 + u * 10, 0, Math.PI * 2);
            c2.fillStyle = cm.tono === 'mal' ? `rgba(210,70,60,${0.28 * (1 - u)})` : `rgba(24,33,28,${0.2 * (1 - u)})`; c2.fill();
          }
          const r = arcoHover === cm.reg ? 6.5 : 5.5;
          c2.beginPath(); c2.arc(p.x, p.y, r, 0, Math.PI * 2);
          c2.fillStyle = col; c2.fill(); c2.lineWidth = 2; c2.strokeStyle = '#fff'; c2.stroke();
          if (cm.nuevo) { c2.beginPath(); c2.arc(p.x, p.y, r + 3.5, 0, Math.PI * 2); c2.lineWidth = 1.5; c2.strokeStyle = rgba(VERDE, 0.9); c2.stroke(); }
          c2.globalAlpha = 1;
        });
        // la tarjeta del distribuidor sigue a su ciudad
        if (distAbierta) {
          const p = PTS.find(q => q.reg === distAbierta);
          if (p?.q) {
            const [w, h] = distDim, libre = W - anchoLado() - 8, arriba = tour ? capFin + 8 : 8, abajo = H - dockAlto - 22;
            let x = p.q.x + 22; if (x + w > libre) x = p.q.x - 22 - w;
            x = clamp(x, 8, Math.max(8, W - w - 8));
            const y = clamp(p.q.y - h * 0.3, arriba, Math.max(arriba, abajo - h));
            dist.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
          }
        }
      }

      // ---- avisos y versión mínima ----
      function aviso(txt) {
        let el = G.$('.pul-aviso', escena);
        if (!el) { el = document.createElement('div'); el.className = 'pul-flot pul-aviso'; el.setAttribute('role', 'status'); escena.appendChild(el); }
        el.textContent = txt;
      }
      function recolorSvg() {
        if (!svgPlano) return;
        G.$$('path[data-depto]', svgPlano).forEach(p => { const f = DEPTOS.features[IDX[p.dataset.nombre]]; if (f && f.properties.tipo === 'red') p.setAttribute('fill', AL[f.id].c1); });
      }
      function planoSvg(txt) {
        G.$('[data-carga]', root)?.remove();
        aviso(txt);
        G.$('[data-arcos]', root).style.display = 'none'; puntos.style.display = 'none';
        G.$('.pul-segm', root).style.display = 'none';
        const W = 600, H = 760, cx = -73.3, cy = 4.2, k = 40;
        const pr = ([x, y]) => [W / 2 + (x - cx) * k * Math.cos(cy * Math.PI / 180), H / 2 - (y - cy) * k];
        const paths = DEPTOS.features.filter(f => f.properties.nombre !== 'San Andrés y Providencia').map(f => {
          const p = f.properties;
          const d = f.geometry.coordinates.map(ring => ring.map((c, i) => (i ? 'L' : 'M') + pr(c).map(v => v.toFixed(1)).join(' ')).join('') + 'Z').join('');
          const fill = p.tipo === 'red' ? AL[f.id].c1 : p.tipo === 'valle' ? COL.valle : COL.sin;
          return `<path data-depto="${G.esc(p.nombre)}" data-region="${p.region}" data-tipo="${p.tipo}" d="${d}" fill="${fill}"><title>${G.esc(p.nombre)}</title></path>`;
        }).join('');
        const ciudades = REG.map(r => { const [x, y] = pr(r.coord); return `<circle cx="${x}" cy="${y}" r="4" fill="var(--verde)" stroke="#fff" stroke-width="1.5"/>`; }).join('');
        const [bx, by] = pr(COTA);
        const cont = document.createElement('div'); cont.className = 'pul-svg';
        cont.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Mapa de Colombia por departamentos">${paths}${ciudades}<rect x="${bx - 6}" y="${by - 6}" width="12" height="12" rx="3" fill="var(--tinta)" stroke="#fff" stroke-width="1.5"/></svg>`;
        escena.insertBefore(cont, escena.firstChild);
        // El nombre sin escapar, para encontrar su departamento al recolorear.
        G.$$('path[data-depto]', cont).forEach((el, i) => { el.dataset.nombre = DEPTOS.features.filter(f => f.properties.nombre !== 'San Andrés y Providencia')[i].properties.nombre; });
        svgPlano = cont;
        marcarSeleccion();
        cont.addEventListener('click', e => {
          const p = e.target.closest('path[data-depto]'); if (!p) return;
          if (p.dataset.region) abrirRegion(p.dataset.region); else if (p.dataset.tipo === 'valle') abrirOportunidad();
        });
      }
    },
  });
})();
