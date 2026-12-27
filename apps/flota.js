//# allFunctionsCalledOnLoad
// Comercial · Pedidos en ruta.
// Camiones que salen de la bodega de Cota y avanzan sobre la geometría real de las carreteras (OSRM, guardada en
// vendor/flota.js) en un mapa MapLibre con relieve 3D de los Andes. La cámara sigue al camión elegido.
// También deja en Gesto.comercial los datos que comparte con "Órdenes de cadenas" (cen.js).
(() => {
  'use strict';
  const G = window.Gesto;
  const IMG = 'https://gestoagro.net/img/';

  // =====================================================================================================
  // Datos comerciales compartidos con cen.js
  // =====================================================================================================
  // Fotos reales de gestoagro.net por referencia (verificadas el 2 nov 2026). Las que no tienen foto usan el logo.
  const FOTO = {
    'BRFC-VSEN-15': 'br-for-cat-vet-sensitive.webp', 'BRFC-VSEN-3': 'br-for-cat-vet-sensitive.webp',
    'BRFC-VURI-3': 'br-for-cat-vet-urinary.webp', 'BRFC-WKIT-3': 'br-for-cats-wild-kitten.webp',
    'BRFC-WADU-3': 'br-for-cats-wild-adults.webp', 'BRFC-PCAS-10': 'br-for-cat-adultos-castrados.webp',
    'BRFD-WADU-4': 'br-for-dog-wild-adults.webp', 'BRFD-WPUP-4': 'br-for-dog-wild-puppies.webp',
    'BRFD-PRGR-20': 'razas-grandes-y-gigantes.webp', 'TOMC-ADU-7': 'tommy-cat-adulto.webp',
    'TOMC-CAS-15': 'tommy-cat-castrados.webp', 'TOMD-ADU-15': 'tommy-dog-adulto-razas-pequenas.webp',
    'TOMD-ADU-25': 'tommy-dog-adulto-razas-pequenas.webp', 'MICH-ADU-8': 'michiko-adultos.webp',
    'MICH-SACH-4': 'michiko-fillet-tuna.webp', 'MICH-TOFU-25': 'arena-sanitaria-michiko-tofu-lavender.webp',
    'FOFI-MAN-10': 'arena-sanitaria-foficat-aroma-manzana-verde.webp', 'KING-CAF-45': 'arena-sanitaria-king-cat-aroma-cafe.webp',
    'GATI-45': 'logo_gatissimo.webp', 'CANL-SA-18': 'arena-sanitaria-canadalitter-aroma-lavanda.webp',
    'MOUS-POL-415': 'moustache-gatto-umido-bocconcini-con-pollo.webp', 'ARTU-CAR-1230': 'artu-cane-umido-bocconi-con-carne.webp',
    'PREM-HUE-400': 'logo_premio.webp',
  };
  // Marca propia para D1 y Olímpica. La entrevista confirma que Gesto Agro fabrica para ellas, pero no qué productos:
  // estas referencias son INVENTADAS y genéricas a propósito.
  const MARCA_PROPIA = [
    { sku: 'MPD1-ARE-45', cadena: 'D1', nombre: 'Arena aglomerante para gato', pres: '4,5 kg', kg: 4.5, pvp: 11900, stock: 6200, ean: '7708808601032' },
    { sku: 'MPD1-GAT-1', cadena: 'D1', nombre: 'Alimento para gato adulto', pres: '1 kg', kg: 1, pvp: 9900, stock: 4100, ean: '7708808601049' },
    { sku: 'MPD1-PER-2', cadena: 'D1', nombre: 'Alimento para perro adulto', pres: '2 kg', kg: 2, pvp: 13900, stock: 2600, ean: '7708808601056' },
    { sku: 'MPOL-ARE-10', cadena: 'Olímpica', nombre: 'Arena para gato', pres: '10 kg', kg: 10, pvp: 29900, stock: 3100, ean: '7708808602015' },
    { sku: 'MPOL-GAT-3', cadena: 'Olímpica', nombre: 'Alimento para gato adulto', pres: '3 kg', kg: 3, pvp: 32900, stock: 2900, ean: '7708808602022' },
    { sku: 'MPOL-PER-8', cadena: 'Olímpica', nombre: 'Alimento para perro adulto', pres: '8 kg', kg: 8, pvp: 54900, stock: 1500, ean: '7708808602039' },
  ];
  const producto = sku => {
    sku = G.skuVigente(sku);
    const p = G.productos.find(x => x.sku === sku) || MARCA_PROPIA.find(x => x.sku === sku);
    if (!p) return null;
    const m = p.marca ? G.marca(p.marca) : null;
    return {
      ...p,
      foto: FOTO[sku] ? IMG + FOTO[sku] : m?.logo || null,
      marcaNombre: m ? m.nombre : 'Marca propia ' + p.cadena,
      propia: !p.marca,
      nombreCompleto: p.marca ? `${p.nombre} ${p.pres}` : `${p.nombre}, marca propia ${p.cadena}, ${p.pres}`,
    };
  };
  // Precio neto de venta de Gesto Agro según el canal (fracción del precio al público). Inventado y coherente con un
  // margen de 28 a 32 % para el distribuidor o la tienda.
  const FACTOR = { Distribuidor: 0.68, 'Tienda especializada': 0.71, Cadena: 0.79 };
  const precio = (p, canal) => Math.round(p.pvp * (FACTOR[canal] || 0.7) / 10) * 10;
  // Miniatura del producto con alternativa si la foto no carga (el contenedor muestra las iniciales).
  const iniciales = p => p.propia ? p.cadena.slice(0, 2) : p.marcaNombre.split(/\s+/).map(s => s[0]).join('').slice(0, 2);
  const miniatura = (p, cls) => p.propia ? `<span class="${cls} gc-mini gc-mp" title="Marca propia ${G.esc(p.cadena)}"><b>${G.esc(p.cadena === 'Olímpica' ? 'OLÍ' : p.cadena)}</b><small>${p.pres}</small></span>` : `<span class="${cls} gc-mini" data-ini="${G.esc(iniciales(p))}">${p.foto ? `<img loading="lazy" decoding="async" src="${p.foto}" alt="">` : ''}</span>`;
  const hm = ms => { const d = new Date(ms); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  const cuando = ms => {
    const d = new Date(ms), hoy = G.HOY;
    const dias = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate())) / 864e5);
    if (dias === 0) return hm(ms);
    if (dias === -1) return 'ayer ' + hm(ms);
    if (dias === 1) return 'mañana ' + hm(ms);
    return `${DIAS[d.getDay()]} ${G.fecha(d)}, ${hm(ms)}`;
  };
  // Fotos rotas: el contenedor queda marcado y se ven las iniciales. El evento no burbujea, por eso va en captura,
  // y el listener vive en la raíz de la vista (se va con ella).
  const fotosRotas = root => root.addEventListener('error', e => { const t = e.target; if (t && t.tagName === 'IMG' && t.parentElement?.classList.contains('gc-mini')) t.parentElement.classList.add('roto'); }, true);
  G.comercial = { producto, precio, miniatura, fotosRotas, MARCA_PROPIA, hm, cuando, DIAS };
  G.estilo('comercial', `
    .gc-mini{position:relative;display:grid;place-items:center;flex:none;overflow:hidden;background:var(--panel-2);border-radius:8px}
    .gc-mini img{width:100%;height:100%;object-fit:contain;mix-blend-mode:multiply}
    .gc-mini::before{content:attr(data-ini);position:absolute;font-weight:600;font-size:12px;color:var(--tinta-3);z-index:0}
    .gc-mini img{position:relative;z-index:1;background:var(--panel-2)}
    .gc-mini.roto img{display:none}
    .gc-mp{align-content:center;gap:1px;background:#fff;box-shadow:inset 0 0 0 1px var(--linea-2)}
    .gc-mp b{font-size:12px;line-height:1;letter-spacing:-.01em;color:var(--tinta)}
    .gc-mp small{font-size:9px;line-height:1;color:var(--tinta-3)}
  `);

  // =====================================================================================================
  // Envíos de hoy
  // =====================================================================================================
  const d = (mes, dia, h, m) => new Date(2026, mes, dia, h, m).getTime(); // mes: 9 = octubre, 10 = noviembre
  const F_CAMION = 1.45; // un camión cargado tarda 45 % más que lo que OSRM estima para un carro (paradas, peajes, pendientes)
  // bloqueo: incidencia en la vía con texto por fase (antes de llegar, mientras espera, después de pasar).
  // cita: hora de la cita en el CEDI; si existe, la puntualidad se mide contra ella y no contra la llegada libre.
  const ENVIOS_BASE = [
    { id: 'villavicencio', cliente: 'Llanopets', canal: 'Distribuidor', ciudad: 'Villavicencio', depto: 'Meta', pedido: 45208, placa: 'WFK 207', conductor: 'Édgar Monroy', camion: 'Camión sencillo', cap: 9000, salida: d(10, 2, 9, 0),
      bloqueo: { cerca: [-74.035, 4.44], hasta: d(10, 2, 12, 40), desde: d(10, 2, 9, 50), tono: 'mal', lugar: 'Cierre km 18', titulo: 'Cierre total en la vía al Llano, km 18',
        antes: ['Más adelante: cierre total en la vía al Llano', 'Derrumbe en el km 18, sector Chipaque. La concesión estima habilitar el paso a las 12:40.'],
        durante: ['Detenido por cierre total en la vía al Llano', 'Derrumbe en el km 18 de la vía Bogotá–Villavicencio, sector Chipaque. La concesión estima habilitar el paso a las 12:40. El camión espera en el punto de control.'],
        despues: 'Se habilitó el paso en el km 18 a las {h}. El camión retomó la ruta.' },
      lineas: [['TOMD-ADU-15', 120], ['TOMC-ADU-7', 90], ['FOFI-MAN-10', 160], ['MICH-ADU-8', 60], ['PREM-HUE-400', 300]] },
    { id: 'medellin', cliente: 'Agroinsumos Paisa', canal: 'Distribuidor', ciudad: 'Medellín', depto: 'Antioquia', pedido: 45201, placa: 'SXT 418', conductor: 'Jhon Fredy Ruiz', camion: 'Doble troque', cap: 17000, salida: d(10, 2, 5, 10),
      lineas: [['BRFD-WADU-4', 240], ['BRFC-WADU-3', 300], ['TOMD-ADU-25', 180], ['TOMC-CAS-15', 120], ['GATI-45', 600], ['MOUS-POL-415', 960]] },
    { id: 'bucaramanga', cliente: 'Pet Market Santander', canal: 'Distribuidor', ciudad: 'Bucaramanga', depto: 'Santander', pedido: 45199, placa: 'XVN 381', conductor: 'Óscar Fabián Rojas', camion: 'Doble troque', cap: 17000, salida: d(10, 2, 3, 0),
      lineas: [['BRFC-VURI-3', 40], ['BRFC-PCAS-10', 80], ['TOMD-ADU-15', 300], ['KING-CAF-45', 700], ['ARTU-CAR-1230', 360]] },
    { id: 'd1funza', cliente: 'D1, CEDI Funza', canal: 'Cadena', ciudad: 'Funza', depto: 'Cundinamarca', pedido: 45207, oc: '4500912345', local: true, placa: 'SRD 641', conductor: 'Freddy Alarcón', camion: 'Tractomula', cap: 34000, salida: d(10, 2, 11, 5),
      cita: d(10, 2, 12, 0), citaN: 88176, muelle: 4, creado: d(9, 28, 9, 4),
      lineas: [['MPD1-ARE-45', 2400], ['MPD1-GAT-1', 1800], ['MPD1-PER-2', 1200]] },
    { id: 'barranquilla', cliente: 'Distrimascotas del Caribe', canal: 'Distribuidor', ciudad: 'Barranquilla', depto: 'Atlántico', pedido: 45196, placa: 'TMB 552', conductor: 'Luis Alberto Charris y relevo', camion: 'Tractomula', cap: 34000, salida: d(10, 1, 21, 30),
      lineas: [['FOFI-MAN-10', 800], ['KING-CAF-45', 1200], ['TOMD-ADU-25', 300], ['TOMC-ADU-7', 260], ['MICH-SACH-4', 2400], ['CANL-SA-18', 90]] },
    { id: 'florencia', cliente: 'Amazonía Pets', canal: 'Distribuidor', ciudad: 'Florencia', depto: 'Caquetá', pedido: 45200, placa: 'SKP 470', conductor: 'Arley Trujillo', camion: 'Camión sencillo', cap: 9000, salida: d(10, 2, 3, 40),
      bloqueo: { cerca: [-75.79, 1.99], espera: 25, tono: 'alerta', lugar: 'Paso a un carril', titulo: 'Paso a un carril por obras',
        antes: ['Más adelante: paso a un carril', 'Obras en la vía Altamira–Florencia con paso a un carril regulado. Suma unos 25 minutos a la llegada.'],
        durante: ['Esperando el paso a un carril', 'Paso regulado por obras en la vía Altamira–Florencia.'],
        despues: 'Pasó el tramo en obras a las {h}.' },
      lineas: [['TOMD-ADU-15', 140], ['TOMC-ADU-7', 60], ['KING-CAF-45', 300], ['MOUS-POL-415', 240]] },
    { id: 'neiva', cliente: 'Surtiagro Huila', canal: 'Distribuidor', ciudad: 'Neiva', depto: 'Huila', pedido: 45204, placa: 'SNE 902', conductor: 'Yesid Cuéllar', camion: 'Camión sencillo', cap: 9000, salida: d(10, 2, 6, 40),
      lineas: [['TOMD-ADU-25', 140], ['GATI-45', 500], ['BRFD-PRGR-20', 40], ['PREM-HUE-400', 400]] },
    { id: 'pereira', cliente: 'Café Pets', canal: 'Distribuidor', ciudad: 'Pereira', depto: 'Risaralda', pedido: 45203, placa: 'TJR 664', conductor: 'Carlos Andrés Mejía', camion: 'Camión sencillo', cap: 9000, salida: d(10, 2, 6, 10),
      lineas: [['BRFC-WKIT-3', 90], ['BRFD-WPUP-4', 80], ['MICH-TOFU-25', 400], ['TOMC-ADU-7', 150], ['MICH-SACH-4', 1200]] },
    { id: 'yopal', cliente: 'Casanare Agro', canal: 'Distribuidor', ciudad: 'Yopal', depto: 'Casanare', pedido: 45202, placa: 'WOT 115', conductor: 'Hernán Darío Cárdenas', camion: 'Camión sencillo', cap: 9000, salida: d(10, 2, 5, 20),
      nota: 'Pasó el km 18 de la vía al Llano a las 6:24, antes del cierre.',
      lineas: [['TOMD-ADU-25', 160], ['TOMC-ADU-7', 100], ['FOFI-MAN-10', 200]] },
    { id: 'olimpica', cliente: 'Olímpica, CEDI Barranquilla', canal: 'Cadena', ciudad: 'Barranquilla', depto: 'Atlántico', pedido: 45210, oc: '99812301', placa: 'SOK 739', conductor: 'Wilson Peña', camion: 'Tractomula', cap: 34000, salida: d(10, 2, 12, 30),
      cita: d(10, 3, 6, 0), citaN: 88197, muelle: 5, creado: d(9, 29, 17, 1),
      lineas: [['MPOL-ARE-10', 1400], ['MPOL-GAT-3', 1600], ['MPOL-PER-8', 900]] },
    { id: 'cebapets', cliente: 'CebaPets', canal: 'Tienda especializada', ciudad: 'Bogotá', depto: 'Bogotá', pedido: 45205, oc: 'CP-26-11822', local: true, cita: d(10, 2, 10, 0), citaN: 88180, muelle: 1, creado: d(9, 28, 15, 2), placa: 'JHU 228', conductor: 'Diego Alejandro Pinzón', camion: 'Furgón', cap: 5000, salida: d(10, 2, 9, 20),
      lineas: [['BRFC-VSEN-15', 60], ['BRFC-WADU-3', 80], ['BRFD-WADU-4', 60], ['CANL-SA-18', 20], ['MOUS-POL-415', 480]] },
  ];
  // =====================================================================================================
  // Sesión comercial compartida por flota.js y cen.js (y leída por la portada)
  // =====================================================================================================
  // Vive fuera de montar: cambiar de pestaña no borra la operación. El reloj es G.reloj (nucleo.js), común a toda la
  // demo; corre a la velocidad elegida mientras Pedidos en ruta está a la vista y a tiempo real en las demás pantallas.
  // El stock físico es G.inventario (datos.js); aquí solo se registra la marca propia, que no está en G.productos.
  const copiaEnvio = e => ({ ...e, bloqueo: e.bloqueo && { ...e.bloqueo }, lineas: e.lineas.map(l => [...l]) });
  const nuevaSesion = () => ({
    velFlota: G.reducir ? 1 : 30,
    envios: ENVIOS_BASE.map(copiaEnvio),
    cen: null, // lo arma cen.js la primera vez que se abre
    // Camiones nuevos que salieron durante la presentación (G.despachos). Van aparte de envios para que la portada y
    // el reporte no los cuenten dos veces (ellos leen G.despachos directamente).
    despachos: [],
    porDespacho: new Map(), // id del despacho → { e, existente }
  });
  let S = nuevaSesion();
  MARCA_PROPIA.forEach(p => G.inventario?.definir(p.sku, p.stock));
  const ahora = () => G.reloj.ahora();
  const fijarVel = v => G.reloj.fijarVelocidad(v);

  const PASOS = ['Creado en SAP', 'Alistado', 'Cargado', 'En ruta', 'Entregado'];
  const VELOCIDADES = [[1, 'Tiempo real'], [30, '×30'], [120, '×120']];

  // ---------- geometría ----------
  const RAD = Math.PI / 180;
  const dist = (a, b) => { const dLa = (b[1] - a[1]) * RAD, dLo = (b[0] - a[0]) * RAD; const s = Math.sin(dLa / 2) ** 2 + Math.cos(a[1] * RAD) * Math.cos(b[1] * RAD) * Math.sin(dLo / 2) ** 2; return 12742 * Math.asin(Math.sqrt(s)); };
  const preparar = c => { const cum = [0]; for (let i = 1; i < c.length; i++) cum.push(cum[i - 1] + dist(c[i - 1], c[i])); return { c, cum, len: cum[cum.length - 1] }; };
  const indice = (r, x) => { let lo = 0, hi = r.cum.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (r.cum[m] <= x) lo = m; else hi = m; } return lo; };
  const punto = (r, f) => {
    const x = Math.max(0, Math.min(1, f)) * r.len, i = indice(r, x), j = Math.min(i + 1, r.c.length - 1);
    const seg = r.cum[j] - r.cum[i] || 1, t = (x - r.cum[i]) / seg, a = r.c[i], b = r.c[j];
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  };
  const tramo = (r, f0, f1) => {
    const a = Math.max(0, f0) * r.len, b = Math.min(1, f1) * r.len;
    const out = [punto(r, f0)];
    for (let i = indice(r, a) + 1; i < r.c.length && r.cum[i] < b; i++) out.push(r.c[i]);
    out.push(punto(r, f1));
    return out;
  };
  const rumboEntre = (a, b) => Math.atan2((b[0] - a[0]) * Math.cos(a[1] * RAD), b[1] - a[1]) / RAD;
  const rumbo = (r, f, km = 2.5) => { const df = km / r.len; return rumboEntre(punto(r, Math.max(0, f - df)), punto(r, Math.min(1, f + df))); };
  const cercano = (r, p) => { let mi = 0, md = Infinity; r.c.forEach((q, i) => { const dd = dist(p, q); if (dd < md) { md = dd; mi = i; } }); return r.cum[mi] / r.len; };

  // ---------- modelo de tiempo: la posición es una función pura de la hora simulada ----------
  // Geometría (una vez por envío) y tiempos (se recalculan si cambia la salida).
  const horasRuta = rutaId => (G.rutasFlota?.[rutaId]?.h ?? 1) * F_CAMION;
  const tiempos = e => {
    const b = e.bloqueo;
    if (b) {
      b.llega = e.salida + b.km / e.vel * 36e5;
      b.sigue = b.hasta ? Math.max(b.hasta, b.llega) : b.llega + b.espera * 6e4;
    }
    const libre = e.salida + e.horas * 36e5;
    e.llegada = b ? b.sigue + (e.km - b.km) / e.vel * 36e5 : libre;
    e.compromiso = e.cita || libre; // con cita en CEDI, la promesa es la cita
    e.retraso = Math.round((e.llegada - e.compromiso) / 6e4);
    e.salidaIdeal = e.cita ? e.cita - (e.llegada - e.salida) : null;
    const r = G.rng(e.pedido);
    e.hitos = e.hitosFijos ? [...e.hitosFijos, e.salida]
      : [e.creado ?? e.salida - (13 + r() * 6) * 36e5, e.salida - (2 + r() * 1.5) * 36e5, e.salida - (25 + r() * 25) * 6e4, e.salida].map(t => Math.round(t / 6e4) * 6e4);
  };
  const prepararEnvio = e => {
    if (!e.ruta) {
      const rutaId = e.rutaId || e.id, datos = G.rutasFlota?.[rutaId];
      e.ruta = preparar(datos ? datos.c : [G.empresa.coordBodega, e.coordDestino || G.regiones.find(r => r.ciudad === e.ciudad)?.coord || G.ciudades.bogota]);
      e.recta = !datos;
      e.km = datos ? datos.km : Math.round(e.ruta.len * 1.25);
      e.horas = (datos ? datos.h : e.km / 60) * F_CAMION;
      e.vel = e.km / e.horas; // km/h promedio del camión
      e.destino = e.ruta.c[e.ruta.c.length - 1];
      // Si una referencia deja de existir en datos.js se omite en vez de romper la vista.
      e.prods = e.lineas.map(([sku, q]) => ({ p: producto(sku), q })).filter(l => l.p || console.warn('Referencia desconocida en flota: ' + e.id));
      e.kg = e.prods.reduce((s, l) => s + l.p.kg * l.q, 0);
      e.valor = e.prods.reduce((s, l) => s + precio(l.p, e.canal) * l.q, 0) / 1e6;
      if (e.bloqueo) {
        const b = e.bloqueo;
        b.f = cercano(e.ruta, b.cerca) - 2.2 / e.ruta.len; // espera en la fila, 2,2 km antes del punto
        b.km = b.f * e.km;
        b.pos = punto(e.ruta, b.f + 2.2 / e.ruta.len);
      }
    }
    tiempos(e);
    return e;
  };
  const prepararTodo = () => S.envios.forEach(prepararEnvio);
  // Despachar: el camión sale a la hora t (la usa cen.js al despachar una orden).
  const despacharEnvio = (id, t) => { const e = S.envios.find(x => x.id === id); if (!e) return null; e.salida = t; prepararEnvio(e); return e; };
  // Nuevo envío para una orden despachada desde cen.js. def trae los datos del pedido; la ruta sale de rutaId.
  const crearEnvio = def => { const ya = S.envios.find(x => x.id === def.id); if (ya) return ya; const e = prepararEnvio({ ...def }); S.envios.push(e); return e; };
  const kmEn = (e, t) => {
    if (t <= e.salida) return 0;
    const libre = e.vel * (t - e.salida) / 36e5, b = e.bloqueo;
    let km = libre;
    if (b && libre > b.km) km = t < b.sigue ? b.km : b.km + e.vel * (t - b.sigue) / 36e5;
    return Math.min(km, e.km);
  };
  const estadoEn = (e, t) => {
    const km = kmEn(e, t), falta = e.km - km;
    if (t < e.salida) return { k: 'cargado', txt: 'En el andén', tono: e.retraso >= 30 ? 'mal' : '', km };
    if (falta <= 0.01) return { k: 'entregado', txt: 'Entregado', tono: 'ok', km };
    const det = e.bloqueo && km >= e.bloqueo.km - 0.001 && t < e.bloqueo.sigue;
    if (e.retraso >= 30) return { k: det ? 'detenido' : 'retrasado', txt: det ? 'Detenido' : 'Retrasado', tono: 'mal', km };
    if (falta < (e.local ? 3 : 20)) return { k: 'llegando', txt: 'Llegando', tono: 'ac', km };
    if (e.retraso > 0) return { k: 'novedad', txt: 'Con novedad', tono: 'alerta', km };
    return { k: 'ruta', txt: 'En ruta', tono: '', km };
  };
  const dur = min => {
    min = Math.max(0, Math.round(min));
    const dd = Math.floor(min / 1440), h = Math.floor(min % 1440 / 60), m = min % 60;
    if (dd) return `${dd} ${dd === 1 ? 'día' : 'días'}${h ? ' y ' + h + ' h' : ''}`;
    return h ? `${h} h${m ? ' ' + m + ' min' : ''}` : `${m} min`;
  };
  const COLOR = { ok: '#2E9E5B', mal: '#D2463C', alerta: '#C98A0E', ac: '#1F6B43', '': '#1F6B43', anden: '#5E6A62' };

  // Incidencia visible del envío según su fase y la hora: cierre por delante, detenido, paso habilitado o cita en riesgo.
  const alertaDe = (e, s, t) => {
    if (s.k === 'entregado') return null;
    const b = e.bloqueo;
    if (b && t >= e.salida - 36e5) {
      if (t < b.llega) return { tono: b.tono === 'mal' ? 'alerta' : b.tono, titulo: b.antes[0], texto: b.antes[1], fase: 'antes' };
      if (t < b.sigue) return { tono: b.tono, titulo: b.durante[0], texto: `${b.durante[1]} Lleva ${dur((t - Math.max(b.llega, b.desde || 0)) / 6e4)} detenido.`, fase: 'durante' };
      if (e.retraso > 0) return { tono: e.retraso >= 30 ? 'alerta' : 'ok', titulo: 'Retomó la ruta', texto: `${b.despues.replace('{h}', hm(b.sigue))} Llega ${dur(e.retraso)} más tarde de lo previsto.`, fase: 'despues' };
    }
    if (e.cita && e.retraso > 0) {
      const salioTarde = t >= e.salida;
      return { tono: e.retraso >= 30 ? 'mal' : 'alerta', titulo: 'Llegará tarde a la cita en el CEDI', fase: 'cita',
        texto: `La cita es ${cuando(e.cita)} y el camión llega ${cuando(e.llegada)}: ${dur(e.retraso)} después. `
          + (salioTarde ? 'Avísale a la cadena o pide reprogramar la cita en Órdenes de cadenas.' : `Para cumplir debía salir a las ${hm(e.salidaIdeal)}. Despáchalo ya o pide reprogramar la cita en Órdenes de cadenas.`) };
    }
    return null;
  };

  // API pública del módulo comercial. envios es un getter para que la portada siempre lea la sesión vigente.
  Object.assign(G.comercial, {
    ahora, fijarVel, horasRuta, prepararEnvio, despacharEnvio, crearEnvio, estadoEn, kmEn, alertaDe, dur, F_CAMION,
    sesion: () => S,
    envio: id => S.envios.find(e => e.id === id),
  });
  Object.defineProperty(G.comercial, 'envios', { get: () => S.envios, configurable: true, enumerable: true });
  // Si las rutas ya están cargadas (index.html las carga al inicio), la sesión queda lista para la portada.
  const prepararSiSePuede = () => { if (G.rutasFlota) S.envios.forEach(prepararEnvio); };
  prepararSiSePuede();
  // "Reiniciar demo" reinicia toda la plataforma (reloj, inventario y cada área); la sesión comercial escucha 'reinicio'.
  G.comercial.reiniciar = () => G.reiniciarDemo();
  G.escuchar('reinicio', () => {
    S = nuevaSesion(); prepararSiSePuede();
    const ruta = G.ruta();
    if (/^comercial\/(flota|cen)$/.test(ruta)) { G.ir(ruta); G.toast('Demo reiniciada: lunes 2 nov, 11:20.'); }
  });

  // =====================================================================================================
  // Despachos de la sesión (G.despachos en datos.js): los crean la Bodega en 3D, Andenes de hoy o esta vista
  // =====================================================================================================
  // [nombre, departamento] por clave de G.ciudades.
  const CIUDAD = {
    cota: ['Cota', 'Cundinamarca'], bogota: ['Bogotá', 'Bogotá'], medellin: ['Medellín', 'Antioquia'], barranquilla: ['Barranquilla', 'Atlántico'],
    cartagena: ['Cartagena', 'Bolívar'], bucaramanga: ['Bucaramanga', 'Santander'], pereira: ['Pereira', 'Risaralda'], manizales: ['Manizales', 'Caldas'],
    armenia: ['Armenia', 'Quindío'], villavicencio: ['Villavicencio', 'Meta'], neiva: ['Neiva', 'Huila'], ibague: ['Ibagué', 'Tolima'], yopal: ['Yopal', 'Casanare'],
    florencia: ['Florencia', 'Caquetá'], tunja: ['Tunja', 'Boyacá'], cali: ['Cali', 'Valle del Cauca'], buenaventura: ['Buenaventura', 'Valle del Cauca'],
    santaMarta: ['Santa Marta', 'Magdalena'], cucuta: ['Cúcuta', 'Norte de Santander'], girardot: ['Girardot', 'Cundinamarca'], honda: ['Honda', 'Tolima'],
  };
  const sinTilde = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, '');
  const claveCiudad = nombre => Object.keys(CIUDAD).find(k => k !== 'cota' && sinTilde(nombre).includes(k.toLowerCase())) || 'bogota';
  // Trazado hasta una ciudad: la ruta OSRM guardada que termina ahí; si no hay, la ruta guardada que pasa más cerca
  // hasta ese punto y de ahí en línea recta (marcada como aproximada); sin rutas guardadas, línea recta desde Cota.
  const rutaHacia = clave => {
    const fin = G.ciudades[clave] || G.ciudades.bogota, rutas = G.rutasFlota || {};
    const llega = Object.entries(rutas).filter(([, r]) => dist(r.c[r.c.length - 1], fin) < 12).sort(([a], [b]) => (b === clave) - (a === clave))[0];
    if (llega) return { c: llega[1].c, completa: true, km: llega[1].km };
    let mejor = null;
    Object.values(rutas).forEach(r => r.c.forEach((p, i) => { const dd = dist(p, fin); if (!mejor || dd < mejor.dd) mejor = { r, i, dd }; }));
    if (mejor && mejor.dd < 260) return { c: [...mejor.r.c.slice(0, mejor.i + 1), fin], completa: false };
    return { c: [G.empresa.coordBodega, fin], completa: false };
  };
  const VEHICULO = kg => kg <= 4500 ? ['Furgón', 5000] : kg <= 8500 ? ['Camión sencillo', 9000] : kg <= 16000 ? ['Doble troque', 17000] : ['Tractomula', 34000];
  // Referencia que Comercial no conoce (catálogo ilustrativo de la bodega): se muestra con su nombre y sin precio.
  const productoSuelto = x => { const q = G.logistica?.producto?.(x.sku); return { sku: x.sku, nombre: x.nombre || q?.corto || x.sku, pres: q?.pres || '', kg: q?.kg || 5, pvp: 0, marcaNombre: '', propia: false, foto: null }; };
  const QUIEN = { bodega: 'la Bodega en 3D', andenes: 'Andenes de hoy', comercial: 'Pedidos en ruta' };
  const quien = origen => QUIEN[origen] || origen || 'la bodega'; // otras vistas pueden mandar el nombre ("Órdenes de cadenas")
  const envioDeDespacho = d => {
    const [ciudad, depto] = CIUDAD[d.destino] || [d.destino, ''];
    const { c, completa, km: kmRuta } = rutaHacia(d.destino), ruta = preparar(c);
    const recto = completa ? 0 : dist(c[c.length - 2] || c[0], c[c.length - 1]);
    const km = Math.max(4, Math.round(completa ? kmRuta : ruta.len - recto + recto * 1.3));
    const prods = (d.carga || []).filter(x => x.unidades > 0).map(x => ({ p: producto(x.sku) || productoSuelto(x), q: x.unidades }));
    const kg = prods.reduce((s, l) => s + l.p.kg * l.q, 0), [camion, cap] = VEHICULO(kg);
    const cli = G.clientes.find(x => x.nombre === d.cliente);
    const e = {
      id: d.id, despacho: d.id, nuevo: true, origen: d.origen, cliente: d.cliente, canal: cli?.canal || 'Distribuidor', ciudad, depto,
      pedido: d.pedido || 45400 + S.despachos.length, placa: d.placa, conductor: d.conductor, camion, cap: Math.max(cap, Math.ceil(kg / 1000) * 1000),
      salida: d.salida, lineas: prods.map(l => [l.p.sku, l.q]), ruta, recta: !completa, km, horas: d.horas, vel: km / d.horas,
      destino: c[c.length - 1], prods, kg, valor: prods.reduce((s, l) => s + precio(l.p, cli?.canal) * l.q, 0) / 1e6, local: km < 40,
      oc: d.oc, nota: `Despachado desde ${quien(d.origen)} a las ${hm(Math.round(d.salida / 6e4) * 6e4)}${d.anden ? `, andén ${d.anden}` : ''}.${completa ? '' : ` Ruta aproximada: no hay trazado guardado hasta ${ciudad}.`}`,
    };
    tiempos(e);
    return e;
  };
  // Un despacho de un pedido que Comercial ya seguía (por ejemplo, Olímpica cargando en el andén 2) mueve ese envío;
  // cualquier otro es un camión nuevo que sale de Cota. Idempotente: se puede llamar varias veces con el mismo despacho.
  const recibirDespacho = d => {
    if (S.porDespacho.has(d.id)) return S.porDespacho.get(d.id);
    prepararSiSePuede();
    const T = G.logistica?.turnoDeDespacho?.(d);
    const eid = d.envio || (T?.comercial ? T.envio : null), e0 = eid && S.envios.find(x => x.id === eid);
    let r;
    if (e0) { if (d.salida < e0.salida) despacharEnvio(eid, d.salida); e0.despacho = d.id; r = { e: e0, existente: true }; }
    else { const e = envioDeDespacho(d); S.despachos.push(e); r = { e, existente: false }; }
    S.porDespacho.set(d.id, r);
    return r;
  };
  G.escuchar('despacho', recibirDespacho);

  // Pedidos alistados en Cota que se pueden despachar desde esta vista (botón "Despachar pedido"). Inventados.
  const LISTOS = [
    { pedido: 45221, cliente: 'Agroinsumos Paisa', destino: 'medellin', que: 'Reposición quincenal', lineas: [['BRFD-WADU-4', 160], ['BRFC-WADU-3', 200], ['TOMD-ADU-15', 140], ['FOFI-MAN-10', 220], ['MOUS-POL-415', 720]] },
    { pedido: 45222, cliente: 'Café Pets', destino: 'pereira', que: 'Pedido del vendedor del Eje', lineas: [['BRFC-WKIT-3', 80], ['MICH-ADU-8', 60], ['TOMC-ADU-7', 120], ['KING-CAF-45', 300], ['MICH-SACH-4', 960]] },
    { pedido: 45223, cliente: 'Agrocampo', destino: 'bogota', que: 'Urgente para tiendas de Bogotá', lineas: [['BRFC-VSEN-15', 60], ['BRFD-WPUP-4', 40], ['CANL-SA-18', 20], ['PREM-HUE-400', 240]] },
  ];
  // Duración estimada igual a la de G.despachos.crear (datos.js), para mostrar la llegada antes de despachar.
  const horasEstimadas = clave => { const [x1, y1] = G.ciudades.cota, [x2, y2] = G.ciudades[clave]; return Math.max(1, Math.round(Math.hypot(x2 - x1, y2 - y1) * 111 * 1.35) / 45); };

  // =====================================================================================================
  // Estilos
  // =====================================================================================================
  G.estilo('flota', `
    .fl{position:relative;height:100%;min-height:560px;border-radius:14px;overflow:hidden;border:1px solid var(--linea);background:#E9EDE9;
      --fl-izq:clamp(272px,21cqi,320px);--fl-der:clamp(340px,27cqi,410px)}
    .lienzo:has(>.fl){padding:14px}
    .fl>.fl-mapa{position:absolute;inset:0;width:auto;height:auto}
    .fl-mapa canvas{outline:none}
    .fl .maplibregl-ctrl-bottom-right{right:calc(var(--fl-der) + 22px)}
    .fl .maplibregl-ctrl-bottom-left{left:calc(var(--fl-izq) + 22px)}
    .fl .maplibregl-ctrl-attrib{font-size:10.5px;background:rgba(255,255,255,.8)!important}
    .fl-cargando{position:absolute;inset:0;display:grid;place-items:center;color:var(--tinta-2);gap:10px;z-index:1}
    .fl-flota{position:absolute;z-index:3;background:rgba(255,255,255,.97);border:1px solid var(--linea);border-radius:14px;box-shadow:0 1px 2px rgba(24,33,28,.05),0 14px 40px rgba(24,33,28,.12)}

    /* lista */
    .fl-lista{left:12px;top:12px;bottom:12px;width:var(--fl-izq);display:flex;flex-direction:column;min-height:0}
    .fl-lista-cab{padding:16px 16px 10px}
    .fl-lista-cab h2{font-size:17px}
    .fl-lista-cab p{font-size:12px;color:var(--tinta-3);margin-top:1px}
    .fl-res{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1px;background:var(--linea);border-block:1px solid var(--linea);margin-top:12px}
    .fl-res div{background:#fff;padding:9px 16px 8px;display:grid}
    .fl-res b{font-size:21px;font-weight:600;letter-spacing:-.02em;font-variant-numeric:tabular-nums;line-height:1.15}
    .fl-res span{font-size:11.5px;color:var(--tinta-2)}
    .fl-res .mal b{color:var(--mal-t)}
    .fl-envs{list-style:none;margin:0;padding:6px 8px 8px;overflow:auto;flex:1;min-height:0}
    .fl-env{width:100%;display:grid!important;grid-template-columns:10px 1fr auto;gap:2px 10px;align-items:center;padding:9px 8px!important;border-radius:10px;transition:background .15s}
    .fl-env:hover{background:var(--panel-2)!important}
    .fl-env.on{background:var(--verde-suave)!important;box-shadow:inset 0 0 0 1px rgba(31,107,67,.22)}
    .fl-env i{width:9px;height:9px;border-radius:50%;background:var(--c,#18211C);grid-row:1}
    .fl-env.ent i{background:transparent;box-shadow:inset 0 0 0 2px var(--ok)}
    .fl-env.and i{background:transparent;box-shadow:inset 0 0 0 2px var(--tinta-3)}
    .fl-env b{font-weight:600;font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .fl-env .fl-env-h{font-size:12px;color:var(--tinta-2);font-variant-numeric:tabular-nums;white-space:nowrap}
    .fl-env .fl-env-h.mal{color:var(--mal-t);font-weight:600}
    .fl-env .fl-env-h.alerta{color:#9A6A08}
    .fl-env small{grid-column:2/4;font-size:12px;color:var(--tinta-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .fl-env .fl-pista{grid-column:2/4;height:3px;border-radius:2px;background:var(--panel-2);overflow:hidden;margin-top:4px}
    .fl-env .fl-pista u{display:block;height:100%;background:var(--c,var(--verde));border-radius:2px;width:0}
    .fl-env{cursor:pointer}
    .fl-env em{font-style:normal;font-size:10.5px;font-weight:700;letter-spacing:.02em;text-transform:uppercase;color:#fff;background:var(--verde);border-radius:5px;padding:1px 5px 2px;margin-right:6px;vertical-align:1px}
    .fl-env.llega{animation:fl-llega 2.4s ease-out}
    @keyframes fl-llega{0%{background:rgba(46,158,91,.28);transform:translateX(-8px)}15%{transform:none}100%{background:transparent}}
    .fl-despachar{width:100%;margin-top:12px;font-size:13.5px}
    .fl-despachar svg{width:20px;height:16px}
    .fl-despachar small{font-weight:500;opacity:.8;margin-left:2px}
    .fl-despachar[disabled]{filter:grayscale(1);opacity:.55;cursor:default}
    .fl-listos{position:absolute;left:0;right:0;bottom:0;top:var(--top,150px);z-index:4;background:#fff;border-top:1px solid var(--linea);border-radius:0 0 14px 14px;padding:14px 12px 12px;display:flex;flex-direction:column;gap:8px;animation:fl-entra .25s ease-out;overflow:auto}
    .fl-listos-cab b{font-size:14px;display:block}
    .fl-listos-cab small{font-size:12px;color:var(--tinta-3)}
    .fl-listo{display:grid!important;grid-template-columns:1fr auto;gap:2px 10px;text-align:left;padding:11px 12px!important;border:1px solid var(--linea-2)!important;border-radius:12px;background:#fff!important;cursor:pointer;transition:border-color .15s,box-shadow .15s,transform .15s}
    .fl-listo:hover,.fl-listo:focus-visible{border-color:var(--verde)!important;box-shadow:0 4px 14px rgba(31,107,67,.14);transform:translateY(-1px)}
    .fl-listo b{font-size:13.5px;font-weight:600}
    .fl-listo .dest{font-size:12px;font-weight:600;color:var(--verde);white-space:nowrap}
    .fl-listo small{grid-column:1/3;font-size:12px;color:var(--tinta-2)}
    .fl-listo small+small{color:var(--tinta-3)}
    .fl-listos .vacio{font-size:12.5px;color:var(--tinta-2);padding:10px 2px}
    .fl-listos .btn-sec{margin-top:auto}

    /* barra de tiempo y cámara */
    .fl-reloj{top:12px;left:50%;transform:translateX(-50%);margin-left:calc((var(--fl-izq) - var(--fl-der)) / 2);display:flex;align-items:center;gap:12px;padding:6px 6px 6px 14px;white-space:nowrap}
    .fl-hora{display:grid;line-height:1.1}
    .fl-hora b{font-size:17px;font-variant-numeric:tabular-nums;letter-spacing:-.01em}
    .fl-hora span{font-size:11px;color:var(--tinta-3)}
    .fl-reloj .segm button{padding:5px 10px!important;font-size:12.5px}
    .fl-cam-ctl{display:flex;gap:2px;padding-left:10px;border-left:1px solid var(--linea)}
    .fl-cam-ctl button{padding:6px 10px!important;border-radius:10px;font-size:12.5px;color:var(--tinta-2)!important;display:inline-flex!important;align-items:center;gap:7px}
    .fl-cam-ctl button:hover{background:var(--panel-2)!important;color:var(--tinta)!important}
    .fl-cam-ctl button.on{background:var(--verde-claro)!important;color:var(--verde)!important;font-weight:600}
    .fl-cam-ctl svg{width:15px;height:15px}

    /* detalle */
    .fl-det{right:12px;top:12px;bottom:12px;width:var(--fl-der);display:flex;flex-direction:column;overflow:hidden}
    .fl-det-scroll{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain}
    .fl-traza{display:flex;flex-wrap:wrap;align-items:center;gap:4px 2px;font-size:11.5px;font-variant-numeric:tabular-nums}
    .fl-traza span{padding:2px 7px;border-radius:6px;background:var(--panel-2);color:var(--tinta-2);white-space:nowrap}
    .fl-traza span b{font-weight:600;color:var(--tinta)}
    .fl-traza i{font-style:normal;color:var(--tinta-3);padding:0 1px}
    .fl-traza button{color:var(--verde)!important;font-weight:600;padding:2px 4px!important;text-decoration:underline;text-underline-offset:2px}
    .fl-reiniciar{font-size:12px;color:var(--tinta-2)!important;padding:6px 8px!important;border-radius:8px}
    .fl-reiniciar:hover{background:var(--panel-2)!important;color:var(--tinta)!important}
    /* vista previa de WhatsApp */
    .fl-wa-capa{position:absolute;inset:0;z-index:5;background:#fff;display:flex;flex-direction:column;padding:16px;gap:12px;animation:fl-entra .25s ease-out}
    .fl-wa-cab{display:flex;align-items:center;gap:10px}
    .fl-wa-cab b{font-size:14px;display:block}
    .fl-wa-cab small{font-size:11.5px;color:var(--tinta-2)}
    .fl-wa-av{width:34px;height:34px;border-radius:50%;background:var(--verde-claro);color:var(--verde);display:grid;place-items:center;font-weight:600;font-size:12px;flex:none}
    .fl-wa-chat{flex:1;min-height:0;overflow:auto;background:#EFEAE2;border-radius:12px;padding:14px;display:flex;flex-direction:column;justify-content:flex-end}
    .fl-wa-burb{align-self:flex-end;max-width:92%;background:#E3F3DA;border-radius:10px 2px 10px 10px;padding:6px 6px 6px;box-shadow:0 1px 1px rgba(0,0,0,.08);font-size:13px;line-height:1.4}
    .fl-wa-burb svg.mini{display:block;width:100%;height:auto;border-radius:7px;background:#F4F6F3;margin-bottom:6px}
    .fl-wa-burb p{padding:0 4px}
    .fl-wa-burb p+p{margin-top:5px}
    .fl-wa-burb a{color:#1F6B9E;text-decoration:underline}
    .fl-wa-hora{display:flex;justify-content:flex-end;align-items:center;gap:3px;font-size:10.5px;color:#667781;padding:2px 4px 0}
    .fl-wa-hora svg{width:16px;height:11px;color:#8696A0}
    .fl-wa-hora.ok svg{color:#53BDEB}
    .fl-wa-acc{display:flex;gap:8px}
    .fl-wa-acc .btn{flex:1}
    .fl-wa-acc svg{width:18px;height:18px}
    .fl-det-in{padding:18px 20px 20px;display:grid;gap:16px}
    .fl-det-in.entra{animation:fl-entra .35s ease-out}
    @keyframes fl-entra{from{opacity:0;transform:translateY(6px)}}
    .fl-det-cab{display:grid;gap:4px}
    .fl-det-cab .chip{justify-self:start}
    .fl-det-cab h2{font-size:21px;line-height:1.15;letter-spacing:-.02em}
    .fl-det-cab p{font-size:12.5px;color:var(--tinta-2)}
    .fl-eta{display:grid;grid-template-columns:1fr 1fr;gap:12px;align-items:end}
    .fl-eta-l{font-size:12px;color:var(--tinta-2)}
    .fl-eta-v{font-size:34px;font-weight:600;letter-spacing:-.03em;line-height:1.05;font-variant-numeric:tabular-nums}
    .fl-eta-v.mal{color:var(--mal)}
    .fl-eta-n{font-size:12px;color:var(--tinta-3);font-variant-numeric:tabular-nums}
    .fl-eta-n.mal{color:var(--mal)}
    .fl-viaje{display:grid;gap:6px}
    .fl-viaje-ext{display:flex;justify-content:space-between;font-size:11.5px;color:var(--tinta-3)}
    .fl-viaje .prog{height:8px;border-radius:4px;position:relative;overflow:visible}
    .fl-viaje .prog i{background:var(--verde);position:relative}
    .fl-viaje .prog em{position:absolute;top:50%;width:10px;height:10px;margin:-5px 0 0 -5px;border-radius:50%;background:var(--mal);box-shadow:0 0 0 3px #fff}
    .fl-alerta{display:grid;grid-template-columns:auto 1fr;gap:4px 12px;padding:12px 14px;border-radius:12px;background:rgba(210,70,60,.07);border:1px solid rgba(210,70,60,.18)}
    .fl-alerta.alerta{background:rgba(201,138,14,.08);border-color:rgba(201,138,14,.22)}
    .fl-alerta svg{grid-row:span 2;width:20px;height:20px;color:var(--mal);margin-top:1px}
    .fl-alerta.alerta svg{color:var(--alerta)}
    .fl-alerta b{font-size:13.5px}
    .fl-alerta p{font-size:12.5px;color:var(--tinta-2)}
    .fl-nota{font-size:12.5px;color:var(--tinta-2);padding:10px 12px;border-radius:10px;background:var(--panel-2)}
    .fl-pasos{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));position:relative}
    .fl-pasos li{position:relative;display:grid;justify-items:center;text-align:center;gap:2px;font-size:11.5px;color:var(--tinta-3);line-height:1.25;padding:0 2px}
    .fl-pasos li::before{content:'';position:absolute;top:6px;right:50%;width:100%;height:2px;background:var(--linea);z-index:0}
    .fl-pasos li:first-child::before{display:none}
    .fl-pasos li > u{position:absolute;top:6px;right:50%;height:2px;background:var(--verde);z-index:0;width:0}
    .fl-pasos li > i{width:14px;height:14px;border-radius:50%;background:#fff;box-shadow:inset 0 0 0 2px var(--linea-2);position:relative;z-index:1;margin-bottom:4px}
    .fl-pasos li.hecho{color:var(--tinta-2)}
    .fl-pasos li.hecho > i{background:var(--verde);box-shadow:none}
    .fl-pasos li.hecho > i::after{content:'';position:absolute;left:4.5px;top:2.5px;width:3px;height:6px;border:solid #fff;border-width:0 1.6px 1.6px 0;transform:rotate(45deg)}
    .fl-pasos li.actual > i{background:#fff;box-shadow:inset 0 0 0 4px var(--verde)}
    .fl-pasos li.actual{color:var(--tinta);font-weight:600}
    .fl-pasos li.mal > i{box-shadow:inset 0 0 0 4px var(--mal)}
    .fl-paso-n{min-height:2.5em}
    .fl-pasos time{font-variant-numeric:tabular-nums;font-weight:400;color:var(--tinta-3)}
    .fl-camion{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1px;background:var(--linea);border:1px solid var(--linea);border-radius:12px;overflow:hidden}
    .fl-camion div{background:#fff;padding:8px 10px;display:grid;min-width:0}
    .fl-camion span{font-size:11px;color:var(--tinta-3)}
    .fl-camion b{font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}
    .fl-sec{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:6px}
    .fl-sec h3{font-size:14px}
    .fl-sec span{font-size:12px;color:var(--tinta-3)}
    .fl-prods{list-style:none;margin:0;padding:0;display:grid}
    .fl-prods li{display:grid;grid-template-columns:42px 1fr auto;gap:12px;align-items:center;padding:7px 0;border-bottom:1px solid var(--linea)}
    .fl-prods li:last-child{border-bottom:0}
    .fl-foto{width:42px;height:42px}
    .fl-prods b{font-size:13px;font-weight:600;display:block;line-height:1.25}
    .fl-prods small{font-size:11.5px;color:var(--tinta-3)}
    .fl-prods .der{text-align:right;font-variant-numeric:tabular-nums;font-size:13px}
    .fl-prods .der small{display:block}
    .fl-total{display:flex;justify-content:space-between;align-items:baseline;padding-top:10px;border-top:1px solid var(--linea-2);font-size:13px}
    .fl-total b{font-size:18px;letter-spacing:-.01em}
    .fl-pie{flex:none;padding:12px 20px 14px;border-top:1px solid var(--linea);background:#fff}
    .fl-wa{width:100%}
    .fl-wa svg{width:18px;height:18px}

    /* marcadores */
    .fl-cam{position:relative;width:30px;height:30px;display:grid!important;place-items:center;cursor:pointer}
    .fl-cam-puck{width:26px;height:26px;border-radius:50%;background:var(--c);display:grid;place-items:center;box-shadow:0 0 0 2.5px #fff,0 3px 10px rgba(24,33,28,.35);transition:transform .25s}
    .fl-cam-puck svg{width:14px;height:14px;color:#fff}
    .fl-cam:hover .fl-cam-puck{transform:scale(1.12)}
    .fl-cam.on{z-index:3}
    .fl-cam.on .fl-cam-puck{transform:scale(1.28)}
    .fl-cam.on::before{content:'';position:absolute;inset:-6px;border-radius:50%;border:2px solid var(--c);opacity:.55;animation:fl-pulso 1.8s ease-out infinite}
    @keyframes fl-pulso{from{transform:scale(.7);opacity:.7}to{transform:scale(1.9);opacity:0}}
    .fl-cam.ent .fl-cam-puck{background:#fff;box-shadow:0 0 0 2px var(--ok),0 2px 6px rgba(24,33,28,.2)}
    .fl-cam.ent .fl-cam-puck svg{color:var(--ok)}
    .fl-cam-etq{position:absolute;left:50%;bottom:calc(100% + 6px);transform:translateX(-50%);background:var(--tinta);color:#fff;font-size:11.5px;padding:3px 8px;border-radius:7px;white-space:nowrap;pointer-events:none;opacity:0;transition:opacity .15s;font-variant-numeric:tabular-nums}
    .fl-cam-etq b{font-weight:600;margin-right:5px}
    .fl-cam:hover .fl-cam-etq,.fl-cam.on .fl-cam-etq,.fl-cam:focus-visible .fl-cam-etq{opacity:1}
    .fl-dest{display:flex;align-items:center;gap:6px;pointer-events:none}
    .fl-dest i{width:11px;height:11px;border-radius:3px;background:#fff;box-shadow:inset 0 0 0 2.5px var(--tinta);transform:rotate(45deg);flex:none}
    .fl-dest span{font-size:11.5px;font-weight:600;color:var(--tinta);text-shadow:0 0 3px #fff,0 0 3px #fff,0 0 2px #fff;white-space:nowrap;line-height:1.1}
    .fl-dest span small{display:block;font-weight:400;color:var(--tinta-2);font-size:10.5px}
    .fl-lejos .fl-dest.local span,.fl-lejos .fl-cierre span,.fl-lejos .fl-bodega span{display:none}
    .fl-bodega{display:flex;align-items:center;gap:6px;pointer-events:none}
    .fl-bodega svg{border-radius:7px;box-shadow:0 0 0 2px #fff,0 3px 10px rgba(24,33,28,.3)}
    .fl-bodega span{font-size:11.5px;font-weight:600;text-shadow:0 0 3px #fff,0 0 3px #fff}
    .fl-cierre{display:flex;align-items:center;gap:6px;pointer-events:none}
    .fl-cierre i{width:22px;height:22px;border-radius:7px;background:var(--c);display:grid;place-items:center;color:#fff;font-style:normal;font-weight:700;font-size:13px;box-shadow:0 0 0 2px #fff,0 3px 10px rgba(24,33,28,.3);position:relative}
    .fl-cierre i::after{content:'';position:absolute;inset:-4px;border-radius:10px;border:2px solid var(--c);animation:fl-pulso 2.2s ease-out infinite}
    .fl-cierre span{font-size:11.5px;font-weight:600;color:var(--c);text-shadow:0 0 3px #fff,0 0 3px #fff,0 0 2px #fff;white-space:nowrap}
    .fl-cierre.fin{opacity:.0;transition:opacity .6s}

    /* versión mínima sin WebGL */
    .fl-svg{position:absolute;inset:0;width:100%;height:100%}
    .fl-svg .dep{fill:#fff;stroke:#DCE2DC;stroke-width:.6}
    .fl-svg .ruta{fill:none;stroke:#18211C;stroke-opacity:.2;stroke-width:1.4}
    .fl-svg .hecho{fill:none;stroke:var(--verde);stroke-width:2.4;stroke-linecap:round}
    .fl-aviso{position:absolute;z-index:4;left:50%;top:70px;transform:translateX(-50%);margin-left:calc((var(--fl-izq) - var(--fl-der)) / 2);max-width:420px;font-size:12.5px;padding:9px 13px;border-radius:10px;background:#fff;border:1px solid rgba(201,138,14,.35);color:#7A5507;box-shadow:var(--sombra)}

    @container (max-width:1300px){.fl-reloj .fl-hora span{display:none}.fl-cam-ctl button span{display:none}}
    /* en angosto los paneles dejan de flotar: reloj, mapa, lista y detalle, una debajo de otra */
    @container (max-width:980px){.fl{display:grid;grid-template:'reloj reloj' auto 'mapa mapa' 420px 'lista det' auto/minmax(0,1fr) minmax(0,1.2fr);gap:10px;height:auto;min-height:0;padding:10px}
      .fl>.fl-mapa,.fl>.fl-aviso{grid-area:mapa}.fl>.fl-mapa{inset:0 -10px}.fl-flota{position:relative;inset:auto;width:auto;min-width:0;box-shadow:var(--sombra)}.fl-lista{grid-area:lista;align-self:start}.fl-det{grid-area:det;align-self:start}
      .fl-reloj{grid-area:reloj;transform:none;margin:0;flex-wrap:wrap;gap:6px 12px}.fl-aviso{top:8px;margin:0;width:max-content;max-width:calc(100% - 16px)}.fl .maplibregl-ctrl-bottom-right{right:0}.fl .maplibregl-ctrl-bottom-left{left:0}}
    @container (max-width:640px){.fl{grid-template:'reloj' auto 'mapa' 360px 'lista' auto 'det' auto/minmax(0,1fr)}.fl-lista{max-height:560px}}
    @media (prefers-reduced-motion:reduce){.fl-cam.on::before,.fl-cierre i::after{animation:none;display:none}}
  `);

  const ICONO = {
    flecha: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.5 13.2 14 8 11.2 2.8 14Z" fill="currentColor"/></svg>',
    check: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3.5 8.4 2.8 2.8 6.2-6.4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    andén: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="3" width="10" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
    alerta: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2.5 18.2 17H1.8Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M10 8v4.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="10" cy="14.6" r="1.05" fill="currentColor"/></svg>',
    camion: '<svg viewBox="0 0 20 16" aria-hidden="true"><rect x="1" y="3" width="11" height="8.5" rx="1.2" fill="currentColor"/><path d="M12.6 6h3.3l2.6 3v2.5h-5.9Z" fill="currentColor" opacity=".85"/><circle cx="4.6" cy="12.6" r="1.9" fill="currentColor" stroke="#1F6B43" stroke-width="1"/><circle cx="15" cy="12.6" r="1.9" fill="currentColor" stroke="#1F6B43" stroke-width="1"/></svg>',
    seguir: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="2.4" fill="currentColor"/><circle cx="8" cy="8" r="5.6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 .8v2.4M8 12.8v2.4M.8 8h2.4M12.8 8h2.4" stroke="currentColor" stroke-width="1.5"/></svg>',
    red: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 13 6 3l4 7 4-5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><circle cx="2" cy="13" r="1.6" fill="currentColor"/><circle cx="14" cy="5" r="1.6" fill="currentColor"/></svg>',
    wa: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.8-1.2.2-.6.2-1.1.1-1.2l-.5-.3Z"/></svg>',
  };

  // =====================================================================================================
  // Vista
  // =====================================================================================================
  Gesto.registrar('flota', {
    html: () => `<div class="fl" id="fl">
      <div class="fl-mapa" id="fl-mapa" role="region" aria-label="Mapa de camiones en ruta con relieve"><div class="fl-cargando"><span class="girando"></span>Cargando el mapa y el relieve de los Andes</div></div>
      <section class="fl-flota fl-lista" aria-label="Envíos de hoy">
        <div class="fl-lista-cab"><h2 data-foco tabindex="-1" aria-level="1">Envíos de hoy</h2><p>Salen de la bodega de Cota. GPS de cada camión cada minuto.</p>
          <button class="btn fl-despachar" data-despachar>${ICONO.camion}Despachar pedido <small data-listos></small></button></div>
        <div class="fl-res" id="fl-res"></div>
        <ul class="fl-envs" id="fl-envs"></ul>
      </section>
      <div class="fl-flota fl-reloj"><div id="fl-reloj"></div>
        <div class="fl-cam-ctl" role="group" aria-label="Cámara">
          <button data-cam="seguir" title="Seguir el camión elegido">${ICONO.seguir}<span>Seguir</span></button>
          <button data-cam="red" title="Ver toda la red">${ICONO.red}<span>Toda la red</span></button>
        </div>
        <button class="fl-reiniciar" data-reiniciar title="Vuelve al lunes 2 nov, 11:20 y deshace lo hecho en Comercial">Reiniciar demo</button></div>
      <aside class="fl-flota fl-det" id="fl-det" aria-label="Detalle del envío" aria-live="polite"></aside>
    </div>`,

    async montar(root, ctx) {
      const caja = G.$('#fl', root), elMapa = G.$('#fl-mapa', root);
      fotosRotas(caja);
      if (!G.rutasFlota) await G.cargarScript('vendor/flota.js').catch(err => console.warn(err));
      if (!ctx.vigente()) return;
      const sinRutas = !G.rutasFlota;
      prepararTodo();
      G.despachos?.lista.forEach(recibirDespacho); // por si alguno salió antes de que cargara este módulo
      // Envíos de la sesión vigente (incluidos los que despachó Órdenes de cadenas) y los camiones nuevos de G.despachos.
      const ENVIOS = [...S.envios, ...S.despachos];

      // ---------- estado ----------
      // Otra app (cen.js) puede pedir abrir un envío concreto con Gesto.comercial.verEnvio = '<id>'.
      const pedido = G.comercial.verEnvio; G.comercial.verEnvio = null;
      let sel = Math.max(0, ENVIOS.findIndex(e => e.id === (pedido || 'villavicencio')));
      // El reloj compartido corre a la velocidad de esta vista mientras está abierta; al salir vuelve a tiempo real.
      fijarVel(S.velFlota);
      ctx.alSalir(() => fijarVel(1));
      let sim = ahora();
      let siguiendo = false, vista = null, vivo = true, tWa = 0;
      const estados = ENVIOS.map(e => estadoEn(e, sim));
      ctx.alSalir(() => { vivo = false; clearTimeout(tWa); });

      // ---------- reloj y velocidad ----------
      const reloj = G.$('#fl-reloj', root);
      const etiquetaDia = t => { const x = new Date(t); return `${DIAS[x.getDay()]} ${G.fecha(x)} · simulación`; };
      reloj.style.display = 'contents';
      reloj.innerHTML = `<div class="fl-hora"><b id="fl-hora">${hm(sim)}</b><span id="fl-dia">${etiquetaDia(sim)}</span></div>
        <div class="segm" role="group" aria-label="Velocidad de la simulación">${VELOCIDADES.map(([v, t]) => `<button data-vel="${v}" class="${v === S.velFlota ? 'on' : ''}" aria-pressed="${v === S.velFlota}">${t}</button>`).join('')}</div>`;
      reloj.addEventListener('click', e => {
        const b = e.target.closest('[data-vel]'); if (!b) return;
        S.velFlota = +b.dataset.vel; fijarVel(S.velFlota);
        G.$$('[data-vel]', reloj).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
      });
      G.$('[data-reiniciar]', root).addEventListener('click', () => G.comercial.reiniciar());

      // ---------- lista ----------
      const lista = G.$('#fl-envs', root);
      const filaHtml = (e, i) => `<li><button class="fl-env" data-i="${i}" title="Ver el camión ${e.placa}">
        <i></i><b>${e.nuevo ? '<em>Nuevo</em>' : ''}${G.esc(e.cliente)}</b><span class="fl-env-h" data-h></span>
        <small data-s></small><span class="fl-pista"><u></u></span></button></li>`;
      // Los despachos nuevos van arriba, el más reciente primero.
      lista.innerHTML = ENVIOS.map((e, i) => e.nuevo ? '' : filaHtml(e, i)).join('');
      const filas = [];
      const ponerFila = i => { lista.insertAdjacentHTML('afterbegin', filaHtml(ENVIOS[i], i)); filas[i] = G.$(`[data-i="${i}"]`, lista); };
      ENVIOS.forEach((e, i) => { if (e.nuevo) ponerFila(i); else filas[i] = G.$(`[data-i="${i}"]`, lista); });
      const pintarFila = i => {
        const e = ENVIOS[i], s = estados[i], b = filas[i];
        b.style.setProperty('--c', s.k === 'cargado' && s.tono !== 'mal' ? COLOR.anden : COLOR[s.tono] || COLOR['']);
        b.classList.toggle('ent', s.k === 'entregado'); b.classList.toggle('and', s.k === 'cargado' && s.tono !== 'mal');
        const h = G.$('[data-h]', b);
        h.className = 'fl-env-h ' + (s.tono === 'mal' ? 'mal' : s.tono === 'alerta' ? 'alerta' : '');
        h.textContent = s.k === 'entregado' ? 'Entregado ' + hm(e.llegada) : s.k === 'cargado' ? 'Sale ' + hm(e.salida) : (e.retraso >= 30 ? '+' + dur(e.retraso) : 'Llega ' + hm(e.llegada));
        const extra = s.k === 'entregado' ? (e.retraso >= 30 ? `${dur(e.retraso)} tarde` : G.n(e.km) + ' km')
          : s.k === 'cargado' ? (e.retraso >= 30 ? `llega ${dur(e.retraso)} tarde a la cita` : G.dec(e.kg / 1000) + ' t cargadas') : 'faltan ' + G.n(e.km - s.km) + ' km';
        G.$('[data-s]', b).textContent = `${e.ciudad} · pedido ${e.pedido} · ${extra}`;
        G.$('u', b).style.width = (s.km / e.km * 100).toFixed(1) + '%';
        b.setAttribute('aria-label', `${e.cliente}, ${s.txt}`);
      };
      const pintarResumen = () => {
        const ruta = estados.filter(s => !['entregado', 'cargado'].includes(s.k)).length;
        const ent = estados.filter(s => s.k === 'entregado').length;
        const tarde = ENVIOS.filter((e, i) => e.retraso >= 30 && estados[i].k !== 'entregado').length;
        const valor = ENVIOS.reduce((s, e, i) => s + (['entregado', 'cargado'].includes(estados[i].k) ? 0 : e.valor), 0);
        G.$('#fl-res', root).innerHTML = `<div><b>${ruta}</b><span>En ruta</span></div><div><b>${ent}</b><span>Entregados hoy</span></div>
          <div class="${tarde ? 'mal' : ''}"><b>${tarde}</b><span>Con retraso</span></div><div><b>${G.mill(valor)}</b><span>Valor en tránsito</span></div>`;
      };

      // ---------- detalle ----------
      const det = G.$('#fl-det', root);
      const pintarDetalle = (animar = true) => {
        const e = ENVIOS[sel], s = estados[sel];
        const pasoActual = s.k === 'cargado' ? 2 : s.k === 'entregado' ? 5 : 3;
        const tiemposPaso = [...e.hitos, e.llegada];
        const tarde = e.retraso >= 30;
        const nota = e.retraso > 0 ? `${dur(e.retraso)} tarde` : e.cita && e.retraso < 0 ? `${dur(-e.retraso)} antes de la cita` : 'A tiempo';
        det.innerHTML = `<div class="fl-det-scroll"><div class="fl-det-in ${animar && !G.reducir ? 'entra' : ''}">
          <div class="fl-det-cab"><span class="chip ${s.tono}" data-d="chip">${s.txt}</span>
            <h2>${G.esc(e.cliente)}</h2>
            ${e.oc ? `<div class="fl-traza" aria-label="Trazabilidad"><span>OC <b>${G.esc(e.oc)}</b></span><i>→</i><span>Pedido <b>${e.pedido}</b></span>${e.citaN ? `<i>→</i><span>Cita <b>${e.citaN}</b> · muelle ${e.muelle}</span>` : ''}<i>→</i><span>Camión <b>${e.placa}</b></span><button data-orden>Ver la orden</button></div>`
              : `<p>Pedido de venta ${e.pedido} · ${e.ciudad}, ${e.depto}</p>`}</div>
          <div class="fl-eta" aria-live="off">
            <div><div class="fl-eta-l">${s.k === 'entregado' ? 'Entregado a las' : 'Llegada estimada'}${cuando(e.llegada).includes(' ') ? ' · ' + cuando(e.llegada).replace(/,? \d+:\d+$/, '') : ''}</div>
              <div class="fl-eta-v ${tarde && s.k !== 'entregado' ? 'mal' : ''}">${hm(e.llegada)}</div>
              <div class="fl-eta-n ${tarde ? 'mal' : ''}">${nota}<br>${e.cita ? `Cita en el CEDI: ${cuando(e.cita)}` : 'Compromiso: ' + hm(e.compromiso)}</div></div>
            <div><div class="fl-eta-l">Faltan</div><div class="fl-eta-v" data-d="falta">—</div><div class="fl-eta-n" data-d="falta-n">—</div></div>
          </div>
          <div class="fl-viaje"><div class="prog"><i data-d="barra" style="width:0"></i>${e.bloqueo ? `<em data-d="marca" style="left:${(e.bloqueo.km / e.km * 100).toFixed(1)}%;display:none" title="${G.esc(e.bloqueo.lugar)}"></em>` : ''}</div>
            <div class="fl-viaje-ext"><span>Bodega Cota · ${cuando(e.salida)}</span><span>${G.n(e.km)} km por carretera${e.recta ? ' (aprox.)' : ''}</span></div></div>
          <div data-d="alerta" aria-live="off"></div>
          ${e.nota ? `<p class="fl-nota">${e.nota}</p>` : ''}
          <ol class="fl-pasos" aria-label="Línea de tiempo del pedido">${PASOS.map((p, k) => {
            const hecho = k < pasoActual || (k === 4 && s.k === 'entregado') || (k === 3 && s.k !== 'cargado');
            const actual = k === pasoActual && s.k !== 'entregado';
            const malo = actual && s.tono === 'mal';
            return `<li class="${hecho && !actual ? 'hecho' : ''} ${actual ? 'actual' : ''} ${malo ? 'mal' : ''}">${k ? `<u ${k === 4 ? 'data-d="tramo"' : ''} style="width:${k < pasoActual || (k <= 3 && s.k !== 'cargado') ? 100 : 0}%"></u>` : ''}<i></i><span class="fl-paso-n">${p}</span><time>${(k === 4 && s.k !== 'entregado') || (k === 3 && s.k === 'cargado') ? 'est. ' + hm(tiemposPaso[k]) : cuando(tiemposPaso[k])}</time></li>`;
          }).join('')}</ol>
          <div class="fl-camion"><div><span>Camión</span><b>${e.placa}</b></div><div><span>Conduce</span><b title="${G.esc(e.conductor)}">${G.esc(e.conductor)}</b></div><div><span>Carga</span><b>${G.dec(e.kg / 1000)} de ${G.n(e.cap / 1000)} t</b></div></div>
          <div><div class="fl-sec"><h3>Lo que lleva</h3><span>${e.prods.length} referencias · ${G.n(e.prods.reduce((a, l) => a + l.q, 0))} unidades</span></div>
            <ul class="fl-prods">${e.prods.map(({ p, q }) => `<li>${miniatura(p, 'fl-foto')}
              <span><b>${G.esc(p.propia ? `${p.nombre}, marca propia ${p.cadena}` : p.nombre)}</b><small>${p.pres} · ${p.sku}</small></span>
              <span class="der">${G.n(q)} und.<small>${G.mill(precio(p, e.canal) * q / 1e6)}</small></span></li>`).join('')}</ul>
            <div class="fl-total"><span class="sutil">Valor del pedido, sin IVA</span><b>${G.mill(e.valor)}</b></div></div>
        </div></div>
        <div class="fl-pie"><button class="btn fl-wa" data-wa>${ICONO.wa}${s.k === 'entregado' ? 'Enviar remisión por WhatsApp' : 'Enviar rastreo por WhatsApp'}</button></div>`;
        alertaHtml = null;
        actualizarDetalle();
      };
      let alertaHtml = null;
      const actualizarDetalle = () => {
        const e = ENVIOS[sel], s = estados[sel];
        const falta = e.km - s.km, minutos = (e.llegada - sim) / 6e4;
        const set = (k, v) => { const el = G.$(`[data-d="${k}"]`, det); if (el) el.textContent = v; };
        set('falta', s.k === 'entregado' ? '0 km' : G.n(falta) + ' km');
        set('falta-n', s.k === 'entregado' ? 'Remisión firmada' : s.k === 'cargado' ? `Sale en ${dur((e.salida - sim) / 6e4)}` : `${dur(minutos)} de viaje`);
        const barra = G.$('[data-d="barra"]', det); if (barra) barra.style.width = (s.km / e.km * 100).toFixed(2) + '%';
        const tramoEl = G.$('[data-d="tramo"]', det); if (tramoEl) tramoEl.style.width = (s.k === 'entregado' ? 100 : s.km / e.km * 100).toFixed(2) + '%';
        // La incidencia cambia con la fase: por delante, detenido, paso habilitado; o cita en riesgo.
        const a = alertaDe(e, s, sim);
        const html = a ? `<div class="fl-alerta ${a.tono}">${ICONO.alerta}<b>${a.titulo}</b><p>${a.texto}</p></div>` : '';
        if (html !== alertaHtml) { alertaHtml = html; const c = G.$('[data-d="alerta"]', det); if (c) { c.innerHTML = html; c.style.display = html ? '' : 'none'; } }
        const marca = G.$('[data-d="marca"]', det); if (marca) marca.style.display = a && (a.fase === 'antes' || a.fase === 'durante') ? '' : 'none';
      };

      // ---------- WhatsApp: vista previa del mensaje antes de enviarlo ----------
      const miniMapa = (e, f) => {
        const c = e.ruta.c, k = Math.cos(c[0][1] * RAD);
        const xs = c.map(p => p[0] * k), ys = c.map(p => p[1]);
        const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
        const W = 300, H = 120, pad = 14, esc = Math.min((W - 2 * pad) / (x1 - x0 || 1), (H - 2 * pad) / (y1 - y0 || 1));
        const ox = (W - (x1 - x0) * esc) / 2, oy = (H - (y1 - y0) * esc) / 2;
        const pr = p => [(ox + (p[0] * k - x0) * esc).toFixed(1), (H - oy - (p[1] - y0) * esc).toFixed(1)];
        const d = pts => 'M' + pts.map(p => pr(p).join(' ')).join('L');
        const [cx, cy] = pr(punto(e.ruta, f)), [dx, dy] = pr(e.destino), [bx, by] = pr(c[0]);
        return `<svg class="mini" viewBox="0 0 ${W} ${H}" aria-hidden="true"><path d="${d(c)}" fill="none" stroke="#18211C" stroke-opacity=".25" stroke-width="2" stroke-linejoin="round"/>
          ${f > 0 ? `<path d="${d(tramo(e.ruta, 0, f))}" fill="none" stroke="#1F6B43" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
          <rect x="${bx - 4}" y="${by - 4}" width="8" height="8" rx="2" fill="#18211C"/><rect x="${dx - 4}" y="${dy - 4}" width="8" height="8" rx="1" fill="#fff" stroke="#18211C" stroke-width="2" transform="rotate(45 ${dx} ${dy})"/>
          <circle cx="${cx}" cy="${cy}" r="6.5" fill="${COLOR[estados[sel].tono] || COLOR['']}" stroke="#fff" stroke-width="2.5"/></svg>`;
      };
      const DOBLE = '<svg viewBox="0 0 16 11" aria-hidden="true"><path d="M1 5.8 3.9 8.7 9.6 1.8M6.4 8.7 12.2 1.8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      let porEnviar = ''; // texto que está en la vista previa
      const abrirWa = () => {
        const e = ENVIOS[sel], s = estados[sel], a = alertaDe(e, s, sim);
        const tel = `+57 31${e.pedido % 10} ••• ${String(e.pedido * 7).slice(-4)}`;
        const cuerpo = s.k === 'entregado'
          ? `<p>Hola, ${G.esc(e.cliente)}. Su pedido ${e.pedido} se entregó a las ${hm(e.llegada)}.</p><p>Adjuntamos la remisión firmada por quien recibió.</p>`
          : `<p>Hola, ${G.esc(e.cliente)}. ${s.k === 'cargado' ? `Su pedido ${e.pedido} está cargado y sale de Cota a las ${hm(e.salida)}.` : `Su pedido ${e.pedido} va en camino desde nuestra bodega de Cota.`}</p>
             <p><b>Llegada estimada: ${cuando(e.llegada)}</b>${e.retraso >= 30 && a ? `, ${dur(e.retraso)} más tarde de lo previsto (${a.titulo[0].toLowerCase() + a.titulo.slice(1)})` : ''}.</p>
             <p>Camión ${e.placa}, conduce ${G.esc(e.conductor)}.</p><p>Siga el camión: <a>gestoagro.net/rastreo/${e.pedido}</a></p>`;
        const ya = S.avisados?.get(cuerpo); // el mismo texto no se repite; si cambió el estado o la hora de llegada, es otro aviso
        if (ya) { G.toast(`${e.cliente} ya recibió este mensaje a las ${ya}. Simulado en la demo.`); return; }
        porEnviar = cuerpo;
        det.insertAdjacentHTML('beforeend', `<div class="fl-wa-capa" role="dialog" aria-label="Vista previa del mensaje de WhatsApp">
          <div class="fl-wa-cab"><span class="fl-wa-av">${G.esc(e.cliente.split(/[ ,]/)[0].slice(0, 2))}</span><span><b>${G.esc(e.cliente)}</b><small>${tel} · WhatsApp Business de Gesto Agro</small></span></div>
          <div class="fl-wa-chat"><div class="fl-wa-burb">${s.k === 'entregado' ? '' : miniMapa(e, s.km / e.km)}${cuerpo}<div class="fl-wa-hora" data-wa-hora>${hm(sim)} · sin enviar</div></div></div>
          <div class="fl-wa-acc"><button class="btn-sec" data-wa-no>Cancelar</button><button class="btn" data-wa-si>${ICONO.wa}Enviar</button></div></div>`);
        [...det.children].forEach(x => { x.inert = !x.matches('.fl-wa-capa'); }); // lo que queda debajo no recibe foco
        G.$('[data-wa-si]', det).focus();
      };
      const cerrarWa = () => { G.$('.fl-wa-capa', det)?.remove(); [...det.children].forEach(x => { x.inert = false; }); G.$('[data-wa]', det)?.focus(); };
      det.addEventListener('click', ev => {
        if (ev.target.closest('[data-orden]')) { G.comercial.verOrden = ENVIOS[sel].oc; G.ir('comercial/cen'); return; }
        if (ev.target.closest('[data-wa-no]')) { cerrarWa(); return; }
        if (ev.target.closest('[data-wa-si]')) {
          const e = ENVIOS[sel], hora = G.$('[data-wa-hora]', det);
          if (hora) { hora.classList.add('ok'); hora.innerHTML = `${hm(sim)} ${DOBLE}`; }
          G.$$('.fl-wa-acc button', det).forEach(b => { b.disabled = true; });
          (S.avisados ??= new Map()).set(porEnviar, hm(sim)); // queda en la sesión para no mandarlo dos veces
          G.toast(`Enviamos a ${e.cliente} por WhatsApp ${estados[sel].k === 'entregado' ? 'la remisión firmada' : 'el rastreo'} del pedido ${e.pedido}. Simulado en la demo.`);
          clearTimeout(tWa); tWa = setTimeout(() => { if (ctx.vigente()) cerrarWa(); }, 1600);
          return;
        }
        if (ev.target.closest('[data-wa]')) abrirWa();
      });
      det.addEventListener('keydown', ev => { if (ev.key === 'Escape' && G.$('.fl-wa-capa', det)) cerrarWa(); });

      // ---------- selección ----------
      const seleccionar = (i, { volar = true, foco = false } = {}) => {
        sel = i;
        filas.forEach((f, k) => { f.classList.toggle('on', k === i); f.setAttribute('aria-current', k === i ? 'true' : 'false'); });
        if (foco) filas[i].focus();
        pintarDetalle();
        // Solo se desplaza la lista: con los paneles apilados, scrollIntoView movería la página entera.
        const f = filas[i], arriba = f.offsetTop - lista.offsetTop, tope = arriba < lista.scrollTop ? arriba : Math.max(lista.scrollTop, arriba + f.offsetHeight - lista.clientHeight);
        lista.scrollTo({ top: tope, behavior: G.reducir ? 'auto' : 'smooth' });
        vista?.seleccionar(i, volar);
      };
      // Clic en la fila (o en el camión del mapa): queda elegido y se abre su tarjeta con las acciones.
      lista.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) { seleccionar(+b.dataset.i, { volar: false }); mostrarCamion(+b.dataset.i); } });
      lista.addEventListener('keydown', e => {
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
        e.preventDefault();
        seleccionar((sel + (e.key === 'ArrowDown' ? 1 : ENVIOS.length - 1)) % ENVIOS.length, { foco: true });
      });
      G.$('.fl-cam-ctl', root).addEventListener('click', e => {
        const b = e.target.closest('[data-cam]'); if (!b || !vista) return;
        if (b.dataset.cam === 'seguir') vista.seleccionar(sel, true); else vista.verRed();
      });
      const marcarCamara = () => G.$$('[data-cam]', root).forEach(b => b.classList.toggle('on', b.dataset.cam === 'seguir' ? siguiendo : !siguiendo && vista?.enRed));

      // ---------- tarjeta del camión (G.camion, nucleo.js) ----------
      const nombreLinea = p => p.propia ? `${p.nombre}, marca propia ${p.cadena}` : `${p.nombre}${p.pres ? ' ' + p.pres : ''}`;
      const seguir = i => { if (ctx.vigente()) seleccionar(i, { volar: true }); };
      const mostrarCamion = i => {
        const e = ENVIOS[i], s = estados[i];
        const estado = s.k === 'entregado' ? `Entregado a las ${hm(e.llegada)}`
          : s.k === 'cargado' ? `Cargado en Cota · sale a las ${hm(e.salida)}`
          : `${s.txt} · ${e.retraso >= 30 ? dur(e.retraso) + ' tarde' : 'faltan ' + G.n(e.km - s.km) + ' km'}`;
        const acciones = [];
        if (s.k === 'cargado') acciones.push({ texto: 'Despachar ya', principal: true, sale: true, fn: () => despacharYa(i) });
        else acciones.push({ texto: 'Seguir en el mapa', principal: true, fn: () => seguir(i) });
        acciones.push({ texto: s.k === 'entregado' ? 'Enviar remisión por WhatsApp' : 'Enviar rastreo por WhatsApp', fn: () => { if (!ctx.vigente()) return; seleccionar(i, { volar: false }); abrirWa(); } });
        G.camion.mostrar({
          placa: e.placa, titulo: e.cliente, sub: `Pedido ${e.pedido} · ${e.camion} · ${G.dec(e.kg / 1000)} t de ${G.n(e.cap / 1000)} t`,
          estado, tono: s.tono === 'mal' ? 'mal' : s.tono === 'alerta' ? 'alerta' : s.k === 'cargado' ? '' : 'ok',
          avance: s.km / e.km, origen: 'Bodega Cota', destino: e.ciudad, eta: s.k === 'entregado' ? '' : cuando(e.llegada),
          conductor: e.conductor, carga: e.prods.map(({ p, q }) => ({ nombre: nombreLinea(p), unidades: q })), acciones,
        });
      };
      // El turno de Logística de un envío de Comercial (Andenes de hoy lo libera cuando sale el camión).
      const turnoDe = e => G.logistica?.turnos?.().find(T => T.envio === e.id);
      const despacharYa = i => {
        const e = ENVIOS[i]; if (!ctx.vigente() || !e || estadoEn(e, ahora()).k !== 'cargado') return;
        const T = turnoDe(e);
        const dsp = G.despachos.intentar({ cliente: e.cliente, destino: claveCiudad(e.ciudad), carga: e.prods.map(({ p, q }) => ({ sku: p.sku, nombre: nombreLinea(p), unidades: q })),
          anden: T?.anden, turno: T?.id, envio: e.id, origen: 'comercial', placa: e.placa, conductor: e.conductor, pedido: e.pedido });
        if (dsp) seguir(i);
      };

      // ---------- despachar un pedido listo ----------
      const btnDesp = G.$('[data-despachar]', root), cabLista = G.$('.fl-lista-cab', root), panelLista = G.$('.fl-lista', root);
      const pendientes = () => LISTOS.filter(o => !S.despachos.some(e => e.pedido === o.pedido));
      const pintarBoton = () => {
        const n = pendientes().length;
        G.$('[data-listos]', btnDesp).textContent = n ? `· ${n} ${n === 1 ? 'listo' : 'listos'}` : '';
        btnDesp.disabled = !n; btnDesp.title = n ? 'Elige un pedido alistado en Cota y despáchalo' : 'No quedan pedidos listos para salir';
      };
      const cargaDe = o => o.lineas.map(([sku, q]) => ({ sku, nombre: nombreLinea(producto(sku)), unidades: Math.min(q, G.inventario.stock(sku)) })).filter(x => x.unidades > 0);
      const cerrarListos = () => { G.$('.fl-listos', root)?.remove(); [...panelLista.children].forEach(x => { x.inert = false; }); btnDesp.setAttribute('aria-expanded', 'false'); };
      const abrirListos = () => {
        if (G.$('.fl-listos', root)) { cerrarListos(); return; }
        const ls = pendientes();
        const tarjeta = o => {
          const c = cargaDe(o), kg = c.reduce((a, x) => a + producto(x.sku).kg * x.unidades, 0), und = c.reduce((a, x) => a + x.unidades, 0);
          return `<button class="fl-listo" data-listo="${o.pedido}"><b>${G.esc(o.cliente)}</b><span class="dest">${CIUDAD[o.destino][0]}</span>
            <small>Pedido ${o.pedido} · ${c.length} referencias · ${G.n(und)} und · ${G.dec(kg / 1000)} t</small><small>${G.esc(o.que)}</small></button>`;
        };
        panelLista.insertAdjacentHTML('beforeend', `<div class="fl-listos" role="dialog" aria-label="Pedidos listos para despachar" style="--top:${cabLista.offsetHeight}px">
          <div class="fl-listos-cab"><b>Listos para salir de Cota</b><small>Alistados y cargados. Elige uno para despacharlo.</small></div>
          ${ls.length ? ls.map(tarjeta).join('') : '<p class="vacio">Ya salieron todos los pedidos listos. Los despachos de la bodega también aparecen en esta lista.</p>'}
          <button class="btn-sec" data-listos-no>Cancelar</button></div>`);
        btnDesp.setAttribute('aria-expanded', 'true');
        [...panelLista.children].forEach(x => { x.inert = !x.matches('.fl-lista-cab, .fl-listos'); });
        G.$('.fl-listo, [data-listos-no]', panelLista)?.focus();
      };
      const verListo = o => {
        const c = cargaDe(o), cli = G.clientes.find(x => x.nombre === o.cliente);
        G.camion.mostrar({
          titulo: o.cliente, sub: `Pedido ${o.pedido} · ${cli?.canal || 'Cliente'} en ${CIUDAD[o.destino][0]}`, estado: 'Cargado, listo para salir', tono: 'ok', avance: 0,
          origen: 'Bodega Cota', destino: CIUDAD[o.destino][0], eta: cuando(ahora() + horasEstimadas(o.destino) * 36e5),
          carga: c.map(x => ({ nombre: x.nombre, unidades: x.unidades })),
          acciones: [{ texto: 'Despachar', principal: true, sale: true, fn: () => despacharListo(o) }],
        });
      };
      let seguirNuevo = false;
      const despacharListo = o => {
        if (!ctx.vigente() || S.despachos.some(e => e.pedido === o.pedido)) return;
        seguirNuevo = true;
        if (!G.despachos.intentar({ cliente: o.cliente, destino: o.destino, carga: cargaDe(o), origen: 'comercial', pedido: o.pedido })) seguirNuevo = false;
      };
      btnDesp.addEventListener('click', abrirListos);
      panelLista.addEventListener('click', e => {
        if (e.target.closest('[data-listos-no]')) { cerrarListos(); btnDesp.focus(); return; }
        const b = e.target.closest('[data-listo]'); if (!b) return;
        const o = LISTOS.find(x => x.pedido === +b.dataset.listo); cerrarListos(); if (o) verListo(o);
      });
      panelLista.addEventListener('keydown', e => { if (e.key === 'Escape' && G.$('.fl-listos', root)) { cerrarListos(); btnDesp.focus(); } });

      // ---------- despachos nuevos mientras la vista está abierta ----------
      // El oyente del módulo (recibirDespacho) ya lo registró en la sesión; aquí se agrega el camión al mapa y a la lista.
      const agregarDespacho = d => {
        const r = recibirDespacho(d), seguirlo = seguirNuevo; seguirNuevo = false;
        if (!ctx.vigente() || r.existente || ENVIOS.includes(r.e)) return;
        const i = ENVIOS.push(r.e) - 1;
        estados[i] = estadoEn(r.e, ahora());
        ponerFila(i); pintarFila(i); pintarResumen(); pintarBoton();
        filas[i].classList.add('llega');
        vista?.agregar(r.e, i);
        if (seguirlo) { seleccionar(i, { volar: true }); aviso(`Salió de Cota el camión ${r.e.placa} hacia ${r.e.cliente}, ${r.e.ciudad}. SAP registró la entrega del pedido ${r.e.pedido}.`); }
        else aviso(`Nuevo despacho desde ${quien(d.origen)}: el camión ${r.e.placa} sale hacia ${r.e.cliente}, ${r.e.ciudad}.`);
      };
      ctx.alSalir(G.escuchar('despacho', agregarDespacho));

      ENVIOS.forEach((_, i) => pintarFila(i));
      pintarResumen(); pintarBoton();
      if (!ENVIOS.length) { elMapa.innerHTML = ''; det.innerHTML = '<p style="padding:16px 18px">No hay camiones de Comercial cargados ni en ruta. Cuando salga uno aparece en la lista.</p>'; return; } // sin camiones no hay mapa que seguir
      seleccionar(sel, { volar: false });

      // ---------- eventos de negocio (cambios de estado) ----------
      // Un aviso a la vez: si llegan varios juntos, esperan su turno.
      const cola = []; let tAviso = 0;
      const siguienteAviso = () => { tAviso = 0; const m = cola.shift(); if (!m || !ctx.vigente()) return; G.toast(m); tAviso = setTimeout(siguienteAviso, 3400); };
      const aviso = m => { cola.push(m); if (!tAviso) siguienteAviso(); };
      ctx.alSalir(() => clearTimeout(tAviso));
      const avisar = (e, antes, ahora) => {
        if (ahora.k === 'entregado') aviso(`${e.cliente} recibió el pedido ${e.pedido}. El conductor subió la remisión firmada.`);
        else if (antes.k === 'cargado') aviso(`Salió de Cota el camión ${e.placa} hacia ${e.cliente}.`);
        else if (antes.k === 'detenido') aviso(`Se abrió el paso en la vía. El camión ${e.placa} sigue hacia ${e.ciudad}.`);
      };

      // ---------- mapa (o versión mínima) ----------
      const avisoMin = msg => { if (!vivo) return; caja.insertAdjacentHTML('beforeend', `<div class="fl-aviso" role="status">${msg}</div>`); };
      const crearSvg = motivo => {
        elMapa.innerHTML = '';
        vista = vistaSvg(elMapa, ENVIOS);
        avisoMin(motivo);
        vista.seleccionar(sel, false);
        marcarCamara();
      };
      if (sinRutas) avisoMin('No cargaron las rutas guardadas. Se muestran trayectos en línea recta.');
      let maplibregl = null;
      try { maplibregl = await G.lib.maplibre(); } catch (err) { console.warn(err); }
      if (!ctx.vigente()) return;
      if (!maplibregl) crearSvg('No se pudo cargar la librería del mapa. Se muestra una versión simplificada sin relieve.');
      else {
        try {
          vista = await vistaMapa(maplibregl, elMapa, caja, ctx, {
            alSeguir: v => { siguiendo = v; marcarCamara(); },
            alElegir: i => { seleccionar(i, { volar: false }); mostrarCamion(i); },
            sel: () => sel,
          }, ENVIOS);
        } catch (err) {
          console.warn(err);
          if (!ctx.vigente()) return;
          crearSvg('El mapa en 3D no está disponible en este equipo o sin internet. Se muestra una versión simplificada.');
        }
      }
      if (!ctx.vigente() || !vista) return;
      ctx.alSalir(() => vista.destruir());

      // ---------- bucle ----------
      let ultimo = performance.now(), acumTexto = 0, acumEstela = 1e9, raf = 0;
      const paso = t => {
        raf = requestAnimationFrame(paso);
        const dt = Math.min(t - ultimo, 100); ultimo = t;
        sim = ahora();
        acumTexto += dt; acumEstela += dt;
        const posiciones = ENVIOS.map((e, i) => {
          const s = estadoEn(e, sim), antes = estados[i];
          if (s.k !== antes.k || s.tono !== antes.tono) { estados[i] = s; pintarFila(i); pintarResumen(); if (s.k !== antes.k) avisar(e, antes, s); if (i === sel && !G.$('.fl-wa-capa', det)) pintarDetalle(false); }
          else estados[i] = s;
          const f = s.km / e.km;
          return { p: punto(e.ruta, f), r: rumbo(e.ruta, Math.min(f, 0.999)), f, s };
        });
        vista.mover(posiciones, sel, dt);
        if (acumEstela > 120) { acumEstela = 0; vista.estelas(posiciones, sel); }
        if (acumTexto > 400) {
          acumTexto = 0;
          G.$('#fl-hora', root).textContent = hm(sim);
          G.$('#fl-dia', root).textContent = etiquetaDia(sim);
          ENVIOS.forEach((_, i) => pintarFila(i));
          actualizarDetalle();
          vista.cierres?.(sim);
        }
      };
      raf = requestAnimationFrame(paso);
      ctx.alSalir(() => cancelAnimationFrame(raf));
      marcarCamara();
    },
  });

  // =====================================================================================================
  // Mapa MapLibre con relieve
  // =====================================================================================================
  async function vistaMapa(maplibregl, el, caja, ctx, cb, ENVIOS) {
    el.innerHTML = '';
    // Caja de toda la red (se recalcula: los despachos nuevos pueden ir a ciudades fuera de la red inicial).
    const cajaRed = () => ENVIOS.flatMap(e => e.ruta.c).reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [180, 90, -180, -90]);
    const bbox = cajaRed();
    const relleno = () => {
      if (getComputedStyle(G.$('.fl-lista', caja)).position !== 'absolute') return { left: 24, right: 24, top: 40, bottom: 24 }; // paneles apilados
      const izq = G.$('.fl-lista', caja).offsetWidth, der = G.$('.fl-det', caja).offsetWidth;
      return { left: izq + 24, right: der + 24, top: 70, bottom: 60 };
    };
    const map = new maplibregl.Map({
      container: el, style: G.MAPA_ESTILO, bounds: [[bbox[0], bbox[1]], [bbox[2], bbox[3]]], fitBoundsOptions: { padding: relleno() },
      pitch: 0, maxPitch: 78, attributionControl: { compact: true }, fadeDuration: 0, canvasContextAttributes: { antialias: true },
      cooperativeGestures: false, dragRotate: true,
    });
    let quitado = false;
    const destruir = () => { if (!quitado) { quitado = true; try { map.remove(); } catch (e) { /* ya quitado */ } } };
    ctx.alSalir(destruir);
    map.scrollZoom.setWheelZoomRate(1 / 300);

    await new Promise((ok, mal) => {
      const t = setTimeout(() => mal(new Error('El mapa tardó demasiado en cargar')), 20000);
      map.once('load', () => { clearTimeout(t); ok(); });
      map.on('error', e => { if (!map.loaded() && !map.isStyleLoaded()) { clearTimeout(t); mal(e.error || new Error('Error del mapa')); } });
      ctx.alSalir(() => clearTimeout(t));
    }).catch(err => { destruir(); throw err; });
    if (!ctx.vigente()) return { destruir, mover() {}, estelas() {}, seleccionar() {}, verRed() {}, agregar() {} };

    G.limpiarEstilo?.(map); // filtros de positron que comparan propiedades ausentes (nucleo.js)
    // ---- relieve y cielo ----
    const primeraEtiqueta = map.getStyle().layers.find(l => l.type === 'symbol')?.id;
    const dem = { type: 'raster-dem', tiles: [G.TERRENO], tileSize: 256, encoding: 'terrarium', maxzoom: 13, attribution: 'Relieve: Terrain Tiles (Mapzen, AWS)' };
    map.addSource('fl-dem', dem);
    map.addSource('fl-dem-sombra', { ...dem, attribution: undefined });
    map.addLayer({ id: 'fl-sombra', type: 'hillshade', source: 'fl-dem-sombra', paint: {
      'hillshade-exaggeration': 0.42, 'hillshade-shadow-color': '#56645B', 'hillshade-highlight-color': '#FFFFFF', 'hillshade-accent-color': '#7E8A82', 'hillshade-illumination-direction': 315 } }, primeraEtiqueta);
    map.setTerrain({ source: 'fl-dem', exaggeration: 1.7 });
    try { map.setSky({ 'sky-color': '#DCE6EE', 'horizon-color': '#F4F6F3', 'fog-color': '#F4F6F3', 'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.7, 'fog-ground-blend': 0.35, 'atmosphere-blend': 0 }); } catch (e) { /* sin cielo */ }
    // Tonos de la base más cálidos, coherentes con "Oficina clara".
    const pintar = (id, prop, v) => { if (map.getLayer(id)) try { map.setPaintProperty(id, prop, v); } catch (e) { /* capa sin esa propiedad */ } };
    pintar('background', 'background-color', '#F1F3EF');
    pintar('water', 'fill-color', '#D3DEE3');
    pintar('park', 'fill-color', '#E4EBE2');
    pintar('landcover_wood', 'fill-color', '#E4EBE2');

    // ---- capas de rutas ----
    const fc = feats => ({ type: 'FeatureCollection', features: feats });
    const linea = (c, props) => ({ type: 'Feature', properties: props, geometry: { type: 'LineString', coordinates: c } });
    map.addSource('fl-rutas', { type: 'geojson', data: fc(ENVIOS.map((e, i) => linea(e.ruta.c, { i }))) });
    map.addSource('fl-hecho', { type: 'geojson', data: fc([]) });
    map.addSource('fl-estela', { type: 'geojson', data: fc([]), lineMetrics: true });
    const ancho = (a, b) => ['interpolate', ['linear'], ['zoom'], 5, a, 11, b];
    // Ancho según zoom y según si es el camión elegido (zoom solo puede ir en el interpolate de afuera).
    const anchoSel = (a, b, c, d) => ['interpolate', ['linear'], ['zoom'], 5, ['case', ['==', ['get', 'sel'], true], a, b], 11, ['case', ['==', ['get', 'sel'], true], c, d]];
    // Etiquetas del mapa base en español y, de lejos, sin poblados que choquen con los destinos.
    const LUGARES = ['label_other', 'label_village', 'label_town', 'label_city', 'label_city_capital', 'label_country_1', 'label_country_2', 'label_country_3'];
    map.getStyle().layers.forEach(l => {
      if (l.type !== 'symbol' || !/name/.test(JSON.stringify(l.layout?.['text-field'] || ''))) return;
      try { map.setLayoutProperty(l.id, 'text-field', ['coalesce', ['get', 'name:es'], ['get', 'name:latin'], ['get', 'name']]); } catch (e) { /* capa sin texto */ }
    });
    let lejos = null;
    const revisarZoom = () => {
      const v = map.getZoom() < 8.6;
      if (v === lejos) return;
      lejos = v; caja.classList.toggle('fl-lejos', v);
      LUGARES.forEach(id => map.getLayer(id) && map.setLayoutProperty(id, 'visibility', v ? 'none' : 'visible'));
    };
    map.addLayer({ id: 'fl-rutas', type: 'line', source: 'fl-rutas', layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#18211C', 'line-opacity': 0.28, 'line-width': ancho(1.6, 2.4) } }, primeraEtiqueta);
    map.addLayer({ id: 'fl-ruta-sel', type: 'line', source: 'fl-rutas', filter: ['==', ['get', 'i'], -1], layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#18211C', 'line-opacity': 0.75, 'line-width': ancho(1.6, 3.2), 'line-dasharray': [1.5, 1.8] } }, primeraEtiqueta);
    map.addLayer({ id: 'fl-hecho', type: 'line', source: 'fl-hecho', layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#1F6B43', 'line-opacity': ['case', ['==', ['get', 'sel'], true], 0.9, 0.5], 'line-width': anchoSel(3.4, 2.6, 5, 3) } });
    map.addLayer({ id: 'fl-estela', type: 'line', source: 'fl-estela', layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-width': anchoSel(6, 3.5, 13, 7), 'line-blur': ancho(1, 3),
        'line-gradient': ['interpolate', ['linear'], ['line-progress'], 0, 'rgba(31,107,67,0)', 0.55, 'rgba(46,158,91,0.45)', 1, 'rgba(46,158,91,0.95)'] } });

    // ---- marcadores ----
    const marcador = (elm, ll, opts = {}) => new maplibregl.Marker({ element: elm, ...opts }).setLngLat(ll).addTo(map);
    const div = html => { const x = document.createElement('div'); x.innerHTML = html; return x.firstElementChild; };
    marcador(div(`<div class="fl-bodega">${G.logo(26)}<span>Bodega Cota</span></div>`), G.empresa.coordBodega, { anchor: 'left', offset: [-13, 0] });
    // Destinos a menos de 12 km se rotulan juntos (Barranquilla tiene dos clientes).
    const destinos = [];
    ENVIOS.forEach(e => {
      const g = destinos.find(x => !!x[0].local === !!e.local && dist(x[0].destino, e.destino) < (e.local ? 0.5 : 12));
      if (g) g.push(e); else destinos.push([e]);
    });
    const rotulo = es => { const e = es[0]; return `<div class="fl-dest ${e.local ? 'local' : ''}"><i></i><span>${G.esc(es.length > 1 ? e.ciudad : e.cliente)}<small>${es.length > 1 ? es.map(x => G.esc(x.cliente.split(',')[0])).join(' y ') : e.ciudad}</small></span></div>`; };
    destinos.forEach(es => { es.m = marcador(div(rotulo(es)), es[0].destino, { anchor: 'left', offset: [-6, 0] }); });
    const cierres = ENVIOS.filter(e => e.bloqueo).map(e => {
      const b = e.bloqueo, m = marcador(div(`<div class="fl-cierre" style="--c:${COLOR[b.tono]}"><i>!</i><span>${G.esc(b.lugar)}</span></div>`), b.pos, { anchor: 'left', offset: [-11, 0] });
      return { e, m };
    });
    const crearCamion = (e, i) => {
      const b = document.createElement('button');
      b.className = 'fl-cam'; b.dataset.i = i; b.type = 'button';
      b.setAttribute('aria-label', `Camión ${e.placa} hacia ${e.cliente}`); b.title = `${e.placa}: ver el camión`;
      b.innerHTML = `<span class="fl-cam-puck">${ICONO.flecha}</span><span class="fl-cam-etq"><b>${e.placa}</b>${G.esc(e.cliente)}</span>`;
      b.addEventListener('click', ev => { ev.stopPropagation(); cb.alElegir(i); });
      const m = marcador(b, e.ruta.c[0]);
      return { b, m, puck: b.firstElementChild, icono: '', rot: 0 };
    };
    const camiones = ENVIOS.map(crearCamion);

    // ---- cámara ----
    let siguiendo = false, enRed = true, volando = false, rumboCam = 0, lerpCentro = 0, finPendiente = null;
    // Si un vuelo se interrumpe (otro camión o "Toda la red"), su callback de llegada no debe dispararse.
    const cancelarVuelo = () => { if (finPendiente) { map.off('moveend', finPendiente); finPendiente = null; } volando = false; };
    const api = { destruir, enRed: true };
    const fijarSiguiendo = v => { siguiendo = v; if (v) { enRed = false; api.enRed = false; } cb.alSeguir(v); };
    map.scrollZoom.enable({ around: 'center' });
    map.on('dragstart', () => { if (siguiendo) fijarSiguiendo(false); enRed = false; api.enRed = false; cb.alSeguir(false); });
    map.on('zoom', revisarZoom);
    revisarZoom();
    let ultimas = null;

    api.seleccionar = (i, volar) => {
      map.setFilter('fl-ruta-sel', ['==', ['get', 'i'], i]);
      camiones.forEach((c, k) => c.b.classList.toggle('on', k === i));
      if (ultimas) api.estelas(ultimas, i);
      // Elegir sin volar deja la cámara donde está (si seguía a otro camión, deja de seguirlo).
      if (!volar) { if (siguiendo && !volando) fijarSiguiendo(false); return; }
      const e = ENVIOS[i], pos = ultimas?.[i] || { p: e.ruta.c[0], r: rumbo(e.ruta, 0.001), f: 0 };
      const zoom = e.local ? 13.2 : 11.6;
      volando = true; enRed = false; api.enRed = false;
      rumboCam = pos.r;
      cancelarVuelo();
      map.stop();
      volando = true;
      const fin = () => { finPendiente = null; volando = false; lerpCentro = 0; fijarSiguiendo(true); };
      if (G.reducir) { map.jumpTo({ center: pos.p, zoom, pitch: 62, bearing: pos.r, padding: relleno() }); fin(); return; }
      finPendiente = fin;
      map.once('moveend', fin);
      map.flyTo({ center: pos.p, zoom, pitch: 62, bearing: pos.r, padding: relleno(), duration: 3200, curve: 1.5, essential: true });
    };
    api.verRed = () => {
      cancelarVuelo();
      fijarSiguiendo(false); enRed = true; api.enRed = true;
      map.stop();
      // El relleno del mapa ya descuenta los paneles; aquí solo se agrega un margen.
      map.setPadding(relleno());
      const bb = cajaRed();
      map.fitBounds([[bb[0], bb[1]], [bb[2], bb[3]]], { padding: { top: 20, bottom: 30, left: 20, right: 20 }, pitch: 40, bearing: -8, duration: G.reducir ? 0 : 2400 });
      cb.alSeguir(false);
    };
    api.mover = (pos, sel, dt) => {
      ultimas = pos;
      const brg = map.getBearing();
      pos.forEach((x, i) => {
        const c = camiones[i];
        c.m.setLngLat(x.p);
        const tipo = x.s.k === 'entregado' ? 'check' : x.s.k === 'cargado' ? 'andén' : 'flecha';
        if (tipo !== c.icono) { c.icono = tipo; c.puck.innerHTML = ICONO[tipo]; c.b.classList.toggle('ent', tipo === 'check'); }
        const color = x.s.k === 'cargado' ? COLOR.anden : COLOR[x.s.tono] || COLOR[''];
        if (c.color !== color) { c.color = color; c.b.style.setProperty('--c', color); }
        const rot = tipo === 'flecha' ? x.r - brg : 0;
        if (Math.abs(rot - c.rot) > 0.5) { c.rot = rot; c.puck.firstElementChild.style.transform = `rotate(${rot}deg)`; }
      });
      if (siguiendo && !volando) {
        const x = pos[sel];
        // La cámara alcanza al camión con suavidad y gira despacio hacia su rumbo.
        lerpCentro = Math.min(1, lerpCentro + dt / 1200);
        const k = 0.06 + 0.5 * lerpCentro;
        const c = map.getCenter();
        const centro = [c.lng + (x.p[0] - c.lng) * k, c.lat + (x.p[1] - c.lat) * k];
        let delta = ((x.r - rumboCam + 540) % 360) - 180;
        if (x.s.k === 'entregado' || x.s.k === 'cargado' || x.s.k === 'detenido') delta = 0;
        rumboCam += delta * Math.min(1, dt / 4000);
        map.jumpTo({ center: centro, bearing: G.reducir ? map.getBearing() : rumboCam });
      }
    };
    api.estelas = (pos, sel) => {
      map.getSource('fl-hecho').setData(fc(pos.map((x, i) => x.f > 0 ? linea(tramo(ENVIOS[i].ruta, 0, x.f), { sel: i === sel }) : null).filter(Boolean)));
      map.getSource('fl-estela').setData(fc(pos.map((x, i) => {
        const e = ENVIOS[i]; if (x.f <= 0 || x.s.k === 'entregado') return null;
        const largo = (e.local ? 4 : 38) / e.ruta.len;
        return linea(tramo(e.ruta, Math.max(0, x.f - largo), x.f), { sel: i === sel });
      }).filter(Boolean)));
    };
    // Despacho nuevo: su ruta, su destino (si no estaba rotulado) y su camión, que arranca en Cota.
    api.agregar = (e, i) => {
      map.getSource('fl-rutas').setData(fc(ENVIOS.map((x, k) => linea(x.ruta.c, { i: k }))));
      const g = destinos.find(x => !!x[0].local === !!e.local && dist(x[0].destino, e.destino) < (e.local ? 0.5 : 12));
      if (g) { g.push(e); g.m.getElement().innerHTML = div(rotulo(g)).innerHTML; }
      else { const es = [e]; es.m = marcador(div(rotulo(es)), e.destino, { anchor: 'left', offset: [-6, 0] }); destinos.push(es); }
      camiones[i] = crearCamion(e, i);
    };
    api.cierres = t => cierres.forEach(({ e, m }) => m.getElement().classList.toggle('fin', t > e.bloqueo.sigue + 20 * 6e4));

    // Presentación: primero la red completa con algo de inclinación; luego vuela al camión seleccionado.
    map.setPadding(relleno());
    if (!G.reducir) map.easeTo({ pitch: 35, bearing: -6, duration: 1400 });
    const t = setTimeout(() => { if (ctx.vigente()) api.seleccionar(cb.sel(), true); }, G.reducir ? 0 : 1700);
    ctx.alSalir(() => clearTimeout(t));
    const onResize = () => map.setPadding(relleno());
    addEventListener('resize', onResize);
    ctx.alSalir(() => removeEventListener('resize', onResize));
    return api;
  }

  // =====================================================================================================
  // Versión mínima en SVG (sin WebGL o sin librería de mapas)
  // =====================================================================================================
  function vistaSvg(el, envios) {
    const W = 1000, H = 1000, x0 = -80, x1 = -66.5, y0 = -4.4, y1 = 12.6;
    const k = Math.min(W / (x1 - x0), H / (y1 - y0));
    const pr = ([x, y]) => [((x - x0) * k).toFixed(1), ((y1 - y) * k).toFixed(1)];
    const ruta = c => 'M' + c.map(p => pr(p).join(' ')).join('L');
    const deps = (G.geo?.colombia?.features || []).map(f => {
      const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
      return `<path class="dep" d="${polys.map(p => p.map(r => ruta(r) + 'Z').join('')).join('')}"/>`;
    }).join('');
    el.innerHTML = `<svg class="fl-svg" viewBox="${pr([-79, 12.6])[0] - 40} 0 ${(x1 - x0) * k} ${(y1 - y0) * k}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Mapa simplificado de rutas">
      ${deps}${envios.map(e => `<path class="ruta" d="${ruta(e.ruta.c)}"/>`).join('')}${envios.map(() => '<path class="hecho" d=""/>').join('')}
      ${envios.map(e => `<g data-c><circle r="7" fill="#18211C" stroke="#fff" stroke-width="2.5"/></g>`).join('')}</svg>`;
    const hechos = G.$$('.hecho', el), cams = G.$$('[data-c]', el), svg = G.$('svg', el);
    const ns = 'http://www.w3.org/2000/svg', nodo = (tag, attrs) => { const n = document.createElementNS(ns, tag); Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v)); return n; };
    return {
      enRed: true,
      destruir() {},
      agregar(e, i) {
        svg.insertBefore(nodo('path', { class: 'ruta', d: ruta(e.ruta.c) }), hechos[0] || null);
        hechos[i] = svg.appendChild(nodo('path', { class: 'hecho', d: '' }));
        const g = nodo('g', { 'data-c': '' }); g.appendChild(nodo('circle', { r: 7, fill: '#18211C', stroke: '#fff', 'stroke-width': 2.5 }));
        cams[i] = svg.appendChild(g);
      },
      seleccionar(i) { cams.forEach((c, j) => c.firstElementChild.setAttribute('r', j === i ? 11 : 7)); },
      verRed() {},
      mover(pos) { pos.forEach((x, i) => { const [a, b] = pr(x.p); cams[i].setAttribute('transform', `translate(${a} ${b})`); cams[i].firstElementChild.setAttribute('fill', COLOR[x.s.tono] || COLOR['']); }); },
      estelas(pos) { pos.forEach((x, i) => hechos[i].setAttribute('d', x.f > 0 ? ruta(tramo(envios[i].ruta, 0, x.f)) : '')); },
    };
  }
})();
