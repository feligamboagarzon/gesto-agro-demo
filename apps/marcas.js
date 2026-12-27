//# allFunctionsCalledOnLoad
// Mercadeo y marcas › Mapa de marcas.
// Matriz de crecimiento contra margen: burbujas del tamaño de las ventas con el logo real de cada marca,
// el recorrido de los últimos seis trimestres, la lectura de cuadrantes y la ficha de la marca.
// Este archivo también arma los datos del área (Gesto.mercadeo), que usa apps/calor.js.
(() => {
  'use strict';
  const G = window.Gesto;
  const IMG = 'https://gestoagro.net/img/';

  // =====================================================================================================
  // Datos del área. Ventas por marca y región: inventadas, pero cuadran con G.marcas[].ventas (por fila)
  // y con G.regiones[].ventas (por columna), y las dos suman G.ventasMes.
  // =====================================================================================================

  // Afinidad de cada marca con cada región (1 = como el promedio). Después se ajusta a los totales.
  const AFIN = {
    'brfor-cat': { bogota: 1.25, antioquia: 1.1, caribe: .8, santanderes: .95, eje: 1.05, meta: .7, huila: .65, casanare: .6, caqueta: .5 },
    'tommy-cats': { bogota: .95, antioquia: 1, caribe: 1.15, santanderes: 1.05, eje: 1, meta: 1.05, huila: 1.1, casanare: 1, caqueta: 1.1 },
    'brfor-dog': { bogota: 1.1, antioquia: 1.35, caribe: .85, santanderes: 1, eje: 1.1, meta: .8, huila: .75, casanare: .8, caqueta: .6 },
    'tommy-dog': { bogota: .7, antioquia: .95, caribe: 1.1, santanderes: 1.25, eje: 1.15, meta: 1.6, huila: 1.55, casanare: 1.7, caqueta: 1.8 },
    michiko: { bogota: .95, antioquia: .9, caribe: 1.65, santanderes: 1, eje: .95, meta: .85, huila: .9, casanare: .8, caqueta: .8 },
    'fofi-cat': { bogota: 1.05, antioquia: 1.2, caribe: .9, santanderes: 1, eje: 1.1, meta: .9, huila: .9, casanare: .85, caqueta: .8 },
    'king-cat': { bogota: .9, antioquia: .95, caribe: 1.2, santanderes: 1.2, eje: 1, meta: 1, huila: 1.15, casanare: 1, caqueta: 1 },
    gatissimo: { bogota: .9, antioquia: .9, caribe: 1.1, santanderes: 1, eje: .95, meta: 1.2, huila: 1.1, casanare: 1.3, caqueta: 1.4 },
    'canada-litter': { bogota: 1.5, antioquia: 1, caribe: .6, santanderes: .7, eje: .75, meta: .55, huila: .5, casanare: .5, caqueta: .4 },
    moustache: { bogota: 1.2, antioquia: 1.3, caribe: .7, santanderes: .75, eje: 1.1, meta: .6, huila: .6, casanare: .55, caqueta: .5 },
    artu: { bogota: 1, antioquia: 1.1, caribe: .9, santanderes: .95, eje: 1, meta: 1.1, huila: .9, casanare: .9, caqueta: .9 },
    premio: { bogota: .9, antioquia: 1.45, caribe: .85, santanderes: .95, eje: 1.2, meta: .9, huila: .9, casanare: .85, caqueta: .8 },
  };
  // Crecimiento: sesgo de cada región y casos especiales (puntos porcentuales). Luego se ajusta para que el
  // crecimiento total de cada marca sea exactamente el de G.marcas[].crece.
  const SESGO = { bogota: -1, antioquia: 1, caribe: 4, santanderes: 2, eje: 5, meta: 3, huila: -4, casanare: 2, caqueta: -5 };
  const ESPECIAL = {
    michiko: { caribe: 10, eje: 2 }, 'tommy-dog': { bogota: -8, meta: 6, casanare: 7 }, 'canada-litter': { antioquia: 10 },
    moustache: { antioquia: 9, bogota: 3 }, premio: { antioquia: 13, caribe: -6 }, 'brfor-cat': { eje: 7 }, gatissimo: { caribe: -7 },
    'brfor-dog': { santanderes: 6 },
  };

  // Seis trimestres y hoy (últimos 30 días, que son los valores de G.marcas).
  const TRIM = [
    { id: 'T2 2025', t: 'T2', a: '2025', meses: 'abril a junio de 2025' },
    { id: 'T3 2025', t: 'T3', a: '2025', meses: 'julio a septiembre de 2025' },
    { id: 'T4 2025', t: 'T4', a: '2025', meses: 'octubre a diciembre de 2025' },
    { id: 'T1 2026', t: 'T1', a: '2026', meses: 'enero a marzo de 2026' },
    { id: 'T2 2026', t: 'T2', a: '2026', meses: 'abril a junio de 2026' },
    { id: 'T3 2026', t: 'T3', a: '2026', meses: 'julio a septiembre de 2026' },
    { id: 'Hoy', t: 'Hoy', a: '30 días', meses: 'del 3 de octubre al 1 de noviembre de 2026' },
  ];
  // Crecimiento (c, %) y margen bruto (m, %) por trimestre. El último punto, hoy, sale de G.marcas.
  const HIST = {
    'brfor-cat': { c: [6, 7, 9, 10, 12, 13], m: [35, 35.5, 36, 37, 37.5, 38] },
    'tommy-cats': { c: [13, 12, 11, 10, 10, 9], m: [30, 30, 29.5, 29.5, 29, 29] },
    'brfor-dog': { c: [7, 8, 8, 9, 10, 11], m: [34, 34.5, 35, 35, 35.5, 36] },
    'tommy-dog': { c: [6, 4, 3, 1, -1, -2], m: [29, 28.5, 28, 27, 26.5, 26] },
    michiko: { c: [8, 10, 13, 15, 18, 20], m: [31, 31.5, 32.5, 33.5, 34.5, 35] },
    'fofi-cat': { c: [2, 3, 3, 4, 5, 6], m: [30, 30, 30.5, 31, 31, 31] },
    'king-cat': { c: [8, 7, 7, 6, 5, 4], m: [28, 28, 27.5, 27.5, 27, 27] },
    gatissimo: { c: [3, 1, -1, -2, -4, -5], m: [30, 29.5, 29, 28.5, 28, 28] },
    'canada-litter': { c: [24, 22, 21, 19, 18, 17], m: [31, 31.5, 32, 32.5, 33, 33] },
    moustache: { c: [9, 12, 15, 18, 21, 23], m: [33, 33, 33.5, 34, 34, 34] },
    artu: { c: [5, 4, 4, 3, 3, 2], m: [31, 30.5, 30.5, 30, 30, 30] },
    premio: { c: [4, 1, -2, -5, -8, -10], m: [42, 42, 41.5, 41.5, 41, 41] },
  };

  // Logos que faltan en G.marcas (verificados en gestoagro.net) y fotos reales de empaques por marca.
  const LOGO_EXTRA = { moustache: IMG + 'logo-moustache.webp', artu: IMG + 'logo-artu.webp' };
  const f = (archivo, nombre) => ({ src: IMG + archivo + '.webp', nombre });
  const FOTOS = {
    'brfor-cat': [f('br-for-cats-wild-adults', 'Wild Adults'), f('br-for-cat-vet-urinary', 'Vet Urinary'), f('br-for-cat-adultos-castrados', 'Pure Castrados'), f('alimento-humedo-br-for-cat-wild-salmon', 'Lata Wild Salmón')],
    'tommy-cats': [f('tommy-cat-adulto', 'Adultos'), f('tommy-cat-castrados', 'Castrados'), f('salchichon-tommy-cats-wet-450g', 'Wet Sausage 450 g'), f('arena-sanitaria-tommy-cats-activeted-carbon', 'Arena carbón activado')],
    'brfor-dog': [f('br-for-dog-wild-adults', 'Wild Adults'), f('br-for-dog-wild-puppies', 'Wild Puppies'), f('razas-grandes-y-gigantes', 'Pure Razas Grandes'), f('br-for-dog-softy-mix', 'Softy Mix')],
    'tommy-dog': [f('tommy-dog-adulto-razas-pequenas', 'Adulto razas pequeñas'), f('tommy-dog-cachorro-razas-medianas-y-grandes', 'Cachorro razas medianas')],
    michiko: [f('michiko-adultos', 'Adultos'), f('arena-sanitaria-michiko-tofu-lavender', 'Arena Tofu Lavender'), f('michiko-fillet-tuna', 'Fillet Tuna'), f('michiko-natural-creamy-chicken-and-pineapple', 'Natural Creamy')],
    'fofi-cat': [f('arena-sanitaria-foficat-aroma-manzana-verde', 'Arena Manzana Verde')],
    'king-cat': [f('arena-sanitaria-king-cat-aroma-cafe', 'Arena Café'), f('king-cat-sachet-salmon', 'Sachet Salmon')],
    gatissimo: [],
    'canada-litter': [f('arena-sanitaria-canadalitter-aroma-lavanda', 'Arena Lavanda')],
    moustache: [f('moustache-gatto-umido-bocconcini-con-pollo', 'Bocados con Pollo 415 g')],
    artu: [f('artu-cane-umido-bocconi-con-carne', 'Bocados con Carne')],
    premio: [],
  };
  // Foto por referencia, para la tabla de la ficha.
  const FOTO_SKU = {
    'BRFC-VSEN-15': 'br-for-cat-vet-sensitive', 'BRFC-VSEN-3': 'br-for-cat-vet-sensitive', 'BRFC-VURI-3': 'br-for-cat-vet-urinary',
    'BRFC-WKIT-3': 'br-for-cats-wild-kitten', 'BRFC-WADU-3': 'br-for-cats-wild-adults', 'BRFC-PCAS-10': 'br-for-cat-adultos-castrados',
    'BRFC-WSAL-400': 'alimento-humedo-br-for-cat-wild-salmon', 'BRFD-WADU-4': 'br-for-dog-wild-adults', 'BRFD-WADU-2': 'br-for-dog-wild-adults',
    'BRFD-WPUP-4': 'br-for-dog-wild-puppies', 'BRFD-PRGR-20': 'razas-grandes-y-gigantes', 'TOMC-ADU-7': 'tommy-cat-adulto', 'TOMC-ADU-15': 'tommy-cat-adulto',
    'TOMC-CAS-15': 'tommy-cat-castrados', 'TOMC-CAS-7': 'tommy-cat-castrados', 'TOMD-ADU-15': 'tommy-dog-adulto-razas-pequenas',
    'TOMD-ADU-25': 'tommy-dog-adulto-razas-pequenas', 'TOMD-ADU-7': 'tommy-dog-adulto-razas-pequenas', 'MICH-ADU-8': 'michiko-adultos',
    'MICH-TOFU-25': 'arena-sanitaria-michiko-tofu-lavender', 'FOFI-MAN-10': 'arena-sanitaria-foficat-aroma-manzana-verde',
    'FOFI-MAN-5': 'arena-sanitaria-foficat-aroma-manzana-verde', 'FOFI-MAN-25': 'arena-sanitaria-foficat-aroma-manzana-verde',
    'KING-CAF-45': 'arena-sanitaria-king-cat-aroma-cafe', 'KING-CAF-8': 'arena-sanitaria-king-cat-aroma-cafe', 'KING-CAF-25': 'arena-sanitaria-king-cat-aroma-cafe',
    'CANL-SA-18': 'arena-sanitaria-canadalitter-aroma-lavanda', 'CANL-SA-45': 'arena-sanitaria-canadalitter-aroma-lavanda',
    'MOUS-POL-415': 'moustache-gatto-umido-bocconcini-con-pollo', 'ARTU-CAR-1230': 'artu-cane-umido-bocconi-con-carne',
  };
  // Más referencias reales con su precio al público en CebaPets (2 nov 2026). sku y ventaDia son inventados.
  const REFS_EXTRA = [
    { sku: 'BRFC-WSAL-400', marca: 'brfor-cat', nombre: 'Lata Br For Cat Wild Salmón', pres: '400 g', pvp: 11000, ventaDia: 90 },
    { sku: 'BRFD-WADU-2', marca: 'brfor-dog', nombre: 'Br For Dog Wild Adults', pres: '2 kg', pvp: 78900, ventaDia: 21 },
    { sku: 'TOMC-ADU-15', marca: 'tommy-cats', nombre: 'Tommy Cats Adultos', pres: '15 kg', pvp: 233700, ventaDia: 12 },
    { sku: 'TOMC-CAS-7', marca: 'tommy-cats', nombre: 'Tommy Cats Castrados', pres: '7 kg', pvp: 128600, ventaDia: 18 },
    { sku: 'TOMD-ADU-7', marca: 'tommy-dog', nombre: 'Tommy Dog Adulto Raza Pequeña', pres: '7 kg', pvp: 102400, ventaDia: 22 },
    { sku: 'TOMD-SNK-150', marca: 'tommy-dog', nombre: 'Snack Tommy For Dog', pres: '150 g', pvp: 8300, ventaDia: 95 },
    { sku: 'MICH-CARB-5', marca: 'michiko', nombre: 'Arena Michiko Carbón Activado', pres: '5 kg', pvp: 27200, ventaDia: 85 },
    { sku: 'MICH-VET-4', marca: 'michiko', nombre: 'Michiko Vet pack x 4', pres: '4 sachets', pvp: 9300, ventaDia: 140 },
    { sku: 'FOFI-MAN-5', marca: 'fofi-cat', nombre: 'Arena Fofi Cat Manzana', pres: '5 kg', pvp: 21700, ventaDia: 160 },
    { sku: 'FOFI-MAN-25', marca: 'fofi-cat', nombre: 'Arena Fofi Cat Manzana', pres: '25 kg', pvp: 101400, ventaDia: 22 },
    { sku: 'KING-CAF-8', marca: 'king-cat', nombre: 'Arena King Cat Café', pres: '8 kg', pvp: 24500, ventaDia: 70 },
    { sku: 'KING-CAF-25', marca: 'king-cat', nombre: 'Arena King Cat Café', pres: '25 kg', pvp: 70400, ventaDia: 18 },
    { sku: 'CANL-SA-45', marca: 'canada-litter', nombre: 'Arena Canada Litter sin aroma', pres: '4,5 kg', pvp: 27900, ventaDia: 48 },
  ];
  // Canales. Distribuidores = lo que se vende fuera de Bogotá y la Sabana (la cobertura allá es propia).
  // El resto se reparte con estos pesos: tiendas especializadas, veterinarias, tiendas de barrio, en línea.
  const CANALES = [
    { id: 'dist', nombre: 'Distribuidores', c: '#1F6B43' },
    { id: 'esp', nombre: 'Tiendas especializadas', c: '#4C9A6E' },
    { id: 'vet', nombre: 'Veterinarias', c: '#8DC3A2' },
    { id: 'barrio', nombre: 'Tiendas de barrio', c: '#C4DFCD' },
    { id: 'linea', nombre: 'En línea', c: '#A9B4AD' },
  ];
  const PESOS_CANAL = {
    'brfor-cat': [45, 27, 8, 20], 'tommy-cats': [35, 4, 48, 13], 'brfor-dog': [45, 24, 14, 17], 'tommy-dog': [22, 2, 68, 8],
    michiko: [45, 8, 27, 20], 'fofi-cat': [46, 3, 30, 21], 'king-cat': [30, 0, 58, 12], gatissimo: [26, 0, 64, 10],
    'canada-litter': [58, 5, 7, 30], moustache: [52, 12, 8, 28], artu: [48, 12, 26, 14], premio: [42, 12, 36, 10],
  };
  // Tiendas en línea donde se verificó la marca (docs/investigacion-gesto-agro.md).
  const EN_LINEA = {
    'brfor-cat': 'CebaPets, Agrocampo y Mercado Libre', 'brfor-dog': 'CebaPets y Mercado Libre', michiko: 'CebaPets y Petus',
    'fofi-cat': 'CebaPets y Petus', 'tommy-cats': 'CebaPets', 'tommy-dog': 'CebaPets', 'king-cat': 'CebaPets',
    'canada-litter': 'CebaPets', moustache: 'CebaPets',
  };

  const suma = a => a.reduce((s, v) => s + v, 0);
  // Crecimiento de un grupo: se agrega, no se promedia. 100 × (total actual / total del año anterior − 1).
  const crecer = (vs, gs) => (suma(vs) / suma(vs.map((x, k) => x / (1 + gs[k] / 100))) - 1) * 100;
  // Reparte un total entero según pesos, sin perder unidades por redondeo.
  const repartir = (total, pesos) => {
    const sp = suma(pesos) || 1, crudo = pesos.map(p => total * p / sp), base = crudo.map(Math.floor);
    let falta = total - suma(base);
    crudo.map((v, i) => [v - base[i], i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (falta > 0) { base[i]++; falta--; } });
    return base;
  };

  function construir() {
    const M = G.marcas, R = G.regiones, T = G.ventasMes, rnd = G.rng(20261102);
    // 1. Ajuste proporcional iterativo: la matriz respeta la afinidad y cuadra con los dos totales.
    let X = M.map(m => R.map(r => m.ventas * r.ventas / T * (AFIN[m.id]?.[r.id] ?? 1)));
    for (let it = 0; it < 300; it++) {
      X = X.map((fila, i) => { const s = suma(fila); return fila.map(v => v * M[i].ventas / s); });
      R.forEach((r, j) => { const s = suma(X.map(f => f[j])); X.forEach(f => { f[j] *= r.ventas / s; }); });
    }
    // 2. Redondeo a millones enteros sin romper ninguna suma.
    const v = X.map(f => f.map(Math.floor));
    const faltaF = M.map((m, i) => m.ventas - suma(v[i])), faltaC = R.map((r, j) => r.ventas - suma(v.map(f => f[j])));
    const fr = []; X.forEach((fila, i) => fila.forEach((x, j) => fr.push([x - v[i][j], i, j])));
    fr.sort((a, b) => b[0] - a[0]).forEach(([, i, j]) => { if (faltaF[i] > 0 && faltaC[j] > 0) { v[i][j]++; faltaF[i]--; faltaC[j]--; } });
    M.forEach((_, i) => R.forEach((_, j) => { while (faltaF[i] > 0 && faltaC[j] > 0) { v[i][j]++; faltaF[i]--; faltaC[j]--; } }));
    // 3. Crecimiento por celda; el total de cada marca da exactamente G.marcas[].crece.
    const g = M.map((m, i) => {
      const g0 = R.map(r => m.crece + (SESGO[r.id] ?? 0) + (ESPECIAL[m.id]?.[r.id] ?? 0) + (rnd() - .5) * 5);
      const crecer = c => suma(v[i]) / suma(v[i].map((x, j) => x / (1 + (g0[j] + c) / 100))) - 1;
      let lo = -40, hi = 40;
      for (let k = 0; k < 60; k++) { const mid = (lo + hi) / 2; if (crecer(mid) * 100 > m.crece) hi = mid; else lo = mid; }
      return g0.map(x => Math.round((x + (lo + hi) / 2) * 10) / 10);
    });
    const gReg = R.map((_, j) => crecer(v.map(f => f[j]), g.map(f => f[j])));
    const part = v.map(f => f.map((x, j) => x / R[j].ventas * 100));
    const nac = M.map(m => m.ventas / T * 100);
    // 4. Canales.
    const bog = R.findIndex(r => r.id === 'bogota');
    const canal = M.map((m, i) => {
      const dist = Math.round(100 * (1 - v[i][bog] / m.ventas) * .92);
      const resto = repartir(100 - dist, PESOS_CANAL[m.id] || [1, 1, 1, 1]);
      return [dist, ...resto];
    });
    // 5. Historia: crecimiento, margen y ventas por trimestre (las ventas se devuelven desde hoy con el crecimiento).
    const hist = M.map(m => {
      const h = HIST[m.id] || { c: Array(6).fill(m.crece), m: Array(6).fill(m.margen) }, // marca nueva: sin historia, plana
         c = [...h.c, m.crece], mg = [...h.m, m.margen], ven = new Array(7);
      ven[6] = m.ventas;
      for (let k = 5; k >= 0; k--) ven[k] = ven[k + 1] / Math.pow(1 + c[k + 1] / 100, .25);
      return c.map((x, k) => ({ c: x, m: mg[k], v: ven[k] }));
    });
    const margenProm = suma(M.map(m => m.margen * m.ventas)) / T;
    const crecePort = crecer(M.map(m => m.ventas), M.map(m => m.crece));
    return { M, R, T, v, g, gReg, part, nac, canal, hist, margenProm, crecePort, trim: TRIM, canales: CANALES };
  }

  let cache = null;
  const ME = (G.mercadeo = G.mercadeo || {});
  ME.datos = () => (cache ??= construir());
  ME.crecer = crecer;
  ME.logo = m => m.logo || LOGO_EXTRA[m.id] || null;
  ME.fotos = id => FOTOS[id] || [];
  ME.fotoSku = sku => FOTO_SKU[sku] ? IMG + FOTO_SKU[sku] + '.webp' : null;
  ME.enLinea = id => EN_LINEA[id] || '';
  ME.refs = id => [...G.productos.filter(p => p.marca === id), ...REFS_EXTRA.filter(p => p.marca === id)]
    .map(p => ({ ...p, diaPesos: p.ventaDia * p.pvp })).sort((a, b) => b.diaPesos - a.diaPesos);
  ME.signo = (v, d = 0) => { const r = Math.round(v * 10 ** d) / 10 ** d; return (r > 0 ? '+' : r < 0 ? '−' : '') + G.pct(Math.abs(r), d); };
  ME.iniciales = n => n.replace(/[^A-Za-zÀ-ÿ ]/g, '').split(' ').filter(Boolean).map(p => p[0]).slice(0, 2).join('').toUpperCase();
  // Imagen de marca: logo, si no hay, foto del empaque; si no carga, las iniciales (ver ME.respaldoImg).
  ME.imgMarca = (m, cls = '') => {
    const src = ME.logo(m) || m.foto || (FOTOS[m.id] || [])[0]?.src;
    return `<span class="me-img ${cls}${src ? '' : ' falla'}">${src ? `<img loading="lazy" src="${src}" alt="" ${ME.logo(m) ? '' : 'data-foto'}>` : ''}<span class="me-ini">${ME.iniciales(m.nombre)}</span></span>`;
  };
  // Un solo escucha por vista: si una imagen falla, se muestra la alternativa que va debajo.
  ME.respaldoImg = (root, ctx) => {
    const h = e => { const t = e.target; if (t.tagName === 'IMG') t.parentElement?.classList.add('falla'); };
    root.addEventListener('error', h, true);
    ctx.alSalir(() => root.removeEventListener('error', h, true));
  };
  // Departamentos sin San Andrés (lejos del continente, encogería el mapa) y su región de Gesto Agro.
  ME.departamentos = () => (ME._deptos ??= G.geo.colombia.features
    .filter(ft => ft.properties.nombre !== 'San Andrés y Providencia')
    .map(ft => ({ ft, nombre: ft.properties.nombre, region: G.regionDe(ft.properties.nombre)?.id || null })));
  // Trazos de un mapa de Colombia en una caja w × h. Con d3 usa d3.geoPath; sin d3, una proyección Mercator propia.
  // El contorno no cambia: se calcula una vez por tamaño y sirve para toda la sesión.
  const trazados = {};
  ME.trazos = (w, h, d3) => (trazados[`${w}×${h}${d3 ? ' d3' : ''}`] ??= trazar(w, h, d3));
  const trazar = (w, h, d3) => {
    const dep = ME.departamentos(), fc = { type: 'FeatureCollection', features: dep.map(d => d.ft) };
    if (d3) {
      // d3 espera los anillos exteriores en sentido horario; si un polígono sale "al revés" (área de casi todo el globo), se invierte.
      const girar = poli => d3.geoArea({ type: 'Polygon', coordinates: poli }) > 2 * Math.PI ? poli.map(a => [...a].reverse()) : poli;
      fc.features = fc.features.map(ft => ({ ...ft, geometry: ft.geometry.type === 'Polygon'
        ? { type: 'Polygon', coordinates: girar(ft.geometry.coordinates) }
        : { type: 'MultiPolygon', coordinates: ft.geometry.coordinates.map(girar) } }));
      const pr = d3.geoMercator().fitSize([w, h], fc), p = d3.geoPath(pr);
      return { d: fc.features.map(ft => p(ft)), xy: c => pr(c) };
    }
    const mer = ([lon, lat]) => [lon * Math.PI / 180, -Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360))];
    const anillos = ft => ft.geometry.type === 'Polygon' ? ft.geometry.coordinates : ft.geometry.coordinates.flat();
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    dep.forEach(d => anillos(d.ft).forEach(a => a.forEach(c => { const [x, y] = mer(c); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); })));
    const k = Math.min(w / (x1 - x0), h / (y1 - y0)), ox = (w - k * (x1 - x0)) / 2, oy = (h - k * (y1 - y0)) / 2;
    const xy = c => { const [x, y] = mer(c); return [ox + (x - x0) * k, oy + (y - y0) * k]; };
    return { d: dep.map(d => anillos(d.ft).map(a => 'M' + a.map(c => xy(c).map(n => n.toFixed(1)).join(',')).join('L') + 'Z').join('')), xy };
  };
  // Mezcla de dos colores hex (t de 0 a 1), para escalas sin depender de d3.
  ME.mezcla = (a, b, t) => {
    const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
    const A = p(a), B = p(b), k = Math.max(0, Math.min(1, t));
    return `rgb(${A.map((x, i) => Math.round(x + (B[i] - x) * k)).join(',')})`;
  };
  G.estilo('mercadeo-comun', `
    .me-img{position:relative;display:grid;place-items:center;overflow:hidden;background:#fff}
    .me-img img{width:100%;height:100%;object-fit:contain;display:block}
    .me-img .me-ini{position:absolute;inset:0;display:none;place-items:center;font-weight:600;color:var(--tinta-2);background:var(--panel-2);letter-spacing:.02em}
    .me-img.falla img{display:none}
    .me-img.falla .me-ini{display:grid}
    .chip.info{color:#2A579F;background:rgba(47,98,181,.11)}
  `);

  // =====================================================================================================
  // Vista
  // =====================================================================================================
  const CUAD = {
    invertir: { n: 'Invertir', d: 'Crecen y dejan buen margen', c: '#2E9E5B', chip: 'ok' },
    defender: { n: 'Defender', d: 'Buen margen, pero venden menos', c: '#2F62B5', chip: 'info' },
    cuidar: { n: 'Cuidar el margen', d: 'Venden más, pero dejan poco', c: '#C98A0E', chip: 'alerta' },
    revisar: { n: 'Revisar', d: 'Venden menos y dejan poco', c: '#D2463C', chip: 'mal' },
  };
  const ORDEN_CUAD = ['invertir', 'defender', 'cuidar', 'revisar'];
  const DOM_X = [-15, 28], DOM_Y = [22, 46];
  const CANAL_CORTO = { dist: 'Distribuidores', esp: 'Especializadas', vet: 'Veterinarias', barrio: 'Barrio', linea: 'En línea' };
  // Cómo cambian crecimiento y margen en cada canal frente al total de la marca (puntos porcentuales, inventado):
  // en línea crece más rápido, las veterinarias dejan más margen y la tienda de barrio, menos.
  const CANAL_AJ = { dist: { c: -1, m: -3 }, esp: { c: 3, m: 2 }, vet: { c: 2, m: 4 }, barrio: { c: -3, m: -2 }, linea: { c: 12, m: 1 } };

  G.estilo('marcas', `
    .mm{display:grid;grid-template-columns:minmax(0,1fr) clamp(340px,29cqi,480px);gap:14px;height:100%;min-height:620px}
    .mm-graf{display:flex;flex-direction:column;min-height:0;padding:16px 18px 14px}
    .mm-cab{display:flex;justify-content:space-between;align-items:flex-end;gap:8px 18px;flex-wrap:wrap}
    .mm-cab h2{font-size:19px}
    .mm-cab p{margin-top:2px}
    .mm-ley{display:flex;gap:4px 14px;flex-wrap:wrap;font-size:12px;color:var(--tinta-2)}
    .mm-ley span{display:inline-flex;align-items:center;gap:6px}
    .mm-ley i{width:11px;height:11px;border-radius:50%;border:2.5px solid var(--c);background:#fff}
    .mm-plot{position:relative;flex:1;min-height:250px;margin-top:8px}
    .mm-svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;font-family:var(--fuente)}
    .mm-svg .tick{font-size:11.5px;fill:var(--tinta-3);font-variant-numeric:tabular-nums}
    .mm-svg .eje{font-size:12px;fill:var(--tinta-2)}
    .mm-svg .q-n{font-size:13.5px;font-weight:600}
    .mm-svg .q-d{font-size:11.5px;fill:var(--tinta-3)}
    .mm-svg .ref{font-size:11px;fill:var(--tinta-3)}
    .mm-agua{position:absolute;left:46px;right:16px;top:28px;bottom:40px;display:grid;place-content:center;text-align:center;pointer-events:none;color:rgba(24,33,28,.055);line-height:.9}
    .mm-agua b{font-size:clamp(70px,10cqi,150px);font-weight:600;letter-spacing:-.04em}
    .mm-agua span{font-size:clamp(15px,1.4cqi,22px);font-weight:500;color:rgba(24,33,28,.08);margin-top:8px}
    .mm-rastro{fill:none;stroke:#B9C2BC;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round;opacity:.75;transition:stroke .2s,opacity .2s}
    .mm-rastro.on{stroke:var(--verde);stroke-width:2.6;opacity:1}
    .mm-rastro.hov{stroke:var(--tinta-2);stroke-width:2;opacity:1}
    .mm-punto{fill:#fff;stroke:#B9C2BC;stroke-width:1.4}
    .mm-punto.on{stroke:var(--verde);stroke-width:2}
    .mm-inicio{position:absolute;left:0;top:0;z-index:95;font-size:11px;font-weight:600;color:var(--verde);background:#fff;border:1px solid rgba(31,107,67,.35);border-radius:6px;padding:1px 6px;white-space:nowrap;pointer-events:none}
    .mm-capa{position:absolute;inset:0;pointer-events:none;z-index:1}
    .mm-bola{position:absolute;left:0;top:0;width:0;height:0;pointer-events:none;will-change:transform}
    .mm-bola:focus{outline:none}
    .mm .mm-bola-c{position:absolute;border-radius:50%;background:#fff;border:2.5px solid var(--qc,#B9C2BC);box-shadow:0 1px 2px rgba(24,33,28,.06),0 6px 18px rgba(24,33,28,.10);pointer-events:auto;cursor:pointer;transition:border-color .35s,box-shadow .2s,opacity .25s,transform .55s cubic-bezier(.2,.9,.25,1.15)}
    .mm-bola-c .me-img{position:absolute;inset:5%;border-radius:50%;background:transparent}
    .mm-bola-c .me-img img[data-foto]{object-fit:cover;transform:scale(1.25) translateY(4%)}
    .mm-bola-c .me-ini{font-size:13px;background:#fff}
    .mm-guias{position:absolute;inset:0;width:100%;height:100%;overflow:visible;z-index:1;pointer-events:none}
    .mm-guias path{fill:none;stroke:var(--tinta-3);stroke-width:1}
    .mm-etqs{position:absolute;inset:0;z-index:100;pointer-events:none}
    .mm-etq{position:absolute;left:0;top:0;height:16px;line-height:16px;padding:0 3px;white-space:nowrap;font-size:12px;font-weight:500;color:#3F4A43;text-shadow:0 0 3px #fff,0 0 3px #fff,0 0 2px #fff,0 0 1px #fff;transition:opacity .25s;will-change:transform}
    .mm-etq.on{color:var(--tinta);font-weight:600}
    .mm-etq.tenue{opacity:.25}
    .mm-entrada~.mm-etqs .mm-etq,.mm-entrada .mm-etq{opacity:0}
    .mm-bola:hover .mm-bola-c,.mm .mm-bola-c:focus-visible{box-shadow:0 0 0 4px rgba(31,107,67,.16),0 8px 22px rgba(24,33,28,.14)}
    .mm .mm-bola-c:focus-visible{outline:2px solid var(--ac);outline-offset:3px;border-radius:50%}
    .mm-bola.on .mm-bola-c{box-shadow:0 0 0 5px rgba(31,107,67,.2),0 10px 26px rgba(24,33,28,.16)}
    .mm-bola.tenue .mm-bola-c{opacity:.2}
    .mm-rastro.tenue{opacity:.12}
    .mm-entrada .mm-bola-c{transform:scale(0)}
    .mm-tiempo{display:flex;align-items:center;gap:16px;padding:12px 4px 4px;border-top:1px solid var(--linea);margin-top:6px}
    .mm-play{display:inline-flex!important;align-items:center;gap:8px;height:36px;padding:0 14px 0 11px!important;border-radius:999px;background:var(--verde)!important;color:#fff!important;font-weight:600;font-size:13px;flex:none;transition:filter .15s}
    .mm-play:hover{filter:brightness(1.08)}
    .mm-play svg{width:14px;height:14px}
    .mm-per{flex:none;width:150px;line-height:1.2}
    .mm-per b{display:block;font-size:16px;font-variant-numeric:tabular-nums}
    .mm-per span{font-size:11.5px;color:var(--tinta-3)}
    .mm-pista{position:relative;flex:1;height:44px;margin:0 14px;touch-action:none;cursor:pointer}
    .mm-pista-l{position:absolute;left:0;right:0;top:12px;height:4px;border-radius:2px;background:var(--panel-2)}
    .mm-pista-f{position:absolute;left:0;top:12px;height:4px;border-radius:2px;background:var(--verde)}
    .mm-pista-p{position:absolute;top:14px;width:9px;height:9px;margin:-4.5px 0 0 -4.5px;border-radius:50%;background:#fff;border:2px solid var(--linea-2)}
    .mm-pista-p.pas{border-color:var(--verde)}
    .mm .mm-pista-t{position:absolute;top:24px;transform:translateX(-50%);font-size:11px;color:var(--tinta-3);white-space:nowrap;text-align:center;line-height:1.15;background:none;padding:2px 3px!important}
    .mm-pista-t b{display:block;font-weight:600;color:var(--tinta-2);font-size:11.5px}
    .mm-pista-t.on b{color:var(--verde)}
    .mm-pista-m{position:absolute;top:14px;width:20px;height:20px;margin:-10px 0 0 -10px;border-radius:50%;background:#fff;border:2px solid var(--verde);box-shadow:0 2px 6px rgba(24,33,28,.18);cursor:grab}
    .mm-pista-m:focus-visible{outline:2px solid var(--ac);outline-offset:2px}
    .mm-lectura{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-top:12px}
    .mm .mm-q{cursor:pointer;position:relative;border:1px solid var(--linea);border-radius:10px;padding:10px 12px 11px;background:var(--panel);text-align:left!important;display:flex;flex-direction:column;gap:5px;min-width:0;transition:border-color .2s,background .2s}
    .mm-q::before{content:'';position:absolute;left:-1px;top:10px;bottom:10px;width:3px;border-radius:0 3px 3px 0;background:var(--qc)}
    .mm-q:hover,.mm-q.on{border-color:var(--qc);background:color-mix(in srgb,var(--qc) 4%,#fff)}
    .mm-q-cab{display:flex;align-items:baseline;justify-content:space-between;gap:0 8px;flex-wrap:wrap}
    .mm-q-cab b{font-size:14px;color:color-mix(in srgb,var(--qc) 75%,#000);white-space:nowrap}
    .mm-q-cab span{font-size:11px;color:var(--tinta-3);white-space:nowrap;font-variant-numeric:tabular-nums}
    .mm-q-logos{display:flex;gap:4px;min-height:24px;flex-wrap:wrap}
    .mm-q-logos .me-img{width:24px;height:24px;border-radius:50%;border:1px solid var(--linea)}
    .mm-q-logos .me-img img{padding:2px}
    .mm-q-logos .me-img img[data-foto]{padding:0;object-fit:cover}
    .mm-q-logos .me-ini{font-size:9px}
    .mm-q-p{display:block;font-size:12.5px;color:var(--tinta-2);line-height:1.4}
    .mm-q-p b{color:var(--tinta);font-weight:600}
    .mm-q-vacio{font-size:12px;color:var(--tinta-3)}
    .mm .mm-q .mm-q-mov{display:block;font-size:11.5px;color:var(--tinta-3)}
    .mm-ficha{display:flex;flex-direction:column;gap:12px;overflow:auto;padding:16px 18px;
      background:linear-gradient(#fff 30%,rgba(255,255,255,0)) top/100% 36px no-repeat local,linear-gradient(rgba(255,255,255,0),#fff 70%) bottom/100% 36px no-repeat local,
      radial-gradient(farthest-side at 50% 0,rgba(24,33,28,.13),transparent) top/100% 10px no-repeat scroll,radial-gradient(farthest-side at 50% 100%,rgba(24,33,28,.13),transparent) bottom/100% 10px no-repeat scroll,#fff}
    .mm-ficha>*{flex:none}
    .mm-ficha.cambia>*{animation:mmEntra .45s cubic-bezier(.2,.8,.2,1) both}
    .mm-ficha.cambia>*:nth-child(2){animation-delay:.03s}.mm-ficha.cambia>*:nth-child(3){animation-delay:.06s}.mm-ficha.cambia>*:nth-child(4){animation-delay:.09s}
    .mm-ficha.cambia>*:nth-child(5){animation-delay:.12s}.mm-ficha.cambia>*:nth-child(6){animation-delay:.15s}.mm-ficha.cambia>*:nth-child(7){animation-delay:.18s}
    @keyframes mmEntra{from{opacity:0;transform:translateY(8px)}}
    .mm-f-cab{display:flex;gap:14px;align-items:center}
    .mm-f-cab>div{flex:1;min-width:0}
    .mm .mm-aislar{align-self:flex-start;flex:none;font-size:12px;font-weight:600;color:var(--verde);border:1px solid var(--linea-2);border-radius:8px;padding:5px 10px}
    .mm .mm-aislar:hover{background:var(--panel-2)}
    .mm .mm-aislar[aria-pressed="true"]{background:var(--verde-claro);border-color:rgba(31,107,67,.35)}
    .mm-f-per{font-size:12px;color:var(--tinta-2);margin-bottom:6px;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
    .mm-f-per.atras{color:#7A5307}
    .mm .mm-f-per button{font-size:12px;font-weight:600;color:var(--verde);text-decoration:underline}
    .mm-f-30{font-weight:400;color:var(--tinta-3)}
    .mm-ref-il{display:block;font-size:10.5px;color:var(--tinta-3)}
    .mm-f-logo{width:58px;height:58px;border-radius:14px;border:1px solid var(--linea);flex:none}
    .mm-f-logo img{padding:5px}
    .mm-f-logo img[data-foto]{padding:0;object-fit:cover}
    .mm-f-cab h2{font-size:22px;line-height:1.1}
    .mm-f-cab p{font-size:12.5px;color:var(--tinta-2);margin-top:3px}
    .mm-f-cab .chip{margin-top:6px}
    .mm-f-kpis{display:grid;min-height:62px;grid-template-columns:repeat(3,minmax(0,1fr));border:1px solid var(--linea);border-radius:10px}
    .mm-f-kpis>div{padding:8px 12px;display:grid;gap:0}
    .mm-f-kpis>div+div{border-left:1px solid var(--linea)}
    .mm-f-kpis span{font-size:11.5px;color:var(--tinta-2)}
    .mm-f-kpis b{font-size:19px;font-weight:600;letter-spacing:-.02em;font-variant-numeric:tabular-nums;line-height:1.2}
    .mm-f-kpis small{font-size:11px;color:var(--tinta-3);font-variant-numeric:tabular-nums}
    .mm-f-sec h3{font-size:12.5px;font-weight:600;color:var(--tinta-2);margin-bottom:7px;letter-spacing:0;display:flex;justify-content:space-between;gap:10px}
    .mm-f-sec h3 a{font-weight:600;color:var(--verde)}
    .mm-f-sec h3 a:hover{text-decoration:underline}
    .mm-f-fotos{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
    .mm-f-foto{display:grid;gap:3px;min-width:0}
    .mm-f-foto .me-img{aspect-ratio:1;border-radius:10px;border:1px solid var(--linea);background:#fff}
    .mm-f-foto .me-img img{transition:transform .35s}
    .mm-f-foto:hover .me-img img{transform:scale(1.07)}
    .mm-f-foto .me-ini{font-size:12px;padding:6px;text-align:center}
    .mm-f-foto span.n{font-size:11px;color:var(--tinta-2);line-height:1.25;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .mm-f-sinfoto{grid-column:span 3;display:grid;place-items:center;border:1px dashed var(--linea-2);border-radius:10px;font-size:12px;color:var(--tinta-3);padding:10px;text-align:center}
    .mm-f-refs td,.mm-f-refs th{padding:5px 4px}
    .mm-f-refs th:first-child{width:40px}
    .mm-f-refs .me-img{width:32px;height:32px;border-radius:7px;border:1px solid var(--linea)}
    .mm-f-refs .me-ini{font-size:9px}
    .mm-f-refs{table-layout:fixed}
    .mm-f-refs th{white-space:nowrap;font-size:12px}
    .mm-f-refs th:nth-child(3){width:96px}.mm-f-refs th:nth-child(4){width:64px}
    .mm-f-refs .ref-n{line-height:1.25}
    .mm-f-refs .ref-n span{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .mm-f-refs .ref-n small{display:block;color:var(--tinta-3);font-size:11px}
    .mm-f-refs tr:last-child td{border-bottom:0}
    .mm-f-reg{display:grid;grid-template-columns:84px minmax(0,1fr);gap:16px;align-items:center}
    .mm-f-mapa{width:84px;height:110px}
    .mm-f-mapa path{stroke:#fff;stroke-width:.6}
    .mm-f-barras{display:grid;gap:5px;font-size:12.5px}
    .mm-f-barra{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 8px;align-items:baseline}
    .mm-f-barra .n{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .mm-f-barra .v{font-variant-numeric:tabular-nums;color:var(--tinta-2);font-size:12px}
    .mm-f-barra .v em{font-style:normal;margin-left:6px}
    .mm-f-barra .prog{grid-column:1/-1;height:5px}
    .mm-f-canal{display:flex;height:10px;border-radius:5px;overflow:hidden;gap:2px}
    .mm-f-canal i{display:block;height:100%;background:var(--c)}
    .mm-f-canal-l{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:3px 16px;margin-top:8px;font-size:12px;color:var(--tinta-2)}
    .mm-f-canal-l span{display:flex;align-items:center;gap:6px;white-space:nowrap}
    .mm-f-canal-l i{width:9px;height:9px;border-radius:3px;background:var(--c);flex:none}
    .mm-f-canal-l b{margin-left:auto;font-weight:600;color:var(--tinta);font-variant-numeric:tabular-nums}
    .mm-f-nota{font-size:12px;color:var(--tinta-2);margin-top:9px}
    .mm-aviso{font-size:12px;color:var(--alerta-t);background:rgba(201,138,14,.1);border-radius:8px;padding:6px 10px}
    /* barra: leyenda de cuadrantes y filtro por canal */
    .mm-barra{display:flex;align-items:center;justify-content:space-between;gap:8px 16px;flex-wrap:wrap;margin-top:8px}
    .mm-barra .segm button{padding:4px 10px!important;font-size:12.5px;white-space:nowrap}
    .mm-canal-t{font-size:12px;color:var(--tinta-3)}
    .mm-canales{display:flex;align-items:center;gap:8px}
    /* zoom por arrastre */
    .mm-plot{cursor:crosshair;touch-action:none}
    .mm-sel{position:absolute;z-index:120;border:1.5px dashed var(--verde);background:rgba(31,107,67,.07);border-radius:4px;pointer-events:none}
    .mm-sel span{position:absolute;left:0;top:-22px;font-size:11px;font-weight:600;color:var(--verde);background:#fff;border:1px solid rgba(31,107,67,.3);border-radius:6px;padding:1px 6px;white-space:nowrap}
    .mm-zoom-ayuda{position:absolute;left:50%;top:5px;transform:translateX(-50%);z-index:2;display:flex;align-items:center;gap:6px;font-size:11.5px;color:var(--tinta-3);pointer-events:none;background:rgba(255,255,255,.85);border-radius:6px;padding:2px 6px;transition:opacity .3s}
    .mm-zoom-ayuda svg{width:14px;height:14px}
    .mm-plot.mm-zoom .mm-zoom-ayuda{opacity:0}
    .mm-bola.nulo,.mm-etq.nulo{visibility:hidden}
    .mm .mm-zoom-x{position:absolute;left:50%;top:-2px;translate:-50% 0;z-index:130;display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:600;color:var(--verde);background:#fff;border:1px solid rgba(31,107,67,.35);border-radius:8px;padding:5px 10px;box-shadow:var(--sombra);animation:mmEntra .3s ease-out}
    .mm .mm-zoom-x:hover{background:var(--verde-suave)}
    .mm .mm-zoom-x[hidden]{display:none}
    /* escenario: fantasma de la posición real y flecha hacia la del escenario */
    .mm-fant{position:absolute;left:0;top:0;border-radius:50%;border:2px dashed rgba(24,33,28,.35);background:rgba(255,255,255,.55);pointer-events:none}
    .mm-guias path.mm-flecha{stroke:var(--verde);stroke-width:2;stroke-dasharray:5 4;fill:none}
    .mm-guias marker path{fill:var(--verde);stroke:none}
    .mm-etq .mm-etq-esc{display:inline-block;margin-left:4px;font-size:10px;font-weight:600;color:#fff;background:var(--verde);border-radius:5px;padding:0 4px;line-height:14px;text-shadow:none;vertical-align:1px}
    .mm-esc{border:1px solid rgba(31,107,67,.28);background:linear-gradient(180deg,var(--verde-suave),#fff 70%);border-radius:12px;padding:10px 12px 11px;display:grid;gap:7px;transition:box-shadow .3s}
    .mm-esc h3{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12.5px;font-weight:600;color:var(--verde);letter-spacing:0}
    .mm-esc h3 small{font-weight:400;color:var(--tinta-3);font-size:11.5px;margin-left:6px}
    .mm .mm-esc-x{font-size:11.5px;font-weight:600;color:var(--tinta-2);text-decoration:underline;text-underline-offset:2px}
    .mm .mm-esc-x:disabled{opacity:.4;text-decoration:none;cursor:default}
    .mm .mm-desl{display:grid;grid-template-columns:128px minmax(0,1fr) 84px;align-items:center;gap:10px;font-size:12px;color:var(--tinta-2)}
    .mm-desl b{font-weight:600;color:var(--tinta);font-variant-numeric:tabular-nums;text-align:right;white-space:nowrap}
    .mm .mm-desl input[type=range]{padding:0;border:0;background:none;accent-color:var(--verde);width:100%;height:18px;cursor:pointer}
    .mm-esc-r{font-size:12px;color:var(--tinta-2);line-height:1.4;min-height:34px}
    .mm-esc-r b{color:var(--tinta);font-weight:600}
    .mm-esc.vivo{box-shadow:0 0 0 3px rgba(31,107,67,.14)}
    @container (max-width:1360px){.mm-lectura .mm-q-p{font-size:12px}.mm-per{width:128px}}
    @container (max-width:1000px){.mm{grid-template-columns:minmax(0,1fr);height:auto}.mm-plot{min-height:420px;touch-action:pan-y}.mm-lectura{grid-template-columns:repeat(2,minmax(0,1fr))}}
    @container (max-width:640px){.mm-canales{flex-wrap:wrap}.mm-canales .segm{flex-wrap:wrap}.mm-tiempo{flex-wrap:wrap}.mm-pista{flex:1 0 calc(100% - 48px);margin:0 24px}.mm-zoom-ayuda{left:auto;right:0;transform:none;max-width:60%}.mm-f-canal-l{grid-template-columns:minmax(0,1fr)}
      .mm .mm-desl{grid-template-columns:minmax(0,1fr) auto}.mm .mm-desl input[type=range]{grid-area:2/1/3/3;height:24px}}
    @media (max-height:1000px){.mm-f-refs tr:nth-child(4){display:none}}
    @media (max-height:860px){.mm-f-foto span.n{display:none}.mm-f-kpis small{font-size:10.5px}.mm-f-kpis b{font-size:18px}.mm-ficha{gap:11px;padding:15px 16px}.mm-q{gap:3px;padding:8px 11px 9px}.mm-q-logos{min-height:20px}.mm-q-logos .me-img{width:20px;height:20px}}
  `);

  G.registrar('marcas', {
    html: () => `<div class="mm">
      <section class="panel mm-graf" aria-labelledby="mm-tit">
        <div class="mm-cab">
          <div><h2 id="mm-tit" data-foco tabindex="-1" aria-level="1">Mapa de marcas</h2>
            <p class="sutil peq">Crecimiento frente al año anterior contra margen bruto. <span id="mm-sub-v">El tamaño de cada burbuja son las ventas del mes.</span></p></div>
          ${G.reporte?.boton('marcas', 'Generar reporte') || ''}
        </div>
        <div class="mm-barra">
          <div class="mm-ley" aria-hidden="true">${ORDEN_CUAD.map(k => `<span style="--c:${CUAD[k].c}"><i></i>${CUAD[k].n}</span>`).join('')}</div>
          <div class="mm-canales"><span class="mm-canal-t">Canal</span><div class="segm" role="group" aria-label="Filtrar por canal" id="mm-canal">${[['todos', 'Todos'], ...CANALES.map(c => [c.id, CANAL_CORTO[c.id]])].map(([id, n], k) => `<button type="button" data-canal="${id}" class="${k ? '' : 'on'}" aria-pressed="${!k}">${n}</button>`).join('')}</div></div>
        </div>
        <div class="mm-plot" id="mm-plot">
          <span class="mm-zoom-ayuda" aria-hidden="true"><svg viewBox="0 0 16 16"><circle cx="7" cy="7" r="4.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="m10.5 10.5 3.5 3.5M5 7h4M7 5v4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>Arrastra sobre el gráfico para acercar una zona</span>
          <button type="button" class="mm-zoom-x" id="mm-zoom-x" hidden><svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><path d="M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>Ver todo</button>
          <div class="mm-sel" id="mm-sel" hidden><span></span></div>
          <div class="mm-agua" aria-hidden="true"><b id="mm-agua-t"></b><span id="mm-agua-s"></span></div>
          <svg class="mm-svg" id="mm-svg" role="img" aria-label="Marcas por crecimiento y margen"></svg>
          <div class="mm-capa" id="mm-capa"></div>
        </div>
        <div class="mm-tiempo">
          <button class="mm-play" id="mm-play" type="button"></button>
          <div class="mm-per" aria-live="polite"><b id="mm-per-t"></b><span id="mm-per-s"></span></div>
          <div class="mm-pista" id="mm-pista">
            <div class="mm-pista-l"></div><div class="mm-pista-f" id="mm-pista-f"></div>
            ${TRIM.map((q, k) => `<i class="mm-pista-p" data-k="${k}" style="left:${k / 6 * 100}%"></i><button type="button" class="mm-pista-t" data-k="${k}" style="left:${k / 6 * 100}%" tabindex="-1"><b>${q.t}</b>${q.a}</button>`).join('')}
            <div class="mm-pista-m" id="mm-pista-m" role="slider" tabindex="0" aria-label="Periodo" aria-valuemin="0" aria-valuemax="6"></div>
          </div>
        </div>
        <div class="mm-lectura" id="mm-lectura"></div>
      </section>
      <aside class="panel mm-ficha" id="mm-ficha" aria-live="polite" aria-label="Ficha de la marca"></aside>
    </div>`,

    async montar(root, ctx) {
      const ME = G.mercadeo, D = ME.datos(), M = D.M;
      ME.respaldoImg(root, ctx);
      const $ = s => G.$(s, root);
      const plot = $('#mm-plot'), svg = $('#mm-svg'), capa = $('#mm-capa');
      // Ruta: #mercadeo/marcas/<marca>/<periodo>, p. ej. #mercadeo/marcas/michiko/t3-2026
      const partes = G.ruta().split('/');
      const slug = q => q.id.toLowerCase().replace(' ', '-');
      let elegida = Math.max(0, M.findIndex(m => m.id === (partes[2] || 'michiko')));
      const perPedido = TRIM.findIndex(q => slug(q) === partes[3]);
      let t = perPedido >= 0 ? perPedido : G.reducir ? 6 : 0;
      let periodo = -1, hover = -1, cuadHover = null, cuadFijo = null, aislada = false, d3 = null, sinD3 = false;
      let tocado = perPedido >= 0; // si el usuario ya movió el tiempo, la animación de entrada no lo pisa
      let FULL = { x0: DOM_X[0], x1: DOM_X[1], y0: DOM_Y[0], y1: DOM_Y[1] }; // encuadre completo (se amplía si un canal o un escenario lo pide)
      let dom = { ...FULL }, acercado = false; // zona visible del gráfico · true si el usuario acercó una zona
      const suave = u => u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;

      // ---------- lo que se ve: canal elegido y escenario por marca, con transición suave ----------
      let canal = 'todos';
      const esc = M.map(() => ({ precio: 0, inv: 0 })); // precio: % de cambio al canal · inv: inversión comercial, % de las ventas
      const hayEsc = i => !!(esc[i].precio || esc[i].inv);
      const ruido = (i, k, s) => G.rng(1000 + i * 37 + k * 11 + s)() - .5;
      const histCanal = i => {
        if (canal === 'todos') return D.hist[i];
        const k = D.canales.findIndex(c => c.id === canal), share = D.canal[i][k] / 100, aj = CANAL_AJ[canal];
        const dc = aj.c + ruido(i, k, 1) * 6, dm = aj.m + ruido(i, k, 2) * 3;
        return D.hist[i].map(h => ({ c: h.c + dc, m: h.m + dm, v: h.v * share }));
      };
      // Escenario sobre "hoy". El precio mueve el volumen con una elasticidad (más baja en las marcas premium) y sube o baja
      // el margen; la inversión comercial (exhibición y descuentos) empuja las ventas y se descuenta del margen bruto.
      const conEsc = (i, h) => {
        if (!hayEsc(i)) return h;
        const pr = esc[i].precio / 100, el = M[i].margen >= 33 ? -0.9 : -1.6;
        const f = (1 + pr) * Math.pow(1 + pr, el) * (1 + 0.045 * Math.sqrt(esc[i].inv));
        return { v: h.v * f, c: ((1 + h.c / 100) * f - 1) * 100, m: (1 - (1 - h.m / 100) / (1 + pr)) * 100 - esc[i].inv };
      };
      const objetivo = i => { const h = histCanal(i); return [...h.slice(0, 6), conEsc(i, h[6])]; };
      const vmaxBase = () => Math.max(...M.flatMap((_, i) => histCanal(i).map(h => h.v))) || 1;
      let hs = M.map((_, i) => objetivo(i)), vmaxD = vmaxBase(), rafT = 0;
      function transitar(dur = 700) {
        cancelAnimationFrame(rafT);
        const desde = hs, hasta = M.map((_, i) => objetivo(i)), v0 = vmaxD, v1 = vmaxBase();
        if (G.reducir || !dur) { hs = hasta; vmaxD = v1; dibujar(); return; }
        const ini = performance.now();
        const paso = ahora => {
          const u = Math.min(1, (ahora - ini) / dur), e = suave(u), mez = (a, b) => a + (b - a) * e;
          hs = desde.map((a, i) => a.map((h, k) => ({ c: mez(h.c, hasta[i][k].c), m: mez(h.m, hasta[i][k].m), v: mez(h.v, hasta[i][k].v) })));
          vmaxD = mez(v0, v1);
          dibujar();
          if (u < 1) rafT = requestAnimationFrame(paso);
        };
        rafT = requestAnimationFrame(paso);
      }
      const cuad = (c, m) => m >= D.margenProm ? (c >= 0 ? 'invertir' : 'defender') : (c >= 0 ? 'cuidar' : 'revisar');

      // ---------- posición de cada marca en un instante t (0 a 6), con curva suave entre trimestres ----------
      const cr = (a, b, c, d, u) => .5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (-a + 3 * b - 3 * c + d) * u * u * u);
      const en = (h, s) => {
        s = Math.max(0, Math.min(6, s));
        const k = Math.min(5, Math.floor(s)), u = s - k, P = j => h[Math.max(0, Math.min(6, j))];
        return { c: cr(P(k - 1).c, P(k).c, P(k + 1).c, P(k + 2).c, u), m: cr(P(k - 1).m, P(k).m, P(k + 1).m, P(k + 2).m, u), v: P(k).v + (P(k + 1).v - P(k).v) * u };
      };

      // ---------- escalas y ejes ----------
      const MG = { l: 46, r: 16, t: 28, b: 40 };
      let W = 0, H = 0, rMax = 40, obst = [];
      const x = c => MG.l + (c - dom.x0) / (dom.x1 - dom.x0) * (W - MG.l - MG.r);
      const y = m => MG.t + (1 - (m - dom.y0) / (dom.y1 - dom.y0)) * (H - MG.t - MG.b);
      const cDe = px => dom.x0 + (px - MG.l) / (W - MG.l - MG.r) * (dom.x1 - dom.x0);
      const mDe = py => dom.y0 + (1 - (py - MG.t) / (H - MG.t - MG.b)) * (dom.y1 - dom.y0);
      const radio = v => rMax * Math.sqrt(Math.max(0, v) / vmaxD);
      const zoomActivo = () => acercado;
      // Encuadre que deja ver todas las burbujas del canal y de los escenarios (en números redondos, para que no tiemble).
      const encuadre = () => {
        const hh = M.flatMap((_, i) => objetivo(i)).filter(h => h.v >= 1), cs = hh.map(h => h.c), ms = hh.map(h => h.m);
        return { x0: Math.min(DOM_X[0], Math.floor((Math.min(...cs) - 3) / 2) * 2), x1: Math.max(DOM_X[1], Math.ceil((Math.max(...cs) + 4) / 2) * 2),
          y0: Math.min(DOM_Y[0], Math.floor(Math.min(...ms) - 2)), y1: Math.max(DOM_Y[1], Math.ceil(Math.max(...ms) + 2)) };
      };
      const reencuadrar = () => {
        const f = encuadre(), igual = ['x0', 'x1', 'y0', 'y1'].every(k => f[k] === FULL[k]);
        FULL = f;
        if (!igual && !acercado) irDominio(f, 700, 'encuadre');
      };

      function ejes() {
        W = plot.clientWidth; H = plot.clientHeight;
        rMax = Math.max(26, Math.min(W - MG.l - MG.r, H - MG.t - MG.b) * .135);
        const L = x(dom.x0), R = x(dom.x1), T = y(dom.y1), B = y(dom.y0);
        const dentroX = v => v >= L - .5 && v <= R + .5, dentroY = v => v >= T - .5 && v <= B + .5;
        const x0 = Math.max(L, Math.min(R, x(0))), yM = Math.max(T, Math.min(B, y(D.margenProm))), xP = x(D.crecePort);
        // Marcas de los ejes: el paso se ajusta a la zona visible (al acercar aparecen más finas) y, a lo ancho, deja 44 px por cifra.
        const paso = (span, ops, ancho = Infinity) => ops.find(q => span / q <= Math.min(9, ancho / 44)) || ops[ops.length - 1];
        const px = paso(dom.x1 - dom.x0, [1, 2, 5, 10], R - L), py = paso(dom.y1 - dom.y0, [1, 2, 4, 5]);
        const xs = []; for (let c = Math.ceil(dom.x0 / px - 1e-9) * px; c <= dom.x1 + 1e-9; c += px) xs.push(c);
        const ys = []; for (let m = Math.ceil(dom.y0 / py - 1e-9) * py; m <= dom.y1 + 1e-9; m += py) ys.push(m);
        const fondo = (k, x1, y1, x2, y2) => `<rect x="${x1}" y="${y1}" width="${Math.max(0, x2 - x1)}" height="${Math.max(0, y2 - y1)}" fill="${CUAD[k].c}" opacity=".045"/>`;
        // Nombre de cada cuadrante en su esquina, si se ve una porción suficiente.
        const cabe = { invertir: [R - x0, yM - T], defender: [x0 - L, yM - T], cuidar: [R - x0, B - yM], revisar: [x0 - L, B - yM] };
        const ve = k => cabe[k][0] > 170 && cabe[k][1] > 52;
        const zoom = zoomActivo();
        plot.classList.toggle('mm-zoom', zoom);
        capa.style.clipPath = zoom ? `inset(${T - 2}px ${W - R}px ${H - B - 2}px ${L}px)` : '';
        const etq = (k, xx, yy, ancla, abajo) => `<text class="q-n" x="${xx}" y="${yy}" text-anchor="${ancla}" fill="${CUAD[k].c}">${CUAD[k].n}</text><text class="q-d" x="${xx}" y="${yy + (abajo ? -17 : 16)}" text-anchor="${ancla}">${CUAD[k].d}</text>`;
        svg.innerHTML = `
          ${fondo('invertir', x0, T, R, yM)}${fondo('defender', L, T, x0, yM)}${fondo('cuidar', x0, yM, R, B)}${fondo('revisar', L, yM, x0, B)}
          ${xs.map(c => `<line x1="${x(c)}" x2="${x(c)}" y1="${T}" y2="${B}" stroke="rgba(24,33,28,.06)"/><text class="tick" x="${x(c)}" y="${B + 17}" text-anchor="middle">${ME.signo(c)}</text>`).join('')}
          ${ys.map(m => `<line x1="${L}" x2="${R}" y1="${y(m)}" y2="${y(m)}" stroke="rgba(24,33,28,.06)"/><text class="tick" x="${L - 8}" y="${y(m) + 4}" text-anchor="end">${G.pct(m, py < 1 ? 1 : 0)}</text>`).join('')}
          ${dentroX(x(0)) ? `<line x1="${x0}" x2="${x0}" y1="${T}" y2="${B}" stroke="rgba(24,33,28,.32)"/>` : ''}
          ${dentroY(y(D.margenProm)) ? `<line x1="${L}" x2="${R}" y1="${yM}" y2="${yM}" stroke="rgba(24,33,28,.32)" stroke-dasharray="4 4"/><text class="ref" x="${L + 8}" y="${yM - 6}">Margen del portafolio, ${G.pct(D.margenProm)}</text>` : ''}
          ${dentroX(xP) ? `<line x1="${xP}" x2="${xP}" y1="${T}" y2="${B}" stroke="rgba(31,107,67,.35)" stroke-dasharray="2 4"/><text class="ref" x="${xP + 5}" y="${B - 6}">Portafolio ${ME.signo(D.crecePort, 1)}</text>` : ''}
          ${ve('invertir') ? etq('invertir', R - 8, T + 18, 'end') : ''}${ve('defender') ? etq('defender', L + 8, T + 18, 'start') : ''}
          ${ve('cuidar') ? etq('cuidar', R - 8, B - 10, 'end', true) : ''}${ve('revisar') ? etq('revisar', L + 8, B - 10, 'start', true) : ''}
          <text class="eje" x="${R}" y="${H - 4}" text-anchor="end">Crecimiento frente al mismo periodo del año anterior</text>
          <text class="eje" x="${L - 40}" y="${T - 12}">Margen bruto</text>
          <clipPath id="mm-clip"><rect x="${L}" y="${T - 2}" width="${R - L}" height="${B - T + 4}"/></clipPath>
          <g ${zoom ? 'clip-path="url(#mm-clip)"' : ''}><g id="mm-rastros"></g><g id="mm-puntos"></g></g>`;
        rastros = M.map((_, i) => { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('class', 'mm-rastro'); p.dataset.i = i; svg.querySelector('#mm-rastros').appendChild(p); return p; });
        puntos = svg.querySelector('#mm-puntos');
        // Textos fijos del gráfico que las etiquetas de las marcas deben evitar.
        obst = G.$$('.q-n,.q-d,.ref', svg).map(e => { const b = e.getBBox(); return { x: b.x - 2, y: b.y - 1, w: b.width + 4, h: b.height + 2 }; });
        anchos = etqs.map(e => e.offsetWidth || 60);
      }
      let rastros = [], puntos = null, anchos = [];

      // ---------- burbujas (HTML encima del SVG: logos reales con <img> y alternativa) y etiquetas en una capa superior ----------
      const orden = M.map((_, i) => i).sort((a, b) => M[b].ventas - M[a].ventas);
      capa.innerHTML = `<svg class="mm-guias" aria-hidden="true"><defs><marker id="mm-punta" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z"/></marker></defs><path id="mm-guias-p" d=""/><g id="mm-flechas"></g></svg><span class="mm-inicio" id="mm-inicio" hidden>${TRIM[0].id}</span>`
        + M.map((_, i) => `<div class="mm-fant" data-i="${i}" hidden style="z-index:5"></div>`).join('')
        + orden.map((i, k) => `<div class="mm-bola" data-i="${i}" style="z-index:${10 + k}">
        <button type="button" class="mm-bola-c" data-i="${i}" aria-label="${G.esc(M[i].nombre)}" style="transition-delay:${G.reducir ? 0 : 80 + k * 55}ms">${ME.imgMarca(M[i])}</button></div>`).join('')
        + `<div class="mm-etqs" aria-hidden="true">${M.map((m, i) => `<span class="mm-etq" data-i="${i}">${G.esc(m.nombre)}</span>`).join('')}</div>`;
      const bolas = []; G.$$('.mm-bola', capa).forEach(b => { bolas[+b.dataset.i] = b; });
      const etqs = G.$$('.mm-etq', capa), fants = G.$$('.mm-fant', capa);

      // ---------- etiquetas sin choques: cada nombre busca el lugar libre más cercano; si no hay, se aleja con una línea guía ----------
      const ET_H = 16, prevEt = [], pos = [];
      const solape = (x1, y1, w1, h1, o) => Math.max(0, Math.min(x1 + w1, o.x + o.w) - Math.max(x1, o.x)) * Math.max(0, Math.min(y1 + h1, o.y + o.h) - Math.max(y1, o.y));
      function etiquetas() {
        const L = MG.l - 4, R = W - MG.r, T = MG.t, B = H - MG.b;
        const puestos = [], guias = [], ini = $('#mm-inicio');
        if (!ini.hidden) { const h0 = hs[elegida][0]; puestos.push({ x: x(h0.c) + 6, y: y(h0.m) - 24, w: 58, h: 18 }); }
        for (const i of [elegida, ...orden.filter(j => j !== elegida)]) {
          const p = pos[i], w = anchos[i] || 60, cands = [];
          for (const g of [3, 22]) {
            const d = p.r + g, dd = d * .74;
            cands.push([p.x - w / 2, p.y + d], [p.x - w / 2, p.y - d - ET_H], [p.x + d, p.y - ET_H / 2], [p.x - d - w, p.y - ET_H / 2],
              [p.x + dd, p.y + dd - 3], [p.x - dd - w, p.y + dd - 3], [p.x + dd, p.y - dd - ET_H + 3], [p.x - dd - w, p.y - dd - ET_H + 3]);
          }
          const puntaje = k => {
            const [rx, ry] = cands[k];
            let s = (k >= 8 ? 5 : 0) + (k % 8) * .3;
            s += (Math.max(0, L - rx) + Math.max(0, rx + w - R) + Math.max(0, T - ry) + Math.max(0, ry + ET_H - B)) * 3;
            pos.forEach((q, j) => {
              const cx = Math.max(rx, Math.min(q.x, rx + w)), cy = Math.max(ry, Math.min(q.y, ry + ET_H));
              const pen = q.r + 2 - Math.hypot(q.x - cx, q.y - cy);
              if (pen > 0) s += pen * (j === i ? 3 : 1.2);
            });
            for (const o of puestos) s += solape(rx, ry, w, ET_H, o) * .3;
            for (const o of obst) s += solape(rx, ry, w, ET_H, o) * .08;
            return s;
          };
          let mejor = 0, mejorS = Infinity;
          for (let k = 0; k < cands.length; k++) { const s = puntaje(k); if (s < mejorS) { mejorS = s; mejor = k; } }
          if (prevEt[i] != null && puntaje(prevEt[i]) <= mejorS + 3) mejor = prevEt[i]; // estabilidad: no saltar por poco
          prevEt[i] = mejor;
          const [rx, ry] = cands[mejor];
          puestos.push({ x: rx, y: ry, w, h: ET_H });
          etqs[i].style.transform = `translate(${rx.toFixed(1)}px,${ry.toFixed(1)}px)`;
          if (mejor >= 8) {
            const ex = Math.max(rx + 2, Math.min(p.x, rx + w - 2)), ey = Math.max(ry + 2, Math.min(p.y, ry + ET_H - 2)), dx = ex - p.x, dy = ey - p.y, dl = Math.hypot(dx, dy) || 1;
            guias.push(`M${(p.x + dx / dl * (p.r + 1)).toFixed(1)},${(p.y + dy / dl * (p.r + 1)).toFixed(1)}L${ex.toFixed(1)},${ey.toFixed(1)}`);
          }
        }
        $('#mm-guias-p').setAttribute('d', guias.join(''));
      }

      function dibujar() {
        const per = Math.round(t), filtro = cuadHover || cuadFijo;
        M.forEach((m, i) => {
          const p = en(hs[i], t), r = radio(p.v), b = bolas[i], c = b.firstElementChild, px = x(p.c), py = y(p.m);
          const nulo = p.v < 1; // la marca no vende por ese canal
          b.classList.toggle('nulo', nulo); etqs[i].classList.toggle('nulo', nulo);
          pos[i] = { x: px, y: py, r };
          b.style.transform = `translate(${px.toFixed(1)}px,${py.toFixed(1)}px)`;
          c.style.width = c.style.height = (2 * r).toFixed(1) + 'px';
          c.style.left = c.style.top = (-r).toFixed(1) + 'px';
          const q = cuad(p.c, p.m);
          if (b.dataset.q !== q) { b.dataset.q = q; c.style.setProperty('--qc', CUAD[q].c); }
          const tenue = (!!filtro && q !== filtro) || (aislada && i !== elegida);
          b.classList.toggle('tenue', tenue); etqs[i].classList.toggle('tenue', tenue); rastros[i].classList.toggle('tenue', tenue);
          // rastro desde T2 2025 hasta el instante actual
          const pts = []; for (let s = 0; s < t; s += .125) pts.push(en(hs[i], s)); pts.push(p);
          rastros[i].setAttribute('d', pts.length > 1 ? 'M' + pts.map(q2 => x(q2.c).toFixed(1) + ',' + y(q2.m).toFixed(1)).join('L') : '');
        });
        // puntos de cada trimestre ya recorrido, para la marca elegida y la que está bajo el mouse
        const marcar = [...new Set([elegida, hover].filter(i => i >= 0))];
        puntos.innerHTML = marcar.map(i => hs[i].slice(0, Math.floor(t + 1e-6) + 1).map((h, k) =>
          `<circle class="mm-punto ${i === elegida ? 'on' : ''}" cx="${x(h.c).toFixed(1)}" cy="${y(h.m).toFixed(1)}" r="${k === 0 ? 4 : 3}"/>`).join('')).join('');
        // Escenario: círculo punteado donde estaría la marca sin el escenario y flecha hasta la burbuja.
        const flechas = [];
        M.forEach((_, i) => {
          const f = fants[i], on = hayEsc(i) && t > 5.5 && pos[i].r > .5;
          f.hidden = !on; if (!on) return;
          const q = en(histCanal(i), t), rq = radio(q.v), fx = x(q.c), fy = y(q.m), P = pos[i];
          f.style.width = f.style.height = (2 * rq).toFixed(1) + 'px';
          f.style.transform = `translate(${(fx - rq).toFixed(1)}px,${(fy - rq).toFixed(1)}px)`;
          const dx = P.x - fx, dy = P.y - fy, dl = Math.hypot(dx, dy);
          if (dl > rq + P.r + 10) flechas.push(`<path class="mm-flecha" marker-end="url(#mm-punta)" d="M${(fx + dx / dl * (rq + 2)).toFixed(1)},${(fy + dy / dl * (rq + 2)).toFixed(1)}L${(P.x - dx / dl * (P.r + 5)).toFixed(1)},${(P.y - dy / dl * (P.r + 5)).toFixed(1)}"/>`);
        });
        $('#mm-flechas').innerHTML = flechas.join('');
        const h0 = hs[elegida][0], ini = $('#mm-inicio');
        ini.hidden = t < .5;
        ini.style.transform = `translate(${(x(h0.c) + 6).toFixed(1)}px,${(y(h0.m) - 24).toFixed(1)}px)`;
        etiquetas();
        // control de tiempo
        const pct = t / 6 * 100;
        $('#mm-pista-f').style.width = pct + '%';
        $('#mm-pista-m').style.left = pct + '%';
        $('#mm-pista-m').setAttribute('aria-valuenow', per);
        $('#mm-pista-m').setAttribute('aria-valuetext', TRIM[per].id === 'Hoy' ? 'Hoy, últimos 30 días' : TRIM[per].id);
        if (per !== periodo) { periodo = per; alPeriodo(); }
      }
      function alPeriodo() {
        const q = TRIM[periodo];
        $('#mm-agua-t').textContent = q.id === 'Hoy' ? 'Hoy' : q.id;
        $('#mm-agua-s').textContent = q.id === 'Hoy' ? 'Últimos 30 días' : q.meses;
        $('.mm-per').setAttribute('aria-busy', !!anim && periodo !== Math.round(anim.hasta)); // mientras corre, el lector de pantalla espera al trimestre final
        $('#mm-per-t').textContent = q.id === 'Hoy' ? 'Hoy' : q.id;
        $('#mm-per-s').textContent = q.id === 'Hoy' ? 'Últimos 30 días' : q.meses.replace(/ de \d{4}$/, '');
        G.$$('.mm-pista-p', root).forEach(p => p.classList.toggle('pas', +p.dataset.k <= periodo));
        G.$$('.mm-pista-t', root).forEach(p => p.classList.toggle('on', +p.dataset.k === periodo));
        lectura(); cifrasFicha();
        if (!anim) ruta();
      }
      // La ruta guarda la marca y el periodo, para que volver a la vista los conserve.
      function ruta() {
        if (!ctx.vigente() || periodo < 0) return;
        const h = `#${ctx.area.id}/marcas/${M[elegida].id}${periodo < 6 ? '/' + slug(TRIM[periodo]) : ''}`;
        if (location.hash !== h) history.replaceState(history.state, '', h);
      }
      function resaltar() {
        rastros.forEach((p, i) => { p.classList.toggle('on', i === elegida); p.classList.toggle('hov', i === hover && i !== elegida); });
        if (rastros[elegida]) rastros[elegida].parentNode.appendChild(rastros[elegida]);
        bolas.forEach((b, i) => {
          b.classList.toggle('on', i === elegida);
          b.style.zIndex = i === elegida ? 90 : i === hover ? 80 : 10 + orden.indexOf(i);
        });
        etqs.forEach((e, i) => e.classList.toggle('on', i === elegida));
      }

      // ---------- lectura de cuadrantes ----------
      const nombres = is => { const n = is.map(i => M[i].nombre); return n.length < 2 ? n.join('') : n.slice(0, -1).join(', ') + ' y ' + n[n.length - 1]; };
      function lectura() {
        const HH = M.map((_, i) => objetivo(i)), p = periodo, H0 = i => HH[i][0], Hp = i => HH[i][p];
        const grupos = Object.fromEntries(ORDEN_CUAD.map(k => [k, []]));
        M.forEach((_, i) => { if (Hp(i).v >= 1) grupos[cuad(Hp(i).c, Hp(i).m)].push(i); }); // una marca que no vende por el canal no cuenta
        const totV = suma(M.map((_, i) => Hp(i).v));
        const margen = is => suma(is.map(i => Hp(i).m * Hp(i).v)) / (suma(is.map(i => Hp(i).v)) || 1); // margen ponderado por ventas
        const ahora = p === 6 ? 'hoy' : 'en ' + TRIM[p].id;
        G.refrescar($('#mm-lectura'), ORDEN_CUAD.map(k => {
          const is = grupos[k].sort((a, b) => Hp(b).v - Hp(a).v), Q = CUAD[k];
          const share = suma(is.map(i => Hp(i).v)) / totV * 100, mg = margen(is);
          const c = is.length ? ME.crecer(is.map(i => Hp(i).v), is.map(i => Hp(i).c)) : 0; // agregado, no promedio
          const entraron = p > 0 ? is.filter(i => cuad(H0(i).c, H0(i).m) !== k) : [];
          const frase = !is.length ? `<span class="mm-q-vacio">Ninguna marca ${ahora}.</span>` : `<span class="mm-q-p">${{
            invertir: `Crecen <b>${ME.signo(c)}</b> con margen de ${G.pct(mg, 0)}. Más pauta, exhibición e inventario.`,
            defender: `Margen de <b>${G.pct(mg, 0)}</b>, pero ${c < 0 ? 'caen' : 'crecen'} ${ME.signo(c)}. Cuidar precio y presencia.`,
            cuidar: `Crecen ${ME.signo(c)}, pero con margen de <b>${G.pct(mg, 0)}</b>. Revisar descuentos y costos.`,
            revisar: `Caen <b>${ME.signo(c)}</b> con margen de ${G.pct(mg, 0)}. Reposicionar o recortar referencias.`,
          }[k]}</span>`;
          const mov = entraron.length ? `<span class="mm-q-mov" title="Llegaron a este cuadrante desde ${TRIM[0].id}">${entraron.length > 1 ? 'Llegaron' : 'Llegó'}: ${nombres(entraron)}</span>` : '';
          return `<button type="button" class="mm-q" data-q="${k}" style="--qc:${Q.c}" title="Clic para aislar estas marcas en el gráfico" aria-label="${Q.n}: ${is.map(i => M[i].nombre).join(', ') || 'ninguna marca'}. Aislar en el gráfico">
            <span class="mm-q-cab"><b>${Q.n}</b><span>${is.length ? `${G.pct(share, 0)} de las ventas` : ''}</span></span>
            <span class="mm-q-logos">${is.map(i => ME.imgMarca(M[i])).join('')}</span>${frase}${mov}</button>`;
        }).join(''));
        marcarLectura();
      }
      const marcarLectura = () => G.$$('.mm-q', root).forEach(b => {
        b.classList.toggle('on', b.dataset.q === (cuadHover || cuadFijo));
        b.setAttribute('aria-pressed', b.dataset.q === cuadFijo);
      });

      // ---------- cifras de la ficha: siguen al periodo del deslizador ----------
      function cifrasFicha() {
        const chip = $('#mm-f-chip'); if (!chip || periodo < 0) return;
        const i = elegida, h = objetivo(i), p = periodo, a = h[p], hoy = p === 6, Q = CUAD[cuad(a.c, a.m)], base = p > 0 ? h[0] : null;
        const enCanal = canal === 'todos' ? '' : ` · ${CANAL_CORTO[canal]}`, conEscH = hoy && hayEsc(i);
        const parte = a.v / (suma(M.map((_, j) => objetivo(j)[p].v)) || 1) * 100;
        chip.className = 'chip ' + Q.chip; chip.textContent = Q.n;
        const per = $('#mm-f-per');
        per.classList.toggle('atras', !hoy);
        per.innerHTML = (hoy ? (conEscH ? 'Cifras con el escenario, últimos 30 días' : 'Cifras de los últimos 30 días') : `Cifras de ${TRIM[p].id}, ${TRIM[p].meses} <button type="button" data-hoy>Ver hoy</button>`) + enCanal;
        const comp = v => base ? `${v} en ${TRIM[0].id}` : 'Inicio del recorrido';
        $('#mm-f-kpis').innerHTML = `
          <div><span>${hoy ? 'Ventas del mes' : 'Ventas al mes'}</span><b>${G.mill(a.v)}</b><small>${hoy ? G.pct(parte) + (canal === 'todos' ? ' del total' : ' del canal') : comp(G.mill(h[0].v))}</small></div>
          <div><span>Crecimiento</span><b class="${a.c >= 0 ? 'ok-t' : 'mal-t'}">${ME.signo(a.c)}</b><small>${comp(ME.signo(h[0].c))}</small></div>
          <div><span>Margen bruto</span><b>${G.pct(a.m, a.m % 1 ? 1 : 0)}</b><small>${comp(G.pct(h[0].m))}</small></div>`;
        G.$$('.mm-f-30', root).forEach(e => { e.hidden = hoy; });
      }

      // ---------- ficha de la marca ----------
      let mapaFicha = null;
      function ficha(animar) {
        const i = elegida, m = M[i];
        const fotos = ME.fotos(m.id).slice(0, 4), refs = ME.refs(m.id).slice(0, 4);
        const regs = D.R.map((r, j) => ({ r, v: D.v[i][j], g: D.g[i][j] })).sort((a, b) => b.v - a.v);
        const top = regs.slice(0, 4), max = top[0].v;
        const canal = D.canal[i], linea = ME.enLinea(m.id);
        const el = $('#mm-ficha');
        el.innerHTML = `
          <header class="mm-f-cab">${ME.imgMarca(m, 'mm-f-logo')}
            <div><h2>${G.esc(m.nombre)}</h2><p>${m.especie} · ${m.categoria}${m.lineas ? ` · ${m.lineas}` : ''}</p>
            <span class="chip" id="mm-f-chip" aria-live="off"></span></div>
            <button type="button" class="mm-aislar" aria-pressed="${aislada}" title="Atenúa las demás marcas en el gráfico">${aislada ? 'Ver todas' : 'Aislar'}</button></header>
          <div aria-live="off"><p class="mm-f-per" id="mm-f-per"></p><div class="mm-f-kpis" id="mm-f-kpis"></div></div>
          <section class="mm-esc" id="mm-esc" aria-label="Escenario de precio e inversión">
            <h3><span>¿Y si…?<small>Escenario sobre hoy: mueve la burbuja</small></span><button type="button" class="mm-esc-x" data-esc-x>Restablecer</button></h3>
            <label class="mm-desl"><span>Precio al canal</span><input type="range" min="-10" max="10" step="1" value="${esc[i].precio}" data-esc="precio"><b id="mm-esc-precio"></b></label>
            <label class="mm-desl"><span>Inversión comercial</span><input type="range" min="0" max="8" step="0.5" value="${esc[i].inv}" data-esc="inv" title="Exhibición, descuentos y pauta, como % de las ventas"><b id="mm-esc-inv"></b></label>
            <p class="mm-esc-r" id="mm-esc-r" aria-live="polite"></p>
          </section>
          <section class="mm-f-sec"><h3>Productos</h3><div class="mm-f-fotos">
            ${fotos.map(ft => `<figure class="mm-f-foto" style="margin:0"><span class="me-img"><img loading="lazy" src="${ft.src}" alt="${G.esc(m.nombre + ' ' + ft.nombre)}"><span class="me-ini">${G.esc(ft.nombre)}</span></span><span class="n" title="${G.esc(ft.nombre)}">${G.esc(ft.nombre)}</span></figure>`).join('')}
            ${fotos.length < 2 ? `<div class="mm-f-sinfoto" style="grid-column:span ${4 - fotos.length}">${fotos.length ? 'Es la única foto de empaque publicada en gestoagro.net.' : 'gestoagro.net todavía no publica fotos de empaque de esta marca.'}</div>` : ''}
          </div></section>
          <section class="mm-f-sec"><h3><span>Referencias que más venden<span class="mm-f-30"> · hoy</span></span></h3>
            <table class="mm-f-refs"><thead><tr><th></th><th>Referencia</th><th class="der">Precio público</th><th class="der">Unid./día</th></tr></thead><tbody>
            ${refs.map(p => { const src = ME.fotoSku(p.sku); return `<tr><td><span class="me-img${src ? '' : ' falla'}">${src ? `<img loading="lazy" src="${src}" alt="">` : ''}<span class="me-ini">${ME.iniciales(m.nombre)}</span></span></td>
              <td class="ref-n"><span title="${G.esc(p.nombre)}">${G.esc(p.nombre.replace(m.nombre, '').replace(/\s+/g, ' ').trim() || p.nombre)}</span><small>${p.pres}</small></td><td class="der">${G.pesos(p.pvp)}${p.pvpIlustrativo ? '<small class="mm-ref-il" title="La referencia es real; el precio no está publicado y es ilustrativo.">precio de referencia</small>' : ''}</td><td class="der">${G.n(p.ventaDia)}</td></tr>`; }).join('')}
            </tbody></table></section>
          <section class="mm-f-sec"><h3><span>Dónde más vende<span class="mm-f-30"> · últimos 30 días</span></span><a href="#mercadeo/calor/${m.id}">Ver por región <span aria-hidden="true">→</span></a></h3><div class="mm-f-reg">
            <svg class="mm-f-mapa" id="mm-f-mapa" viewBox="0 0 84 110" role="img" aria-label="Ventas de ${G.esc(m.nombre)} por región"></svg>
            <div class="mm-f-barras">${top.map(x2 => `<div class="mm-f-barra"><span class="n">${x2.r.nombre}</span><span class="v">${G.mill(x2.v)}<em class="${x2.g >= 0 ? 'ok-t' : 'mal-t'}">${ME.signo(x2.g)}</em></span><span class="prog"><i style="width:${x2.v / max * 100}%"></i></span></div>`).join('')}</div>
          </div></section>
          <section class="mm-f-sec"><h3><span>Por qué canal sale<span class="mm-f-30"> · últimos 30 días</span></span></h3>
            <div class="mm-f-canal" role="img" aria-label="${D.canales.map((c, k) => `${c.nombre} ${canal[k]} %`).join(', ')}">${D.canales.map((c, k) => canal[k] ? `<i style="--c:${c.c};width:${canal[k]}%" title="${c.nombre}: ${canal[k]} %"></i>` : '').join('')}</div>
            <div class="mm-f-canal-l">${D.canales.map((c, k) => `<span style="--c:${c.c}"><i></i>${c.nombre}<b>${canal[k]} %</b></span>`).join('')}</div>
            ${linea ? `<p class="mm-f-nota">En línea se consigue en ${linea}.</p>` : ''}
          </section>
          ${sinD3 ? '<p class="mm-aviso">No cargó la librería de mapas (d3). El mapa de la ficha usa una versión simplificada.</p>' : ''}`;
        if (animar && !G.reducir) { el.classList.remove('cambia'); void el.offsetWidth; el.classList.add('cambia'); el.scrollTop = 0; }
        cifrasFicha();
        textoEsc();
        pintarMapaFicha();
      }
      // Resumen del escenario de la marca elegida, en palabras.
      function textoEsc() {
        const el = $('#mm-esc'); if (!el) return;
        const i = elegida, e = esc[i], on = hayEsc(i);
        $('#mm-esc-precio').textContent = e.precio ? ME.signo(e.precio) : 'Igual';
        $('#mm-esc-inv').textContent = e.inv ? `${G.pct(e.inv, 1)} ventas` : 'Ninguna';
        el.classList.toggle('vivo', on); $('[data-esc-x]').disabled = !on;
        const r = $('#mm-esc-r');
        if (!on) { r.textContent = 'Sube o baja el precio, o invierte en exhibición y descuentos: la burbuja de hoy se mueve y la lectura de cuadrantes se recalcula.'; return; }
        const h0 = histCanal(i)[6], h1 = conEsc(i, h0), q0 = cuad(h0.c, h0.m), q1 = cuad(h1.c, h1.m);
        r.innerHTML = `Ventas de <b>${G.mill(h1.v)}</b> al mes (${ME.signo((h1.v / (h0.v || 1) - 1) * 100)}), crecimiento <b>${ME.signo(h1.c)}</b> y margen <b>${G.pct(h1.m)}</b>. `
          + (q0 === q1 ? `Sigue en ${CUAD[q1].n}.` : `Pasa de ${CUAD[q0].n} a <b style="color:${CUAD[q1].c}">${CUAD[q1].n}</b>.`);
      }
      // Nombre de la marca con la marca "escenario" cuando tiene uno activo.
      function marcarEsc() {
        etqs.forEach((e, i) => { e.innerHTML = G.esc(M[i].nombre) + (hayEsc(i) ? '<span class="mm-etq-esc">escenario</span>' : ''); });
        anchos = etqs.map(e => e.offsetWidth || 60);
      }
      function pintarMapaFicha() {
        const s = $('#mm-f-mapa'); if (!s) return;
        mapaFicha ??= ME.trazos(84, 110, d3);
        const i = elegida, mx = Math.max(...D.v[i]);
        const reg = Object.fromEntries(D.R.map((r, j) => [r.id, D.v[i][j]]));
        s.innerHTML = ME.departamentos().map((d, k) => `<path d="${mapaFicha.d[k]}" fill="${d.region ? ME.mezcla('#E3EEE7', '#1F6B43', Math.sqrt(reg[d.region] / mx)) : '#EEF1EE'}"><title>${d.nombre}${d.region ? ': ' + G.mill(reg[d.region]) : ', sin distribuidor'}</title></path>`).join('');
      }

      // ---------- tiempo: reproducción, arrastre y teclado ----------
      let anim = null, raf = 0, reproduciendo = false;
      const icono = on => on
        ? '<svg viewBox="0 0 14 14" aria-hidden="true"><rect x="2.5" y="2" width="3.2" height="10" rx="1" fill="currentColor"/><rect x="8.3" y="2" width="3.2" height="10" rx="1" fill="currentColor"/></svg>Pausar'
        : '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M3.5 2.2v9.6a.8.8 0 0 0 1.2.7l7.6-4.8a.8.8 0 0 0 0-1.4L4.7 1.5a.8.8 0 0 0-1.2.7Z" fill="currentColor"/></svg>Ver 6 trimestres';
      const botonPlay = () => { $('#mm-play').innerHTML = icono(reproduciendo); $('#mm-play').setAttribute('aria-pressed', reproduciendo); };
      function animar(hasta, dur, curva = 'global', alTerminar) {
        cancelAnimationFrame(raf);
        if (G.reducir) { t = hasta; dibujar(); alTerminar?.(); ruta(); return; }
        const desde = t, ini = performance.now();
        anim = { desde, hasta };
        const paso = ahora => {
          const u = Math.min(1, (ahora - ini) / dur);
          if (curva === 'escalones') { // se detiene un instante en cada trimestre
            const s = desde + (hasta - desde) * u, k = Math.floor(s), fr = s - k;
            t = Math.min(hasta, k + suave(Math.min(1, fr * 1.25)));
          } else t = desde + (hasta - desde) * suave(u);
          dibujar();
          if (u < 1) raf = requestAnimationFrame(paso); else { anim = null; alTerminar?.(); ruta(); }
        };
        raf = requestAnimationFrame(paso);
      }
      let pasoReducido = 0, entrada = 0, retardos = 0;
      const parar = () => { cancelAnimationFrame(raf); anim = null; if (reproduciendo) { reproduciendo = false; botonPlay(); } clearTimeout(pasoReducido); };
      const tomarTiempo = () => { tocado = true; clearTimeout(entrada); }; // cualquier gesto sobre el tiempo cancela la animación de entrada
      function reproducir() {
        tomarTiempo();
        if (reproduciendo) { parar(); ruta(); return; }
        cancelAnimationFrame(raf); anim = null;
        reproduciendo = true; botonPlay();
        if (t > 5.98) { t = 0; dibujar(); }
        if (G.reducir) { // sin animación: salta de trimestre en trimestre
          const sig = () => { if (!ctx.vigente() || !reproduciendo) return; t = Math.min(6, Math.floor(t) + 1); dibujar(); if (t < 6) pasoReducido = setTimeout(sig, 900); else { reproduciendo = false; botonPlay(); ruta(); } };
          pasoReducido = setTimeout(sig, 600); return;
        }
        animar(6, (6 - t) * 1150, 'escalones', () => { reproduciendo = false; botonPlay(); });
      }
      const ir = k => { tomarTiempo(); parar(); animar(Math.max(0, Math.min(6, k)), 650); };
      $('#mm-play').addEventListener('click', reproducir);
      const pista = $('#mm-pista');
      const tDe = e => { const r = pista.getBoundingClientRect(); return Math.max(0, Math.min(6, (e.clientX - r.left) / r.width * 6)); };
      let arrastre = false;
      pista.addEventListener('pointerdown', e => {
        tomarTiempo();
        const tick = e.target.closest('.mm-pista-t');
        if (tick) { ir(+tick.dataset.k); return; }
        parar(); arrastre = true; pista.setPointerCapture(e.pointerId); t = tDe(e); dibujar(); $('#mm-pista-m').focus({ preventScroll: true });
      });
      pista.addEventListener('pointermove', e => { if (arrastre) { t = tDe(e); dibujar(); } });
      const soltar = () => { if (!arrastre) return; arrastre = false; ir(Math.round(t)); };
      pista.addEventListener('pointerup', soltar); pista.addEventListener('pointercancel', soltar);
      $('#mm-pista-m').addEventListener('keydown', e => {
        const k = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
        if (k) { e.preventDefault(); ir(Math.round(anim ? anim.hasta : t) + k); }
        else if (e.key === 'Home') { e.preventDefault(); ir(0); }
        else if (e.key === 'End') { e.preventDefault(); ir(6); }
        else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); reproducir(); }
      });

      // ---------- interacción con burbujas, lectura y ficha ----------
      const tip = G.tip(plot);
      const tipMarca = (i, px, py) => {
        const p = en(hs[i], t), q = cuad(p.c, p.m), per = TRIM[Math.round(t)];
        tip.mostrar(`<b>${G.esc(M[i].nombre)}</b>${per.id === 'Hoy' ? 'Últimos 30 días' : per.id}: ${G.mill(p.v)} al mes<br>Crece ${ME.signo(p.c)} · margen ${G.pct(p.m)}<br><span style="color:${q === 'defender' ? '#9DB8E6' : CUAD[q].c}">${CUAD[q].n}</span>`, px, py);
      };
      const seleccionar = i => { elegida = i; resaltar(); dibujar(); ficha(true); ruta(); };
      capa.addEventListener('click', e => { const b = e.target.closest('.mm-bola-c'); if (b) seleccionar(+b.dataset.i); });
      capa.addEventListener('pointermove', e => {
        const b = e.target.closest('.mm-bola-c');
        const i = b ? +b.dataset.i : -1;
        if (i !== hover) { hover = i; resaltar(); dibujar(); }
        if (i < 0) { tip.ocultar(); return; }
        const rc = plot.getBoundingClientRect();
        tipMarca(i, e.clientX - rc.left, e.clientY - rc.top);
      });
      capa.addEventListener('pointerleave', () => { hover = -1; tip.ocultar(); resaltar(); dibujar(); });
      capa.addEventListener('focusin', e => { // con teclado: al enfocar una burbuja se ven sus métricas
        const b = e.target.closest('.mm-bola-c'); if (!b) return;
        hover = +b.dataset.i; resaltar(); dibujar();
        const P = pos[hover]; tipMarca(hover, P.x + P.r * .5, P.y + P.r * .5);
      });
      capa.addEventListener('focusout', () => { hover = -1; tip.ocultar(); resaltar(); dibujar(); });
      const lec = $('#mm-lectura');
      const cuadA = k => { if (cuadHover === k) return; cuadHover = k; marcarLectura(); dibujar(); };
      lec.addEventListener('pointerover', e => cuadA(e.target.closest('.mm-q')?.dataset.q || null));
      lec.addEventListener('pointerleave', () => cuadA(null));
      lec.addEventListener('focusin', e => cuadA(e.target.closest('.mm-q')?.dataset.q || null));
      lec.addEventListener('focusout', () => cuadA(null));
      lec.addEventListener('click', e => { // aislar un cuadrante; otro clic lo suelta
        const q = e.target.closest('.mm-q')?.dataset.q; if (!q) return;
        cuadFijo = cuadFijo === q ? null : q; marcarLectura(); dibujar();
      });
      const cambioEsc = () => {
        if (Math.round(anim ? anim.hasta : t) !== 6 || (!anim && t < 5.999)) ir(6);
        marcarEsc(); textoEsc(); transitar(480); reencuadrar(); lectura(); cifrasFicha();
      };
      $('#mm-ficha').addEventListener('input', e => {
        const k = e.target.dataset?.esc; if (!k) return;
        esc[elegida][k] = +e.target.value; cambioEsc();
      });
      $('#mm-ficha').addEventListener('click', e => {
        if (e.target.closest('[data-esc-x]')) {
          esc[elegida] = { precio: 0, inv: 0 };
          G.$$('[data-esc]', root).forEach(r => { r.value = 0; });
          cambioEsc(); return;
        }
        if (e.target.closest('[data-hoy]')) { $('#mm-pista-m').focus({ preventScroll: true }); ir(6); return; } // el botón desaparece: el foco pasa al deslizador
        const a = e.target.closest('.mm-aislar'); if (!a) return;
        aislada = !aislada; a.setAttribute('aria-pressed', aislada); a.textContent = aislada ? 'Ver todas' : 'Aislar'; dibujar();
      });
      const tecla = e => {
        if (e.key === 'Escape' && acercado) { irDominio(FULL, 650, 'soltar'); return; }
        if (e.key !== 'Escape' || (!cuadFijo && !aislada)) return;
        cuadFijo = null; aislada = false; marcarLectura();
        const a = $('.mm-aislar'); if (a) { a.setAttribute('aria-pressed', false); a.textContent = 'Aislar'; }
        dibujar();
      };
      document.addEventListener('keydown', tecla);

      // ---------- filtro por canal ----------
      $('#mm-canal').addEventListener('click', e => {
        const b = e.target.closest('[data-canal]'); if (!b || b.dataset.canal === canal) return;
        canal = b.dataset.canal;
        G.$$('[data-canal]', root).forEach(x2 => { x2.classList.toggle('on', x2 === b); x2.setAttribute('aria-pressed', x2 === b); });
        $('#mm-sub-v').textContent = canal === 'todos' ? 'El tamaño de cada burbuja son las ventas del mes.' : `El tamaño de cada burbuja son las ventas del mes en ${CANAL_CORTO[canal].toLowerCase().replace('barrio', 'tiendas de barrio').replace('especializadas', 'tiendas especializadas')}.`;
        transitar(850); reencuadrar(); lectura(); cifrasFicha(); textoEsc();
      });

      // ---------- acercar: arrastrar un recuadro sobre el gráfico; "Ver todo", doble clic o Esc lo sueltan ----------
      const sel = $('#mm-sel'), zoomX = $('#mm-zoom-x');
      let rafZ = 0, marco = null;
      // modo: 'acercar' (recuadro del usuario), 'soltar' (volver a todo) o 'encuadre' (cambió el canal o un escenario).
      function irDominio(d1, dur = 650, modo = 'encuadre') {
        cancelAnimationFrame(rafZ);
        const d0 = { ...dom }, ini = performance.now();
        if (modo === 'acercar') acercado = true;
        const fin = () => { if (modo === 'soltar') { acercado = false; ejes(); resaltar(); dibujar(); } zoomX.hidden = !acercado; };
        if (G.reducir) { dom = { ...d1 }; ejes(); resaltar(); dibujar(); fin(); return; }
        if (modo !== 'encuadre') zoomX.hidden = true;
        const paso = ahora => {
          const u = Math.min(1, (ahora - ini) / dur), e = suave(u);
          dom = { x0: d0.x0 + (d1.x0 - d0.x0) * e, x1: d0.x1 + (d1.x1 - d0.x1) * e, y0: d0.y0 + (d1.y0 - d0.y0) * e, y1: d0.y1 + (d1.y1 - d0.y1) * e };
          ejes(); resaltar(); dibujar();
          if (u < 1) rafZ = requestAnimationFrame(paso); else fin();
        };
        rafZ = requestAnimationFrame(paso);
      }
      const enPlot = e => { const rc = plot.getBoundingClientRect(); return [Math.max(MG.l, Math.min(W - MG.r, e.clientX - rc.left)), Math.max(MG.t, Math.min(H - MG.b, e.clientY - rc.top))]; };
      plot.addEventListener('pointerdown', e => {
        if (e.button !== 0 || e.target.closest('.mm-bola-c, .mm-zoom-x')) return;
        const rc = plot.getBoundingClientRect(), px = e.clientX - rc.left, py = e.clientY - rc.top;
        if (px < MG.l || px > W - MG.r || py < MG.t || py > H - MG.b) return;
        marco = { x0: px, y0: py, x1: px, y1: py, id: e.pointerId };
        try { plot.setPointerCapture(e.pointerId); } catch { /* puntero sintético (pruebas) */ }
      });
      plot.addEventListener('pointermove', e => {
        if (!marco || e.pointerId !== marco.id) return;
        [marco.x1, marco.y1] = enPlot(e);
        const l = Math.min(marco.x0, marco.x1), tp = Math.min(marco.y0, marco.y1), w = Math.abs(marco.x1 - marco.x0), h = Math.abs(marco.y1 - marco.y0);
        if (w < 6 && h < 6) return;
        tip.ocultar();
        sel.hidden = false; Object.assign(sel.style, { left: l + 'px', top: tp + 'px', width: w + 'px', height: h + 'px' });
        sel.firstElementChild.textContent = `Crecimiento ${ME.signo(cDe(l))} a ${ME.signo(cDe(l + w))} · margen ${G.pct(mDe(tp + h), 0)} a ${G.pct(mDe(tp), 0)}`;
      });
      const finMarco = e => {
        if (!marco || e.pointerId !== marco.id) return;
        const m = marco; marco = null; sel.hidden = true;
        const w = Math.abs(m.x1 - m.x0), h = Math.abs(m.y1 - m.y0);
        if (e.type === 'pointercancel' || w < 24 || h < 24) return;
        const l = Math.min(m.x0, m.x1), tp = Math.min(m.y0, m.y1);
        // Sin acercar de más: al menos 4 puntos de crecimiento y 2,5 de margen.
        const ajusta = (a, b, min) => { const c = (a + b) / 2, s2 = Math.max(b - a, min) / 2; return [c - s2, c + s2]; };
        const [x0, x1] = ajusta(cDe(l), cDe(l + w), 4), [y0, y1] = ajusta(mDe(tp + h), mDe(tp), 2.5);
        irDominio({ x0, x1, y0, y1 }, 650, 'acercar');
      };
      plot.addEventListener('pointerup', finMarco); plot.addEventListener('pointercancel', finMarco);
      plot.addEventListener('dblclick', e => { if (!e.target.closest('.mm-bola-c') && acercado) irDominio(FULL, 650, 'soltar'); });
      zoomX.addEventListener('click', () => irDominio(FULL, 650, 'soltar'));

      // Reiniciar demo: sin escenarios, todos los canales y el gráfico completo.
      const quitarReinicio = G.escuchar('reinicio', () => {
        if (!ctx.vigente()) return;
        esc.forEach(e => { e.precio = 0; e.inv = 0; });
        canal = 'todos'; G.$$('[data-canal]', root).forEach(b => { b.classList.toggle('on', b.dataset.canal === 'todos'); b.setAttribute('aria-pressed', b.dataset.canal === 'todos'); });
        $('#mm-sub-v').textContent = 'El tamaño de cada burbuja son las ventas del mes.';
        cancelAnimationFrame(rafZ); acercado = false; FULL = encuadre(); dom = { ...FULL }; zoomX.hidden = true;
        marcarEsc(); ejes(); resaltar(); transitar(0); ficha(false); lectura();
      });
      ctx.alSalir(() => { quitarReinicio(); cancelAnimationFrame(rafT); cancelAnimationFrame(rafZ); });

      // ---------- tamaño y letra ----------
      const rehacer = () => { ejes(); resaltar(); dibujar(); };
      const ro = new ResizeObserver(() => { if (plot.clientWidth !== W || plot.clientHeight !== H) rehacer(); }); // el primer aviso llega siempre, aunque nada haya cambiado
      ro.observe(plot);
      const alLlegarLetra = () => { if (etqs.some((e, i) => (e.offsetWidth || 60) !== anchos[i])) rehacer(); }; // con la definitiva, los nombres miden otra cosa
      document.fonts?.addEventListener('loadingdone', alLlegarLetra);
      ctx.alSalir(() => { ro.disconnect(); document.fonts?.removeEventListener('loadingdone', alLlegarLetra); cancelAnimationFrame(raf); clearTimeout(pasoReducido); clearTimeout(entrada); clearTimeout(retardos); document.removeEventListener('keydown', tecla); });

      // ---------- arranque ----------
      // Primero los textos, que le quitan alto a la gráfica: así ejes() mide una sola vez, con el tamaño definitivo.
      ficha(false); periodo = Math.round(t); alPeriodo();
      ejes(); botonPlay(); resaltar(); dibujar();
      if (!G.reducir) {
        capa.classList.add('mm-entrada');
        requestAnimationFrame(() => requestAnimationFrame(() => { if (ctx.vigente()) capa.classList.remove('mm-entrada'); }));
        retardos = setTimeout(() => G.$$('.mm-bola-c', capa).forEach(c => { c.style.transitionDelay = '0ms'; }), 1400);
        if (!tocado) entrada = setTimeout(() => { if (ctx.vigente() && !tocado && !anim) animar(6, 3400); }, 1000);
      } else G.$$('.mm-bola-c', capa).forEach(c => { c.style.transitionDelay = '0ms'; });

      // d3 solo hace falta para el mapa de la ficha; sin d3 se dibuja con una proyección propia.
      try { d3 = await G.lib.d3(); }
      catch (e) {
        console.warn(e);
        if (!ctx.vigente()) return;
        sinD3 = true; ficha(false);
        return;
      }
      if (!ctx.vigente()) return;
      mapaFicha = null; pintarMapaFicha();
    },
  });

})();
