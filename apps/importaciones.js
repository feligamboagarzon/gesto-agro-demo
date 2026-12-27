//# allFunctionsCalledOnLoad
// Compras e importaciones · Cargamentos en camino (vistas "En Colombia" e "Internacional").
// Este archivo también define G.compras: proveedores, contenedores, órdenes en camino y la proyección de inventario
// que usa la app "Días de inventario" (cobertura.js se carga después de este archivo).
//
// Qué es real y qué es de demostración:
//   real (docs/investigacion-gesto-agro.md): United Petfood (Bélgica y España, planta en El Burgo de Ebro, Zaragoza),
//   Canada Litter (se produce en Canadá), descargas en Cartagena, los productos, sus fotos y su stock de datos.js.
//   de demostración: puertos de cargue (Amberes, Valencia, Montreal, Génova, Shanghái), proveedores de Italia y China,
//   maquila y proveedores nacionales, navieras, números de contenedor y BL, fechas, cantidades, valores y tasas de cambio.
(() => {
  'use strict';
  const G = window.Gesto;

  // =====================================================================================================
  // Modelo compartido de compras (G.compras)
  // =====================================================================================================
  const C = (G.compras = {});
  const IMG = 'https://gestoagro.net/img/';
  // Tasas de cambio compartidas (datos.js, G.TASAS). COP por unidad.
  C.tasa = mon => mon === 'COP' ? 1 : (G.TASAS?.[mon] ?? { USD: 3955, EUR: 4610 }[mon]);
  C.TASA = new Proxy({}, { get: (_, mon) => C.tasa(mon) });
  // Número de contenedor ISO 6346 con su dígito de control calculado.
  C.iso = (dueno, serie) => {
    const val = ch => { if (/\d/.test(ch)) return +ch; let v = 10; for (let c = 65; c < ch.charCodeAt(0); c++) { v++; if (v % 11 === 0) v++; } return v; };
    const txt = dueno + serie; let suma = 0;
    for (let i = 0; i < 10; i++) suma += val(txt[i]) * 2 ** i;
    return `${dueno} ${serie}-${suma % 11 % 10}`;
  };
  C.HORIZONTE = 90;
  C.dinero = (v, mon) => mon === 'COP' ? G.mill(v / 1e6) : `${mon} ${G.n(v)}`;
  C.dia = d => G.fecha(G.masDias(d));
  C.DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

  C.puertos = {
    valencia: { nombre: 'Valencia', pais: 'España', coord: [-0.3, 39.44] },
    amberes: { nombre: 'Amberes', pais: 'Bélgica', coord: [4.38, 51.27] },
    montreal: { nombre: 'Montreal', pais: 'Canadá', coord: [-73.52, 45.55] },
    genova: { nombre: 'Génova', pais: 'Italia', coord: [8.9, 44.4] },
    shanghai: { nombre: 'Shanghái', pais: 'China', coord: [122.05, 30.62] },
    kingston: { nombre: 'Kingston', pais: 'Jamaica', coord: [-76.8, 17.92], transbordo: true },
    cartagena: { nombre: 'Cartagena', pais: 'Colombia', coord: [-75.55, 10.4], destino: true },
    buenaventura: { nombre: 'Buenaventura', pais: 'Colombia', coord: [-77.07, 3.88], destino: true },
  };

  // Tiempo de reposición = producción + mar + puerto y aduana + camión hasta Cota (días).
  C.proveedores = [
    { id: 'up-es', nombre: 'United Petfood Spain', corto: 'United Petfood', etiqueta: 'United Petfood, España', pais: 'España', cod: 'ES', lugar: 'El Burgo de Ebro, Zaragoza', puerto: 'valencia', destino: 'cartagena', moneda: 'EUR', lt: [21, 16, 3, 2], real: true, ilustrativa: true },
    { id: 'up-be', nombre: 'United Petfood', corto: 'United Petfood', etiqueta: 'United Petfood, Bélgica', pais: 'Bélgica', cod: 'BE', lugar: 'Bélgica', puerto: 'amberes', destino: 'cartagena', moneda: 'EUR', lt: [21, 18, 3, 2], real: true, ilustrativa: true },
    { id: 'canada', nombre: 'Fabricante de Canada Litter', corto: 'Canada Litter', etiqueta: 'Canada Litter, Canadá', pais: 'Canadá', cod: 'CA', lugar: 'Canadá', puerto: 'montreal', destino: 'cartagena', moneda: 'USD', lt: [10, 14, 3, 2], real: true },
    { id: 'italia', nombre: 'Proveedor de húmedos en Italia', corto: 'Húmedos de Italia', etiqueta: 'Húmedos de Italia', pais: 'Italia', cod: 'IT', lugar: 'Italia', puerto: 'genova', destino: 'cartagena', moneda: 'EUR', lt: [20, 18, 3, 2] },
    { id: 'china', nombre: 'Proveedor de arena de tofu en China', corto: 'Arena de tofu, China', etiqueta: 'Arena de tofu, China', pais: 'China', cod: 'CN', lugar: 'China', puerto: 'shanghai', destino: 'buenaventura', moneda: 'USD', lt: [15, 32, 3, 3] },
    { id: 'maquila', nombre: 'Maquila nacional de alimento seco', corto: 'Maquila nacional', etiqueta: 'Maquila nacional', pais: 'Colombia', cod: 'CO', lugar: 'Colombia', moneda: 'COP', lt: [14, 0, 0, 1], nacional: true },
    { id: 'arenas', nombre: 'Proveedor nacional de arenas', corto: 'Arenas nacionales', etiqueta: 'Arenas nacionales', pais: 'Colombia', cod: 'CO', lugar: 'Colombia', moneda: 'COP', lt: [8, 0, 0, 2], nacional: true },
    { id: 'snacks', nombre: 'Proveedor nacional de snacks', corto: 'Snacks nacionales', etiqueta: 'Snacks nacionales', pais: 'Colombia', cod: 'CO', lugar: 'Colombia', moneda: 'COP', lt: [12, 0, 0, 1], nacional: true },
  ].map(p => ({ ...p, ltTotal: p.lt.reduce((a, b) => a + b, 0) }));
  C.proveedor = id => C.proveedores.find(p => p.id === id);

  const PROV = {
    'BRFC-VSEN-15': 'up-es', 'BRFC-VSEN-3': 'up-es', 'BRFC-VURI-3': 'up-es', 'BRFC-PCAS-10': 'up-es',
    'BRFC-WKIT-3': 'up-be', 'BRFC-WADU-3': 'up-be', 'BRFD-WADU-4': 'up-be', 'BRFD-WPUP-4': 'up-be', 'BRFD-PRGR-20': 'up-be',
    'TOMC-ADU-7': 'maquila', 'TOMC-CAS-15': 'maquila', 'TOMD-ADU-15': 'maquila', 'TOMD-ADU-25': 'maquila', 'MICH-ADU-8': 'maquila',
    'MICH-SACH-4': 'italia', 'MOUS-POL-415': 'italia', 'ARTU-CAR-1230': 'italia', 'MICH-TOFU-25': 'china',
    'FOFI-MAN-10': 'arenas', 'KING-CAF-45': 'arenas', 'GATI-45': 'arenas', 'CANL-SA-18': 'canada', 'PREM-HUE-400': 'snacks',
  };
  // Fotos reales de gestoagro.net. Si no hay foto de esa referencia exacta se usa el logo de la marca.
  const FOTO = {
    'BRFC-VSEN-15': 'br-for-cat-vet-sensitive', 'BRFC-VSEN-3': 'br-for-cat-vet-sensitive', 'BRFC-VURI-3': 'br-for-cat-vet-urinary',
    'BRFC-WKIT-3': 'br-for-cats-wild-kitten', 'BRFC-WADU-3': 'br-for-cats-wild-adults', 'BRFC-PCAS-10': 'br-for-cat-adultos-castrados',
    'BRFD-WADU-4': 'br-for-dog-wild-adults', 'BRFD-WPUP-4': 'br-for-dog-wild-puppies', 'BRFD-PRGR-20': 'razas-grandes-y-gigantes',
    'TOMC-ADU-7': 'tommy-cat-adulto', 'TOMC-CAS-15': 'tommy-cat-castrados', 'TOMD-ADU-15': 'tommy-dog-adulto-razas-pequenas', 'TOMD-ADU-25': 'logo-tommy-dog',
    'MICH-ADU-8': 'michiko-adultos', 'MICH-SACH-4': 'logo-michiko-1', 'MICH-TOFU-25': 'arena-sanitaria-michiko-tofu-lavender',
    'FOFI-MAN-10': 'arena-sanitaria-foficat-aroma-manzana-verde', 'KING-CAF-45': 'arena-sanitaria-king-cat-aroma-cafe', 'GATI-45': 'logo_gatissimo',
    'CANL-SA-18': 'logo-candalitter', 'MOUS-POL-415': 'moustache-gatto-umido-bocconcini-con-pollo',
    'ARTU-CAR-1230': 'artu-cane-umido-bocconi-con-carne', 'PREM-HUE-400': 'logo_premio',
  };
  const unidad = p => /moustache|artu/.test(p.marca) ? 'latas' : p.kg < 0.2 ? 'paquetes' : 'bolsas';
  // Si datos.js cambia un sku, el proveedor y la foto salen de la marca (así la vista no se rompe).
  const PROV_MARCA = { 'brfor-cat': 'up-es', 'brfor-dog': 'up-be', 'tommy-cats': 'maquila', 'tommy-dog': 'maquila', michiko: 'maquila', 'fofi-cat': 'arenas', 'king-cat': 'arenas', gatissimo: 'arenas', 'canada-litter': 'canada', moustache: 'italia', artu: 'italia', premio: 'snacks' };
  const empaque = p => p.kg >= 10 ? 50 : p.kg >= 2 ? 100 : p.kg >= 1 ? 200 : p.kg >= 0.3 ? 1200 : 2000; // múltiplo de compra (estiba o caja)
  C.refs = G.productos.map(p => {
    const prov = C.proveedor(PROV[p.sku] || PROV_MARCA[p.marca] || 'maquila');
    const archivo = FOTO[p.sku];
    const fotoUrl = archivo ? IMG + archivo + '.webp' : G.marca(p.marca)?.foto || G.marca(p.marca)?.logo || '';
    return {
      ...p, prov, foto: fotoUrl, esLogo: archivo ? /^logo/.test(archivo) : !G.marca(p.marca)?.foto, unidad: unidad(p), empaque: empaque(p),
      marcaObj: G.marca(p.marca),
      titulo: /\bx \d/.test(p.nombre) ? `${p.nombre} de ${p.pres.replace(/^\d+ x /, '')}` : `${p.nombre} ${p.pres}`,
      // costo unitario en la moneda del proveedor (dato de demo, proporcional al precio al público)
      costo: prov.moneda === 'COP' ? Math.round(p.pvp * 0.45) : +(p.pvp * 0.4 / C.tasa(prov.moneda)).toFixed(2),
      precioVenta: p.pvp * 0.7, // precio promedio de Gesto Agro a sus clientes
      get cobertura() { return C.stock(p.sku) / p.ventaDia; },
    };
  });
  C.ref = sku => C.refs.find(r => r.sku === G.skuVigente(sku));
  // Stock físico de Cota compartido por toda la demo (datos.js, G.inventario): refleja despachos y recibos de la sesión.
  C.stock = sku => G.inventario?.existe?.(sku) ? G.inventario.stock(sku) : (C.ref(sku)?.stock ?? 0);
  // Día de la proyección (0 = hoy) y hora de la demo (reloj único de nucleo.js).
  C.ahoraDias = () => ((G.reloj?.ahora?.() ?? G.HOY.getTime()) - G.HOY.getTime()) / 864e5;
  C.ms = t => G.HOY.getTime() + t * 864e5;

  // Rutas marítimas: puntos de paso por mar, revisados contra la costa (Natural Earth 1:50m) para que no crucen tierra.
  C.rutas = {
    valencia: [[-0.3, 39.44], [-0.05, 39.3], [0.55, 38.7], [0, 38], [-0.55, 37.55], [-1.9, 36.6], [-3.5, 36.45], [-5, 36.05], [-5.6, 35.95], [-6.6, 35.85], [-9.5, 35.6], [-20, 33.8], [-32, 27], [-45, 21], [-56, 16.5], [-61.05, 14.25], [-66, 13.6], [-70, 13], [-72.5, 12.75], [-74.6, 11.4], [-75.7, 10.75], [-75.62, 10.45], [-75.55, 10.4]],
    amberes: [[4.38, 51.27], [4.2, 51.36], [3.9, 51.4], [3.4, 51.48], [2.6, 51.35], [1.6, 51], [0.5, 50.55], [-1.5, 50.15], [-4, 49.75], [-5.8, 49], [-8.5, 47], [-14, 42], [-25, 35], [-40, 26.5], [-54, 18.5], [-61.05, 14.25], [-66, 13.6], [-70, 13], [-72.5, 12.75], [-74.6, 11.4], [-75.7, 10.75], [-75.62, 10.45], [-75.55, 10.4]],
    montreal: [[-73.52, 45.55], [-73.1, 46.05], [-72.8, 46.2], [-72.53, 46.33], [-72, 46.55], [-71.2, 46.81], [-70.95, 46.9], [-70.4, 47.3], [-69.9, 47.7], [-69.4, 48.05], [-68.6, 48.62], [-67.5, 49.1], [-66.5, 49.45], [-64.9, 49.42], [-64, 49.15], [-63, 48.6], [-61.5, 47.8], [-59.8, 47.3], [-58.5, 45.7], [-61, 41], [-66, 32], [-70.5, 25.5], [-72.6, 22], [-72.6, 21.2], [-72.75, 20.7], [-73.95, 20], [-75.2, 18.7], [-76.1, 17.65], [-76.8, 17.92]],
    kingston: [[-76.8, 17.92], [-76.7, 17.6], [-76.2, 16.8], [-75.7, 10.75], [-75.62, 10.45], [-75.55, 10.4]],
    genova: [[8.9, 44.4], [8.6, 44.15], [7.5, 43.3], [5, 42], [4.6, 39.2], [1.2, 37.6], [-0.55, 37.45], [-1.9, 36.6], [-3.5, 36.45], [-5, 36.05], [-5.6, 35.95], [-6.6, 35.85], [-9.5, 35.6], [-20, 33.6], [-32, 26.5], [-45, 20], [-56, 16], [-61.05, 14.25], [-66, 13.6], [-70, 13], [-72.5, 12.75], [-74.6, 11.4], [-75.7, 10.75], [-75.62, 10.45], [-75.55, 10.4]],
    // longitudes sin cortar en 180° para cruzar el Pacífico de oeste a este
    shanghai: [[122.05, 30.62], [123.5, 30.4], [127.5, 29.2], [131.5, 29.6], [140, 31], [160, 31.5], [180, 29], [200, 25], [220, 21], [240, 17.5], [258, 14.5], [266, 11.5], [272, 8.5], [278, 5.2], [282.3, 3.9], [282.8, 3.88], [282.93, 3.88]],
  };

  // Contenedores en el mar. Días relativos a hoy (G.HOY = 0). tramos: cada buque; entre tramos el contenedor espera en transbordo.
  C.contenedores = [
    { id: 'C1', numero: C.iso('HLXU', '873421'), bl: 'HLCUVLC2610184', naviera: 'Hapag-Lloyd', viaje: '2541W', proveedor: 'up-es', origen: 'valencia', destino: 'cartagena',
      tramos: [{ ruta: 'valencia', zarpe: -15, llega: 1 }], aduana: 1, bodega: 3, nota: 'Declaración anticipada: el levante sale el mismo día de la llegada.',
      carga: { 'BRFC-VSEN-3': 1400, 'BRFC-VSEN-15': 1500, 'BRFC-PCAS-10': 800, 'BRFC-VURI-3': 300 } },
    { id: 'C2', numero: C.iso('MSCU', '552190'), bl: 'MEDUAN612884', naviera: 'MSC', viaje: 'FY543W', proveedor: 'up-be', origen: 'amberes', destino: 'cartagena',
      tramos: [{ ruta: 'amberes', zarpe: -12, llega: 6 }], aduana: 8, bodega: 9,
      carga: { 'BRFD-WPUP-4': 1000, 'BRFD-WADU-4': 900, 'BRFC-WKIT-3': 1100, 'BRFC-WADU-3': 1300, 'BRFD-PRGR-20': 400 } },
    { id: 'C3', numero: C.iso('CMAU', '731045'), bl: 'CMDUMTL0459812', naviera: 'CMA CGM', viaje: '0MX4RN1', proveedor: 'canada', origen: 'montreal', destino: 'cartagena',
      tramos: [{ ruta: 'montreal', zarpe: -17, llega: -9 }, { ruta: 'kingston', zarpe: 8, llega: 10 }], aduana: 12, bodega: 13, bodegaPlan: 0,
      retraso: 'No alcanzó a subir al buque de conexión en Kingston el 27 oct. Sale en el siguiente, el 10 nov.',
      carga: { 'CANL-SA-18': 1150 } },
    { id: 'C4', numero: C.iso('MSCU', '418877'), bl: 'MEDUGO731205', naviera: 'MSC', viaje: 'MM544A', proveedor: 'italia', origen: 'genova', destino: 'cartagena',
      tramos: [{ ruta: 'genova', zarpe: -11, llega: 7 }], aduana: 9, bodega: 10,
      carga: { 'MOUS-POL-415': 21000, 'ARTU-CAR-1230': 3600, 'MICH-SACH-4': 28000 } },
    { id: 'C5', numero: C.iso('CSNU', '690233'), bl: 'COSU6312874550', naviera: 'COSCO', viaje: '071E', proveedor: 'china', origen: 'shanghai', destino: 'buenaventura',
      tramos: [{ ruta: 'shanghai', zarpe: -30, llega: 2 }], aduana: 4, bodega: 5,
      carga: { 'MICH-TOFU-25': 3600 } },
    { id: 'C6', numero: C.iso('HLBU', '902118'), bl: 'HLCUVLC2610377', naviera: 'Hapag-Lloyd', viaje: '2543W', proveedor: 'up-es', origen: 'valencia', destino: 'cartagena',
      tramos: [{ ruta: 'valencia', zarpe: -3, llega: 13 }], aduana: 15, bodega: 16,
      carga: { 'BRFC-VURI-3': 400, 'BRFC-PCAS-10': 800, 'BRFC-VSEN-3': 1000 } },
    // Ya llegaron a Colombia: se siguen en la vista "En Colombia" (tramo nacional en C.viajes).
    { id: 'C7', numero: C.iso('HLXU', '640275'), bl: 'HLCUANR2609911', naviera: 'Hapag-Lloyd', viaje: '2539W', proveedor: 'up-be', origen: 'amberes', destino: 'cartagena',
      tramos: [{ ruta: 'amberes', zarpe: -22, llega: -4 }], aduana: 1, bodega: 3,
      carga: { 'BRFD-WADU-4': 600, 'BRFC-WKIT-3': 500, 'BRFD-PRGR-20': 300 } },
    { id: 'C8', numero: C.iso('MSCU', '498213'), bl: 'MEDUAN598027', naviera: 'MSC', viaje: 'FY541W', proveedor: 'up-be', origen: 'amberes', destino: 'cartagena',
      tramos: [{ ruta: 'amberes', zarpe: -21, llega: -3 }], aduana: 0, bodega: 2,
      carga: { 'BRFC-WADU-3': 1800, 'BRFD-WADU-4': 1200 } },
    { id: 'C9', numero: C.iso('CSNU', '588102'), bl: 'COSU6312690118', naviera: 'COSCO', viaje: '069E', proveedor: 'china', origen: 'shanghai', destino: 'buenaventura',
      tramos: [{ ruta: 'shanghai', zarpe: -37, llega: -5 }], aduana: -2, bodega: 1,
      carga: { 'MICH-TOFU-25': 3600 } },
    { id: 'C10', numero: C.iso('MSCU', '640512'), bl: 'MEDUGO718840', naviera: 'MSC', viaje: 'MM542A', proveedor: 'italia', origen: 'genova', destino: 'cartagena',
      tramos: [{ ruta: 'genova', zarpe: -22, llega: -4 }], aduana: -2, bodega: 0,
      carga: { 'MOUS-POL-415': 12000, 'ARTU-CAR-1230': 2400 } },
  ];
  // Órdenes de compra confirmadas que todavía no están en el mar (importadas) o que llegan en camión (nacionales).
  C.ordenes = [
    { id: 'P1', oc: 'OC 4471', proveedor: 'up-be', zarpe: 12, bodega: 33, carga: { 'BRFD-PRGR-20': 500, 'BRFD-WADU-4': 1100, 'BRFC-WADU-3': 1200, 'BRFC-WKIT-3': 900 } },
    { id: 'P2', oc: 'OC 4475', proveedor: 'canada', zarpe: 16, bodega: 35, carga: { 'CANL-SA-18': 1150 } },
    { id: 'P3', oc: 'OC 4480', proveedor: 'italia', zarpe: 26, bodega: 48, carga: { 'MOUS-POL-415': 20000, 'MICH-SACH-4': 26000 } },
    { id: 'N1', oc: 'OC 4483', proveedor: 'maquila', bodega: 0, carga: { 'TOMC-ADU-7': 1900, 'MICH-ADU-8': 1100 } },
    { id: 'N2', oc: 'OC 4490', proveedor: 'maquila', bodega: 12, carga: { 'TOMC-CAS-15': 700, 'TOMD-ADU-15': 1400, 'TOMC-ADU-7': 1300 } },
    { id: 'N3', oc: 'OC 4486', proveedor: 'arenas', bodega: 0, carga: { 'KING-CAF-45': 3200, 'FOFI-MAN-10': 2000 } },
  ];
  for (const c of [...C.contenedores, ...C.ordenes]) {
    c.prov = C.proveedor(c.proveedor);
    for (const sku of Object.keys(c.carga)) { const v = G.skuVigente(sku); if (v !== sku) { c.carga[v] = c.carga[sku]; delete c.carga[sku]; } }
    for (const sku of Object.keys(c.carga)) if (!C.ref(sku)) { console.warn('compras: sku desconocido', sku); delete c.carga[sku]; }
    c.items = Object.entries(c.carga).map(([sku, q]) => ({ ref: C.ref(sku), q }));
    c.valor = c.items.reduce((s, it) => s + it.q * it.ref.costo, 0);
    c.kg = c.items.reduce((s, it) => s + it.q * it.ref.kg, 0);
    c.cop = c.valor * C.tasa(c.prov.moneda);
  }
  for (const c of C.contenedores) { c.eta = c.tramos.at(-1).llega; c.tarde = c.bodegaPlan != null ? c.bodega - c.bodegaPlan : 0; }
  C.contenedor = id => C.contenedores.find(c => c.id === id);
  C.orden = id => C.ordenes.find(o => o.id === id);
  C.enMar = () => C.contenedores.filter(c => c.eta >= 0); // los que siguen en el mar (vista Internacional)

  // Llegadas a la bodega por referencia: [{ d, q, fuente }]
  // Fuente única de todo recibo futuro. Un cargamento ya recibido (movimiento en G.inventario con doc = su id o
  // su número) sale del calendario: su mercancía ya está en el stock.
  C.recibido = (c, sku) => (G.inventario?.registro || []).some(m => m.delta > 0 && (m.doc === c.id || m.doc === (c.numero || c.oc)) && (!sku || m.sku === sku));
  C.llegadas = sku => [...C.contenedores, ...C.ordenes].filter(c => c.carga[sku] && !C.recibido(c, sku)).map(c => ({ d: c.bodega, q: c.carga[sku], fuente: c })).sort((a, b) => a.d - b.d);

  // Proyección diaria del inventario. inv[d] = unidades al cerrar el día d (d = 0 es hoy). sin = días sin producto.
  // opciones: sin (id de una llegada a excluir), extra ([{ d, q }] llegadas simuladas), dias (horizonte).
  C.proyectar = (sku, { sin = null, extra = [], dias = C.HORIZONTE } = {}) => {
    const r = C.ref(sku);
    const lleg = [...C.llegadas(sku).filter(l => l.fuente.id !== sin), ...extra];
    const inv = new Array(dias), vacio = [], falta = new Array(dias).fill(0);
    let x = C.stock(sku);
    for (let d = 0; d < dias; d++) {
      for (const l of lleg) if (l.d === d) x += l.q;
      x -= r.ventaDia;
      if (x < 0) { vacio.push(d); falta[d] = -x; x = 0; } // falta = unidades que ese día no se pudieron atender
      inv[d] = x;
    }
    return { inv, vacio, falta, quiebre: vacio.length ? vacio[0] : null, llegadas: lleg };
  };

  // Situación de una referencia frente al tiempo de reposición de su proveedor.
  //   quiebre: se acaba antes de que pueda llegar un pedido nuevo (ya no se arregla con un pedido normal)
  //   pedir: hay que pedir en los próximos 21 días · vigilar: se acaba dentro de 90 días · ok
  C.VENTANA = 21;
  C.situacion = (sku, extra = []) => {
    const r = C.ref(sku), lt = r.prov.ltTotal;
    const pr = C.proyectar(sku, { extra, dias: 160 });
    const q = pr.quiebre;
    const vacioH = pr.vacio.filter(d => d < C.HORIZONTE);
    // primer tramo continuo sin producto
    let fin = q; while (fin != null && pr.vacio.includes(fin + 1)) fin++;
    const tipo = q == null || q >= 160 ? 'ok' : q < lt ? 'quiebre' : q - lt <= C.VENTANA ? 'pedir' : q < C.HORIZONTE ? 'vigilar' : 'ok';
    const ventaPerdida = pr.falta.slice(0, C.HORIZONTE).reduce((a, b) => a + b, 0) * r.precioVenta;
    return { r, lt, q, fin, tipo, limite: q == null ? null : q - lt, vacioH, ventaPerdida, inv: pr.inv.slice(0, C.HORIZONTE), llegadas: pr.llegadas };
  };

  // Qué hace un contenedor por cada referencia que trae.
  C.impacto = c => c.items.map(it => {
    const sku = it.ref.sku;
    const con = C.proyectar(sku), sinEste = C.proyectar(sku, { sin: c.id });
    const tardeDias = con.vacio.filter(d => d < c.bodega);
    if (tardeDias.length) return { ...it, tipo: 'tarde', desde: tardeDias[0], dias: tardeDias.length, perdida: tardeDias.reduce((a, d) => a + con.falta[d], 0) * it.ref.precioVenta };
    const q0 = sinEste.quiebre;
    if (q0 != null && q0 - c.bodega <= 21) return { ...it, tipo: 'cubre', se: q0, margen: q0 - c.bodega };
    const alcanza = con.quiebre;
    return { ...it, tipo: 'refuerza', hasta: alcanza, se: q0 };
  }).sort((a, b) => ({ tarde: 0, cubre: 1, refuerza: 2 }[a.tipo] - { tarde: 0, cubre: 1, refuerza: 2 }[b.tipo]) || (a.margen ?? 99) - (b.margen ?? 99));

  // ---------- geometría de rutas ----------
  const RAD = Math.PI / 180, RT = 6371;
  const distAng = (a, b) => { const p1 = a[1] * RAD, p2 = b[1] * RAD; return 2 * Math.asin(Math.sqrt(Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin((b[0] - a[0]) * RAD / 2) ** 2)); };
  const interp = (a, b, t) => {
    const d = distAng(a, b); if (d < 1e-9) return a.slice();
    const A = Math.sin((1 - t) * d) / Math.sin(d), B = Math.sin(t * d) / Math.sin(d);
    const l1 = a[0] * RAD, p1 = a[1] * RAD, l2 = b[0] * RAD, p2 = b[1] * RAD;
    const x = A * Math.cos(p1) * Math.cos(l1) + B * Math.cos(p2) * Math.cos(l2), y = A * Math.cos(p1) * Math.sin(l1) + B * Math.cos(p2) * Math.sin(l2), z = A * Math.sin(p1) + B * Math.sin(p2);
    let lon = Math.atan2(y, x) / RAD; const lat = Math.atan2(z, Math.hypot(x, y)) / RAD;
    while (lon - a[0] > 180) lon -= 360; while (lon - a[0] < -180) lon += 360;
    return [lon, lat];
  };
  const densificar = (pts, km = 60) => {
    const out = [pts[0]];
    for (let i = 1; i < pts.length; i++) { const a = out.at(-1), b = pts[i], n = Math.max(1, Math.ceil(distAng(a, b) * RT / km)); for (let k = 1; k <= n; k++) out.push(interp(a, b, k / n)); }
    return out;
  };
  C.camino = c => {
    if (c._camino) return c._camino;
    const pts = [], acum = [], cortes = [];
    for (const t of c.tramos) {
      const d = densificar(C.rutas[t.ruta]);
      const ini = pts.length ? 1 : 0;
      cortes.push(acum.length ? acum.at(-1) : 0);
      for (let i = ini; i < d.length; i++) { acum.push(pts.length ? acum.at(-1) + distAng(pts.at(-1), d[i]) * RT : 0); pts.push(d[i]); }
      cortes.push(acum.at(-1));
    }
    return (c._camino = { pts, acum, total: acum.at(-1), cortes });
  };
  // Distancia recorrida (km) en el día t, y en qué estado va.
  C.recorrido = (c, t) => {
    const cam = C.camino(c);
    for (let i = 0; i < c.tramos.length; i++) {
      const tr = c.tramos[i], s0 = cam.cortes[i * 2], s1 = cam.cortes[i * 2 + 1];
      if (t < tr.zarpe) return { s: s0, fase: i === 0 ? 'por-zarpar' : 'transbordo', tramo: i };
      if (t <= tr.llega) return { s: s0 + (s1 - s0) * (t - tr.zarpe) / (tr.llega - tr.zarpe), fase: 'mar', tramo: i };
    }
    return { s: cam.total, fase: t >= c.bodega ? 'bodega' : t >= c.aduana ? 'camion' : 'puerto', tramo: c.tramos.length - 1 };
  };
  C.punto = (cam, s) => {
    const { pts, acum } = cam;
    let i = 1; while (i < acum.length - 1 && acum[i] < s) i++;
    const a = pts[i - 1], b = pts[i], f = Math.max(0, Math.min(1, (s - acum[i - 1]) / ((acum[i] - acum[i - 1]) || 1)));
    const p = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    const rumbo = Math.atan2((b[0] - a[0]) * Math.cos(p[1] * RAD), b[1] - a[1]) / RAD;
    return { p, rumbo, i };
  };
  C.tramoDe = (cam, s0, s1) => {
    s0 = Math.max(0, s0); s1 = Math.min(cam.total, s1);
    if (s1 <= s0) return [];
    const a = C.punto(cam, s0), b = C.punto(cam, s1);
    return [a.p, ...cam.pts.slice(a.i, b.i), b.p];
  };

  // =====================================================================================================
  // Vista: Contenedores en el mar
  // =====================================================================================================
  const VERDE = '#1F6B43', MAL = '#D2463C', TINTA = '#18211C';
  const AHORA = 0, SIM_MAX = 30;
  const foto = (r, cls = '') => `<span class="cmp-foto ${cls}" style="--mc:${r.marcaObj?.color || '#8A948D'}" data-ini="${G.esc(r.marcaObj?.nombre.split(' ').map(w => w[0]).join('').slice(0, 2) || '')}"><img loading="lazy" src="${r.foto}" alt="${G.esc(r.titulo)}" class="${r.esLogo ? 'logo' : ''}"></span>`;
  C.foto = foto;

  G.estilo('compras-comun', `
    .cmp-foto{position:relative;display:inline-grid;place-items:center;flex:none;width:44px;height:44px;border-radius:10px;background:#fff;border:1px solid var(--linea);overflow:hidden}
    .cmp-foto::before{content:attr(data-ini);position:absolute;inset:0;display:grid;place-items:center;font-weight:600;font-size:12px;color:#fff;background:var(--mc);opacity:0;}
    .cmp-foto img{width:100%;height:100%;object-fit:contain;padding:3px;position:relative}
    .cmp-foto img.logo{padding:7px}
    .cmp-foto.roto::before{opacity:1}
    .cmp-foto.roto img{display:none}
    .cmp-demo{display:inline-block;font-size:10.5px;color:var(--tinta-3);border:1px dashed var(--tinta-3);border-radius:999px;padding:0 6px;margin-left:6px;vertical-align:1px;white-space:nowrap;font-weight:400}
    .cmp-pais{display:inline-grid;place-items:center;min-width:26px;height:18px;padding:0 5px;border-radius:5px;background:var(--panel-2);border:1px solid var(--linea);font-size:10.5px;font-weight:600;color:var(--tinta-2);letter-spacing:.02em}
  `);

  G.estilo('importaciones', `
    .imp-raiz{display:grid;grid-template-rows:auto minmax(0,1fr);gap:12px;height:100%;min-height:640px}
    .imp-top{display:flex;align-items:center;gap:6px 18px;flex-wrap:wrap}
    .imp-top h1{font-size:21px;letter-spacing:-.02em}
    .imp-seg a{display:inline-block;padding:6px 14px;border-radius:8px;font-size:13px;color:var(--tinta-2)}
    .imp-seg a.on{background:#fff;color:var(--tinta);font-weight:600;box-shadow:0 1px 3px rgba(24,33,28,.12)}
    .imp-seg a:hover:not(.on){color:var(--tinta)}
    .imp-proc{flex:1 1 380px;font-size:11.5px;color:var(--tinta-3);line-height:1.35;max-width:96ch;margin-left:auto;text-align:right}
    .imp-link{color:var(--verde);font-weight:600}
    .imp-link:hover{text-decoration:underline}
    .imp{display:grid;grid-template-columns:318px minmax(0,1fr) 392px;gap:14px;min-height:0}
    .imp>aside{display:flex;flex-direction:column;min-height:0;padding:0;overflow:hidden}
    .imp-cab{padding:18px 18px 12px}
    .imp-cab h2{font-size:17px;letter-spacing:-.02em}
    .imp-cab p{margin-top:3px}
    .imp-res{display:grid;grid-template-columns:1fr 1fr;border-top:1px solid var(--linea);border-bottom:1px solid var(--linea)}
    .imp-res>div{padding:10px 18px;display:grid;gap:1px}
    .imp-res>div:nth-child(odd){border-right:1px solid var(--linea)}
    .imp-res>div:nth-child(-n+2){border-bottom:1px solid var(--linea)}
    .imp-res span{font-size:11.5px;color:var(--tinta-2)}
    .imp-res b{font-size:19px;font-weight:600;letter-spacing:-.02em;font-variant-numeric:tabular-nums;line-height:1.2}
    .imp-res small{font-size:11.5px;color:var(--tinta-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .imp-res .mal-t{color:var(--mal-t)}
    .imp-cards{flex:1;overflow:auto;padding:8px 10px;display:grid;gap:4px;align-content:start}
    .imp-card{display:grid!important;grid-template-columns:auto minmax(0,1fr) auto;gap:4px 10px;align-items:center;padding:10px 10px 11px!important;border-radius:10px;border:1px solid transparent!important;transition:background .15s,border-color .15s}
    .imp-card:hover{background:var(--hundido)!important}
    .imp-card.on{background:var(--verde-suave)!important;border-color:color-mix(in srgb,var(--verde) 40%,transparent)!important} .imp-card.on .chip.ok{color:var(--verde)}
    .imp-card.tarde.on{background:rgba(210,70,60,.05)!important;border-color:rgba(210,70,60,.4)!important}
    .imp-pila{display:flex;width:52px}
    .imp-pila .cmp-foto{width:34px;height:34px;border-radius:9px;box-shadow:0 0 0 2px #fff}
    .imp-pila .cmp-foto+.cmp-foto{margin-left:-16px}
    .imp-pila .cmp-foto:only-child{margin-left:9px}
    .imp-card-t{min-width:0}
    .imp-card-t b{display:flex;align-items:center;gap:6px;font-weight:600;font-size:13.5px;white-space:nowrap;overflow:hidden}
    .imp-card-t b .cmp-pais{height:16px;min-width:22px;font-size:10px}
    .imp-card-t small{display:block;font-size:12px;color:var(--tinta-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .imp-card-eta{text-align:right;align-self:start;white-space:nowrap;font-variant-numeric:tabular-nums;line-height:1.25}
    .imp-card-eta small{display:block;font-size:11px;color:var(--tinta-3)}
    .imp-card-eta b{font-weight:600;font-size:14px;color:var(--tinta)}
    .imp-card-pie{grid-column:1/-1;display:flex;align-items:center;gap:12px;margin-top:5px}
    .imp-prog{position:relative;flex:1;height:4px;border-radius:2px;background:var(--panel-2)}
    .imp-prog i{position:absolute;inset:0 auto 0 0;border-radius:2px;background:var(--verde)}
    .imp-card.tarde .imp-prog i{background:var(--mal)}
    .imp-prog em{position:absolute;top:50%;width:9px;height:9px;margin:-4.5px 0 0 -4.5px;border-radius:50%;background:#fff;border:2px solid var(--verde)}
    .imp-card.tarde .imp-prog em{border-color:var(--mal)}
    .imp-card .chip{font-size:11.5px}
    .imp-prod{border-top:1px solid var(--linea);padding:12px 18px 6px}
    .imp-prod h3{font-size:12.5px;font-weight:600;color:var(--tinta-2);margin-bottom:6px}
    .imp-prod li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;font-size:12px;color:var(--tinta-2);padding:2px 0}
    .imp-prod li>span:first-child{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .imp-prod ul{list-style:none;margin:0;padding:0}
    .imp-prod li b{font-weight:500;color:var(--tinta)}
    .imp-nota{padding:6px 18px 14px;font-size:11px;color:var(--tinta-3);line-height:1.4}

    .imp-globo{position:relative;border-radius:var(--radio);border:1px solid var(--linea);overflow:hidden;min-height:0;background:radial-gradient(circle at 50% 46%,#fff 0,#F7F9F7 45%,#EEF2EF 100%)}
    .imp-globo .imp-mapa{position:absolute;inset:0}
    .imp-mapa .maplibregl-ctrl-attrib{font-size:10px;background:rgba(255,255,255,.7)}
    .imp-mapa .maplibregl-ctrl-bottom-right{bottom:76px}
    .imp-halo{width:52px;height:52px;border-radius:50%;pointer-events:none;position:relative}
    .imp-halo::before,.imp-halo::after{content:'';position:absolute;inset:0;border-radius:50%;border:1.5px solid var(--c);background:color-mix(in srgb,var(--c) 16%,transparent);animation:imp-halo 1.8s ease-out infinite;opacity:0}
    .imp-halo::after{animation-delay:.9s}
    @keyframes imp-halo{0%{transform:scale(.35);opacity:.9}100%{transform:scale(1);opacity:0}}
    .imp-sup{position:absolute;left:14px;right:14px;top:14px;display:flex;gap:10px;align-items:flex-start;pointer-events:none}
    .imp-sup>*{pointer-events:auto}
    .imp-alerta{display:flex!important;gap:12px;align-items:flex-start;max-width:min(420px,100%);background:#fff!important;border:1px solid rgba(210,70,60,.35)!important;border-left:3px solid var(--mal)!important;border-radius:10px;padding:10px 14px 11px 12px!important;box-shadow:var(--sombra);text-align:left;transition:transform .15s,box-shadow .15s}
    .imp-alerta:hover{box-shadow:var(--sombra-alta)}
    .imp-alerta .punto{--halo:rgba(210,70,60,.18);background:var(--mal);margin-top:6px}
    .imp-alerta .punto,.col-vivo .punto,.imp-sigue .punto{position:relative;box-shadow:none}
    .imp-alerta .punto::after,.col-vivo .punto::after,.imp-sigue .punto::after{content:'';position:absolute;inset:0;border-radius:50%;background:var(--halo,rgba(46,158,91,.16));transform:scale(1.857);animation:imp-punto 1.6s ease-in-out infinite}
    @keyframes imp-punto{50%{transform:scale(3);opacity:0}}
    @keyframes imp-late{50%{box-shadow:0 0 0 7px rgba(210,70,60,0)}}
    .imp-alerta b{display:block;font-size:13.5px}
    .imp-alerta span{display:block;font-size:12px;color:var(--tinta-2);line-height:1.4;margin-top:1px}
    .imp-alerta u{text-decoration:none;color:var(--mal-t);font-weight:600;font-size:12.5px;display:inline-block;margin-top:4px}
    .imp-herr{margin-left:auto;display:flex;gap:8px;align-items:center}
    .imp-ley{display:flex;gap:12px;background:rgba(255,255,255,.88);backdrop-filter:blur(6px);border:1px solid var(--linea);border-radius:10px;padding:7px 12px;font-size:11.5px;color:var(--tinta-2);white-space:nowrap}
    .imp-ley span{display:inline-flex;align-items:center;gap:6px}
    .imp-ley i{display:inline-block;width:16px;height:0;border-top:2px solid var(--c)}
    .imp-ley i.punteada{border-top-style:dashed}
    .imp-ver{background:rgba(255,255,255,.92)!important;backdrop-filter:blur(6px)}
    .imp-tiempo{position:absolute;left:14px;right:14px;bottom:14px;display:grid;grid-template-columns:auto 128px minmax(0,1fr) auto;gap:14px;align-items:center;background:rgba(255,255,255,.94);backdrop-filter:blur(8px);border:1px solid var(--linea);border-radius:12px;padding:10px 14px;box-shadow:var(--sombra)}
    .imp-play{width:36px;height:36px;border-radius:50%!important;display:grid!important;place-items:center;background:var(--verde)!important;color:#fff!important;transition:filter .15s}
    .imp-play:hover{filter:brightness(1.1)}
    .imp-play svg{width:14px;height:14px}
    .imp-hoy b{display:block;font-size:14px;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}
    .imp-hoy small{font-size:11.5px;color:var(--tinta-3);white-space:nowrap}
    .imp-pista{position:relative;height:40px}
    .imp-pista input{position:absolute;left:0;right:0;top:4px;width:100%;margin:0;padding:0;height:20px;background:none;border:0;-webkit-appearance:none;appearance:none;cursor:pointer;z-index:2}
    .imp-pista input:focus{outline:none}
    .imp-pista input:focus-visible{outline:2px solid var(--ac);outline-offset:3px}
    .imp-pista input::-webkit-slider-runnable-track{height:4px;border-radius:2px;background:transparent}
    .imp-pista input::-webkit-slider-thumb{-webkit-appearance:none;width:16px;height:16px;border-radius:50%;background:#fff;border:2.5px solid var(--verde);margin-top:-6px;box-shadow:0 1px 4px rgba(24,33,28,.25)}
    .imp-pista input::-moz-range-thumb{width:12px;height:12px;border-radius:50%;background:#fff;border:2.5px solid var(--verde)}
    .imp-riel{position:absolute;left:0;right:0;top:12px;height:4px;border-radius:2px;background:var(--panel-2)}
    .imp-riel i{position:absolute;inset:0 auto 0 0;background:var(--verde);border-radius:2px;opacity:.45}
    .imp-marca{position:absolute;top:6px;width:2px;height:16px;margin-left:-1px;border-radius:1px;background:var(--c)}
    .imp-eje{position:absolute;left:0;right:0;bottom:0;height:13px;font-size:10.5px;color:var(--tinta-3)}
    .imp-eje span{position:absolute;transform:translateX(-50%);white-space:nowrap}
    .imp-eje span:first-child{transform:none}
    .imp-eje span:last-child{transform:translateX(-100%)}
    .imp-volver{font-size:12.5px;color:var(--tinta-2);white-space:nowrap}
    .imp-volver:hover{color:var(--tinta)}
    .imp-volver[hidden]{display:none}
    .imp-eventos{position:absolute;left:14px;bottom:86px;display:grid;gap:6px;pointer-events:none;max-width:min(420px,calc(100% - 28px))}
    .imp-evento{background:var(--tinta);color:#fff;border-radius:9px;padding:7px 11px;font-size:12.5px;box-shadow:var(--sombra-alta);animation:imp-ev .35s ease-out;transition:opacity .5s}
    .imp-evento b{color:#9FD7B5;font-weight:600;margin-right:6px}
    .imp-evento.mal b{color:#FFB1A9}
    .imp-evento.viejo{opacity:.55}
    @keyframes imp-ev{from{opacity:0;transform:translateY(8px)}}
    .imp-aviso{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);max-width:420px;text-align:center;background:#fff;border:1px solid var(--linea);border-radius:12px;padding:16px 18px;box-shadow:var(--sombra);font-size:13px;color:var(--tinta-2)}
    .imp-aviso b{display:block;color:var(--tinta);font-size:14px;margin-bottom:4px}
    .imp-aviso.esquina{left:auto;right:14px;top:auto;bottom:86px;transform:none;max-width:300px;text-align:left;padding:10px 12px;font-size:12px}
    .imp-svg{position:absolute;inset:0;width:100%;height:100%}
    .imp-cargando{position:absolute;inset:0;display:grid;place-items:center;color:var(--tinta-3);font-size:13px;gap:8px;align-content:center;justify-items:center}

    .imp-det{overflow:auto!important}
    .imp-det-in{padding:18px 20px 20px;display:grid;gap:16px;animation:imp-det .3s ease-out}
    @keyframes imp-det{from{opacity:0;transform:translateX(8px)}}
    .imp-det-cab small{display:flex;align-items:center;gap:8px;font-size:12.5px;color:var(--tinta-2)}
    .imp-det-cab h2{font-size:23px;letter-spacing:-.01em;font-variant-numeric:tabular-nums;margin-top:3px}
    .imp-det-cab .chip{margin-top:8px}
    .imp-ficha{display:grid;grid-template-columns:1fr 1fr;gap:10px 14px;margin:0;padding:12px 14px;background:var(--hundido);border:1px solid var(--linea);border-radius:10px}
    .imp-ficha div{min-width:0}
    .imp-ficha dt{font-size:11.5px;color:var(--tinta-3)}
    .imp-ficha dd{margin:1px 0 0;font-size:13px;font-weight:500;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .imp-hitos{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));position:relative}
    .imp-hitos::before{content:'';position:absolute;left:calc(50% / var(--n));right:calc(50% / var(--n));top:6px;height:2px;background:var(--linea)}
    .imp-hitos .barra-hito{position:absolute;left:calc(50% / var(--n));top:6px;height:2px;background:var(--verde);width:var(--avance);transition:width .4s}
    .imp-hitos.tarde .barra-hito{background:var(--mal)}
    .imp-hitos li{position:relative;text-align:center;font-size:11.5px;color:var(--tinta-2);line-height:1.3;padding:0 2px}
    .imp-hitos li::before{content:'';display:block;width:10px;height:10px;margin:1px auto 7px;border-radius:50%;background:#fff;border:2px solid var(--linea-2);position:relative;z-index:1}
    .imp-hitos li.hecho::before{background:var(--verde);border-color:var(--verde)}
    .imp-hitos.tarde li.hecho::before{background:var(--mal);border-color:var(--mal)}
    .imp-hitos li.ahora::before{border-color:var(--verde);box-shadow:0 0 0 4px rgba(31,107,67,.15)}
    .imp-hitos.tarde li.ahora::before{border-color:var(--mal);box-shadow:0 0 0 4px rgba(210,70,60,.15)}
    .imp-hitos b{display:block;color:var(--tinta);font-weight:600;font-variant-numeric:tabular-nums}
    .imp-hitos s,.imp-hitos small{color:var(--tinta-3);font-size:11px}
    .imp-valor{display:flex;align-items:baseline;justify-content:space-between;gap:10px;flex-wrap:wrap}
    .imp-valor b{font-size:26px;font-weight:600;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
    .imp-valor span{font-size:12.5px;color:var(--tinta-2);text-align:right}
    .imp-imp{border-radius:10px;padding:12px 14px;background:var(--verde-suave);border:1px solid color-mix(in srgb,var(--verde) 25%,transparent);display:grid;gap:6px}
    .imp-imp.mal{background:rgba(210,70,60,.06);border-color:rgba(210,70,60,.3)}
    .imp-imp b{font-size:14px;line-height:1.35}
    .imp-imp p{font-size:12.5px;color:var(--tinta-2);line-height:1.45}
    .imp-imp a{font-size:12.5px;font-weight:600;color:var(--verde);justify-self:start}
    .imp-imp.mal a{color:#B23A30}
    .imp-imp a:hover{text-decoration:underline}
    .imp-calc{font-size:11px;color:var(--tinta-3);margin-top:6px}
    .imp-sub{display:flex;justify-content:space-between;align-items:baseline;gap:8px}
    .imp-sub h3{font-size:14px}
    .imp-sub span{font-size:12px;color:var(--tinta-3)}
    .imp-items{list-style:none;margin:-6px 0 0;padding:0}
    .imp-items li{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:3px 12px;align-items:center;padding:10px 0;border-bottom:1px solid var(--linea)}
    .imp-items li:last-child{border-bottom:0}
    .imp-items .cmp-foto{grid-row:span 2;width:50px;height:50px}
    .imp-items b{font-size:13px;font-weight:600;line-height:1.3}
    .imp-items small{font-size:12px;color:var(--tinta-2);font-variant-numeric:tabular-nums}
    .imp-items .der{text-align:right;font-size:13px;font-variant-numeric:tabular-nums;font-weight:500}
    .imp-items .tag{grid-column:2/-1;font-size:11.5px;justify-self:start}
    @container (max-width:1460px){.imp{grid-template-columns:292px minmax(0,1fr) 360px}.imp-ley{display:none}.imp-alerta.repite{display:none!important}.imp-proc{text-align:left;margin-left:0}}
    @media (max-height:860px){.imp-prod{display:none}}
    @container (max-width:1100px){.imp-raiz{height:auto;min-height:0;grid-template-rows:auto}.imp{grid-template-columns:minmax(0,1fr);height:auto}.imp-globo{height:560px}.imp>aside{max-height:none}.imp-cards{flex:none;max-height:340px}}
    @container (max-width:640px){.imp-tiempo{grid-template-columns:auto minmax(0,1fr) auto;gap:8px 12px}.imp-pista{grid-column:1/-1;grid-row:2;margin:0 14px}.imp-svg text{font-size:18px}.imp-globo{height:640px}.imp-aviso.esquina{bottom:128px}}
  `);

  const ICONO_PLAY = '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M3 1.5v11l9-5.5z" fill="currentColor"/></svg>';
  const ICONO_PAUSA = '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M3 1.5h3v11H3zM8 1.5h3v11H8z" fill="currentColor"/></svg>';

  // Estado de la tarjeta según el día simulado t (0 = hoy).
  const chipEstado = (c, t = AHORA) => {
    const f = C.recorrido(c, t).fase;
    if (f === 'bodega') return '<span class="chip ac">En la bodega</span>';
    if (f === 'puerto' || f === 'camion') return `<span class="chip ${c.tarde > 0 ? 'mal' : 'ok'}">${f === 'puerto' ? 'En puerto' : 'En camión'}</span>`;
    return c.tarde > 0 ? `<span class="chip mal">${c.tarde} días de retraso</span>` : '<span class="chip ok">A tiempo</span>';
  };

  // Encabezado común de las dos vistas: título, selector y procedencia de los datos.
  const cabecera = vista => `<header class="imp-top">
      <h1 data-foco tabindex="-1">Cargamentos en camino</h1>
      <nav class="segm imp-seg" aria-label="Vista"><a href="#compras/importaciones" class="${vista === 'col' ? 'on' : ''}" ${vista === 'col' ? 'aria-current="page"' : ''}>En Colombia</a><a href="#compras/importaciones/internacional" class="${vista === 'int' ? 'on' : ''}" ${vista === 'int' ? 'aria-current="page"' : ''}>Internacional</a></nav>
      <p class="imp-proc">${vista === 'col'
        ? 'Datos simulados. En operación: posición por el GPS del transportador y hitos de puerto por la agencia de aduanas o el terminal (integraciones, no SAP). De SAP: orden de compra, mercancía en tránsito y entrada a bodega.'
        : 'Posiciones simuladas para la demo. En operación vendrían de la naviera o de AIS por integración; la orden de compra y la mercancía en tránsito, de SAP.'}</p>
    </header>`;
  C.cabecera = cabecera;

  const INT = {
    html() {
      const cs = C.enMar();
      const yaEnColombia = C.contenedores.filter(c => c.eta < 0).length;
      const totalCop = cs.reduce((s, c) => s + c.cop, 0);
      const prox = [...cs].sort((a, b) => a.eta - b.eta).find(c => c.eta >= 0);
      const tarde = cs.filter(c => c.tarde > 0);
      const cubre = new Set(cs.flatMap(c => C.impacto(c).filter(i => i.tipo === 'cubre').map(i => i.ref.sku)));
      const prod = C.ordenes.filter(o => !o.prov.nacional);
      return `<div class="imp-raiz">${cabecera('int')}<div class="imp">
        <aside class="panel">
          <div class="imp-cab"><h2>Contenedores en el mar</h2><p class="sutil peq">Posición simulada, hoy 2 nov a las 11:20${yaEnColombia ? ` · <a class="imp-link" href="#compras/importaciones">${yaEnColombia} ya en Colombia</a>` : ''}</p></div>
          <div class="imp-res">
            <div><span>Valor de la carga</span><b>${G.mill(totalCop / 1e6)}</b><small>${cs.length} contenedores</small></div>
            <div><span>Próxima llegada</span><b>${C.dia(prox.eta)}</b><small>${C.puertos[prox.destino].nombre}</small></div>
            <div><span>Con retraso</span><b class="${tarde.length ? 'mal-t' : ''}">${tarde.length}</b><small>${tarde.map(c => c.prov.corto).join(', ') || 'Ninguno'}</small></div>
            <div><span>Quiebres que evita</span><b>${cubre.size}</b><small>referencias distintas</small></div>
          </div>
          <div class="imp-cards">${cs.map(c => {
            const r = C.recorrido(c, AHORA), pct = r.s / C.camino(c).total * 100;
            return `<button class="imp-card ${c.tarde > 0 ? 'tarde' : ''}" data-c="${c.id}" aria-label="${G.esc(`${c.prov.nombre}, ${c.numero}, llega el ${C.dia(c.eta)}`)}">
              <span class="imp-pila">${c.items.slice(0, 2).map(it => foto(it.ref)).join('')}</span>
              <span class="imp-card-t"><b><span>${G.esc(c.prov.corto)}</span><span class="cmp-pais">${c.prov.cod}</span></b><small>${C.puertos[c.origen].nombre} → ${C.puertos[c.destino].nombre}</small></span>
              <span class="imp-card-eta"><small data-llega="${c.id}">llega</small><b>${C.dia(c.eta)}</b></span>
              <span class="imp-card-pie"><span class="imp-prog"><i style="width:${pct}%" data-avance="${c.id}"></i><em style="left:${pct}%" data-prog="${c.id}"></em></span><span data-chip="${c.id}">${chipEstado(c)}</span></span>
            </button>`;
          }).join('')}</div>
          <div class="imp-prod"><h3>En producción, zarpan pronto</h3><ul>${prod.map(o => `<li><span><b>${o.oc}</b> · ${G.esc(o.prov.corto)} ${o.prov.cod}</span><span>zarpa ${C.dia(o.zarpe)}</span></li>`).join('')}</ul></div>
          <p class="imp-nota">Proveedores reales: United Petfood (Bélgica y España) y Canada Litter (Canadá). Los proveedores de Italia y China, los puertos de cargue, navieras, contenedores, fechas, cantidades y valores son datos de demostración.</p>
        </aside>
        <section class="imp-globo" aria-label="Globo con las rutas de los contenedores">
          <div class="imp-mapa" id="imp-mapa"><div class="imp-cargando"><span class="girando"></span>Cargando el globo</div></div>
          <div class="imp-sup">
            ${tarde.length ? `<button class="imp-alerta" id="imp-alerta" data-c="${tarde[0].id}"><i class="punto"></i><div><b>Retraso: ${G.esc(tarde[0].prov.corto)}, ${tarde[0].tarde} días</b><span id="imp-alerta-txt"></span><u>Ver el contenedor</u></div></button>` : ''}
            <div class="imp-herr"><div class="imp-ley"><span><i style="--c:${VERDE}"></i>Recorrido</span><span><i class="punteada" style="--c:#8A948D"></i>Por recorrer</span><span><i style="--c:${MAL}"></i>Con retraso</span></div>
            <button class="btn-sec imp-ver" data-vista>Ver todo</button></div>
          </div>
          <div class="imp-eventos" id="imp-eventos" aria-live="polite"></div>
          <button class="imp-sigue" id="imp-sigue" data-dejar hidden title="Dejar de seguir"><i class="punto"></i><span>Siguiendo <b id="imp-sigue-txt"></b></span><u aria-label="Dejar de seguir">✕</u></button>
          <div class="imp-tiempo">
            <button class="imp-play" data-play aria-label="Reproducir la proyección de los próximos 30 días">${ICONO_PLAY}</button>
            <div class="imp-hoy"><b id="imp-fecha">Hoy, 2 nov</b><small id="imp-fecha-sub">Cursor de proyección</small></div>
            <div class="imp-pista">
              <div class="imp-riel"><i id="imp-riel"></i></div>
              ${cs.filter(c => c.eta >= 0 && c.eta <= SIM_MAX).map(c => `<span class="imp-marca" title="${G.esc(c.prov.corto)}: llega ${C.dia(c.eta)}" style="left:${c.eta / SIM_MAX * 100}%;--c:${c.tarde > 0 ? MAL : VERDE}"></span>`).join('')}
              <input type="range" id="imp-t" min="0" max="${SIM_MAX}" step="0.25" value="0" aria-label="Cursor de proyección: días desde hoy">
              <div class="imp-eje">${[0, 7, 14, 21, 28].map(d => `<span style="left:${d / SIM_MAX * 100}%">${d ? C.dia(d) : 'Hoy'}</span>`).join('')}</div>
            </div>
            <button class="imp-volver" data-hoy hidden>Volver a hoy</button>
          </div>
        </section>
        <aside class="panel imp-det" id="imp-det" aria-label="Detalle del contenedor" aria-live="polite"></aside>
      </div></div>`;
    },

    async montar(root, ctx) {
      const $ = s => G.$(s, root);
      const st = { sel: null, t: AHORA, k: G.reducir ? 1 : 0, map: null, listo: false, play: null, ultimoT: AHORA };
      const timers = [];
      ctx.alSalir(() => { timers.forEach(clearTimeout); if (st.play) cancelAnimationFrame(st.play); if (st.raf) cancelAnimationFrame(st.raf); });
      root.addEventListener('error', e => { if (e.target.tagName === 'IMG') e.target.parentElement?.classList.add('roto'); }, true);

      // texto de la alerta
      const ct = C.enMar().find(c => c.tarde > 0);
      if (ct) {
        const peor = C.impacto(ct).find(i => i.tipo === 'tarde');
        $('#imp-alerta-txt').textContent = `${ct.retraso} ${peor ? `Según la proyección, ${peor.ref.titulo} se acaba el ${C.dia(peor.desde)} y el contenedor entra a la bodega el ${C.dia(ct.bodega)}: ${peor.dias} días con faltante.` : ''}`;
      }

      // ---------- panel de detalle ----------
      const hitos = (c, t) => {
        const h = [{ d: c.tramos[0].zarpe, l: `Zarpe ${C.puertos[c.origen].nombre}` }];
        if (c.tramos.length > 1) h.push({ d: c.tramos[0].llega, l: `Transbordo ${C.puertos.kingston.nombre}`, extra: `sale ${C.dia(c.tramos[1].zarpe)}` });
        h.push({ d: c.eta, l: `Llega a ${C.puertos[c.destino].nombre}`, plan: c.bodegaPlan != null ? C.dia(c.bodegaPlan - 3) : null });
        h.push({ d: c.aduana, l: 'Levante en aduana' });
        h.push({ d: c.bodega, l: 'Bodega de Cota', plan: c.bodegaPlan != null ? C.dia(c.bodegaPlan) : null });
        let hechos = h.filter(x => x.d <= t).length;
        // avance de la barra entre hitos
        let av = 0;
        if (hechos >= h.length) av = 1;
        else if (hechos > 0) { const a = h[hechos - 1].d, b = h[hechos].d; av = (hechos - 1 + Math.min(1, (t - a) / ((b - a) || 1))) / (h.length - 1); }
        return `<ol class="imp-hitos ${c.tarde > 0 ? 'tarde' : ''}" style="--n:${h.length};--avance:calc(${av} * (100% - 100% / ${h.length}))"><span class="barra-hito"></span>${h.map((x, i) => `<li class="${i < hechos ? 'hecho' : ''} ${i === hechos ? 'ahora' : ''}"><b>${C.dia(x.d)}</b>${x.l}${x.plan ? `<br><s>plan ${x.plan}</s>` : ''}${x.extra ? `<br><small>${x.extra}</small>` : ''}</li>`).join('')}</ol>`;
      };
      const impactoHtml = c => {
        const imp = C.impacto(c), p = imp[0];
        const mas = imp.filter(i => i !== p && i.tipo === 'cubre');
        const ir = `<a href="#compras/cobertura/${p.ref.sku}">Ver en Días de inventario</a>`;
        if (p.tipo === 'tarde') return `<div class="imp-imp mal"><b>Llega tarde para ${G.esc(p.ref.titulo)}.</b>
          <p>Según la proyección, se acaba el ${C.dia(p.desde)} y este contenedor entra a la bodega el ${C.dia(c.bodega)}: ${p.dias} días con faltante proyectado y unos ${G.mill(p.perdida / 1e6)} de venta en riesgo. La orden ${C.ordenes.find(o => o.carga[p.ref.sku])?.oc || ''} no alcanza a cubrir el hueco.</p>${ir}</div>`;
        if (p.tipo === 'cubre') return `<div class="imp-imp"><b>Llega a tiempo para cubrir el quiebre de ${G.esc(p.ref.titulo)}.</b>
          <p>Según la proyección, sin este contenedor se acabaría el ${C.dia(p.se)}; entra a la bodega el ${C.dia(c.bodega)}, ${p.margen === 1 ? 'un día antes' : `${p.margen} días antes`}.${mas.length ? ` También evita el quiebre de ${mas.map(i => G.esc(i.ref.titulo)).join(', ').replace(/, ([^,]*)$/, ' y $1')}.` : ''}</p>${ir}</div>`;
        return `<div class="imp-imp"><b>Repone inventario antes de que haga falta.</b><p>Con este contenedor ${G.esc(p.ref.titulo)} alcanza ${p.hasta == null ? 'para más de 90 días' : `hasta el ${C.dia(p.hasta)}`}${p.se != null ? `; sin él se acabaría el ${C.dia(p.se)}` : ''}.</p>${ir}</div>`;
      };
      const detalle = () => {
        const c = C.contenedor(st.sel); if (!c) return;
        const imp = C.impacto(c);
        const tag = i => i.tipo === 'tarde' ? `<span class="chip mal tag">${i.dias} días con faltante proyectado</span>` : i.tipo === 'cubre' ? `<span class="chip ${i.margen <= 2 ? 'alerta' : 'ok'} tag">Cubre el quiebre del ${C.dia(i.se)}</span>` : `<span class="chip tag">Alcanza ${i.hasta == null ? 'más de 90 días' : 'hasta ' + C.dia(i.hasta)}</span>`;
        $('#imp-det').innerHTML = `<div class="imp-det-in">
          <div class="imp-det-cab"><small><span class="cmp-pais">${c.prov.cod}</span>${G.esc(c.prov.nombre)}${c.prov.real ? (c.prov.ilustrativa ? '<span class="cmp-demo">planta ilustrativa</span>' : '') : '<span class="cmp-demo">dato de demo</span>'}</small>
            <h2>${c.numero}</h2><span id="imp-estado">${estadoChip(c, st.t)}</span></div>
          <div class="imp-acc" id="imp-acc">${accionesHtml(c)}</div>
          <dl class="imp-ficha">
            <div><dt>Naviera</dt><dd>${c.naviera}</dd></div><div><dt>BL</dt><dd>${c.bl}</dd></div>
            <div><dt>Viaje</dt><dd>${c.viaje}</dd></div><div><dt>Contenedor</dt><dd>40 pies, ${G.dec(c.kg / 1000)} t</dd></div>
          </dl>
          <div id="imp-hitos">${hitos(c, st.t)}</div>
          <div class="imp-valor"><b>${C.dinero(c.valor, c.prov.moneda)}</b><span>${G.mill(c.cop / 1e6)} a ${G.n(C.TASA[c.prov.moneda])} COP por ${c.prov.moneda === 'EUR' ? 'euro' : 'dólar'}</span></div>
          <div>${impactoHtml(c)}<p class="imp-calc">Proyección con datos de demostración (stock, venta diaria y compras en camino). En operación, el stock y la venta saldrían de SAP.</p></div>
          <div class="imp-sub"><h3>Lo que trae</h3><span>${c.items.length} ${c.items.length === 1 ? 'referencia' : 'referencias'}</span></div>
          <ul class="imp-items">${imp.map(i => `<li>${foto(i.ref)}<b>${G.esc(i.ref.titulo)}</b><span class="der">${C.dinero(i.q * i.ref.costo, c.prov.moneda)}</span>
            <small>${G.n(i.q)} ${i.ref.unidad} · ${G.dec(i.q * i.ref.kg / 1000)} t</small><span></span>${tag(i)}</li>`).join('')}</ul>
          ${c.nota ? `<p class="sutil peq">${c.nota}</p>` : ''}
        </div>`;
      };
      // Acciones de la ficha: llevar el barco hasta el puerto en la proyección y seguirlo con la cámara.
      const ICO_ANCLA = '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="4.5" r="2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M10 6.5V17M6 9.5h8M3.5 11.5c.5 3.2 3.2 5.5 6.5 5.5s6-2.3 6.5-5.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
      const ICO_OJO = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2 10s3-5.5 8-5.5S18 10 18 10s-3 5.5-8 5.5S2 10 2 10z" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="10" cy="10" r="2.4" fill="currentColor"/></svg>';
      const estadoAcc = c => `${c.id}|${st.t >= c.eta}|${st.seguir === c.id}`;
      const accionesHtml = c => {
        const puerto = C.puertos[c.destino].nombre;
        if (st.t >= c.eta) return `<span class="chip ok">Llegó a ${puerto} en la proyección</span><button class="btn-sec" data-hoy>Volver a hoy</button>`;
        return `<button class="btn" data-llegar>${ICO_ANCLA}Simular llegada a ${puerto}</button>${st.seguir === c.id ? '' : `<button class="btn-sec" data-seguir>${ICO_OJO}Seguir en el globo</button>`}`;
      };
      let ultimoAcc = '';
      const ponerAcciones = () => { const c = C.contenedor(st.sel), el = $('#imp-acc'); if (!c || !el) return; const k = estadoAcc(c); if (k !== ultimoAcc) { ultimoAcc = k; el.innerHTML = accionesHtml(c); } };
      const estadoChip = (c, t) => {
        const r = C.recorrido(c, t);
        const txt = { 'por-zarpar': 'Por zarpar', transbordo: 'Esperando conexión en Kingston', mar: c.tramos.length > 1 && r.tramo === 1 ? 'En el mar, desde Kingston' : 'En el mar', puerto: `En el puerto de ${C.puertos[c.destino].nombre}`, camion: 'En camión hacia Cota', bodega: 'En la bodega de Cota' }[r.fase];
        const tono = r.fase === 'bodega' ? 'ac' : c.tarde > 0 ? 'mal' : 'ok';
        const falta = Math.ceil(c.bodega - t);
        return `<span class="chip ${tono}">${txt}${r.fase !== 'bodega' ? `, a ${falta} ${falta === 1 ? 'día' : 'días'} de la bodega` : ''}</span>`;
      };

      // ---------- selección ----------
      // La cámara sigue al barco elegido (también mientras corre la proyección) hasta que se arrastra el globo.
      const seguir = id => {
        st.seguir = id;
        const c = C.contenedor(id), chip = $('#imp-sigue');
        if (chip) { chip.hidden = !c; if (c) $('#imp-sigue-txt').textContent = c.numero; }
        ponerAcciones();
      };
      const dejarDeSeguir = () => { if (!st.seguir) return; st.seguir = null; $('#imp-sigue').hidden = true; ponerAcciones(); };
      const seleccionar = (id, volar, alTerminar) => {
        st.sel = id;
        G.$$('.imp-card', root).forEach(b => { const on = b.dataset.c === id; b.classList.toggle('on', on); b.setAttribute('aria-current', on ? 'true' : 'false'); });
        $('#imp-alerta')?.classList.toggle('repite', id === $('#imp-alerta')?.dataset.c);
        if (st.seguir && st.seguir !== id) dejarDeSeguir();
        detalle();
        dibujar();
        if (volar) { seguir(id); enfocar(C.contenedor(id), alTerminar); }
      };
      // "Simular llegada a puerto": la cámara va al barco, la proyección corre hasta su arribo y el puerto lo recibe.
      let recibir = () => {};
      const llegar = () => {
        const c = C.contenedor(st.sel); if (!c || st.t >= c.eta) return;
        pararPlay();
        const meta = c.eta + 0.06; // un poco después del arribo: ya figura "en puerto"
        const correr = () => { if (!ctx.vigente()) return; reproducir(meta, Math.max(2.4, (meta - st.t) / 3.4), () => llego(c)); };
        if (G.reducir || !st.map) { seguir(c.id); fijarT(meta, true); llego(c); return; }
        seguir(c.id); enfocar(c, correr);
      };
      const llego = c => {
        recibir(c);
        G.toast(`${c.numero} llegó a ${C.puertos[c.destino].nombre} (proyección al ${C.dia(c.eta)}). Sigue el levante el ${C.dia(c.aduana)} y la bodega de Cota el ${C.dia(c.bodega)}.`);
      };
      root.addEventListener('click', e => {
        const b = e.target.closest('[data-c]');
        if (b) { seleccionar(b.dataset.c, true); return; }
        if (e.target.closest('[data-vista]')) { dejarDeSeguir(); vistaGeneral(true); }
        if (e.target.closest('[data-play]')) alternarPlay();
        if (e.target.closest('[data-hoy]')) { pararPlay(); fijarT(AHORA); }
        if (e.target.closest('[data-llegar]')) llegar();
        if (e.target.closest('[data-seguir]')) { seguir(st.sel); enfocar(C.contenedor(st.sel)); }
        if (e.target.closest('[data-dejar]')) dejarDeSeguir();
      });

      // ---------- tiempo simulado ----------
      const rango = $('#imp-t');
      const eventos = $('#imp-eventos');
      const evento = (txt, mal) => {
        const el = document.createElement('div'); el.className = 'imp-evento' + (mal ? ' mal' : ''); el.innerHTML = txt;
        G.$$('.imp-evento', eventos).forEach(x => x.classList.add('viejo'));
        eventos.appendChild(el);
        while (eventos.children.length > 3) eventos.firstChild.remove();
        timers.push(setTimeout(() => { el.style.opacity = 0; timers.push(setTimeout(() => el.remove(), 600)); }, 5200));
      };
      const revisarEventos = (t0, t1) => {
        if (t1 <= t0) return;
        for (const c of C.enMar()) {
          const tag = `<b>${C.dia(Math.floor(t1))}</b>`;
          if (c.tramos.length > 1 && t0 < c.tramos[1].zarpe && t1 >= c.tramos[1].zarpe) evento(`${tag}${G.esc(c.prov.corto)} sale de Kingston rumbo a Cartagena`, true);
          if (t0 < c.eta && t1 >= c.eta) evento(`${tag}${c.numero} llega a ${C.puertos[c.destino].nombre}`, c.tarde > 0);
          if (t0 < c.bodega && t1 >= c.bodega) {
            const i = C.impacto(c)[0];
            evento(`${tag}Entra a la bodega: ${G.esc(i.ref.titulo)}${c.items.length > 1 ? ` y ${c.items.length - 1} más` : ''}`, c.tarde > 0);
          }
        }
      };
      const fijarT = (t, desdePlay) => {
        const t0 = st.t;
        st.t = Math.max(0, Math.min(SIM_MAX, t));
        if (!desdePlay) G.$$('.imp-evento', eventos).forEach(x => x.remove());
        else revisarEventos(t0, st.t);
        rango.value = st.t;
        $('#imp-riel').style.width = st.t / SIM_MAX * 100 + '%';
        const d = Math.floor(st.t + 0.47);
        $('#imp-fecha').textContent = d === 0 ? 'Hoy, 2 nov' : `${C.DIAS[G.masDias(d).getDay()][0].toUpperCase() + C.DIAS[G.masDias(d).getDay()].slice(1)} ${C.dia(d)}`;
        $('#imp-fecha-sub').textContent = d === 0 ? 'Cursor de proyección' : `Proyección a ${d} ${d === 1 ? 'día' : 'días'}`;
        $('[data-hoy]').hidden = st.t === 0;
        for (const c of C.enMar()) {
          const pc = C.recorrido(c, st.t).s / C.camino(c).total * 100 + '%';
          const em = G.$(`[data-prog="${c.id}"]`, root); if (em) em.style.left = pc;
          const av = G.$(`[data-avance="${c.id}"]`, root); if (av) av.style.width = pc;
          const ch = G.$(`[data-chip="${c.id}"]`, root); if (ch) ch.innerHTML = chipEstado(c, st.t);
          const ll = G.$(`[data-llega="${c.id}"]`, root); if (ll) ll.textContent = st.t >= c.eta ? 'llegó' : 'llega';
        }
        const c = C.contenedor(st.sel);
        if (c) { $('#imp-hitos').innerHTML = hitos(c, st.t); $('#imp-estado').innerHTML = estadoChip(c, st.t); ponerAcciones(); }
        dibujar();
      };
      rango.addEventListener('input', () => { pararPlay(); fijarT(+rango.value); });
      const pararPlay = () => { if (st.play) cancelAnimationFrame(st.play); st.play = null; $('[data-play]').innerHTML = ICONO_PLAY; $('[data-play]').setAttribute('aria-label', 'Reproducir la proyección de los próximos 30 días'); };
      // Corre la proyección hasta el día "hasta" a "vel" días por segundo; al llegar, fin().
      const reproducir = (hasta, vel, fin) => {
        pararPlay();
        $('[data-play]').innerHTML = ICONO_PAUSA; $('[data-play]').setAttribute('aria-label', 'Pausar');
        let prev = performance.now();
        const paso = ahora => {
          const dt = Math.min(0.05, (ahora - prev) / 1000); prev = ahora;
          fijarT(Math.min(hasta, st.t + dt * vel), true);
          if (st.t >= hasta - 1e-9) { pararPlay(); fin?.(); return; }
          st.play = requestAnimationFrame(paso);
        };
        st.play = requestAnimationFrame(paso);
      };
      const alternarPlay = () => {
        if (st.play) return pararPlay();
        if (st.t >= SIM_MAX) fijarT(0);
        if (G.reducir) { fijarT(SIM_MAX, true); return; }
        reproducir(SIM_MAX, 2.4);
      };

      // ---------- mapa ----------
      const mapaEl = $('#imp-mapa');
      let dibujar = () => {};
      let enfocar = () => {};
      let vistaGeneral = () => {};
      const PADDING = { top: 56, bottom: 84, left: 0, right: 0 };
      const zoomGeneral = () => { const z = Math.log2(Math.min(mapaEl.clientWidth * 0.68, (mapaEl.clientHeight - 140) * 0.62) / 81.5); return Number.isFinite(z) ? Math.max(0.8, Math.min(3, z)) : 1.6; };
      const CENTRO = [-40, 23];

      const fallback = motivo => {
        if (!ctx.vigente()) return;
        if (st.map) { try { st.map.remove(); } catch (e) { /* nada */ } st.map = null; }
        mapaEl.innerHTML = svgMinimo() + `<div class="imp-aviso esquina"><b>El globo no cargó</b>${G.esc(motivo)} Las rutas, fechas y cargas siguen al día.</div>`;
        dibujar = () => { const svg = G.$('.imp-svg', mapaEl); if (svg) svg.outerHTML = svgMinimo(); };
        enfocar = () => {}; vistaGeneral = () => {};
      };
      const svgMinimo = () => {
        const W = 1000, H = 560, x0 = -125, x1 = 25, y0 = -5, y1 = 58;
        const px = ([lo, la]) => { let l = lo > 180 ? lo - 360 : lo; return [(l - x0) / (x1 - x0) * W, (y1 - la) / (y1 - y0) * H]; };
        const linea = pts => { let d = '', prev = null; for (const p of pts) { const q = px(p); d += (prev && Math.abs(q[0] - prev[0]) < 200 ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1); prev = q; } return d; };
        const col = (G.geo?.colombia?.features || []).map(f => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).map(p => linea(p[0]) + 'Z').join('')).join('');
        const grat = []; for (let lo = -120; lo <= 20; lo += 20) { const [x] = px([lo, 0]); grat.push(`M${x} 0V${H}`); } for (let la = 0; la <= 50; la += 10) { const [, y] = px([0, la]); grat.push(`M0 ${y}H${W}`); }
        return `<svg class="imp-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Esquema de rutas">
          <path d="${grat.join('')}" stroke="rgba(24,33,28,.07)" fill="none"/><path d="${col}" fill="#E3EEE7" stroke="${VERDE}" stroke-opacity=".4" stroke-width=".6"/>
          ${C.enMar().map(c => { const cam = C.camino(c), r = C.recorrido(c, st.t), on = c.id === st.sel, col = c.tarde > 0 ? MAL : VERDE;
            const pt = C.punto(cam, r.s).p, [x, y] = px(pt);
            return `<path d="${linea(cam.pts)}" fill="none" stroke="#8A948D" stroke-dasharray="4 4" stroke-opacity="${on ? .9 : .45}"/><path d="${linea(C.tramoDe(cam, 0, r.s))}" fill="none" stroke="${col}" stroke-width="${on ? 3 : 2}" stroke-opacity="${on ? 1 : .6}"/>
              <g data-c="${c.id}" style="cursor:pointer"><circle cx="${x}" cy="${y}" r="${on ? 12 : 9}" fill="${col}" opacity=".18"/><circle cx="${x}" cy="${y}" r="5" fill="${col}" stroke="#fff" stroke-width="2"/></g>`; }).join('')}
          ${Object.values(C.puertos).map(p => { const [x, y] = px(p.coord); if (x < 0 || x > W) return ''; return `<circle cx="${x}" cy="${y}" r="${p.destino ? 5 : 3.5}" fill="${p.destino ? '#fff' : TINTA}" stroke="${p.destino ? VERDE : '#fff'}" stroke-width="2"/><text x="${x + 8}" y="${y + 4}" font-size="13" fill="${TINTA}" font-family="inherit">${p.nombre}</text>`; }).join('')}
          <text x="${W - 8}" y="${H - 10}" text-anchor="end" font-size="12" fill="#5E6A62">La ruta de Shanghái a Buenaventura cruza el Pacífico, fuera de este esquema</text>
        </svg>`;
      };

      // selección inicial: la que viene en la URL (#compras/importaciones/C3) o el contenedor que cubre el quiebre más urgente
      const pedido = G.ruta().split('/')[2];
      const inicial = C.enMar().some(c => c.id === pedido) ? pedido : 'C1';
      seleccionar(inicial, false);
      fijarT(AHORA);
      ctx.alSalir(G.escuchar?.('inventario', () => detalle()));
      ctx.alSalir(G.escuchar?.('reinicio', () => { pararPlay(); fijarT(AHORA); detalle(); }));

      let maplibregl;
      try { maplibregl = await G.lib.maplibre(); }
      catch (e) { console.error(e); fallback('No se pudo descargar la librería del mapa. Revisa la conexión a internet.'); return; }
      if (!ctx.vigente()) return;
      if (!maplibregl?.Map) { fallback('No se pudo iniciar la librería del mapa.'); return; }

      let map;
      try {
        mapaEl.innerHTML = '';
        map = st.map = new maplibregl.Map({
          container: mapaEl, style: G.MAPA_ESTILO, center: G.reducir ? CENTRO : [18, 34], zoom: G.reducir ? zoomGeneral() : zoomGeneral() - 0.35,
          attributionControl: { compact: true }, minZoom: 0.6, maxZoom: 7, dragRotate: false, pitchWithRotate: false, fadeDuration: 0,
        });
      } catch (e) { console.error(e); fallback('Este navegador no pudo dibujar el mapa en 3D (WebGL).'); return; }
      ctx.alSalir(() => { try { map.remove(); } catch (e) { /* nada */ } st.map = null; });
      map.touchZoomRotate.disableRotation();
      map.setPadding(PADDING);
      const ro = new ResizeObserver(() => map.resize());
      ro.observe(mapaEl); ctx.alSalir(() => ro.disconnect());

      let errTeselas = 0;
      const limite = setTimeout(() => { if (!st.listo) fallback('Las teselas del mapa no respondieron a tiempo.'); }, 15000);
      timers.push(limite);
      map.on('error', e => {
        console.warn('mapa:', e?.error?.message || e);
        const deTesela = !!(e?.sourceId || e?.tile);
        if (!st.listo && !deTesela && !map.isStyleLoaded()) { fallback('No se pudo cargar el estilo del mapa.'); return; }
        if (++errTeselas === 4) avisoTeselas();
      });
      // si no llega ninguna tesela (sin red o bloqueadas), el globo queda sin continentes: avisarlo
      let teselas = 0, avisado = false;
      const avisoTeselas = () => {
        if (avisado || !ctx.vigente() || !st.map) return; avisado = true;
        mapaEl.insertAdjacentHTML('beforeend', '<div class="imp-aviso esquina"><b>Parte del mapa no cargó</b>Las teselas del mapa base no respondieron. Las rutas, los barcos y las fechas siguen al día.</div>');
      };
      map.on('data', e => { if (e.dataType === 'source' && e.tile && e.sourceId === 'openmaptiles') teselas++; });
      timers.push(setTimeout(() => { if (!teselas) avisoTeselas(); }, 6000));

      map.on('style.load', () => {
        try { map.setProjection({ type: 'globe' }); } catch (e) { console.warn(e); }
      });

      await new Promise(ok => map.once('load', ok));
      if (!ctx.vigente() || !st.map) return;
      clearTimeout(limite);
      st.listo = true;
      try { G.limpiarEstilo?.(map); } catch (e) { console.warn(e); }

      // ---------- estilo base: más claro, en español y con menos ruido ----------
      const capas = map.getStyle().layers;
      const quitar = /^(label_other|label_village|label_town|label_state|label_city|airport|highway|road_shield|water_name_line|waterway)/;
      for (const l of capas) {
        if (quitar.test(l.id) && l.type === 'symbol') map.setLayoutProperty(l.id, 'visibility', 'none');
        if (l.type === 'symbol' && /label_country|water_name_point/.test(l.id)) {
          map.setLayoutProperty(l.id, 'text-field', ['coalesce', ['get', 'name:es'], ['get', 'name_en'], ['get', 'name']]);
          map.setLayoutProperty(l.id, 'text-font', [/water/.test(l.id) ? 'Noto Sans Italic' : 'Noto Sans Regular']);
          map.setPaintProperty(l.id, 'text-color', /water/.test(l.id) ? '#7C97A3' : '#7D877F');
          map.setPaintProperty(l.id, 'text-halo-color', /water/.test(l.id) ? 'rgba(221,232,236,.8)' : 'rgba(248,249,246,.9)');
        }
      }
      map.setPaintProperty('background', 'background-color', '#F8F9F6');
      map.setPaintProperty('water', 'fill-color', '#D7E3E8');
      if (map.getLayer('boundary_2')) map.setPaintProperty('boundary_2', 'line-color', '#CDD4CF');
      if (map.getLayer('park')) map.setPaintProperty('park', 'fill-color', '#F1F4EF');
      try {
        map.setSky({ 'sky-color': '#EEF3F1', 'horizon-color': '#FFFFFF', 'fog-color': '#FFFFFF', 'sky-horizon-blend': 0.5, 'horizon-fog-blend': 0.5, 'fog-ground-blend': 0.6,
          'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.9, 4, 0.6, 7, 0] });
      } catch (e) { console.warn(e); }

      // íconos de barco: casco visto desde arriba, proa hacia el norte
      const barco = (color, s = 2) => {
        const w = 15 * s, h = 30 * s, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
        const g = cv.getContext('2d'); g.scale(s, s);
        g.beginPath(); g.moveTo(7.5, 1.2); g.bezierCurveTo(12.5, 6, 13.2, 11, 13.2, 15); g.lineTo(13.2, 26.5); g.quadraticCurveTo(13.2, 28.8, 10.8, 28.8); g.lineTo(4.2, 28.8); g.quadraticCurveTo(1.8, 28.8, 1.8, 26.5); g.lineTo(1.8, 15); g.bezierCurveTo(1.8, 11, 2.5, 6, 7.5, 1.2); g.closePath();
        g.fillStyle = '#fff'; g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = color; g.fill();
        g.fillStyle = 'rgba(255,255,255,.85)'; for (let y = 12; y <= 24; y += 4.2) g.fillRect(4.4, y, 6.2, 2.6);
        return { width: w, height: h, data: g.getImageData(0, 0, w, h).data };
      };
      map.addImage('barco-ok', barco(VERDE), { pixelRatio: 2 });
      map.addImage('barco-mal', barco(MAL), { pixelRatio: 2 });

      const vacio = { type: 'FeatureCollection', features: [] };
      const antes = capas.find(l => l.type === 'symbol')?.id;
      map.addSource('colombia', { type: 'geojson', data: G.geo?.colombia || vacio });
      map.addLayer({ id: 'cmp-colombia', type: 'fill', source: 'colombia', paint: { 'fill-color': VERDE, 'fill-opacity': 0.13 } }, antes);
      map.addLayer({ id: 'cmp-colombia-borde', type: 'line', source: 'colombia', paint: { 'line-color': VERDE, 'line-opacity': 0.28, 'line-width': 0.5 } }, antes);
      map.addSource('rutas', { type: 'geojson', data: vacio });
      map.addSource('hecho', { type: 'geojson', data: vacio });
      map.addSource('estela', { type: 'geojson', data: vacio, lineMetrics: true });
      map.addSource('barcos', { type: 'geojson', data: vacio });
      map.addSource('puertos', {
        type: 'geojson', data: { type: 'FeatureCollection', features: Object.entries(C.puertos).map(([id, p]) => ({ type: 'Feature', properties: { id, nombre: p.nombre, tipo: p.destino ? 'destino' : p.transbordo ? 'transbordo' : 'origen', ancla: id === 'buenaventura' ? 'top' : 'left' }, geometry: { type: 'Point', coordinates: p.coord } })) },
      });
      const sel = v => ['case', ['get', 'sel'], v[0], v[1]];
      map.addLayer({ id: 'cmp-rutas', type: 'line', source: 'rutas', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#6F7B73', 'line-width': sel([1.6, 1.1]), 'line-opacity': sel([0.85, 0.4]), 'line-dasharray': [1.5, 2.2] } }, antes);
      map.addLayer({ id: 'cmp-hecho', type: 'line', source: 'hecho', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['case', ['get', 'tarde'], MAL, VERDE], 'line-width': sel([2.2, 1.3]), 'line-opacity': sel([0.6, 0.3]) } }, antes);
      const grad = rgb => ['interpolate', ['linear'], ['line-progress'], 0, `rgba(${rgb},0)`, 0.7, `rgba(${rgb},0.45)`, 1, `rgba(${rgb},0.95)`];
      map.addLayer({ id: 'cmp-estela-ok', type: 'line', source: 'estela', filter: ['!', ['get', 'tarde']], layout: { 'line-cap': 'round' }, paint: { 'line-width': sel([5, 3.5]), 'line-gradient': grad('31,107,67') } });
      map.addLayer({ id: 'cmp-estela-mal', type: 'line', source: 'estela', filter: ['get', 'tarde'], layout: { 'line-cap': 'round' }, paint: { 'line-width': sel([5, 3.5]), 'line-gradient': grad('210,70,60') } });
      map.addLayer({ id: 'cmp-puertos', type: 'circle', source: 'puertos', paint: {
        'circle-radius': ['match', ['get', 'tipo'], 'destino', 5.5, 'transbordo', 3.5, 4], 'circle-color': ['match', ['get', 'tipo'], 'destino', '#fff', 'transbordo', '#fff', TINTA],
        'circle-stroke-color': ['match', ['get', 'tipo'], 'destino', VERDE, 'transbordo', '#8A948D', '#fff'], 'circle-stroke-width': ['match', ['get', 'tipo'], 'destino', 2.5, 1.8] } });
      // halo del barco seleccionado: marcador HTML con animación CSS, así el mapa no tiene que repintar en reposo
      const haloEl = document.createElement('div'); haloEl.className = 'imp-halo';
      const halo = new maplibregl.Marker({ element: haloEl }).setLngLat(CENTRO).addTo(map);
      map.addLayer({ id: 'cmp-barcos', type: 'symbol', source: 'barcos', layout: {
        'icon-image': ['case', ['get', 'tarde'], 'barco-mal', 'barco-ok'], 'icon-rotate': ['get', 'rumbo'], 'icon-rotation-alignment': 'map', 'icon-pitch-alignment': 'map',
        'icon-size': sel([1.15, 0.9]), 'icon-allow-overlap': true, 'icon-ignore-placement': true, 'symbol-sort-key': ['case', ['get', 'sel'], 2, 1] } });
      map.addLayer({ id: 'cmp-puertos-txt', type: 'symbol', source: 'puertos', layout: {
        'text-field': ['get', 'nombre'], 'text-font': ['Noto Sans Regular'], 'text-size': ['match', ['get', 'tipo'], 'destino', 13, 12], 'text-anchor': ['get', 'ancla'],
        'text-offset': ['match', ['get', 'ancla'], 'top', ['literal', [0, 0.7]], ['literal', [0.8, 0]]], 'text-allow-overlap': true, 'text-ignore-placement': true },
        paint: { 'text-color': ['match', ['get', 'tipo'], 'destino', VERDE, TINTA], 'text-halo-color': 'rgba(255,255,255,.92)', 'text-halo-width': 1.6 } });

      // ---------- dibujo por cuadro ----------
      const ESTELA = 1400; // km de estela detrás de cada barco
      const fc = features => ({ type: 'FeatureCollection', features });
      const linea = (coords, props) => ({ type: 'Feature', properties: props, geometry: { type: 'LineString', coordinates: coords } });
      dibujar = () => {
        if (!st.map || !st.listo) return;
        const rutas = [], hecho = [], estela = [], barcos = [];
        const k = st.k < 1 ? 1 - Math.pow(1 - st.k, 3) : 1;
        for (const c of C.enMar()) {
          const cam = C.camino(c), props = { id: c.id, sel: c.id === st.sel, tarde: c.tarde > 0 };
          const t0 = c.tramos[0].zarpe, t = t0 + (st.t - t0) * k;
          const r = C.recorrido(c, t);
          rutas.push(linea(cam.pts, props));
          if (r.s > 0) hecho.push(linea(C.tramoDe(cam, 0, r.s), props));
          const enMar = r.fase === 'mar';
          if (enMar && r.s > 30) estela.push(linea(C.tramoDe(cam, r.s - ESTELA, r.s), props));
          if (r.fase !== 'bodega' && r.fase !== 'camion') {
            const pt = C.punto(cam, Math.max(1, Math.min(r.s, cam.total - 1)));
            barcos.push({ type: 'Feature', id: C.contenedores.indexOf(c), properties: { ...props, rumbo: pt.rumbo }, geometry: { type: 'Point', coordinates: pt.p } });
          }
        }
        map.getSource('rutas').setData(fc(rutas));
        map.getSource('hecho').setData(fc(hecho));
        map.getSource('estela').setData(fc(estela));
        map.getSource('barcos').setData(fc(barcos));
        const b = barcos.find(f => f.properties.sel);
        haloEl.style.display = b ? '' : 'none';
        if (b) { halo.setLngLat(b.geometry.coordinates); haloEl.style.setProperty('--c', b.properties.tarde ? MAL : VERDE); }
        // cámara pegada al barco que se sigue (no mientras vuela hacia él)
        if (b && st.seguir === b.properties.id && !st.volando && st.k >= 1) { const [lo, la] = b.geometry.coordinates; map.jumpTo({ center: [lo > 180 ? lo - 360 : lo, la] }); }
      };
      dibujar();


      // ---------- cámara ----------
      // Vuela hasta el barco; mientras vuela no lo persigue (st.volando). alTerminar: al llegar la cámara.
      enfocar = (c, alTerminar) => {
        if (!st.map || !c) return;
        const cam = C.camino(c), r = C.recorrido(c, st.t), pt = C.punto(cam, Math.max(1, Math.min(r.s, cam.total - 1))).p;
        const lon = pt[0] > 180 ? pt[0] - 360 : pt[0];
        const cerca = st.seguir === c.id;
        const opts = { center: [lon, pt[1]], zoom: zoomGeneral() + (cerca ? (c.origen === 'shanghai' ? 0.6 : 1.25) : 0.55) };
        st.k = 1; cancelAnimationFrame(st.anim); // si la apertura seguía corriendo, termina ya
        if (G.reducir) { map.jumpTo(opts); alTerminar?.(); return; }
        st.volando = true;
        const vuelo = ++st.vuelo;
        map.easeTo({ ...opts, duration: 1800, easing: x => 1 - Math.pow(1 - x, 3) });
        map.once('moveend', () => { if (vuelo !== st.vuelo) return; st.volando = false; dibujar(); alTerminar?.(); });
      };
      st.vuelo = 0;
      map.on('dragstart', () => dejarDeSeguir());
      // el puerto recibe al barco: ondas y un letrero que se van solos
      recibir = c => {
        if (!st.map) return;
        const el = document.createElement('div'); el.className = 'imp-llego';
        el.innerHTML = `<span>Llegó a ${C.puertos[c.destino].nombre}</span><i></i>`;
        const mk = new maplibregl.Marker({ element: el, anchor: 'bottom', offset: [0, 9] }).setLngLat(C.puertos[c.destino].coord).addTo(map);
        timers.push(setTimeout(() => mk.remove(), 6000));
      };
      vistaGeneral = animar => {
        if (!st.map) return;
        const opts = { center: CENTRO, zoom: zoomGeneral(), bearing: 0, pitch: 0 };
        animar && !G.reducir ? map.easeTo({ ...opts, duration: 1600 }) : map.jumpTo(opts);
      };

      // ---------- interacción con los barcos ----------
      map.addLayer({ id: 'cmp-barcos-foco', type: 'circle', source: 'barcos', paint: {
        'circle-radius': 17, 'circle-pitch-alignment': 'map', 'circle-color': ['case', ['get', 'tarde'], MAL, VERDE],
        'circle-opacity': ['case', ['boolean', ['feature-state', 'hover'], false], 0.22, 0],
        'circle-stroke-color': ['case', ['get', 'tarde'], MAL, VERDE], 'circle-stroke-width': ['case', ['boolean', ['feature-state', 'hover'], false], 1.5, 0] } }, 'cmp-barcos');
      let encima = null;
      const quitarFoco = () => { if (encima != null && st.map) map.setFeatureState({ source: 'barcos', id: encima }, { hover: false }); encima = null; };
      const tip = G.tip(G.$('.imp-globo', root));
      map.on('mouseenter', 'cmp-barcos', () => { map.getCanvas().style.cursor = 'pointer'; });
      map.on('mouseleave', 'cmp-barcos', () => { map.getCanvas().style.cursor = ''; tip.ocultar(); quitarFoco(); });
      map.on('mousemove', 'cmp-barcos', e => {
        const f = e.features?.[0], c = C.contenedor(f?.properties?.id); if (!c) return;
        if (f.id !== encima) { quitarFoco(); encima = f.id; map.setFeatureState({ source: 'barcos', id: encima }, { hover: true }); }
        tip.mostrar(`<b>${G.esc(c.prov.corto)}</b>${c.numero} · ${c.naviera}<br>${C.puertos[c.origen].nombre} a ${C.puertos[c.destino].nombre}, llega ${C.dia(c.eta)}<br><i>Clic para seguirlo y ver su ficha</i>`, e.point.x, e.point.y);
      });
      map.on('click', 'cmp-barcos', e => { const id = e.features?.[0]?.properties?.id; if (id) { tip.ocultar(); seleccionar(id, true); } });

      // ---------- apertura: el globo gira hacia el Atlántico mientras los barcos repiten su viaje ----------
      if (!G.reducir) {
        map.easeTo({ center: CENTRO, zoom: zoomGeneral(), duration: 3600, easing: x => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2 });
        const ini = performance.now();
        const repetir = ahora => {
          if (!st.map) return;
          st.k = Math.min(1, (ahora - ini) / 3400);
          dibujar();
          if (st.k < 1) st.anim = requestAnimationFrame(repetir);
          else if (pedido && C.contenedor(pedido)) { seguir(pedido); enfocar(C.contenedor(pedido)); }
        };
        st.anim = requestAnimationFrame(repetir);
        ctx.alSalir(() => cancelAnimationFrame(st.anim));
      } else if (pedido && C.contenedor(pedido)) { seguir(pedido); enfocar(C.contenedor(pedido)); }
    },
  };

  // =====================================================================================================
  // Vista "En Colombia": tramo nacional de cada cargamento (puerto, aduana, carretera y bodega de Cota)
  // =====================================================================================================
  // Horas del día d (relativo a hoy) expresadas en días desde ahora (2 nov, 11:20).
  const hh = (d, h, m = 0) => d + (h * 60 + m - 680) / 1440;
  C.horaDe = t => {
    const f = G.masDias(t), dia = Math.floor(t + 680 / 1440 + 1e-9);
    const hm = `${f.getHours()}:${String(f.getMinutes()).padStart(2, '0')}`;
    return dia === 0 ? `hoy ${hm}` : dia === 1 ? `mañana ${hm}` : dia === -1 ? `ayer ${hm}` : `${G.fecha(f)} ${hm}`;
  };
  C.terminales = {
    cartagena: { nombre: 'Terminal de Cartagena (SPRC)', corto: 'Cartagena', coord: [-75.5345, 10.404] },
    buenaventura: { nombre: 'Terminal de Buenaventura (SPB)', corto: 'Buenaventura', coord: [-77.076, 3.889] },
  };
  C.plantas = {
    duitama: { nombre: 'Planta de arenas, Duitama', corto: 'Planta Duitama', coord: [-73.031, 5.826] },
    ibague: { nombre: 'Maquila, Ibagué', corto: 'Maquila Ibagué', coord: [-75.19, 4.43] },
  };
  C.COTA = G.empresa?.coordBodega || [-74.165, 4.735];
  const LA_LINEA = [-75.5193, 4.4453];
  // Tramo nacional (dato de demo). mov = [[t, km], ...]: posición en la ruta según el tiempo; km igual = detenido.
  const LIBRES = 5; // días libres del contenedor en destino antes de que la naviera cobre por demora (dato de demo)
  C.viajes = [
    { id: 'C10', ruta: 'cartagena', terminal: 'cartagena', transportador: 'Logística Costa Norte', placa: 'SXT 482', conductor: 'Édgar Mendoza', cita: hh(0, 16, 0),
      mov: [[hh(-1, 6, 30), 0], [hh(-1, 15, 30), 330], [hh(0, 3, 30), 330], [hh(0, 15, 40), 1007]],
      hitos: [['Arribo y descargue', hh(-4, 14), 'Terminal de Cartagena (SPRC)'], ['Inspección DIAN', hh(-3, 10), 'Revisión documental'], ['Inspección ICA', hh(-3, 15), 'Zoosanitaria, alimento para animales'], ['Levante', hh(-2, 9)], ['Retiro del contenedor', hh(-1, 6)]] },
    { id: 'C9', ruta: 'buenaventura', terminal: 'buenaventura', transportador: 'Carga Pacífico', placa: 'TTQ 205', conductor: 'Jhon Jairo Valencia', cita: hh(0, 14, 0),
      mov: [[hh(-1, 9), 0], [hh(-1, 14, 30), 120], [hh(0, 1, 30), 120], [hh(0, 6, 10), 257], [hh(0, 16, 30), 257], [hh(1, 0, 40), 487]],
      parada: { km: 257, desde: hh(0, 6, 10), hasta: hh(0, 16, 30), titulo: 'Cierre en La Línea', texto: 'Cierre total en el Alto de La Línea (Calarcá–Cajamarca) por un derrumbe. Reapertura estimada a las 4:30 p. m.' },
      hitos: [['Arribo y descargue', hh(-5, 8), 'Terminal de Buenaventura (SPB)'], ['Inspección DIAN', hh(-4, 10), 'Revisión documental'], ['Inspección ICA', hh(-3, 16), 'Zoosanitaria, alimento para animales'], ['Levante', hh(-2, 11)], ['Retiro del contenedor', hh(-1, 9)]] },
    { id: 'C8', ruta: 'cartagena', terminal: 'cartagena', transportador: 'Transportes del Altiplano', placa: 'WHK 913', conductor: 'Luis Fernando Ríos', cita: hh(2, 7, 0),
      mov: [[hh(0, 15), 0], [hh(1, 0, 30), 420], [hh(1, 6), 420], [hh(1, 22, 30), 1007]],
      hitos: [['Arribo y descargue', hh(-3, 6), 'Terminal de Cartagena (SPRC)'], ['Inspección DIAN', hh(-2, 10), 'Revisión documental'], ['Inspección ICA', hh(-2, 15), 'Zoosanitaria, alimento para animales'], ['Levante', hh(0, 9)], ['Retiro del contenedor', hh(0, 15), 'Turno asignado en el terminal']] },
    { id: 'C7', ruta: 'cartagena', terminal: 'cartagena', transportador: 'Logística Costa Norte', placa: 'SXT 517', conductor: 'Por asignar', cita: hh(3, 15, 0),
      mov: [[hh(2, 7), 0], [hh(2, 16), 330], [hh(3, 1), 330], [hh(3, 14), 1007]],
      demoraUsd: 95, inspeccion: 'El ICA tomó muestras para laboratorio. El resultado se espera mañana a las 10:00; sin él no hay levante.',
      hitos: [['Arribo y descargue', hh(-4, 7), 'Terminal de Cartagena (SPRC)'], ['Inspección DIAN', hh(-3, 9), 'Inspección física'], ['Inspección ICA', hh(1, 10), 'Toma de muestras, resultado de laboratorio pendiente'], ['Levante', hh(1, 14)], ['Retiro del contenedor', hh(2, 7)]] },
    { id: 'N3', ruta: 'duitama', planta: 'duitama', transportador: 'Fletes Boyacá', placa: 'SNW 338', conductor: 'Wilson Patiño', cita: hh(0, 13, 30),
      mov: [[hh(0, 6, 15), 0], [hh(0, 12, 50), 209]], hitos: [['Cargue en planta', hh(0, 5), 'Planta de arenas, Duitama'], ['Salida de planta', hh(0, 6, 15)]] },
    { id: 'N1', ruta: 'ibague', planta: 'ibague', transportador: 'Transportes Tolima Express', placa: 'WPN 760', conductor: 'Diana Carolina Ortiz', cita: hh(0, 16, 30),
      mov: [[hh(0, 9, 40), 0], [hh(0, 16), 188]], hitos: [['Cargue en planta', hh(0, 8, 15), 'Maquila, Ibagué'], ['Salida de planta', hh(0, 9, 40)]] },
  ];
  for (const v of C.viajes) {
    v.fuente = C.contenedor(v.id) || C.orden(v.id);
    v.nacional = !!v.planta;
    v.eta = v.mov.at(-1)[0];
    v.retraso = Math.max(0, v.eta - v.cita); // días
    v.hitos = v.hitos.map(([l, t, d]) => ({ l, t, d }));
    if (!v.nacional) { v.arribo = v.hitos[0].t; v.levante = v.hitos.find(h => h.l === 'Levante').t; v.retiro = v.mov[0][0]; }
  }
  C.viaje = id => C.viajes.find(v => v.id === id);
  // Contenedores que siguen en el mar y llegan a puerto en los próximos 10 días
  C.porArribar = () => C.enMar().filter(c => c.eta <= 10).sort((a, b) => a.eta - b.eta);

  // ---------- simulaciones de la presentación (se deshacen con 'reinicio') ----------
  // Cierre de vía simulado: el camión se detiene un poco más adelante de donde va, espera CIERRE_H horas y todo lo que
  // le faltaba del viaje se corre ese tiempo. La nueva hora de llegada la ven también la portada y Logística (C.cargamentos).
  const CIERRE_H = 3;
  const NOMBRE_VIA = { cartagena: 'Cartagena–Cota', buenaventura: 'Buenaventura–Cota', duitama: 'Duitama–Cota', ibague: 'Ibagué–Cota' };
  C.simularCierre = (v, t) => {
    const m = v.mov, e = C.estadoViaje(v, t), total = m.at(-1)[1];
    if (e.fase !== 'carretera') return null;
    const km = Math.min(e.km + 1.5, total - 2);
    if (km <= e.km) return null;
    // hora a la que pasaba por ese kilómetro en el plan vigente
    let desde = null;
    for (let j = 1; j < m.length && desde == null; j++) { const [a, ka] = m[j - 1], [b, kb] = m[j]; if (kb > ka && km >= ka && km <= kb) desde = a + (b - a) * (km - ka) / (kb - ka); }
    if (desde == null) return null;
    const D = CIERRE_H / 24, hasta = desde + D;
    v._orig ??= { mov: m, parada: v.parada, eta: v.eta, retraso: v.retraso };
    v.mov = [...m.filter(p => p[0] < desde), [desde, km], [hasta, km], ...m.filter(p => p[0] > desde).map(([tt, kk]) => [tt + D, kk])];
    v.parada = { km, desde, hasta, simulado: true, titulo: `Cierre en la vía ${NOMBRE_VIA[v.ruta] || 'a Cota'}`,
      texto: `Cierre total por un derrumbe en el km ${G.n(km)} (simulado para la demo). Reapertura estimada ${C.horaDe(hasta)}.` };
    v.eta = v.mov.at(-1)[0];
    v.retraso = Math.max(0, v.eta - v.cita);
    G.emitir?.('cargamento', { id: v.id }); // Andenes corre el turno de ese recibo
    return v.parada;
  };
  // Avisos a la bodega de Cota: id del viaje → hora de la demo (ms) en que se avisó.
  C.avisos = new Map();
  C.avisarBodega = v => {
    const jefe = G.area?.('logistica'), tarde = v.retraso > 1 / 48;
    C.avisos.set(v.id, G.reloj?.ahora?.() ?? G.HOY.getTime());
    G.emitir?.('aviso-bodega', { id: v.id, placa: v.placa, numero: v.fuente.numero || v.fuente.oc, llega: C.ms(v.eta), cita: C.ms(v.cita) });
    G.toast(`Le avisamos a ${jefe ? jefe.persona + ', en la bodega de Cota' : 'la bodega de Cota'}: ${v.placa} llega ${C.horaDe(v.eta)}${tarde ? `, ${G.dec((v.eta - v.cita) * 24)} h después de la cita` : ''}.`);
  };
  G.escuchar?.('reinicio', () => {
    C.avisos.clear();
    for (const v of C.viajes) if (v._orig) { Object.assign(v, v._orig); delete v._orig; }
  });

  // Geometría de las rutas por carretera (vendor/importaciones.js)
  const rutasCache = {};
  const rutaVial = id => {
    if (rutasCache[id]) return rutasCache[id];
    const r = G.rutasCompras?.[id]; if (!r) return null;
    const c = r.c, acum = [0];
    for (let i = 1; i < c.length; i++) acum.push(acum[i - 1] + distAng(c[i - 1], c[i]) * RT);
    const total = acum.at(-1), escala = r.km / total; // km de OSRM
    return (rutasCache[id] = { c, acum: acum.map(a => a * escala), total: r.km });
  };
  const enRuta = (ru, km) => C.punto({ pts: ru.c, acum: ru.acum }, Math.max(0, Math.min(ru.total, km)));
  const tramoVial = (ru, k0, k1) => C.tramoDe({ pts: ru.c, acum: ru.acum, total: ru.total }, k0, k1);
  // km recorrido, velocidad (km/h) y fase de un viaje en el instante t
  C.estadoViaje = (v, t) => {
    const m = v.mov;
    if (t >= v.eta) return { fase: 'bodega', km: m.at(-1)[1], vel: 0 };
    if (t < m[0][0]) {
      if (v.nacional) return { fase: 'planta', km: 0, vel: 0 };
      return { fase: t < v.levante ? 'inspeccion' : 'puerto', km: 0, vel: 0 };
    }
    let i = 1; while (i < m.length - 1 && m[i][0] <= t) i++;
    const [t0, k0] = m[i - 1], [t1, k1] = m[i], f = (t - t0) / ((t1 - t0) || 1e-9), km = k0 + (k1 - k0) * f;
    const base = (k1 - k0) / ((t1 - t0) * 24);
    if (k1 === k0) return { fase: v.parada && t >= v.parada.desde && t < v.parada.hasta ? 'detenido' : 'descanso', km, vel: 0 };
    // velocidad instantánea con una oscilación suave (subidas y bajadas)
    const vel = Math.max(18, Math.min(78, base * 1.25 + Math.sin(t * 900 + km) * 6));
    return { fase: 'carretera', km, vel };
  };

  const ICON_CAMION = (color, s = 2) => {
    const w = 14 * s, h = 30 * s, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const g = cv.getContext('2d'); g.scale(s, s);
    const rr = (x, y, ww, hh2, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + ww, y, x + ww, y + hh2, r); g.arcTo(x + ww, y + hh2, x, y + hh2, r); g.arcTo(x, y + hh2, x, y, r); g.arcTo(x, y, x + ww, y, r); g.closePath(); };
    g.lineWidth = 2.6; g.strokeStyle = '#fff';
    rr(2, 1.5, 10, 7, 2.4); g.stroke(); g.fillStyle = color; g.fill(); // cabina
    rr(1.5, 9.5, 11, 19, 1.4); g.stroke(); g.fillStyle = color; g.fill(); // contenedor
    g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(3.5, 3.4, 7, 2.2);
    g.fillStyle = 'rgba(255,255,255,.35)'; for (let y = 12; y <= 26; y += 3.2) g.fillRect(3, y, 8, 1.1);
    return { width: w, height: h, data: g.getImageData(0, 0, w, h).data };
  };

  G.estilo('importaciones-col', `
    .col{display:grid;grid-template-columns:318px minmax(0,1fr) 392px;gap:14px;min-height:0}
    .col-kpis{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px}
    .col-kpi{background:#fff;border:1px solid var(--linea);border-radius:10px;padding:9px 14px;display:grid;grid-template-columns:auto 1fr;column-gap:10px;align-items:baseline}
    .col-kpi b{font-size:24px;font-weight:600;letter-spacing:-.02em;font-variant-numeric:tabular-nums;grid-row:span 2;line-height:1.1}
    .col-kpi span{font-size:12.5px;color:var(--tinta-2);line-height:1.2}
    .col-kpi small{font-size:11px;color:var(--tinta-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .col-kpi small.alerta-t{color:var(--alerta-t)} .col-kpi small.mal-t{color:var(--mal-t)}
    .col-raiz{grid-template-rows:auto auto minmax(0,1fr)}
    .col>aside{display:flex;flex-direction:column;min-height:0;padding:0;overflow:hidden}
    .col-lista{flex:1;overflow:auto;padding:4px 10px 10px}
    .col-grupo{font-size:11.5px;font-weight:600;color:var(--tinta-2);padding:12px 8px 4px;display:flex;justify-content:space-between}
    .col-grupo span{font-weight:400;color:var(--tinta-3)}
    .col-card{display:grid!important;grid-template-columns:auto minmax(0,1fr) auto;gap:2px 10px;align-items:center;width:100%;padding:9px 10px!important;border-radius:10px;border:1px solid transparent!important;transition:background .15s}
    .col-card:hover{background:var(--hundido)!important}
    .col-card.on{background:var(--verde-suave)!important;border-color:color-mix(in srgb,var(--verde) 40%,transparent)!important}
    .col-card.mal.on{background:rgba(210,70,60,.05)!important;border-color:rgba(210,70,60,.4)!important}
    .col-ico{width:30px;height:30px;border-radius:8px;display:grid;place-items:center;background:var(--panel-2);color:var(--tinta-2);grid-row:span 2}
    .col-ico svg{width:17px;height:17px}
    .col-card.mal .col-ico{background:rgba(210,70,60,.1);color:var(--mal)}
    .col-card b{display:block;font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}
    .col-card small{display:block;font-size:11.5px;color:var(--tinta-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .col-card .der{text-align:right;white-space:nowrap;line-height:1.2;align-self:start;max-width:96px}
    .col-card .der small{font-size:11px;color:var(--tinta-3)}
    .col-card .der b{font-size:13px;color:var(--tinta)}
    .col-card .pie{grid-column:2/-1;display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:5px}
    .col-card .pie small{font-size:11px;color:var(--tinta-3);flex:none}
    .col-card .chip{font-size:11px;padding:1px 8px}
    .col-card .prog{grid-column:2/-1;height:4px;margin-top:6px}
    .col-card.mal .prog i{background:var(--mal)}
    .col-mapa-c{position:relative;border-radius:var(--radio);border:1px solid var(--linea);overflow:hidden;background:#EEF2EF;min-height:0}
    .col-mapa-c .col-mapa{position:absolute;inset:0}
    .col-mapa .maplibregl-ctrl-attrib{font-size:10px;background:rgba(255,255,255,.7)}
    .col-sup{position:absolute;left:14px;right:14px;top:14px;display:flex;gap:10px;align-items:flex-start;pointer-events:none;z-index:2}
    .col-sup>*{pointer-events:auto}
    .col-vivo{display:inline-flex;align-items:center;gap:8px;background:rgba(255,255,255,.92);backdrop-filter:blur(6px);border:1px solid var(--linea);border-radius:999px;padding:6px 12px;font-size:12px;color:var(--tinta-2);font-variant-numeric:tabular-nums}
    .col-vivo b{color:var(--tinta);font-weight:600}
    .col-sup .btn-sec{margin-left:auto;background:rgba(255,255,255,.92)!important}
    .col-mk{display:flex;align-items:center;gap:6px;transform:translateY(0);pointer-events:auto;cursor:default}
    .col-mk i{display:block;width:12px;height:12px;border-radius:50%;background:var(--tinta);border:2.5px solid #fff;box-shadow:0 1px 4px rgba(24,33,28,.35);flex:none}
    .col-mk span{background:rgba(255,255,255,.94);border:1px solid var(--linea);border-radius:7px;padding:2px 7px;font-size:11.5px;font-weight:600;white-space:nowrap;box-shadow:0 1px 4px rgba(24,33,28,.1)}
    .col-mk span em{font-style:normal;font-weight:500;color:var(--tinta-2)}
    .col-mk.cota i{width:16px;height:16px;background:var(--verde);box-shadow:0 0 0 5px rgba(31,107,67,.2),0 1px 4px rgba(24,33,28,.35)}
    .col-mk.cota span{color:var(--verde)}
    .col-mk.planta i{background:#fff;border-color:var(--tinta-2)}
    .col-mk.cierre i{background:var(--mal);animation:imp-late 1.6s ease-in-out infinite}
    .col-mk.cierre span{color:var(--mal-t);border-color:rgba(210,70,60,.4)}
    .col-mk .cnt[hidden]{display:none}
    .col-mk .cnt{display:inline-grid;place-items:center;min-width:18px;height:18px;border-radius:9px;background:var(--tinta);color:#fff;font-size:10.5px;margin-left:5px;padding:0 5px}
    .col-placa{background:var(--tinta);color:#fff;border-radius:6px;padding:2px 7px;font-size:11px;font-weight:600;white-space:nowrap;transform:translateY(-26px);font-variant-numeric:tabular-nums;box-shadow:var(--sombra-alta);pointer-events:none}
    .col-placa.mal{background:var(--mal)}
    .col-aviso{position:absolute;left:14px;bottom:14px;max-width:340px;background:#fff;border:1px solid var(--linea);border-radius:10px;padding:10px 12px;font-size:12px;color:var(--tinta-2);box-shadow:var(--sombra);z-index:3}
    .col-aviso b{display:block;color:var(--tinta);font-size:13px}
    .col-det{overflow:auto!important}
    .col-det-in{padding:18px 20px 20px;display:grid;gap:14px;animation:imp-det .3s ease-out}
    .col-det-in h2{font-size:22px;font-variant-numeric:tabular-nums;margin-top:3px}
    .col-det-in>.cab small{display:flex;align-items:center;gap:8px;font-size:12.5px;color:var(--tinta-2);flex-wrap:wrap}
    .col-alerta{border-radius:10px;padding:10px 12px;font-size:12.5px;line-height:1.45;color:var(--tinta-2);background:rgba(210,70,60,.06);border:1px solid rgba(210,70,60,.3)}
    .col-alerta.alerta{background:rgba(201,138,14,.07);border-color:rgba(201,138,14,.35)}
    .col-alerta b{display:block;color:var(--mal-t);font-size:13px;margin-bottom:1px}
    .col-alerta.alerta b{color:var(--alerta-t)}
    .col-gps{display:grid;grid-template-columns:1fr 1fr;border:1px solid var(--linea);border-radius:10px;overflow:hidden;background:var(--hundido)}
    .col-gps>div{padding:9px 12px;display:grid;gap:1px;min-width:0}
    .col-gps>div:nth-child(odd){border-right:1px solid var(--linea)}
    .col-gps>div:nth-child(n+3){border-top:1px solid var(--linea)}
    .col-gps span{font-size:11px;color:var(--tinta-3)}
    .col-gps b{font-size:15px;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .col-gps b.ok-t{color:var(--ok-t)} .col-gps b.mal-t{color:var(--mal-t)}
    .col-trans{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:12px;color:var(--tinta-2)}
    .col-trans b{color:var(--tinta);font-weight:600}
    .col-hitos{list-style:none;margin:0;padding:0;position:relative}
    .col-hitos li{position:relative;padding:0 0 12px 24px;font-size:12.5px;line-height:1.35}
    .col-hitos li::before{content:'';position:absolute;left:5px;top:13px;bottom:-1px;width:2px;background:var(--linea)}
    .col-hitos li:last-child::before{display:none}
    .col-hitos li.hecho::before{background:var(--verde)}
    .col-hitos li .pt{position:absolute;left:0;top:3px;width:12px;height:12px;border-radius:50%;background:#fff;border:2px solid var(--linea-2);z-index:1}
    .col-hitos li.hecho .pt{background:var(--verde);border-color:var(--verde)}
    .col-hitos li.ahora .pt{border-color:var(--verde);box-shadow:0 0 0 4px rgba(31,107,67,.15)}
    .col-hitos li.mal .pt{border-color:var(--mal);box-shadow:0 0 0 4px rgba(210,70,60,.15)}
    .col-hitos li b{font-weight:600}
    .col-hitos li .t{float:right;color:var(--tinta-2);font-variant-numeric:tabular-nums;font-size:12px}
    .col-hitos li small{display:block;color:var(--tinta-3);font-size:11.5px}
    .col-hitos li .prog{margin-top:5px;height:5px}
    @container (max-width:1460px){.col{grid-template-columns:292px minmax(0,1fr) 360px}.col-kpi b{font-size:21px}}
    @container (max-width:1100px){.col-raiz{grid-template-rows:auto}.col{grid-template-columns:minmax(0,1fr)}.col-mapa-c{height:560px}.col-lista{flex:none;max-height:340px}.col-kpis{grid-template-columns:repeat(3,minmax(0,1fr))}}
    @container (max-width:640px){.col-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.col-sup{flex-wrap:wrap}.col-vivo,.col-herr .btn-sec{white-space:nowrap}.col-aviso{right:14px;bottom:70px}}
  `);

  const ICO = {
    camion: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2 5.5h10v8H2zM12 8.5h3.2l2.8 3v2H12z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><circle cx="5.5" cy="14.5" r="1.6" fill="currentColor"/><circle cx="14.5" cy="14.5" r="1.6" fill="currentColor"/></svg>',
    puerto: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 7h14v8H3z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M6.5 7v8M10 7v8M13.5 7v8" stroke="currentColor" stroke-width="1.2"/></svg>',
    barco: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 12h14l-2 4H5zM6 12V8h8v4M10 8V4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>',
    cono: '<svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true"><path d="M8.6 3h2.8l4.2 13H4.4z" fill="#D2463C"/><path d="M7.4 7.4h5.2M6.2 11.4h7.6" stroke="#fff" stroke-width="1.8"/><path d="M2.5 16.5h15" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    campana: '<svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true"><path d="M5 13.5V9a5 5 0 0 1 10 0v4.5l1.5 1.5h-13zM8.3 17a1.8 1.8 0 0 0 3.4 0" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>',
  };
  G.estilo('importaciones-vivo', `
    .col-herr{margin-left:auto;display:flex;gap:8px}
    .col-sup .col-herr .btn-sec{margin-left:0}
    @container (max-width:640px){.col-herr{margin-left:0}}
    .col-sim{color:var(--mal-t)!important;font-weight:600}
    .col-sim:hover{border-color:rgba(210,70,60,.45)!important}
    .col-sim[disabled]{opacity:.6;cursor:progress}
    .col-pista{position:absolute;left:50%;bottom:34px;transform:translateX(-50%);z-index:2;pointer-events:none;background:rgba(24,33,28,.84);color:#fff;font-size:12px;border-radius:999px;padding:5px 12px;white-space:nowrap;transition:opacity .6s}
    .col-pista.fuera{opacity:0}
    .col-acc,.imp-acc{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
    .col-acc .btn-sec,.imp-acc .btn-sec{font-weight:600}
    .col-acc button[disabled]{color:var(--ok-t)!important;background:var(--verde-suave)!important;border-color:color-mix(in srgb,var(--verde) 30%,transparent)!important;cursor:default}
    .col-acc svg,.imp-acc svg{width:15px;height:15px;flex:none}
    .imp-acc .btn{padding:9px 14px!important;font-size:13px;border-radius:10px}
    .col-mk.cierre.nuevo{animation:col-cae .7s cubic-bezier(.3,1.4,.5,1) both}
    .col-mk.cierre.nuevo i{position:relative}
    .col-mk.cierre.nuevo i::after{content:'';position:absolute;left:50%;top:50%;width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:50%;border:2px solid var(--mal);animation:col-onda 1.6s ease-out 3}
    @keyframes col-cae{from{opacity:0;transform:translateY(-40px)}}
    @keyframes col-onda{0%{transform:scale(1);opacity:.9}100%{transform:scale(5.5);opacity:0}}
    .col-card.recalc .der b{animation:col-recalc .9s ease-in-out 4;color:var(--mal-t)}
    @keyframes col-recalc{50%{background:rgba(210,70,60,.14);border-radius:5px}}
    .imp-globo:has(.imp-sigue:not([hidden])) .imp-eventos{max-width:min(420px,calc(100% - 290px))}
    .imp-sigue{position:absolute;right:14px;bottom:110px;z-index:2;max-width:250px;white-space:nowrap;display:flex!important;align-items:center;gap:9px;background:#fff!important;border:1px solid var(--linea)!important;border-radius:999px;padding:6px 8px 6px 12px!important;box-shadow:var(--sombra);font-size:12.5px;animation:imp-ev .3s ease-out}
    .imp-sigue[hidden]{display:none!important}
    .imp-sigue b{font-weight:600;font-variant-numeric:tabular-nums}
    .imp-sigue u{text-decoration:none;color:var(--tinta-2);font-size:12px;border-left:1px solid var(--linea);padding-left:9px}
    .imp-sigue:hover u{color:var(--tinta)}
    .imp-llego{display:grid;justify-items:center;gap:6px;pointer-events:none}
    .imp-llego i{position:relative;width:18px;height:18px;border-radius:50%;background:var(--verde);border:3px solid #fff;box-shadow:0 2px 8px rgba(24,33,28,.3)}
    .imp-llego i::before,.imp-llego i::after{content:'';position:absolute;left:50%;top:50%;width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%;border:2px solid var(--verde);animation:col-onda 1.5s ease-out infinite}
    .imp-llego i::after{animation-delay:.75s}
    .imp-llego span{background:var(--verde);color:#fff;font-size:12.5px;font-weight:600;border-radius:8px;padding:4px 10px;white-space:nowrap;box-shadow:var(--sombra-alta);animation:imp-ev .35s ease-out}
    @media (prefers-reduced-motion:reduce){.col-mk.cierre.nuevo,.col-mk.cierre.nuevo i::after,.imp-llego i::before,.imp-llego i::after{animation:none!important}}
  `);
  const FASE_TXT = { inspeccion: 'En inspección', puerto: 'En puerto, listo para retiro', planta: 'Cargando en planta', carretera: 'En carretera', descanso: 'Parada de descanso', detenido: 'Detenido por cierre vial', bodega: 'Entregado en Cota' };
  const tonoViaje = (v, e) => e.fase === 'bodega' ? 'ac' : (v.retraso > 1 / 48 || e.fase === 'detenido' || (v.demoraUsd && e.fase === 'inspeccion')) ? 'mal' : 'ok';
  const nombreViaje = v => v.fuente.numero || v.fuente.oc;
  const diasPuerto = (v, t) => Math.max(0, (Math.min(t, v.retiro) - v.arribo));
  const demoraHasta = (v, t) => Math.max(0, Math.min(t, v.retiro) - (v.arribo + LIBRES)); // días cobrados

  const COL = {
    html() {
      return `<div class="imp-raiz col-raiz">${cabecera('col')}
        <div class="col-kpis" id="col-kpis"></div>
        <div class="col">
          <aside class="panel" aria-label="Cargamentos"><div class="col-lista" id="col-lista"></div>
            <p class="imp-nota">Transportadores, placas, conductores, horas y el cierre vial son datos de demostración.</p></aside>
          <section class="col-mapa-c" aria-label="Mapa de Colombia con los cargamentos">
            <div class="col-mapa" id="col-mapa"><div class="imp-cargando"><span class="girando"></span>Cargando el mapa</div></div>
            <div class="col-sup"><span class="col-vivo"><i class="punto"></i>Hora de la demo · <b id="col-reloj">11:20</b></span>
              <span class="col-herr"><button class="btn-sec col-sim" data-col-cierre title="Cierra la vía delante de un camión en movimiento y recalcula su llegada a Cota">${ICO.cono}Simular cierre de vía</button><button class="btn-sec" data-col-todo>Ver todo el país</button></span></div>
            <p class="col-pista" id="col-pista">Toca un camión para ver su contenedor y lo que trae</p>
          </section>
          <aside class="panel col-det" id="col-det" aria-label="Detalle del cargamento" aria-live="polite"></aside>
        </div></div>`;
    },

    async montar(root, ctx) {
      const $ = s => G.$(s, root);
      const st = { sel: null, t: C.ahoraDias(), map: null, listo: false, raf: 0 };
      const timers = [];
      ctx.alSalir(() => { cancelAnimationFrame(st.raf); timers.forEach(clearTimeout); });
      root.addEventListener('error', e => { if (e.target.tagName === 'IMG') e.target.parentElement?.classList.add('roto'); }, true);

      // ---------- lista ----------
      const tarjeta = v => {
        const e = C.estadoViaje(v, st.t), tono = tonoViaje(v, e), f = v.fuente;
        const corta = t => C.horaDe(t).replace(/^hoy /, '');
        const derecha = e.fase === 'bodega' ? `<small>llegó</small><b>${corta(v.eta)}</b>` : `<small>llega</small><b>${corta(v.eta)}</b>`;
        const recalc = st.recalc?.id === v.id && performance.now() < st.recalc.hasta;
        return `<button class="col-card ${tono === 'mal' ? 'mal' : ''} ${v.id === st.sel ? 'on' : ''} ${recalc ? 'recalc' : ''}" data-v="${v.id}" aria-current="${v.id === st.sel}">
          <span class="col-ico">${e.fase === 'inspeccion' || e.fase === 'puerto' ? ICO.puerto : ICO.camion}</span>
          <span><b>${nombreViaje(v)}</b><small>${G.esc(f.prov.corto)} · ${v.nacional ? C.plantas[v.planta].nombre.split(', ')[1] : C.terminales[v.terminal].corto} → Cota</small></span>
          <span class="der">${derecha}</span>
          <span class="prog"><i></i></span>
          <span class="pie"><span class="chip ${tono}">${FASE_TXT[e.fase]}</span><small>cita ${corta(v.cita)}</small></span>
        </button>`;
      };
      const tarjetaMar = c => `<button class="col-card ${c.tarde > 0 ? 'mal' : ''} ${c.id === st.sel ? 'on' : ''}" data-v="${c.id}" aria-current="${c.id === st.sel}">
          <span class="col-ico">${ICO.barco}</span>
          <span><b>${c.numero}</b><small>${G.esc(c.prov.corto)} · llega a ${C.puertos[c.destino].nombre}</small></span>
          <span class="der"><small>arribo</small><b>${C.dia(c.eta)}</b></span>
          <span class="pie"><span class="chip ${c.tarde > 0 ? 'mal' : ''}">${c.tarde > 0 ? `${c.tarde} días de retraso` : 'En el mar'}</span><small>bodega ${C.dia(c.bodega)}</small></span>
        </button>`;
      const lista = () => {
        const vs = C.viajes.map(v => ({ v, e: C.estadoViaje(v, st.t) }));
        const g = (titulo, items, f) => items.length ? `<div class="col-grupo">${titulo}<span>${items.length}</span></div>${items.map(f).join('')}` : '';
        const ruta = vs.filter(x => ['carretera', 'descanso', 'detenido', 'planta'].includes(x.e.fase)).sort((a, b) => a.v.eta - b.v.eta).map(x => x.v);
        const puerto = vs.filter(x => ['inspeccion', 'puerto'].includes(x.e.fase)).map(x => x.v);
        const listos = vs.filter(x => x.e.fase === 'bodega').map(x => x.v);
        G.refrescar($('#col-lista'), g('En carretera o por salir', ruta, tarjeta) + g('En puerto', puerto, tarjeta) + g('Entregados hoy', listos, tarjeta) + g('Por arribar a puerto', C.porArribar(), tarjetaMar));
        vs.forEach(({ v, e }) => { const i = G.$(`[data-v="${v.id}"] .prog i`, $('#col-lista')); if (i) i.style.width = (e.km / v.mov.at(-1)[1] * 100).toFixed(1) + '%'; }); // el avance cambia cada segundo
      };
      const kpis = () => {
        const vs = C.viajes.map(v => ({ v, e: C.estadoViaje(v, st.t) }));
        const pais = vs.filter(x => x.e.fase !== 'bodega'), puerto = vs.filter(x => ['inspeccion', 'puerto'].includes(x.e.fase)), insp = vs.filter(x => x.e.fase === 'inspeccion');
        const carretera = vs.filter(x => ['carretera', 'descanso', 'detenido'].includes(x.e.fase)), detenidos = carretera.filter(x => x.e.fase === 'detenido');
        const finHoy = hh(1, 0), hoy = vs.filter(x => x.v.eta < finHoy), entregados = hoy.filter(x => x.e.fase === 'bodega');
        const k = (b, l, n, cls = '') => `<div class="col-kpi"><b>${b}</b><span>${l}</span><small class="${cls}">${n}</small></div>`;
        $('#col-kpis').innerHTML =
          k(pais.length, 'En el país', `${C.porArribar().length} más por arribar`) +
          k(puerto.length, 'En puerto', puerto.length ? `${G.n(puerto.reduce((s, x) => s + diasPuerto(x.v, st.t), 0))} días acumulados` : 'Ninguno') +
          k(insp.length, 'En inspección', insp.length ? 'ICA con muestras de laboratorio' : 'Ninguno', insp.length ? 'alerta-t' : '') +
          k(carretera.length, 'En carretera', detenidos.length ? `${detenidos.length} ${detenidos.length > 1 ? 'detenidos' : 'detenido'} por cierre vial` : 'Todos en movimiento', detenidos.length ? 'mal-t' : '') +
          k(hoy.length, 'Llegan hoy a Cota', `${entregados.length} ya entregados`);
      };

      // ---------- detalle ----------
      const productos = f => {
        const imp = C.impacto(f);
        const tag = i => i.tipo === 'tarde' ? `<span class="chip mal tag">${i.dias} días con faltante proyectado</span>` : i.tipo === 'cubre' ? `<span class="chip ${i.margen <= 2 ? 'alerta' : 'ok'} tag">Cubre el quiebre del ${C.dia(i.se)}</span>` : `<span class="chip tag">Alcanza ${i.hasta == null ? 'más de 90 días' : 'hasta ' + C.dia(i.hasta)}</span>`;
        return `<div class="imp-sub"><h3>Lo que trae</h3><span>${f.items.length} ${f.items.length === 1 ? 'referencia' : 'referencias'} · ${G.dec(f.kg / 1000)} t</span></div>
          <ul class="imp-items">${imp.map(i => `<li>${foto(i.ref)}<b>${G.esc(i.ref.titulo)}</b><span class="der">${G.n(i.q)}</span><small>${i.ref.unidad} · ${C.dinero(i.q * i.ref.costo, f.prov.moneda)}</small><span></span>${tag(i)}</li>`).join('')}</ul>`;
      };
      const impactoTxt = f => {
        const p = C.impacto(f)[0];
        if (p.tipo === 'cubre') return `<div class="imp-imp"><b>Llega a tiempo para cubrir el quiebre de ${G.esc(p.ref.titulo)}.</b><p>Según la proyección, sin este cargamento se acabaría el ${C.dia(p.se)}; entra a la bodega el ${C.dia(f.bodega)}.</p><a href="#compras/cobertura/${p.ref.sku}">Ver en Días de inventario</a></div>`;
        if (p.tipo === 'tarde') return `<div class="imp-imp mal"><b>${G.esc(p.ref.titulo)}: ${p.dias} días con faltante proyectado.</b><p>Se acaba el ${C.dia(p.desde)} y este cargamento entra a la bodega el ${C.dia(f.bodega)}.</p><a href="#compras/cobertura/${p.ref.sku}">Ver en Días de inventario</a></div>`;
        return `<div class="imp-imp"><b>No pone en riesgo el inventario.</b><p>Según la proyección, ${G.esc(p.ref.titulo)} alcanza ${p.hasta == null ? 'para más de 90 días' : `hasta el ${C.dia(p.hasta)}`} con este cargamento${p.se != null ? `; sin él, hasta el ${C.dia(p.se)}` : ''}.</p><a href="#compras/cobertura/${p.ref.sku}">Ver en Días de inventario</a></div>`;
      };
      const vivoHtml = v => {
        const e = C.estadoViaje(v, st.t), ru = rutaVial(v.ruta);
        const p = ru ? enRuta(ru, e.km).p : C.COTA;
        const tarde = v.retraso > 1 / 48;
        const dif = Math.round((v.eta - v.cita) * 24 * 60);
        const difTxt = Math.abs(dif) < 60 ? `${Math.abs(dif)} min` : `${G.dec(Math.abs(dif) / 60)} h`;
        return `<div class="col-gps">
            <div><span>Posición GPS</span><b>${p[1].toFixed(4)}, ${p[0].toFixed(4)}</b></div>
            <div><span>Velocidad</span><b>${e.fase === 'bodega' ? 'Entregado' : `${G.n(e.vel)} km/h`}</b></div>
            <div><span>Llega a Cota</span><b class="${tarde ? 'mal-t' : 'ok-t'}">${C.horaDe(v.eta)}</b></div>
            <div><span>Cita de recibo</span><b>${C.horaDe(v.cita)}</b></div>
          </div>
          <p class="sutil peq">${G.n(e.km)} de ${G.n(v.mov.at(-1)[1])} km · ${tarde ? `<span class="mal-t">${difTxt} después de la cita</span>` : `<span class="ok-t">${difTxt} antes de la cita</span>`} · señal hace 1 min</p>`;
      };
      const hitosHtml = v => {
        const e = C.estadoViaje(v, st.t);
        const fin = { l: 'Entrega en bodega de Cota', t: v.eta, d: `Cita de recibo ${C.horaDe(v.cita)}` };
        const via = { l: 'Tránsito por carretera', t: v.mov[0][0], d: `${G.n(v.mov.at(-1)[1])} km${v.nacional ? '' : ' hasta Cota'}`, via: true };
        const todos = [...v.hitos, via, fin];
        return `<ol class="col-hitos">${todos.map(h => {
          const hecho = h.via ? e.fase === 'bodega' : st.t >= h.t;
          const ahora = h.via ? ['carretera', 'descanso', 'detenido'].includes(e.fase) : !hecho && todos.find(x => !(x.via ? e.fase === 'bodega' : st.t >= x.t)) === h;
          const mal = ahora && (e.fase === 'detenido' || (v.demoraUsd && h.l === 'Inspección ICA'));
          return `<li class="${hecho ? 'hecho' : ''} ${ahora ? 'ahora' : ''} ${mal ? 'mal' : ''}"><span class="pt"></span><span class="t">${hecho || h.via ? '' : 'est. '}${C.horaDe(h.t)}</span><b>${h.l}</b>${h.d ? `<small>${G.esc(h.d)}</small>` : ''}${h.via && ahora ? `<span class="prog"><i style="width:${(e.km / v.mov.at(-1)[1] * 100).toFixed(1)}%"></i></span>` : ''}</li>`;
        }).join('')}</ol>`;
      };
      const accionesHtml = v => {
        const av = C.avisos.get(v.id);
        return `<button class="btn-sec" data-acc="camion">${ICO.camion}Ver el camión</button>${av
          ? `<button class="btn-sec" disabled>${ICO.campana}Bodega avisada a las ${G.hora(new Date(av).getHours() + new Date(av).getMinutes() / 60)}</button>`
          : `<button class="btn-sec" data-acc="avisar">${ICO.campana}Avisar a la bodega</button>`}`;
      };
      // Tarjeta del camioncito (nucleo.js) con el contenedor, lo que trae y su situación en la vía o en el puerto.
      const mostrarCamion = v => {
        const e = C.estadoViaje(v, st.t), f = v.fuente, total = v.mov.at(-1)[1];
        const icaDemorada = v.inspeccion && e.fase === 'inspeccion';
        const estado = e.fase === 'detenido' ? `${v.parada.titulo}: detenido hasta ${C.horaDe(v.parada.hasta)}`
          : icaDemorada ? 'Inspección ICA: muestras en laboratorio, sin levante todavía'
          : e.fase === 'inspeccion' ? 'En inspección DIAN e ICA'
          : v.retraso > 1 / 48 && e.fase !== 'bodega' ? `${FASE_TXT[e.fase]}, ${G.dec((v.eta - v.cita) * 24)} h después de la cita`
          : FASE_TXT[e.fase];
        const tono = e.fase === 'bodega' ? 'ok' : e.fase === 'detenido' ? 'mal' : icaDemorada || v.retraso > 1 / 48 ? 'alerta' : 'ok';
        G.camion.mostrar({
          placa: v.placa,
          titulo: f.numero ? `Contenedor ${f.numero}` : `${f.oc} · ${f.prov.corto}`,
          sub: `${v.transportador} · ${f.numero ? `40 pies, ${G.dec(f.kg / 1000)} t · ${f.prov.corto}` : `camión nacional, ${G.dec(f.kg / 1000)} t`}`,
          estado, tono, avance: e.km / total,
          origen: v.nacional ? C.plantas[v.planta].corto : `Puerto de ${C.terminales[v.terminal].corto}`, destino: 'Bodega de Cota', eta: C.horaDe(v.eta),
          conductor: v.conductor,
          carga: f.items.map(it => ({ nombre: it.ref.titulo, unidades: `${G.n(it.q)} ${it.ref.unidad}` })),
          acciones: [
            C.avisos.has(v.id) ? { texto: 'Avisar de nuevo a la bodega', fn: () => { C.avisarBodega(v); detalle(); } } : { texto: 'Avisar a la bodega', principal: true, fn: () => { C.avisarBodega(v); detalle(); } },
            { texto: 'Ver en Andenes', principal: C.avisos.has(v.id), fn: () => G.ir('logistica/andenes') },
          ],
        });
      };
      const detalle = () => {
        const v = C.viaje(st.sel), c = C.contenedor(st.sel);
        if (!v && c) { // por arribar
          $('#col-det').innerHTML = `<div class="col-det-in"><div class="cab"><small><span class="cmp-pais">${c.prov.cod}</span>${G.esc(c.prov.nombre)}</small><h2>${c.numero}</h2><span class="chip ${c.tarde > 0 ? 'mal' : 'ok'}">En el mar, arriba a ${C.puertos[c.destino].nombre} el ${C.dia(c.eta)}</span></div>
            ${c.tarde > 0 ? `<div class="col-alerta"><b>${c.tarde} días de retraso frente al plan</b>${G.esc(c.retraso)}</div>` : ''}
            <ol class="col-hitos"><li><span class="pt"></span><span class="t">${C.dia(c.eta)}</span><b>Arribo y descargue</b><small>${C.terminales[c.destino].nombre}</small></li><li><span class="pt"></span><span class="t">${C.dia(c.aduana)}</span><b>Inspección DIAN e ICA, y levante</b>${c.nota ? `<small>${G.esc(c.nota)}</small>` : ''}</li><li><span class="pt"></span><span class="t">${C.dia(c.bodega)}</span><b>Entrega en bodega de Cota</b></li></ol>
            ${impactoTxt(c)}${productos(c)}
            <a class="imp-link" href="#compras/importaciones/${c.id}">Ver su ruta en el mapa internacional</a></div>`;
          return;
        }
        if (!v) return;
        const f = v.fuente, e = C.estadoViaje(v, st.t);
        const alertas = [];
        if (v.parada && st.t < v.parada.hasta) alertas.push(`<div class="col-alerta"><b>${v.parada.titulo}</b>${G.esc(v.parada.texto)} Nueva hora de llegada: ${C.horaDe(v.eta)}, ${G.dec((v.eta - v.cita) * 24)} h después de la cita. Hay que reprogramar el recibo en Cota.</div>`);
        if (v.inspeccion && st.t < v.levante) alertas.push(`<div class="col-alerta alerta"><b>Inspección demorada</b>${G.esc(v.inspeccion)}</div>`);
        if (!v.nacional) {
          const dp = diasPuerto(v, st.t), cobrados = demoraHasta(v, v.retiro);
          if (v.demoraUsd && cobrados > 0) alertas.push(`<div class="col-alerta"><b>Costo por demora del contenedor</b>Lleva ${G.dec(dp)} días en puerto. Los ${LIBRES} días libres vencen ${C.horaDe(v.arribo + LIBRES)}; con el retiro estimado se cobrarían ${G.dec(cobrados)} días, unos USD ${G.n(cobrados * v.demoraUsd)} (${G.pesos(cobrados * v.demoraUsd * C.tasa('USD'))}). Tarifa de demostración.</div>`);
        }
        const enVia = ['carretera', 'descanso', 'detenido', 'bodega'].includes(e.fase);
        $('#col-det').innerHTML = `<div class="col-det-in">
          <div class="cab"><small><span class="cmp-pais">${f.prov.cod}</span>${G.esc(f.prov.nombre)}${f.prov.real ? (f.prov.ilustrativa ? '<span class="cmp-demo">planta ilustrativa</span>' : '') : '<span class="cmp-demo">dato de demo</span>'}</small>
            <h2>${nombreViaje(v)}</h2><span id="col-chip" aria-live="off"><span class="chip ${tonoViaje(v, e)}">${FASE_TXT[e.fase]}</span></span></div>
          ${alertas.join('')}
          <div class="col-trans"><span>Transportador <b>${G.esc(v.transportador)}</b></span><span>Placa <b>${v.placa}</b></span><span>Conductor <b>${G.esc(v.conductor)}</b></span></div>
          <div class="col-acc" id="col-acc">${accionesHtml(v)}</div>
          <div id="col-vivo-det" aria-live="off">${enVia ? vivoHtml(v) : `<div class="col-gps"><div><span>${v.nacional ? 'Sale de planta' : 'Retiro del puerto'}</span><b>${C.horaDe(v.mov[0][0])}</b></div><div><span>${v.nacional ? 'Planta' : 'Días en puerto'}</span><b>${v.nacional ? G.esc(C.plantas[v.planta].nombre.split(', ')[1]) : G.dec(diasPuerto(v, st.t))}</b></div><div><span>Llega a Cota</span><b>${C.horaDe(v.eta)}</b></div><div><span>Cita de recibo</span><b>${C.horaDe(v.cita)}</b></div></div>`}</div>
          <div id="col-hitos" aria-live="off">${hitosHtml(v)}</div>
          ${impactoTxt(f)}
          ${productos(f)}
          ${f.numero ? `<p class="sutil peq">BL ${f.bl} · ${f.naviera} · zarpó de ${C.puertos[f.origen].nombre} el ${C.dia(f.tramos[0].zarpe)}</p>` : `<p class="sutil peq">${f.oc} · proveedor nacional</p>`}
        </div>`;
      };

      // ---------- selección ----------
      let enfocar = () => {}, todoPais = () => {}, pintarMapa = () => {};
      const seleccionar = (id, volar) => {
        st.sel = id;
        G.$$('.col-card', root).forEach(b => { const on = b.dataset.v === id; b.classList.toggle('on', on); b.setAttribute('aria-current', on); });
        detalle(); pintarMapa();
        if (volar) enfocar(id);
      };
      let simularCierre = () => {};
      root.addEventListener('click', e => {
        const b = e.target.closest('[data-v]');
        if (b) { const enMapa = b.closest('svg'); seleccionar(b.dataset.v, true); if (enMapa && C.viaje(b.dataset.v)) mostrarCamion(C.viaje(b.dataset.v)); return; } // al elegir se redibujan los puntos y b sale del mapa
        if (e.target.closest('[data-col-todo]')) todoPais(true);
        if (e.target.closest('[data-col-cierre]')) simularCierre();
        const a = e.target.closest('[data-acc]'), v = C.viaje(st.sel);
        if (a && v) {
          if (a.dataset.acc === 'camion') mostrarCamion(v);
          if (a.dataset.acc === 'avisar') { C.avisarBodega(v); detalle(); }
        }
      });

      // ---------- tiempo en vivo (simulado: 30 s de la demo por cada segundo) ----------
      const reloj = () => { const f = G.masDias(st.t); $('#col-reloj').textContent = `${f.getHours()}:${String(f.getMinutes()).padStart(2, '0')}`; };
      const refrescarTextos = () => {
        kpis(); lista(); reloj();
        const v = C.viaje(st.sel);
        if (v) {
          const e = C.estadoViaje(v, st.t);
          const vivo = $('#col-vivo-det');
          if (vivo && ['carretera', 'descanso', 'detenido', 'bodega'].includes(e.fase)) vivo.innerHTML = vivoHtml(v);
          const ch = $('#col-chip'); if (ch) ch.innerHTML = `<span class="chip ${tonoViaje(v, e)}">${FASE_TXT[e.fase]}</span>`;
          const hi = $('#col-hitos'); if (hi) hi.innerHTML = hitosHtml(v);
        }
      };

      // Simular cierre de vía: el camión elegido (o el que más camino le queda) se detiene delante de un cierre.
      let marcarCierre = () => {};
      simularCierre = () => {
        const mov = C.viajes.map(v => ({ v, e: C.estadoViaje(v, st.t) })).filter(x => x.e.fase === 'carretera');
        if (!mov.length) { G.toast('Ahora no hay camiones en movimiento para simular un cierre.'); return; }
        const falta = x => x.v.mov.at(-1)[1] - x.e.km;
        const x = mov.find(m => m.v.id === st.sel) || mov.sort((a, b) => falta(b) - falta(a))[0];
        const v = x.v, antes = v.eta, p = C.simularCierre(v, st.t);
        if (!p) { G.toast('Ese camión ya está por llegar: elige otro en movimiento.'); return; }
        st.recalc = { id: v.id, hasta: performance.now() + 5000 };
        G.$('#col-pista', root)?.classList.add('fuera');
        seleccionar(v.id, false);
        marcarCierre(v, p);
        refrescarTextos();
        G.toast(`${p.titulo}: ${v.placa} llega ${C.horaDe(v.eta)}, ${G.dec((v.eta - antes) * 24)} h más tarde de lo previsto.`);
      };

      const pedido = G.ruta().split('/')[2];
      const inicial = C.viaje(pedido) || C.porArribar().find(c => c.id === pedido) ? pedido : 'C9';
      kpis(); lista(); seleccionar(inicial, false); reloj();
      timers.push(setTimeout(() => G.$('#col-pista', root)?.classList.add('fuera'), 12000));

      // ---------- mapa ----------
      const mapaEl = $('#col-mapa');
      const fallback = motivo => {
        if (!ctx.vigente()) return;
        if (st.map) { try { st.map.remove(); } catch (e) { /* ya quitado */ } st.map = null; }
        mapaEl.innerHTML = svgColombia() + `<div class="col-aviso"><b>El mapa no cargó</b>${G.esc(motivo)} Los cargamentos, hitos y horas siguen al día.</div>`;
        pintarMapa = () => { const g = G.$('.col-puntos', mapaEl); if (g) G.refrescar(g, puntosColombia()); }; // solo se mueven los camiones
        enfocar = () => {}; todoPais = () => {};
      };
      const W = 600, H = 760, x0 = -79.2, x1 = -66.8, y0 = -4.3, y1 = 12.6;
      const px = ([lo, la]) => [((lo - x0) / (x1 - x0) * W).toFixed(1), ((y1 - la) / (y1 - y0) * H).toFixed(1)];
      const puntosColombia = () => C.viajes.map(v => { const e = C.estadoViaje(v, st.t), ru = rutaVial(v.ruta); const p = ru && e.km > 0 && e.fase !== 'bodega' ? enRuta(ru, e.km).p : null; if (!p) return ''; const [x, y] = px(p), on = v.id === st.sel, m = tonoViaje(v, e) === 'mal';
        return `<g data-v="${v.id}" style="cursor:pointer"><circle cx="${x}" cy="${y}" r="${on ? 11 : 8}" fill="${m ? MAL : VERDE}" opacity=".18"/><circle cx="${x}" cy="${y}" r="5" fill="${m ? MAL : VERDE}" stroke="#fff" stroke-width="2"/></g>`; }).join('');
      const svgColombia = () => {
        const d = pts => pts.map((p, i) => (i ? 'L' : 'M') + px(p).join(' ')).join('');
        const col = (G.geo?.colombia?.features || []).map(f => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).map(p => d(p[0]) + 'Z').join('')).join('');
        const rutas = Object.keys(G.rutasCompras || {}).map(id => `<path d="${d(G.rutasCompras[id].c)}" fill="none" stroke="#18211C" stroke-opacity=".35" stroke-width="1.6"/>`).join('');
        const lugar = (p, t, dest) => { const [x, y] = px(p); return `<circle cx="${x}" cy="${y}" r="${dest ? 6 : 4}" fill="${dest ? VERDE : TINTA}" stroke="#fff" stroke-width="2"/><text x="${+x + 9}" y="${+y + 4}" font-size="13" fill="${TINTA}">${t}</text>`; };
        return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" style="position:absolute;inset:0;width:100%;height:100%" role="img" aria-label="Esquema de Colombia con los cargamentos">
          <path d="${col}" fill="#E3EEE7" stroke="${VERDE}" stroke-opacity=".35" stroke-width=".7"/>${rutas}<g class="col-puntos">${puntosColombia()}</g>
          ${lugar(C.terminales.cartagena.coord, 'Cartagena')}${lugar(C.terminales.buenaventura.coord, 'Buenaventura')}${lugar(C.plantas.duitama.coord, 'Duitama')}${lugar(C.plantas.ibague.coord, 'Ibagué')}${lugar(C.COTA, 'Bodega Cota', true)}</svg>`;
      };

      // rutas por carretera (archivo local, se incrusta en la versión de un solo archivo)
      if (!G.rutasCompras) await G.cargarScript('vendor/importaciones.js').catch(err => console.warn(err));
      if (!ctx.vigente()) return;

      // movimiento en vivo con el reloj único de la demo: ×30 mientras esta vista está abierta, ×1 al salir
      if (!G.reducir && G.reloj?.fijarVelocidad) { G.reloj.fijarVelocidad(30); ctx.alSalir(() => G.reloj.fijarVelocidad(1)); }
      {
        let ultimoTxt = performance.now(); // los textos de este instante ya se pintaron
        const paso = ahora => { // un cuadro cada 90 ms; pedirlos todos ocupa el navegador sin dibujar nada nuevo
          st.t = C.ahoraDias();
          if (!G.reducir) pintarMapa();
          if (ahora - ultimoTxt > 1000) { ultimoTxt = ahora; if (G.reducir) pintarMapa(); refrescarTextos(); }
          setTimeout(() => { if (ctx.vigente()) st.raf = requestAnimationFrame(paso); }, 90);
        };
        st.raf = requestAnimationFrame(paso);
      }
      ctx.alSalir(G.escuchar?.('inventario', () => detalle()));
      ctx.alSalir(G.escuchar?.('reinicio', () => { st.t = C.ahoraDias(); if (!G.reducir) G.reloj.fijarVelocidad(30); refrescarTextos(); detalle(); pintarMapa(); }));

      if (!G.rutasCompras) { fallback('No se pudieron leer las rutas por carretera.'); return; }
      let maplibregl;
      try { maplibregl = await G.lib.maplibre(); }
      catch (e) { console.error(e); fallback('No se pudo descargar la librería del mapa. Revisa la conexión a internet.'); return; }
      if (!ctx.vigente()) return;
      let map;
      const BOX = [[-77.4, 3.6], [-72.8, 10.7]];
      const relleno = () => ({ top: 60, bottom: 30, left: 30, right: 30 });
      try {
        mapaEl.innerHTML = '';
        map = st.map = new maplibregl.Map({ container: mapaEl, style: G.MAPA_ESTILO, bounds: BOX, fitBoundsOptions: { padding: relleno() }, pitch: 0, maxPitch: 75,
          attributionControl: { compact: true }, fadeDuration: 0, canvasContextAttributes: { antialias: true } });
      } catch (e) { console.error(e); fallback('Este navegador no pudo dibujar el mapa (WebGL).'); return; }
      let quitado = false;
      const destruir = () => { if (!quitado) { quitado = true; try { map.remove(); } catch (e) { /* ya quitado */ } st.map = null; } };
      ctx.alSalir(destruir);
      const ro = new ResizeObserver(() => st.map && map.resize()); ro.observe(mapaEl); ctx.alSalir(() => ro.disconnect());
      map.scrollZoom.setWheelZoomRate(1 / 300);
      let teselas = 0, avisado = false;
      const aviso = () => { if (avisado || !ctx.vigente() || !st.map) return; avisado = true; G.$('.col-mapa-c', root).insertAdjacentHTML('beforeend', '<div class="col-aviso"><b>Parte del mapa no cargó</b>Las teselas del mapa base o del relieve no respondieron. Los camiones, hitos y horas siguen al día.</div>'); };
      map.on('data', e => { if (e.dataType === 'source' && e.tile && e.sourceId === 'openmaptiles') teselas++; });
      timers.push(setTimeout(() => { if (st.listo && !teselas) aviso(); }, 8000));
      const listo = await new Promise(ok => {
        const t = setTimeout(() => ok(false), 15000); timers.push(t);
        map.once('load', () => { clearTimeout(t); ok(true); });
        map.on('error', e => { console.warn('mapa:', e?.error?.message || e); if (!st.listo && !(e?.sourceId || e?.tile) && !map.isStyleLoaded()) { clearTimeout(t); ok(false); } });
      });
      if (!ctx.vigente()) return;
      if (!listo) { fallback('El estilo del mapa no respondió a tiempo.'); return; }
      st.listo = true;
      try { G.limpiarEstilo?.(map); } catch (e) { console.warn(e); }

      // relieve, cielo y base clara
      const etiqueta = map.getStyle().layers.find(l => l.type === 'symbol')?.id;
      try {
        const dem = { type: 'raster-dem', tiles: [G.TERRENO], tileSize: 256, encoding: 'terrarium', maxzoom: 12, attribution: 'Relieve: Terrain Tiles (Mapzen, AWS)' };
        map.addSource('col-dem', dem); map.addSource('col-dem-sombra', { ...dem, attribution: undefined });
        map.addLayer({ id: 'col-sombra', type: 'hillshade', source: 'col-dem-sombra', paint: { 'hillshade-exaggeration': 0.4, 'hillshade-shadow-color': '#56645B', 'hillshade-highlight-color': '#FFFFFF', 'hillshade-accent-color': '#7E8A82' } }, etiqueta);
        map.setTerrain({ source: 'col-dem', exaggeration: 1.6 });
        map.setSky({ 'sky-color': '#DCE6EE', 'horizon-color': '#F4F6F3', 'fog-color': '#F4F6F3', 'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.7, 'fog-ground-blend': 0.35, 'atmosphere-blend': 0 });
      } catch (e) { console.warn(e); }
      const pintar = (id, prop, v) => { if (map.getLayer(id)) try { map.setPaintProperty(id, prop, v); } catch (e) { /* sin esa propiedad */ } };
      pintar('background', 'background-color', '#F1F3EF'); pintar('water', 'fill-color', '#D3DEE3'); pintar('park', 'fill-color', '#E4EBE2');
      map.getStyle().layers.forEach(l => {
        if (l.type === 'symbol' && /name/.test(JSON.stringify(l.layout?.['text-field'] || ''))) try { map.setLayoutProperty(l.id, 'text-field', ['coalesce', ['get', 'name:es'], ['get', 'name:latin'], ['get', 'name']]); } catch (e) { /* sin texto */ }
        if (/^(label_village|label_other|highway-shield|road_shield|airport)/.test(l.id)) try { map.setLayoutProperty(l.id, 'visibility', 'none'); } catch (e) { /* nada */ }
      });

      map.addImage('camion-ok', ICON_CAMION(VERDE), { pixelRatio: 2 });
      map.addImage('camion-mal', ICON_CAMION(MAL), { pixelRatio: 2 });
      const fc = f => ({ type: 'FeatureCollection', features: f });
      const linea = (c, p) => ({ type: 'Feature', properties: p, geometry: { type: 'LineString', coordinates: c } });
      map.addSource('col-rutas', { type: 'geojson', data: fc(Object.keys(G.rutasCompras).map(id => linea(rutaVial(id).c, { id }))) });
      map.addSource('col-hecho', { type: 'geojson', data: fc([]) });
      map.addSource('col-camiones', { type: 'geojson', data: fc([]) });
      map.addLayer({ id: 'col-rutas', type: 'line', source: 'col-rutas', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#18211C', 'line-opacity': 0.3, 'line-width': ['interpolate', ['linear'], ['zoom'], 5, 1.4, 11, 3] } }, etiqueta);
      map.addLayer({ id: 'col-sel', type: 'line', source: 'col-rutas', filter: ['==', ['get', 'id'], ''], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#18211C', 'line-opacity': 0.75, 'line-width': ['interpolate', ['linear'], ['zoom'], 5, 1.8, 11, 3.6], 'line-dasharray': [1.5, 1.6] } }, etiqueta);
      map.addLayer({ id: 'col-hecho', type: 'line', source: 'col-hecho', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['case', ['get', 'mal'], MAL, VERDE], 'line-width': ['interpolate', ['linear'], ['zoom'], 5, ['case', ['get', 'sel'], 3.4, 2.2], 11, ['case', ['get', 'sel'], 6, 4]], 'line-opacity': ['case', ['get', 'sel'], 1, 0.7] } }, etiqueta);
      map.addLayer({ id: 'col-camiones', type: 'symbol', source: 'col-camiones', layout: { 'icon-image': ['case', ['get', 'mal'], 'camion-mal', 'camion-ok'], 'icon-rotate': ['get', 'rumbo'], 'icon-rotation-alignment': 'map', 'icon-pitch-alignment': 'map', 'icon-size': ['interpolate', ['linear'], ['zoom'], 5, ['case', ['get', 'sel'], 1.05, 0.85], 11, ['case', ['get', 'sel'], 1.6, 1.3]], 'icon-allow-overlap': true, 'icon-ignore-placement': true, 'symbol-sort-key': ['case', ['get', 'sel'], 2, 1] } });

      // lugares (marcadores HTML): terminales, plantas, bodega y cierre vial
      const marcador = (coord, cls, html, ancla = 'left') => { const el = document.createElement('div'); el.className = 'col-mk ' + cls; el.innerHTML = html; return new maplibregl.Marker({ element: el, anchor: ancla, offset: ancla === 'left' ? [-7, 0] : [7, 0] }).setLngLat(coord).addTo(map); };
      const enPuerto = term => C.viajes.filter(v => v.terminal === term && ['inspeccion', 'puerto'].includes(C.estadoViaje(v, st.t).fase)).length;
      const mkTerm = {};
      for (const [id, tm] of Object.entries(C.terminales)) mkTerm[id] = marcador(tm.coord, 'puerto', `<i></i><span>${tm.corto} <em>${tm.nombre.match(/\((.*)\)/)[1]}</em><b class="cnt" ${enPuerto(id) ? '' : 'hidden'}>${enPuerto(id)}</b></span>`, id === 'buenaventura' ? 'right' : 'left');
      mkTerm.buenaventura.getElement().style.flexDirection = 'row-reverse';
      for (const pl of Object.values(C.plantas)) marcador(pl.coord, 'planta', `<i></i><span>${pl.corto}</span>`);
      marcador(C.COTA, 'cota', `<i></i><span>Bodega Cota</span>`);
      // El cierre real del guion (La Línea); los simulados se marcan aparte.
      const paradaReal = v => v._orig ? v._orig.parada : v.parada;
      const cierre = C.viajes.find(v => paradaReal(v));
      const mkCierre = cierre ? marcador(LA_LINEA, 'cierre', `<i></i><span>Cierre en La Línea</span>`, 'top') : null;
      if (mkCierre) { mkCierre.setOffset([0, -7]); mkCierre.getElement().style.flexDirection = 'column'; }
      const cierresSim = [];
      const ponerCierre = (v, p, nuevo) => {
        const pt = enRuta(rutaVial(v.ruta), p.km);
        const mk = marcador(pt.p, `cierre${nuevo && !G.reducir ? ' nuevo' : ''}`, `<i></i><span>Cierre simulado · km ${G.n(p.km)}</span>`, 'top');
        mk.setOffset([0, -7]); mk.getElement().style.flexDirection = 'column';
        cierresSim.push({ v, p, mk });
        return pt;
      };
      C.viajes.forEach(v => { if (v.parada?.simulado && st.t < v.parada.hasta) ponerCierre(v, v.parada, false); });
      marcarCierre = (v, p) => {
        const pt = ponerCierre(v, p, true);
        const opts = { center: pt.p, zoom: 10.6, pitch: 62, bearing: pt.rumbo };
        G.reducir ? map.jumpTo(opts) : map.flyTo({ ...opts, duration: 2400, curve: 1.3, essential: true });
      };
      const haloEl = document.createElement('div'); haloEl.className = 'imp-halo';
      const halo = new maplibregl.Marker({ element: haloEl }).setLngLat(C.COTA).addTo(map);
      const placaEl = document.createElement('div'); placaEl.className = 'col-placa';
      const placa = new maplibregl.Marker({ element: placaEl, anchor: 'bottom' }).setLngLat(C.COTA).addTo(map);

      pintarMapa = () => {
        if (!st.map) return;
        const hecho = [], camiones = [];
        let selPos = null, selV = null;
        for (const v of C.viajes) {
          const e = C.estadoViaje(v, st.t), ru = rutaVial(v.ruta), sel = v.id === st.sel, mal = tonoViaje(v, e) === 'mal';
          if (e.km > 0) hecho.push(linea(tramoVial(ru, 0, e.km), { sel, mal }));
          if (e.fase === 'bodega') continue;
          const pt = enRuta(ru, Math.max(0.5, e.km));
          const props = { id: v.id, sel, mal, rumbo: pt.rumbo };
          camiones.push({ type: 'Feature', id: C.viajes.indexOf(v), properties: props, geometry: { type: 'Point', coordinates: pt.p } });
          if (sel) { selPos = pt.p; selV = { v, e, mal }; }
        }
        map.getSource('col-hecho').setData(fc(hecho));
        map.getSource('col-camiones').setData(fc(camiones));
        const vSel = C.viaje(st.sel);
        map.setFilter('col-sel', ['==', ['get', 'id'], vSel ? vSel.ruta : '']);
        haloEl.style.display = selPos ? '' : 'none'; placaEl.style.display = selPos ? '' : 'none';
        if (selPos) {
          halo.setLngLat(selPos); placa.setLngLat(selPos);
          haloEl.style.setProperty('--c', selV.mal ? MAL : VERDE);
          placaEl.classList.toggle('mal', selV.mal);
          placaEl.textContent = `${selV.v.placa} · ${['inspeccion', 'puerto'].includes(selV.e.fase) ? 'en puerto' : selV.e.fase === 'planta' ? 'en planta' : `${G.n(selV.e.vel)} km/h`}`;
        }
        for (const id of Object.keys(mkTerm)) { const b = G.$('.cnt', mkTerm[id].getElement()), n = enPuerto(id); b.textContent = n; b.hidden = !n; }
        if (mkCierre) mkCierre.getElement().style.display = st.t < paradaReal(cierre).hasta ? '' : 'none';
        for (const c of cierresSim) c.mk.getElement().style.display = c.v.parada === c.p && st.t < c.p.hasta ? '' : 'none';
      };
      pintarMapa();

      // cámara
      enfocar = id => {
        if (!st.map) return;
        const v = C.viaje(id), c = C.contenedor(id);
        let opts;
        if (v) {
          const e = C.estadoViaje(v, st.t), ru = rutaVial(v.ruta), pt = enRuta(ru, Math.max(0.5, e.km));
          opts = { center: pt.p, zoom: e.km > 0 && e.fase !== 'bodega' ? 9.6 : 10.5, pitch: 62, bearing: e.fase === 'carretera' || e.fase === 'detenido' ? pt.rumbo : -10 };
          if (e.fase === 'bodega') opts.center = C.COTA;
        } else if (c) opts = { center: C.terminales[c.destino].coord, zoom: 9.4, pitch: 50, bearing: -10 };
        if (!opts) return;
        G.reducir ? map.jumpTo(opts) : map.flyTo({ ...opts, duration: 2600, curve: 1.4, essential: true });
      };
      todoPais = animar => { const o = { padding: relleno(), pitch: 38, bearing: -8 }; animar && !G.reducir ? map.fitBounds(BOX, { ...o, duration: 1800 }) : map.fitBounds(BOX, { ...o, duration: 0 }); };

      // resalte al pasar el ratón: un disco bajo el camión (feature-state, sin redibujar la fuente)
      map.addLayer({ id: 'col-camiones-foco', type: 'circle', source: 'col-camiones', paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 5, 13, 11, 24], 'circle-pitch-alignment': 'map',
        'circle-color': ['case', ['get', 'mal'], MAL, VERDE], 'circle-opacity': ['case', ['boolean', ['feature-state', 'hover'], false], 0.24, 0],
        'circle-stroke-color': ['case', ['get', 'mal'], MAL, VERDE], 'circle-stroke-width': ['case', ['boolean', ['feature-state', 'hover'], false], 1.6, 0] } }, 'col-camiones');
      let encima = null;
      const quitarFoco = () => { if (encima != null && st.map) map.setFeatureState({ source: 'col-camiones', id: encima }, { hover: false }); encima = null; };
      const tip = G.tip(G.$('.col-mapa-c', root));
      map.on('mouseenter', 'col-camiones', () => { map.getCanvas().style.cursor = 'pointer'; });
      map.on('mouseleave', 'col-camiones', () => { map.getCanvas().style.cursor = ''; tip.ocultar(); quitarFoco(); });
      map.on('mousemove', 'col-camiones', e => {
        const f = e.features?.[0], v = C.viaje(f?.properties?.id); if (!v) return;
        if (f.id !== encima) { quitarFoco(); encima = f.id; map.setFeatureState({ source: 'col-camiones', id: encima }, { hover: true }); }
        const es = C.estadoViaje(v, st.t);
        tip.mostrar(`<b>${v.placa} · ${nombreViaje(v)}</b>${G.esc(v.fuente.prov.corto)}<br>${FASE_TXT[es.fase]}, llega ${C.horaDe(v.eta)}<br><i>Clic para ver el camión</i>`, e.point.x, e.point.y);
      });
      map.on('click', 'col-camiones', e => {
        const id = e.features?.[0]?.properties?.id, v = C.viaje(id); if (!v) return;
        tip.ocultar(); G.$('#col-pista', root)?.classList.add('fuera');
        seleccionar(id, true); mostrarCamion(v);
      });

      // apertura: el país en 3D y luego la cámara baja hasta el camión elegido
      if (G.reducir) { todoPais(false); if (pedido) enfocar(inicial); }
      else {
        map.easeTo({ pitch: 38, bearing: -8, duration: 1600 });
        timers.push(setTimeout(() => { if (ctx.vigente() && st.map) enfocar(st.sel); }, 2200));
      }
    },
  };

  // ---------- cargamentos para otras áreas (portada, Logística) sin montar esta app ----------
  // donde: 'mar' | 'puerto' | 'inspeccion' | 'carretera' | 'cota'. cota y cita en ms de época (reloj de la demo).
  const DONDE_VIAJE = { inspeccion: 'inspeccion', puerto: 'puerto', planta: 'carretera', carretera: 'carretera', descanso: 'carretera', detenido: 'carretera', bodega: 'cota' };
  const cargamento = (f, t) => {
    const v = C.viaje(f.id), imp = !f.prov.nacional;
    let donde, etapa, cota, cita;
    if (v) {
      const e = C.estadoViaje(v, t);
      donde = DONDE_VIAJE[e.fase]; etapa = FASE_TXT[e.fase]; cota = C.ms(v.eta); cita = C.ms(v.cita);
    } else {
      // contenedores sin tramo nacional detallado: hitos del globo (llegada, levante y bodega a las 15:00)
      const llegaBodega = hh(f.bodega, 15);
      const r = C.recorrido(f, t);
      donde = t >= llegaBodega ? 'cota' : t < f.eta ? 'mar' : t < f.aduana ? 'inspeccion' : t < f.aduana + 0.4 ? 'puerto' : 'carretera';
      etapa = { mar: r.fase === 'transbordo' ? 'Esperando conexión en Kingston' : 'En el mar', inspeccion: 'En inspección DIAN e ICA', puerto: 'En puerto, listo para retiro', carretera: 'En carretera hacia Cota', cota: 'Entregado en Cota' }[donde];
      cota = C.ms(llegaBodega); cita = cota;
    }
    // retraso: llega después de la cita, el contenedor perdió su plan, o la inspección lo tiene detenido con costo
    const enInspeccion = v && v.demoraUsd && donde === 'inspeccion';
    const retrasado = donde !== 'cota' && (v ? v.retraso > 1 / 48 || !!enInspeccion : f.tarde > 0);
    const motivo = v?.parada && v.retraso > 1 / 48 ? v.parada.titulo : enInspeccion ? 'Inspección ICA con muestras de laboratorio' : f.tarde > 0 ? 'Perdió la conexión en Kingston' : null;
    return {
      id: f.id, numero: f.numero || f.oc, tipo: imp ? 'importado' : 'nacional', donde, etapa,
      proveedor: f.prov.nombre, origen: imp ? C.puertos[f.origen].nombre : C.plantas[v?.planta]?.nombre || f.prov.lugar,
      puerto: imp ? C.terminales[f.destino].nombre : null,
      placa: v?.placa || null, transportador: v?.transportador || null, conductor: v?.conductor || null,
      cota, cita, retrasado, motivo: retrasado ? motivo : null,
      carga: f.items.map(it => ({ sku: it.ref.sku, unidades: it.q })),
    };
  };
  // Lista completa: los 10 contenedores importados y los camiones nacionales que ya salieron (las órdenes que
  // siguen en producción no son cargamentos todavía). Se calcula al leerla, con la hora de G.reloj.
  Object.defineProperty(C, 'cargamentos', { enumerable: true, get: () => {
    const t = C.ahoraDias();
    return [...C.contenedores, ...C.viajes.filter(v => v.nacional).map(v => v.fuente)].map(f => cargamento(f, t));
  } });
  // Los que llegan (o ya llegaron) a Cota el día de hoy según el reloj de la demo, en orden de hora.
  C.recibosHoy = () => {
    const hoy = new Date(G.reloj?.ahora?.() ?? G.HOY.getTime()); hoy.setHours(0, 0, 0, 0);
    const ini = hoy.getTime(), fin = ini + 864e5;
    return C.cargamentos.filter(c => c.cota >= ini && c.cota < fin).sort((a, b) => a.cota - b.cota);
  };
  G.escuchar?.('reinicio', () => { C.borrador = null; });

  // ---------- registro: dos vistas en la misma aplicación ----------
  // #compras/importaciones → En Colombia · #compras/importaciones/internacional → globo
  // #compras/importaciones/<id> → la vista donde está hoy ese cargamento (en el mar → Internacional).
  const vistaDe = () => {
    const seg = G.ruta().split('/')[2];
    if (seg === 'internacional') return INT;
    const c = C.contenedor(seg);
    return c && c.eta >= 0 && !C.viaje(seg) ? INT : COL;
  };
  G.registrar('importaciones', {
    html: ctx => vistaDe().html(ctx),
    montar: (root, ctx) => vistaDe().montar(root, ctx),
  });
})();
