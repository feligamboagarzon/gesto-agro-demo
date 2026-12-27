//# allFunctionsCalledOnLoad
// Pregúntale a Gesto (Dirección): copiloto en lenguaje natural sobre SAP Business One, como lo hará el conector MCP.
// Las respuestas son guionizadas pero se arman con los datos de datos.js (productos, precios, marcas, regiones, clientes),
// muestran la traza de las tools reales del conector (docs/tools-borrador.md), el origen del dato y el tiempo.
// Si la pregunta no tiene guion, lo dice con honestidad. Las preguntas que piden escribir en SAP se rechazan: solo lectura.
(() => {
  'use strict';
  const G = window.Gesto;
  const ID = 'copiloto';
  const IMG = 'https://gestoagro.net/img/';

  // ---------------------------------------------------------------------------------------------------------------
  // Datos del módulo. Inventario, compras y pedidos NO se inventan aquí: salen de G.compras (importaciones.js) y de
  // G.comercial (flota.js), que se cargan después de este archivo; por eso se leen al responder, no al cargar.
  // ---------------------------------------------------------------------------------------------------------------
  const FOTO = {
    'BRFC-VSEN-15': IMG + 'br-for-cat-vet-sensitive.webp', 'BRFC-VSEN-3': IMG + 'br-for-cat-vet-sensitive.webp',
    'BRFC-VURI-3': IMG + 'br-for-cat-vet-urinary.webp', 'BRFC-WKIT-3': IMG + 'br-for-cats-wild-kitten.webp',
    'BRFC-WADU-3': IMG + 'br-for-cats-wild-adults.webp', 'BRFC-PCAS-10': IMG + 'br-for-cat-adultos-castrados.webp',
    'BRFD-WADU-4': IMG + 'br-for-dog-wild-adults.webp', 'BRFD-WPUP-4': IMG + 'br-for-dog-wild-puppies.webp',
    'BRFD-PRGR-20': IMG + 'razas-grandes-y-gigantes.webp', 'TOMC-ADU-7': IMG + 'tommy-cat-adulto.webp',
    'TOMC-CAS-15': IMG + 'tommy-cat-castrados.webp', 'MICH-ADU-8': IMG + 'michiko-adultos.webp',
    'MICH-TOFU-25': IMG + 'arena-sanitaria-michiko-tofu-lavender.webp', 'FOFI-MAN-10': IMG + 'arena-sanitaria-foficat-aroma-manzana-verde.webp',
    'KING-CAF-45': IMG + 'arena-sanitaria-king-cat-aroma-cafe.webp', 'CANL-SA-18': IMG + 'arena-sanitaria-canadalitter-aroma-lavanda.webp',
    'MOUS-POL-415': IMG + 'moustache-gatto-umido-bocconcini-con-pollo.webp', 'ARTU-CAR-1230': IMG + 'artu-cane-umido-bocconi-con-carne.webp',
  };
  const LOGO_EXTRA = { moustache: IMG + 'logo-moustache.webp', artu: IMG + 'logo-artu.webp' };
  // Listas de precio. Distribuidor, tienda especializada y cadena usan el precio de Comercial (G.comercial.precio) para
  // que las dos pantallas coincidan; veterinarias y público sugerido son propias de esta vista.
  const LISTAS = [
    { n: 'Distribuidores', canal: 'Distribuidor', f: 0.68 },
    { n: 'Tiendas especializadas', canal: 'Tienda especializada', f: 0.71 },
    { n: 'Veterinarias', canal: null, f: 0.75 },
    { n: 'Cadenas', canal: 'Cadena', f: 0.79 },
    { n: 'Precio al público sugerido', canal: null, f: 1 },
  ];
  const precioLista = (p, l) => l.canal && G.comercial?.precio ? G.comercial.precio(p, l.canal) : Math.round(p.pvp * l.f / 100) * 100;
  const LISTA_DE_CANAL = { Distribuidor: 'Distribuidores', 'Tienda especializada': 'Tiendas especializadas', Cadena: 'Cadenas', Veterinarias: 'Veterinarias', Tiendas: 'Tiendas especializadas', 'En línea': 'Tiendas especializadas' };
  const CANAL_TXT = { Distribuidor: 'un distribuidor', 'Tienda especializada': 'una tienda especializada', Cadena: 'una cadena', Veterinarias: 'un grupo de clínicas veterinarias', Tiendas: 'un grupo de tiendas de barrio', 'En línea': 'un canal en línea' };

  // Ventas por marca y región: la matriz de Mercadeo (G.mercadeo.datos().v), la misma de Pulso y de Marcas por región.
  let respaldo = null;
  const matriz = () => {
    try { const v = G.mercadeo?.datos?.().v; if (v) return v; } catch (e) { /* sin Mercadeo: respaldo */ }
    return (respaldo ??= (() => {
      const R = G.regiones;
      let m = G.marcas.map(b => R.map(r => b.ventas * r.ventas));
      for (let it = 0; it < 40; it++) {
        m = m.map((fila, bi) => { const s = fila.reduce((a, b) => a + b, 0); return fila.map(v => v * G.marcas[bi].ventas / s); });
        R.forEach((r, ri) => { const s = m.reduce((a, f) => a + f[ri], 0); m.forEach(f => { f[ri] *= r.ventas / s; }); });
      }
      return m;
    })());
  };
  const ventasMarcaReg = m => { const bi = G.marcas.indexOf(m), v = matriz(); return G.regiones.map((r, ri) => ({ r, v: v[bi][ri] })).sort((a, b) => b.v - a.v); };
  const SEMANAS = Array.from({ length: 12 }, (_, k) => G.masDias(-7 * (12 - k)));
  const serieMarca = m => {
    const rnd = G.rng(300 + G.marcas.indexOf(m)), g = m.crece / 100 / 52 * 2.2;
    const crudo = SEMANAS.map((_, k) => (1 + g * (k - 11)) * (1 + (rnd() - 0.5) * 0.1));
    const media4 = crudo.slice(8).reduce((a, b) => a + b, 0) / 4;
    return crudo.map(v => v * (m.ventas * 7 / 30) / media4);
  };
  // Pedidos del día al corte de las 11:20 por región (los mismos de Pulso nacional) y pendientes por despachar.
  const PED_REG = { bogota: 85, antioquia: 24, caribe: 20, santanderes: 15, eje: 13, meta: 9, huila: 8, casanare: 7, caqueta: 5 };
  const PEND_REG = { bogota: 18, antioquia: 6, caribe: 7, santanderes: 3, eje: 2, meta: 2, huila: 2, casanare: 1, caqueta: 1 };

  // ---------------------------------------------------------------------------------------------------------------
  // Utilidades de texto y de búsqueda
  // ---------------------------------------------------------------------------------------------------------------
  const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9ñ,. ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const sinEsp = s => norm(s).replace(/[ .,]/g, '');
  const unidad = p => G.compras?.ref(p.sku)?.unidad || (/moustache|artu/.test(p.marca) ? 'latas' : p.kg < 0.2 ? 'paquetes' : 'bolsas');
  const nombreProd = p => `${p.nombre} ${p.pres}`;
  const productoDe = sku => G.productos.find(p => p.sku === sku);
  const diaSemana = d => ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'][d.getDay()];
  const fechaLarga = d => `${diaSemana(d)} ${d.getDate()} de ${['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'][d.getMonth()]}`;
  const segs = ms => ms < 1000 ? `${G.n(ms)} ms` : `${G.dec(ms / 1000, 1)} s`;
  const precio = v => G.pesos(Math.round(v / 10) * 10);
  // Inventario físico compartido (G.inventario: lo cambian despachos y recibos de la sesión); si no existe, el de datos.js.
  const stockDe = p => G.inventario?.existe?.(p.sku) ? G.inventario.stock(p.sku) : p.stock;
  // Misma proyección diaria de G.compras.proyectar, pero desde el stock vivo.
  const proyectar = (p, dias = 30) => {
    const lleg = G.compras ? G.compras.llegadas(p.sku) : [], inv = new Array(dias), vacio = [];
    let x = stockDe(p);
    for (let d = 0; d < dias; d++) {
      for (const l of lleg) if (l.d === d) x += l.q;
      x -= p.ventaDia;
      if (x < 0) { vacio.push(d); x = 0; }
      inv[d] = x;
    }
    return { inv, vacio, quiebre: vacio.length ? vacio[0] : null, llegadas: lleg };
  };
  // Hora de la sesión (G.reloj) para lo operativo; las cifras financieras son el corte de las 11:20.
  const horaSesion = () => { const d = new Date(G.reloj ? G.reloj.ahora() : G.HOY.getTime()), h = d.getHours(); return `${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')} ${h < 12 ? 'a. m.' : 'p. m.'}`; };
  const desde30 = 'desde: "2026-10-03", hasta: "2026-11-01"';
  const semana = 'desde: "2026-10-26", hasta: "2026-11-02"';

  // Vocabulario conocido. Una palabra que no está aquí ni en productos, marcas, clientes o regiones es "desconocida":
  // si la pregunta trae palabras desconocidas, no se adivina el producto o el cliente.
  const VOCAB = new Set(`a al ahora algun alguna algunas algunos anterior anteriores aun bien bodega bolsa bolsas bultos cada cadena cadenas caja cajas camino como compra compras con cota cual cuales cuando cuanta cuantas cuanto cuantos cuesta de del dentro desde despachar despacho despachado despachados dia dias dime disponible disponibles distribuidor distribuidores donde el ella ellos en entra es esa ese eso esta estan este esto existencia existencias factura facturas falta faltan hay hoy inventario kg g gr gramos kilo kilos la las le les lista listas llega llegada llegan lo los mas me mes meses mi mis muy nos nuestro nuestra nuestros o orden ordenes para pedido pedidos pendiente pendientes por precio precios producto productos proxima proximo proximos proximas publico que quedan queda referencia referencias region regiones se semana semanas si sigue siguen sin sobre stock su sus tambien tenemos tengo tiene tienen tienda tiendas todo todos transito tu un una unas uno unos unidades va vale van vencen vence vencer vencida vencidas vencido vencidos vencimiento venden vendemos vende vendio venta ventas veterinaria veterinarias y ya alimento alimentos arena arenas lata latas sachet sachets snack snacks galletas marca marcas ver muestrame mostrar dame saber quiero necesito puedes podrias favor lotes lote cartera debe deben deuda mora cobrar abiertos abierto abiertas abierta estado cliente final consumidor perro perros gato gatos mascota mascotas cual quien tal van iba total cuantas especializada especializadas clinica clinicas barrio linea online sugerido ciudad entrega oportunidad grande frente meta`.split(' '));
  [...G.productos.map(p => p.nombre + ' ' + p.pres), ...G.marcas.map(m => m.nombre), ...G.clientes.map(c => c.nombre + ' ' + c.ciudad + ' ' + c.canal),
    ...G.regiones.map(r => r.nombre + ' ' + r.ciudad + ' ' + r.departamentos.join(' ')), 'cali valle cauca palmira brfor tommy']
    .forEach(t => norm(t).split(' ').forEach(w => VOCAB.add(w)));
  const desconocidas = q => norm(q).split(' ').filter(w => w.length >= 3 && !/^[\d.,x]+$/.test(w) && !VOCAB.has(w) && !VOCAB.has(w.replace(/s$/, '')));

  const detectarMarca = q => {
    const s = sinEsp(q);
    const claves = G.marcas.map(m => ({ m, k: sinEsp(m.nombre).replace(/s$/, '') }));
    return claves.sort((a, b) => b.k.length - a.k.length).find(x => s.includes(x.k))?.m || null;
  };
  // Medida pedida en la pregunta, en kg (3 kg, 1,5 kg, 415 g).
  const medidaKg = q => {
    const m = norm(q).match(/(\d+(?:[.,]\d+)?)\s*(kg|kilos?|g|gr|gramos)\b/);
    if (!m) return null;
    const v = parseFloat(m[1].replace(',', '.'));
    return /^(g|gr|gramos)$/.test(m[2]) ? v / 1000 : v;
  };
  const GENERICAS = ['for', 'cat', 'dog', 'cats', 'arena', 'lata', 'sin', 'con', 'aroma'];
  // Resuelve el producto: { p } si hay uno solo; { opciones } si hay varios; { incompatible, opciones } si la medida no existe.
  const resolverProducto = (q, marca) => {
    const nq = ' ' + norm(q) + ' ';
    let cands = (marca ? G.productos.filter(p => p.marca === marca.id) : G.productos).map(p => {
      const deMarca = norm(G.marca(p.marca).nombre).split(' ');
      const pal = norm(p.nombre).split(' ').filter(w => w.length > 2 && !deMarca.includes(w) && !GENERICAS.includes(w));
      return { p, s: pal.filter(w => nq.includes(' ' + w + ' ') || nq.includes(' ' + w.replace(/s$/, '') + ' ')).length };
    });
    if (!marca) cands = cands.filter(c => c.s > 0);
    if (!cands.length) return null;
    const max = Math.max(...cands.map(c => c.s));
    let ps = cands.filter(c => c.s === max).map(c => c.p);
    const kg = medidaKg(q);
    if (kg != null) {
      const ok = ps.filter(p => Math.abs(p.kg - kg) / p.kg < 0.03);
      if (!ok.length) return { incompatible: kg, opciones: ps, puntaje: max };
      ps = ok;
    }
    return ps.length === 1 ? { p: ps[0], puntaje: max } : { opciones: ps.slice(0, 6), puntaje: max };
  };
  const CLIENTES_CLAVE = [
    ['d1', 'D1 (marca propia)'], ['olimpica', 'Olímpica (marca propia)'], ['cebapets', 'CebaPets'], ['ceba', 'CebaPets'], ['agrocampo', 'Agrocampo'],
    ['paisa', 'Agroinsumos Paisa'], ['agroinsumos', 'Agroinsumos Paisa'], ['distrimascotas', 'Distrimascotas del Caribe'],
    ['pet market', 'Pet Market Santander'], ['petus', 'Petus by Silveragro'], ['silveragro', 'Petus by Silveragro'], ['cafe pets', 'Café Pets'],
    ['llanopets', 'Llanopets'], ['surtiagro', 'Surtiagro Huila'], ['casanare agro', 'Casanare Agro'], ['amazonia', 'Amazonía Pets'],
    ['mercado libre', 'Vendedores Mercado Libre'], ['clinicas', 'Clínicas veterinarias (142)'], ['tiendas de barrio', 'Tiendas de barrio (1.180)'],
  ];
  const detectarCliente = q => {
    const nq = ' ' + norm(q) + ' ';
    const hit = CLIENTES_CLAVE.find(([k]) => nq.includes(' ' + k + ' '));
    return hit ? G.clientes.find(c => c.nombre === hit[1]) : null;
  };
  const cortoCliente = c => c.nombre.replace(/ \(.*\)$/, '');
  // Intención de escribir en SAP: un verbo imperativo al comienzo, o "puedes / quiero + infinitivo".
  const ESCRITURA = /^(por favor |porfa )?(crea|creame|crear|cree|genera|generame|haz|hazme|monta|montame|anula|anulame|anule|borra|borrame|elimina|modifica|cambia|cambiale|actualiza|registra|aprueba|despacha|despachale|despache|factura|facturale|facture|envia|enviale|manda|mandale|sube|baja|cancela|libera|reserva|asigna|programa)\b|\b(puedes|podrias|quiero|necesito|hay que) (crear|anular|despachar|facturar|modificar|cambiar|borrar|eliminar|registrar|aprobar|enviar|cancelar|subir|bajar|programar)\b/;
  // ---------------------------------------------------------------------------------------------------------------
  // Piezas visuales de las respuestas
  // ---------------------------------------------------------------------------------------------------------------
  const ini = s => s.split(' ').map(p => p[0]).join('').slice(0, 3);
  const foto = (p, clase = 'cop-foto') => {
    const m = G.marca(p.marca), src = FOTO[p.sku] || m.foto || m.logo || LOGO_EXTRA[m.id];
    return `<span class="${clase}${src ? '' : ' mono'}" style="--c:${m.color}">${src ? `<img loading="lazy" src="${src}" alt="${G.esc(nombreProd(p))}" data-ini="${G.esc(ini(m.nombre))}">` : `<b>${G.esc(ini(m.nombre))}</b>`}</span>`;
  };
  const logoMarca = m => {
    const src = m.logo || LOGO_EXTRA[m.id];
    return `<span class="cop-logo${src ? '' : ' mono'}" style="--c:${m.color}">${src ? `<img loading="lazy" src="${src}" alt="${G.esc(m.nombre)}" data-ini="${G.esc(ini(m.nombre))}">` : `<b>${G.esc(ini(m.nombre))}</b>`}</span>`;
  };
  const tabla = (cab, filas, der = []) => `<div class="cop-tabla"><table><thead><tr>${cab.map((h, i) => `<th class="${der.includes(i) ? 'der' : ''}">${h}</th>`).join('')}</tr></thead>
    <tbody>${filas.map(f => `<tr>${f.map((c, i) => `<td class="${der.includes(i) ? 'der' : ''}">${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const tarjeta = (titulo, cuerpo, extra = '') => `<section class="cop-tarj"><header><h4>${titulo}</h4>${extra}</header>${cuerpo}</section>`;

  // Gráficos con líneas en SVG estirado (preserveAspectRatio="none") y textos en HTML: se leen igual a cualquier ancho.
  const grafico = ({ alto, svg, html, etiqueta }) => `<div class="cop-graf" style="height:${alto}px" role="img" aria-label="${G.esc(etiqueta)}">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${svg}</svg>${html}</div>`;

  // Proyección de inventario de G.compras.proyectar (la misma de Días de inventario): 30 días, con llegadas y quiebre.
  const cobertura = (p, pr) => {
    const dias = 30, stock = stockDe(p);
    const pts = [[0, stock]];
    for (let d = 0; d < dias; d++) {
      const prev = d ? pr.inv[d - 1] : stock, llega = pr.llegadas.filter(l => l.d === d).reduce((s, l) => s + l.q, 0);
      if (llega) pts.push([d, prev], [d, prev + llega]);
      pts.push([d + 1, pr.inv[d]]);
    }
    const maxY = Math.max(...pts.map(x => x[1])) * 1.15 || 1;
    const X = d => +(Math.min(d, dias) / dias * 100).toFixed(2), Y = v => +(100 - Math.max(v, 0) / maxY * 100).toFixed(2);
    const d = pts.map(([a, b], i) => (i ? 'L' : 'M') + X(a) + ' ' + Y(b)).join('');
    let svg = `<path class="area" d="${d}L100 100L0 100Z"/><path class="linea" d="${d}"/>`;
    let html = `<span class="cop-g-v" style="left:0;top:${Y(stock)}%">${G.n(stock)} ${unidad(p)}</span>`;
    const vac = pr.vacio.filter(x => x < dias);
    if (vac.length) {
      const a = vac[0]; let b = a; while (vac.includes(b + 1)) b++;
      svg = `<rect class="hueco" x="${X(a)}" y="0" width="${X(b + 1) - X(a)}" height="100"/>` + svg;
      html += `<span class="cop-g-hueco" style="left:${(X(a) + X(b + 1)) / 2}%">${G.n(b - a + 1)} ${b === a ? 'día' : 'días'} sin producto</span>`;
    }
    const marcas = [[0, 'Hoy', 'abajo ini']];
    if (pr.quiebre != null && pr.quiebre < dias) marcas.push([pr.quiebre, `Se agota el ${G.fecha(G.masDias(pr.quiebre))}`, 'arriba-izq']);
    pr.llegadas.filter(l => l.d < dias).forEach(l => { marcas.push([l.d, `Llega el ${G.fecha(G.masDias(l.d))}`, 'abajo']); html += `<span class="cop-g-v" style="left:${X(l.d)}%;top:${Y((l.d ? pr.inv[l.d - 1] : stock) + l.q)}%">+${G.n(l.q)}</span>`; });
    marcas.push([dias, G.fecha(G.masDias(dias)), 'abajo fin']);
    html += marcas.map(([dd, t, pos]) => `<span class="cop-g-guia" style="left:${X(dd)}%"></span><span class="cop-g-x ${pos}" style="left:${X(dd)}%">${t}</span>`).join('');
    return grafico({ alto: 132, svg, html, etiqueta: `Proyección de inventario de ${nombreProd(p)} para los próximos 30 días` });
  };
  const lineaSemanas = (serie, etiqueta) => {
    const mx = Math.max(...serie) * 1.08, mn = Math.min(...serie) * 0.82;
    const X = i => +(i / 11 * 100).toFixed(2), Y = v => +(100 - (v - mn) / (mx - mn) * 100).toFixed(2);
    const d = serie.map((v, i) => (i ? 'L' : 'M') + X(i) + ' ' + Y(v)).join('');
    const svg = `<path class="area" d="${d}L100 100L0 100Z"/><path class="linea" d="${d}"/>`;
    const html = `<span class="cop-g-pt" style="left:100%;top:${Y(serie[11])}%"></span><span class="cop-g-v der" style="left:100%;top:${Y(serie[11])}%">${G.mill(serie[11])}</span>`
      + [0, 6, 11].map(i => `<span class="cop-g-x abajo ${i === 11 ? 'fin' : i ? '' : 'ini'}" style="left:${X(i)}%">${G.fecha(SEMANAS[i])}</span>`).join('');
    return `<div class="cop-graf-caja">${grafico({ alto: 110, svg, html, etiqueta })}</div>`;
  };

  // Mapa pequeño de Colombia por región (SVG, sin librerías). El contorno no cambia: se traza una sola vez, al bajar el módulo.
  const MAPA_W = 220, MAPA_H = 270, MAPA_K = 16.2, MAPA_COS = Math.cos(4.1 * Math.PI / 180);
  const enMapa = ([lon, lat]) => [MAPA_W / 2 + (lon + 73.4) * MAPA_K * MAPA_COS, MAPA_H / 2 - (lat - 4.1) * MAPA_K];
  const CONTORNO = (G.geo?.colombia?.features || []).filter(f => f.properties.nombre !== 'San Andrés y Providencia').map(f => ({
    n: f.properties.nombre,
    d: f.geometry.coordinates.map(ring => ring.map((c, i) => (i ? 'L' : 'M') + enMapa(c).map(t => t.toFixed(1)).join(' ')).join('') + 'Z').join(''),
  }));
  const mapaMini = (valores, { titulo, destacarValle = true } = {}) => { // valores: { regionId: número }
    if (!CONTORNO.length) return '';
    const mx = Math.max(...Object.values(valores));
    const paths = CONTORNO.map(({ n, d }) => {
      const r = G.regionDe(n), v = r ? valores[r.id] : null;
      let fill = '#E3E8E4', extra = '';
      if (v != null) fill = `color-mix(in srgb, var(--verde) ${Math.round(18 + 82 * Math.sqrt(v / mx))}%, #EEF3EF)`;
      else if (destacarValle && n === G.sinCobertura.region) { fill = '#FFF3D6'; extra = ' class="valle"'; }
      return `<path d="${d}" fill="${fill}"${extra}><title>${G.esc(n)}${v != null ? ': ' + G.mill(v) : ''}</title></path>`;
    }).join('');
    const [bx, by] = enMapa(G.ciudades.cota);
    return `<svg class="cop-mapa" viewBox="0 0 ${MAPA_W} ${MAPA_H}" role="img" aria-label="${G.esc(titulo || 'Mapa por región')}">${paths}<rect x="${bx - 4}" y="${by - 4}" width="8" height="8" rx="2" fill="var(--tinta)" stroke="#fff" stroke-width="1.2"/></svg>`;
  };
  const barrasReg = (filas, total) => {
    const mx = filas[0].v;
    return `<div class="cop-barras">${filas.map(({ r, v }) => `<div><span>${r.nombre}</span><i style="width:${v / mx * 100}%"></i><b>${G.mill(v)}</b><small>${G.pct(v / total * 100, 0)}</small></div>`).join('')}</div>`;
  };
  const edades = c => {
    const t = c.saldo, [a, b, d, e] = c.cartera;
    return `<span class="cop-edades" title="Al día ${G.mill(a)} · 1 a 30 días ${G.mill(b)} · 31 a 60 días ${G.mill(d)} · más de 60 días ${G.mill(e)}">${[a, b, d, e].map((v, i) => v ? `<i class="e${i}" style="width:${v / t * 100}%"></i>` : '').join('')}</span>`;
  };
  const columnasEdades = c => {
    const et = ['Al día', '1 a 30', '31 a 60', 'Más de 60'], mx = Math.max(...c.cartera);
    return `<div class="cop-cols" role="img" aria-label="Cartera de ${G.esc(c.nombre)} por edades">${c.cartera.map((v, i) => `<div><b>${G.n(v)}</b><i class="e${i}" style="height:${Math.max(v / mx * 100, 3)}%"></i><span>${et[i]}</span></div>`).join('')}</div>`;
  };
  const LEY_EDADES = '<div class="cop-ley"><span><i class="e0"></i>Al día</span><span><i class="e1"></i>1 a 30 días</span><span><i class="e2"></i>31 a 60</span><span><i class="e3"></i>Más de 60</span></div>';

  // ---------------------------------------------------------------------------------------------------------------
  // Respuestas. Cada una: { tools, texto: [html], tarjetas, decision: { situacion, decision }, nota, sigue, ctx }.
  // tools: llamadas MCP con los parámetros y límites de docs/tools-borrador.md (origen 'vivo', 'cache' o 'noche'),
  // y por separado los cálculos propios de la plataforma (calc: true), que no son llamadas al conector.
  // ---------------------------------------------------------------------------------------------------------------
  const T = (n, args, origen, ms, filas, edad) => ({ n, args, origen, ms, filas, edad });
  const CALC = (desc, ms, filas, cuando = 'anoche, 2:00 a. m.') => ({ calc: true, n: 'Cálculo de la plataforma', args: desc, origen: 'calc', ms, filas, edad: cuando });
  const cuandoLlega = d => d <= 0 ? 'hoy' : d === 1 ? 'mañana' : 'el ' + fechaLarga(G.masDias(d));
  const fuenteTxt = f => f.numero ? `en el contenedor ${f.numero} de ${f.prov.etiqueta}` : `con la ${f.oc} (${f.prov.etiqueta})`;
  const sinCompras = 'No tengo el dato de compras en camino en este momento, así que no te digo cuándo llega.';

  function rStock(p) {
    const C = G.compras, m = G.marca(p.marca), u = unidad(p);
    const st = stockDe(p), dias = st / p.ventaDia;
    const tools = [T('buscar_producto', `texto: "${nombreProd(p)}"`, 'cache', 9, 1, 'catálogo de hace 22 min'), T('stock_producto', `codigos: ["${p.sku}"]`, 'vivo', 340 + (st % 90), 1)];
    const texto = [`Hay <b>${G.n(st)} ${u}</b> de ${G.esc(nombreProd(p))} en la bodega de Cota. Al ritmo de los últimos 30 días (${G.n(p.ventaDia)} al día) alcanzan para <b>${G.n(Math.floor(dias))} días</b>.`];
    const cifras = (llegan, clase) => `<div class="cop-cifras"><div><span>En Cota</span><b>${G.n(st)}</b></div><div><span>Venta al día</span><b>${G.n(p.ventaDia)}</b></div><div><span>Llega en 30 días</span><b>${llegan == null ? 'Sin dato' : G.n(llegan)}</b></div><div><span>Días de inventario</span><b class="${clase}">${G.n(Math.floor(dias))}</b></div></div>`;
    const ficha = llegan => `<div class="cop-prod">${foto(p)}<div class="cop-prod-d"><span class="cop-sub">${m.nombre} · ${m.categoria}</span><b>${G.esc(nombreProd(p))}</b><span class="cop-sub">${p.sku} · ${p.pvpIlustrativo ? 'Precio de referencia' : 'Precio al público'} ${precio(p.pvp)}</span>${llegan}</div></div>`;
    const sigue = [`¿A cómo le vendemos ${nombreProd(p)} a una veterinaria?`, `¿Cuándo llega ${nombreProd(p)}?`, `¿Cómo van las ventas de ${m.nombre}?`];
    if (!C || !C.ref(p.sku)) {
      texto.push(sinCompras);
      return { tools, texto, tarjetas: tarjeta('Inventario en Cota', ficha(cifras(null, ''))), ctx: { producto: p, marca: m }, sigue };
    }
    const pr = proyectar(p, 30), lleg = pr.llegadas.filter(l => l.d >= 0 && l.d < 30);
    tools.push(T('compras_en_transito', `codigo: "${p.sku}"`, 'cache', 11, C.llegadas(p.sku).length, 'hace 8 min'));
    const q = pr.quiebre, vac = pr.vacio.length;
    if (lleg.length) texto.push(`Llegan ${lleg.map(l => `${G.n(l.q)} ${cuandoLlega(l.d)} ${fuenteTxt(l.fuente)}`).join('; y ')}.`);
    if (q != null) texto.push(`${lleg.length ? 'Aun así, se' : 'No hay compras en camino que lleguen a tiempo: se'} agota el <b>${fechaLarga(G.masDias(q))}</b> y ${vac === 1 ? 'quedaría 1 día' : `quedarían ${G.n(vac)} días`} sin producto en los próximos 30.`);
    else if (!lleg.length) texto.push('No hay compras en camino para los próximos 30 días, pero el inventario alcanza.');
    const tono = q != null ? 'mal' : dias < 15 ? 'alerta' : 'ok';
    const llegan = lleg.reduce((s, l) => s + l.q, 0);
    return {
      tools, texto,
      tarjetas: tarjeta('Inventario en Cota', ficha(cifras(llegan, `${tono}-t`))) + tarjeta('Los próximos 30 días', cobertura(p, pr), `<span class="chip ${tono}">${q != null ? 'Quiebre de inventario' : dias < 15 ? 'Cubierto por la compra en camino' : 'Cubierto'}</span>`),
      decision: q != null
        ? { situacion: `Se agota el ${G.fecha(G.masDias(q))} y quedan ${vac} días sin producto.`, decision: 'Priorizar los pedidos de clientes clave y pedir a Compras que confirme si la llegada se puede adelantar.' }
        : { situacion: `Inventario para ${Math.floor(dias)} días${llegan ? ` y ${G.n(llegan)} ${u} en camino` : ''}.`, decision: 'Ninguna por ahora. Seguir el ritmo de venta.' },
      ctx: { producto: p, marca: m }, sigue,
    };
  }

  function rInventarioMarca(m) {
    const prods = G.productos.filter(p => p.marca === m.id);
    const dias = p => stockDe(p) / p.ventaDia;
    const quiebre = p => G.compras?.ref(p.sku) ? proyectar(p, 30).quiebre : null;
    const filas = prods.map(p => { const d = dias(p), q = quiebre(p); return [`<span class="cop-celda-prod">${foto(p, 'cop-foto-mini')}${G.esc(nombreProd(p))}</span>`, G.n(stockDe(p)), G.n(p.ventaDia), `<b class="${q != null ? 'mal-t' : d < 15 ? 'alerta-t' : 'ok-t'}">${G.n(Math.floor(d))}</b>`]; });
    const crit = [...prods].sort((a, b) => dias(a) - dias(b))[0];
    return {
      tools: [T('inventario_marca', `marca: "${m.nombre}", bodega: "Cota"`, 'cache', 14, prods.length, 'hace 3 min')],
      texto: [`${m.nombre} tiene <b>${prods.length} ${prods.length === 1 ? 'referencia' : 'referencias'}</b> en la bodega de Cota. La más ajustada es <b>${G.esc(nombreProd(crit))}</b>, con ${G.n(Math.floor(dias(crit)))} días de inventario.`],
      tarjetas: tarjeta(`Inventario de ${m.nombre}`, tabla(['Referencia', 'En Cota', 'Venta al día', 'Días'], filas, [1, 2, 3]), logoMarca(m)),
      ctx: { marca: m, producto: crit },
      sigue: [`¿Cuánto ${nombreProd(crit)} tenemos disponible?`, `¿Cómo van las ventas de ${m.nombre}?`],
    };
  }

  function rPrecio(p, lista, cliente) {
    const m = G.marca(p.marca);
    const filas = LISTAS.map(l => ({ n: l.n, v: precioLista(p, l) }));
    const elegido = filas.find(f => f.n === lista);
    const margen = (1 - elegido.v / p.pvp) * 100;
    const tools = [T('buscar_producto', `texto: "${nombreProd(p)}"`, 'cache', 8, 1, 'catálogo de hace 22 min')];
    if (cliente) tools.push(T('buscar_cliente', `texto: "${cortoCliente(cliente)}"`, 'cache', 10, 1, 'maestro de hace 18 min'));
    tools.push(T('precio_producto', `codigos: ["${p.sku}"]${cliente ? `, cliente: "${cortoCliente(cliente)}"` : ''}`, 'cache', 12, 5, 'hace 14 min'));
    const texto = [];
    if (cliente) texto.push(`${G.esc(cortoCliente(cliente))} es ${CANAL_TXT[cliente.canal] || 'un cliente'}, así que le aplica la lista de <b>${lista.toLowerCase()}</b>: ${G.esc(nombreProd(p))} a <b>${precio(elegido.v)}</b>.`);
    else if (lista === 'Precio al público sugerido') texto.push(`El precio al público sugerido de ${G.esc(nombreProd(p))} es <b>${precio(elegido.v)}</b>.`);
    else texto.push(`En la lista de <b>${lista.toLowerCase()}</b>, ${G.esc(nombreProd(p))} sale a <b>${precio(elegido.v)}</b>.`);
    if (lista !== 'Precio al público sugerido') texto.push(`Frente al precio al público sugerido (${precio(p.pvp)}${p.pvpIlustrativo ? ', que es de referencia porque no está publicado' : ''}), le deja un margen de ${G.pct(margen, 0)} para revender.`);
    texto.push(cliente ? 'En esta demostración no se simulan precios especiales por cliente: con SAP conectado, precio_producto los traería si existen.' : 'Son precios de lista, sin descuentos por volumen ni promociones.');
    return {
      tools, texto,
      tarjetas: tarjeta('Listas de precios', `<div class="cop-prod cop-prod-peq">${foto(p)}<div class="cop-prod-d"><b>${G.esc(nombreProd(p))}</b><span class="cop-sub">${p.sku} · ${m.nombre}</span></div></div>
        <div class="cop-precios">${filas.map(f => `<div class="${f.n === lista ? 'on' : ''}"><span>${f.n}</span><i style="width:${f.v / p.pvp * 100}%"></i><b>${precio(f.v)}</b></div>`).join('')}</div>`),
      ctx: { producto: p, marca: m, cliente: cliente || null },
      sigue: [`¿Cuánto ${nombreProd(p)} tenemos disponible?`, '¿Y a cómo se lo vendemos a un distribuidor?', `¿Cómo van las ventas de ${m.nombre}?`],
    };
  }

  function rVentasMarca(m) {
    const reg = ventasMarcaReg(m), serie = serieMarca(m);
    const top = reg[0], vals = Object.fromEntries(reg.map(x => [x.r.id, x.v]));
    const prods = G.productos.filter(p => p.marca === m.id).sort((a, b) => b.ventaDia * b.pvp - a.ventaDia * a.pvp);
    const texto = [`${m.nombre} vendió <b>${G.mill(m.ventas)}</b> en los últimos 30 días, ${m.crece >= 0 ? `<b>${G.pct(m.crece, 0)} más</b>` : `<b>${G.pct(-m.crece, 0)} menos</b>`} que en el mismo periodo del año pasado. ${top.r.nombre} pone el ${G.pct(top.v / m.ventas * 100, 0)} de esas ventas.`];
    texto.push(m.crece < 0 ? `Es una de las marcas que cae, sobre todo en ${reg[0].r.nombre} y ${reg[1].r.nombre}.` : `El margen bruto de la marca es de ${G.pct(m.margen, 0)}.${prods[0] ? ` La referencia que más mueve es ${G.esc(nombreProd(prods[0]))}.` : ''}`);
    return {
      tools: [T('ventas_periodo', `marca: "${m.nombre}", ${desde30}, agrupar: "region"`, 'noche', 96, 9), CALC('serie semanal de 12 semanas sobre la vista de ventas', 40, 12)],
      texto,
      tarjetas: `<div class="cop-dos">${tarjeta('Por región, 30 días', `<div class="cop-mapa-fila">${mapaMini(vals, { titulo: `Ventas de ${m.nombre} por región` })}${barrasReg(reg.slice(0, 6), m.ventas)}</div>`, logoMarca(m))}
        ${tarjeta('Últimas 12 semanas', lineaSemanas(serie, `Ventas semanales de ${m.nombre}`) + (prods[0] ? `<div class="cop-prod cop-prod-peq">${foto(prods[0])}<div class="cop-prod-d"><span class="cop-sub">Referencia que más vende</span><b>${G.esc(nombreProd(prods[0]))}</b><span class="cop-sub">${G.n(prods[0].ventaDia)} ${unidad(prods[0])} al día</span></div></div>` : ''))}</div>`,
      decision: m.crece < 0
        ? { situacion: `${m.nombre} cae ${G.pct(-m.crece, 0)} frente al año pasado.`, decision: `Revisar con Comercial exhibición y precio de la competencia en ${reg[0].r.nombre} y ${reg[1].r.nombre}.` }
        : { situacion: `${m.nombre} crece ${G.pct(m.crece, 0)} y ${top.r.nombre} pone el ${G.pct(top.v / m.ventas * 100, 0)}.`, decision: 'Asegurar inventario de la referencia que más mueve antes de empujar más ventas.' },
      ctx: { marca: m, producto: prods[0] || null },
      sigue: prods[0] ? [`¿Cuánto ${nombreProd(prods[0])} tenemos disponible?`, `Inventario de ${m.nombre}`, '¿Cómo van las ventas por región?'] : ['¿Cómo van las ventas por región?'],
    };
  }

  function rVentasPais() {
    const regs = [...G.regiones].sort((a, b) => b.ventas - a.ventas);
    const marcas = [...G.marcas].sort((a, b) => b.ventas - a.ventas).slice(0, 5);
    const sobre = regs.filter(r => r.ventas >= r.meta).length, cerca = regs.filter(r => G.tono(r) === 'alerta'), debajo = regs.filter(r => G.tono(r) === 'mal');
    return {
      tools: [T('ventas_periodo', `${desde30}, agrupar: "region"`, 'noche', 88, 9), T('ranking', `tipo: "marcas", ${desde30}, top: 5`, 'noche', 64, 5)],
      texto: [`En los últimos 30 días vendimos <b>${G.mill(G.ventasMes)}</b>. ${sobre} de las ${regs.length} regiones están por encima de la meta${cerca.length ? `, ${cerca.map(r => `${r.nombre} va cerca (${G.pct(r.ventas / r.meta * 100, 0)})`).join(', ')}` : ''} y ${debajo.map(r => r.nombre).join(', ').replace(/, ([^,]*)$/, ' y $1')} van debajo.`, `${marcas[0].nombre} es la marca que más vende, con ${G.mill(marcas[0].ventas)}.`],
      tarjetas: `<div class="cop-dos">${tarjeta('Ventas frente a meta', `<div class="cop-meta-l">${regs.map(r => { const c = r.ventas / r.meta; return `<div><span>${r.nombre}</span><i style="--c:var(--${G.tono(r)});width:${Math.min(c, 1.12) / 1.12 * 100}%"></i><b>${G.mill(r.ventas)}</b><small class="${G.tono(r)}-t">${G.pct(c * 100, 0)}</small></div>`; }).join('')}</div>`)}
        ${tarjeta('Las cinco marcas que más venden', `<div class="cop-marcas">${marcas.map(m => `<div>${logoMarca(m)}<span>${m.nombre}<small class="${m.crece >= 0 ? 'ok-t' : 'mal-t'}">${m.crece >= 0 ? '+' : ''}${G.pct(m.crece, 0)}</small></span><b>${G.mill(m.ventas)}</b></div>`).join('')}</div>`)}</div>`,
      decision: { situacion: `${debajo.length} regiones van debajo del 95 % de la meta.`, decision: `Revisar con los distribuidores de ${debajo[0].nombre} y ${debajo[1].nombre} qué está frenando la venta.` },
      sigue: ['¿Cómo van las ventas de Br For Cat?', '¿Qué clientes tienen cartera vencida a más de 60 días?'],
    };
  }

  function rCarteraVencida() {
    const f = G.clientes.filter(c => c.cartera[3] > 0).sort((a, b) => b.cartera[3] - a.cartera[3]);
    const tot = f.reduce((s, c) => s + c.cartera[3], 0), dos = f[0].cartera[3] + f[1].cartera[3];
    return {
      tools: [T('cartera_vencida', 'edad_min: 61, top: 100', 'noche', 74, f.length)],
      texto: [`<b>${f.length} clientes</b> tienen facturas vencidas hace más de 60 días, por <b>${G.mill(tot)}</b> en total. ${G.esc(f[0].nombre)} y ${G.esc(f[1].nombre)} concentran el ${G.pct(dos / tot * 100, 0)}.`,
        `La cartera vencida de toda la empresa es de ${G.mill(G.carteraVencida)}, el ${G.pct(G.carteraVencida / G.carteraTotal * 100, 0)} de lo que nos deben.`],
      tarjetas: tarjeta('Más de 60 días, por cliente', tabla(['Cliente', 'Ciudad', 'Más de 60 días', 'Saldo total', 'Edades'], f.map(c => [`<b>${G.esc(c.nombre)}</b>`, c.ciudad, `<b class="mal-t">${G.mill(c.cartera[3])}</b>`, G.mill(c.saldo), edades(c)]), [2, 3]) + LEY_EDADES),
      decision: { situacion: `${G.mill(tot)} a más de 60 días; dos clientes concentran el ${G.pct(dos / tot * 100, 0)}.`, decision: `Que Finanzas llame primero a ${G.esc(f[0].nombre)} y a ${G.esc(f[1].nombre)}.` },
      ctx: { cliente: f[0] },
      sigue: [`¿Qué facturas tiene vencidas ${f[0].nombre}?`, `¿Qué facturas tiene vencidas ${f[1].nombre}?`],
    };
  }

  function rCarteraCliente(c) {
    const rnd = G.rng(c.nombre.length * 31 + c.saldo);
    const facturas = [];
    let num = 48210 + Math.floor(rnd() * 600);
    [[c.cartera[3], 61, 95], [c.cartera[2], 31, 60], [c.cartera[1], 1, 30]].forEach(([v, a, b]) => {
      if (!v) return;
      const n = v > 150 ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const dias = Math.round(a + rnd() * (b - a));
        facturas.push([`FE-${num}`, G.fecha(G.masDias(-dias - 30)), G.fecha(G.masDias(-dias)), `<b class="${dias > 60 ? 'mal-t' : 'alerta-t'}">${dias} días</b>`, G.mill(v / n)]);
        num += 37 + Math.floor(rnd() * 90);
      }
    });
    const cupo = Math.round(c.saldo * 1.25 / 50) * 50;
    const pv = c.vencido / c.saldo * 100, prom = G.carteraVencida / G.carteraTotal * 100;
    return {
      tools: [T('buscar_cliente', `texto: "${cortoCliente(c)}"`, 'cache', 10, 1, 'maestro de hace 18 min'), T('cartera_cliente', `cliente: "${cortoCliente(c)}", estado: "abiertas", top: 50`, 'vivo', 410 + facturas.length * 23, facturas.length + Math.round(c.cartera[0] / 90))],
      texto: [`${G.esc(c.nombre)} nos debe <b>${G.mill(c.saldo)}</b>. De eso, <b>${G.mill(c.vencido)} está vencido</b>${c.cartera[3] ? ` y ${G.mill(c.cartera[3])} pasa de 60 días` : ''}.`,
        `El ${G.pct(pv, 0)} de su saldo está vencido; en toda la cartera ese porcentaje es ${G.pct(prom, 0)}.`],
      tarjetas: tarjeta(`Cartera de ${G.esc(c.nombre)}`, `<div class="cop-cifras cop-cifras-4"><div><span>Saldo</span><b>${G.mill(c.saldo)}</b></div><div><span>Vencido</span><b class="mal-t">${G.mill(c.vencido)}</b></div><div><span>Cupo</span><b>${G.mill(cupo)}</b></div><div><span>Uso del cupo</span><b>${G.pct(c.saldo / cupo * 100, 0)}</b></div></div>
        <div class="cop-edades-g">${edades(c)}</div>${LEY_EDADES}${facturas.length ? '<h5>Facturas vencidas</h5>' + tabla(['Factura', 'Emitida', 'Venció', 'Mora', 'Saldo'], facturas, [4]) : ''}`, `<span class="chip">${c.canal}</span>`),
      decision: { situacion: `${G.pct(pv, 0)} vencido${c.cartera[3] ? `, ${G.mill(c.cartera[3])} a más de 60 días` : ''}.`, decision: pv > prom ? 'Que Finanzas lo llame antes de despacharle el próximo pedido.' : 'Seguimiento normal de cobro.' },
      ctx: { cliente: c },
      sigue: [`¿Qué pedidos abiertos tiene ${cortoCliente(c)}?`, '¿Qué clientes tienen cartera vencida a más de 60 días?'],
    };
  }

  // Pedidos de un cliente: salen de G.comercial (envíos de Pedidos en ruta y, si están expuestas, órdenes de cadenas).
  function rPedidosCliente(c) {
    const com = G.comercial, corto = cortoCliente(c);
    const tools = [T('buscar_cliente', `texto: "${corto}"`, 'cache', 9, 1, 'maestro de hace 18 min')];
    if (!com) return { tools, texto: [`Encontré a ${G.esc(corto)}, pero ahora no tengo el dato de pedidos. Prefiero no inventarlo.`], sigue: [`¿Qué facturas tiene vencidas ${corto}?`] };
    const t = G.reloj ? G.reloj.ahora() : com.ahora ? com.ahora() : G.HOY.getTime();
    const ETAPA = ['Nueva en CEN', 'Validada', 'Pedido en SAP', 'Con cita en el CEDI'];
    const prod = sku => com.producto?.(sku)?.nombreCompleto || sku;
    const filas = [];
    // Camiones de Pedidos en ruta y los que salieron en esta sesión (una orden arrastrada a "Despachadas" viaja en despachos).
    [...(com.envios || []), ...(com.sesion?.().despachos || [])].filter(e => e.cliente === corto || e.cliente.startsWith(corto + ',')).forEach(e => {
      try { com.prepararEnvio?.(e); } catch (err) { /* sin ruta: se muestra sin estado */ }
      const est = com.estadoEn && e.km != null ? com.estadoEn(e, t) : { txt: 'Despachado', tono: '' };
      filas.push({ pedido: e.pedido, destino: e.ciudad, u: e.lineas.reduce((s, l) => s + l[1], 0), estado: est.txt + (e.cita ? `, cita ${com.hm ? com.hm(e.cita) : ''}` : ''), tono: est.tono === 'mal' ? 'mal' : est.tono === 'ok' ? 'ok' : 'ac', lineas: e.lineas });
    });
    const ordenes = Array.isArray(com.ordenes) ? com.ordenes : [];
    // G.comercial.ordenes publica cada línea como { sku, pedido, … } (cen.js). Un pedido que ya va en un camión de la lista no se repite.
    const yaVan = new Set(filas.map(f => f.pedido));
    ordenes.filter(o => o.cadena === corto && o.etapa < 4 && !yaVan.has(o.pedido)).forEach(o => {
      const ls = o.lineas.filter(l => !l.error), mala = ls.length < o.lineas.length; // una línea que el tablero no deja procesar no se suma
      filas.push({ pedido: o.pedido || `OC ${o.id}`, destino: 'CEDI', u: ls.reduce((s, l) => s + (+l.pedido || 0), 0), estado: ETAPA[o.etapa] + (mala ? ', con datos por corregir' : ''), tono: mala ? 'mal' : '', lineas: ls.map(l => [l.sku, +l.pedido || 0]) });
    });
    // Una OC sin pedido está en CEN, todavía no en SAP: la traza no puede decir que SAP la devolvió.
    const enSap = filas.filter(f => typeof f.pedido === 'number');
    tools.push(T('pedidos_abiertos', `cliente: "${corto}", ${semana}, top: 50`, 'vivo', 430, enSap.length));
    if (filas.length > enSap.length) tools.push(CALC('órdenes de compra recibidas por CEN que todavía no son pedido en SAP', 20, filas.length - enSap.length, 'en vivo'));
    if (enSap[0]) tools.push(T('estado_pedido', `pedido: ${enSap[0].pedido}`, 'vivo', 360, enSap[0].lineas.length));
    if (!filas.length) {
      return { tools, texto: [`${G.esc(corto)} no tiene pedidos abiertos en la última semana.`], sigue: [`¿Qué facturas tiene vencidas ${corto}?`, '¿Cuántos pedidos van hoy?'], ctx: { cliente: c } };
    }
    const lineas = filas[0].lineas.slice(0, 3).map(l => `${G.n(l[1])} de ${G.esc(prod(l[0]))}`).join(', ');
    const texto = [`${G.esc(corto)} tiene <b>${filas.length} ${filas.length === 1 ? 'pedido' : 'pedidos'}</b> en la última semana. El ${G.esc(filas[0].pedido)} (${filas[0].destino}) está: ${filas[0].estado.toLowerCase()}.${lineas ? ` Lleva ${lineas}${filas[0].lineas.length > 3 ? ' y más' : ''}.` : ''}`];
    if (!ordenes.length && c.canal === 'Cadena') texto.push('Las órdenes de compra que la cadena envió por CEN y todavía no son pedido se ven en Órdenes de cadenas.');
    return {
      tools, texto,
      tarjetas: tarjeta(`Pedidos de ${G.esc(corto)}`, tabla(['Pedido', 'Destino', 'Unidades', 'Estado'], filas.map(f => [`<b>${G.esc(f.pedido)}</b>`, f.destino, G.n(f.u), `<span class="chip ${f.tono}">${G.esc(f.estado)}</span>`]), [2])),
      ctx: { cliente: c },
      sigue: [`¿Qué facturas tiene vencidas ${corto}?`, '¿Cuántos pedidos van hoy?'],
    };
  }

  function rPedidosHoy() {
    const n = G.pedidosHoy ? G.pedidosHoy() : 186, extra = n - 186, pend = 42 + extra;
    const ped = { ...PED_REG, bogota: PED_REG.bogota + extra }, pen = { ...PEND_REG, bogota: PEND_REG.bogota + extra };
    return {
      tools: [T('pedidos_abiertos', 'desde: "2026-11-02", hasta: "2026-11-02", top: 50', 'vivo', 610, Math.min(pend, 50)), CALC('conteo de pedidos del día por región (vista de pedidos)', 30, 9, 'cada minuto')],
      texto: [`Hoy van <b>${G.n(n)} pedidos</b> y <b>${G.n(pend)} siguen por despachar</b> desde Cota. Bogotá y Sabana concentra ${pen.bogota} de los pendientes; la Costa Caribe tiene ${pen.caribe}.`],
      tarjetas: tarjeta('Pedidos de hoy por región', tabla(['Región', 'Pedidos', 'Por despachar', ''], G.regiones.map(r => [r.nombre, G.n(ped[r.id]), `<b>${pen[r.id]}</b>`, `<span class="cop-prog"><i style="width:${(1 - pen[r.id] / ped[r.id]) * 100}%"></i></span>`]), [1, 2])),
      nota: 'El total del día es un conteo de la plataforma; la consulta al conector trae solo los pendientes (máximo 50).',
      sigue: ['¿Qué pedidos abiertos tiene D1?', '¿Cómo van las ventas por región?'],
    };
  }

  function rTransito(p) {
    const C = G.compras, u = unidad(p), m = G.marca(p.marca);
    const tools = [T('buscar_producto', `texto: "${nombreProd(p)}"`, 'cache', 8, 1, 'catálogo de hace 22 min')];
    if (!C || !C.ref(p.sku)) return { tools, texto: [sinCompras], ctx: { producto: p, marca: m }, sigue: [`¿Cuánto ${nombreProd(p)} tenemos disponible?`] };
    const lleg = C.llegadas(p.sku);
    tools.push(T('compras_en_transito', `codigo: "${p.sku}"`, 'cache', 12, lleg.length, 'hace 8 min'));
    if (!lleg.length) return { tools, texto: [`No hay compras abiertas para ${G.esc(nombreProd(p))}. Hoy hay ${G.n(stockDe(p))} ${u} en Cota.`], ctx: { producto: p, marca: m }, sigue: [`¿Cuánto ${nombreProd(p)} tenemos disponible?`] };
    const l = lleg[0], f = l.fuente;
    const pasos = f.numero
      ? [[`Zarpe de ${C.puertos[f.origen]?.nombre || 'origen'}`, f.tramos[0].zarpe], ...(f.tramos.length > 1 ? [[`Sale de ${C.puertos[f.tramos[1].ruta]?.nombre || 'transbordo'}`, f.tramos[1].zarpe]] : []), [`Llega a ${C.puertos[f.destino]?.nombre || 'puerto'}`, f.eta], ['Nacionalización', f.aduana], ['En la bodega de Cota', f.bodega]]
      : [[`${f.oc} confirmada`, null], ...(f.zarpe != null ? [['Zarpe', f.zarpe]] : []), ['En la bodega de Cota', f.bodega]];
    const texto = [`Llegan <b>${G.n(l.q)} ${u}</b> de ${G.esc(nombreProd(p))} <b>${cuandoLlega(l.d)}</b> ${fuenteTxt(f)}.${f.retraso ? ' ' + G.esc(f.retraso) : ''}`];
    if (lleg.length > 1) texto.push(`Después llegan ${lleg.slice(1).map(x => `${G.n(x.q)} el ${G.fecha(G.masDias(x.d))} ${fuenteTxt(x.fuente)}`).join('; ')}.`);
    return {
      tools, texto,
      tarjetas: tarjeta(f.numero ? `Contenedor ${f.numero}` : f.oc, `<div class="cop-prod cop-prod-peq">${foto(p)}<div class="cop-prod-d"><b>${G.esc(nombreProd(p))}</b><span class="cop-sub">${G.n(l.q)} ${u} · ${f.prov.etiqueta}</span></div></div>
        <ol class="cop-pasos">${pasos.map(([t, d]) => `<li class="${d == null || d <= 0 ? 'hecho' : ''}"><span>${G.esc(t)}</span><time>${d == null ? 'confirmada' : G.fecha(G.masDias(d))}</time></li>`).join('')}</ol>`, f.retraso ? '<span class="chip mal">Retrasado</span>' : ''),
      ctx: { producto: p, marca: m },
      sigue: [`¿Cuánto ${nombreProd(p)} tenemos disponible?`, '¿Cuántos pedidos van hoy?'],
    };
  }

  function rLotes() {
    const filas = [[productoDe('PREM-HUE-400'), 'PR-2406', 32, 620], [productoDe('MOUS-POL-415'), 'MO-24117', 46, 1140], [productoDe('MICH-SACH-4'), 'MI-2409', 55, 2300]].filter(f => f[0]);
    const valor = filas.reduce((s, [p, , , c]) => s + p.pvp * 0.79 * c, 0) / 1e6;
    return {
      tools: [T('lotes_por_vencer', 'horizonte_dias: 60', 'noche', 83, filas.length)],
      texto: [`Hay <b>${filas.length} lotes</b> que vencen en los próximos 60 días, por unos <b>${G.mill(valor)}</b> a precio de cadena. El más urgente es el de ${G.esc(filas[0][0].nombre)}: vence el ${fechaLarga(G.masDias(filas[0][2]))}.`],
      tarjetas: tarjeta('Lotes por vencer', tabla(['Referencia', 'Lote', 'Vence', 'Unidades'], filas.map(([p, l, d, c]) => [`<span class="cop-celda-prod">${foto(p, 'cop-foto-mini')}${G.esc(nombreProd(p))}</span>`, l, `<b class="${d < 40 ? 'mal-t' : 'alerta-t'}">${G.fecha(G.masDias(d))}</b>`, G.n(c)]), [3])),
      decision: { situacion: `${G.mill(valor)} en producto que vence antes de 60 días.`, decision: 'Moverlo por canales en línea o como obsequio en clínicas veterinarias antes de que pierda vida útil.' },
      sigue: ['¿Cómo van las ventas de Premio?', '¿Cuánto Michiko Sachets x 4 tenemos disponible?'],
    };
  }

  function rCali() {
    const sc = G.sinCobertura, ant = G.regiones.find(r => r.id === 'antioquia'), eje = G.regiones.find(r => r.id === 'eje');
    const filas = [['Antioquia', ant.ventas, ''], ['Valle, supuesto', sc.potencial, 'raya'], ['Eje Cafetero', eje.ventas, ''], ['Valle, en línea', sc.ventasEnLinea, 'alerta']];
    return {
      tools: [T('buscar_cliente', 'texto: "distribuidor", ciudad: "Cali"', 'cache', 11, 0, 'maestro de hace 18 min'), CALC('ventas en línea por ciudad de entrega sobre la vista de ventas', 84, 1)],
      texto: [`${G.esc(sc.nota || 'En el sitio de Gesto Agro no figura distribuidor en Cali. Escenario a confirmar.')} En esta demostración el maestro de clientes tampoco trae uno.`,
        `Como supuesto de la demo, con un distribuidor el potencial sería de <b>${G.mill(sc.potencial)} al mes</b>. No es un cálculo ni un estudio de mercado. Unos ${G.mill(sc.ventasEnLinea)} al mes ya llegan a Cali por pedidos en línea desde Cota y están sumados en Bogotá y Sabana.`],
      tarjetas: tarjeta('Valle del Cauca frente a regiones con distribuidor', `<div class="cop-mapa-fila">${mapaMini(Object.fromEntries(G.regiones.map(r => [r.id, r.ventas])), { titulo: 'Regiones con distribuidor y el Valle del Cauca sin distribuidor registrado' })}
        <div class="cop-barras">${filas.map(([n, v, c]) => `<div><span>${n}</span><i class="${c}" style="width:${v / ant.ventas * 100}%"></i><b>${G.mill(v)}</b><small></small></div>`).join('')}</div></div>`, '<span class="chip alerta">Escenario</span>'),
      decision: { situacion: 'No hay distribuidor registrado en Cali en esta demo.', decision: 'Confirmar con Comercial si hay algún aliado en Cali antes de buscar distribuidor.' },
      sigue: ['¿Cómo van las ventas por región?', '¿Cómo van las ventas de Br For Cat?'],
    };
  }

  function rSoloLectura(cliente) {
    const corto = cliente && cortoCliente(cliente);
    return {
      tools: [],
      texto: ['No puedo hacer cambios en SAP. El conector de Gesto es <b>de solo lectura</b>: consulta, pero no crea, despacha, factura, cambia ni anula documentos.',
        `Escribir en SAP es una fase aparte, con su propio usuario y aprobaciones.${corto ? ` Lo que sí puedo es mostrarte el estado de los pedidos de ${G.esc(corto)}.` : ' Mientras tanto, te doy los datos para que lo hagas en SAP.'}`],
      sigue: corto ? [`¿Qué pedidos abiertos tiene ${corto}?`, `¿Qué facturas tiene vencidas ${corto}?`] : ['¿Cuántos pedidos van hoy?', '¿A cómo le vendemos el Tommy Dog 25 kg a una veterinaria?'],
    };
  }

  function rSinGuion() {
    return {
      tools: [],
      texto: ['Esa pregunta no está en el guion de esta demostración, así que prefiero no inventarte una cifra.',
        'Con SAP conectado, la respondería con las herramientas del conector: inventario, precios, ventas por periodo, pedidos, clientes y cartera. Prueba con una de las sugeridas, o pregunta por un producto, una marca o un cliente de Gesto Agro.'],
      sigue: SUGERIDAS.slice(0, 3),
    };
  }
  const frase = pal => `«${pal.join(' ')}»`;
  function rProductoNoEncontrado(pal, q) {
    return {
      tools: [T('buscar_producto', `texto: "${norm(q).slice(0, 60)}"`, 'cache', 9, 0, 'catálogo de hace 22 min')],
      texto: [`No encontré ${G.esc(frase(pal))} en el catálogo de Gesto Agro, así que no te doy la cifra de otro producto.`, '¿Me dices el nombre como aparece en la bolsa o el código? Por ejemplo: Br For Cat Vet Urinary 3 kg.'],
      sigue: SUGERIDAS.slice(0, 3),
    };
  }
  function rClienteNoEncontrado(pal, q) {
    return {
      tools: [T('buscar_cliente', `texto: "${pal.join(' ') || norm(q).slice(0, 40)}"`, 'cache', 10, 0, 'maestro de hace 18 min')],
      texto: [`No encontré ${pal.length ? `al cliente ${G.esc(frase(pal))}` : 'a ese cliente'} en el maestro de clientes. Prefiero no responder con datos de toda la empresa.`, '¿Me das el NIT o el nombre como aparece en SAP?'],
      sigue: ['¿Qué pedidos abiertos tiene D1?', '¿Qué facturas tiene vencidas Llanopets?', '¿Cuántos pedidos van hoy?'],
    };
  }
  function rAclarar(res, plantilla) {
    const ops = res.opciones;
    const texto = res.incompatible != null
      ? [`No tengo ${G.esc(ops[0].nombre)} en ${res.incompatible < 1 ? G.n(res.incompatible * 1000) + ' g' : String(+res.incompatible.toFixed(2)).replace('.', ',') + ' kg'}. Las presentaciones que hay son ${ops.map(p => p.pres).join(', ').replace(/, ([^,]*)$/, ' y $1')}.`, '¿Cuál quieres?']
      : [`Hay ${ops.length} referencias que coinciden con tu pregunta. ¿Cuál quieres?`];
    return {
      tools: [T('buscar_producto', 'texto: "' + ops[0].nombre + '"', 'cache', 9, ops.length, 'catálogo de hace 22 min')],
      texto,
      tarjetas: `<div class="cop-opciones">${ops.map(p => `<button type="button" class="cop-opcion" data-q="${G.esc(plantilla(p))}">${foto(p, 'cop-foto-mini')}<span><b>${G.esc(nombreProd(p))}</b><small>${p.sku}</small></span></button>`).join('')}</div>`,
      sigue: ops.map(plantilla),
    };
  }
  function rSaludo() {
    return { tools: [], texto: ['Hola, Carolina. Pregúntame por inventario, precios, ventas, pedidos o cartera. Te digo de dónde sale cada cifra.'], sigue: SUGERIDAS.slice(0, 4) };
  }

  // Resumen proactivo al abrir.
  function rTresCosas() {
    const C = G.compras;
    const crit = C ? G.productos.filter(p => C.ref(p.sku)).map(p => ({ r: p, s: { q: proyectar(p, 30).quiebre } })).filter(x => x.s.q != null).sort((a, b) => a.s.q - b.s.q)[0] : null;
    const dc = G.clientes.find(c => c.nombre === 'Distrimascotas del Caribe');
    const sc = G.sinCobertura;
    const cosa = (n, titulo, cifra, sub, viz, q) => `<article class="cop-cosa"><span class="cop-cosa-n">${n}</span><h4>${titulo}</h4><div class="cop-cosa-viz">${viz}</div><b class="cop-cosa-c">${cifra}</b><p>${sub}</p><button class="cop-cosa-a" data-q="${G.esc(q)}">Pregúntale más</button></article>`;
    let uno;
    if (crit) {
      const p = productoDe(crit.r.sku), pr = proyectar(p, 30), sig = C.llegadas(p.sku).find(l => l.d > crit.s.q);
      uno = cosa(1, 'Un producto se queda sin inventario', `${G.n(Math.floor(stockDe(p) / p.ventaDia))} días`,
        `${G.esc(nombreProd(p))} se agota el ${diaSemana(G.masDias(crit.s.q))} ${G.masDias(crit.s.q).getDate()}${sig ? ` y la próxima llegada es el ${G.fecha(G.masDias(sig.d))}: ${pr.vacio.length} días sin producto` : ''}.`, foto(p, 'cop-foto-cosa'), `¿Cuándo llega ${nombreProd(p)}?`);
    } else {
      uno = cosa(1, 'Inventario', 'Sin alertas', C ? 'Ninguna referencia se agota en los próximos 30 días.' : 'No tengo el dato de compras en camino en este momento.', '', '¿Cuánto Br For Cat Vet Urinary 3 kg tenemos disponible?');
    }
    const tools = [];
    if (crit) tools.push(CALC('revisión de cobertura de las 23 referencias con las compras en camino', 120, 23), T('stock_producto', `codigos: ["${crit.r.sku}"]`, 'vivo', 380, 1), T('compras_en_transito', `codigo: "${crit.r.sku}"`, 'cache', 14, C.llegadas(crit.r.sku).length, 'hace 8 min'));
    tools.push(T('cartera_vencida', 'edad_min: 61, top: 5', 'noche', 70, 5));
    return {
      tools,
      texto: [`Buenos días, Carolina. Revisé SAP antes de que llegaras. <b>Tres cosas que debes saber hoy:</b>`],
      tarjetas: `<div class="cop-tres">
        ${uno}
        ${cosa(2, 'Un distribuidor acumula cartera vieja', G.mill(dc.cartera[3]), `${G.esc(dc.nombre)} tiene ${G.mill(dc.cartera[3])} a más de 60 días y ${G.mill(dc.vencido)} vencidos en total.`, columnasEdades(dc), `¿Qué facturas tiene vencidas ${dc.nombre}?`)}
        ${cosa(3, 'Una oportunidad por confirmar en Cali', `${G.mill(sc.potencial)} al mes`, `${G.esc(sc.nota || 'En el sitio de Gesto Agro no figura distribuidor en Cali.')} El potencial es un supuesto de la demo.`, mapaMini(Object.fromEntries(G.regiones.map(r => [r.id, r.ventas])), { titulo: 'Regiones con distribuidor y el Valle del Cauca sin distribuidor registrado' }).replace('class="cop-mapa"', 'class="cop-mapa cop-mapa-cosa"'), '¿Qué tan grande es la oportunidad en Cali?')}
      </div>`,
      nota: 'Preparado a las 6:00 a. m. con el cálculo de anoche. El inventario se confirmó en vivo a las 11:20 a. m.',
      plegar: true,
    };
  }

  const SUGERIDAS = [
    '¿Cuánto Br For Cat Vet Urinary 3 kg tenemos disponible?',
    '¿A cómo le vendemos el Tommy Dog 25 kg a una veterinaria?',
    '¿Cómo van las ventas de Arena Fofi Cat?',
    '¿Qué clientes tienen cartera vencida a más de 60 días?',
    '¿Qué pedidos abiertos tiene D1?',
    '¿Qué producto vence en los próximos 60 días?',
  ];

  // Intención → respuesta. La memoria (último producto o cliente) solo se usa en seguimientos explícitos ("¿y a cómo…?").
  function responder(q, memoria) {
    const n = norm(q);
    if (!n) return null;
    const cliente = detectarCliente(q);
    if (ESCRITURA.test(n)) return rSoloLectura(cliente);
    if (/^(hola|buenas|buenos dias|buenas tardes|que tal|gracias)\b/.test(n) && n.length < 30) return rSaludo();
    if (/(tres cosas|que debo saber|resumen del dia|novedades)/.test(n)) return rTresCosas();
    const marca = detectarMarca(q);
    const res = resolverProducto(q, marca);
    const raras = desconocidas(q);
    const seguimiento = (/^y\b/.test(n) || /\b(se lo|se la|ese producto|esa referencia|el mismo|la misma)\b/.test(n)) && !marca && !res && !raras.length;
    const prodUnico = res && res.p ? res.p : null;
    const producto = prodUnico || (seguimiento ? memoria.producto : null);
    const sobreProducto = (plantilla, f) => {
      if (producto && !(raras.length && !(res && res.puntaje > 0))) return f(producto);
      if (res && res.opciones) return rAclarar(res, plantilla);
      if (raras.length) return rProductoNoEncontrado(raras, q);
      return null;
    };

    if (/(vence|vencimiento|\blotes?\b|caduc)/.test(n)) return rLotes();
    if (/\b(cali|valle)\b/.test(n)) return rCali();
    if (/(precio|cuesta|vale |a como|lista de precio|vendemos|le vendemos)/.test(n)) {
      const cli = cliente || (seguimiento ? memoria.cliente : null);
      const lista = cliente ? (LISTA_DE_CANAL[cliente.canal] || 'Distribuidores') : /distribuidor/.test(n) ? 'Distribuidores' : /cadena/.test(n) ? 'Cadenas' : /tienda/.test(n) ? 'Tiendas especializadas' : /publico|consumidor|cliente final/.test(n) ? 'Precio al público sugerido' : 'Veterinarias';
      return sobreProducto(p => `¿A cómo le vendemos ${nombreProd(p)} a una veterinaria?`, p => rPrecio(p, lista, cliente || null)) || (cli && memoria.producto ? rPrecio(memoria.producto, LISTA_DE_CANAL[cli.canal] || lista, cli) : rSinGuion());
    }
    if (/(llega|llegada|transito|importacion|contenedor|orden de compra|cuando entra)/.test(n)) {
      return sobreProducto(p => `¿Cuándo llega ${nombreProd(p)}?`, rTransito) || rSinGuion();
    }
    if (/(cartera|debe|deben|vencid|cobrar|factura|mora|deuda)/.test(n)) {
      if (cliente) return rCarteraCliente(cliente);
      if (seguimiento && memoria.cliente) return rCarteraCliente(memoria.cliente);
      if (raras.length) return rClienteNoEncontrado(raras, q);
      return rCarteraVencida();
    }
    if (/(pedido|despach|ordenes|orden de)/.test(n)) {
      if (cliente) return rPedidosCliente(cliente);
      if (raras.length || /\bcliente\b/.test(n)) return rClienteNoEncontrado(raras, q);
      return rPedidosHoy();
    }
    if (/\b(ventas?|vend\w*|como va|como van|crec\w*|region\w*|donde)\b/.test(n)) {
      if (raras.length && !(res && res.puntaje > 0)) return rProductoNoEncontrado(raras, q);
      if (marca) return rVentasMarca(marca);
      if (prodUnico) return rVentasMarca(G.marca(prodUnico.marca));
      return rVentasPais();
    }
    if (/(stock|inventario|disponible|hay de|quedan|tenemos|cuanto|existencia)/.test(n)) {
      if (marca && res && !res.p && !res.puntaje && res.incompatible == null && !raras.length) return rInventarioMarca(marca);
      return sobreProducto(p => `¿Cuánto ${nombreProd(p)} tenemos disponible?`, rStock) || (marca ? rInventarioMarca(marca) : rSinGuion());
    }
    if (raras.length) return medidaKg(q) != null ? rProductoNoEncontrado(raras, q) : rSinGuion();
    if (prodUnico) return rStock(prodUnico);
    if (res && res.opciones) return rAclarar(res, p => `¿Cuánto ${nombreProd(p)} tenemos disponible?`);
    if (marca) return rVentasMarca(marca);
    if (cliente) return rCarteraCliente(cliente);
    return rSinGuion();
  }
  // ---------------------------------------------------------------------------------------------------------------
  // Estilos
  // ---------------------------------------------------------------------------------------------------------------
  const TOOLS = ['buscar_producto', 'stock_producto', 'inventario_marca', 'lotes_por_vencer', 'compras_en_transito', 'precio_producto', 'buscar_cliente', 'resumen_cliente', 'cartera_cliente', 'cartera_vencida', 'estado_pedido', 'pedidos_abiertos', 'ventas_periodo', 'ranking'];
  const ORIGEN = { vivo: ['SAP en vivo', 'ac'], cache: ['Caché', ''], noche: ['Cálculo de anoche', ''], calc: ['Plataforma', 'calc'] };

  G.estilo(ID, `
    .cop{height:100%;display:grid;grid-template-columns:minmax(0,1fr) clamp(280px,24cqi,330px);gap:16px;min-height:540px}
    .cop-main{display:flex;flex-direction:column;min-height:0;background:var(--panel);border:1px solid var(--linea);border-radius:14px;overflow:hidden}
    .cop-cab{display:flex;align-items:center;gap:12px;padding:14px 22px;border-bottom:1px solid var(--linea);flex:none}
    .cop-cab h2{font-size:17px}
    .cop-cab p{font-size:12.5px;color:var(--tinta-2)}
    .cop-cab .chip{margin-left:auto}
    .cop-hilo{flex:1;overflow:auto;padding:22px 22px 8px;scroll-behavior:smooth;min-height:0}
    .cop-col{max-width:880px;margin:0 auto;display:grid;gap:22px}
    .cop-yo{justify-self:end;max-width:min(560px,85%);background:var(--verde-claro);color:var(--tinta);padding:10px 15px;border-radius:14px 14px 4px 14px;font-size:14.5px;animation:cop-entra .3s ease-out}
    .cop-ia{display:grid;grid-template-columns:30px minmax(0,1fr);gap:12px;animation:cop-entra .3s ease-out}
    .cop-ia-av{width:30px;height:30px}
    .cop-ia-c{display:grid;gap:12px;min-width:0}
    .cop-ia-quien{font-size:12.5px;color:var(--tinta-3);display:flex;gap:8px;align-items:center;margin-top:5px}
    .cop-ia-quien b{color:var(--tinta);font-weight:600}
    .cop-texto{font-size:14.5px;line-height:1.6;display:grid;gap:8px;max-width:72ch}
    .cop-texto b{font-weight:600}
    .cop-cursor{display:inline-block;width:7px;height:15px;background:var(--verde);border-radius:2px;vertical-align:-2px;margin-left:2px;animation:cop-parpadeo .9s steps(2) infinite}
    @keyframes cop-parpadeo{50%{opacity:0}}
    @keyframes cop-entra{from{opacity:0;transform:translateY(6px)}}
    .cop-nota{font-size:12px;color:var(--tinta-3)}

    .cop-traza{border:1px solid var(--linea);border-radius:11px;background:var(--hundido);font-size:12.5px;overflow:hidden}
    .cop-traza summary{list-style:none;display:flex;align-items:center;gap:8px;padding:8px 12px;cursor:pointer;color:var(--tinta-2);user-select:none}
    .cop-traza summary::-webkit-details-marker{display:none}
    .cop-traza summary::after{content:'';width:7px;height:7px;border-right:1.5px solid currentColor;border-bottom:1.5px solid currentColor;transform:rotate(45deg);margin:-3px 4px 0 auto;transition:transform .2s}
    .cop-traza[open] summary::after{transform:rotate(-135deg);margin-top:3px}
    .cop-traza summary b{color:var(--tinta);font-weight:600}
    .cop-traza ol{list-style:none;margin:0;padding:0 12px 9px;display:grid;gap:5px}
    .cop-tool{display:grid;grid-template-columns:16px minmax(0,1fr) auto;gap:4px 9px;align-items:center;padding:6px 0;border-top:1px dashed var(--linea-2)}
    .cop-tool:first-child{border-top:0}
    .cop-tool-i{width:16px;height:16px;display:grid;place-items:center;color:var(--ok)}
    .cop-tool-i .girando{width:12px;height:12px;color:var(--tinta-3)}
    .cop-tool-n{display:flex;align-items:baseline;gap:8px;min-width:0}
    .cop-tool-n code{flex:none;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px;color:var(--tinta);font-weight:600}
    .cop-tool-n small{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11px;color:var(--tinta-3);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;flex:1}
    .cop-tool-m{display:flex;gap:8px;align-items:center;white-space:nowrap;color:var(--tinta-3);font-variant-numeric:tabular-nums}
    .cop-tool-m .chip{font-size:11px;padding:1px 8px}
    .cop-tool.espera .cop-tool-m{visibility:hidden}
    .cop-tool-n em{flex:none;font-style:normal;font-size:12px;font-weight:600;color:var(--tinta-2)}
    .cop-tool.calc .cop-tool-i{color:var(--tinta-3)}
    .cop-tool-m .chip.calc{background:#fff;box-shadow:inset 0 0 0 1px var(--linea-2);color:var(--tinta-2)}
    .cop-decide{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1.2fr);gap:12px;align-items:center;border:1px solid var(--verde-claro);background:var(--verde-suave);border-radius:12px;padding:11px 14px;animation:cop-entra .45s .15s cubic-bezier(.2,.7,.2,1) both}
    .cop-decide span{display:block;font-size:11.5px;font-weight:600;color:var(--tinta-2);margin-bottom:2px}
    .cop-decide p{font-size:13.2px;line-height:1.45}
    .cop-decide>div:last-child p{font-weight:600;color:var(--verde)}
    .cop-decide i{font-style:normal;color:var(--verde);font-size:18px}
    .cop-opciones{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:8px}
    .cop-opcion{display:flex!important;align-items:center;gap:10px;border:1px solid var(--linea-2)!important;border-radius:10px;padding:8px 10px!important;background:#fff;text-align:left}
    .cop-opcion:hover{border-color:var(--verde)!important;background:var(--verde-suave)!important}
    .cop-opcion b{display:block;font-size:13px;font-weight:600}
    .cop-opcion small{font-size:11px;color:var(--tinta-3)}
    @container (max-width:760px){.cop-decide{grid-template-columns:1fr}.cop-decide i{display:none}}

    .cop-tarj{border:1px solid var(--linea);border-radius:12px;padding:14px 16px;background:#fff;min-width:0;animation:cop-entra .45s cubic-bezier(.2,.7,.2,1) both}
    .cop-tarj header{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px}
    .cop-tarj h4{font-size:13.5px;font-weight:600}
    .cop-tarj h5{font-size:12.5px;font-weight:600;color:var(--tinta-2);margin:14px 0 4px}
    .cop-dos{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:12px}
    .cop-dos>.cop-tarj:nth-child(2){animation-delay:.1s}
    .cop-tarjetas{display:grid;gap:12px}
    .cop-tarjetas>.cop-tarj:nth-child(2){animation-delay:.12s}

    .cop-prod{display:grid;grid-template-columns:118px minmax(0,1fr);gap:16px;align-items:center}
    .cop-prod-peq{grid-template-columns:56px minmax(0,1fr);gap:12px;margin-top:10px}
    .cop-prod-peq .cop-foto{width:56px;height:56px}
    .cop-prod-d{display:grid;gap:3px;min-width:0}
    .cop-prod-d>b{font-size:16px;font-weight:600;letter-spacing:-.01em}
    .cop-sub{font-size:12px;color:var(--tinta-3)}
    .cop-foto{width:118px;height:118px;border-radius:12px;background:var(--hundido);display:grid;place-items:center;overflow:hidden;border:1px solid var(--linea)}
    .cop-foto img{width:100%;height:100%;object-fit:contain;padding:6px;display:block}
    .cop-foto b,.cop-foto-mini b,.cop-foto-cosa b,.cop-logo b{color:#fff;font-weight:700;font-size:13px}
    .cop-foto.mono,.cop-foto-mini.mono,.cop-foto-cosa.mono,.cop-logo.mono{background:var(--c);border-color:transparent}
    .cop-foto-mini{width:30px;height:30px;border-radius:7px;background:var(--hundido);display:inline-grid;place-items:center;overflow:hidden;flex:none;border:1px solid var(--linea)}
    .cop-foto-mini img{width:100%;height:100%;object-fit:contain;padding:2px}
    .cop-foto-mini b{font-size:9px}
    .cop-celda-prod{display:flex;align-items:center;gap:9px}
    .cop-logo{width:62px;height:30px;border-radius:7px;border:1px solid var(--linea);background:#fff;display:inline-grid;place-items:center;overflow:hidden;flex:none}
    .cop-logo img{max-width:56px;max-height:24px;object-fit:contain}
    .cop-logo b{font-size:10.5px}
    .cop-cifras{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-top:10px}
    .cop-cifras div{background:var(--hundido);border-radius:9px;padding:8px 10px;display:grid;gap:1px}
    .cop-cifras span{font-size:11.5px;color:var(--tinta-2)}
    .cop-cifras b{font-size:18px;font-weight:600;font-variant-numeric:tabular-nums;letter-spacing:-.01em}
    .cop-cifras-4{margin:0 0 12px}

    .cop-graf{position:relative;margin:24px 0 26px;border-bottom:1px solid var(--linea-2)}
    .cop-graf-caja{padding:0 64px 0 2px}
    .cop-graf svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
    .cop-graf svg{animation:cop-revela 1.2s .15s cubic-bezier(.3,.6,.2,1) both}
    .cop-graf .linea{fill:none;stroke:var(--verde);stroke-width:2.2;stroke-linejoin:round;vector-effect:non-scaling-stroke}
    .cop-graf .area{fill:var(--verde);opacity:.07}
    .cop-graf .hueco{fill:var(--mal);opacity:.1}
    @keyframes cop-revela{from{clip-path:inset(-20% 100% -20% 0)}to{clip-path:inset(-20% 0 -20% 0)}}
    .cop-g-guia{position:absolute;top:-4px;bottom:-4px;border-left:1px dashed var(--linea-2)}
    .cop-g-x{position:absolute;font-size:11px;color:var(--tinta-3);white-space:nowrap;transform:translateX(-50%)}
    .cop-g-x.abajo{top:calc(100% + 6px)}
    .cop-g-x.ini{transform:none}
    .cop-g-x.fin{transform:translateX(-100%)}
    .cop-g-x.arriba-izq{top:-19px;transform:translateX(calc(-100% - 6px));color:var(--mal-t);font-weight:600}
    .cop-g-hueco{position:absolute;top:46%;transform:translate(-50%,-50%);font-size:11.5px;font-weight:600;color:var(--mal-t);white-space:nowrap;background:rgba(255,255,255,.88);padding:1px 6px;border-radius:5px}
    .cop-g-v{position:absolute;transform:translate(6px,-135%);font-size:11.5px;font-weight:600;color:var(--tinta);white-space:nowrap}
    .cop-g-v.der{transform:translate(10px,-50%)}
    .cop-g-pt{position:absolute;width:10px;height:10px;border-radius:50%;background:var(--verde);border:2px solid #fff;box-shadow:0 0 0 1px var(--verde);transform:translate(-50%,-50%)}

    .cop-precios{display:grid;gap:6px;margin-top:14px}
    .cop-precios div{display:grid;grid-template-columns:170px minmax(0,1fr) 92px;gap:10px;align-items:center;font-size:13px;padding:5px 8px;border-radius:8px}
    .cop-precios i{display:block;height:8px;border-radius:4px;background:var(--linea-2);transform-origin:left;animation:cop-crece .8s cubic-bezier(.2,.7,.2,1) both}
    .cop-precios b{text-align:right;font-weight:600;font-variant-numeric:tabular-nums}
    .cop-precios div.on{background:var(--verde-suave);box-shadow:inset 0 0 0 1px var(--verde-claro)}
    .cop-precios div.on i{background:var(--verde)}
    .cop-precios div.on span{font-weight:600}
    @keyframes cop-crece{from{transform:scaleX(0)}}

    .cop-mapa-fila{display:grid;grid-template-columns:150px minmax(0,1fr);gap:14px;align-items:center}
    .cop-mapa{width:100%;height:auto;display:block}
    .cop-mapa path{stroke:#fff;stroke-width:.7}
    .cop-mapa path.valle{stroke:var(--alerta);stroke-width:1.1;stroke-dasharray:2 1.5}
    .cop-barras{display:grid;gap:6px}
    .cop-barras div{display:grid;grid-template-columns:96px minmax(0,1fr) 62px 32px;gap:8px;align-items:center;font-size:12px}
    .cop-barras span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .cop-barras i{display:block;height:7px;border-radius:4px;background:var(--verde);opacity:.8;transform-origin:left;animation:cop-crece .8s cubic-bezier(.2,.7,.2,1) both}
    .cop-barras b{font-weight:600;text-align:right;font-variant-numeric:tabular-nums}
    .cop-barras small{color:var(--tinta-3);text-align:right}
    .cop-barras i.raya{background:repeating-linear-gradient(90deg,var(--alerta) 0 6px,transparent 6px 9px);opacity:1}
    .cop-barras i.alerta{background:var(--alerta)}
    .cop-meta-l{display:grid;gap:7px}
    .cop-meta-l div{display:grid;grid-template-columns:118px minmax(0,1fr) 68px 38px;gap:8px;align-items:center;font-size:12.5px}
    .cop-meta-l i{display:block;height:7px;border-radius:4px;background:var(--c);transform-origin:left;animation:cop-crece .8s cubic-bezier(.2,.7,.2,1) both}
    .cop-meta-l b{text-align:right;font-weight:600;font-variant-numeric:tabular-nums}
    .cop-meta-l small{text-align:right;font-weight:600}
    .cop-marcas{display:grid;gap:8px}
    .cop-marcas div{display:grid;grid-template-columns:62px minmax(0,1fr) auto;gap:10px;align-items:center;font-size:13px}
    .cop-marcas small{margin-left:8px;font-size:11.5px;font-weight:600}
    .cop-marcas b{font-weight:600;font-variant-numeric:tabular-nums}

    .cop-tabla{overflow-x:auto;margin:0 -4px}
    .cop-tabla table{font-size:12.8px}
    .cop-tabla td{vertical-align:middle}
    .cop-tabla tr:last-child td{border-bottom:0}
    .cop-edades{display:flex;height:8px;border-radius:4px;overflow:hidden;min-width:90px;background:var(--panel-2)}
    .cop-edades i{display:block;height:100%}
    .cop-edades .e0,.cop-ley .e0{background:#B9D8C4}
    .cop-edades .e1,.cop-ley .e1{background:#EBCB7E}
    .cop-edades .e2,.cop-ley .e2{background:var(--alerta)}
    .cop-edades .e3,.cop-ley .e3{background:var(--mal)}
    .cop-edades-g .cop-edades{height:12px;border-radius:6px}
    .cop-ley{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:11.5px;color:var(--tinta-2);margin-top:8px}
    .cop-ley span{display:inline-flex;align-items:center;gap:5px}
    .cop-ley i{width:9px;height:9px;border-radius:3px}
    .cop-prog{display:block;width:80px;height:6px;border-radius:3px;background:var(--panel-2);overflow:hidden}
    .cop-prog i{display:block;height:100%;background:var(--verde);border-radius:3px}
    .cop-pasos{list-style:none;margin:14px 0 0;padding:0 0 0 18px;display:grid;gap:9px;position:relative}
    .cop-pasos::before{content:'';position:absolute;left:5px;top:6px;bottom:6px;width:2px;background:var(--linea)}
    .cop-pasos li{position:relative;display:flex;justify-content:space-between;gap:10px;font-size:13px;color:var(--tinta-2)}
    .cop-pasos li::before{content:'';position:absolute;left:-18px;top:4px;width:10px;height:10px;border-radius:50%;background:#fff;border:2px solid var(--linea-2)}
    .cop-pasos li.hecho{color:var(--tinta)}
    .cop-pasos li.hecho::before{background:var(--verde);border-color:var(--verde)}
    .cop-pasos time{color:var(--tinta-3);font-variant-numeric:tabular-nums}

    .cop-tres{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
    .cop-cosa{position:relative;border:1px solid var(--linea);border-radius:13px;padding:14px 16px 13px;background:#fff;display:grid;grid-template-rows:auto 1fr auto auto auto;gap:6px;animation:cop-entra .5s cubic-bezier(.2,.7,.2,1) both;min-width:0}
    .cop-cosa:nth-child(2){animation-delay:.12s}.cop-cosa:nth-child(3){animation-delay:.24s}
    .cop-cosa-n{position:absolute;top:13px;right:14px;width:22px;height:22px;border-radius:50%;background:var(--verde-claro);color:var(--verde);font-size:12px;font-weight:700;display:grid;place-items:center}
    .cop-cosa h4{font-size:13.5px;font-weight:600;padding-right:28px;line-height:1.3}
    .cop-cosa-viz{display:grid;place-items:center;min-height:104px}
    .cop-foto-cosa{width:104px;height:104px;border-radius:10px;display:grid;place-items:center;overflow:hidden}
    .cop-foto-cosa img{width:100%;height:100%;object-fit:contain}
    .cop-cols{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;width:100%;height:96px;align-items:end}
    .cop-cols div{display:grid;grid-template-rows:auto 1fr auto;height:100%;align-items:end;text-align:center;gap:3px}
    .cop-cols b{font-size:11px;font-weight:600;color:var(--tinta-2);font-variant-numeric:tabular-nums}
    .cop-cols i{display:block;border-radius:5px 5px 2px 2px;align-self:end;transform-origin:bottom;animation:cop-sube-col .8s .3s cubic-bezier(.2,.7,.2,1) both}
    .cop-cols span{font-size:10.5px;color:var(--tinta-3);white-space:nowrap}
    .cop-cols .e0{background:#B9D8C4}.cop-cols .e1{background:#EBCB7E}.cop-cols .e2{background:var(--alerta)}.cop-cols .e3{background:var(--mal)}
    @keyframes cop-sube-col{from{transform:scaleY(0)}}
    .cop-mapa-cosa{width:auto;height:104px}
    .cop-cosa-c{font-size:24px;font-weight:600;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
    .cop-cosa p{font-size:12.5px;color:var(--tinta-2);line-height:1.45}
    .cop-cosa-a{justify-self:start;font-size:12.5px;font-weight:600;color:var(--verde)!important;margin-top:2px}
    .cop-cosa-a:hover{text-decoration:underline}

    .cop-pie{flex:none;padding:10px 22px 16px;border-top:1px solid var(--linea);background:#fff}
    .cop-pie .cop-col{gap:10px}
    .cop-sug{display:flex;gap:7px;flex-wrap:wrap;padding:2px 1px}
    .cop-sug button{flex:none;font-size:12.5px;padding:6px 12px!important;border-radius:999px;border:1px solid var(--linea-2)!important;background:#fff;color:var(--tinta-2)!important;white-space:nowrap;transition:background .15s,border-color .15s,color .15s}
    .cop-sug button:hover{border-color:var(--verde)!important;color:var(--verde)!important;background:var(--verde-suave)!important}
    .cop-sug button:disabled{opacity:.5;pointer-events:none}
    .cop-in{display:flex;gap:8px;align-items:center;background:var(--hundido);border:1px solid var(--linea-2);border-radius:13px;padding:5px 5px 5px 14px;transition:border-color .15s,box-shadow .15s}
    .cop-in:focus-within{border-color:var(--verde);box-shadow:0 0 0 3px var(--verde-claro)}
    .cop-in input{flex:1;border:0!important;background:transparent!important;padding:9px 0!important;font-size:14.5px;outline:none!important}
    .cop-in .btn{padding:9px 16px!important}
    .cop-in .btn:disabled{filter:grayscale(.6) opacity(.6);cursor:default}
    .cop-aviso{font-size:11.5px;color:var(--tinta-3);text-align:center}

    .cop-lado{display:flex;flex-direction:column;gap:12px;min-height:0;overflow:auto}
    .cop-lado .panel{padding:13px 15px}
    .cop-lado h3{font-size:14px;margin-bottom:3px}
    .cop-lado h3+.cop-hoy{margin-top:10px}
    .cop-lado .sub{font-size:12px;color:var(--tinta-2);margin-bottom:10px}
    .cop-flujo{list-style:none;margin:0;padding:0;position:relative;display:grid;gap:9px}
    .cop-flujo::before{content:'';position:absolute;left:9px;top:12px;bottom:14px;width:2px;background:var(--linea)}
    .cop-nodo{position:relative;padding-left:28px;display:grid;gap:1px;transition:color .2s}
    .cop-nodo::before{content:'';position:absolute;left:3px;top:3px;width:10px;height:10px;border-radius:50%;background:#fff;border:2px solid var(--linea-2);transition:all .25s}
    .cop-nodo b{font-size:13px;font-weight:600}
    .cop-nodo span{font-size:11.5px;color:var(--tinta-3);line-height:1.35}
    .cop-nodo.on::before{background:var(--verde);border-color:var(--verde);box-shadow:0 0 0 4px var(--verde-claro)}
    .cop-nodo.cache{margin-left:22px;padding:7px 10px 7px 28px;border:1px dashed var(--linea-2);border-radius:9px;background:var(--hundido)}
    .cop-nodo.cache::before{left:9px;top:10px}
    .cop-nodo.cache::after{content:'';position:absolute;left:-14px;top:-12px;width:14px;height:24px;border-left:2px solid var(--linea);border-bottom:2px solid var(--linea);border-bottom-left-radius:8px}
    .cop-nodo.cache.on{border-color:var(--verde);background:var(--verde-suave)}
    .cop-pulso{position:absolute;left:5px;top:0;width:10px;height:10px;border-radius:50%;background:var(--verde);box-shadow:0 0 0 3px rgba(31,107,67,.18);opacity:0;pointer-events:none;z-index:2}
    .cop-guardia{display:flex;gap:6px;flex-wrap:wrap;margin-top:5px}
    .cop-guardia em{font-style:normal;font-size:11px;padding:1px 7px;border-radius:999px;background:var(--panel-2);color:var(--tinta-2);font-variant-numeric:tabular-nums}
    .cop-guardia em.on{background:var(--verde-claro);color:var(--verde)}
    .cop-hoy{display:grid;grid-template-columns:1fr 1fr;gap:8px}
    .cop-hoy div{background:var(--hundido);border-radius:9px;padding:6px 10px;display:grid;gap:0}
    .cop-hoy div span{font-size:11px;color:var(--tinta-2);line-height:1.3}
    .cop-hoy div b{font-size:16px;font-weight:600;font-variant-numeric:tabular-nums;letter-spacing:-.01em}
    .cop-hoy b.sube{animation:cop-sube .6s ease-out}
    @keyframes cop-sube{0%{color:var(--verde);transform:translateY(-2px)}}
    .cop-carga{grid-column:1/-1;display:grid;grid-template-columns:auto auto 1fr;align-items:center;gap:10px;font-size:11.5px;color:var(--tinta-2);margin:2px 2px 0}
    .cop-carga b{font-size:12px!important;color:var(--ok-t)}
    .cop-carga .prog{display:block}
    .cop-tools{display:flex;flex-wrap:wrap;gap:5px}
    .cop-tools code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:10.5px;padding:1px 6px;border-radius:6px;background:var(--panel-2);color:var(--tinta-2);transition:background .25s,color .25s}
    .cop-tools code.usada{background:var(--verde);color:#fff}
    .cop-tools code.antes{background:var(--verde-claro);color:var(--verde)}

    @container (max-width:1180px){.cop{grid-template-columns:minmax(0,1fr) 270px}.cop-dos{grid-template-columns:1fr}.cop-precios div{grid-template-columns:140px minmax(0,1fr) 84px}}
    @container (max-width:980px){.cop{grid-template-columns:minmax(0,1fr);height:auto}.cop-main{height:calc(100dvh - 180px);min-height:540px}.cop-lado{overflow:visible}.cop-tres{grid-template-columns:1fr}
      .cop-cab svg{flex:none}.cop-pie .cop-col{grid-template-columns:minmax(0,1fr)}.cop-sug{flex-wrap:nowrap;overflow-x:auto}.cop-in input{min-width:0}}
    @container (max-width:640px){.cop-cab{flex-wrap:wrap;padding:12px 16px}.cop-cab>div{flex:1 1 0;min-width:180px}.cop-cab .chip{margin-left:0}.cop-hilo,.cop-pie{padding-left:14px;padding-right:14px}.cop-decide{grid-template-columns:minmax(0,1fr)}.cop-tool-m{grid-column:2/-1;flex-wrap:wrap;gap:2px 8px}.cop-tool-n{grid-column:2/-1}}
    @media (prefers-reduced-motion:reduce){.cop-cursor{animation:none}}
  `);

  // ---------------------------------------------------------------------------------------------------------------
  // Registro
  // ---------------------------------------------------------------------------------------------------------------
  G.registrar(ID, {
    html: () => `<div class="cop">
      <section class="cop-main" aria-label="Conversación con Gesto">
        <header class="cop-cab">${G.logo ? G.logo(30) : ''}<div><h2 data-foco tabindex="-1" aria-level="1">Pregúntale a Gesto</h2><p>Responde con datos de SAP Business One a través del conector MCP. Solo lectura.</p></div><span class="chip ac"><i class="punto"></i>Conectado a SAP</span></header>
        <div class="cop-hilo" data-hilo aria-live="polite"><div class="cop-col" data-col></div></div>
        <div class="cop-pie"><div class="cop-col">
          <div class="cop-sug" data-sug role="group" aria-label="Preguntas sugeridas"></div>
          <form class="cop-in" data-form><label class="sr" for="cop-q" style="position:absolute;left:-9999px">Pregunta</label><input id="cop-q" data-q-in autocomplete="off" maxlength="200" placeholder="Pregunta por inventario, precios, ventas, pedidos o cartera"><button class="btn" data-enviar>Preguntar</button></form>
          <p class="cop-aviso">Demostración con datos de operación inventados sobre el portafolio real. Cada respuesta dice qué consultó y qué tan reciente es el dato.</p>
        </div></div>
      </section>
      <aside class="cop-lado" aria-label="Cómo trabaja el conector">
        <section class="panel"><h3>Cómo llega tu pregunta a SAP</h3><p class="sub">Así se protege SAP: nadie consulta directo.</p>
          <ol class="cop-flujo" data-flujo><span class="cop-pulso" data-pulso></span>
            <li class="cop-nodo" data-n="pregunta"><b>Tu pregunta</b><span>En español, desde aquí o desde Claude</span></li>
            <li class="cop-nodo" data-n="conector"><b>Conector MCP de Gesto</b><span>14 herramientas curadas. Sin SQL libre.</span></li>
            <li class="cop-nodo" data-n="guardia"><b>Guardia</b><span>Máximo 2 consultas a SAP a la vez, límite por usuario y freno si SAP se pone lento</span><div class="cop-guardia"><em data-cola>Cola 0 de 2</em><em>Freno apagado</em></div></li>
            <li class="cop-nodo cache" data-n="cache"><b>Caché y cálculo de anoche</b><span>Lo repetido no vuelve a SAP</span></li>
            <li class="cop-nodo" data-n="sap"><b>SAP Business One</b><span>Service Layer, una sola sesión, solo lectura</span></li>
          </ol></section>
        <section class="panel"><h3>Hoy, entre los 10 usuarios</h3>
          <div class="cop-hoy"><div><span>Respuestas</span><b data-c="resp">1.284</b></div><div><span>Llegaron a SAP</span><b data-c="sap">372</b></div><div><span>Desde caché</span><b data-c="pct">71 %</b></div><div><span>SAP responde en</span><b data-c="ms">0,38 s</b></div>
            <p class="cop-carga"><span>Carga sobre SAP</span><b>Baja</b><span class="prog"><i style="width:14%"></i></span></p></div></section>
        <section class="panel"><h3>Herramientas del conector</h3><p class="sub">En verde, las que usó la última respuesta.</p>
          <div class="cop-tools" data-tools>${TOOLS.map(t => `<code data-t="${t}">${t}</code>`).join('')}</div></section>
      </aside></div>`,

    montar(root, ctx) {
      let vivo = true;
      ctx.alSalir(() => { vivo = false; });
      const reducir = G.reducir;
      const timers = new Set(), anims = new Set();
      const esperar = ms => new Promise(ok => { if (!vivo) return; const id = setTimeout(() => { timers.delete(id); ok(); }, reducir ? Math.min(ms, 60) : ms); timers.add(id); });
      ctx.alSalir(() => { timers.forEach(clearTimeout); anims.forEach(a => a.cancel()); });

      const hilo = G.$('[data-hilo]', root), col = G.$('[data-col]', root), sug = G.$('[data-sug]', root);
      const form = G.$('[data-form]', root), entrada = G.$('[data-q-in]', root), enviar = G.$('[data-enviar]', root);
      const memoria = { producto: null, marca: null, cliente: null };
      const cont = { resp: 1284, sap: 372, cache: 912 };
      let ocupado = false;

      // Imágenes que no cargan: monograma con el color de la marca.
      root.addEventListener('error', e => {
        const img = e.target;
        if (!(img instanceof HTMLImageElement)) return;
        const caja = img.parentElement; caja.classList.add('mono'); caja.innerHTML = `<b>${G.esc(img.dataset.ini || '')}</b>`;
      }, true);

      const cercaDelFinal = () => hilo.scrollHeight - hilo.scrollTop - hilo.clientHeight < 140;
      // Una sola vez por cuadro: cada lectura de scrollHeight obliga a maquetar el hilo completo.
      let bajada = 0;
      const bajar = (forzar) => { if (!bajada && (forzar || cercaDelFinal())) bajada = requestAnimationFrame(() => { bajada = 0; hilo.scrollTop = hilo.scrollHeight; }); };

      const ponerSugeridas = lista => {
        sug.innerHTML = lista.filter(Boolean).slice(0, 6).map(q => `<button type="button" data-q="${G.esc(q)}">${G.esc(q)}</button>`).join('');
      };
      const bloquear = b => {
        ocupado = b; enviar.disabled = b; entrada.placeholder = b ? 'Gesto está consultando SAP' : 'Pregunta por inventario, precios, ventas, pedidos o cartera';
        G.$$('button', sug).forEach(x => { x.disabled = b; });
        hilo.setAttribute('aria-busy', b); // se escribe palabra por palabra: el lector de pantalla espera a que termine
      };

      // ---- panel "cómo llega a SAP" ----
      const pulso = G.$('[data-pulso]', root), flujo = G.$('[data-flujo]', root);
      const nodo = n => G.$(`[data-n="${n}"]`, flujo);
      const centro = n => { const el = nodo(n); return { x: n === 'cache' ? 31 : 8, y: el.offsetTop + (n === 'cache' ? 12 : 5) }; };
      const encender = (ns) => G.$$('.cop-nodo', flujo).forEach(el => el.classList.toggle('on', ns.includes(el.dataset.n)));
      async function viajar(ruta, ms) {
        if (!vivo || !G.$('.cop-lado', root).offsetParent) return;
        const puntos = ruta.map(centro);
        encender([ruta[0]]);
        if (reducir) { encender(ruta); return; }
        const frames = puntos.map((p, i) => ({ transform: `translate(${p.x - 5}px,${p.y}px)`, opacity: i === 0 ? 0.4 : 1, offset: i / (puntos.length - 1) }));
        const a = pulso.animate(frames, { duration: Math.max(ms, 380), easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' });
        anims.add(a);
        const pasos = ruta.slice(1).map((n, i) => esperar(Math.max(ms, 380) * (i + 1) / (ruta.length - 1)).then(() => { if (vivo) nodo(n).classList.add('on'); }));
        await Promise.all(pasos);
        anims.delete(a);
        if (vivo) pulso.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250, fill: 'forwards' });
      }
      const marcarTools = usadas => {
        G.$$('[data-t]', root).forEach(el => {
          if (el.classList.contains('usada')) { el.classList.remove('usada'); el.classList.add('antes'); }
          if (usadas.includes(el.dataset.t)) { el.classList.remove('antes'); el.classList.add('usada'); }
        });
      };
      const contar = (clave, valor) => {
        const el = G.$(`[data-c="${clave}"]`, root); if (!el) return;
        el.textContent = valor; el.classList.remove('sube'); void el.offsetWidth; el.classList.add('sube');
      };

      // ---- escritura en streaming ----
      async function escribir(el, html) {
        if (reducir) { el.innerHTML = html; return; }
        const partes = html.split(/(<[^>]+>)/).filter(Boolean);
        let buf = '';
        for (const p of partes) {
          if (p[0] === '<') { buf += p; continue; }
          const palabras = p.split(/(\s+)/);
          for (let i = 0; i < palabras.length; i += 2) {
            if (!vivo) return;
            buf += palabras[i] + (palabras[i + 1] || '');
            el.innerHTML = buf + '<span class="cop-cursor" aria-hidden="true"></span>';
            bajar();
            await esperar(14 + Math.random() * 22);
          }
        }
        el.innerHTML = buf;
      }

      // ---- un turno completo ----
      async function turno(pregunta, resp, { sinPregunta = false } = {}) {
        if (ocupado || !vivo) return;
        bloquear(true);
        if (!sinPregunta) { col.insertAdjacentHTML('beforeend', `<div class="cop-yo">${G.esc(pregunta)}</div>`); bajar(true); }
        const msg = document.createElement('div');
        msg.className = 'cop-ia';
        msg.innerHTML = `<span class="cop-ia-av">${G.logo ? G.logo(30) : ''}</span><div class="cop-ia-c"><div class="cop-ia-quien"><b>Gesto</b><span>${horaSesion()}</span></div></div>`;
        col.appendChild(msg);
        const cuerpo = G.$('.cop-ia-c', msg);
        bajar(true);

        // traza de tools
        const tools = resp.tools || [];
        if (tools.length) {
          const tot = tools.reduce((s, t) => s + t.ms, 0);
          const det = document.createElement('details');
          det.className = 'cop-traza'; det.open = true;
          det.innerHTML = `<summary><span class="girando" aria-hidden="true"></span><span data-sum>Consultando el conector de Gesto</span></summary><ol>${tools.map(t => {
            const [et, cl] = ORIGEN[t.origen];
            return `<li class="cop-tool espera${t.calc ? ' calc' : ''}"><span class="cop-tool-i"><span class="girando" aria-hidden="true"></span></span><span class="cop-tool-n">${t.calc ? `<em>${t.n}</em>` : `<code>${t.n}</code>`}<small>${G.esc(t.args)}</small></span>
              <span class="cop-tool-m"><span class="chip ${cl}">${et}${t.edad ? ', ' + t.edad : t.origen === 'noche' ? ', 2:00 a. m.' : ''}</span>${segs(t.ms)} · ${G.n(t.filas)} ${t.filas === 1 ? 'fila' : 'filas'}</span></li>`;
          }).join('')}</ol>`;
          cuerpo.appendChild(det);
          bajar(true);
          const filas = G.$$('.cop-tool', det);
          for (let i = 0; i < tools.length; i++) {
            const t = tools[i];
            const ruta = t.calc ? ['pregunta', 'cache'] : t.origen === 'vivo' ? ['pregunta', 'conector', 'guardia', 'sap'] : ['pregunta', 'conector', 'guardia', 'cache'];
            if (t.origen === 'vivo') G.$('[data-cola]', root).textContent = 'Cola 1 de 2', G.$('[data-cola]', root).classList.add('on');
            const visible = Math.max(t.ms * 1.3, t.origen === 'vivo' ? 520 : 300);
            await Promise.all([viajar(ruta, visible), esperar(visible)]);
            if (!vivo) return;
            G.$('[data-cola]', root).textContent = 'Cola 0 de 2'; G.$('[data-cola]', root).classList.remove('on');
            filas[i].classList.remove('espera');
            G.$('.cop-tool-i', filas[i]).innerHTML = '<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5 6.5 12 13 4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
            if (t.origen === 'vivo') { cont.sap++; contar('sap', G.n(cont.sap)); } else if (!t.calc) cont.cache++;
          }
          G.$('summary .girando', det)?.remove();
          const mcp = tools.filter(t => !t.calc), calcs = tools.length - mcp.length;
          G.$('[data-sum]', det).innerHTML = `${mcp.length ? `Consultó <b>${mcp.length} ${mcp.length === 1 ? 'herramienta' : 'herramientas'}</b> del conector` : 'No consultó el conector'}${calcs ? ` y ${calcs === 1 ? 'un cálculo' : calcs + ' cálculos'} de la plataforma` : ''} en ${segs(tot)} · ${mcp.some(t => t.origen === 'vivo') ? 'incluye SAP en vivo' : 'sin tocar SAP'}`;
          marcarTools(mcp.map(t => t.n));
          encender([]);
        } else {
          await esperar(450);
          marcarTools([]);
        }
        if (!vivo) return;

        // texto en streaming
        const txt = document.createElement('div'); txt.className = 'cop-texto'; cuerpo.appendChild(txt);
        for (const parrafo of resp.texto) {
          const p = document.createElement('p'); txt.appendChild(p);
          await escribir(p, parrafo);
          if (!vivo) return;
        }
        if (resp.tarjetas) {
          await esperar(120);
          const t = document.createElement('div'); t.className = 'cop-tarjetas'; t.innerHTML = resp.tarjetas; cuerpo.appendChild(t);
        }
        if (resp.decision) cuerpo.insertAdjacentHTML('beforeend', `<div class="cop-decide"><div><span>Situación</span><p>${resp.decision.situacion}</p></div><i aria-hidden="true">→</i><div><span>Decisión sugerida</span><p>${resp.decision.decision}</p></div></div>`);
        if (resp.nota) cuerpo.insertAdjacentHTML('beforeend', `<p class="cop-nota">${resp.nota}</p>`);
        if (resp.plegar) { const d = G.$('.cop-traza', cuerpo); if (d) d.open = false; }
        bajar(true);
        cont.resp++; contar('resp', G.n(cont.resp));
        contar('pct', G.pct(cont.cache / (cont.cache + cont.sap) * 100, 0));
        if (resp.ctx) Object.assign(memoria, resp.ctx);
        ponerSugeridas(resp.sigue && resp.sigue.length ? resp.sigue : SUGERIDAS);
        bloquear(false);
      }

      const preguntar = q => {
        q = String(q || '').trim().slice(0, 200);
        if (!q || ocupado) return;
        turno(q, responder(q, memoria) || rSinGuion(q));
      };
      root.addEventListener('click', e => {
        const b = e.target.closest('[data-q]');
        if (b) { preguntar(b.dataset.q); }
      });
      form.addEventListener('submit', e => {
        e.preventDefault();
        if (ocupado) return;
        const q = entrada.value; entrada.value = '';
        preguntar(q);
      });

      // Al abrir: resumen proactivo.
      ponerSugeridas(SUGERIDAS);
      turno('', rTresCosas(), { sinPregunta: true });
    },
  });
})();
