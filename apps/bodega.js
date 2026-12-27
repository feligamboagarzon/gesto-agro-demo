//# allFunctionsCalledOnLoad
// Logística · Bodega en 3D: gemelo digital de la Bodega J156 (CIEM Oikos de Occidente, Autopista Medellín km 2,5, Cota).
// Deja además en Gesto.logistica lo que comparte con «Andenes de hoy» (apps/andenes.js): el catálogo con empaque por
// pallet, la geometría de la bodega y los modelos 3D (camión, montacargas, pallet, muelles y patio).
// Los turnos de los andenes los define apps/andenes.js en Gesto.logistica.turnos().
(() => {
  'use strict';
  const G = window.Gesto;
  const L = (G.logistica = G.logistica || {});
  const IMG = 'https://gestoagro.net/img/';
  const PI = Math.PI;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const suave = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
  const pad = (n, k = 2) => String(n).padStart(k, '0');
  const angDif = (a, b) => { let d = a - b; while (d > PI) d -= 2 * PI; while (d < -PI) d += 2 * PI; return d; };

  // ---------- geometría de la bodega (metros; x a la derecha, z hacia los muelles, y hacia arriba) ----------
  const B = (L.bodega = {
    x0: -20, x1: 20, z0: -18, z1: 18, alero: 8.6, cumbre: 10.2, patio: -1.2,
    pasillos: [['A', -11.4], ['B', -5.7], ['C', 0], ['D', 5.7], ['E', 11.4]],
    zRack: 2.4, bahia: 2.7, bahias: 7, niveles: [0, 1.8, 3.55, 5.3], altoRack: 7,
    andenes: [-13.5, -9, -4.5, 0, 9, 13.5], zMuelle: 18, zCamion: 18.35,
    area: 1440,
  });
  const CARRILES = [3.6, 4.6, 5.6, 6.6]; // carriles del pasillo transversal, uno por montacargas
  const Z_FILA = 11.6; // fila de pallets alistados y recibidos
  const SPOTS_REC = [7, 8.25, 9.5, 10.75, 12, 13.25, 14.5, 15.75];
  const spotsDesp = d => [-1.15, 0, 1.15].map(o => B.andenes[d] + o);
  const VEH = { // largo de la caja, alto, capacidad en pallets
    sencillo: { lb: 6.4, hb: 2.5, cap: 10, kg: 9000, nombre: 'Camión sencillo' },
    doble: { lb: 8.8, hb: 2.7, cap: 14, kg: 17000, nombre: 'Doble troque' },
    tractomula: { lb: 13.6, hb: 2.75, cap: 22, kg: 35000, nombre: 'Tractomula' },
    contenedor: { lb: 12.2, hb: 2.6, cap: 20, kg: 28000, nombre: 'Contenedor de 40 pies' },
  };
  L.vehiculos = VEH;
  // Patio: carril de maniobra, fila de espera (puestos = x del frente del camión, mirando a -x) y portería.
  const PATIO = (L.patio = { carril: 41.5, salida: 38.8, filaEspera: 47.9, puestos: [14, 32.5, 51], porteria: [78, 58] });

  // ---------- catálogo con empaque ----------
  // [foto en gestoagro.net/img, empaque, unidades por caja o bulto, cajas o bultos por pallet]. Empaque inventado.
  const EMPAQUE = {
    'BRFC-VSEN-15': ['br-for-cat-vet-sensitive', 'caja', 10, 48], 'BRFC-VSEN-3': ['br-for-cat-vet-sensitive', 'caja', 6, 40],
    'BRFC-VURI-3': ['br-for-cat-vet-urinary', 'caja', 6, 40], 'BRFC-WKIT-3': ['br-for-cats-wild-kitten', 'caja', 6, 40],
    'BRFC-WADU-3': ['br-for-cats-wild-adults', 'caja', 6, 40], 'BRFC-PCAS-10': ['br-for-cat-adultos-castrados', 'bulto', 1, 60],
    'BRFD-WADU-4': ['br-for-dog-wild-adults', 'caja', 4, 40], 'BRFD-WPUP-4': ['br-for-dog-wild-puppies', 'caja', 4, 40],
    'BRFD-PRGR-20': ['razas-grandes-y-gigantes', 'bulto', 1, 40], 'TOMC-ADU-7': ['tommy-cat-adulto', 'bulto', 1, 80],
    'TOMC-CAS-15': ['tommy-cat-castrados', 'bulto', 1, 50], 'TOMD-ADU-15': ['logo-tommy-dog', 'bulto', 1, 50],
    'TOMD-ADU-25': ['logo-tommy-dog', 'bulto', 1, 36], 'MICH-ADU-8': ['michiko-adultos', 'bulto', 1, 70],
    'MICH-SACH-4': ['logo-michiko-1', 'caja', 48, 60], 'MICH-TOFU-25': ['arena-sanitaria-michiko-tofu-lavender', 'caja', 6, 50],
    'FOFI-MAN-10': ['arena-sanitaria-foficat-aroma-manzana-verde', 'bulto', 1, 60], 'KING-CAF-45': ['arena-sanitaria-king-cat-aroma-cafe', 'caja', 4, 45],
    'GATI-45': ['logo_gatissimo', 'caja', 4, 45], 'CANL-SA-18': ['logo-candalitter', 'bulto', 1, 45],
    'MOUS-POL-415': ['moustache-gatto-umido-bocconcini-con-pollo', 'caja', 24, 80], 'ARTU-CAR-1230': ['artu-cane-umido-bocconi-con-carne', 'caja', 12, 60],
    'PREM-HUE-400': ['logo_premio', 'caja', 12, 50],
  };
  // Otras referencias reales del portafolio (nombre y foto de gestoagro.net). Precio, pallets y días de inventario inventados.
  // [sku, marca, nombre, presentación, kg, pvp, foto, empaque, por caja, cajas por pallet, pallets, días de inventario]
  const EXTRAS = [
    ['BRFC-VREN-3', 'brfor-cat', 'Br For Cat Vet Renal Care', '3 kg', 3, 169200, 'br-for-cat-vet-renal-care', 'caja', 6, 40, 7, 45],
    ['BRFC-PSAL-10', 'brfor-cat', 'Br For Cat Pure Adultos Salmón', '10 kg', 10, 288400, 'br-for-cat-adultos-salmon', 'bulto', 1, 60, 27, 70],
    ['BRFC-WSAL-400', 'brfor-cat', 'Lata Br For Cat Wild Salmón', '400 g', 0.4, 13900, 'alimento-humedo-br-for-cat-wild-salmon', 'caja', 24, 80, 10, 30],
    ['BRFD-VGAS-4', 'brfor-dog', 'Br For Dog Vet Gastrointestinal', '4 kg', 4, 172000, 'br-for-dog-vet-gastrointestinal', 'caja', 4, 40, 8, 50],
    ['BRFD-PATR-15', 'brfor-dog', 'Br For Dog Pure Adulto Todas las Razas', '15 kg', 15, 398000, 'adulto-todas-las-razas', 'bulto', 1, 50, 42, 95],
    ['TOMD-ARP-8', 'tommy-dog', 'Tommy Dog Adulto Razas Pequeñas', '8 kg', 8, 112000, 'tommy-dog-adulto-razas-pequenas', 'bulto', 1, 70, 32, 60],
    ['TOMD-CMG-15', 'tommy-dog', 'Tommy Dog Cachorro Razas Medianas y Grandes', '15 kg', 15, 214000, 'tommy-dog-cachorro-razas-medianas-y-grandes', 'bulto', 1, 50, 28, 80],
    ['TOMC-ACT-10', 'tommy-cats', 'Arena Tommy Cats Carbón Activado', '10 kg', 10, 45900, 'arena-sanitaria-tommy-cats-activeted-carbon', 'bulto', 1, 60, 38, 55],
    ['TOMC-SAL-450', 'tommy-cats', 'Salchichón Tommy Cats Wet', '450 g', 0.45, 9800, 'salchichon-tommy-cats-wet-450g', 'caja', 24, 80, 7, 35],
    ['MICH-TUNA-25', 'michiko', 'Michiko Tuna Fillet', '25 g', 0.025, 3900, 'michiko-fillet-tuna', 'caja', 48, 60, 6, 20],
    ['MICH-CRPP-60', 'michiko', 'Michiko Natural Creamy Pollo y Piña', '4 x 15 g', 0.06, 7900, 'michiko-natural-creamy-chicken-and-pineapple', 'caja', 48, 60, 6, 28],
    ['KING-SSAL-85', 'king-cat', 'King Cat Sachet Salmón', '85 g', 0.085, 3200, 'king-cat-sachet-salmon', 'caja', 48, 60, 5, 25],
    ['CANL-MC-18', 'canada-litter', 'Arena Canada Litter Multicat', '18 kg', 18, 129900, 'arena-sanitaria-canadalitter-aroma-lavanda', 'bulto', 1, 45, 21, 120],
  ];
  // Marca propia de D1 y Olímpica: mismas referencias y stock que Comercial (G.comercial.MARCA_PROPIA). Empaque inventado.
  const MARCAS_PROPIAS = { 'mp-d1': { id: 'mp-d1', nombre: 'Marca propia D1', color: '#6F7F93' }, 'mp-olimpica': { id: 'mp-olimpica', nombre: 'Marca propia Olímpica', color: '#A08A64' } };
  L.marca = id => G.marca(id) || MARCAS_PROPIAS[id] || { id, nombre: id, color: '#9AA39D' };
  L.marcas = () => [...G.marcas, ...Object.values(MARCAS_PROPIAS)];
  const EMP_PROPIA = { 'MPD1-ARE-45': ['caja', 4, 60], 'MPD1-GAT-1': ['caja', 12, 80], 'MPD1-PER-2': ['caja', 8, 60], 'MPOL-ARE-10': ['bulto', 1, 120], 'MPOL-GAT-3': ['caja', 4, 100], 'MPOL-PER-8': ['bulto', 1, 150] };
  const PROPIA_RESPALDO = [
    { sku: 'MPD1-ARE-45', cadena: 'D1', nombre: 'Arena aglomerante para gato', pres: '4,5 kg', kg: 4.5, pvp: 11900, stock: 6200 },
    { sku: 'MPD1-GAT-1', cadena: 'D1', nombre: 'Alimento para gato adulto', pres: '1 kg', kg: 1, pvp: 9900, stock: 4100 },
    { sku: 'MPD1-PER-2', cadena: 'D1', nombre: 'Alimento para perro adulto', pres: '2 kg', kg: 2, pvp: 13900, stock: 2600 },
    { sku: 'MPOL-ARE-10', cadena: 'Olímpica', nombre: 'Arena para gato', pres: '10 kg', kg: 10, pvp: 29900, stock: 3100 },
    { sku: 'MPOL-GAT-3', cadena: 'Olímpica', nombre: 'Alimento para gato adulto', pres: '3 kg', kg: 3, pvp: 32900, stock: 2900 },
    { sku: 'MPOL-PER-8', cadena: 'Olímpica', nombre: 'Alimento para perro adulto', pres: '8 kg', kg: 8, pvp: 54900, stock: 1500 },
  ];
  const VIDA = { seco: 540, humedo: 730, arena: 1095, snack: 365 };
  const tipoVida = p => (/arena/i.test(p.nombre) ? 'arena' : /lata|sachet|salchich|fillet|creamy/i.test(p.nombre) ? 'humedo' : /snack|galleta/i.test(p.nombre) ? 'snack' : 'seco');
  const armar = p => {
    const porPallet = p.porCaja * p.cajasPallet, cobertura = p.stock / p.ventaDia;
    return {
      ...p, porPallet, pallets: Math.ceil(p.stock / porPallet), cobertura,
      rot: cobertura < 15 ? 'alta' : cobertura < 45 ? 'media' : 'baja',
      fotoUrl: p.foto ? IMG + p.foto + '.webp' : G.marca(p.marca)?.logo || '',
      corto: `${p.nombre} ${p.pres}`,
    };
  };
  function construirCatalogo() {
    const base = G.productos.map(p => {
      const [foto, emp, porCaja, cajasPallet] = EMPAQUE[p.sku] || ['', 'caja', 1, 40];
      return armar({ ...p, foto, emp, porCaja, cajasPallet });
    });
    const extra = EXTRAS.map(([sku, marca, nombre, pres, kg, pvp, foto, emp, porCaja, cajasPallet, pallets, cob]) => {
      const r = G.rng(hash(sku)), porPallet = porCaja * cajasPallet;
      const stock = pallets * porPallet - Math.floor(r() * 0.55 * cajasPallet) * porCaja;
      G.inventario?.definir(sku, stock);
      return armar({ sku, marca, nombre, pres, kg, pvp, ventaDia: Math.max(1, Math.round(stock / cob)), stock, foto, emp, porCaja, cajasPallet, extra: true });
    });
    const propia = (G.comercial?.MARCA_PROPIA || PROPIA_RESPALDO).map(p => {
      const [emp, porCaja, cajasPallet] = EMP_PROPIA[p.sku] || ['caja', 6, 50];
      G.inventario?.definir(p.sku, p.stock);
      return armar({ sku: p.sku, marca: p.cadena === 'D1' ? 'mp-d1' : 'mp-olimpica', nombre: `${p.nombre} (${p.cadena})`, pres: p.pres, kg: p.kg, pvp: p.pvp,
        stock: p.stock, ventaDia: Math.max(1, Math.round(p.stock / 18)), foto: '', emp, porCaja, cajasPallet, propia: true });
    });
    return [...base, ...extra, ...propia];
  }
  let _cat, _porSku;
  L.catalogo = () => (_cat ??= construirCatalogo());
  L.producto = sku => (_porSku ??= new Map(L.catalogo().map(p => [p.sku, p]))).get(G.skuVigente(sku));
  L.contenido = (p, unidades) => {
    const n = Math.ceil(unidades / p.porCaja);
    return p.emp === 'bulto' ? `${G.n(n)} bultos` : `${G.n(n)} cajas de ${p.porCaja}`;
  };

  // ---------- modelos 3D compartidos ----------
  // L.modelos(THREE, utilidades) crea fábricas que registran lo que crean, para liberarlo con dispose().
  L.modelos = (THREE, BGU, RoundedBox) => {
    const recursos = [];
    const t = o => (recursos.push(o), o);
    const lin = hex => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
    const pintar = (g, c) => {
      const n = g.attributes.position.count, a = new Float32Array(n * 3);
      const cc = typeof c === 'number' ? [c, c, c] : typeof c === 'string' ? lin(c) : c;
      for (let i = 0; i < n; i++) a.set(cc, i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(a, 3));
      return g;
    };
    const caja = (w, h, d, x = 0, y = 0, z = 0, c = 1) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return pintar(g, c); };
    const cil = (r, h, x, y, z, c = 1, seg = 16, eje = 'y') => {
      const g = new THREE.CylinderGeometry(r, r, h, seg);
      if (eje === 'x') g.rotateZ(PI / 2); else if (eje === 'z') g.rotateX(PI / 2);
      g.translate(x, y, z); return pintar(g, c);
    };
    const redonda = (w, h, d, x, y, z, c, r = 0.12) => {
      const g = RoundedBox ? new RoundedBox(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d);
      g.translate(x, y, z); return pintar(g, c);
    };
    const barra = (a, b, s, c = 1) => {
      const d = new THREE.Vector3().subVectors(b, a), len = d.length();
      const g = new THREE.BoxGeometry(s, s, len);
      const m = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize()));
      m.setPosition(a.clone().add(b).multiplyScalar(0.5));
      g.applyMatrix4(m); return pintar(g, c);
    };
    const unir = gs => { const g = BGU.mergeGeometries(gs.map(x => (x.index ? x.toNonIndexed() : x))); gs.forEach(x => x.dispose()); return t(g); };
    const mats = {};
    const mat = (clave, props) => (mats[clave] ??= t(new THREE.MeshStandardMaterial(props)));
    const textura = (w, h, dibujar, repetir) => {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      dibujar(c.getContext('2d'), w, h);
      const tx = t(new THREE.CanvasTexture(c));
      tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
      if (repetir) tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
      return tx;
    };
    const V = (x, y, z) => new THREE.Vector3(x, y, z);

    // Pallet de 1,0 m de frente (x) por 1,2 m de fondo (z). Origen en el piso, la etiqueta mira a +z.
    const geoBase = () => {
      const gs = [];
      for (const x of [-0.44, 0, 0.44]) {
        gs.push(caja(0.12, 0.022, 1.2, x, 0.011, 0, 0.86));
        for (const z of [-0.54, 0, 0.54]) gs.push(caja(0.12, 0.09, 0.12, x, 0.067, z, 0.74));
      }
      for (const z of [-0.54, 0, 0.54]) gs.push(caja(1.0, 0.022, 0.12, 0, 0.123, z, 0.9));
      for (let k = 0; k < 7; k++) gs.push(caja(0.118, 0.02, 1.2, -0.45 + k * 0.15, 0.144, 0, 0.86 + (k % 3) * 0.06));
      return unir(gs);
    };
    // Carga: 4 tendidos de 2 x 3 cajas o bultos, desde y = 0 (se monta sobre el pallet en y = 0,155).
    const geoCarga = () => {
      const gs = [], r = G.rng(7);
      for (let l = 0; l < 4; l++) for (let i = 0; i < 2; i++) for (let k = 0; k < 3; k++) {
        const v = 0.8 + r() * 0.2;
        gs.push(caja(0.478, 0.305, 0.382, -0.245 + i * 0.49, l * 0.315 + 0.1525, -0.39 + k * 0.39, v));
      }
      return unir(gs);
    };

    const texCostillas = (fondo, linea, n = 1) => textura(128, 16, (x, w, h) => {
      x.fillStyle = fondo; x.fillRect(0, 0, w, h);
      for (let k = 0; k < n; k++) { const px = (k + 0.5) * w / n; x.fillStyle = linea; x.fillRect(px - 3, 0, 6, h); x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(px + 3, 0, 2, h); }
    }, true);

    // Camión. Origen = centro de la puerta trasera a la altura del piso de la caja (1,2 m sobre el patio). Mira a +z.
    const camion = ({ tipo = 'doble', cabina = '#EEF0EE', color = '#F4F5F3' } = {}) => {
      const v = VEH[tipo] || VEH.doble, lb = v.lb, hb = v.hb, W = 2.48;
      const g = new THREE.Group();
      const esCont = tipo === 'contenedor', tracto = tipo === 'tractomula' || esCont;
      const tx = texCostillas(color, esCont ? 'rgba(0,0,0,.16)' : 'rgba(24,33,28,.07)', 1);
      tx.repeat.set(esCont ? lb * 3 : lb * 1.2, 1);
      const mCaja = t(new THREE.MeshStandardMaterial({ map: tx, roughness: esCont ? 0.6 : 0.45, metalness: esCont ? 0.25 : 0.1 }));
      const caj = new THREE.Mesh(t(new THREE.BoxGeometry(W, hb, lb).translate(0, hb / 2 + (esCont ? 0.05 : 0), lb / 2)), mCaja);
      caj.castShadow = caj.receiveShadow = true; g.add(caj);
      // puertas traseras
      const puertas = textura(128, 128, (x, w, h) => {
        x.fillStyle = color; x.fillRect(0, 0, w, h);
        x.fillStyle = 'rgba(24,33,28,.25)'; x.fillRect(w / 2 - 1, 0, 2, h);
        x.fillStyle = 'rgba(24,33,28,.35)';
        for (const px of [0.18, 0.36, 0.64, 0.82]) x.fillRect(px * w - 1.5, 6, 3, h - 12);
        x.strokeStyle = 'rgba(24,33,28,.2)'; x.lineWidth = 3; x.strokeRect(3, 3, w - 6, h - 6);
      });
      const pt = new THREE.Mesh(t(new THREE.PlaneGeometry(W - 0.04, hb - 0.04)), t(new THREE.MeshStandardMaterial({ map: puertas, roughness: 0.5 })));
      pt.rotation.y = PI; pt.position.set(0, hb / 2 + (esCont ? 0.05 : 0), -0.012); g.add(pt);
      // chasis, ruedas y cabina
      const oscuro = '#2B2F2D', partes = [], ruedas = [], rines = [];
      partes.push(caja(W * 0.62, 0.28, lb + (tracto ? 0 : 2.6), 0, -0.22, (lb + (tracto ? 0 : 2.6)) / 2, oscuro));
      partes.push(caja(W, 0.12, 0.12, 0, -0.36, 0.05, '#D9A21C')); // parachoques trasero
      const ejes = tipo === 'sencillo' ? [1.3] : tipo === 'doble' ? [1.5, 2.8] : [1.2, 2.5, 3.8];
      const cabZ = tracto ? lb + 1.3 : lb + 0.18;
      const ejesCab = tracto ? [lb - 0.6, lb + 0.75, cabZ + 2.2] : [cabZ + 1.4];
      for (const z of [...ejes, ...ejesCab]) for (const s of [-1, 1]) {
        ruedas.push(cil(0.5, 0.36, s * (W / 2 - 0.2), -0.7, z, oscuro, 18, 'x'));
        rines.push(cil(0.26, 0.37, s * (W / 2 - 0.2), -0.7, z, '#C9CFCB', 12, 'x'));
      }
      if (tracto) partes.push(caja(W * 0.6, 0.3, 4.6, 0, -0.45, lb + 1.6, oscuro));
      const cabH = tracto ? 3.0 : 2.75, cabL = 2.3, cabY = -0.65;
      const cab = [];
      cab.push(redonda(W, cabH, cabL, 0, cabY + cabH / 2, cabZ + cabL / 2, cabina, 0.18));
      if (tracto) cab.push(redonda(W * 0.92, 0.7, 1.5, 0, cabY + cabH + 0.3, cabZ + 0.85, cabina, 0.2));
      const vidrio = [];
      vidrio.push(caja(W * 0.86, 1.0, 0.04, 0, cabY + cabH - 0.75, cabZ + cabL + 0.005, '#28323A'));
      for (const s of [-1, 1]) vidrio.push(caja(0.04, 0.85, 0.9, s * (W / 2 + 0.003), cabY + cabH - 0.75, cabZ + cabL - 0.55, '#28323A'));
      partes.push(caja(W * 0.7, 0.55, 0.05, 0, cabY + 0.95, cabZ + cabL + 0.01, '#3A403D')); // rejilla
      partes.push(caja(W + 0.05, 0.3, 0.2, 0, cabY + 0.35, cabZ + cabL + 0.05, '#4A504D')); // bómper
      for (const s of [-1, 1]) partes.push(caja(0.08, 0.35, 0.18, s * (W / 2 + 0.12), cabY + cabH - 0.6, cabZ + cabL - 0.15, oscuro)); // espejos
      const mV = mat('vcol', { vertexColors: true, roughness: 0.55, metalness: 0.15 });
      const mVid = mat('vidrio', { vertexColors: true, roughness: 0.08, metalness: 0.6, envMapIntensity: 1.4 });
      const mesh = (geo, m, sombra = true) => { const o = new THREE.Mesh(geo, m); o.castShadow = sombra; o.receiveShadow = true; g.add(o); return o; };
      mesh(unir(partes), mV); mesh(unir(cab), mat('cab', { vertexColors: true, roughness: 0.32, metalness: 0.2 }));
      mesh(unir(vidrio), mVid, false);
      mesh(unir(ruedas), mat('rueda', { vertexColors: true, roughness: 0.9 }));
      mesh(unir(rines), mV, false);
      const luces = new THREE.Mesh(unir([-1, 1].map(s => caja(0.32, 0.14, 0.04, s * (W / 2 - 0.35), cabY + 0.62, cabZ + cabL + 0.03, '#FFFFFF'))), mat('farola', { vertexColors: true, emissive: '#FFF6DA', emissiveIntensity: 0.9 }));
      g.add(luces);
      g.userData = { lb, hb, largo: cabZ + cabL + 0.3, tipo };
      return g;
    };

    // Montacargas de contrapeso. Origen = piso bajo la cara del mástil; las horquillas apuntan a +z.
    const montacargas = (color = '#E3AE2A') => {
      const g = new THREE.Group();
      const AM = color, OS = '#2C302E', GR = '#4B524E';
      const cuerpo = [
        caja(1.1, 0.72, 1.7, 0, 0.56, -1.25, AM), caja(1.14, 0.86, 0.46, 0, 0.64, -2.06, OS),
        caja(0.92, 0.1, 0.86, 0, 0.97, -1.66, AM), caja(0.46, 0.12, 0.46, 0, 1.0, -1.22, OS), caja(0.46, 0.5, 0.08, 0, 1.28, -1.48, OS),
        caja(0.82, 0.34, 0.24, 0, 1.04, -0.62, OS), caja(1.08, 0.06, 1.42, 0, 2.15, -1.2, OS),
      ];
      for (const s of [-1, 1]) {
        cuerpo.push(barra(V(s * 0.48, 0.9, -0.56), V(s * 0.48, 2.15, -0.66), 0.06, OS));
        cuerpo.push(barra(V(s * 0.48, 1.05, -1.86), V(s * 0.48, 2.15, -1.86), 0.06, OS));
        cuerpo.push(cil(0.33, 0.26, s * 0.47, 0.33, -0.5, '#1E2120', 16, 'x'), cil(0.27, 0.22, s * 0.46, 0.27, -1.78, '#1E2120', 16, 'x'));
        cuerpo.push(caja(0.08, 2.35, 0.12, s * 0.36, 1.2, -0.12, GR));
      }
      cuerpo.push(caja(0.8, 0.08, 0.12, 0, 2.33, -0.12, GR));
      const mC = mat('monta', { vertexColors: true, roughness: 0.5, metalness: 0.15 });
      const c = new THREE.Mesh(unir(cuerpo), mC); c.castShadow = true; g.add(c);
      // operario
      const op = [cil(0.17, 0.62, 0, 1.38, -1.22, '#2F3B45', 10), cil(0.185, 0.3, 0, 1.52, -1.22, '#B9D33C', 10), caja(0.2, 0.2, 0.2, 0, 1.86, -1.2, '#C99878'), cil(0.14, 0.08, 0, 1.99, -1.2, '#F3F4F1', 12)];
      const o = new THREE.Mesh(unir(op), mC); o.castShadow = true; g.add(o);
      // mástil interior y carro portahorquillas
      const interior = new THREE.Mesh(unir([caja(0.07, 2.3, 0.1, -0.29, 1.2, -0.08, '#5A625D'), caja(0.07, 2.3, 0.1, 0.29, 1.2, -0.08, '#5A625D'), caja(0.65, 0.07, 0.1, 0, 2.3, -0.08, '#5A625D')]), mC);
      interior.castShadow = true; g.add(interior);
      const carro = new THREE.Group();
      const cp = [caja(0.9, 0.34, 0.05, 0, 0.2, -0.02, OS), caja(0.9, 0.05, 0.04, 0, 1.08, -0.02, OS)];
      for (const s of [-1, 1]) cp.push(caja(0.12, 0.045, 1.1, s * 0.3, -0.0225, 0.55, OS), caja(0.12, 0.42, 0.05, s * 0.3, 0.19, 0.01, OS));
      for (let k = 0; k < 5; k++) cp.push(caja(0.035, 0.75, 0.03, -0.4 + k * 0.2, 0.72, -0.02, OS));
      const cm = new THREE.Mesh(unir(cp), mC); cm.castShadow = true; carro.add(cm); g.add(carro);
      const faro = new THREE.Mesh(t(new THREE.CylinderGeometry(0.06, 0.06, 0.1, 10)), mat('baliza', { color: '#FFB020', emissive: '#FF9A00', emissiveIntensity: 1.2 }));
      faro.position.set(0.42, 2.24, -1.8); g.add(faro);
      const luz = new THREE.Mesh(t(new THREE.CircleGeometry(0.42, 28).rotateX(-PI / 2)), t(new THREE.MeshBasicMaterial({ color: '#3D7BFF', transparent: true, opacity: 0.42, depthWrite: false })));
      luz.position.set(0, 0.018, 3.1); g.add(luz);
      const altura = h => { carro.position.y = h; interior.position.y = Math.max(0, h - 1.2); };
      altura(0.12);
      return { g, altura, faro };
    };

    // Patio de maniobras (piso a y = -1,2) con demarcación por andén y zona de espera.
    const patio = (escena, andenes = B.andenes) => {
      const X0 = -34, X1 = 86, Z0 = B.zMuelle + 0.1, Z1 = 64, S = 12;
      const tx = textura((X1 - X0) * S, (Z1 - Z0) * S, (x, w, h) => {
        const px = v => (v - X0) * S, pz = v => (v - Z0) * S;
        x.fillStyle = '#D3D8D4'; x.fillRect(0, 0, w, h);
        const r = G.rng(4); x.globalAlpha = 0.05;
        for (let i = 0; i < 1600; i++) { x.fillStyle = r() > 0.5 ? '#9AA39D' : '#FFFFFF'; x.beginPath(); x.arc(r() * w, r() * h, 2 + r() * 14, 0, 7); x.fill(); }
        x.globalAlpha = 1;
        x.fillStyle = '#E2B23A';
        for (const ax of andenes) { x.fillRect(px(ax - 1.75) - 1, pz(B.zMuelle + 0.6), 3, 16 * S); x.fillRect(px(ax + 1.75) - 1, pz(B.zMuelle + 0.6), 3, 16 * S); }
        x.fillStyle = '#F7F7F4';
        x.setLineDash([3 * S, 2 * S]); x.strokeStyle = '#F7F7F4'; x.lineWidth = 3;
        x.beginPath(); x.moveTo(px(-30), pz(44.6)); x.lineTo(px(80), pz(44.6)); x.stroke(); x.setLineDash([]);
        PATIO.puestos.forEach(fx => x.strokeRect(px(fx - 0.6), pz(46), 18.2 * S, 3.8 * S));
        x.font = `600 ${1.3 * S}px "Instrument Sans", sans-serif`; x.fillStyle = 'rgba(70,80,74,.55)';
        x.fillText('Zona de espera', px(PATIO.puestos[0]), pz(52.4));
        x.fillText('Patio de maniobras', px(-24), pz(36.2));
        x.fillText('Entrada y salida', px(70), pz(62.4));
      });
      const p = new THREE.Mesh(t(new THREE.PlaneGeometry(X1 - X0, Z1 - Z0)), t(new THREE.MeshStandardMaterial({ map: tx, roughness: 0.95 })));
      p.rotation.x = -PI / 2; p.position.set((X0 + X1) / 2, B.patio + 0.005, (Z0 + Z1) / 2); p.receiveShadow = true; escena.add(p);
      const suelo = new THREE.Mesh(t(new THREE.PlaneGeometry(700, 700)), t(new THREE.MeshStandardMaterial({ color: '#E3E7E2', roughness: 1 })));
      suelo.rotation.x = -PI / 2; suelo.position.y = B.patio - 0.01; suelo.receiveShadow = true; escena.add(suelo);
      const via = new THREE.Mesh(t(new THREE.PlaneGeometry(700, 9)), t(new THREE.MeshStandardMaterial({ color: '#CBD0CC', roughness: 1 })));
      via.rotation.x = -PI / 2; via.position.set(0, B.patio, 69); via.receiveShadow = true; escena.add(via);
      // portería y aviso
      const port = new THREE.Mesh(unir([caja(3.2, 2.8, 2.6, PATIO.porteria[0], B.patio + 1.4, PATIO.porteria[1], '#F2F4F2'), caja(3.5, 0.18, 2.9, PATIO.porteria[0], B.patio + 2.9, PATIO.porteria[1], '#C9D0CC'), caja(0.04, 0.9, 1.8, PATIO.porteria[0] - 1.62, B.patio + 1.7, PATIO.porteria[1], '#2D3A40')]), mat('vcol2', { vertexColors: true, roughness: 0.6 }));
      port.castShadow = true; escena.add(port);
      return { textura: tx };
    };

    // Fachada de muelles: losa a 1,2 m sobre el patio, muro frontal cortado, puertas seccionales, sellos, topes y semáforos.
    const muelles = (escena, { alto = 4.4, andenes = B.andenes } = {}) => {
      const z = B.zMuelle, piezas = [], mMuro = mat('muro', { color: '#EEF0EE', roughness: 0.8 });
      const losa = new THREE.Mesh(t(new THREE.BoxGeometry(B.x1 - B.x0, -B.patio, 0.6).translate(0, B.patio / 2, z - 0.2)), mat('losa', { color: '#CDD2CE', roughness: 0.9 }));
      losa.receiveShadow = true; losa.castShadow = true; escena.add(losa);
      let x = B.x0;
      const huecos = andenes.map(a => [a - 1.6, a + 1.6]);
      for (const [a, b] of huecos) { if (a > x) piezas.push(caja(a - x, alto, 0.2, (a + x) / 2, alto / 2, z, 1)); piezas.push(caja(b - a, alto - 3.3, 0.2, (a + b) / 2, 3.3 + (alto - 3.3) / 2, z, 1)); x = b; }
      piezas.push(caja(B.x1 - x, alto, 0.2, (B.x1 + x) / 2, alto / 2, z, 1));
      const muro = new THREE.Mesh(unir(piezas), mat('muroV', { vertexColors: true, color: '#EEF0EE', roughness: 0.8 }));
      muro.castShadow = muro.receiveShadow = true; escena.add(muro);
      const sellos = [], topes = [], niveladores = [];
      andenes.forEach(a => {
        sellos.push(caja(0.32, 3.5, 0.34, a - 1.76, 1.75, z + 0.27, '#2E3331'), caja(0.32, 3.5, 0.34, a + 1.76, 1.75, z + 0.27, '#2E3331'), caja(3.84, 0.5, 0.34, a, 3.4, z + 0.27, '#2E3331'));
        topes.push(caja(0.28, 0.4, 0.18, a - 1.25, -0.45, z + 0.19, '#1F2321'), caja(0.28, 0.4, 0.18, a + 1.25, -0.45, z + 0.19, '#1F2321'));
        niveladores.push(caja(2.2, 0.03, 1.4, a, 0.012, z - 0.75, '#7C8682'));
      });
      escena.add(new THREE.Mesh(unir(sellos), mat('vcolMate', { vertexColors: true, roughness: 0.9 })));
      escena.add(new THREE.Mesh(unir(topes), mat('vcolMate', { vertexColors: true, roughness: 0.9 })));
      const niv = new THREE.Mesh(unir(niveladores), mat('vcolMet', { vertexColors: true, roughness: 0.5, metalness: 0.5 })); niv.receiveShadow = true; escena.add(niv);
      // puertas: una malla por andén para poder abrirlas
      const txPuerta = textura(64, 128, (c, w, h) => { c.fillStyle = '#E9ECEA'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(24,33,28,.13)'; for (let k = 1; k < 8; k++) c.fillRect(0, k * h / 8 - 1, w, 2); c.fillStyle = 'rgba(47,98,181,.35)'; c.fillRect(0, h * 0.25, w, 3); });
      const geoP = t(new THREE.BoxGeometry(3.2, 3.3, 0.06).translate(0, 1.65, 0));
      const mP = t(new THREE.MeshStandardMaterial({ map: txPuerta, roughness: 0.5, metalness: 0.2 }));
      const geoL = t(new THREE.BoxGeometry(0.22, 0.42, 0.12));
      const puertas = andenes.map((a, i) => {
        const p = new THREE.Mesh(geoP, mP); p.position.set(a, 0, z - 0.02); p.castShadow = true; escena.add(p);
        const sem = new THREE.Mesh(geoL, t(new THREE.MeshStandardMaterial({ color: '#59615D', emissive: '#000000', roughness: 0.4 })));
        sem.position.set(a + 2.25, 1.1, z + 0.12); escena.add(sem);
        return { malla: p, semaforo: sem, abierta: 0, x: a, i };
      });
      const abrir = (pu, k) => { pu.abierta = k; pu.malla.scale.y = 1 - 0.94 * k; pu.malla.position.y = 3.3 * 0.94 * k; };
      const semaforo = (pu, estado) => {
        const c = estado === 'ok' ? '#2E9E5B' : estado === 'alerta' ? '#E0A526' : estado === 'mal' ? '#D2463C' : null;
        pu.semaforo.material.color.set(c || '#59615D'); pu.semaforo.material.emissive.set(c || '#000000'); pu.semaforo.material.emissiveIntensity = c ? 1.4 : 0;
      };
      return { puertas, abrir, semaforo };
    };

    const dispose = () => recursos.forEach(r => r.dispose?.());
    return { t, caja, cil, barra, unir, pintar, mat, textura, lin, geoBase, geoCarga, camion, montacargas, patio, muelles, dispose };
  };

  // Curva de la trasera del camión al reversar desde el carril hasta el andén con centro en x = ax.
  L.curvaReversa = (THREE, ax) => new THREE.CatmullRomCurve3([[ax - 11, PATIO.carril], [ax - 3.5, PATIO.carril - 0.5], [ax - 0.3, 35.5], [ax, 28], [ax, B.zCamion]].map(([x, z]) => new THREE.Vector3(x, 0, z)));

  // ---------- inventario de la bodega ----------
  const FORZADO = { 'PREM-HUE-400': [26, 2], 'GATI-45': [38, 2], 'TOMD-ADU-25': [41, 2], 'BRFD-PATR-15': [33, 3], 'MICH-SACH-4': [52, 1], 'BRFC-VSEN-15': [64, 1], 'ARTU-CAR-1230': [80, 1], 'TOMD-CMG-15': [58, 3], 'TOMC-ACT-10': [70, 2] };
  const AHORA = 11 + 20 / 60;
  const loteDe = (p, dias, r) => {
    const f = G.masDias(dias - VIDA[tipoVida(p)]);
    return `L${pad(f.getFullYear() % 100)}${pad(f.getMonth() + 1)}-${100 + Math.floor(r() * 880)}`;
  };
  const codigo = q => `${q.letra}-${pad(q.j * 2 + (q.s < 0 ? 1 : 2))}-${q.l + 1}-${q.k + 1}`;

  // Estado de cada turno en la bodega (pallets hechos y en proceso por línea), creado cuando el turno llega al andén.
  const estadoTurno = (ses, T, h) => {
    if (ses.porTurno[T.id]) return ses.porTurno[T.id];
    const hechos = Math.round(clamp((h - T.ini) / (T.fin - T.ini), 0, 1) * T.pallets);
    const lineas = T.lineas.map(l => ({ sku: l.sku, unidades: l.unidades, total: Math.max(1, Math.ceil(l.pallets - 0.02)), hechas: 0, enProceso: 0 }));
    let exceso = lineas.reduce((s, l) => s + l.total, 0) - T.pallets;
    for (let i = lineas.length - 1; exceso > 0 && i >= 0; i--) { const q = Math.min(exceso, lineas[i].total - 1); lineas[i].total -= q; exceso -= q; }
    let k = hechos; for (const l of lineas) { const n = Math.min(k, l.total); l.hechas = n; k -= n; }
    return (ses.porTurno[T.id] = { T, hechos, lineas, enCamino: 0 });
  };
  // Qué turno ocupa cada andén a la hora h (los recibos que no llegan hoy no ocupan andén)
  L.muellesEn = (ses, h) => B.andenes.map((_, d) => {
    const T = (L.turnos ? L.turnos() : []).find(x => x.anden === d + 1 && !x.noLlega && x.ini <= h + 0.001 && h < x.fin);
    return T ? estadoTurno(ses, T, h) : null;
  });

  // Pallets de una referencia con el stock de ahora, en el orden en que vencen: los que había a las 11:20 más lo que ha entrado, sin
  // los que ya salieron (primero los que vencen antes) ni las unidades que están `aparte`.
  const palletsDe = (p, aparte = 0) => {
    const hay = G.inventario?.existe(p.sku), stock = Math.max(0, (hay ? G.inventario.stock(p.sku) : p.stock) - aparte);
    const entro = hay ? G.inventario.registro.reduce((s, m) => s + (m.sku === p.sku && m.delta > 0 ? m.delta : 0), 0) : 0;
    const n = Math.ceil(stock / p.porPallet), total = Math.max(n, Math.ceil((p.stock + entro) / p.porPallet)), lista = [];
    const r = G.rng(hash(p.sku) + 11), vida = VIDA[tipoVida(p)];
    const forz = FORZADO[p.sku];
    let dias = forz ? forz[0] : Math.round(Math.min(vida * 0.86, 95 + p.cobertura * 1.5 + r() * 170));
    let enLote = 0, tam = forz ? forz[1] : 2 + Math.floor(r() * 8), lote = loteDe(p, dias, r);
    for (let k = 0; k < total; k++) {
      if (enLote >= tam) { enLote = 0; tam = 3 + Math.floor(r() * 9); dias += 20 + Math.floor(r() * 45); lote = loteDe(p, dias, r); }
      enLote++;
      if (k >= total - n) lista.push({ sku: p.sku, p, lote, vence: Math.min(dias, vida - 10), unidades: k < total - 1 ? p.porPallet : stock - (n - 1) * p.porPallet, zona: null, q: null, estado: '' });
    }
    return lista;
  };
  // Deja frente a cada andén los primeros pallets de la carga de su turno; de cada referencia, los que vencen antes.
  const ALIST = [3, 3, 1, 2];
  const alistar = (pallets, muelles, libre) => {
    for (let d = 0; d < 4; d++) {
      const Mh = muelles[d]; if (!Mh || Mh.T.tipo !== 'Cargue') continue;
      const puestos = [0, 1, 2].filter(k => !pallets.some(y => y.zona === 'despacho' && y.spot.d === d && y.spot.k === k));
      for (let k = 0; k < ALIST[d] && puestos.length; k++) {
        const li = Mh.lineas.findIndex(l => l.hechas + l.enProceso < l.total); if (li < 0) break;
        const x = pallets.filter(y => y.sku === Mh.lineas[li].sku && libre(y)).sort((a, b) => a.vence - b.vence)[0];
        Mh.lineas[li].enProceso++;
        if (!x) continue;
        if (x.q) { x.de = x.q; x.q.pallet = null; x.q = null; }
        Object.assign(x, { zona: 'despacho', spot: { d, k: puestos.shift() }, turno: Mh.T.id, linea: li, estado: `Alistado para ${Mh.T.cliente}, andén ${d + 1}` });
      }
    }
  };

  function construirInventario() {
    const pallets = L.catalogo().flatMap(p => palletsDe(p)), h0 = L.horaReloj ? L.horaReloj() : AHORA;
    const ses = { porTurno: {}, montas: null, modo: 'marca', h0 };
    const tomar = (sku, ultimo = false) => pallets.filter(x => x.sku === sku && !x.zona).sort((a, b) => (ultimo ? b.vence - a.vence : a.vence - b.vence))[0];
    // andenes en uso a las 11:20 según la programación de apps/andenes.js; cada línea lleva lo hecho y lo que está en proceso
    const turnos = L.turnos ? L.turnos() : [];
    const muelles = L.muellesEn(ses, h0);
    alistar(pallets, muelles, x => !x.zona);
    ['MICH-SACH-4', 'MOUS-POL-415', 'PREM-HUE-400', 'KING-CAF-45'].forEach((sku, k) => {
      const x = pallets.filter(y => y.sku === sku && !y.zona).sort((a, b) => a.unidades - b.unidades)[0];
      if (x) Object.assign(x, { zona: 'alistamiento', spot: { k }, estado: 'En alistamiento: se arman pedidos de tiendas de barrio y veterinarias' });
    });
    ['BRFC-WADU-3', 'MICH-TOFU-25', 'KING-CAF-45'].forEach((sku, k) => {
      const x = tomar(sku); if (x) Object.assign(x, { zona: 'cuarentena', spot: { k }, estado: 'Devolución de Agrocampo por empaque averiado. Calidad la revisa hoy.' });
    });

    // posiciones de rack y ubicación por rotación (lo de más salida, adelante y abajo)
    const posiciones = [];
    B.pasillos.forEach(([letra, ax], a) => [-1, 1].forEach(s => {
      for (let j = 0; j < B.bahias; j++) for (let k = 0; k < 2; k++) for (let l = 0; l < 4; l++) {
        posiciones.push({ a, s, j, k, l, letra, ax, x: ax + s * 2.2, z: B.zRack - j * B.bahia - 0.7 - k * 1.3, y: B.niveles[l], yaw: s > 0 ? -PI / 2 : PI / 2, pallet: null });
      }
    }));
    posiciones.forEach(q => { q.codigo = codigo(q); });
    const rr = G.rng(99), sesgo = [0, -0.5, 0.3, 1.1, 1.9];
    posiciones.forEach(q => { q.score = q.j * 1.0 + q.l * 1.25 + sesgo[q.a] + rr() * 2.6; });
    const enRack = pallets.filter(x => !x.zona);
    const dispo = new Set([...posiciones].sort((a, b) => a.score - b.score).slice(0, enRack.length));
    const grupos = new Map();
    enRack.forEach(x => { if (!grupos.has(x.sku)) grupos.set(x.sku, []); grupos.get(x.sku).push(x); });
    const orden = [...grupos.values()].sort((a, b) => a[0].p.cobertura - b[0].p.cobertura);
    const dist = (q, s) => (q.a !== s.a ? 9 : 0) + (q.s !== s.s ? 2.5 : 0) + Math.abs(q.j - s.j) * 1.2 + Math.abs(q.k - s.k) * 0.6 + Math.abs(q.l - s.l) * 0.8;
    for (const g of orden) {
      g.sort((a, b) => a.vence - b.vence);
      let semilla = null;
      for (const q of dispo) if (!semilla || q.score < semilla.score) semilla = q;
      for (const x of g) {
        let mejor = null, md = 1e9;
        for (const q of dispo) { const dd = dist(q, semilla) + q.score * 0.04; if (dd < md) { md = dd; mejor = q; } }
        if (!mejor) { x.zona = 'oculto'; continue; }
        dispo.delete(mejor); mejor.pallet = x; x.q = mejor; x.zona = 'rack';
      }
    }
    // algunos de alta rotación quedaron arriba o al fondo (lo detecta el modo de rotación)
    const r2 = G.rng(5);
    const altas = enRack.filter(x => x.q && x.p.rot === 'alta' && x.q.l <= 1 && x.q.j <= 2);
    const malas = enRack.filter(x => x.q && x.p.rot === 'baja' && (x.q.l >= 2 || x.q.j >= 4));
    for (let k = 0; k < 9 && altas.length && malas.length; k++) {
      const A = altas.splice(Math.floor(r2() * altas.length), 1)[0], Z = malas.splice(Math.floor(r2() * malas.length), 1)[0];
      const qa = A.q, qz = Z.q; A.q = qz; qz.pallet = A; Z.q = qa; qa.pallet = Z;
    }
    // movimientos que ya pasaron antes de abrir la vista, sacados de los mismos datos
    const nombre = sku => L.producto(sku)?.corto || sku;
    const feed = [];
    const M0 = muelles[0], M2 = muelles[3], R = muelles[4];
    const prox = turnos.filter(T => T.compras && !T.noLlega && T.ini > h0).sort((a, b) => a.ini - b.ini)[0];
    if (prox) feed.push({ h: G.hora(h0), txt: `Compras confirma ${G.esc(prox.documento)} con placa ${prox.placa}: llega a las ${G.hora(prox.llegada)} al andén ${prox.anden}.` });
    void R;
    if (M0) { const l = [...M0.lineas].reverse().find(x => x.hechas > 0) || M0.lineas[0]; feed.push({ h: '11:18', txt: `<b>M-01</b> cargó ${G.esc(nombre(l.sku))} en ${M0.T.placa} para ${G.esc(M0.T.cliente)}: ${M0.hechos} de ${M0.T.pallets}.` }); }
    if (M2) { const x = pallets.find(y => y.zona === 'despacho' && y.spot.d === 3); if (x) feed.push({ h: '11:16', txt: `<b>M-02</b> bajó ${G.esc(x.p.corto)} del nivel 4 para el andén 4, que va tarde.` }); }
    const d1 = turnos.find(T => T.envio === 'd1funza');
    if (d1) feed.push({ h: G.hora(d1.fin + 0.05), txt: `Salió ${d1.placa} con el ${d1.documento.toLowerCase()} de D1 hacia ${G.esc(d1.destino)}. Comercial lo sigue en Pedidos en ruta.` });
    return Object.assign(ses, { pallets, posiciones, muelles, feed });
  }

  // Pone al día una bodega que ya se vio: salen o entran solo los pallets que explican el stock de ahora y los demás siguen en su
  // puesto. Salen primero los alistados para un camión que ya se fue y después los que vencen antes.
  const alDia = ses => {
    const h = L.horaReloj ? L.horaReloj() : AHORA, turnos = L.turnos ? L.turnos() : [], fin = id => turnos.find(T => T.id === id)?.fin ?? 0;
    // Lo que se alistó aquí mismo sin que nadie lo viera (previos) vuelve a su puesto: se calcula otra vez para esta hora.
    ses.pallets.forEach(x => { if (x.zona === 'despacho' && ses.previos?.has(x.turno)) { Object.assign(x, { zona: 'rack', q: x.de, estado: '', turno: null }); x.q.pallet = x; } });
    ses.previos?.forEach(id => { delete ses.porTurno[id]; });
    const ubicar = x => {
      const q = ses.posiciones.filter(p => !p.pallet && !p.reservada).sort((a, b) => a.score - b.score)[0] || null;
      Object.assign(x, { zona: q ? 'rack' : 'oculto', q, estado: '', turno: null }); if (q) q.pallet = x;
    };
    // El stock todavía cuenta lo que subió a un camión que no ha salido, y aún no cuenta lo que bajó de uno que no ha terminado.
    const enStock = x => (x.zona === 'camion' ? x.turno && fin(x.turno) > h : !x.recibo || fin(x.recibo) <= h);
    const orden = x => (x.zona === 'despacho' && x.turno && fin(x.turno) <= h ? 0 : x.zona === 'rack' && !x.reservado ? 1 : 2);
    // Lo que subió a un camión que SAP todavía no registró: SAP lo cuenta y la bodega ya no lo tiene. Se deja quieto para el reintento.
    const aparte = new Set([...(ses.sinRegistrar?.values() || [])].flatMap(([picks]) => picks));
    for (const p of L.catalogo()) {
      const debe = palletsDe(p, [...aparte].reduce((s, x) => s + (x.sku === p.sku ? x.unidades : 0), 0)), und = debe.map(x => x.unidades);
      const hay = ses.pallets.filter(x => x.sku === p.sku && !aparte.has(x) && enStock(x)), sobran = hay.length - debe.length;
      const salen = hay.filter(x => x.zona !== 'camion').sort((a, b) => orden(a) - orden(b) || a.vence - b.vence).slice(0, Math.max(0, sobran));
      salen.forEach(x => { if (x.q) { x.q.pallet = null; x.q = null; } Object.assign(x, { zona: 'camion', turno: null }); }); // el stock ya no los cuenta
      const entran = sobran < 0 ? debe.slice(sobran) : [];
      entran.forEach(ubicar); ses.pallets.push(...entran);
      [...hay.filter(x => !salen.includes(x)), ...entran].sort((a, b) => a.vence - b.vence).forEach((x, k) => { if (k < und.length) x.unidades = und[k]; });
    }
    ses.pallets.filter(x => x.zona === 'despacho' && x.turno && fin(x.turno) <= h).forEach(ubicar); // lo que sobró de un cargue vuelve al rack
    const vistos = { ...ses.porTurno };
    alistar(ses.pallets, L.muellesEn(ses, h).map(Mh => (Mh && !vistos[Mh.T.id] ? Mh : null)), x => x.zona === 'rack' && !x.reservado);
    ses.previos = new Set(Object.keys(ses.porTurno).filter(id => !vistos[id]));
    return ses;
  };
  // Estado de la sesión: uno solo para la Bodega en 3D, Andenes de hoy y la portada. Cambiar de vista no lo borra. Quien lo pide lo
  // recibe al día con el inventario y con los turnos de esta hora, salvo mientras la Bodega está abierta (ella misma mueve sus pallets).
  let _ses = null, movidos = false, minuto = -1;
  G.escuchar?.('inventario', () => { movidos = true; });
  L.sesion = () => {
    const m = Math.floor((L.horaReloj ? L.horaReloj() : AHORA) * 60);
    if (_ses && (_ses.abierta || (!movidos && m === minuto))) return _ses;
    movidos = false; minuto = m;
    return (_ses = _ses && 'abierta' in _ses ? alDia(_ses) : construirInventario()); // si nadie ha entrado a la Bodega, se arma otra vez
  };
  L.reiniciar = () => { _ses = null; };
  G.escuchar?.('reinicio', () => { _ses = null; });
  // Un despacho hecho desde otra área también saca pallets. Mientras nadie haya abierto la Bodega en 3D (ahí nace ses.pedidos)
  // no hay trabajo que perder: se vuelve a armar con lo que quedó.
  G.escuchar?.('inventario', m => { if (m.motivo === 'Despacho' && !_ses?.pedidos) _ses = null; });

  // Pedidos aprobados en SAP que todavía no tienen turno de cargue: se despachan desde la Bodega en 3D.
  // Clientes del portafolio (G.clientes), destino = clave de G.ciudades, líneas en pallets completos. Inventados.
  // Pedidos de venta desde el 45321 (Comercial usa del 45190 al 45299 y los turnos propios del 45301 al 45312).
  const PEDIDOS = [
    { pedido: 45321, cliente: 'Pet Market Santander', destino: 'bucaramanga', compromiso: 'Entrega mañana 2:00 p. m.', nota: 'Se quedó sin Tommy Dog de 15 kg el sábado.', lineas: [['TOMD-ADU-15', 2], ['BRFC-PSAL-10', 1], ['GATI-45', 1]] },
    { pedido: 45322, cliente: 'Distrimascotas del Caribe', destino: 'barranquilla', compromiso: 'Entrega el miércoles', nota: 'Reposición quincenal de arenas y cachorros.', lineas: [['FOFI-MAN-10', 2], ['TOMD-CMG-15', 1], ['TOMC-ACT-10', 1]] },
    { pedido: 45323, cliente: 'Amazonía Pets', destino: 'florencia', compromiso: 'Entrega el miércoles', nota: 'Primer pedido después del acuerdo de pago.', lineas: [['TOMD-ADU-25', 1], ['TOMD-ARP-8', 1], ['PREM-HUE-400', 1]] },
    { pedido: 45324, cliente: 'Café Pets', destino: 'pereira', compromiso: 'Entrega mañana 10:00 a. m.', nota: 'Pedido del vendedor del Eje para la feria de mascotas.', lineas: [['BRFD-PATR-15', 2], ['KING-CAF-45', 1], ['TOMC-CAS-15', 1]] },
    { pedido: 45325, cliente: 'Llanopets', destino: 'villavicencio', compromiso: 'Entrega mañana 4:00 p. m.', nota: 'Segundo pedido de la semana.', lineas: [['BRFD-PRGR-20', 1], ['FOFI-MAN-10', 1], ['TOMD-ADU-15', 1]] },
    { pedido: 45326, cliente: 'Casanare Agro', destino: 'yopal', compromiso: 'Entrega el jueves', nota: 'Lo pidió por WhatsApp a las 10:52.', lineas: [['GATI-45', 1], ['TOMD-CMG-15', 1], ['BRFD-PATR-15', 1]] },
  ];
  // Camiones de la flota de Gesto para estos pedidos (placas y conductores inventados).
  const FLOTA_PROPIA = [['TKS 318', 'Fabio Andrés Rojas'], ['WNP 774', 'Leonardo Gaitán'], ['SVR 452', 'John Edison Peña'], ['JMX 609', 'Ricardo Villamil'], ['GKL 236', 'Arley Muñoz'], ['UHT 851', 'Nelson Bermúdez']];
  // Turnos que se despacharon antes de su hora desde la bodega: se guarda la hora original para el reinicio.
  const adelantados = new Map();
  G.escuchar?.('reinicio', () => { adelantados.forEach((fin, T) => { T.fin = fin; }); adelantados.clear(); });
  const CIUDAD_TXT = { bucaramanga: 'Bucaramanga', barranquilla: 'Barranquilla', florencia: 'Florencia', pereira: 'Pereira', villavicencio: 'Villavicencio', yopal: 'Yopal', bogota: 'Bogotá', medellin: 'Medellín' };
  const sinTilde = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, '');
  const claveCiudad = txt => Object.keys(G.ciudades || {}).find(k => k !== 'cota' && sinTilde(txt).includes(k.toLowerCase())) || 'bogota';

  // Resumen barato para la portada (sin three): lee el mismo estado de la sesión que la Bodega en 3D.
  L.resumen = (hora = L.horaReloj ? L.horaReloj() : AHORA) => {
    L.sincronizar?.();
    const ses = L.sesion(), Ts = L.turnos ? L.turnos() : [];
    const ocupadas = ses.posiciones.filter(q => q.pallet).length, posiciones = ses.posiciones.length;
    const andenes = B.andenes.map((_, d) => {
      const T = Ts.find(x => x.anden === d + 1 && !x.noLlega && x.ini <= hora && hora < x.fin);
      const P = !T && Ts.find(x => x.anden === d + 1 && !x.noLlega && x.llegada <= hora && hora < x.ini);
      const U = T || P;
      return { n: d + 1, estado: T ? 'muelle' : P ? 'patio' : 'libre', cliente: U ? U.cliente : '', tipo: U ? U.tipo : '', placa: U ? U.placa : '', avance: T ? clamp((hora - T.ini) / (T.fin - T.ini), 0, 1) : 0 };
    });
    return {
      posiciones, ocupadas, pct: ocupadas / posiciones * 100,
      pallets: ses.pallets.filter(x => x.zona && x.zona !== 'camion' && x.zona !== 'oculto').length,
      andenes, enMuelle: andenes.filter(a => a.estado === 'muelle').length,
      enPatio: Ts.filter(x => !x.noLlega && x.llegada <= hora && hora < x.ini).length,
      horaTexto: G.hora(hora),
    };
  };

  // ---------- colores ----------
  const VENCE = [['Menos de 45 días', '#D2463C', d => d < 45], ['45 a 90 días', '#E3A21A', d => d < 90], ['90 a 180 días', '#A8D2B4', d => d < 180], ['Más de 180 días', '#4E9A6C', () => true]];
  const ROT = { alta: ['Alta: menos de 15 días de inventario', '#1F6B43'], media: ['Media: de 15 a 45 días', '#82B394'], baja: ['Baja: más de 45 días', '#D9C79F'] };
  const FANTASMA = '#F0F2F0';

  G.estilo('bodega', `
    #bod-q::-webkit-search-cancel-button{-webkit-appearance:none;appearance:none;display:none}
    .bod{position:relative;margin:-18px -20px -20px;height:calc(100% + 38px);min-height:560px;overflow:hidden;background:#EDF0EC}
    .bod-3d{position:absolute;inset:0;z-index:0}
    .bod-3d canvas{display:block;outline:none}
    .bod-3d canvas:focus-visible{outline:2px solid var(--ac);outline-offset:-4px}
    .bod-cargando{position:absolute;inset:0;display:grid;place-items:center;color:var(--tinta-2);gap:10px;font-size:14px}
    .bod-etqs{position:absolute;inset:0;pointer-events:none}
    .bod-card{background:rgba(255,255,255,.965);border:1px solid var(--linea);border-radius:14px;box-shadow:0 1px 2px rgba(24,33,28,.05),0 12px 32px rgba(24,33,28,.09);padding:14px 16px;pointer-events:auto}
    .bod-izq,.bod-der{position:absolute;top:16px;bottom:16px;display:flex;flex-direction:column;gap:12px;pointer-events:none;z-index:5}
    .bod-izq{left:16px;width:296px}
    .bod-der{right:16px;width:328px}
    .bod-tit{display:flex;align-items:center;justify-content:space-between;gap:8px}
    .bod-tit h1{font-size:19px;letter-spacing:-.02em}
    .bod-vivo{display:inline-flex;align-items:center;gap:7px;font-size:12px;color:var(--tinta-2);white-space:nowrap}
    .bod-vivo b{font-weight:600;color:var(--tinta);font-variant-numeric:tabular-nums}
    .bod-dir{font-size:12px;color:var(--tinta-3);margin-top:2px;line-height:1.35}
    .bod-buscar{position:relative;margin-top:12px}
    .bod-buscar input{width:100%;padding:9px 34px 9px 34px;font-size:13.5px;border-radius:10px;background:var(--hundido)}
    .bod-buscar svg{position:absolute;left:11px;top:50%;transform:translateY(-50%);color:var(--tinta-3);pointer-events:none}
    .bod-limpiar{position:absolute;right:6px;top:50%;transform:translateY(-50%);width:24px;height:24px;border-radius:7px;display:grid!important;place-items:center;color:var(--tinta-2)!important;font-size:16px}
    .bod-limpiar[hidden]{display:none!important}
    .bod-limpiar:hover{background:var(--panel-2)!important}
    .bod-sug{position:absolute;left:0;right:0;top:calc(100% + 6px);background:#fff;border:1px solid var(--linea);border-radius:12px;box-shadow:var(--sombra-alta);padding:5px;z-index:20;max-height:330px;overflow:auto}
    .bod-sug button{display:grid!important;grid-template-columns:10px 1fr auto;align-items:center;gap:9px;width:100%;padding:7px 9px!important;border-radius:8px;font-size:13px}
    .bod-sug button:hover,.bod-sug button.on{background:var(--verde-suave)!important}
    .bod-sug i{width:9px;height:9px;border-radius:50%;background:var(--c)}
    .bod-sug small{color:var(--tinta-3);font-size:11.5px;white-space:nowrap}
    .bod-sug .vacio{padding:8px 10px;color:var(--tinta-3);font-size:12.5px}
    .bod-res{margin-top:12px;border-top:1px solid var(--linea);padding-top:11px}
    .bod-res-cab{display:flex;align-items:baseline;justify-content:space-between;gap:8px}
    .bod-res-cab b{font-size:13.5px;line-height:1.3}
    .bod-res-n{font-size:12px;color:var(--tinta-2);margin-top:2px}
    .bod-res ul{list-style:none;margin:8px 0 0;padding:0;display:grid;gap:2px;max-height:150px;overflow:auto}
    .bod-res li button{display:grid!important;grid-template-columns:76px 1fr auto;gap:8px;width:100%;padding:5px 7px!important;border-radius:7px;font-size:12px;align-items:center}
    .bod-res li button:hover{background:var(--panel-2)!important}
    .bod-res li code{font-family:inherit;font-weight:600;font-variant-numeric:tabular-nums}
    .bod-res li span{color:var(--tinta-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .bod-ocup h2,.bod-feed h2,.bod-modos h2{font-size:14px}
    .bod-ocup-tot{display:flex;align-items:flex-end;gap:12px;margin:8px 0 4px}
    .bod-ocup-tot b{font-size:34px;font-weight:600;letter-spacing:-.03em;line-height:1;font-variant-numeric:tabular-nums}
    .bod-ocup-tot span{font-size:12px;color:var(--tinta-2);line-height:1.35;padding-bottom:2px}
    .bod-pas{display:grid;gap:3px;margin:10px 0 0;padding:0;list-style:none}
    .bod-pas button{width:calc(100% + 12px);display:grid!important;grid-template-columns:62px 1fr 42px;align-items:center;gap:10px;padding:4px 6px!important;margin:0 -6px;border-radius:7px;font-size:12.5px;color:var(--tinta-2)!important}
    .bod-pas button:hover,.bod-pas button.on{background:var(--verde-suave)!important;color:var(--tinta)!important}
    .bod-pas .barra-o{height:8px;border-radius:4px;background:var(--panel-2);overflow:hidden;position:relative}
    .bod-pas .barra-o i{position:absolute;inset:0 auto 0 0;background:var(--ac);border-radius:4px;transition:width .5s}
    .bod-pas .barra-o i.alta{background:#C98A0E}
    .bod-pas em{font-style:normal;text-align:right;font-variant-numeric:tabular-nums;color:var(--tinta)}
    .bod-fuera{margin-top:10px;font-size:12px;color:var(--tinta-3);line-height:1.45}
    .bod-feed{flex:1;min-height:0;display:flex;flex-direction:column}
    .bod.con-res .bod-feed{display:none}
    .bod-feed-cab{display:flex;justify-content:space-between;align-items:baseline}
    .bod-reini{font-size:12px;color:var(--tinta-2)!important;text-decoration:underline;text-underline-offset:2px}
    .bod-reini:hover{color:var(--tinta)!important}
    .bod-orden{list-style:none;margin:0 0 12px;padding:10px 12px;border-radius:10px;background:var(--verde-suave);display:grid;gap:6px;font-size:12.5px}
    .bod-orden li{position:relative;padding-left:20px;color:var(--tinta-3)}
    .bod-orden li::before{content:'';position:absolute;left:0;top:4px;width:10px;height:10px;border-radius:50%;border:2px solid var(--linea-2);background:#fff}
    .bod-orden li.hecho{color:var(--tinta)} .bod-orden li.hecho::before{background:var(--ac);border-color:var(--ac)}
    .bod-orden li.ahora{color:var(--tinta);font-weight:600} .bod-orden li.ahora::before{border-color:var(--ac)}
    .bod-orden small{display:block;font-weight:400;color:var(--tinta-3);font-size:11.5px}
    .bod-feed ol{list-style:none;margin:8px 0 0;padding:0;display:grid;gap:2px;overflow:hidden;align-content:start;-webkit-mask-image:linear-gradient(#000 78%,transparent);mask-image:linear-gradient(#000 78%,transparent)}
    .bod-feed li button{display:grid!important;grid-template-columns:40px 1fr;gap:8px;padding:6px 6px!important;margin:0 -6px;border-radius:8px;font-size:12.3px;line-height:1.38;color:var(--tinta-2)!important;width:calc(100% + 12px)}
    .bod-feed li button:hover{background:var(--panel-2)!important}
    .bod-feed li b{color:var(--tinta);font-weight:600}
    .bod-feed time{font-variant-numeric:tabular-nums;color:var(--tinta-3);font-size:11.5px;padding-top:1px}
    .bod-feed li.nuevo{animation:bodEntra .5s ease-out}
    @keyframes bodEntra{from{opacity:0;transform:translateY(-6px)}}
    .bod-modos .segm{display:flex;margin-top:10px}
    .bod-modos .segm button{flex:1;text-align:center!important}
    .bod-ley{display:grid;gap:5px;margin-top:12px;font-size:12px;color:var(--tinta-2)}
    .bod-ley.marcas{grid-template-columns:1fr 1fr;column-gap:12px}
    .bod-ley span{display:grid;grid-template-columns:10px 1fr auto;align-items:center;gap:7px;white-space:nowrap}
    .bod-ley span em{font-style:normal;color:var(--tinta-3);font-variant-numeric:tabular-nums}
    .bod-ley i{width:10px;height:10px;border-radius:3px;background:var(--c)}
    .bod-ley b{font-weight:500;overflow:hidden;text-overflow:ellipsis}
    .bod-idea{margin-top:12px;padding:10px 12px;border-radius:10px;background:var(--verde-suave);font-size:12.5px;line-height:1.45;color:var(--tinta)}
    .bod-idea.alerta{background:rgba(201,138,14,.09)}
    .bod-idea.mal{background:rgba(210,70,60,.07)}
    .bod-idea button{margin-top:6px;font-weight:600;color:var(--ac)!important;font-size:12.5px}
    .bod-idea button:hover{text-decoration:underline}
    .bod-ficha{padding:0;overflow:hidden;display:flex;flex-direction:column;min-height:0;position:relative;animation:bodFicha .35s cubic-bezier(.2,.8,.2,1)}
    .bod-ficha[hidden]{display:none}
    @keyframes bodFicha{from{opacity:0;transform:translateX(18px)}}
    .bod-ficha-cab{display:grid;grid-template-columns:72px 1fr;gap:12px;align-items:center;padding:12px 38px 11px 12px;border-bottom:1px solid var(--linea)}
    .bod-foto{width:72px;height:72px;flex:none;background:#fff;border:1px solid var(--linea);border-radius:12px;display:grid;place-items:center;overflow:hidden}
    .bod-foto img{max-height:66px;max-width:66px;object-fit:contain}
    .bod-foto .ini{width:54px;height:54px;border-radius:14px;display:grid;place-items:center;color:#fff;font-weight:700;font-size:22px;background:var(--c)}
    .bod.con-ficha #bod-ley{display:none}
    .bod-ficha-cuerpo{padding:13px 16px 15px;overflow:auto;min-height:0}
    .bod-ficha-marca{display:flex;align-items:center;gap:7px;font-size:12px;color:var(--tinta-2)}
    .bod-ficha-marca i{width:9px;height:9px;border-radius:3px;background:var(--c)}
    .bod-ficha h2{font-size:16px;line-height:1.25;margin:4px 0 0}
    .bod-ficha dl{display:grid;grid-template-columns:84px 1fr;gap:5px 10px;margin:0;font-size:12.8px}
    .bod-ficha dt{color:var(--tinta-3)}
    .bod-ficha dd{margin:0;font-variant-numeric:tabular-nums}
    .bod-ficha dd small{display:block;color:var(--tinta-3);font-size:11.5px}
    .bod-ficha .nota{margin-top:10px;font-size:12px;color:var(--tinta-2);line-height:1.45;padding:8px 10px;background:var(--hundido);border-radius:9px}
    .bod-ficha .fila-btn{margin-top:12px}
    .bod-ficha .fila-btn .btn{padding:9px 14px!important;font-size:13px}
    .bod-cerrar{position:absolute;top:8px;right:8px;width:28px;height:28px;border-radius:8px;display:grid!important;place-items:center;font-size:18px;color:var(--tinta-2)!important;background:rgba(255,255,255,.9)!important;z-index:2}
    .bod-cerrar:hover{background:var(--panel-2)!important}
    .bod-cams{position:absolute;left:50%;bottom:16px;transform:translateX(-50%);display:flex;align-items:center;gap:10px;z-index:5;padding:5px;border-radius:12px}
    .bod-cams[hidden]{display:none}
    .bod-cams .segm{background:transparent;border:0;padding:0}
    .bod-cams .ayuda{font-size:11.5px;color:var(--tinta-3);padding:0 8px 0 4px;white-space:nowrap}
    .bod-cams .segm button,.bod-cams .bod-calor-btn{white-space:nowrap}
    @media (max-width:1640px){.bod-cams .ayuda{display:none}}
    .bod-anden{background:#fff;border-radius:999px;padding:3px;font:12px/1.3 var(--fuente);color:var(--tinta);box-shadow:0 3px 12px rgba(24,33,28,.18);white-space:nowrap;pointer-events:auto;cursor:pointer;display:flex;align-items:center;gap:0;transition:gap .2s}
    .bod-anden .anillo{width:28px;height:28px;border-radius:50%;flex:none;display:grid;place-items:center;background:conic-gradient(var(--c,#A9B2AD) calc(var(--p,0)*1%),#E3E7E4 0)}
    .bod-anden .anillo b{width:21px;height:21px;border-radius:50%;background:#fff;display:grid;place-items:center;font-weight:700;font-size:11.5px;font-variant-numeric:tabular-nums}
    .bod-anden .txt{max-width:0;overflow:hidden;transition:max-width .25s ease,padding .25s;color:var(--tinta-2);font-size:11.5px}
    .bod-anden .txt b{color:var(--tinta);font-weight:600}
    .bod-anden:hover,.bod-anden:focus-visible,.bod-anden.on{z-index:9}
    .bod-anden:hover .txt,.bod-anden:focus-visible .txt,.bod-anden.on .txt{max-width:260px;padding:0 10px 0 7px}
    .bod-espera{background:#fff;border:1px solid var(--linea);border-radius:8px;padding:3px 8px;font:600 11.5px/1.35 var(--fuente);white-space:nowrap;box-shadow:0 3px 10px rgba(24,33,28,.13);pointer-events:auto;cursor:pointer;display:flex;align-items:center;gap:6px}
    .bod-espera i{width:7px;height:7px;border-radius:50%;background:var(--alerta)}
    .bod-espera small{font-weight:400;color:var(--tinta-2)}
    .bod-pin{background:var(--tinta);color:#fff;border-radius:7px;padding:2px 7px;font:600 11.5px/1.4 var(--fuente);white-space:nowrap;box-shadow:0 4px 12px rgba(24,33,28,.25);transform:translateY(-10px);pointer-events:auto;cursor:pointer;font-variant-numeric:tabular-nums}
    .bod-pin.sel{background:var(--ac)}
    .bod-aviso{position:absolute;left:50%;top:16px;transform:translateX(-50%);z-index:6;max-width:520px;display:flex;align-items:center;gap:12px}
    .bod-aviso .btn-sec{flex:none}
    .bod-plano{position:absolute;inset:96px 360px 24px 330px;display:grid;place-items:center}
    .bod-plano svg{width:100%;height:100%}
    .bod .tip{z-index:30}
    .bod-ped{display:flex;flex-direction:column;min-height:0;flex:0 1 auto;overflow:hidden}
    .bod-ped-cab{display:flex;align-items:center;justify-content:space-between;gap:8px}
    .bod-ped-cab h2{font-size:14px}
    .bod-ped-sub{font-size:12px;color:var(--tinta-3);margin-top:2px}
    .bod-ped-lista{list-style:none;margin:10px -6px 0;padding:0;display:grid;gap:4px;overflow:auto;min-height:0}
    .bod-ped-lista>li{border-radius:10px;border:1px solid transparent;transition:background .2s,border-color .2s}
    .bod-ped-lista>li.on{background:var(--verde-suave);border-color:rgba(31,107,67,.22)}
    .bod-ped-lista>li.nuevo{animation:bodEntra .6s ease-out}
    .bod-ped-fila{display:grid!important;grid-template-columns:1fr auto;gap:1px 10px;width:100%;padding:8px 10px!important;border-radius:10px;align-items:baseline}
    .bod-ped-fila:hover{background:var(--panel-2)!important}
    .bod-ped-lista>li.on .bod-ped-fila:hover{background:transparent!important}
    .bod-ped-fila b{font-size:13px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .bod-ped-fila .pal{font-size:12px;color:var(--tinta-2);font-variant-numeric:tabular-nums;white-space:nowrap}
    .bod-ped-fila small{grid-column:1/-1;font-size:11.5px;color:var(--tinta-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .bod-ped-fila .vivo{display:inline-flex;align-items:center;gap:5px;color:var(--ac);font-weight:600}
    .bod-ped-det{padding:0 10px 10px}
    .bod-ped-nota{font-size:12px;color:var(--tinta-2);margin-bottom:8px}
    .bod-ped-lin{list-style:none;margin:0;padding:0;display:grid;gap:5px}
    .bod-ped-lin li{display:grid;grid-template-columns:10px 1fr auto;gap:2px 8px;align-items:center;font-size:12.3px}
    .bod-ped-lin i{width:9px;height:9px;border-radius:3px;background:var(--c)}
    .bod-ped-lin span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .bod-ped-lin em{font-style:normal;font-variant-numeric:tabular-nums;color:var(--tinta);font-weight:600;white-space:nowrap}
    .bod-ped-lin small{grid-column:2/-1;color:var(--tinta-3);font-size:11px;font-variant-numeric:tabular-nums;margin-top:-3px}
    .bod-ped-lin li.hecho span,.bod-ped-lin li.hecho em{color:var(--tinta-3);text-decoration:line-through}
    .bod-ped-meta{display:flex;flex-wrap:wrap;gap:4px 12px;margin-top:9px;padding-top:8px;border-top:1px dashed var(--linea-2);font-size:11.8px;color:var(--tinta-2)}
    .bod-ped-meta b{color:var(--tinta);font-weight:600}
    .bod-ped-det .fila-btn{margin-top:10px}
    .bod-ped-det .btn{flex:1;padding:9px 14px!important;font-size:13px}
    .bod-ped-det .btn[disabled]{filter:grayscale(1);opacity:.5;cursor:not-allowed}
    .bod-ped-prog{margin-top:10px;display:grid;gap:6px;font-size:12.3px}
    .bod-ped-prog .prog{height:8px;border-radius:4px}
    .bod-ped-prog .prog i{transition:width .5s}
    .bod-ped-prog span{display:flex;align-items:center;gap:7px}
    .bod-ped-espera{margin-top:8px;font-size:11.8px;color:var(--alerta-t)}
    .bod-ped-vacio{margin-top:10px;font-size:12.5px;color:var(--tinta-2);padding:10px 12px;background:var(--hundido);border-radius:10px}
    .bod.con-pedido #bod-ley{display:none}
    .bod-salio{position:absolute;left:50%;top:16px;transform:translateX(-50%);z-index:7;display:flex;align-items:center;gap:12px;max-width:min(560px,calc(100% - 700px));min-width:320px;padding:11px 12px 11px 14px;animation:bodSalio .45s cubic-bezier(.2,.9,.3,1.2);transition:opacity .35s,transform .35s}
    .bod-salio.fuera{opacity:0;transform:translate(-50%,-8px)}
    .bod-salio .ico{width:30px;height:30px;border-radius:50%;flex:none;display:grid;place-items:center;background:var(--verde-claro);color:var(--ac)}
    .bod-salio p{font-size:12.8px;line-height:1.4;flex:1}
    .bod-salio p small{display:block;color:var(--tinta-3);font-size:11.8px}
    .bod-salio .btn{flex:none;padding:8px 13px!important;font-size:12.5px}
    @keyframes bodSalio{from{opacity:0;transform:translate(-50%,-14px) scale(.97)}}
    .bod-cams .bod-calor-btn{padding:6px 12px!important;border-radius:8px;font-size:13px;color:var(--tinta-2)!important;display:inline-flex!important;align-items:center;gap:6px;border-left:1px solid var(--linea)!important}
    .bod-cams .bod-calor-btn i{width:18px;height:8px;border-radius:3px;background:linear-gradient(90deg,#F6D36B,#E8762C,#D2463C)}
    .bod-cams .bod-calor-btn.on{background:#fff!important;color:var(--tinta)!important;font-weight:600;box-shadow:0 1px 3px rgba(24,33,28,.12)}
    .bod-calor{position:absolute;left:50%;bottom:74px;transform:translateX(-50%);z-index:5;width:min(420px,calc(100% - 700px));min-width:300px;padding:11px 14px;animation:bodSalio .35s ease-out}
    .bod-calor[hidden]{display:none}
    .bod-calor h3{font-size:13px;display:flex;justify-content:space-between;gap:8px}
    .bod-calor h3 span{font-weight:500;color:var(--tinta-2);font-variant-numeric:tabular-nums}
    .bod-calor .esc{display:flex;align-items:center;gap:8px;font-size:11px;color:var(--tinta-3);margin:7px 0 6px}
    .bod-calor .esc i{flex:1;height:7px;border-radius:4px;background:linear-gradient(90deg,rgba(246,211,107,.35),#F6D36B,#E8762C,#D2463C)}
    .bod-calor p{font-size:12.3px;color:var(--tinta-2);line-height:1.42}
    .bod-calor p b{color:var(--tinta)}
    .bod-ficha .bod-foto.monta{background:#FFF7E0}
    @media (max-height:820px){.bod-izq,.bod-der{top:12px;bottom:12px;gap:10px}.bod-card{padding:12px 14px}.bod-ocup-tot b{font-size:30px}.bod-feed li:nth-child(n+4){display:none}}
    @media (max-width:1360px){.bod-izq{width:272px}.bod-der{width:304px}.bod-cams .ayuda{display:none}}
    /* en el teléfono los paneles dejan de flotar: la bodega arriba y las tarjetas debajo */
    @container (max-width:760px){.bod{display:grid;grid-template:'esc' 420px 'izq' auto 'der' auto/minmax(0,1fr);gap:12px;height:auto;min-height:0;overflow:visible;padding-bottom:16px}.bod>*{grid-area:esc}.bod-plano{inset:10px 10px 122px}
      .bod-izq,.bod-der{position:static;width:auto;margin:0 16px}.bod-izq{grid-area:izq}.bod-der{grid-area:der}.bod-aviso{inset:auto 10px 10px;transform:none;max-width:none;z-index:7;background:#FBEDEB}.bod-salio,.bod-calor{max-width:calc(100% - 24px)}.bod-salio{min-width:0;width:calc(100% - 24px);top:10px}.bod-calor{width:calc(100% - 24px);min-width:0}.bod-cams{max-width:calc(100% - 16px);width:max-content}}
  `);

  const lupa = '<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="7" cy="7" r="5"/><path d="m11 11 3.5 3.5"/></svg>';

  G.registrar('bodega', {
    html: () => `<div class="bod" id="bod">
      <div class="bod-3d" id="bod-3d"><div class="bod-cargando"><span><span class="girando"></span> Armando el gemelo digital de la bodega</span></div></div>
      <section class="bod-izq" aria-label="Búsqueda y ocupación">
        <div class="bod-card">
          <div class="bod-tit"><h1 data-foco tabindex="-1">Bodega J156</h1><span class="bod-vivo"><i class="punto"></i>En vivo · <b id="bod-reloj">11:20</b></span></div>
          <p class="bod-dir">CIEM Oikos de Occidente, Autopista Medellín km 2,5, Cota. Distribución, capacidad e inventario ilustrativos.</p>
          <div class="bod-buscar">${lupa}<input id="bod-q" type="search" autocomplete="off" maxlength="60" placeholder="Busca referencia, marca o lote" aria-label="Buscar en la bodega" aria-controls="bod-sug" aria-expanded="false"><button class="bod-limpiar" id="bod-limpiar" type="button" aria-label="Quitar la búsqueda" hidden>×</button><div class="bod-sug" id="bod-sug" role="listbox" hidden></div></div>
          <div class="bod-res" id="bod-res" hidden></div>
        </div>
        <div class="bod-card bod-ocup" id="bod-ocup"></div>
        <div class="bod-card bod-feed"><div class="bod-feed-cab"><h2>Movimientos en vivo</h2><button class="bod-reini" type="button" data-reiniciar title="Vuelve toda la demo al estado de las 11:20">Reiniciar la demo</button></div><ol id="bod-feed" aria-live="polite"></ol></div>
      </section>
      <section class="bod-der" aria-label="Pedidos por despachar, modos de color y detalle del pallet">
        <div class="bod-card bod-ped" id="bod-ped" aria-live="polite"></div>
        <div class="bod-card bod-modos">
          <h2>Color de los pallets</h2>
          <div class="segm" role="group" aria-label="Color de los pallets"><button data-modo="marca">Marca</button><button data-modo="vence">Vencimiento</button><button data-modo="rot">Rotación</button></div>
          <div id="bod-ley"></div>
        </div>
        <div class="bod-card bod-ficha" id="bod-ficha" hidden></div>
      </section>
      <nav class="bod-cams bod-card" aria-label="Vistas de cámara"><div class="segm"><button data-cam="general" class="on">Vista general</button><button data-cam="despacho">Despacho</button><button data-cam="pasillo">Pasillo C</button><button data-cam="planta">Planta</button></div><button class="bod-calor-btn" type="button" data-calor aria-pressed="false" title="Mapa de calor de los recorridos de los montacargas hoy"><i></i>Recorridos</button><span class="ayuda">Arrastra para girar · clic en camiones, pallets y montacargas</span></nav>
      <div class="bod-card bod-calor" id="bod-calor" hidden></div>
    </div>`,

    async montar(root, ctx) {
      const $ = s => G.$(s, root);
      const host = $('#bod-3d');
      const ses = L.sesion();
      const { pallets, posiciones, muelles: muelleHoy, feed } = ses;
      const cat = L.catalogo();
      const tip = G.tip($('#bod'));
      let modo = ses.modo || 'marca', filtro = null, filtroNombre = '', sel = null, seguir = null, tres = null, plano = false;
      let selM = null; // montacargas con la tarjeta abierta (solo con 3D)
      let pedSel = null, desp = null, anulado = false; // pedido abierto, despacho en curso, demo reiniciada (no registrar nada al salir)
      const limpiezas = [];
      ctx.alSalir(() => limpiezas.splice(0).reverse().forEach(f => { try { f(); } catch (e) { console.error(e); } }));
      ses.abierta = true; ses.previos = null; limpiezas.push(() => { ses.abierta = false; }); // la última limpieza: después de registrar lo que quedó a medio cargar
      const on = (el, ev, fn, op) => { el.addEventListener(ev, fn, op); limpiezas.push(() => el.removeEventListener(ev, fn, op)); };
      G.$$('[data-modo]', root).forEach(b => { b.classList.toggle('on', b.dataset.modo === modo); b.setAttribute('aria-pressed', String(b.dataset.modo === modo)); });

      // ---------- cifras ----------
      const vivo = x => x.zona && x.zona !== 'camion' && x.zona !== 'oculto';
      const enZona = z => pallets.filter(x => x.zona === z);
      const enBodega = () => pallets.filter(vivo);
      const ocupacion = () => {
        const por = B.pasillos.map(() => 0);
        posiciones.forEach(q => { if (q.pallet) por[q.a]++; });
        const cap = posiciones.length / B.pasillos.length;
        return { total: por.reduce((a, b) => a + b, 0), por, cap };
      };
      const colorMarca = id => L.marca(id).color;
      const colorDe = x => {
        if (filtro && !filtro.has(x)) return FANTASMA;
        if (modo === 'vence') return VENCE.find(v => v[2](x.vence))[1];
        if (modo === 'rot') return ROT[x.p.rot][1];
        return colorMarca(x.p.marca);
      };
      const malUbicado = x => x.zona === 'rack' && x.p.rot === 'alta' && (x.q.l >= 2 || x.q.j >= 4);
      const valor = lista => lista.reduce((s, x) => s + x.unidades * x.p.pvp, 0) / 1e6;
      const ubicacionTxt = x => {
        if (x.zona === 'rack') return [x.q.codigo, `Pasillo ${x.q.letra}, módulo ${x.q.j * 2 + (x.q.s < 0 ? 1 : 2)}, nivel ${x.q.l + 1}`];
        if (x.zona === 'despacho') return [`Despacho ${x.spot.d + 1}`, `Carril del andén ${x.spot.d + 1}`];
        if (x.zona === 'recepcion') return ['Recepción', 'Zona de recepción, frente a los andenes 5 y 6'];
        if (x.zona === 'alistamiento') return ['Alistamiento', 'Zona de alistamiento de pedidos'];
        if (x.zona === 'cuarentena') return ['Cuarentena', 'Zona de cuarentena y devoluciones'];
        if (x.zona === 'montacargas') return [x.monta || 'En camino', `En las horquillas de ${x.monta || 'un montacargas'}`];
        return ['Despachado', 'Ya va en el camión'];
      };
      // posición en planta de lo que no está en rack: [x, z, giro]
      const zonaXZ = x => {
        if (x.zona === 'rack') return [x.q.x, x.q.z, x.q.yaw, x.q.y];
        if (x.zona === 'despacho') return [spotsDesp(x.spot.d)[x.spot.k], Z_FILA, PI, 0];
        if (x.zona === 'recepcion') return [SPOTS_REC[x.spot.k], Z_FILA, PI, 0];
        if (x.zona === 'alistamiento') return [[3.2, 5.3, 3.2, 5.3][x.spot.k], [11.2, 11.2, 13.1, 13.1][x.spot.k], PI, 0];
        if (x.zona === 'cuarentena') return [18.2, -12.6 + x.spot.k * 1.5, -PI / 2, 0];
        return [0, 0, 0, -50];
      };

      // ---------- panel de ocupación ----------
      let pasilloOn = -1;
      const pintarOcupacion = () => {
        const o = ocupacion(), cap = posiciones.length;
        const fuera = ['despacho', 'recepcion', 'alistamiento', 'cuarentena'].map(z => enZona(z).length);
        $('#bod-ocup').innerHTML = `<h2>Ocupación de racks</h2>
          <div class="bod-ocup-tot"><b>${G.pct(o.total / cap * 100, 0)}</b><span>${G.n(o.total)} de ${G.n(cap)} posiciones<br>${G.n(enBodega().length)} pallets en bodega</span></div>
          <div class="prog"><i style="width:${o.total / cap * 100}%"></i></div>
          <ul class="bod-pas">${B.pasillos.map(([l], a) => { const p = o.por[a] / o.cap * 100; return `<li><button data-pasillo="${a}" class="${pasilloOn === a ? 'on' : ''}" aria-label="Pasillo ${l}: ${G.pct(p, 0)} ocupado"><span>Pasillo ${l}</span><span class="barra-o"><i class="${p >= 90 ? 'alta' : ''}" style="width:${p}%"></i></span><em>${G.pct(p, 0)}</em></button></li>`; }).join('')}</ul>
          <p class="bod-fuera">Fuera de rack: ${fuera[0]} en despacho, ${fuera[1]} en recepción, ${fuera[2]} en alistamiento y ${fuera[3]} en cuarentena.</p>`;
      };

      // ---------- leyenda e ideas por modo ----------
      const pintarModo = () => {
        const lista = enBodega();
        let html = '';
        if (modo === 'marca') {
          const por = new Map(); lista.forEach(x => por.set(x.p.marca, (por.get(x.p.marca) || 0) + 1));
          const orden = [...por.entries()].sort((a, b) => b[1] - a[1]);
          html = `<div class="bod-ley marcas">${orden.map(([m, n]) => `<span><i style="--c:${colorMarca(m)}"></i><b>${G.esc(L.marca(m).nombre)}</b><em>${n}</em></span>`).join('')}</div>`;
          const brf = lista.filter(x => x.p.marca.startsWith('brfor')).length;
          html += `<div class="bod-idea">Br For, de gato y de perro, ocupa ${G.n(brf)} pallets: el ${G.pct(brf / lista.length * 100, 0)} de lo que hay en bodega.<br><button data-ver="brfor">Ver sus pallets</button></div>`;
        } else if (modo === 'vence') {
          const cuenta = VENCE.map(v => lista.filter(x => VENCE.find(w => w[2](x.vence)) === v).length);
          html = `<div class="bod-ley">${VENCE.map((v, i) => `<span><i style="--c:${v[1]}"></i><b>${v[0]}</b><em>${cuenta[i]} pallets</em></span>`).join('')}</div>`;
          const malos = lista.filter(x => x.vence < 45);
          html += `<div class="bod-idea mal">${malos.length} pallets vencen en menos de 45 días: ${G.mill(valor(malos))} a precio al público. Conviene despacharlos primero en los pedidos de esta semana.<br><button data-ver="vence">Ver cuáles</button></div>`;
        } else {
          const cuenta = Object.keys(ROT).map(k => lista.filter(x => x.p.rot === k).length);
          html = `<div class="bod-ley">${Object.entries(ROT).map(([k, v], i) => `<span><i style="--c:${v[1]}"></i><b>${v[0]}</b><em>${cuenta[i]}</em></span>`).join('')}</div>`;
          const mal = lista.filter(malUbicado);
          const km = mal.length * 26 * 2 * 30 / 1000;
          html += `<div class="bod-idea alerta">${mal.length} pallets de rotación alta están en los niveles 3 y 4 o al fondo. Si se bajan cerca del despacho, los montacargas recorren unos ${G.n(Math.max(1, km))} km menos al mes.<br><button data-ver="rot">Ver cuáles</button></div>`;
        }
        $('#bod-ley').innerHTML = html;
      };

      // ---------- feed ----------
      const reloj = () => { const d = new Date(G.reloj ? G.reloj.ahora() : G.HOY); return `${d.getHours()}:${pad(d.getMinutes())}`; };
      const pintarFeed = nuevo => {
        $('#bod-feed').innerHTML = feed.slice(0, 5).map((e, i) => `<li class="${nuevo && i === 0 ? 'nuevo' : ''}"><button data-feed="${i}"><time>${e.h}</time><span>${e.txt}</span></button></li>`).join('');
      };
      const evento = (txt, x) => { feed.unshift({ h: reloj(), txt, x }); feed.length = Math.min(feed.length, 12); if (root.isConnected) pintarFeed(true); };

      // ---------- ficha del pallet ----------
      const totalesSku = sku => { const l = pallets.filter(x => x.sku === sku && vivo(x)); return { n: l.length, u: l.reduce((s, x) => s + x.unidades, 0) }; };
      let claveFicha = '';
      const pintarFicha = (forzar = true) => {
        const f = $('#bod-ficha');
        $('#bod').classList.toggle('con-ficha', !!sel || !!selM);
        if (!sel && selM) { pintarFichaMonta(f, forzar); return; }
        if (!sel) { f.hidden = true; f.innerHTML = ''; claveFicha = ''; return; }
        const x = sel, p = x.p, m = L.marca(p.marca), [cod, desc] = ubicacionTxt(x);
        const clave = [x.zona, cod, x.orden?.estado, x.reservado, totalesSku(x.sku).n].join('|');
        if (!forzar && clave === claveFicha) return;
        claveFicha = clave;
        const tono = x.vence < 45 ? 'mal' : x.vence < 90 ? 'alerta' : 'ok';
        const tot = totalesSku(x.sku);
        const ini = m.nombre.replace(/^Marca propia /, '').split(' ').map(w => w[0]).join('').slice(0, 2);
        const accion = !tres ? '' : x.zona === 'rack' && !x.reservado && !x.orden ? `<button class="btn" data-acc="bajar">Llevar a despacho</button>`
          : x.zona === 'recepcion' && !x.reservado ? `<button class="btn" data-acc="ubicar">Ubicar en rack</button>` : '';
        const o = x.orden;
        const pasos = o ? `<ol class="bod-orden" aria-label="Estado de la orden">
            <li class="hecho">Solicitado a ${o.monta}<small>${o.desde}</small></li>
            <li class="${o.estado !== 'solicitado' ? 'hecho' : 'ahora'}">Recogido del rack</li>
            <li class="${o.estado === 'entregado' ? 'hecho' : o.estado === 'recogido' ? 'ahora' : ''}">Entregado en despacho<small>${o.estado === 'entregado' ? `Carril del andén ${o.d + 1}` : 'Carril libre más cercano'}</small></li></ol>` : '';
        f.innerHTML = `<button class="bod-cerrar" data-acc="cerrar" aria-label="Cerrar el detalle">×</button>
          <div class="bod-ficha-cab" style="--c:${m.color}"><div class="bod-foto">${p.fotoUrl ? `<img src="${p.fotoUrl}" alt="${G.esc(p.corto)}" referrerpolicy="no-referrer" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'ini',textContent:'${G.esc(ini)}'}))">` : `<span class="ini">${G.esc(ini)}</span>`}</div>
            <div><div class="bod-ficha-marca"><i></i>${G.esc(m.nombre)} · ${p.sku}</div><h2>${G.esc(p.corto)}</h2></div></div>
          <div class="bod-ficha-cuerpo" style="--c:${m.color}">
            ${pasos}
            <dl>
              <dt>Ubicación</dt><dd><b>${cod}</b><small>${desc}</small></dd>
              <dt>Lote</dt><dd>${x.lote}</dd>
              <dt>Contenido</dt><dd>${L.contenido(p, x.unidades)}<small>${G.n(x.unidades)} unidades${x.unidades < p.porPallet ? ', pallet incompleto' : ''}</small></dd>
              <dt>Vence</dt><dd>${G.fecha(G.masDias(x.vence), true)} <span class="chip ${tono}">en ${G.n(x.vence)} días</span></dd>
              <dt>Rotación</dt><dd>${p.rot === 'alta' ? 'Alta' : p.rot === 'media' ? 'Media' : 'Baja'}<small>${G.n(p.ventaDia)} unidades al día · ${G.n(p.cobertura)} días de inventario</small></dd>
              <dt>Valor</dt><dd>${G.mill(x.unidades * p.pvp / 1e6)}<small>a precio al público</small></dd>
            </dl>
            ${x.estado && x.zona !== 'rack' ? `<p class="nota">${G.esc(x.estado)}</p>` : ''}
            <p class="nota">${G.n(tot.n)} pallets y ${G.n(tot.u)} unidades de esta referencia en bodega.${G.inventario?.existe(p.sku) ? ` Inventario en SAP: ${G.n(G.inventario.stock(p.sku))} unidades.` : ''}</p>
            <div class="fila-btn">${accion}<button class="btn-sec" data-ver-sku="${p.sku}">Ver sus ${tot.n} pallets</button></div>
          </div>`;
        f.hidden = false;
      };
      // Tarjeta del montacargas: operario, tarea en curso, recorrido y batería (inventados, coherentes con la simulación).
      const OPERARIO = { 'M-01': 'Jhon Jairo Muñoz', 'M-02': 'Yeferson Díaz', 'M-03': 'Luz Dary Gil', 'M-04': 'Brayan Castro' };
      const ICONO_MONTA = '<svg width="46" height="46" viewBox="0 0 48 48" aria-hidden="true"><rect x="6" y="20" width="22" height="14" rx="3" fill="#E3AE2A"/><rect x="10" y="10" width="14" height="11" rx="2" fill="none" stroke="#2C302E" stroke-width="2.4"/><rect x="30" y="6" width="3" height="30" fill="#4B524E"/><rect x="33" y="33" width="12" height="3" fill="#2C302E"/><circle cx="12" cy="37" r="5" fill="#1E2120"/><circle cx="26" cy="37" r="4" fill="#1E2120"/></svg>';
      let claveMonta = '';
      const pintarFichaMonta = (f, forzar) => {
        const m = selM, km = (m.odo || 0) / 1000, bat = clamp(Math.round(92 - km * 3.1), 18, 99);
        const clave = [m.id, m.tarea, m.carga?.sku, Math.round(km * 10), m.movidos, tres?.siguiendo?.(m)].join('|');
        if (!forzar && clave === claveMonta) return;
        claveMonta = clave;
        const rol = m.rol === 'despacho' ? 'Despacho' : 'Recepción y ubicación';
        f.innerHTML = `<button class="bod-cerrar" data-acc="cerrar" aria-label="Cerrar el detalle">×</button>
          <div class="bod-ficha-cab" style="--c:#E3AE2A"><div class="bod-foto monta">${ICONO_MONTA}</div>
            <div><div class="bod-ficha-marca"><i></i>Montacargas eléctrico · ${rol}</div><h2>${m.id} · ${G.esc(OPERARIO[m.id] || 'Operario')}</h2></div></div>
          <div class="bod-ficha-cuerpo" style="--c:#E3AE2A">
            <dl>
              <dt>Ahora</dt><dd>${G.esc(m.tarea || 'Esperando trabajo')}</dd>
              <dt>Lleva</dt><dd>${m.carga ? `${G.esc(m.carga.p.corto)}<small>${G.n(m.carga.unidades)} unidades · lote ${G.esc(m.carga.lote)}</small>` : 'Horquillas vacías'}</dd>
              <dt>Andenes</dt><dd>${m.muelles.map(d => d + 1).join(', ')}</dd>
              <dt>Hoy</dt><dd>${G.dec(km, 1)} km recorridos<small>${G.n(m.movidos || 0)} pallets movidos desde las 6:00</small></dd>
              <dt>Batería</dt><dd>${bat} % <span class="chip ${bat < 30 ? 'alerta' : 'ok'}">${bat < 30 ? 'cargar al terminar' : 'alcanza el turno'}</span></dd>
            </dl>
            <div class="fila-btn"><button class="btn-sec" data-acc="seguir-monta">${tres?.siguiendo?.(m) ? 'Dejar de seguirlo' : 'Seguirlo con la cámara'}</button></div>
          </div>`;
        f.hidden = false;
      };

      // ---------- búsqueda y resultados ----------
      const qEl = $('#bod-q'), sugEl = $('#bod-sug');
      const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
      let sugs = [], sugI = -1;
      const buscar = txt => {
        const q = norm(txt.trim()); if (q.length < 2) return [];
        const out = [];
        L.marcas().forEach(m => { if (norm(m.nombre).includes(q)) out.push({ tipo: 'marca', id: m.id, nombre: `Todo ${m.nombre}`, color: m.color, n: pallets.filter(x => x.p.marca === m.id && vivo(x)).length }); });
        cat.forEach(p => { if (norm(p.corto + ' ' + p.sku).includes(q)) out.push({ tipo: 'sku', id: p.sku, nombre: p.corto, color: colorMarca(p.marca), n: totalesSku(p.sku).n }); });
        const lotes = new Map(); pallets.forEach(x => { if (vivo(x) && norm(x.lote).includes(q)) lotes.set(x.lote, x); });
        [...lotes.values()].slice(0, 3).forEach(x => out.push({ tipo: 'lote', id: x.lote, nombre: `Lote ${x.lote} · ${x.p.corto}`, color: colorMarca(x.p.marca), n: pallets.filter(y => y.lote === x.lote && vivo(y)).length }));
        return out.slice(0, 8);
      };
      const pintarSug = () => {
        sugEl.hidden = !qEl.value.trim() || document.activeElement !== qEl;
        qEl.setAttribute('aria-expanded', String(!sugEl.hidden));
        sugEl.innerHTML = sugs.length ? sugs.map((s, i) => `<button role="option" data-sug="${i}" class="${i === sugI ? 'on' : ''}" aria-selected="${i === sugI}"><i style="--c:${s.color}"></i><span>${G.esc(s.nombre)}</span><small>${s.n} pallets</small></button>`).join('')
          : '<div class="vacio">No encontramos esa referencia. Prueba con la marca o el SKU.</div>';
      };
      const pintarRes = () => {
        const r = $('#bod-res');
        $('#bod').classList.toggle('con-res', !!filtro && !filtro.temporal);
        if (!filtro || filtro.temporal) { r.hidden = true; r.innerHTML = ''; return; }
        const lista = [...filtro].filter(vivo).sort((a, b) => a.vence - b.vence);
        const u = lista.reduce((s, x) => s + x.unidades, 0);
        const ven = lista[0];
        r.innerHTML = `<div class="bod-res-cab"><b>${G.esc(filtroNombre)}</b></div>
          <p class="bod-res-n">${G.n(lista.length)} pallets · ${G.n(u)} unidades${ven ? ` · el primero vence el ${G.fecha(G.masDias(ven.vence), true)}` : ''}</p>
          <ul>${lista.slice(0, 40).map(x => `<li><button data-pallet="${pallets.indexOf(x)}"><code>${ubicacionTxt(x)[0]}</code><span>${G.esc(x.lote)} · ${G.esc(x.p.pres)}</span><span class="chip ${x.vence < 45 ? 'mal' : x.vence < 90 ? 'alerta' : ''}">${G.n(x.vence)} d</span></button></li>`).join('')}</ul>`;
        r.hidden = false;
      };
      function aplicarFiltro(lista, nombre, desde) {
        if (!desde?.pedido && pedSel != null) { pedSel = null; $('#bod').classList.remove('con-pedido'); pintarPedidos(); }
        filtro = new Set(lista); filtroNombre = nombre; sel = null; selM = null; pintarFicha(); pintarRes();
        if (tres) tres.alFiltrar(lista, desde); else pintarPlano();
      }
      function quitarFiltro() {
        $('#bod-limpiar').hidden = true; qEl.value = ''; pasilloOn = -1;
        if (pedSel != null) { pedSel = null; $('#bod').classList.remove('con-pedido'); pintarPedidos(); }
        if (!filtro && !sel) { tres?.alQuitar(); return; }
        filtro = null; filtroNombre = ''; sel = null; seguir = null; pintarFicha(); pintarRes(); pintarOcupacion();
        if (tres) tres.alQuitar(); else pintarPlano();
      }
      const seleccionar = (x, volarA) => {
        sel = x; if (x || selM) { selM = null; tres?.seguirMonta(null); }
        pintarFicha();
        if (tres) tres.alSeleccionar(x, volarA); else pintarPlano();
      };
      const elegir = s => {
        let lista, nombre;
        if (s.tipo === 'marca') { lista = pallets.filter(x => x.p.marca === s.id); nombre = L.marca(s.id).nombre; }
        else if (s.tipo === 'lote') { lista = pallets.filter(x => x.lote === s.id); nombre = `Lote ${s.id}`; }
        else { lista = pallets.filter(x => x.sku === s.id); nombre = L.producto(s.id).corto; }
        qEl.value = nombre; sugEl.hidden = true; $('#bod-limpiar').hidden = false; qEl.blur();
        aplicarFiltro(lista, nombre);
      };
      on(qEl, 'input', () => { sugs = buscar(qEl.value); sugI = sugs.length ? 0 : -1; pintarSug(); $('#bod-limpiar').hidden = !qEl.value; });
      on(qEl, 'focus', () => { if (qEl.value) { sugs = buscar(qEl.value); pintarSug(); } });
      on(qEl, 'blur', () => setTimeout(() => { sugEl.hidden = true; qEl.setAttribute('aria-expanded', 'false'); }, 160));
      on(qEl, 'keydown', e => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (sugs.length) { sugI = (sugI + (e.key === 'ArrowDown' ? 1 : -1) + sugs.length) % sugs.length; pintarSug(); } }
        else if (e.key === 'Enter') { e.preventDefault(); if (sugs[sugI]) elegir(sugs[sugI]); }
        else if (e.key === 'Escape') { quitarFiltro(); qEl.blur(); }
      });

      // ---------- plano 2D de respaldo (si el 3D no carga) ----------
      const pintarPlano = () => {
        const el = $('#bod-plano'); if (!el) return;
        const sx = v => (v - B.x0) * 10 + 10, sz = v => (v - B.z0) * 10 + 10;
        const pilas = new Map();
        posiciones.forEach(q => { const k = `${q.a}|${q.s}|${q.j}|${q.k}`; if (!pilas.has(k)) pilas.set(k, { q, xs: [] }); if (q.pallet) pilas.get(k).xs.push(q.pallet); });
        let svg = `<svg viewBox="0 0 420 390" role="img" aria-label="Plano de la bodega con un cuadro por posición de rack"><rect x="10" y="10" width="400" height="360" rx="6" fill="#fff" stroke="#D3D9D4"/>`;
        for (const [k, { q, xs }] of pilas) {
          const match = filtro ? xs.filter(x => filtro.has(x)) : xs;
          const top = match[0] || xs[0];
          const fill = !xs.length ? '#EEF1EE' : filtro && !match.length ? FANTASMA : colorDe(top);
          const esSel = sel && xs.includes(sel);
          svg += `<rect data-pila="${k}" x="${sx(q.x - 0.6)}" y="${sz(q.z - 0.5)}" width="12" height="10" rx="1.5" fill="${fill}" fill-opacity="${xs.length ? 0.45 + xs.length * 0.14 : 1}" ${esSel ? 'stroke="#18211C" stroke-width="2"' : ''} style="cursor:${xs.length ? 'pointer' : 'default'}"><title>${q.letra}-${pad(q.j * 2 + (q.s < 0 ? 1 : 2))}: ${xs.length} de 4 niveles ocupados</title></rect>`;
        }
        pallets.filter(x => ['despacho', 'recepcion', 'alistamiento', 'cuarentena'].includes(x.zona)).forEach(x => {
          const [px, pz] = zonaXZ(x), esSel = x === sel;
          svg += `<rect data-pallet="${pallets.indexOf(x)}" x="${sx(px - 0.5)}" y="${sz(pz - 0.6)}" width="10" height="12" rx="1.5" fill="${colorDe(x)}" ${esSel ? 'stroke="#18211C" stroke-width="2"' : ''} style="cursor:pointer"><title>${G.esc(x.p.corto)}</title></rect>`;
        });
        B.pasillos.forEach(([l, ax]) => { svg += `<text x="${sx(ax)}" y="${sz(4)}" font-size="11" font-weight="600" text-anchor="middle" fill="#5E6A62">${l}</text>`; });
        B.andenes.forEach((ax, d) => { svg += `<text x="${sx(ax)}" y="386" font-size="9.5" text-anchor="middle" fill="#5E6A62">Andén ${d + 1}</text>`; });
        el.innerHTML = svg + '</svg>';
      };
      function sinTres(msg) {
        plano = true;
        const cams = $('.bod-cams'); if (cams) cams.hidden = true;
        host.innerHTML = `<div class="aviso-error bod-aviso">${G.esc(msg || 'No se pudo cargar el visor 3D.')} Mientras tanto, este es el plano con la ocupación por rack. <button class="btn-sec" type="button" data-reintentar>Reintentar</button></div><div class="bod-plano" id="bod-plano"></div>`;
        pintarOcupacion(); pintarModo(); pintarFeed(); pintarPlano();
      }

      // ---------- pedidos por despachar ----------
      // En la sesión quedan los pendientes en orden (se ven los 4 primeros) y cuántos camiones propios salieron.
      ses.pedidos ??= PEDIDOS.map(p => p.pedido);
      ses.nDesp ??= 0;
      const pedidoDe = n => PEDIDOS.find(p => p.pedido === n);
      const visibles = () => ses.pedidos.slice(0, 4).map(pedidoDe);
      const ciudadTxt = P => CIUDAD_TXT[P.destino] || P.destino;
      // FEFO: primero el lote que vence antes; entre pallets del mismo lote, el más bajo y más cerca del frente.
      const fefo = (a, b) => a.vence - b.vence || a.q.l - b.q.l || a.q.j - b.q.j;
      const elegirPallets = P => P.lineas.flatMap(([sku, n]) => pallets.filter(x => x.sku === sku && x.zona === 'rack' && !x.reservado).sort(fefo).slice(0, n));
      const flotaPropia = () => FLOTA_PROPIA[ses.nDesp % FLOTA_PROPIA.length];
      let nuevoPed = null;
      const detallePedido = P => {
        const curso = desp?.P === P, picks = curso ? desp.picks : ses.sinRegistrar?.get(P.pedido)?.[0] || elegirPallets(P);
        const lineas = P.lineas.map(([sku, k]) => {
          const p = L.producto(sku), mios = picks.filter(x => x.sku === sku), u = mios.reduce((s, x) => s + x.unidades, 0);
          const hecho = curso && mios.length && mios.every(x => x.zona === 'camion');
          const donde = mios.map(x => (x.zona === 'rack' ? x.q.codigo : x.zona === 'montacargas' ? `en ${x.monta}` : x.zona === 'camion' ? 'cargado' : '')).filter(Boolean).join(', ');
          return `<li class="${hecho ? 'hecho' : ''}"><i style="--c:${colorMarca(p.marca)}"></i><span>${G.esc(p.corto)}</span><em>${mios.length < k ? `${mios.length} de ${k}` : k} pal · ${G.n(u)} und</em><small>${donde || 'Sin pallets libres en rack'} · stock SAP ${G.n(G.inventario?.existe(sku) ? G.inventario.stock(sku) : p.stock)}</small></li>`;
        }).join('');
        const kg = picks.reduce((s, x) => s + x.unidades * x.p.kg, 0);
        const d = curso ? desp.d : tres ? tres.andenPara() : 4, placa = curso ? desp.placa : tres ? tres.placaAnden() : flotaPropia()[0];
        const metros = tres?.metrosRuta?.() || 0;
        const meta = `<div class="bod-ped-meta">${d != null ? `<span>Andén <b>${d + 1}</b></span>` : ''}<span>Camión <b>${placa}</b></span><span><b>${G.dec(kg / 1000, 1)}</b> t</span><span><b>${G.mill(valor(picks))}</b> al público</span>${metros ? `<span>Picking <b>${G.n(metros)} m</b></span>` : ''}</div>`;
        let acc;
        if (curso) {
          const txt = { atracando: `${desp.placa} está atracando en el andén ${desp.d + 1}`, cargando: desp.cargados ? `${desp.cargados} de ${desp.total} pallets cargados en ${desp.placa}` : 'Los montacargas van por los pallets', cerrando: 'Cargue completo: se cierra la puerta', saliendo: `${desp.placa} sale hacia ${ciudadTxt(P)}` }[desp.fase] || '';
          acc = `<div class="bod-ped-prog"><div class="prog"><i style="width:${desp.cargados / desp.total * 100}%"></i></div><span><span class="girando"></span>${txt}</span></div>`;
        } else {
          const ocupado = !!desp, sinAnden = d == null, sinPal = !picks.length;
          acc = `<div class="fila-btn"><button class="btn" type="button" data-despachar="${P.pedido}" ${ocupado || sinAnden || sinPal ? 'disabled' : ''}>Despachar</button><button class="btn-sec" type="button" data-ped-cerrar>Cerrar</button></div>`
            + (ocupado ? `<p class="bod-ped-espera">El andén ${desp.d + 1} está cargando el pedido ${desp.P.pedido}. Este puede salir cuando termine.</p>` : sinAnden ? '<p class="bod-ped-espera">No hay un andén libre en la próxima media hora.</p>' : '');
        }
        return `<div class="bod-ped-det"><p class="bod-ped-nota">${G.esc(P.nota)}</p><ul class="bod-ped-lin">${lineas}</ul>${meta}${acc}</div>`;
      };
      const filaPedido = P => {
        const abierto = pedSel === P.pedido, curso = desp?.P === P, n = P.lineas.reduce((s, [, k]) => s + k, 0);
        const sub = curso ? `<span class="vivo"><i class="punto"></i>Despachando · ${desp.cargados} de ${desp.total} en el camión</span>` : `Pedido ${P.pedido} · ${G.esc(ciudadTxt(P))} · ${G.esc(P.compromiso)}`;
        return `<li class="${abierto ? 'on' : ''} ${nuevoPed === P.pedido ? 'nuevo' : ''}"><button class="bod-ped-fila" type="button" data-ped="${P.pedido}" aria-expanded="${abierto}"><b>${G.esc(P.cliente)}</b><span class="pal">${n} pallets</span><small>${sub}</small></button>${abierto ? detallePedido(P) : ''}</li>`;
      };
      const pintarPedidos = () => {
        const el = $('#bod-ped'); if (!el) return;
        const lista = visibles(), scroll = el.querySelector('.bod-ped-lista')?.scrollTop || 0;
        el.innerHTML = `<div class="bod-ped-cab"><h2>Pedidos por despachar</h2><span class="chip ${lista.length ? 'ac' : ''}">${ses.pedidos.length}</span></div>
          <p class="bod-ped-sub">Aprobados en SAP, sin turno de cargue. Elige uno para ver su recorrido.</p>
          ${lista.length ? `<ul class="bod-ped-lista">${lista.map(filaPedido).join('')}</ul>` : '<p class="bod-ped-vacio">Todo despachado. Los pedidos nuevos llegan de SAP y aparecen aquí.</p>'}`;
        const ul = el.querySelector('.bod-ped-lista'); if (ul) ul.scrollTop = scroll;
        nuevoPed = null;
      };
      const elegirPedido = n => {
        if (pedSel === n) { quitarFiltro(); return; }
        const P = pedidoDe(n); if (!P) return;
        const picks = desp?.P === P ? desp.picks.filter(vivo) : elegirPallets(P);
        pedSel = n; $('#bod').classList.add('con-pedido');
        qEl.value = `Pedido ${P.pedido} · ${P.cliente}`; $('#bod-limpiar').hidden = false;
        aplicarFiltro(picks, `Pedido ${P.pedido} · ${P.cliente}`, { pedido: P });
        pintarPedidos();
      };
      // Aviso de salida con enlace a Pedidos en ruta (si la persona tiene acceso a Comercial).
      let avisoEl = null, avisoT = 0;
      const avisoSalida = (html, sub, conEnlace = true) => {
        avisoEl?.remove(); clearTimeout(avisoT);
        const enlace = conEnlace && (G.puedeVer ? G.puedeVer('comercial') : true);
        const el = document.createElement('div'); el.className = 'bod-card bod-salio'; el.setAttribute('role', 'status');
        el.innerHTML = `<span class="ico"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 8.5 3.2 3L13 4.5"/></svg></span><p>${html}<small>${enlace || !conEnlace ? sub : `${sub} Comercial lo sigue en Pedidos en ruta.`}</small></p>${enlace ? '<button class="btn" type="button" data-ir="comercial/flota">Ver en ruta</button>' : ''}`;
        $('#bod').appendChild(el); avisoEl = el;
        avisoT = setTimeout(() => { el.classList.add('fuera'); avisoT = setTimeout(() => el.remove(), 400); }, 12000);
      };
      limpiezas.push(() => { clearTimeout(avisoT); avisoEl?.remove(); });
      // Registra la salida en SAP (G.despachos): descuenta el inventario y avisa a Pedidos en ruta, Andenes y la portada.
      const registrarDespacho = (P, picks, c, conAviso = true) => {
        const porSku = new Map(); picks.forEach(x => porSku.set(x.sku, (porSku.get(x.sku) || 0) + x.unidades));
        const carga = [...porSku].map(([sku, unidades]) => ({ sku, nombre: L.producto(sku)?.corto || sku, unidades }));
        if (!ses.sinRegistrar?.delete(P.pedido)) ses.nDesp++;
        const dsp = G.despachos.intentar({ cliente: P.cliente, destino: P.destino, carga, anden: c.d + 1, origen: 'bodega', pedido: P.pedido, placa: c.placa, conductor: c.conductor });
        // SAP no lo registró: el pedido sigue en la lista con su carga apartada y "Despachar" solo vuelve a registrarlo.
        if (!dsp) { (ses.sinRegistrar ??= new Map()).set(P.pedido, [picks, { placa: c.placa, conductor: c.conductor, d: c.d }]); pintarPedidos(); return null; }
        ses.pedidos = ses.pedidos.filter(k => k !== P.pedido);
        if (ses.pedidos.length >= 4) nuevoPed = ses.pedidos[3];
        evento(`Salió <b>${c.placa}</b> del andén ${c.d + 1} con el pedido ${P.pedido} de ${G.esc(P.cliente)} hacia ${G.esc(ciudadTxt(P))}: ${picks.length} pallets.`);
        if (pedSel === P.pedido) quitarFiltro();
        if (conAviso) avisoSalida(`<b>Salió ${G.esc(c.placa)}</b> con el pedido ${P.pedido} de ${G.esc(P.cliente)} hacia ${G.esc(ciudadTxt(P))}.`,
          `SAP descontó ${G.n(picks.reduce((s, x) => s + x.unidades, 0))} unidades del inventario${dsp?.horas ? ` · llega en unas ${G.n(dsp.horas)} horas` : ''}.`);
        pintarPedidos(); pintarOcupacion(); pintarModo();
        return dsp;
      };
      const despachar = n => {
        const P = pedidoDe(n); if (!P || desp) return;
        const pend = ses.sinRegistrar?.get(n); if (pend) { registrarDespacho(P, ...pend); return; }
        const picks = elegirPallets(P);
        if (!picks.length) { G.toast('No quedan pallets libres de este pedido en los racks.'); return; }
        if (tres) { tres.despachar(P, picks); return; }
        // sin 3D: el despacho se registra al instante
        picks.forEach(x => { if (x.q) { x.q.pallet = null; x.q = null; } x.zona = 'camion'; });
        const [placa, conductor] = flotaPropia();
        registrarDespacho(P, picks, { placa, conductor, d: 4 });
        pintarPlano();
      };
      on(root, 'click', e => {
        const b = e.target.closest('[data-ped],[data-despachar],[data-ped-cerrar],[data-calor],[data-ir]'); if (!b) return;
        if (b.dataset.ped) elegirPedido(+b.dataset.ped);
        else if (b.dataset.despachar) despachar(+b.dataset.despachar);
        else if (b.dataset.pedCerrar != null) quitarFiltro();
        else if (b.dataset.calor != null) tres?.calor();
        else if (b.dataset.ir) G.ir(b.dataset.ir);
      });

      // ---------- interacción común (3D y plano) ----------
      on(root, 'click', e => {
        const pila = e.target.closest('[data-pila]');
        if (pila) {
          const [a, s, j, k] = pila.dataset.pila.split('|').map(Number);
          const xs = posiciones.filter(q => q.a === a && q.s === s && q.j === j && q.k === k && q.pallet).map(q => q.pallet);
          const x = (filtro ? xs.find(y => filtro.has(y)) : null) || xs[0]; if (x) seleccionar(x, true);
          return;
        }
        const b = e.target.closest('button, [data-pallet]'); if (!b) return;
        if (b.dataset.reintentar != null) { G.ir(location.hash.slice(1)); return; }
        if (b.dataset.reiniciar != null) { if (G.reiniciarDemo) G.reiniciarDemo(); else { L.reiniciar(); G.ir(location.hash.slice(1)); } G.toast('La demo volvió al estado de las 11:20.'); return; }
        if (b.dataset.modo) {
          modo = ses.modo = b.dataset.modo;
          G.$$('[data-modo]', root).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); });
          pintarModo(); if (tres) tres.recolorear(); else pintarPlano();
        } else if (b.dataset.cam) tres?.irVista(b.dataset.cam);
        else if (b.dataset.sug) elegir(sugs[+b.dataset.sug]);
        else if (b.dataset.pallet) seleccionar(pallets[+b.dataset.pallet], true);
        else if (b.dataset.verSku) { const p = L.producto(b.dataset.verSku); qEl.value = p.corto; $('#bod-limpiar').hidden = false; aplicarFiltro(pallets.filter(x => x.sku === p.sku), p.corto); }
        else if (b.dataset.ver) {
          const v = b.dataset.ver;
          const lista = v === 'vence' ? enBodega().filter(x => x.vence < 45) : v === 'rot' ? enBodega().filter(malUbicado) : enBodega().filter(x => x.p.marca.startsWith('brfor'));
          const nombre = v === 'vence' ? 'Vencen en menos de 45 días' : v === 'rot' ? 'Rotación alta mal ubicada' : 'Br For (gato y perro)';
          qEl.value = nombre; $('#bod-limpiar').hidden = false; aplicarFiltro(lista, nombre);
        } else if (b.dataset.pasillo) {
          const a = +b.dataset.pasillo;
          if (filtro?.temporal) filtro = null;
          pasilloOn = a; pintarOcupacion();
          qEl.value = `Pasillo ${B.pasillos[a][0]}`; $('#bod-limpiar').hidden = false;
          aplicarFiltro(enBodega().filter(x => x.zona === 'rack' && x.q.a === a), `Pasillo ${B.pasillos[a][0]}`, { pasillo: a });
        } else if (b.dataset.feed) {
          const ev = feed[+b.dataset.feed]; if (ev?.x && vivo(ev.x)) seleccionar(ev.x, true);
        } else if (b.dataset.acc) {
          const acc = b.dataset.acc;
          if (acc === 'cerrar') seleccionar(null);
          else tres?.accion(acc, sel);
        }
      });
      $('#bod-limpiar').addEventListener('click', () => { quitarFiltro(); qEl.focus(); });
      pintarOcupacion(); pintarModo(); pintarFeed(); pintarPedidos();
      limpiezas.push(G.escuchar?.('reinicio', () => { anulado = true; setTimeout(() => G.ir(location.hash.slice(1)), 0); }));
      let pedPend = 0;
      limpiezas.push(G.escuchar?.('inventario', () => {
        claveFicha = ''; if (tres) tres.refrescar(); else { pintarOcupacion(); if (sel) pintarFicha(); }
        if (!pedPend) pedPend = requestAnimationFrame(() => { pedPend = 0; if (root.isConnected) pintarPedidos(); });
      }));
      limpiezas.push(() => cancelAnimationFrame(pedPend));
      L.sincronizar?.();

      // ---------- three, con plazo para el motor y todos sus complementos ----------
      let THREE, mods;
      try {
        mods = await G.conPlazo(Promise.all([
          G.lib.three(), import('three/addons/controls/OrbitControls.js'), import('three/addons/environments/RoomEnvironment.js'),
          import('three/addons/postprocessing/EffectComposer.js'), import('three/addons/postprocessing/RenderPass.js'),
          import('three/addons/postprocessing/OutlinePass.js'), import('three/addons/postprocessing/OutputPass.js'),
          import('three/addons/postprocessing/GTAOPass.js'), import('three/addons/renderers/CSS2DRenderer.js'),
          import('three/addons/utils/BufferGeometryUtils.js'), import('three/addons/geometries/RoundedBoxGeometry.js'),
        ]), 12000, 'el motor 3D');
      } catch (err) {
        if (!ctx.vigente()) return;
        console.warn('Bodega sin 3D:', err.message);
        sinTres(/lenta/.test(err.message) ? `${err.message}.` : 'No se pudo cargar el visor 3D. Revisa la conexión a internet.');
        return;
      }
      if (!ctx.vigente()) return;
      await Promise.race([document.fonts?.load('600 40px "Instrument Sans"'), G.esperar(1200)]).catch(() => {});
      if (!ctx.vigente()) return;
      THREE = mods[0];
      const { OrbitControls } = mods[1], { RoomEnvironment } = mods[2], { EffectComposer } = mods[3], { RenderPass } = mods[4];
      const { OutlinePass } = mods[5], { OutputPass } = mods[6], { GTAOPass } = mods[7], { CSS2DRenderer, CSS2DObject } = mods[8];
      const BGU = mods[9], { RoundedBoxGeometry } = mods[10];
      const M = L.modelos(THREE, BGU, RoundedBoxGeometry);
      limpiezas.push(() => M.dispose());
      host.innerHTML = '';
      const W = () => host.clientWidth || 1200, H = () => host.clientHeight || 700;
      let renderer;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
      } catch (err) { console.error(err); sinTres('Este equipo no pudo abrir el visor 3D (WebGL).'); return; }
      let pr = Math.min(devicePixelRatio || 1, 1.5);
      renderer.setPixelRatio(pr); renderer.setSize(W(), H());
      renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.0;
      const cv = renderer.domElement; cv.tabIndex = 0; cv.setAttribute('aria-label', 'Vista 3D de la bodega. Arrastra para girar, rueda para acercar, flechas para desplazar.');
      host.appendChild(cv);
      const css2d = new CSS2DRenderer(); css2d.setSize(W(), H()); css2d.domElement.className = 'bod-etqs'; host.appendChild(css2d.domElement);
      limpiezas.push(() => { renderer.dispose(); renderer.forceContextLoss(); cv.remove(); css2d.domElement.remove(); });

      const scene = new THREE.Scene();
      const FONDO = new THREE.Color('#EDF0EC');
      scene.background = FONDO; scene.fog = new THREE.Fog(FONDO, 110, 300);
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
      scene.environment = envRT.texture; scene.environmentIntensity = 0.45;
      pmrem.dispose();
      limpiezas.push(() => envRT.dispose());
      const cam = new THREE.PerspectiveCamera(30, W() / H(), 0.3, 900);
      const ctr = new OrbitControls(cam, cv);
      ctr.enableDamping = true; ctr.dampingFactor = 0.08; ctr.maxPolarAngle = PI * 0.495; ctr.minDistance = 3; ctr.maxDistance = 170;
      ctr.listenToKeyEvents(cv); ctr.keyPanSpeed = 14;
      limpiezas.push(() => ctr.dispose());

      // luces
      scene.add(new THREE.HemisphereLight('#FFFFFF', '#C9D1CB', 0.35));
      const sol = new THREE.DirectionalLight('#FFF6E6', 3.1);
      sol.position.set(-26, 46, 30); sol.target.position.set(2, 0, 8); scene.add(sol, sol.target);
      sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048);
      Object.assign(sol.shadow.camera, { left: -38, right: 38, top: 34, bottom: -34, near: 10, far: 130 });
      sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.03; sol.shadow.radius = 3;

      const t = M.t, caja = M.caja, unir = M.unir;
      const mVcol = M.mat('vcolEsc', { vertexColors: true, roughness: 0.75, metalness: 0.05 });
      const agregar = (geo, mat, sombra = true, recibe = true) => { const o = new THREE.Mesh(geo, mat); o.castShadow = sombra; o.receiveShadow = recibe; scene.add(o); return o; };

      // ---------- piso con demarcación ----------
      const S = 40, FX = B.x1 - B.x0, FZ = B.z1 - B.z0;
      const txPiso = M.textura(FX * S, FZ * S, (x, w, h) => {
        const px = v => (v - B.x0) * S, pz = v => (v - B.z0) * S;
        x.fillStyle = '#E8EAE6'; x.fillRect(0, 0, w, h);
        const r = G.rng(12); x.globalAlpha = 0.045;
        for (let i = 0; i < 2600; i++) { x.fillStyle = r() > 0.5 ? '#AEB6B0' : '#FFFFFF'; x.beginPath(); x.arc(r() * w, r() * h, 3 + r() * 26, 0, 7); x.fill(); }
        x.globalAlpha = 1; x.strokeStyle = 'rgba(150,160,154,.35)'; x.lineWidth = 1.5;
        for (let v = B.x0 + 6; v < B.x1; v += 6) { x.beginPath(); x.moveTo(px(v), 0); x.lineTo(px(v), h); x.stroke(); }
        for (let v = B.z0 + 6; v < B.z1; v += 6) { x.beginPath(); x.moveTo(0, pz(v)); x.lineTo(w, pz(v)); x.stroke(); }
        const am = '#E0B035';
        const linea = (x1, z1, x2, z2, c = am, a = 0.1) => { x.strokeStyle = c; x.lineWidth = a * S; x.beginPath(); x.moveTo(px(x1), pz(z1)); x.lineTo(px(x2), pz(z2)); x.stroke(); };
        const rect = (x1, z1, x2, z2, c = am, a = 0.1) => { x.strokeStyle = c; x.lineWidth = a * S; x.strokeRect(px(x1), pz(z1), (x2 - x1) * S, (z2 - z1) * S); };
        const zRb = B.zRack - B.bahias * B.bahia;
        B.pasillos.forEach(([, ax]) => { linea(ax - 1.62, zRb, ax - 1.62, B.zRack + 0.1); linea(ax + 1.62, zRb, ax + 1.62, B.zRack + 0.1); });
        x.fillStyle = 'rgba(160,170,163,.12)';
        B.pasillos.forEach(([, ax]) => [-1, 1].forEach(s => x.fillRect(px(ax + s * 2.2 - 0.62), pz(zRb), 1.24 * S, (B.zRack - zRb) * S)));
        linea(-19.6, 2.6, 19.6, 2.6); linea(-19.6, 8.2, 19.6, 8.2);
        x.setLineDash([0.9 * S, 0.7 * S]); linea(-18, 5.4, 18, 5.4, 'rgba(255,255,255,.95)', 0.12); x.setLineDash([]);
        // flechas en el pasillo transversal
        x.fillStyle = 'rgba(255,255,255,.95)';
        for (const [ax, dir] of [[-15, 1], [-3, -1], [7, 1], [16, -1]]) { x.beginPath(); const cx = px(ax), cz = pz(dir > 0 ? 4.2 : 6.6); x.moveTo(cx + dir * 0.9 * S, cz); x.lineTo(cx - dir * 0.3 * S, cz - 0.45 * S); x.lineTo(cx - dir * 0.3 * S, cz + 0.45 * S); x.fill(); x.fillRect(Math.min(cx - dir * 0.3 * S, cx - dir * 1.4 * S), cz - 0.12 * S, 1.1 * S, 0.24 * S); }
        // zonas del frente
        rect(-16.2, 8.8, 1.85, 17.6); rect(2.15, 8.8, 6.35, 17.6, '#7FA6D9'); rect(6.55, 8.8, 16.5, 17.6);
        for (let d = 0; d < 4; d++) spotsDesp(d).forEach(sx => rect(sx - 0.55, Z_FILA - 0.66, sx + 0.55, Z_FILA + 0.66, 'rgba(255,255,255,.95)', 0.06));
        SPOTS_REC.forEach(sx => rect(sx - 0.55, Z_FILA - 0.66, sx + 0.55, Z_FILA + 0.66, 'rgba(255,255,255,.95)', 0.06));
        // cuarentena (rayado) y baterías
        x.save(); x.beginPath(); x.rect(px(16.7), pz(-14.5), 2.9 * S, 15 * S); x.clip();
        x.strokeStyle = 'rgba(210,70,60,.22)'; x.lineWidth = 0.12 * S; for (let k = -20; k < 40; k++) { x.beginPath(); x.moveTo(px(16.7), pz(-14.5 + k * 0.8)); x.lineTo(px(19.6), pz(-14.5 + k * 0.8 + 2.9)); x.stroke(); }
        x.restore(); rect(16.7, -14.5, 19.6, 0.5, '#D2463C', 0.1);
        rect(-19.6, -9, -15.4, 0.6, '#7FA6D9');
        // textos pintados
        x.fillStyle = 'rgba(78,90,83,.72)'; x.textBaseline = 'middle';
        const txt = (s, cx, cz, tam, rot = 0, al = 'center') => { x.save(); x.translate(px(cx), pz(cz)); x.rotate(rot); x.font = `600 ${tam * S}px "Instrument Sans", sans-serif`; x.textAlign = al; x.fillText(s, 0, 0); x.restore(); };
        txt('Despacho', -7.2, 15.4, 1.25); txt('Recepción', 11.5, 15.4, 1.25); txt('Alistamiento', 4.25, 9.6, 0.5);
        txt('Cuarentena y devoluciones', 18.15, -7, 0.55, -PI / 2); txt('Carga de baterías', -17.5, -4.2, 0.52, -PI / 2);
        for (let d = 0; d < 6; d++) txt(String(d + 1), B.andenes[d], 13.6, 1.1);
        B.pasillos.forEach(([l, ax]) => txt(l, ax, 3.75, 0.9));
      });
      const piso = agregar(t(new THREE.PlaneGeometry(FX, FZ).rotateX(-PI / 2)), t(new THREE.MeshStandardMaterial({ map: txPiso, roughness: 0.62, metalness: 0.02, envMapIntensity: 0.6 })), false, true);
      piso.position.set(0, 0.002, 0);
      agregar(t(new THREE.BoxGeometry(FX, -B.patio, FZ - 0.6).translate(0, B.patio / 2, -0.3)), M.mat('losa', { color: '#CDD2CE', roughness: 0.9 }), false, true);

      // ---------- patio, muelles, muros, estructura ----------
      M.patio(scene);
      const MU = M.muelles(scene);
      const txMuro = M.textura(64, 64, (x, w, h) => { x.fillStyle = '#F5F7F5'; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(24,33,28,.05)'; x.fillRect(w / 2 - 3, 0, 6, h); x.fillStyle = 'rgba(255,255,255,.7)'; x.fillRect(w / 2 + 3, 0, 2, h); }, true);
      txMuro.repeat.set(1.2, 1);
      const mMuro = t(new THREE.MeshStandardMaterial({ map: txMuro, roughness: 0.75, side: THREE.DoubleSide }));
      const fondo = new THREE.Shape(); fondo.moveTo(B.x0, 0); fondo.lineTo(B.x1, 0); fondo.lineTo(B.x1, B.alero); fondo.lineTo(0, B.cumbre); fondo.lineTo(B.x0, B.alero); fondo.closePath();
      const muroF = agregar(t(new THREE.ExtrudeGeometry(fondo, { depth: 0.2, bevelEnabled: false })), mMuro); muroF.position.z = B.z0 - 0.2;
      const lado = agregar(t(new THREE.BoxGeometry(0.2, B.alero, FZ).translate(B.x0 - 0.1, B.alero / 2, 0)), mMuro);
      lado.geometry.attributes.uv.array.forEach((v, i, a) => { a[i] = v * (i % 2 === 0 ? FZ : B.alero); });
      agregar(t(new THREE.BoxGeometry(0.2, 1.4, FZ).translate(B.x1 + 0.1, 0.7, 0)), M.mat('muroBajo', { color: '#E9ECEA', roughness: 0.8 }));
      // columnas, cerchas y correas
      const zMarcos = [-18, -10.8, -3.6, 3.6, 10.8, 18];
      const est = [];
      zMarcos.forEach(z => { est.push(caja(0.32, B.alero, 0.32, B.x0 + 0.1, B.alero / 2, z, 1), caja(0.32, B.alero, 0.32, B.x1 - 0.1, B.alero / 2, z, 1)); });
      [-6.75, 4.5].forEach(x => est.push(caja(0.26, 8.2, 0.26, x, 4.1, B.z1 - 0.15, 1)));
      [-10, 0, 10].forEach(x => est.push(caja(0.26, 8.9, 0.26, x, 4.45, B.z0 + 0.15, 1)));
      const yTecho = x => B.alero + (B.cumbre - B.alero) * (1 - Math.abs(x) / 20);
      const V = (x, y, z) => new THREE.Vector3(x, y, z), YB = 7.65;
      const cercha = [];
      cercha.push(M.barra(V(B.x0, B.alero, 0), V(0, B.cumbre, 0), 0.16), M.barra(V(0, B.cumbre, 0), V(B.x1, B.alero, 0), 0.16), M.barra(V(B.x0, YB, 0), V(B.x1, YB, 0), 0.12));
      for (let k = 0; k <= 8; k++) {
        const x = B.x0 + k * 5; cercha.push(M.barra(V(x, YB, 0), V(x, yTecho(x), 0), 0.07));
        if (k < 8) { const x2 = x + 5, haciaCentro = x < 0; cercha.push(haciaCentro ? M.barra(V(x, YB, 0), V(x2, yTecho(x2), 0), 0.06) : M.barra(V(x, yTecho(x), 0), V(x2, YB, 0), 0.06)); }
      }
      const geoCercha = unir(cercha);
      const mAcero = M.mat('acero', { vertexColors: true, color: '#C3CBC8', roughness: 0.5, metalness: 0.4 });
      const estructura = agregar(unir(est), M.mat('columna', { vertexColors: true, color: '#9DA9A5', roughness: 0.5, metalness: 0.45 }));
      const cerchas = new THREE.InstancedMesh(geoCercha, mAcero, zMarcos.length);
      const o3 = new THREE.Object3D();
      zMarcos.forEach((z, i) => { o3.position.set(0, 0, z); o3.updateMatrix(); cerchas.setMatrixAt(i, o3.matrix); });
      cerchas.castShadow = true; scene.add(cerchas);
      const correas = [];
      for (let k = 0; k <= 8; k++) { const x = B.x0 + k * 5; correas.push(caja(0.07, 0.12, FZ + 0.4, x, yTecho(x) + 0.14, 0, 1)); }
      agregar(unir(correas), mAcero);
      // lámparas
      const lamp = [], luzL = [], posL = [];
      B.pasillos.forEach(([, ax]) => [-14, -8, -2].forEach(z => posL.push([ax, z])));
      [-12, -4, 4, 12].forEach(x => [6, 13].forEach(z => posL.push([x, z])));
      posL.forEach(([x, z]) => {
        lamp.push(M.cil(0.32, 0.16, x, 7.5, z, '#7C8682', 16));
        const g = new THREE.CircleGeometry(0.26, 16); g.rotateX(PI / 2); g.translate(x, 7.415, z); luzL.push(M.pintar(g, 1));
      });
      agregar(unir(lamp), M.mat('carcasa', { vertexColors: true, roughness: 0.5, metalness: 0.4 }), false, false);
      scene.add(new THREE.Mesh(unir(luzL), M.mat('lampara', { vertexColors: true, color: '#FFFFFF', emissive: '#FFFDF4', emissiveIntensity: 1 })));
      // techo: paneles que se levantan en la toma de entrada
      const txTecho = M.textura(64, 64, (x, w, h) => { x.fillStyle = '#DDE2DF'; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(24,33,28,.1)'; x.fillRect(0, h / 2 - 4, w, 8); x.fillStyle = 'rgba(255,255,255,.6)'; x.fillRect(0, h / 2 + 4, w, 3); }, true);
      txTecho.repeat.set(1, 10);
      const largoFald = Math.hypot(20, B.cumbre - B.alero), angFald = Math.atan2(B.cumbre - B.alero, 20);
      const techos = [];
      for (let b = 0; b < 5; b++) for (const s of [-1, 1]) {
        const m = t(new THREE.MeshStandardMaterial({ map: txTecho, roughness: 0.5, metalness: 0.35, transparent: true, side: THREE.DoubleSide }));
        const geo = t(new THREE.PlaneGeometry(largoFald, 7.2).rotateX(-PI / 2).rotateZ(-s * angFald));
        const p = new THREE.Mesh(geo, m);
        p.position.set(s * 10, (B.alero + B.cumbre) / 2 + 0.34, zMarcos[b] + 3.6);
        p.castShadow = true; scene.add(p);
        techos.push({ p, m, y0: p.position.y, orden: (4 - b) * 0.18 + (s > 0 ? 0.08 : 0) });
      }
      // oficina, cargadores, alistamiento
      const ofi = [caja(3.4, 0.14, 7.4, -18.1, 3.0, 13.1, '#F3F5F3')];
      [[-19.8, 9.4], [-16.4, 9.4], [-19.8, 16.8], [-16.4, 16.8]].forEach(([x, z]) => ofi.push(caja(0.1, 3, 0.1, x, 1.5, z, '#59615D')));
      agregar(unir(ofi), mVcol);
      const vidrio = agregar(t(new THREE.BoxGeometry(3.4, 2.9, 7.4).translate(-18.1, 1.45, 13.1)), t(new THREE.MeshStandardMaterial({ color: '#BFD2DA', transparent: true, opacity: 0.32, roughness: 0.05, metalness: 0.1, depthWrite: false })), false, false);
      vidrio.renderOrder = 2;
      const escritorios = [caja(1.4, 0.75, 0.7, -18.6, 0.375, 11, '#D9DDD9'), caja(1.4, 0.75, 0.7, -18.6, 0.375, 13.4, '#D9DDD9'), caja(0.5, 0.35, 0.05, -18.6, 0.95, 11.1, '#2B2F2D'), caja(0.5, 0.35, 0.05, -18.6, 0.95, 13.5, '#2B2F2D')];
      [-7.5, -4.5, -1.5].forEach(z => escritorios.push(caja(0.5, 1.2, 0.4, -19.65, 0.6, z, '#4B524E'), caja(0.12, 0.06, 0.02, -19.4, 1.0, z, '#3FD07A')));
      escritorios.push(caja(1.8, 0.85, 0.8, 4.2, 0.425, 16.2, '#C9CFCB'), caja(1.8, 0.04, 0.8, 4.2, 0.87, 16.2, '#E7EAE7'));
      escritorios.push(M.cil(0.8, 0.12, 5.6, 0.06, 13.9, '#5E6662', 24), caja(0.14, 2.3, 0.14, 6.25, 1.15, 13.9, '#5E6662'));
      agregar(unir(escritorios), mVcol);

      // ---------- racks ----------
      const NB = B.bahias, ALTO = B.altoRack, zRb = B.zRack - NB * B.bahia;
      const filas = []; B.pasillos.forEach(([, ax], a) => [-1, 1].forEach(s => filas.push({ x: ax + s * 2.2, a, s })));
      const geoPost = t(new THREE.BoxGeometry(0.09, ALTO, 0.08).translate(0, ALTO / 2, 0));
      const postes = new THREE.InstancedMesh(geoPost, t(new THREE.MeshStandardMaterial({ color: '#2D63B3', roughness: 0.42, metalness: 0.45 })), filas.length * (NB + 1) * 2);
      const arr = [];
      for (let y = 0.25; y < ALTO - 0.4; y += 1.15) { arr.push(M.barra(V(-0.5, y, 0), V(0.5, y + 0.58, 0), 0.04), M.barra(V(0.5, y + 0.58, 0), V(-0.5, y + 1.15, 0), 0.04)); }
      arr.push(M.barra(V(-0.5, 0.15, 0), V(0.5, 0.15, 0), 0.05), M.barra(V(-0.5, ALTO - 0.1, 0), V(0.5, ALTO - 0.1, 0), 0.05));
      const geoArr = unir(arr);
      const arriost = new THREE.InstancedMesh(geoArr, M.mat('arriost', { vertexColors: true, color: '#2D63B3', roughness: 0.45, metalness: 0.45 }), filas.length * (NB + 1));
      const geoViga = t(new THREE.BoxGeometry(0.06, 0.13, B.bahia - 0.09));
      const vigas = new THREE.InstancedMesh(geoViga, t(new THREE.MeshStandardMaterial({ color: '#E8762C', roughness: 0.4, metalness: 0.3 })), filas.length * NB * 3 * 2);
      const geoProt = t(new THREE.BoxGeometry(0.22, 0.45, 0.6).translate(0, 0.225, 0));
      const prot = new THREE.InstancedMesh(geoProt, t(new THREE.MeshStandardMaterial({ color: '#E8B630', roughness: 0.5 })), filas.length);
      let ip = 0, ia = 0, iv = 0;
      filas.forEach((f, fi) => {
        for (let b = 0; b <= NB; b++) {
          const z = B.zRack - b * B.bahia;
          for (const dx of [-0.5, 0.5]) { o3.position.set(f.x + dx, 0, z); o3.rotation.set(0, 0, 0); o3.updateMatrix(); postes.setMatrixAt(ip++, o3.matrix); }
          o3.position.set(f.x, 0, z); o3.rotation.set(0, 0, 0); o3.updateMatrix(); arriost.setMatrixAt(ia++, o3.matrix);
        }
        for (let b = 0; b < NB; b++) for (let l = 1; l < 4; l++) for (const dx of [-0.5, 0.5]) {
          o3.position.set(f.x + dx, B.niveles[l] - 0.065, B.zRack - b * B.bahia - B.bahia / 2); o3.rotation.set(0, 0, 0); o3.updateMatrix(); vigas.setMatrixAt(iv++, o3.matrix);
        }
        o3.position.set(f.x, 0, B.zRack + 0.35); o3.rotation.set(0, 0, 0); o3.updateMatrix(); prot.setMatrixAt(fi, o3.matrix);
      });
      [postes, arriost, vigas, prot].forEach(m => { m.castShadow = true; m.receiveShadow = true; scene.add(m); });
      // letreros colgantes de pasillo
      const txLetrero = M.textura(5 * 128, 128, (x, w, h) => {
        B.pasillos.forEach(([l], i) => { x.fillStyle = '#1F4D7A'; x.fillRect(i * 128 + 4, 4, 120, 120); x.fillStyle = '#FFFFFF'; x.font = '700 84px "Instrument Sans", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(l, i * 128 + 64, 70); });
      });
      B.pasillos.forEach(([, ax], i) => {
        const g = t(new THREE.BoxGeometry(1.1, 1.1, 0.06));
        const uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setX(k, (i + uv.getX(k)) / 5);
        const m = new THREE.Mesh(g, t(new THREE.MeshStandardMaterial({ map: txLetrero, roughness: 0.6 })));
        m.position.set(ax, 6.65, B.zRack + 0.6); scene.add(m);
      });

      // ---------- pallets (instancias) ----------
      const MAX = pallets.length + 120;
      const geoBase = M.geoBase(), geoCarga = M.geoCarga();
      const mBase = M.mat('madera', { vertexColors: true, color: '#C8A274', roughness: 0.9 });
      const mCarga = t(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.02 }));
      const mFilm = t(new THREE.MeshStandardMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.17, roughness: 0.16, metalness: 0, depthWrite: false, envMapIntensity: 1.8 }));
      const geoFilm = t(new THREE.BoxGeometry(1.0, 1.275, 1.19).translate(0, 0.6375, 0));
      const geoHit = t(new THREE.BoxGeometry(1.0, 1.43, 1.2).translate(0, 0.56, 0));
      const base = new THREE.InstancedMesh(geoBase, mBase, MAX);
      const carga = new THREE.InstancedMesh(geoCarga, mCarga, MAX);
      const film = new THREE.InstancedMesh(geoFilm, mFilm, MAX);
      const hit = new THREE.InstancedMesh(geoHit, t(new THREE.MeshBasicMaterial()), MAX); hit.visible = false;
      // etiquetas: un atlas con una celda por marca
      const MARCAS = L.marcas(), marcasIdx = new Map(MARCAS.map((m, i) => [m.id, i]));
      const CW = 256, CH = 186;
      const txEtq = M.textura(CW * 4, CH * 4, (x) => {
        for (let c = 0; c < 16; c++) {
          const cx = (c % 4) * CW, cy = (3 - Math.floor(c / 4)) * CH, m = c < 15 ? MARCAS[c] : null;
          x.fillStyle = '#F7F8F6'; x.fillRect(cx + 3, cy + 3, CW - 6, CH - 6);
          if (!m) continue;
          x.fillStyle = m.color; x.fillRect(cx + 3, cy + 3, CW - 6, 60);
          x.fillStyle = '#FFFFFF'; x.font = '700 30px "Instrument Sans", sans-serif'; x.textBaseline = 'middle'; x.fillText(m.nombre, cx + 16, cy + 34, CW - 30);
          x.fillStyle = '#5E6A62'; x.font = '500 15px "Instrument Sans", sans-serif'; x.fillText('Gesto Agro S.A.S. · Cota', cx + 16, cy + 82);
          const r = G.rng(c + 3); let bx = cx + 16;
          x.fillStyle = '#1B1F1D'; while (bx < cx + CW - 20) { const bw = 1 + Math.floor(r() * 4); x.fillRect(bx, cy + 100, bw, 52); bx += bw + 1 + Math.floor(r() * 3); }
          x.fillStyle = '#5E6A62'; x.font = '500 13px "Instrument Sans", sans-serif'; x.fillText('Lote · Vence · Unidades', cx + 16, cy + 168);
        }
      });
      const geoEtq = t(new THREE.PlaneGeometry(0.36, 0.26));
      geoEtq.setAttribute('aCelda', new THREE.InstancedBufferAttribute(new Float32Array(MAX).fill(15), 1));
      const mEtq = t(new THREE.MeshStandardMaterial({ map: txEtq, roughness: 0.7 }));
      mEtq.onBeforeCompile = s => {
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aCelda;')
          .replace('#include <uv_vertex>', '#include <uv_vertex>\n  vMapUv = (vMapUv + vec2(mod(aCelda, 4.0), floor(aCelda / 4.0))) * 0.25;');
      };
      const etq = new THREE.InstancedMesh(geoEtq, mEtq, MAX);
      base.castShadow = carga.castShadow = true; base.receiveShadow = carga.receiveShadow = true;
      scene.add(base, carga, film, etq, hit);
      hit.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 8), 70);
      [base, carga, film, etq, hit].forEach(m => { m.count = MAX; m.frustumCulled = false; });
      const CERO = new THREE.Matrix4().makeScale(0, 0, 0);
      const libresIdx = [];
      for (let i = MAX - 1; i >= 0; i--) libresIdx.push(i);
      const porIdx = new Array(MAX).fill(null);
      const qq = new THREE.Quaternion(), vv = new THREE.Vector3(), ss = new THREE.Vector3(), mm = new THREE.Matrix4(), EJE_Y = new THREE.Vector3(0, 1, 0);
      const colAttr = () => carga.instanceColor;
      const tmpC = new THREE.Color();
      for (let i = 0; i < MAX; i++) { base.setMatrixAt(i, CERO); carga.setMatrixAt(i, CERO); film.setMatrixAt(i, CERO); etq.setMatrixAt(i, CERO); hit.setMatrixAt(i, CERO); carga.setColorAt(i, tmpC.set(FANTASMA)); }
      const sucios = new Set();
      const ubicarInst = x => {
        const i = x.i; if (i == null) return;
        if (x.oculto) { [base, carga, film, etq, hit].forEach(m => m.setMatrixAt(i, CERO)); sucios.add('m'); return; }
        const lleno = Math.max(0.3, Math.ceil(x.unidades / x.p.porPallet * 4) / 4);
        qq.setFromAxisAngle(EJE_Y, x.yaw);
        mm.compose(x.pos, qq, ss.set(1, 1, 1)); base.setMatrixAt(i, mm);
        vv.copy(x.pos); vv.y += 0.155; mm.compose(vv, qq, ss.set(1, lleno, 1)); film.setMatrixAt(i, mm); hit.setMatrixAt(i, mm);
        const vis = x.vis ?? 1;
        if (vis < 0.02) carga.setMatrixAt(i, CERO); else { mm.compose(vv, qq, ss.set(0.35 + 0.65 * vis, lleno * vis, 0.35 + 0.65 * vis)); carga.setMatrixAt(i, mm); }
        vv.set(0.22, 0.155 + Math.min(0.62, lleno * 1.26 * 0.55), 0.6).applyQuaternion(qq).add(x.pos); mm.compose(vv, qq, ss.set(1, 1, 1)); etq.setMatrixAt(i, mm);
        sucios.add('m');
      };
      const alta = x => {
        x.i = libresIdx.pop(); porIdx[x.i] = x; x.oculto = false;
        geoEtq.attributes.aCelda.array[x.i] = marcasIdx.get(x.p.marca) ?? 15; geoEtq.attributes.aCelda.needsUpdate = true;
        carga.setColorAt(x.i, tmpC.set(colorDe(x))); x.col = [tmpC.r, tmpC.g, tmpC.b];
        ubicarInst(x);
      };
      const baja = x => { if (x.i == null) return; x.oculto = true; ubicarInst(x); porIdx[x.i] = null; libresIdx.push(x.i); x.i = null; };
      const posDeZona = x => { const [px, pz, yaw, py] = zonaXZ(x); return [new THREE.Vector3(px, py, pz), yaw]; };
      pallets.forEach(x => { x.i = null; if (!vivo(x) || x.zona === 'montacargas') return; const [p, y] = posDeZona(x); x.pos = p; x.yaw = y; alta(x); });
      carga.instanceColor.needsUpdate = true;

      // ---------- transiciones de color ----------
      let anim = null;
      const recolorear = (inmediato = false, origen = null) => {
        const ca = colAttr().array;
        const desde = new Float32Array(ca), hacia = new Float32Array(ca.length), demora = new Float32Array(MAX);
        const o = origen || new THREE.Vector3(-20, 0, 18);
        for (let i = 0; i < MAX; i++) {
          const x = porIdx[i];
          if (!x) { hacia.set([desde[i * 3], desde[i * 3 + 1], desde[i * 3 + 2]], i * 3); continue; }
          tmpC.set(colorDe(x)); hacia[i * 3] = tmpC.r; hacia[i * 3 + 1] = tmpC.g; hacia[i * 3 + 2] = tmpC.b;
          demora[i] = x.pos.distanceTo(o) * 0.011 + x.pos.y * 0.02;
          const fan = filtro && !filtro.has(x) && !filtro.temporal;
          geoEtq.attributes.aCelda.array[i] = fan ? 15 : marcasIdx.get(x.p.marca) ?? 15;
          x.visDesde = x.vis ?? 1; x.visHacia = 1;
        }
        geoEtq.attributes.aCelda.needsUpdate = true;
        if (inmediato || G.reducir) {
          ca.set(hacia); colAttr().needsUpdate = true; anim = null;
          porIdx.forEach(x => { if (x && x.vis !== x.visHacia) { x.vis = x.visHacia; ubicarInst(x); } });
          return;
        }
        anim = { t: 0, desde, hacia, demora };
      };
      const pasoColor = dt => {
        if (!anim) return;
        anim.t += dt;
        const ca = colAttr().array; let vivo = false;
        for (let i = 0; i < MAX; i++) {
          const k = clamp((anim.t - anim.demora[i]) / 0.45, 0, 1); if (k < 1) vivo = true;
          const e = suave(k);
          for (let c = 0; c < 3; c++) ca[i * 3 + c] = anim.desde[i * 3 + c] + (anim.hacia[i * 3 + c] - anim.desde[i * 3 + c]) * e;
          const x = porIdx[i];
          if (x && x.visDesde !== x.visHacia) { const v = x.visDesde + (x.visHacia - x.visDesde) * e; if (v !== x.vis) { x.vis = v; ubicarInst(x); } }
        }
        colAttr().needsUpdate = true;
        if (!vivo) anim = null;
      };

      // ---------- camiones y etiquetas de andén ----------
      const COLS_CAB = ['#F2F3F1', '#2F4A5E', '#C9D1CC', '#7C2A25', '#F2F3F1', '#3C5A45'];
      const COLS_CONT = ['#B4573E', '#2F6F7E', '#8C9692'];
      const etqAnden = [];
      const irAndenes = T => { L.foco = { turno: T.id }; G.ir('logistica/andenes'); };
      const llegadas = {}, salidas = [];
      let camP = null; // camión de la flota propia para los pedidos de la bodega: { d, g, placa, conductor, fase, t, ida, curva }
      const camionDe = (T, k) => M.camion({ tipo: T.vehiculo, cabina: COLS_CAB[k % COLS_CAB.length], color: T.vehiculo === 'contenedor' ? COLS_CONT[k % 3] : '#F4F5F3' });
      const ponerCamion = (d, Mh, llegar) => {
        const g = camionDe(Mh.T, d); g.position.set(B.andenes[d], 0, B.zCamion); scene.add(g); Mh.cam = g;
        g.userData.clic = { tipo: 'anden', d };
        Mh.llegando = !!llegar && !G.reducir;
        if (Mh.llegando) llegadas[d] = { t: 0, g, curva: L.curvaReversa(THREE, B.andenes[d]), ida: new THREE.CatmullRomCurve3([[76, 52], [66, 42.6], [40, 41.6], [B.andenes[d] - 11, PATIO.carril]].map(([x, z]) => new THREE.Vector3(x, 0, z))) };
        MU.abrir(MU.puertas[d], Mh.llegando ? 0 : 1); MU.semaforo(MU.puertas[d], Mh.llegando ? 'alerta' : 'ok');
      };
      B.andenes.forEach((_, d) => {
        const div = document.createElement('button'); div.type = 'button'; div.className = 'bod-anden';
        const obj = new CSS2DObject(div); obj.position.set(B.andenes[d], 5.2, B.zMuelle + 0.4); scene.add(obj);
        etqAnden.push({ div, obj, d });
        on(div, 'click', () => abrirCamion({ tipo: 'anden', d }));
        const Mh = muelleHoy[d];
        if (Mh) { ses.animados ??= new Set(); const ultimo = muelleHoy.filter(Boolean).reduce((a, b) => (b.T.ini > a.T.ini ? b : a)); const llega = Mh === ultimo && L.horaReloj() - Mh.T.ini < 0.25 && !ses.animados.has(Mh.T.id); ses.animados.add(Mh.T.id); ponerCamion(d, Mh, llega); } else { MU.abrir(MU.puertas[d], 0); MU.semaforo(MU.puertas[d], null); }
      });
      // camiones en el patio (esperan turno), según la hora
      let firmaPatio = '', patioObjs = [];
      const etqPatio = [];
      const actualizarPatio = h => {
        const lista = (L.turnos ? L.turnos() : []).filter(T => !T.noLlega && T.llegada <= h && h < T.ini - 0.0001).slice(0, 3);
        const firma = lista.map(T => T.id).join(',');
        if (firma === firmaPatio) { etqPatio.forEach((div, k) => { const sm = div.querySelector('small'); if (sm) sm.textContent = `espera ${Math.round((h - lista[k].llegada) * 60)} min`; }); return; }
        firmaPatio = firma;
        patioObjs.forEach(o => scene.remove(o)); etqPatio.splice(0).forEach(d => d.remove()); patioObjs = [];
        lista.forEach((T, k) => {
          const g = camionDe(T, k + 2); g.position.set(PATIO.puestos[k] + g.userData.largo, 0, PATIO.filaEspera); g.rotation.y = -PI / 2; scene.add(g);
          g.userData.clic = { tipo: 'patio', T };
          const div = document.createElement('button'); div.type = 'button'; div.className = 'bod-espera';
          div.innerHTML = `<i></i>${T.placa} <small>espera ${Math.round((h - T.llegada) * 60)} min</small>`;
          div.setAttribute('aria-label', `${T.placa}, ${T.cliente}, espera turno en el andén ${T.anden}. Abre la tarjeta del camión.`);
          div.addEventListener('click', () => abrirCamion({ tipo: 'patio', T }));
          const obj = new CSS2DObject(div); obj.position.set(PATIO.puestos[k] + g.userData.largo / 2, 3.6, PATIO.filaEspera); scene.add(obj);
          patioObjs.push(g, obj); etqPatio.push(div);
        });
      };
      actualizarPatio(L.horaReloj());
      const pintarAndenes = () => etqAnden.forEach(({ div, d }) => {
        const Mh = muelleHoy[d];
        if (!Mh && camP?.d === d) {
          const D = desp?.d === d ? desp : null, llega = camP.fase === 'llegando';
          const verbo = llega ? 'atracando' : D ? `${D.cargados} de ${D.total} pallets` : 'esperando pedido';
          div.style.setProperty('--c', llega ? 'var(--alerta)' : 'var(--ac)'); div.style.setProperty('--p', D ? D.cargados / D.total * 100 : 0);
          div.setAttribute('aria-label', `Andén ${d + 1}: ${camP.placa}, ${D ? `pedido ${D.P.pedido} de ${D.P.cliente}` : 'camión de la flota propia'}, ${verbo}.`);
          div.innerHTML = `<span class="anillo"><b>${d + 1}</b></span><span class="txt"><b>${camP.placa}</b> ${G.esc(D ? D.P.cliente : 'Flota Gesto')} · ${verbo}</span>`;
          return;
        }
        if (!Mh) { div.style.removeProperty('--c'); div.style.setProperty('--p', 0); div.innerHTML = `<span class="anillo"><b>${d + 1}</b></span><span class="txt"><b>Andén ${d + 1}</b> libre</span>`; div.setAttribute('aria-label', `Andén ${d + 1}, libre`); return; }
        const T = Mh.T, carg = T.tipo === 'Cargue';
        const c = Mh.llegando ? 'var(--alerta)' : Mh.hechos >= T.pallets ? 'var(--tinta-3)' : carg ? 'var(--ok)' : 'var(--info)';
        const verbo = Mh.llegando ? 'atracando' : Mh.hechos >= T.pallets ? 'listo' : `${Mh.hechos} de ${T.pallets} pallets`;
        div.style.setProperty('--c', c);
        div.style.setProperty('--p', Math.min(100, Mh.hechos / T.pallets * 100));
        div.setAttribute('aria-label', `Andén ${d + 1}: ${T.tipo.toLowerCase()} de ${T.cliente}, ${verbo}. Abre Andenes de hoy.`);
        div.innerHTML = `<span class="anillo"><b>${d + 1}</b></span><span class="txt"><b>${T.placa}</b> ${G.esc(T.corto || T.cliente)} · ${verbo}</span>`;
      });
      pintarAndenes();

      // ---------- montacargas: la simulación (estado y trabajos) va aparte de la animación ----------
      const BASE_M = [
        { id: 'M-01', rol: 'despacho', muelles: [0, 1], x: -9.6, z: 8.6, yaw: PI, carril: 0 },
        { id: 'M-02', rol: 'despacho', muelles: [2, 3, 5], x: -5.7, z: 1.2, yaw: PI, carril: 1 },
        { id: 'M-03', rol: 'recepcion', muelles: [4], x: 10.2, z: 15.4, yaw: 0, carril: 3 },
        { id: 'M-04', rol: 'recepcion', muelles: [5], x: -16.4, z: -4.5, yaw: -PI / 2, carril: 2 },
      ];
      // Recorrido desde las 6:00 (metros) y pallets movidos antes de abrir la vista: inventados, en proporción al rol.
      const ODO0 = [7240, 6380, 3920, 3150], MOV0 = [41, 37, 22, 18];
      const geoBlanco = t(new THREE.BoxGeometry(1.7, 2.7, 3.6).translate(0, 1.35, -0.9)), matBlanco = t(new THREE.MeshBasicMaterial());
      const montas = BASE_M.map((b, i) => {
        const mod = M.montacargas(); scene.add(mod.g);
        const prev = ses.montas?.[i] || {};
        const m = { ...b, ...prev, mod, h: prev.h ?? 0.12, v: 0, cola: [], carga: null, bloq: 0, ultimo: prev.ultimo || 0, turnoRR: prev.turnoRR || 0, prioridad: [],
          odo: prev.odo ?? ODO0[i], movidos: prev.movidos ?? MOV0[i], tarea: '', tipo: '', jobD: null };
        mod.g.userData.clic = { tipo: 'monta', m };
        // caja invisible un poco más grande que el montacargas: se puede hacer clic aunque vaya andando
        const blanco = new THREE.Mesh(geoBlanco, matBlanco); blanco.visible = false; mod.g.add(blanco);
        return m;
      });

      const fwd = y => [Math.sin(y), Math.cos(y)];
      const OFF = m => (m.carga ? 0.49 : 1.1);
      const centro = m => { const [fx, fz] = fwd(m.yaw), o = OFF(m); return [m.x - fx * o, m.z - fz * o]; };
      const rotarCentro = (m, dy) => { const [cx, cz] = centro(m), o = OFF(m); m.yaw += dy; const [fx, fz] = fwd(m.yaw); m.x = cx + fx * o; m.z = cz + fz * o; };
      const ruta = (m, x, z) => {
        const lane = CARRILES[m.carril], pts = [];
        if (Math.abs(m.z - lane) > 0.3) pts.push([m.x, lane]);
        if (Math.abs(x - (pts.length ? pts[pts.length - 1][0] : m.x)) > 0.2) pts.push([x, lane]);
        pts.push([x, z]);
        return pts;
      };
      const A = {
        ir: (pts, rev = false) => ({ t: 'ir', pts, k: 0, rev }),
        girar: yaw => ({ t: 'girar', yaw }), alt: h => ({ t: 'alt', h }), esp: s => ({ t: 'esp', s }),
        fn: f => ({ t: 'fn', f }), tomar: x => ({ t: 'tomar', x }), dejar: f => ({ t: 'dejar', f }),
      };
      const reservaRec = new Set(), reservaSpot = {};
      const spotLibreDesp = d => { const usados = new Set(pallets.filter(x => x.zona === 'despacho' && x.spot.d === d).map(x => x.spot.k)); (reservaSpot[d] || []).forEach(k => usados.add(k)); for (let k = 0; k < 3; k++) if (!usados.has(k)) return k; return -1; };
      const spotLibreRec = () => {
        const usados = new Set(pallets.filter(x => x.zona === 'recepcion').map(x => x.spot.k)); reservaRec.forEach(k => usados.add(k));
        // el andén 6 también despacha: sus carriles quedan libres si tiene un cargue
        const desp6 = muelleHoy[5]?.T.tipo === 'Cargue' ? spotsDesp(5) : [];
        for (const k of [2, 3, 1, 4, 5, 0, 6, 7]) if (!usados.has(k) && !desp6.some(x => Math.abs(x - SPOTS_REC[k]) < 1.1)) return k;
        return -1;
      };
      const corto = x => x.p.corto;
      const sacarDeRack = x => { if (x.q) { x.q.pallet = null; x.q = null; } };
      const pendientes = Mh => Mh.lineas.reduce((s, l) => s + Math.max(0, l.total - l.hechas - l.enProceso), 0);
      let lineaOrden = null;
      const quitarLineaOrden = () => { if (lineaOrden) { scene.remove(lineaOrden); lineaOrden.geometry.dispose(); lineaOrden = null; } };

      // trabajos
      const trabajoBajar = (m, x, d, k, manual = false, li = null) => {
        const q = x.q, s = q.s, ax = q.ax, zc = q.z, sx = spotsDesp(d)[k];
        const Mh = muelleHoy[d], T = Mh?.T;
        m.tipo = 'bajar'; m.jobD = d; m.tarea = `Baja ${corto(x)} de ${q.codigo} al carril del andén ${d + 1}`;
        x.reservado = true; x.codAnterior = q.codigo; (reservaSpot[d] ??= []).push(k);
        if (li != null) { Mh.lineas[li].enProceso++; x.linea = li; }
        const acciones = [
          A.ir(ruta(m, ax, zc - 1.1)), A.girar(s > 0 ? PI / 2 : -PI / 2), A.alt(q.y + 0.06),
          A.ir([[ax + s * 1.58, zc]]), A.tomar(x), A.alt(q.y + 0.2), A.ir([[ax + s * 0.49, zc]], true), A.alt(0.28),
          A.girar(0), A.ir(ruta({ ...m, x: ax, z: zc + 0.49 }, sx, Z_FILA - 0.62 - 1.3)), A.ir([[sx, Z_FILA - 0.62]]), A.alt(0.06),
          A.dejar(() => {
            reservaSpot[d] = (reservaSpot[d] || []).filter(v => v !== k);
            Object.assign(x, { zona: 'despacho', spot: { d, k }, turno: manual ? null : T?.id, estado: manual ? 'Llevado a despacho a pedido de Luisa Mejía' : `Alistado para ${T?.cliente}, andén ${d + 1}` });
            if (x.orden) { x.orden.estado = 'entregado'; x.orden.d = d; quitarLineaOrden(); G.toast(`${m.id} dejó el pallet en el carril del andén ${d + 1}.`); }
            evento(`<b>${m.id}</b> bajó ${G.esc(corto(x))} de ${x.codAnterior} para el andén ${d + 1}.`, x);
            refrescar();
          }),
          A.alt(0.02), A.ir([[sx, Z_FILA - 0.62 - 1.6]], true), A.alt(0.12),
        ];
        if (manual && !G.reducir) {
          const pts = [[m.x, m.z]]; acciones.forEach(a => { if (a.t === 'ir') pts.push(...a.pts); });
          quitarLineaOrden();
          const tramos = [];
          for (let i = 1; i < pts.length - 1; i++) {
            const [ax0, az0] = pts[i - 1], [ax1, az1] = pts[i], largo = Math.hypot(ax1 - ax0, az1 - az0); if (largo < 0.05) continue;
            const g = new THREE.BoxGeometry(0.22, 0.02, largo + 0.22); g.rotateY(Math.atan2(ax1 - ax0, az1 - az0)); g.translate((ax0 + ax1) / 2, 0.04, (az0 + az1) / 2); tramos.push(g.toNonIndexed());
          }
          if (tramos.length) { const geo = BGU.mergeGeometries(tramos); tramos.forEach(g => g.dispose()); lineaOrden = new THREE.Mesh(geo, matRuta); scene.add(lineaOrden); }
        }
        return acciones;
      };
      const matRuta = t(new THREE.MeshBasicMaterial({ color: '#1F6B43', transparent: true, opacity: 0.75, depthWrite: false }));
      const trabajoCargar = (m, x, d) => {
        const Mh = muelleHoy[d], T = Mh.T, v = VEH[T.vehiculo] || VEH.doble;
        const sx = spotsDesp(d)[x.spot.k], n = Mh.hechos + Mh.enCamino;
        m.tipo = 'cargar'; m.jobD = d; m.tarea = `Carga ${corto(x)} en ${T.placa}, andén ${d + 1}`;
        Mh.enCamino++; x.reservado = true;
        const lado = n % 2 ? 0.55 : -0.55, fila = Math.floor(n / 2) % Math.floor(v.cap / 2);
        const pz = B.zCamion + v.lb - 0.68 - fila * 1.22, cx = B.andenes[d] + lado;
        return [
          A.ir(ruta(m, sx, Z_FILA - 0.62 - 1.3)), A.alt(0.06), A.ir([[sx, Z_FILA - 0.62]]), A.tomar(x), A.alt(0.22),
          A.ir([[sx, 14.2], [cx, 16.4], [cx, pz - 0.62]]), A.alt(0.06),
          A.dejar(() => {
            Mh.enCamino--; Mh.hechos++;
            const l = Mh.lineas[x.linea]; if (l) { l.hechas++; l.enProceso--; }
            x.zona = 'camion'; baja(x);
            evento(`<b>${m.id}</b> cargó ${G.esc(corto(x))} en ${T.placa} para ${G.esc(T.cliente)}: ${Mh.hechos} de ${T.pallets}.`);
            refrescar(); pintarAndenes();
          }),
          A.ir([[cx, 15.6]], true), A.alt(0.12),
        ];
      };
      const trabajoDescargar = (m, d, k) => {
        const Mh = muelleHoy[d], T = Mh.T, cx = B.andenes[d] + ((Mh.hechos + Mh.enCamino) % 2 ? 0.55 : -0.55), sx = SPOTS_REC[k];
        const li = Mh.lineas.findIndex(l => l.hechas + l.enProceso < l.total); const l = Mh.lineas[li];
        m.tipo = 'descargar'; m.jobD = d; m.tarea = `Descarga ${T.placa} en el andén ${d + 1}`;
        Mh.enCamino++; l.enProceso++; reservaRec.add(k);
        const p = L.producto(l.sku), idx = l.hechas + l.enProceso - 1;
        let x;
        return [
          A.ir(ruta(m, cx, 15.2)), A.ir([[cx, 16.2]]), A.alt(0.06), A.ir([[cx, B.zCamion + 0.75 - 0.62]]),
          A.fn(() => {
            const r = G.rng(hash(T.id) + idx * 7 + li), dias = Math.round(VIDA[tipoVida(p)] * (0.82 + r() * 0.12));
            x = { sku: p.sku, p, lote: loteDe(p, dias, r), vence: dias, unidades: clamp(l.unidades - idx * p.porPallet, 1, p.porPallet), zona: 'montacargas', q: null, estado: '', recibo: T.id };
            pallets.push(x); x.pos = new THREE.Vector3(cx, 0, B.zCamion + 0.75); x.yaw = PI; alta(x); recolorear(true);
          }),
          { t: 'tomarDiferido', get: () => x }, A.alt(0.22), A.ir([[cx, 15.0]], true),
          A.ir([[16.6, 14.4], [16.6, 9.2], [sx, 9.2]]), A.ir([[sx, Z_FILA - 0.62]]), A.alt(0.06),
          A.dejar(() => {
            Mh.enCamino--; Mh.hechos++; l.hechas++; l.enProceso--; reservaRec.delete(k);
            Object.assign(x, { zona: 'recepcion', spot: { k }, estado: `Recibido de ${T.placa}. Falta ubicarlo en rack.` });
            evento(`<b>${m.id}</b> descargó ${G.esc(corto(x))} de ${T.placa}: ${Mh.hechos} de ${T.pallets}.`, x);
            refrescar(); pintarAndenes();
          }),
          A.alt(0.02), A.ir([[sx, Z_FILA - 0.62 - 1.6]], true), A.alt(0.12),
        ];
      };
      const posLibre = preferir => {
        const libres = posiciones.filter(q => !q.pallet && !q.reservada);
        libres.sort((a, b) => (preferir.includes(a.a) ? 0 : 30) + a.j + a.l * 1.4 - ((preferir.includes(b.a) ? 0 : 30) + b.j + b.l * 1.4));
        return libres[Math.floor(Math.random() * Math.min(5, libres.length))];
      };
      const trabajoUbicar = (m, x, q) => {
        const sx = SPOTS_REC[x.spot.k], s = q.s, ax = q.ax, zc = q.z;
        m.tipo = 'ubicar'; m.tarea = `Ubica ${corto(x)} en ${q.codigo}`;
        x.reservado = true; q.reservada = true;
        return [
          A.ir(ruta(m, sx, Z_FILA - 0.62 - 1.3)), A.alt(0.06), A.ir([[sx, Z_FILA - 0.62]]), A.tomar(x), A.alt(0.22), A.ir([[sx, Z_FILA - 0.62 - 1.5]], true),
          A.ir(ruta({ ...m, x: sx, z: 9 }, ax, zc - 0.49)), A.girar(s > 0 ? PI / 2 : -PI / 2), A.alt(q.y + 0.2),
          A.ir([[ax + s * 1.58, zc]]), A.alt(q.y + 0.06),
          A.dejar(() => {
            q.reservada = false; q.pallet = x; x.q = q;
            Object.assign(x, { zona: 'rack', estado: '' });
            evento(`<b>${m.id}</b> ubicó ${G.esc(corto(x))} en ${q.codigo}.`, x);
            refrescar();
          }),
          A.alt(q.y + 0.01), A.ir([[ax + s * 1.1, zc]], true), A.alt(0.28), A.girar(0),
        ];
      };
      // si no hay recibo, recepción acerca al despacho los pallets de rotación alta que quedaron arriba o al fondo
      const trabajoReubicar = m => {
        const x = pallets.filter(y => malUbicado(y) && !y.reservado).sort((a, b) => b.q.l + b.q.j - a.q.l - a.q.j)[0];
        if (!x) return null;
        const q2 = posiciones.filter(q => !q.pallet && !q.reservada && q.l <= 1 && q.j <= 2).sort((a, b) => a.j + a.l * 1.4 - b.j - b.l * 1.4)[0];
        if (!q2) return null;
        const q = x.q, s = q.s, ax = q.ax, zc = q.z, s2 = q2.s, ax2 = q2.ax, zc2 = q2.z;
        m.tipo = 'reubicar'; m.tarea = `Acerca ${corto(x)}, de rotación alta, de ${q.codigo} a ${q2.codigo}`;
        x.reservado = true; q2.reservada = true;
        return [
          A.ir(ruta(m, ax, zc - 1.1)), A.girar(s > 0 ? PI / 2 : -PI / 2), A.alt(q.y + 0.06), A.ir([[ax + s * 1.58, zc]]), A.tomar(x), A.alt(q.y + 0.2),
          A.ir([[ax + s * 0.49, zc]], true), A.alt(0.28), A.girar(0),
          A.ir(ruta({ ...m, x: ax, z: zc + 0.49 }, ax2, zc2 - 0.49)), A.girar(s2 > 0 ? PI / 2 : -PI / 2), A.alt(q2.y + 0.2), A.ir([[ax2 + s2 * 1.58, zc2]]), A.alt(q2.y + 0.06),
          A.dejar(() => {
            q2.reservada = false; q2.pallet = x; x.q = q2; x.zona = 'rack';
            evento(`<b>${m.id}</b> acercó al despacho ${G.esc(corto(x))}, de rotación alta: de ${x.codAnterior} a ${q2.codigo}.`, x);
            refrescar();
          }),
          A.alt(q2.y + 0.01), A.ir([[ax2 + s2 * 1.1, zc2]], true), A.alt(0.28), A.girar(0), A.esp(4),
        ];
      };
      // Pedido de la bodega: del rack directo al camión de la flota propia. Esperan en fila frente al andén y entra
      // un montacargas a la vez; el puesto dentro del camión se asigna al entrar (se llena de la cabina hacia la puerta).
      const ESPERA_X = [-3.4, -1.1, 1.1, 3.4];
      const trabajoPedido = (m, x, D) => {
        const q = x.q, s = q.s, ax = q.ax, zc = q.z, axD = B.andenes[D.d], v = VEH.sencillo;
        const wx = axD + ESPERA_X[montas.indexOf(m)];
        m.tipo = 'pedido'; m.jobD = null; m.tarea = `Lleva ${corto(x)} de ${q.codigo} al camión ${D.placa} (pedido ${D.P.pedido})`;
        x.codAnterior = q.codigo;
        const entrar = A.ir([]), sacar = A.ir([], true);
        return [
          A.ir(ruta(m, ax, zc - 1.1)), A.girar(s > 0 ? PI / 2 : -PI / 2), A.alt(q.y + 0.06),
          A.ir([[ax + s * 1.58, zc]]), A.tomar(x), A.alt(q.y + 0.2), A.ir([[ax + s * 0.49, zc]], true), A.alt(0.28),
          A.girar(0), A.ir(ruta({ ...m, x: ax, z: zc + 0.49 }, wx, 9.0)),
          { t: 'hasta', f: forzar => {
            if (!forzar && (D.fase === 'atracando' || (D.dentro && D.dentro !== m))) return false;
            D.dentro = m;
            const n = D.slot++, cx = axD + (n % 2 ? 0.55 : -0.55), pz = B.zCamion + v.lb - 0.68 - (Math.floor(n / 2) % Math.floor(v.cap / 2)) * 1.22;
            entrar.pts.push([cx, 13.4], [cx, 16.4], [cx, pz - 0.62]); sacar.pts.push([cx, 15.4]);
            return true;
          } },
          entrar, A.alt(0.06),
          A.dejar(() => {
            x.zona = 'camion'; x.estado = `Cargado en ${D.placa} para el pedido ${D.P.pedido}`; baja(x); D.cargados++;
            evento(`<b>${m.id}</b> cargó ${G.esc(corto(x))} en ${D.placa}: ${D.cargados} de ${D.total} del pedido ${D.P.pedido}.`);
            refrescar(); pintarAndenes(); pintarPedidos();
          }),
          A.alt(0.02), sacar, A.fn(() => { if (D.dentro === m) D.dentro = null; }), A.alt(0.12),
        ];
      };
      const parquear = m => {
        const px = m.rol === 'despacho' ? -15.8 : 17.6, pz = m.rol === 'despacho' ? -1.5 - m.carril * 2.8 : 6.0 - (m.id === 'M-04' ? 2.8 : 0);
        m.tipo = 'parquear';
        if (Math.hypot(m.x - px, m.z - pz) < 0.5) { m.tarea = m.rol === 'despacho' ? 'Parqueado junto a la carga de baterías, esperando trabajo' : 'Parqueado junto a recepción, esperando trabajo'; return [A.esp(2)]; }
        m.tarea = 'Va a parquear: no tiene trabajo pendiente';
        return [A.ir(ruta(m, px, pz)), A.esp(2)];
      };
      // FEFO dentro de la línea pendiente del pedido
      const elegirParaTurno = (Mh, m) => {
        const n = Mh.lineas.length;
        for (let k = 0; k < n; k++) {
          const li = (m.ultimo + k) % n, l = Mh.lineas[li];
          if (l.total - l.hechas - l.enProceso <= 0) continue;
          const x = pallets.filter(y => y.sku === l.sku && y.zona === 'rack' && !y.reservado).sort((a, b) => a.vence - b.vence)[0];
          if (x) { m.ultimo = li + 1; return { x, li }; }
        }
        return null;
      };
      const planear = m => {
        while (m.prioridad.length) {
          const x = m.prioridad.shift();
          if (x.zona === 'rack' && !x.reservado) {
            for (const d of [...m.muelles, 0, 1, 2, 3]) { const k = spotLibreDesp(d); if (k >= 0) return trabajoBajar(m, x, d, k, true); }
            x.orden = null; G.toast('Los carriles de despacho están llenos. Intenta en un momento.');
          }
          if (x.zona === 'recepcion' && !x.reservado) { const q = posLibre([3, 4]); if (q) return trabajoUbicar(m, x, q); }
        }
        // un pedido de la bodega en curso tiene prioridad: cada montacargas libre toma el pallet más cercano
        if (desp && desp.cola.length && !m.carga) {
          let bi = -1, bd = 1e9;
          desp.cola.forEach((x, i) => { if (x.zona !== 'rack' || !x.q) return; const dd = Math.hypot(x.q.ax - m.x, x.q.z - m.z); if (dd < bd) { bd = dd; bi = i; } });
          if (bi >= 0) return trabajoPedido(m, desp.cola.splice(bi, 1)[0], desp);
          desp.total -= desp.cola.length; desp.cola.length = 0; // ya no están en rack (no debería pasar)
        }
        if (m.rol === 'despacho') {
          for (let r = 0; r < m.muelles.length; r++) {
            const d = m.muelles[(m.turnoRR = m.turnoRR + 1) % m.muelles.length];
            const Mh = muelleHoy[d]; if (!Mh || Mh.T.tipo !== 'Cargue' || Mh.llegando) continue;
            const st = pallets.filter(x => x.zona === 'despacho' && x.spot.d === d && x.turno === Mh.T.id && !x.reservado);
            const enSpot = pallets.filter(x => x.zona === 'despacho' && x.spot.d === d).length + (reservaSpot[d] || []).length;
            const faltan = pendientes(Mh);
            if (st.length && (faltan <= 0 || st.length >= 2)) return trabajoCargar(m, st[0], d);
            const k = spotLibreDesp(d);
            if (faltan > 0 && k >= 0 && enSpot < 3) { const r2 = elegirParaTurno(Mh, m); if (r2) return trabajoBajar(m, r2.x, d, k, false, r2.li); }
            if (st.length) return trabajoCargar(m, st[0], d);
          }
          return parquear(m);
        }
        const d = m.muelles[0], Mh = muelleHoy[d];
        const espera = pallets.filter(x => x.zona === 'recepcion' && !x.reservado);
        const pend = Mh && !Mh.llegando && Mh.T.tipo === 'Descargue' ? pendientes(Mh) : 0;
        const k = spotLibreRec();
        if (espera.length && (espera.length >= 3 || pend <= 0 || k < 0)) { const q = posLibre(m.id === 'M-03' ? [3, 4] : [4, 3, 2]); if (q) return trabajoUbicar(m, espera[0], q); }
        if (pend > 0 && k >= 0) return trabajoDescargar(m, d, k);
        if (espera.length) { const q = posLibre([3, 4]); if (q) return trabajoUbicar(m, espera[0], q); }
        if (pend <= 0) { const r = trabajoReubicar(m); if (r) return r; }
        return parquear(m);
      };
      // efecto lógico de cada acción (sirve para animar y para completar al instante)
      const tomarLogico = (m, x) => {
        if (x.zona === 'rack') x.codAnterior = x.q.codigo;
        sacarDeRack(x); x.zona = 'montacargas'; x.monta = m.id; m.carga = x;
        if (x.orden) x.orden.estado = 'recogido';
        refrescar();
      };
      const dejarLogico = (m, a) => {
        const x = m.carga; m.carga = null; x.reservado = false; m.movidos = (m.movidos || 0) + 1; a.f();
        if (x.i != null && !x.oculto) { const [p, y] = posDeZona(x); x.pos.copy(p); x.yaw = y; ubicarInst(x); }
      };
      const instantaneo = (m, a) => {
        if (a.t === 'ir') {
          const prev = a.pts.length > 1 ? a.pts[a.pts.length - 2] : [m.x, m.z], [x, z] = a.pts[a.pts.length - 1];
          if (Math.hypot(x - prev[0], z - prev[1]) > 0.01) m.yaw = Math.atan2(x - prev[0], z - prev[1]) + (a.rev ? PI : 0);
          m.x = x; m.z = z;
        } else if (a.t === 'girar') rotarCentro(m, angDif(a.yaw, m.yaw));
        else if (a.t === 'alt') m.h = a.h;
        else if (a.t === 'fn') a.f();
        else if (a.t === 'tomar') tomarLogico(m, a.x);
        else if (a.t === 'tomarDiferido') tomarLogico(m, a.get());
        else if (a.t === 'dejar') dejarLogico(m, a);
        else if (a.t === 'hasta') a.f(true);
      };
      const completar = m => { while (m.cola.length) instantaneo(m, m.cola.shift()); m.v = 0; m.jobD = null; };
      const VMAX = 2.6, VREV = 1.3, GIRO = 2.0, IZA = 0.95;
      const bloqueado = (m, dx, dz) => {
        for (const o of montas) {
          if (o === m) continue;
          const [ox, oz] = centro(o), [cx, cz] = centro(m);
          const rx = ox - cx, rz = oz - cz, d = Math.hypot(rx, rz);
          if (d < 2.7 && (rx * dx + rz * dz) > 0.35 * d) { if (o.bloq > 0 && m.id < o.id) return false; return true; }
        }
        return false;
      };
      const pasoMonta = (m, dt) => {
        if (!m.cola.length) { m.jobD = null; m.cola = planear(m); }
        const a = m.cola[0];
        let listo = false;
        if (a.t === 'ir') {
          const [tx, tz] = a.pts[a.k];
          const dx = tx - m.x, dz = tz - m.z, dist = Math.hypot(dx, dz);
          if (dist < 0.015) { m.x = tx; m.z = tz; a.k++; if (a.k >= a.pts.length) { listo = true; m.v = 0; } }
          else {
            let des = Math.atan2(dx, dz); if (a.rev) des += PI;
            const err = angDif(des, m.yaw), giro = clamp(err, -GIRO * dt, GIRO * dt);
            if (dist > 0.7) rotarCentro(m, giro); else m.yaw += giro * 0.6;
            const alin = Math.cos(Math.min(Math.abs(err), PI / 2));
            const restante = dist + a.pts.slice(a.k + 1).reduce((s, p, i, arr) => s + Math.hypot(p[0] - (i ? arr[i - 1][0] : tx), p[1] - (i ? arr[i - 1][1] : tz)), 0);
            let vObj = (a.rev ? VREV : VMAX) * Math.pow(alin, 4);
            vObj = Math.min(vObj, 0.35 + restante * 1.1);
            const [fx, fz] = fwd(m.yaw), sg = a.rev ? -1 : 1;
            if (bloqueado(m, fx * sg, fz * sg)) { m.bloq += dt; if (m.bloq < 2.5) vObj = 0; } else m.bloq = 0;
            m.v += clamp(vObj - m.v, -4 * dt, 2.2 * dt);
            const paso = Math.min(dist, Math.max(0, m.v) * dt);
            m.odo += paso;
            if (dist < 0.7) { m.x += dx / dist * paso; m.z += dz / dist * paso; }
            else { m.x += fx * sg * paso; m.z += fz * sg * paso; }
          }
        } else if (a.t === 'girar') {
          const err = angDif(a.yaw, m.yaw);
          if (Math.abs(err) < 0.004) { rotarCentro(m, err); listo = true; } else rotarCentro(m, clamp(err, -GIRO * 0.8 * dt, GIRO * 0.8 * dt));
        } else if (a.t === 'alt') {
          const d = a.h - m.h; if (Math.abs(d) < 0.003) { m.h = a.h; listo = true; } else m.h += clamp(d, -IZA * 1.3 * dt, IZA * dt);
        } else if (a.t === 'esp') { a.s -= dt; listo = a.s <= 0; }
        else if (a.t === 'hasta') listo = a.f(false);
        else { instantaneo(m, a); listo = true; }
        if (listo) m.cola.shift();
      };
      const dibujarMonta = m => {
        m.mod.g.position.set(m.x, 0, m.z); m.mod.g.rotation.y = m.yaw; m.mod.altura(m.h);
        if (m.carga && m.carga.i != null) {
          const [fx, fz] = fwd(m.yaw);
          m.carga.pos.set(m.x + fx * 0.62, m.h - 0.06, m.z + fz * 0.62); m.carga.yaw = m.yaw + PI; ubicarInst(m.carga);
        }
      };
      montas.forEach(dibujarMonta);

      // ---------- post-procesado ----------
      const rt = new THREE.WebGLRenderTarget(W() * pr, H() * pr, { type: THREE.HalfFloatType, samples: 4 });
      const composer = new EffectComposer(renderer, rt);
      composer.setPixelRatio(pr); composer.setSize(W(), H());
      composer.addPass(new RenderPass(scene, cam));
      let gtao = null;
      try {
        gtao = new GTAOPass(scene, cam, W(), H());
        gtao.blendIntensity = 0.8;
        gtao.updateGtaoMaterial({ radius: 0.9, distanceExponent: 1.6, thickness: 1.2, scale: 1.1, samples: 12, distanceFallOff: 1, screenSpaceRadius: false });
        gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 12 });
        composer.addPass(gtao);
      } catch (e) { console.warn('Sin oclusión ambiental', e); gtao = null; }
      const proxy = new THREE.InstancedMesh(t(new THREE.BoxGeometry(1.04, 1.47, 1.24).translate(0, 0.58, 0)), t(new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })), 64);
      proxy.count = 0; proxy.frustumCulled = false; scene.add(proxy);
      const contorno = new OutlinePass(new THREE.Vector2(W(), H()), scene, cam, [proxy]);
      Object.assign(contorno, { edgeStrength: 6, edgeGlow: 0, edgeThickness: 1.4, pulsePeriod: 0 });
      contorno.visibleEdgeColor.set('#1F6B43'); contorno.hiddenEdgeColor.set('#5FA67C');
      contorno.enabled = false;
      composer.addPass(contorno);
      composer.addPass(new OutputPass());
      limpiezas.push(() => { composer.dispose(); rt.dispose(); gtao?.dispose?.(); contorno.dispose?.(); });
      const forzarAlta = L.calidad === 'alta';
      let calidad = 0; // 0 completa, 1 sin oclusión, 2 resolución 1x, 3 sombras cada 3 cuadros

      // ---------- resaltado, pines y selección ----------
      const pins = [];
      const quitarPins = () => { pins.splice(0).forEach(p => { scene.remove(p.obj); p.div.remove(); }); };
      const ponerPins = lista => {
        quitarPins();
        const grupos = new Map();
        lista.filter(x => vivo(x) && x.pos).forEach(x => {
          const k = x.zona === 'rack' ? `${x.q.letra}-${pad(x.q.j * 2 + (x.q.s < 0 ? 1 : 2))}` : ubicacionTxt(x)[0];
          if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(x);
        });
        [...grupos.entries()].slice(0, 30).forEach(([k, xs]) => {
          xs.sort((a, b) => b.pos.y - a.pos.y);
          const x = xs[0], div = document.createElement('button'); div.type = 'button';
          div.className = 'bod-pin' + (xs.includes(sel) ? ' sel' : '');
          div.textContent = xs.length > 1 ? `${k} · ${xs.length}` : ubicacionTxt(x)[0];
          div.setAttribute('aria-label', xs.length > 1 ? `Módulo ${k}: ${xs.length} pallets. Abre el que vence primero.` : `Pallet en ${ubicacionTxt(x)[0]}`);
          div.addEventListener('click', () => seleccionar([...xs].sort((a, b) => a.vence - b.vence)[0], true));
          const obj = new CSS2DObject(div); obj.position.copy(x.pos).add(new THREE.Vector3(0, 1.75, 0)); scene.add(obj); pins.push({ obj, div, x, xs });
        });
      };
      // Contorno: la selección o el filtro, más lo que está bajo el puntero (pallet, camión o montacargas).
      let hoverX = null, hoverG = null;
      const resaltar = () => {
        const lista = sel ? (sel.pos && vivo(sel) ? [sel] : []) : filtro && !filtro.temporal ? [...filtro].filter(x => x.i != null && !x.oculto) : [];
        if (hoverX && hoverX.i != null && !hoverX.oculto && !lista.includes(hoverX)) lista.unshift(hoverX);
        proxy.count = Math.min(64, lista.length);
        lista.slice(0, 64).forEach((x, k) => { qq.setFromAxisAngle(EJE_Y, x.yaw); mm.compose(vv.copy(x.pos), qq, ss.set(1, 1, 1)); proxy.setMatrixAt(k, mm); });
        proxy.instanceMatrix.needsUpdate = true;
        contorno.selectedObjects = hoverG ? [proxy, hoverG] : [proxy];
        contorno.enabled = lista.length > 0 || !!hoverG;
        contorno.pulsePeriod = filtro && !sel && !hoverG ? 2.4 : 0;
      };
      const encuadrarPuntos = (pts, dur = 1.6, dirFija = null) => {
        if (!pts.length) return;
        const b3 = new THREE.Box3(); pts.forEach(p => b3.expandByPoint(p).expandByPoint(vv.copy(p).add(new THREE.Vector3(0, 1.5, 0))));
        const c = b3.getCenter(new THREE.Vector3()), tam = b3.getSize(new THREE.Vector3());
        // distancia mínima para que todos los puntos queden dentro del espacio libre entre las tarjetas (con margen)
        const f = libre(), w = W(), h = H(), cc = cam.clone(), v = new THREE.Vector3(), lado = c.x > 0 ? 1 : -1;
        const dir = (dirFija || new THREE.Vector3(lado * 0.2, 0.87, 0.48)).clone().normalize();
        const mx = (f.x1 - f.x0) * 0.08, my = (f.y1 - f.y0) * 0.08;
        const nx0 = (f.x0 + mx) / w * 2 - 1, nx1 = (f.x1 - mx) / w * 2 - 1, ny0 = 1 - (f.y1 - my) / h * 2, ny1 = 1 - (f.y0 + my) / h * 2;
        const esquinas = [];
        for (const x of [b3.min.x, b3.max.x]) for (const y of [b3.min.y, b3.max.y]) for (const z of [b3.min.z, b3.max.z]) esquinas.push(new THREE.Vector3(x, y, z));
        let lo = 8, hi = 260;
        for (let i = 0; i < 20; i++) {
          const d = (lo + hi) / 2;
          cc.position.copy(c).addScaledVector(dir, d); cc.lookAt(c); cc.updateMatrixWorld();
          const ok = esquinas.every(p => { v.copy(p).project(cc); return v.x >= nx0 && v.x <= nx1 && v.y >= ny0 && v.y <= ny1; });
          if (ok) hi = d; else lo = d;
        }
        volar(c.clone().addScaledVector(dir, Math.max(hi, tam.length() * 0.3 + 10)), c, dur);
      };
      const encuadrar = lista => {
        const vis = lista.filter(x => x.pos && vivo(x));
        if (!vis.length) return;
        const b3 = new THREE.Box3(); vis.forEach(x => b3.expandByPoint(x.pos).expandByPoint(vv.copy(x.pos).add(new THREE.Vector3(0, 1.5, 0))));
        const c = b3.getCenter(new THREE.Vector3()), tam = b3.getSize(new THREE.Vector3());
        const r = Math.max(tam.x, tam.z, 4), ax = vis[0].q ? vis[0].q.ax : c.x, lado = Math.sign(ax - c.x) || 1, dist = r * 1.5 + 17;
        volar(new THREE.Vector3(c.x + lado * dist * 0.35, c.y + dist * 0.75, c.z + dist * 0.7), c, 1.6);
      };

      // ---------- cámara: el centro óptico va al centro del espacio libre entre las tarjetas ----------
      const libre = () => {
        const rb = $('#bod').getBoundingClientRect(), iz = $('.bod-izq').getBoundingClientRect(), de = $('.bod-der').getBoundingClientRect(), ca = $('.bod-cams').getBoundingClientRect();
        return { x0: iz.right - rb.left + 12, x1: de.left - rb.left - 12, y0: 12, y1: (ca.height ? ca.top - rb.top : rb.height) - 10 };
      };
      const aplicarOffset = () => {
        const f = libre(), w = W(), h = H();
        cam.aspect = w / h;
        cam.setViewOffset(w, h, w / 2 - (f.x0 + f.x1) / 2, h / 2 - (f.y0 + f.y1) / 2, w, h);
      };
      aplicarOffset();
      const DIR_G = new THREE.Vector3(37, 84, 77).normalize(), OBJ_G = new THREE.Vector3(0, 2, 8.5);
      const CAJA_G = [[-20.5, 0, -18.5], [20.5, 0, -18.5], [-20.5, 0, 36], [20.5, 0, 36], [-20.5, 8.6, -18.5], [20.5, 8.6, -18.5], [0, 10.2, -18.5], [-20.5, 3.4, 35.5], [20.5, 3.4, 35.5], [0, 10.2, 18]];
      const encuadreGeneral = () => {
        const f = libre(), w = W(), h = H(), c = cam.clone(), v = new THREE.Vector3();
        const nx0 = f.x0 / w * 2 - 1, nx1 = f.x1 / w * 2 - 1, ny0 = 1 - f.y1 / h * 2, ny1 = 1 - f.y0 / h * 2;
        let lo = 20, hi = 420;
        for (let i = 0; i < 22; i++) {
          const d = (lo + hi) / 2;
          c.position.copy(OBJ_G).addScaledVector(DIR_G, d); c.lookAt(OBJ_G); c.updateMatrixWorld();
          const ok = CAJA_G.every(p => { v.set(...p).project(c); return v.x >= nx0 && v.x <= nx1 && v.y >= ny0 && v.y <= ny1; });
          if (ok) hi = d; else lo = d;
        }
        return [OBJ_G.clone().addScaledVector(DIR_G, hi * 1.02), OBJ_G.clone()];
      };
      const VISTAS = {
        despacho: [[0, 21, 40], [-6.5, 0.5, 11]],
        pasillo: [[0, 1.85, 10.5], [0, 2.4, -12]],
        planta: [[0, 112, 6.01], [0, 0, 6]],
      };
      let vuelo = null, intro = null;
      function volar(pos, obj, dur = 1.6) {
        intro = null; ctr.enabled = true;
        if (G.reducir || dur < 0.05) { vuelo = null; cam.position.copy(pos); ctr.target.copy(obj); ctr.update(); return; }
        vuelo = { t: 0, dur, p0: cam.position.clone(), p1: pos.clone(), o0: ctr.target.clone(), o1: obj.clone(), alto: Math.min(14, cam.position.distanceTo(pos) * 0.18) };
      }
      const pasoVuelo = dt => {
        if (!vuelo) return;
        vuelo.t += dt; const k = clamp(vuelo.t / vuelo.dur, 0, 1), e = suave(k);
        cam.position.lerpVectors(vuelo.p0, vuelo.p1, e); cam.position.y += Math.sin(PI * e) * vuelo.alto;
        ctr.target.lerpVectors(vuelo.o0, vuelo.o1, e);
        if (k >= 1) vuelo = null;
      };
      const irVista = (id, rapido) => {
        G.$$('[data-cam]', root).forEach(b => b.classList.toggle('on', b.dataset.cam === id));
        const [p, o] = id === 'general' ? encuadreGeneral() : VISTAS[id].map(a => new THREE.Vector3(...a));
        volar(p, o, rapido ? 0.01 : 1.8);
      };
      // toma de entrada: desde el aire, el techo se levanta y la cámara baja a la vista general
      const [pG, oG] = encuadreGeneral();
      if (G.reducir) {
        cam.position.copy(pG); ctr.target.copy(oG); techos.forEach(tc => { tc.p.visible = false; });
      } else {
        cam.position.set(105, 120, 170); ctr.target.set(4, 0, 12); ctr.enabled = false;
        intro = { t: 0, dur: 6.2, p0: cam.position.clone(), o0: ctr.target.clone(), p1: pG, o1: oG };
      }
      ctr.update();
      const pasoIntro = dt => {
        if (!intro) return;
        intro.t += dt;
        const k = clamp(intro.t / intro.dur, 0, 1), e = suave(k);
        cam.position.lerpVectors(intro.p0, intro.p1, e); ctr.target.lerpVectors(intro.o0, intro.o1, e);
        if (k >= 1) { intro = null; ctr.enabled = true; }
      };
      let tTecho = G.reducir ? 99 : 0;
      const pasoTecho = dt => {
        if (tTecho > 6) return;
        tTecho += dt;
        techos.forEach(tc => {
          const k = clamp((tTecho - 1.0 - tc.orden * 1.6) / 1.1, 0, 1), e = suave(k);
          tc.p.position.y = tc.y0 + e * 5; tc.m.opacity = 1 - e; tc.p.visible = e < 0.999;
          tc.p.castShadow = e < 0.35;
        });
      };
      // camiones que llegan (en reversa al andén) o salen cuando el reloj compartido cruza la hora de su turno
      const terminarLlegada = d => {
        const Mh = muelleHoy[d], ll = llegadas[d]; delete llegadas[d]; if (!Mh || !ll) return;
        Mh.llegando = false; Mh.cam.position.set(B.andenes[d], 0, B.zCamion); Mh.cam.rotation.y = 0;
        MU.abrir(MU.puertas[d], 1); MU.semaforo(MU.puertas[d], 'ok'); pintarAndenes();
      };
      const pasoLlegada = dt => {
        for (const d of Object.keys(llegadas)) {
          const ll = llegadas[d]; ll.t += dt;
          const { g, curva, ida } = ll, t1 = 3.0, t2 = 6.6, tg = new THREE.Vector3();
          if (ll.t < t1) {
            const u = suave(clamp(ll.t / t1, 0, 1)) * 0.92 + clamp(ll.t / t1, 0, 1) * 0.08;
            const p = ida.getPointAt(u); ida.getTangentAt(u, tg); g.position.set(p.x, 0, p.z); g.rotation.y = Math.atan2(tg.x, tg.z);
          } else if (ll.t < t2) {
            const u = suave(clamp((ll.t - t1) / (t2 - t1), 0, 1));
            const p = curva.getPointAt(u); curva.getTangentAt(u, tg); g.position.set(p.x, 0, p.z); g.rotation.y = Math.atan2(-tg.x, -tg.z);
          } else {
            g.position.set(B.andenes[d], 0, B.zCamion); g.rotation.y = 0;
            const k = clamp((ll.t - t2) / 1.2, 0, 1); MU.abrir(MU.puertas[d], suave(k));
            if (k >= 1) { const T = muelleHoy[d].T; terminarLlegada(+d); evento(`Atracó ${T.placa} en el andén ${+d + 1}: ${G.esc(T.cliente)}. Empieza el ${T.tipo === 'Cargue' ? 'cargue' : 'descargue'}.`); }
          }
        }
        pasoSalidas(dt);
      };
      // Salida: se cierra la puerta del andén y el camión sale de frente, toma el carril de salida, cruza la portería
      // y se va por la vía. op = { seguir, alCruzar, alTerminar }; alCruzar corre al pasar la portería.
      const curvaSalida = ax => new THREE.CatmullRomCurve3([[ax, B.zCamion], [ax, 26], [ax + 1.6, 32.6], [ax + 7, 37.3], [ax + 15, 38.8], [62, 38.8], [70.5, 41.6], [74.4, 48], [74.5, 59], [71.5, 67], [63, 69.4], [40, 69.4], [14, 69.4]].map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
      let sigue = null; // objeto que la cámara sigue: { pos() } (camión que sale o montacargas)
      const salir = (g, d, op = {}) => {
        const s = { g, d, t: 0, fase: 0, s: 0, v: 0, curva: curvaSalida(B.andenes[d]), op, cruzo: false };
        s.largo = s.curva.getLength();
        delete g.userData.clic;
        if (G.reducir) { s.cruzo = true; op.alCruzar?.(); scene.remove(g); op.alTerminar?.(); MU.abrir(MU.puertas[d], 0); MU.semaforo(MU.puertas[d], null); return; }
        salidas.push(s);
        MU.semaforo(MU.puertas[d], 'alerta');
        if (op.seguir) {
          // toma de seguimiento: la cámara acompaña al camión desde atrás y arriba hasta que sale por la portería
          const pS = new THREE.Vector3(), alto = new THREE.Vector3(0, 1.2, 0), p0 = g.position.clone().add(new THREE.Vector3(0, 1.2, 5));
          volar(p0.clone().add(new THREE.Vector3(-24, 40, 52)), p0, 1.4);
          sigue = { salida: s, pos: () => pS.copy(g.position).add(alto), rapidez: 5 }; // al terminar vuelve a la vista general
        }
      };
      const tgS = new THREE.Vector3();
      const pasoSalidas = dt => {
        for (let i = salidas.length - 1; i >= 0; i--) {
          const s = salidas[i]; s.t += dt;
          const mio = !muelleHoy[s.d] && camP?.d !== s.d; // el andén quedó libre: la puerta se cierra
          if (s.fase === 0) {
            const k = clamp(s.t / 1.2, 0, 1); if (mio) MU.abrir(MU.puertas[s.d], 1 - suave(k));
            if (k >= 1) { s.fase = 1; s.t = 0; if (mio) MU.semaforo(MU.puertas[s.d], null); s.op.alCerrar?.(); }
            continue;
          }
          s.v = Math.min(17, s.v + (s.v < 5 ? 2.6 : 4) * dt); s.s += s.v * dt;
          const u = clamp(s.s / s.largo, 0, 1), p = s.curva.getPointAt(u); s.curva.getTangentAt(u, tgS);
          s.g.position.set(p.x, 0, p.z); s.g.rotation.y = Math.atan2(tgS.x, tgS.z);
          if (!s.cruzo && p.z > 58) { s.cruzo = true; s.op.alCruzar?.(); }
          if (u >= 1) {
            scene.remove(s.g); salidas.splice(i, 1);
            if (sigue?.salida === s) { sigue = null; irVista('general'); }
            s.op.alTerminar?.();
          }
        }
      };
      const actualizarMuelles = (h, op = {}) => {
        const nuevos = L.muellesEn(ses, h);
        if (nuevos.every((Mh, d) => Mh === muelleHoy[d])) return;
        const cambian = new Set(nuevos.map((Mh, d) => (Mh !== muelleHoy[d] ? d : -1)).filter(d => d >= 0));
        // solo se completan al instante los trabajos de los andenes que cambian; el resto sigue animado
        montas.forEach(m => { if (m.jobD != null && cambian.has(m.jobD)) completar(m); });
        // si un turno programado llega al andén que ocupa el camión de un pedido de la bodega, ese despacho se cierra ya
        if (camP && nuevos[camP.d]) cerrarPropioYa();
        nuevos.forEach((Mh, d) => {
          const viejo = muelleHoy[d]; if (viejo === Mh) return;
          if (viejo) {
            if (llegadas[d]) terminarLlegada(d);
            pallets.filter(x => x.zona === 'despacho' && x.turno === viejo.T.id).forEach(x => { x.zona = 'camion'; baja(x); });
            const T = viejo.T, antes = op.d === d;
            if (viejo.cam) salir(viejo.cam, d, { seguir: antes, alCruzar: antes ? () => salioTurno(T, d) : null });
            else { MU.abrir(MU.puertas[d], 0); MU.semaforo(MU.puertas[d], null); }
            evento(antes ? `Luisa Mejía despachó ${T.placa} desde el andén ${d + 1}, antes de su hora: ${G.esc(T.cliente)}.` : `Salió ${T.placa} del andén ${d + 1}: ${G.esc(T.cliente)}.`);
          }
          muelleHoy[d] = Mh;
          if (Mh) ponerCamion(d, Mh, true);
        });
        pintarAndenes(); refrescar();
      };
      // "Despachar" desde la tarjeta de un camión cargado: el turno termina ahora (Andenes de hoy y la portada lo ven
      // terminado). Los pedidos de Comercial se registran en G.despachos con su envío para que Pedidos en ruta mueva ese
      // camión; los turnos propios (rutas locales) descuentan el inventario con L.sincronizar al terminar el turno.
      const despacharTurno = d => {
        const Mh = muelleHoy[d]; if (!Mh || Mh.T.tipo !== 'Cargue' || Mh.llegando) return;
        const T = Mh.T, h = L.horaReloj();
        if (!adelantados.has(T)) adelantados.set(T, T.fin);
        T.fin = Math.max(T.ini + 0.001, h - 0.0005);
        L.sincronizar?.(h);
        actualizarMuelles(h, { d });
      };
      const salioTurno = (T, d) => {
        if (cerrandoVista && anulado) return;
        let dsp = null;
        if (T.comercial) {
          dsp = G.despachos.intentar({ cliente: T.cliente, destino: claveCiudad(T.destino), carga: T.lineas.map(l => ({ sku: l.sku, nombre: L.producto(l.sku)?.corto || l.sku, unidades: l.unidades })), anden: d + 1, origen: 'bodega', envio: T.envio, turno: T.id, pedido: T.pedido, placa: T.placa, conductor: T.conductor });
          if (!dsp) return; // el aviso ya lo dijo; el envío sigue «cargado» en Pedidos en ruta y desde allá se reintenta
        }
        if (!cerrandoVista) avisoSalida(`<b>Salió ${G.esc(T.placa)}</b> con ${G.esc(T.documento.toLowerCase())} de ${G.esc(T.cliente)}.`,
          T.comercial ? `Comercial ya lo ve en ruta hacia ${G.esc(T.destino)}${dsp?.horas ? `, unas ${G.n(dsp.horas)} horas de viaje` : ''}.` : `Ruta local: ${G.esc(T.destino)}. ${T.falloSap ? 'SAP todavía no registró el cargue: Gesto lo sigue intentando.' : 'SAP descontó el cargue del inventario.'}`, !!T.comercial);
      };

      // ---------- pedidos de la bodega: andén, camión propio, ruta de picking y despacho ----------
      let cerrandoVista = false;
      // Primer andén libre durante la próxima media hora (sin turno programado, sin camión llegando ni saliendo).
      const andenPara = () => {
        if (camP) return camP.d;
        const h = L.horaReloj(), Ts = L.turnos ? L.turnos() : [];
        const libre = d => !muelleHoy[d] && !llegadas[d] && !salidas.some(s => s.d === d && s.fase === 0) && !Ts.some(T => T.anden === d + 1 && !T.noLlega && T.ini < h + 0.5 && T.fin > h);
        return [0, 1, 2, 3, 5, 4].find(libre) ?? null;
      };
      const traerCamion = d => {
        if (camP || d == null) return;
        const [placa, conductor] = FLOTA_PROPIA[ses.nDesp % FLOTA_PROPIA.length];
        const g = M.camion({ tipo: 'sencillo', cabina: '#1F6B43', color: '#F4F5F3' });
        g.userData.clic = { tipo: 'propio' }; scene.add(g);
        camP = { d, g, placa, conductor, fase: 'llegando', t: 0, curva: L.curvaReversa(THREE, B.andenes[d]),
          ida: new THREE.CatmullRomCurve3([[76, 52], [66, 42.6], [40, 41.6], [B.andenes[d] - 11, PATIO.carril]].map(([x, z]) => new THREE.Vector3(x, 0, z))) };
        MU.abrir(MU.puertas[d], 0); MU.semaforo(MU.puertas[d], 'alerta');
        evento(`Entró ${placa}, de la flota propia, para cargar en el andén ${d + 1}.`);
        if (G.reducir) atracarPropio(); else { const p = camP.ida.getPointAt(0); g.position.set(p.x, 0, p.z); g.rotation.y = -PI / 2; }
        pintarAndenes();
      };
      const atracarPropio = () => {
        const C = camP; C.fase = 'atracado'; C.g.position.set(B.andenes[C.d], 0, B.zCamion); C.g.rotation.y = 0;
        MU.abrir(MU.puertas[C.d], 1); MU.semaforo(MU.puertas[C.d], 'ok'); pintarAndenes(); pintarPedidos();
      };
      const pasoCamP = dt => {
        const C = camP; if (!C || C.fase !== 'llegando') return;
        C.t += dt; const t1 = 3.0, t2 = 6.6;
        if (C.t < t1) { const k = clamp(C.t / t1, 0, 1), u = suave(k) * 0.92 + k * 0.08, p = C.ida.getPointAt(u); C.ida.getTangentAt(u, tgS); C.g.position.set(p.x, 0, p.z); C.g.rotation.y = Math.atan2(tgS.x, tgS.z); }
        else if (C.t < t2) { const u = suave(clamp((C.t - t1) / (t2 - t1), 0, 1)), p = C.curva.getPointAt(u); C.curva.getTangentAt(u, tgS); C.g.position.set(p.x, 0, p.z); C.g.rotation.y = Math.atan2(-tgS.x, -tgS.z); }
        else {
          C.g.position.set(B.andenes[C.d], 0, B.zCamion); C.g.rotation.y = 0;
          const k = clamp((C.t - t2) / 1.2, 0, 1); MU.abrir(MU.puertas[C.d], suave(k));
          if (k >= 1) { atracarPropio(); evento(`Atracó ${C.placa} en el andén ${C.d + 1}: listo para cargar.`); }
        }
      };
      const despacharPedido = (P, picks) => {
        const d = andenPara(); if (d == null) { G.toast('No hay un andén libre en la próxima media hora.'); return; }
        traerCamion(d);
        desp = { P, picks, cola: [...picks], total: picks.length, cargados: 0, dentro: null, slot: 0, d, placa: camP.placa, conductor: camP.conductor, fase: camP.fase === 'atracado' ? 'cargando' : 'atracando' };
        picks.forEach(x => { x.reservado = true; x.pedido = P.pedido; });
        evento(`Luisa Mejía liberó el pedido ${P.pedido} de ${G.esc(P.cliente)}: ${picks.length} pallets al andén ${d + 1}.`);
        // los montacargas que estaban parqueando arrancan ya; los demás terminan lo que llevan y se suman
        montas.forEach(m => { if (m.tipo === 'parquear' && !m.carga) { m.cola = []; m.v = 0; } });
        pedSel = P.pedido; $('#bod').classList.add('con-pedido');
        qEl.value = `Pedido ${P.pedido} · ${P.cliente}`; $('#bod-limpiar').hidden = false;
        aplicarFiltro(picks, `Pedido ${P.pedido} · ${P.cliente}`, { pedido: P });
        pintarPedidos(); pintarAndenes();
      };
      const pasoDesp = () => {
        const D = desp; if (!D) return;
        if (D.fase === 'atracando' && camP?.fase === 'atracado') { D.fase = 'cargando'; pintarPedidos(); }
        if (D.fase === 'cargando' && D.cargados >= D.total && !D.dentro && !D.cola.length) salirPropio();
      };
      const salirPropio = () => {
        const D = desp, C = camP; camP = null; D.fase = 'cerrando'; quitarRuta();
        // ya no quedan pallets del pedido en la bodega: se quita el resaltado, el pedido sigue abierto con su avance
        if (filtro && pedSel === D.P.pedido) { filtro = null; filtroNombre = ''; qEl.value = ''; $('#bod-limpiar').hidden = true; pintarRes(); quitarPins(); recolorear(); resaltar(); }
        evento(`Cargue completo del pedido ${D.P.pedido}: ${C.placa} cierra y sale hacia ${G.esc(CIUDAD_TXT[D.P.destino] || D.P.destino)}.`);
        salir(C.g, C.d, { seguir: true, alCerrar: () => { D.fase = 'saliendo'; pintarPedidos(); },
          alCruzar: () => { if (desp === D) desp = null; if (!anulado) registrarDespacho(D.P, D.picks, C, !cerrandoVista); } });
        pintarPedidos(); pintarAndenes();
      };
      // Cierra al instante el pedido en curso (al salir de la vista o si un turno programado necesita el andén).
      const cerrarPropioYa = () => {
        const D = desp, C = camP;
        if (D) {
          montas.forEach(m => { if (m.tipo === 'pedido' && m.cola.length) completar(m); });
          D.cola.splice(0).forEach(x => { if (x.zona !== 'rack') return; sacarDeRack(x); x.zona = 'camion'; x.reservado = false; baja(x); D.cargados++; });
        }
        if (C) { scene.remove(C.g); MU.abrir(MU.puertas[C.d], 0); MU.semaforo(MU.puertas[C.d], null); }
        camP = null;
        if (D && D.fase !== 'cerrando' && D.fase !== 'saliendo') { desp = null; if (!anulado) registrarDespacho(D.P, D.picks, C || D, !cerrandoVista); }
        quitarRuta(); pintarAndenes();
      };

      // Ruta de picking pintada en el piso: de cada pallet por su pasillo, el pasillo transversal y hasta el andén.
      // Las flechas avanzan hacia el andén; los tramos compartidos coinciden porque la textura se mide desde el andén.
      const txRuta = M.textura(64, 32, (c, w, h) => {
        c.fillStyle = 'rgba(31,107,67,.2)'; c.fillRect(0, h * 0.08, w, h * 0.84);
        c.fillStyle = 'rgba(31,107,67,.95)'; c.beginPath();
        c.moveTo(w * 0.26, h / 2); c.lineTo(w * 0.54, h * 0.12); c.lineTo(w * 0.72, h * 0.12); c.lineTo(w * 0.44, h / 2); c.lineTo(w * 0.72, h * 0.88); c.lineTo(w * 0.54, h * 0.88); c.closePath(); c.fill();
      }, true);
      const mRuta = t(new THREE.MeshBasicMaterial({ map: txRuta, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
      let rutaMesh = null, rutaM = 0;
      const quitarRuta = () => { if (rutaMesh) { scene.remove(rutaMesh); rutaMesh.geometry.dispose(); rutaMesh = null; } rutaM = 0; };
      const dibujarRuta = (lista, d) => {
        quitarRuta(); if (d == null) return;
        const axD = B.andenes[d], W2 = 0.42, PER = 1.6, Y = 0.04, LANE = 5.4;
        const caminos = lista.filter(x => x.q).map(x => [[x.q.ax, x.q.z], [x.q.ax, LANE], [axD, LANE], [axD, 17.3]]);
        const pos = [], uv = [], idx = [];
        for (const pts of caminos) {
          const dist = pts.map(() => 0);
          for (let i = pts.length - 2; i >= 0; i--) dist[i] = dist[i + 1] + Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
          rutaM += dist[0] * 2;
          for (let i = 0; i < pts.length - 1; i++) {
            const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], l = Math.hypot(x1 - x0, z1 - z0); if (l < 0.05) continue;
            const dx = (x1 - x0) / l, dz = (z1 - z0) / l, px = -dz * W2, pz = dx * W2;
            const ax = x0 - dx * W2, az = z0 - dz * W2, bx = x1 + dx * W2, bz = z1 + dz * W2;
            const u0 = (dist[i] + W2) / PER, u1 = (dist[i + 1] - W2) / PER, b = pos.length / 3;
            pos.push(ax + px, Y, az + pz, ax - px, Y, az - pz, bx + px, Y, bz + pz, bx - px, Y, bz - pz);
            uv.push(u0, 1, u0, 0, u1, 1, u1, 0);
            idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
          }
        }
        if (!pos.length) return;
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
        rutaMesh = new THREE.Mesh(geo, mRuta); rutaMesh.renderOrder = 3; scene.add(rutaMesh);
      };

      // ---------- tarjetas de camión (G.camion) ----------
      const tarjetaTurno = (T, d) => {
        const v = VEH[T.vehiculo] || VEH.doble, carg = T.tipo === 'Cargue', h = L.horaReloj(), Mh = d != null ? muelleHoy[d] : null;
        let estado, tono = 'ok';
        const acciones = [];
        if (!Mh) {
          const esp = Math.max(0, Math.round((h - T.llegada) * 60));
          estado = `En el patio hace ${esp} min · turno en el andén ${T.anden} a las ${G.hora(T.ini)}`; tono = esp > 30 ? 'alerta' : '';
        } else {
          const listo = carg && !Mh.llegando && Mh.hechos >= T.pallets;
          estado = Mh.llegando ? `Atracando en el andén ${d + 1}` : listo ? `Cargado y listo para salir del andén ${d + 1}` : `${carg ? 'Cargando' : 'Descargando'} en el andén ${d + 1}: ${Mh.hechos} de ${T.pallets} pallets`;
          tono = !listo && T.retraso > 10 ? 'alerta' : 'ok';
          if (listo) acciones.push({ texto: 'Despachar', principal: true, sale: true, fn: () => { if (ctx.vigente() && muelleHoy[d] === Mh) despacharTurno(d); } });
        }
        acciones.push({ texto: 'Ver en Andenes de hoy', principal: !acciones.length, fn: () => { if (ctx.vigente()) irAndenes(T); } });
        G.camion.mostrar({ placa: T.placa, titulo: T.cliente, sub: `${T.documento} · ${v.nombre} · ${T.transp}`, estado, tono, avance: 0,
          origen: carg ? 'Bodega J156, Cota' : T.destino, destino: carg ? T.destino : 'Bodega J156, Cota', conductor: T.conductor,
          carga: T.lineas.map(l => ({ nombre: L.producto(l.sku)?.corto || l.sku, unidades: l.unidades })), acciones });
      };
      const tarjetaPropio = () => {
        const C = camP; if (!C) return;
        const D = desp?.d === C.d ? desp : null, P = D?.P;
        const estado = C.fase === 'llegando' ? `Atracando en el andén ${C.d + 1}` : D ? (D.fase === 'atracando' ? 'Atracando' : `Cargando el pedido ${P.pedido}: ${D.cargados} de ${D.total} pallets`) : `En el andén ${C.d + 1}, esperando un pedido`;
        const acciones = [];
        if (P && pedSel !== P.pedido) acciones.push({ texto: 'Ver el pedido', principal: true, fn: () => { if (ctx.vigente()) elegirPedido(P.pedido); } });
        if (!D && pedSel != null) acciones.push({ texto: `Cargar el pedido ${pedSel}`, principal: true, fn: () => { if (ctx.vigente() && pedSel != null) despachar(pedSel); } });
        G.camion.mostrar({ placa: C.placa, titulo: P ? P.cliente : 'Flota Gesto Agro', sub: P ? `Pedido de venta ${P.pedido} · Camión sencillo de la flota propia` : `Camión sencillo de la flota propia · andén ${C.d + 1}`,
          estado, tono: C.fase === 'llegando' ? 'alerta' : 'ok', avance: 0, origen: 'Bodega J156, Cota', destino: P ? CIUDAD_TXT[P.destino] || P.destino : 'Por asignar', conductor: C.conductor,
          carga: D ? D.picks.map(x => ({ nombre: x.p.corto, unidades: `${G.n(x.unidades)} und · ${x.zona === 'camion' ? 'cargado' : x.zona === 'montacargas' ? 'en camino' : 'en rack'}` })) : [], acciones });
      };
      const seguirMonta = m => {
        if (!m) { if (sigue?.monta) sigue = null; return; }
        const pM = new THREE.Vector3();
        sigue = { monta: m, pos: () => pM.set(m.x, 1.1, m.z) };
        volar(new THREE.Vector3(m.x + 6.5, 9.5, m.z + 11), new THREE.Vector3(m.x, 1.1, m.z), 1.3);
      };
      const verMonta = m => {
        sel = null; selM = m; claveMonta = ''; pintarFicha(); resaltar(); pins.forEach(p => p.div.classList.remove('sel'));
        seguirMonta(m);
      };
      const abrirCamion = info => {
        if (info.tipo === 'monta') return verMonta(info.m);
        if (info.tipo === 'propio') return tarjetaPropio();
        if (info.tipo === 'patio') return tarjetaTurno(info.T, null);
        if (info.tipo === 'anden') { if (muelleHoy[info.d]) return tarjetaTurno(muelleHoy[info.d].T, info.d); if (camP?.d === info.d) return tarjetaPropio(); }
      };

      // ---------- lo que la parte común le pide al 3D ----------
      tres = {
        recolorear,
        alFiltrar: (lista, desde) => {
          if (desde?.pedido) {
            // pedido: se resaltan sus pallets, se pinta la ruta de picking hasta el andén y llega el camión
            const d = andenPara();
            recolorear(false, d != null ? new THREE.Vector3(B.andenes[d], 0, 17) : null); resaltar(); ponerPins(lista);
            dibujarRuta(lista, d); traerCamion(d);
            const pts = lista.filter(x => x.pos && vivo(x)).map(x => x.pos.clone());
            if (d != null) pts.push(new THREE.Vector3(B.andenes[d], 0, 17), new THREE.Vector3(B.andenes[d], 0, 24));
            encuadrarPuntos(pts, 1.7);
            return;
          }
          quitarRuta();
          recolorear(false, desde?.pasillo != null ? new THREE.Vector3(B.pasillos[desde.pasillo][1], 0, 3) : lista[0]?.pos);
          resaltar();
          if (desde?.pasillo != null) { quitarPins(); const ax = B.pasillos[desde.pasillo][1]; volar(new THREE.Vector3(ax + 0.01, 13, 16), new THREE.Vector3(ax, 1.5, -6), 1.6); }
          else { ponerPins(lista); encuadrar(lista); }
        },
        alQuitar: () => { quitarPins(); recolorear(); resaltar(); quitarRuta(); },
        andenPara, placaAnden: () => (camP ? camP.placa : FLOTA_PROPIA[ses.nDesp % FLOTA_PROPIA.length][0]), metrosRuta: () => rutaM,
        despachar: despacharPedido,
        calor: () => calor(),
        seguirMonta, siguiendo: m => sigue?.monta === m,
        alSeleccionar: (x, volarA) => {
          resaltar();
          pins.forEach(p => p.div.classList.toggle('sel', !!x && p.xs.includes(x)));
          if (!x || !volarA || !x.pos || !vivo(x)) return;
          if (x.zona === 'rack') { const s = x.q.s, ax = x.q.ax; volar(new THREE.Vector3(ax - s * 0.7, Math.min(x.pos.y + 2.4, 5.3), x.pos.z + 11.5), new THREE.Vector3(x.pos.x, x.pos.y + 0.7, x.pos.z), 1.4); }
          else volar(new THREE.Vector3(x.pos.x + 5, 6.5, x.pos.z - 7), x.pos.clone().add(new THREE.Vector3(0, 0.6, 0)), 1.4);
        },
        irVista,
        refrescar: () => refrescar(),
        accion: (acc, x) => {
          if (acc === 'seguir-monta' && selM) { if (sigue?.monta === selM) sigue = null; else seguirMonta(selM); claveMonta = ''; pintarFicha(); return; }
          if (acc === 'bajar' && x?.zona === 'rack' && !x.reservado) {
            const m = montas.filter(z => z.rol === 'despacho').sort((a, b) => a.prioridad.length - b.prioridad.length || a.cola.length - b.cola.length)[0];
            x.orden = { estado: 'solicitado', monta: m.id, desde: x.q.codigo };
            m.prioridad.push(x); seguir = m;
            if (G.reducir) { completar(m); m.cola = planear(m); completar(m); dibujarMonta(m); }
            else G.toast(`${m.id} va por el pallet ${x.q.codigo} y lo deja en un carril de despacho.`);
            pintarFicha();
          } else if (acc === 'ubicar' && x?.zona === 'recepcion' && !x.reservado) {
            const m = montas[2]; m.prioridad.push(x);
            if (G.reducir) { completar(m); m.cola = planear(m); completar(m); dibujarMonta(m); }
            else G.toast(`${m.id} va a ubicar el pallet en un rack libre.`);
            pintarFicha();
          }
        },
      };
      if (filtro) tres.alFiltrar([...filtro], pedSel != null ? { pedido: pedidoDe(pedSel) } : pasilloOn >= 0 ? { pasillo: pasilloOn } : null);
      pintarPedidos();

      // ---------- mapa de calor de los recorridos de los montacargas ----------
      // Rejilla de 25 cm sobre el piso. Arranca con los viajes de los turnos que ya pasaron hoy y suma en vivo lo que
      // recorre cada montacargas.
      const NX = FX * 4, NZ = FZ * 4, calorG = new Float32Array(NX * NZ);
      const sumarC = (x, z, w) => {
        const i = Math.floor((x - B.x0) * 4), k = Math.floor((z - B.z0) * 4);
        for (let dk = -1; dk <= 1; dk++) for (let di = -1; di <= 1; di++) {
          const ii = i + di, kk = k + dk; if (ii < 0 || kk < 0 || ii >= NX || kk >= NZ) continue;
          calorG[kk * NX + ii] += w * (di && dk ? 0.35 : di || dk ? 0.6 : 1);
        }
      };
      const trazoC = (pts, w = 1) => {
        for (let i = 0; i < pts.length - 1; i++) {
          const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.25));
          for (let k = 0; k < n; k++) sumarC(x0 + (x1 - x0) * k / n, z0 + (z1 - z0) * k / n, w);
        }
      };
      (() => {
        const rr = G.rng(31), h0 = L.horaReloj(), conPallet = posiciones.filter(q => q.pallet);
        if (!conPallet.length) return;
        const porSku = new Map(); conPallet.forEach(q => { if (!porSku.has(q.pallet.sku)) porSku.set(q.pallet.sku, []); porSku.get(q.pallet.sku).push(q); });
        (L.turnos ? L.turnos() : []).filter(T => !T.noLlega && T.ini < h0).forEach(T => {
          const ax = B.andenes[T.anden - 1], n = Math.round(clamp((h0 - T.ini) / (T.fin - T.ini), 0, 1) * T.pallets);
          for (let k = 0; k < n; k++) {
            const qs = porSku.get(T.lineas[k % T.lineas.length].sku) || conPallet, q = qs[Math.floor(rr() * qs.length)], lane = CARRILES[Math.floor(rr() * 4)];
            trazoC(T.tipo === 'Cargue' ? [[q.ax, q.z], [q.ax, lane], [ax, lane], [ax, 16.5]] : [[ax, 16.5], [ax, lane], [q.ax, lane], [q.ax, q.z]]);
          }
        });
        for (let k = 0; k < 50; k++) { const q = conPallet[Math.floor(rr() * conPallet.length)]; trazoC([[17.6, 6], [17.6, CARRILES[3]], [q.ax, CARRILES[3]], [q.ax, q.z]], 0.6); }
      })();
      const cvCalor = document.createElement('canvas'); cvCalor.width = NX; cvCalor.height = NZ;
      const cxCalor = cvCalor.getContext('2d'), imgCalor = cxCalor.createImageData(NX, NZ);
      const txCalor = t(new THREE.CanvasTexture(cvCalor)); txCalor.colorSpace = THREE.SRGBColorSpace;
      const planoCalor = new THREE.Mesh(t(new THREE.PlaneGeometry(FX, FZ).rotateX(-PI / 2)), t(new THREE.MeshBasicMaterial({ map: txCalor, transparent: true, depthWrite: false, toneMapped: false })));
      planoCalor.position.set(0, 0.03, 0); planoCalor.renderOrder = 2; planoCalor.visible = false; scene.add(planoCalor);
      const RAMPA = [[0, [246, 211, 107, 0]], [0.1, [246, 211, 107, 120]], [0.45, [232, 118, 44, 200]], [1, [200, 52, 44, 235]]];
      const rampa = v => {
        for (let i = 1; i < RAMPA.length; i++) if (v <= RAMPA[i][0]) { const [a, ca] = RAMPA[i - 1], [b, cb] = RAMPA[i], k = (v - a) / (b - a); return ca.map((c, j) => c + (cb[j] - c) * k); }
        return RAMPA[RAMPA.length - 1][1];
      };
      const pintarCalor = () => {
        let max = 0; for (let i = 0; i < calorG.length; i++) if (calorG[i] > max) max = calorG[i];
        const ref = max * 0.6 || 1, px = imgCalor.data;
        for (let i = 0; i < calorG.length; i++) {
          const v = Math.min(1, Math.sqrt(calorG[i] / ref)), c = rampa(v);
          px[i * 4] = c[0]; px[i * 4 + 1] = c[1]; px[i * 4 + 2] = c[2]; px[i * 4 + 3] = v < 0.03 ? 0 : c[3];
        }
        cxCalor.putImageData(imgCalor, 0, 0); txCalor.needsUpdate = true;
      };
      const sumaEn = (x0, x1, z0, z1) => {
        let s = 0;
        for (let k = Math.max(0, Math.floor((z0 - B.z0) * 4)); k < Math.min(NZ, Math.ceil((z1 - B.z0) * 4)); k++)
          for (let i = Math.max(0, Math.floor((x0 - B.x0) * 4)); i < Math.min(NX, Math.ceil((x1 - B.x0) * 4)); i++) s += calorG[k * NX + i];
        return s;
      };
      const pintarTarjetaCalor = () => {
        const el = $('#bod-calor'); if (!el) return;
        const km = montas.reduce((s, m) => s + m.odo, 0) / 1000;
        const pas = B.pasillos.map(([l, ax]) => [l, sumaEn(ax - 1.6, ax + 1.6, B.z0, 2.6)]), tot = pas.reduce((s, p) => s + p[1], 0) || 1;
        const top = [...pas].sort((a, b) => b[1] - a[1])[0], cruce = sumaEn(B.x0, B.x1, 2.6, 8.2) / (sumaEn(B.x0, B.x1, B.z0, B.z1) || 1);
        el.innerHTML = `<h3>Recorridos de los montacargas hoy <span>${G.dec(km, 1)} km</span></h3><div class="esc"><span>Menos</span><i></i><span>Más</span></div>
          <p>El pasillo <b>${top[0]}</b> recibe el <b>${G.pct(top[1] / tot * 100, 0)}</b> de los viajes a los racks y el <b>${G.pct(cruce * 100, 0)}</b> del recorrido pasa por el cruce frente a los andenes. Los pallets de rotación alta que están arriba o al fondo alargan esos viajes: míralos con el color «Rotación».</p>`;
      };
      let calorOn = false, tCalor = 0;
      const calor = () => {
        calorOn = !calorOn; planoCalor.visible = calorOn;
        const b = $('[data-calor]'); if (b) { b.classList.toggle('on', calorOn); b.setAttribute('aria-pressed', String(calorOn)); }
        $('#bod-calor').hidden = !calorOn;
        if (calorOn) { pintarCalor(); pintarTarjetaCalor(); irVista('planta'); }
      };
      montas.forEach(m => { m.px = m.x; m.pz = m.z; });
      const pasoCalor = real => {
        for (const m of montas) { if (Math.hypot(m.x - m.px, m.z - m.pz) > 0.25) { trazoC([[m.px, m.pz], [m.x, m.z]], 0.5); m.px = m.x; m.pz = m.z; } }
        if (calorOn && (tCalor += real) > 0.5) { tCalor = 0; pintarCalor(); }
      };

      // ---------- interacción con el lienzo ----------
      const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
      let ptrPend = null, hover = null, abajo = null;
      // la luz azul del piso de los montacargas no cuenta para el clic
      montas.forEach(m => m.mod.g.children.forEach(o => { if (o.geometry?.type === 'CircleGeometry') o.raycast = () => {}; }));
      const clicables = () => {
        const l = [hit];
        montas.forEach(m => l.push(m.mod.g));
        muelleHoy.forEach(Mh => { if (Mh?.cam?.userData.clic) l.push(Mh.cam); });
        patioObjs.forEach(o => { if (o.userData?.clic) l.push(o); });
        if (camP) l.push(camP.g);
        return l;
      };
      // Lo que está bajo el puntero: { tipo: 'pallet', x } | { tipo: 'anden' | 'patio' | 'propio' | 'monta', g, ... }
      const pick = (cx, cy) => {
        const rc = cv.getBoundingClientRect();
        ptr.set(((cx - rc.left) / rc.width) * 2 - 1, -((cy - rc.top) / rc.height) * 2 + 1);
        ray.setFromCamera(ptr, cam);
        for (const h of ray.intersectObjects(clicables(), true)) {
          if (h.object === hit) { const x = porIdx[h.instanceId]; if (x) return { tipo: 'pallet', x }; continue; }
          let o = h.object; while (o && !o.userData?.clic) o = o.parent;
          if (o) return { ...o.userData.clic, g: o };
        }
        return null;
      };
      const tipDe = r => {
        if (r.tipo === 'pallet') { const x = r.x, [cod] = ubicacionTxt(x); return `<b>${G.esc(x.p.corto)}</b>${cod} · lote ${G.esc(x.lote)}<br>Vence el ${G.fecha(G.masDias(x.vence), true)}${x.pedido && x.reservado ? `<br>Reservado para el pedido ${x.pedido}` : ''}`; }
        if (r.tipo === 'monta') return `<b>${r.m.id} · ${G.esc(OPERARIO[r.m.id] || '')}</b>${G.esc(r.m.tarea || 'Esperando trabajo')}<br>Clic para seguirlo`;
        if (r.tipo === 'propio' && camP) return `<b>${camP.placa} · flota propia</b>${desp ? `Pedido ${desp.P.pedido}: ${desp.cargados} de ${desp.total} pallets` : camP.fase === 'llegando' ? 'Atracando' : 'Esperando un pedido'}<br>Clic para ver el camión`;
        if (r.tipo === 'anden' && muelleHoy[r.d]) {
          const Mh = muelleHoy[r.d], T = Mh.T, listo = T.tipo === 'Cargue' && Mh.hechos >= T.pallets;
          return `<b>${T.placa} · ${G.esc(T.corto || T.cliente)}</b>${T.tipo} en el andén ${r.d + 1} · ${Mh.llegando ? 'atracando' : listo ? 'listo para salir' : `${Mh.hechos} de ${T.pallets} pallets`}<br>Clic para ver el camión`;
        }
        if (r.tipo === 'patio') return `<b>${r.T.placa} · ${G.esc(r.T.corto || r.T.cliente)}</b>Espera turno en el andén ${r.T.anden}<br>Clic para ver el camión`;
        return '';
      };
      const ponerHover = r => {
        const clave = r ? r.x || r.g : null;
        if (clave === hover) return;
        hover = clave; cv.style.cursor = r ? 'pointer' : '';
        hoverX = r?.x || null; hoverG = r && !r.x ? r.g : null; resaltar();
      };
      const terminarIntro = () => {
        if (intro) { intro = null; ctr.enabled = true; }
        if (tTecho < 6) { tTecho = 6.1; techos.forEach(tc => { tc.p.visible = false; }); }
      };
      on(cv, 'pointerdown', e => { abajo = [e.clientX, e.clientY]; terminarIntro(); vuelo = null; seguir = null; sigue = null; });
      on(cv, 'wheel', () => { terminarIntro(); vuelo = null; }, { passive: true });
      on(cv, 'pointermove', e => { ptrPend = [e.clientX, e.clientY, e.offsetX, e.offsetY]; });
      on(cv, 'pointerleave', () => { ptrPend = null; tip.ocultar(); ponerHover(null); });
      on(cv, 'pointerup', e => {
        if (!abajo || Math.hypot(e.clientX - abajo[0], e.clientY - abajo[1]) > 5) return;
        const r = pick(e.clientX, e.clientY);
        tip.ocultar();
        if (!r) { if (sel || selM) seleccionar(null); return; }
        if (r.tipo === 'pallet') seleccionar(r.x, false); else abrirCamion(r);
      });
      on(cv, 'keydown', e => { if (e.key === 'Escape') quitarFiltro(); });
      on(root, 'mouseover', e => {
        const b = e.target.closest('[data-pasillo]');
        if (b && !filtro) { const a = +b.dataset.pasillo; filtro = new Set(enBodega().filter(x => x.zona === 'rack' && x.q.a === a)); filtro.temporal = true; recolorear(false, new THREE.Vector3(B.pasillos[a][1], 0, 3)); }
      });
      on(root, 'mouseout', e => {
        const b = e.target.closest('[data-pasillo]');
        if (b && filtro?.temporal && !b.contains(e.relatedTarget)) { filtro = null; recolorear(); }
      });

      let refrescoPend = false;
      function refrescar() { refrescoPend = true; }

      // ---------- tamaño ----------
      const ro = new ResizeObserver(() => {
        const w = W(), h = H();
        renderer.setSize(w, h); composer.setSize(w, h); css2d.setSize(w, h); contorno.setSize?.(w, h);
        aplicarOffset();
      });
      ro.observe(host);
      limpiezas.push(() => ro.disconnect());

      // ---------- bucle: dt recortado para la física, tiempo real para la calidad, la cámara y la entrada ----------
      let raf = 0, ultimo = performance.now(), acum = 0, cuadros = 0, lentos = 0, cuadro = 0, tRef = 0, tReducido = 0, tVivo = 0;
      const posPin = new THREE.Vector3(0, 1.75, 0), vSig = new THREE.Vector3(), vSig2 = new THREE.Vector3();
      const loop = ahora => {
        raf = requestAnimationFrame(loop);
        const real = Math.max(0, (ahora - ultimo) / 1000); ultimo = ahora;
        const dt = Math.min(0.05, real), dtCam = Math.min(0.25, real);
        cuadro++; tVivo += real;
        tRef += real;
        if (tRef > 1) {
          tRef = 0; const r = $('#bod-reloj'); if (r) r.textContent = reloj(); const h = L.horaReloj(); L.sincronizar?.(h); actualizarMuelles(h); actualizarPatio(h);
          if (selM && !sel) pintarFicha(false);
          if (calorOn) pintarTarjetaCalor();
        }
        pasoIntro(dtCam); pasoTecho(dtCam); pasoLlegada(dtCam); pasoCamP(dtCam); pasoVuelo(dtCam); pasoColor(dtCam); pasoDesp();
        // durante un despacho de la bodega los montacargas van a ritmo de presentación
        const ritmo = desp && (desp.fase === 'cargando' || desp.fase === 'atracando') ? 2 : 1;
        if (G.reducir) {
          tReducido += real;
          if (tReducido > 6) { tReducido = 0; for (const m of montas) { if (m.dormido) continue; completar(m); m.cola = planear(m); completar(m); dibujarMonta(m); } }
        } else for (const m of montas) { pasoMonta(m, dt * ritmo); dibujarMonta(m); }
        pasoCalor(real);
        if (rutaMesh) txRuta.offset.x = (txRuta.offset.x + dtCam * 0.9) % 1000;
        if (seguir?.carga && seguir.carga === sel && !vuelo) { ctr.target.lerp(sel.pos, 0.06); }
        if (sigue && !vuelo && !intro) { const p = sigue.pos(); vSig.copy(ctr.target).lerp(p, 1 - Math.exp(-dtCam * (sigue.rapidez || 3.3))); cam.position.add(vSig2.subVectors(vSig, ctr.target)); ctr.target.copy(vSig); }
        if (sucios.size) { [base, carga, film, etq, hit].forEach(m => { m.instanceMatrix.needsUpdate = true; }); sucios.clear(); if (sel || filtro || hoverX) resaltar(); }
        if (refrescoPend) { refrescoPend = false; pintarOcupacion(); pintarModo(); if (sel) pintarFicha(false); if (filtro && !filtro.temporal) pintarRes(); }
        // pines: siguen al pallet mientras va en las horquillas y se ocultan cuando ya está en el camión
        for (const p of pins) { const v = vivo(p.x); p.obj.visible = v; if (v) p.obj.position.copy(p.x.pos).add(posPin); }
        if (ptrPend && cuadro % 2 === 0) {
          const [cx, cy, ox, oy] = ptrPend; ptrPend = null;
          const r = intro ? null : pick(cx, cy), html = r ? tipDe(r) : '';
          if (html) tip.mostrar(html, ox, oy); else tip.ocultar();
          ponerHover(r);
        }
        ctr.update();
        if (calidad >= 3) renderer.shadowMap.autoUpdate = cuadro % 3 === 0;
        composer.render(dt);
        css2d.render(scene, cam);
        // calidad adaptable con el intervalo real entre cuadros: primero se apaga la oclusión, luego se baja la resolución
        if (!forzarAlta && tVivo > 1.5 && real < 1) {
          acum += real; cuadros++;
          if (acum > 2) {
            const prom = acum / cuadros; acum = 0; cuadros = 0;
            if (prom > 0.03) lentos++; else lentos = 0;
            if (lentos >= 1 && calidad < 3) {
              calidad++; lentos = 0;
              if (calidad === 1 && gtao) gtao.enabled = false;
              if (calidad === 2) { pr = 1; renderer.setPixelRatio(1); composer.setPixelRatio(1); composer.setSize(W(), H()); }
            }
          }
        }
      };
      raf = requestAnimationFrame(loop);
      limpiezas.push(() => cancelAnimationFrame(raf));
      limpiezas.push(() => {
        quitarPins(); quitarLineaOrden(); etqAnden.forEach(e => e.div.remove()); etqPatio.forEach(d => d.remove());
        scene.traverse(o => {
          if (o.isMesh || o.isInstancedMesh || o.isLine) {
            o.geometry?.dispose();
            (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (!m) return; Object.values(m).forEach(v => v?.isTexture && v.dispose()); m.dispose(); });
            o.dispose?.();
          }
        });
      });
      // al salir: los trabajos a medias se completan en la simulación y el estado queda en la sesión
      limpiezas.push(() => {
        Object.keys(llegadas).forEach(d => terminarLlegada(+d));
        montas.forEach(m => { completar(m); m.prioridad.forEach(x => { x.orden = null; }); });
        ses.montas = montas.map(m => ({ x: m.x, z: m.z, yaw: m.yaw, h: m.h, ultimo: m.ultimo, turnoRR: m.turnoRR, odo: m.odo, movidos: m.movidos }));
        pallets.forEach(x => { x.i = null; x.vis = 1; });
        tres = null;
      });
      // si llega desde Andenes de hoy con un andén en foco
      if (L.focoAnden != null) {
        const d = L.focoAnden; L.focoAnden = null;
        terminarIntro();
        volar(new THREE.Vector3(B.andenes[d] + 9, 23, 45), new THREE.Vector3(B.andenes[d], 0.5, 12.5), 0.01);
        etqAnden[d]?.div.classList.add('on');
        const tt = setTimeout(() => etqAnden[d]?.div.classList.remove('on'), 6000);
        limpiezas.push(() => clearTimeout(tt));
      }
      // Al salir (corre antes que las demás limpiezas): los camiones que iban saliendo quedan registrados como salidos
      // y el pedido a medio cargar se termina en la simulación y se despacha. Tras un reinicio no se registra nada.
      limpiezas.push(() => {
        cerrandoVista = true; sigue = null;
        if (!anulado) salidas.forEach(s => { if (!s.cruzo) { s.cruzo = true; s.op.alCruzar?.(); } });
        cerrarPropioYa();
      });
    },
  });
})();
