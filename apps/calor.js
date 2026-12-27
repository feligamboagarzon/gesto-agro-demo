//# allFunctionsCalledOnLoad
// Mercadeo y marcas › Marcas por región.
// Mapa de calor de las 12 marcas en las 9 regiones, un mini mapa real de Colombia por marca (d3.geoPath sobre
// Gesto.geo.colombia) y hallazgos calculados sobre los datos de la demo. Al pasar el mouse por una región, se resalta a la vez en la
// matriz y en los doce mapas. Los datos del área los arma apps/marcas.js (Gesto.mercadeo).
(() => {
  'use strict';
  const G = window.Gesto;

  const MET = {
    ventas: { n: 'Ventas', nota: 'Millones de pesos, últimos 30 días.', bajo: 'Menos', alto: 'Más', esc: ['#E2EDE5', '#1F6B43'] },
    crece: { n: 'Crecimiento', nota: 'Frente a los mismos 30 días del año pasado.', bajo: 'Cae', alto: 'Crece', esc: ['#D2463C', '#F2F5F2', '#1F7A4A'] },
    part: { n: 'Participación', nota: 'Cuánto pesa la marca en lo que vende la región, frente a su peso en el país.', bajo: 'Pesa menos que en el país', alto: 'Pesa más', esc: ['#C98A0E', '#F2F5F2', '#1F6B43'] },
  };
  const VALLE = 'Valle del Cauca';

  // Reglas de resaltado sincronizado: el contenedor lleva data-hr (región) y data-hm (marca); cada celda, encabezado y
  // departamento lleva data-r y data-m. Así un solo cambio de atributo resalta la matriz y los doce mapas a la vez.
  const reglas = () => {
    const R = G.regiones.map(r => r.id), M = G.marcas.map((_, i) => i);
    return [
      `.mc[data-hr]:not([data-hr="valle"]) :is(.mc-c,.mc-rh,.mc-tr){opacity:.3}`,
      ...R.map(r => `.mc[data-hr="${r}"] :is(.mc-c,.mc-rh,.mc-tr)[data-r="${r}"]{opacity:1}`),
      `.mc[data-hr] .mc-mapa path.dep{opacity:.36}`,
      ...[...R, 'valle'].map(r => `.mc[data-hr="${r}"] .mc-mapa path.dep[data-r="${r}"]{opacity:1}`),
      ...R.map(r => `.mc[data-hr="${r}"] .mc-rh[data-r="${r}"]{color:var(--tinta);font-weight:600;box-shadow:inset 0 -2px 0 var(--verde)}`),
      `.mc[data-hm] :is(.mc-c,.mc-mh,.mc-t){opacity:.3}`,
      ...M.map(i => `.mc[data-hm="${i}"] :is(.mc-c,.mc-mh,.mc-t)[data-m="${i}"]{opacity:1}`),
      ...M.map(i => `.mc[data-hm="${i}"] .mc-mh[data-m="${i}"]{font-weight:600;color:var(--tinta)}`),
      `.mc[data-hm] .mc-mapa{opacity:.5}`,
      ...M.map(i => `.mc[data-hm="${i}"] .mc-mapa[data-m="${i}"]{opacity:1;border-color:var(--verde);box-shadow:0 0 0 3px rgba(31,107,67,.12)}`),
      ...M.flatMap(i => R.map(r => `.mc[data-hm="${i}"][data-hr="${r}"] .mc-c[data-m="${i}"][data-r="${r}"]{outline:2px solid var(--tinta);outline-offset:-2px;z-index:2}`)),
    ].join('\n');
  };

  G.registrar('calor', {
    html: () => `<div class="mc" id="mc">
      <header class="mc-cab">
        <div class="mc-tit"><h2 data-foco tabindex="-1" aria-level="1">Marcas por región</h2>
          <p class="sutil peq">Las 12 marcas en las 9 regiones atendidas: cobertura propia y 8 distribuidores. Haz clic en una celda para ver su ficha, o en una región o una marca para seleccionarla y ordenar la matriz.</p></div>
        <div class="mc-ctrl">
          <div class="segm" role="group" aria-label="Qué mostrar">${Object.entries(MET).map(([k, m]) => `<button type="button" data-met="${k}" class="${k === 'ventas' ? 'on' : ''}" aria-pressed="${k === 'ventas'}">${m.n}</button>`).join('')}</div>
          <div class="mc-escala" id="mc-escala" aria-live="polite"></div>
        </div>
      </header>
      <div class="mc-cuerpo">
        <section class="panel mc-mtx-p" id="mc-mtx-p"><div class="mc-mtx" id="mc-mtx" role="grid" aria-label="Matriz de marca por región. Usa las flechas para moverte y Enter para fijar una celda."></div><div class="mc-marco" id="mc-marco" aria-hidden="true"></div></section>
        <section class="panel mc-mapas-p" aria-label="Un mapa por marca">
          <svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
            <pattern id="mc-rayas" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="#FBF3E2"/><rect width="2" height="5" fill="#D9A43A"/></pattern>
          </defs></svg>
          <div class="mc-mapas" id="mc-mapas"><div class="cargando"><span class="girando"></span>Cargando mapas</div></div>
        </section>
      </div>
      <section class="mc-hall" id="mc-hall" aria-label="Hallazgos"></section>
      <div class="mc-ficha" id="mc-ficha" role="dialog" aria-label="Ficha de la selección" hidden></div>
    </div>`,

    async montar(root, ctx) {
      const ME = G.mercadeo;
      if (!ME?.datos) throw new Error('faltan los datos de Mercadeo (apps/marcas.js)');
      const D = ME.datos(), M = D.M, R = D.R;
      ME.respaldoImg(root, ctx);
      const $ = s => G.$(s, root), mc = $('#mc');

      let met = 'ventas', hov = { r: null, m: null }, fijo = { r: null, m: null }, hallFijo = -1;
      const pedida = G.ruta().split('/')[2];
      if (pedida) { const i = M.findIndex(m => m.id === pedida); if (i >= 0) fijo.m = i; }

      // ---------- escalas de color (sin d3, para que la matriz funcione siempre) ----------
      const vmax = Math.max(...D.v.flat()), EXP = .45, CMAX = 30, CMIN = 18;
      const color = (k, i, j) => {
        const E = MET[k].esc;
        if (k === 'ventas') return ME.mezcla(E[0], E[1], Math.pow(D.v[i][j] / vmax, EXP));
        if (k === 'crece') { const g = D.g[i][j], t = g >= 0 ? Math.min(1, g / CMAX) : Math.min(1, -g / CMIN); return ME.mezcla(E[1], g >= 0 ? E[2] : E[0], t); }
        const l = Math.max(-1, Math.min(1, Math.log2(D.part[i][j] / D.nac[i]))); // de 0,5× a 2× el peso nacional
        return ME.mezcla(E[1], l >= 0 ? E[2] : E[0], Math.abs(l));
      };
      // Texto legible sobre cada fondo: contraste de 4,5:1 como mínimo (WCAG AA). Si el fondo cae en la zona media,
      // se oscurece o se aclara apenas lo necesario.
      const lum = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
      const contraste = (a, b) => (Math.max(a, b) + .05) / (Math.min(a, b) + .05), L_TINTA = lum([24, 33, 28]);
      const legible = bg => {
        let c = bg.match(/\d+/g).map(Number);
        for (let k = 0; k < 30; k++) {
          const L = lum(c);
          if (contraste(L, 1) >= 4.5) return { bg: `rgb(${c})`, fg: '#fff' };
          if (contraste(L, L_TINTA) >= 4.5) return { bg: `rgb(${c})`, fg: '#18211C' };
          c = L < .211 ? c.map(v => Math.round(v * .95)) : c.map(v => Math.round(v + (255 - v) * .1));
        }
        return { bg: `rgb(${c})`, fg: '#18211C' };
      };
      // Leyendas con valores en los extremos y en el centro.
      const escala = k => {
        const E = MET[k].esc;
        if (k === 'ventas') return { grad: E, marcas: ['0', G.n(vmax * Math.pow(.5, 1 / EXP)), G.n(vmax)], nota: 'Millones de pesos, últimos 30 días.' };
        if (k === 'crece') return { grad: E, marcas: [`−${CMIN} % o menos`, '0 %', `+${CMAX} % o más`], nota: 'Frente a los mismos 30 días del año pasado.' };
        return { grad: E, marcas: ['0,5×', '1×', '2×'], nota: 'Peso de la marca en la región, en veces su peso en el país.' };
      };
      const texto = (k, i, j) => k === 'ventas' ? G.n(D.v[i][j]) : k === 'crece' ? ME.signo(D.g[i][j]) : G.pct(D.part[i][j], D.part[i][j] < 10 ? 1 : 0);
      const totalM = (k, i) => k === 'ventas' ? G.n(M[i].ventas) : k === 'crece' ? ME.signo(M[i].crece) : G.pct(D.nac[i]);
      const totalR = (k, j) => k === 'ventas' ? G.n(R[j].ventas) : k === 'crece' ? ME.signo(D.gReg[j]) : G.pct(R[j].ventas / D.T * 100, 0);
      const esquina = k => k === 'ventas' ? G.n(D.T) : k === 'crece' ? ME.signo(D.crecePort) : '100 %';
      const etTotal = k => k === 'part' ? 'Peso en el país' : 'Total región';
      const etCol = k => k === 'part' ? 'En el país' : 'Total';

      // ---------- matriz ----------
      const mtx = $('#mc-mtx');
      mtx.style.setProperty('--filas', M.length);
      const ini = fijo.m ?? 0;
      mtx.innerHTML = `<div class="mc-fila" role="row"><div class="mc-esq mc-ordenable" role="columnheader" tabindex="0" title="Volver al orden original">Marca</div>`
        + R.map(r => `<div class="mc-rh" data-r="${r.id}" role="columnheader"><button type="button" class="mc-rh-b" title="${G.esc(r.nombre)}: ${G.esc(r.distribuidor)}">${r.nombre.replace('Santanderes', 'Santan&shy;deres')}</button></div>`).join('')
        + `<div class="mc-th mc-ordenable" role="columnheader" id="mc-th-total" tabindex="0" title="Ordenar las marcas por el total">${etCol(met)}</div></div>`
        + M.map((m, i) => `<div class="mc-fila" role="row"><div class="mc-mh" data-m="${i}" role="rowheader"><button type="button" class="mc-mh-b">${ME.imgMarca(m)}<span>${G.esc(m.nombre)}</span></button></div>`
          + R.map((r, j) => `<div class="mc-c" role="gridcell" tabindex="${i === ini && j === 0 ? 0 : -1}" data-m="${i}" data-r="${r.id}" style="--d:${(i + j) * 22}ms"
              aria-label="${G.esc(m.nombre)} en ${r.nombre}: ${G.mill(D.v[i][j])} al mes, ${ME.signo(D.g[i][j])} frente al año pasado, ${G.pct(D.part[i][j])} de lo que vende la región"><span aria-hidden="true"></span></div>`).join('')
          + `<div class="mc-t" role="gridcell" data-m="${i}"></div></div>`).join('')
        + `<div class="mc-fila" role="row"><div class="mc-trh mc-ordenable" role="rowheader" id="mc-tr-et" tabindex="0" title="Ordenar las regiones por el total">${etTotal(met)}</div>` + R.map(r => `<div class="mc-tr" role="gridcell" data-r="${r.id}"></div>`).join('') + `<div class="mc-tr mc-esq2" role="gridcell" id="mc-esq2"></div></div>`;
      const celdas = G.$$('.mc-c', mtx), jDe = Object.fromEntries(R.map((r, j) => [r.id, j]));
      const celda = (i, j) => celdas[i * R.length + j];

      let cambioT = 0;
      ctx.alSalir(() => clearTimeout(cambioT));
      function pintarMatriz(primera) {
        const textos = () => celdas.forEach(c => { c.firstElementChild.textContent = texto(met, +c.dataset.m, jDe[c.dataset.r]); });
        celdas.forEach(c => { const k = legible(color(met, +c.dataset.m, jDe[c.dataset.r])); c.style.background = k.bg; c.style.color = k.fg; });
        clearTimeout(cambioT);
        if (primera || G.reducir) textos();
        else { mtx.classList.add('cambiando'); cambioT = setTimeout(() => { textos(); mtx.classList.remove('cambiando'); }, 140); } // un solo temporizador
        G.$$('.mc-t', mtx).forEach(c => { c.textContent = totalM(met, +c.dataset.m); });
        G.$$('.mc-tr[data-r]', mtx).forEach(c => { c.textContent = totalR(met, R.findIndex(r => r.id === c.dataset.r)); });
        $('#mc-esq2').textContent = esquina(met);
        $('#mc-tr-et').textContent = etTotal(met);
        $('#mc-th-total').textContent = etCol(met);
        const es = escala(met);
        $('#mc-escala').innerHTML = `<div class="mc-esc-b" role="img" aria-label="Escala: ${es.marcas.join(', ')}"><i style="background:linear-gradient(90deg,${es.grad.join(',')})"></i>${es.marcas.map((t, k) => `<span style="left:${k * 50}%">${t}</span>`).join('')}</div>
          <span class="mc-esc-v"><i></i>Valle del Cauca, sin distribuidor</span><p>${es.nota}</p>`;
      }

      // ---------- mapas pequeños ----------
      let mapas = null, trazo = null, deps = ME.departamentos(), sinD3 = false;
      const MW = 100, MH = 132;
      function construirMapas(d3) {
        trazo = ME.trazos(MW, MH, d3);
        const depReg = deps.map(d => d.region || (d.nombre === VALLE ? 'valle' : ''));
        const cali = trazo.xy(G.sinCobertura.coord);
        $('#mc-mapas').innerHTML = M.map((m, i) => `<figure class="mc-mapa" data-m="${i}" style="--d:${i * 45}ms">
            <figcaption><b>${G.esc(m.nombre)}</b><span class="mc-mapa-v" data-m="${i}"></span><a class="mc-mapa-ir" href="#mercadeo/marcas/${m.id}" title="Abrir la ficha de ${G.esc(m.nombre)}" aria-label="Ficha de ${G.esc(m.nombre)}">Ficha →</a></figcaption>
            <svg viewBox="0 0 ${MW} ${MH}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${G.esc(m.nombre)} por región">
              ${deps.map((d, k) => `<path class="dep${depReg[k] === 'valle' ? ' valle' : ''}${depReg[k] ? '' : ' fuera'}" d="${trazo.d[k]}" data-r="${depReg[k]}" data-k="${k}" style="transition-delay:${i * 30}ms"/>`).join('')}
              <path class="mc-borde" d=""/>
              <g class="mc-cali" transform="translate(${cali.map(n => n.toFixed(1)).join(',')})"><circle class="pulso" r="3"/><circle r="2.4"/></g>
            </svg></figure>`).join('');
        mapas = G.$$('.mc-mapa', root);
        pintarMapas();
      }
      function pintarMapas() {
        if (!mapas) return;
        mapas.forEach(fg => {
          const i = +fg.dataset.m;
          G.$$('path.dep', fg).forEach(p => { const r = p.dataset.r; if (r && r !== 'valle') p.style.fill = color(met, i, jDe[r]); });
          fg.querySelector('.mc-mapa-v').textContent = met === 'ventas' ? G.mill(M[i].ventas) : met === 'crece' ? ME.signo(M[i].crece) : G.pct(D.nac[i]) + ' del país';
        });
      }

      // ---------- resaltado sincronizado ----------
      let borde = ''; // contorno trazado en los 12 mapas
      function aplicar() {
        const r = hov.r ?? fijo.r, m = hov.m ?? fijo.m;
        if (r) mc.dataset.hr = r; else delete mc.dataset.hr;
        if (m != null) mc.dataset.hm = m; else delete mc.dataset.hm;
        if (mapas) {
          const d = r ? deps.map((dd, k) => (dd.region === r || (r === 'valle' && dd.nombre === VALLE)) ? trazo.d[k] : '').join('') : '';
          if (d !== borde) { borde = d; mapas.forEach(fg => fg.querySelector('.mc-borde').setAttribute('d', d)); }
        }
      }
      const tip = G.tip(mc);
      // Coordenadas relativas a .mc, que es el contenedor del tooltip (position:relative).
      const enMc = e => { const rc = mc.getBoundingClientRect(); return [e.clientX - rc.left, e.clientY - rc.top]; };
      const tipCelda = (i, j, [px, py]) => {
        const r = R[j];
        tip.mostrar(`<b>${G.esc(M[i].nombre)} en ${r.nombre}</b>${G.mill(D.v[i][j])} al mes · ${ME.signo(D.g[i][j])}<br>${G.pct(D.part[i][j])} de lo que vende la región (en el país, ${G.pct(D.nac[i])})`, px, py);
      };
      const tipRegion = (rid, [px, py]) => {
        if (rid === 'valle') { const s = G.sinCobertura; tip.mostrar(`<b>${s.region}</b>En el sitio de Gesto Agro no figura distribuidor en ${s.ciudad}. Los ${G.mill(s.ventasEnLinea)} al mes en línea ya están contados en ${G.esc(R.find(r => r.id === s.contadoEn)?.nombre || 'otra región')}.`, px, py); return; }
        const j = jDe[rid], r = R[j];
        tip.mostrar(`<b>${r.nombre}</b>${G.esc(r.distribuidor)}<br>${G.mill(r.ventas)} al mes · ${ME.signo(D.gReg[j])} frente al año pasado`, px, py);
      };
      mc.addEventListener('pointermove', e => {
        const c = e.target.closest('.mc-c, .mc-rh, .mc-mh, .mc-tr[data-r], .mc-t');
        const p = e.target.closest('.mc-mapa path.dep');
        let r = null, m = null;
        if (c) { r = c.dataset.r || null; m = c.dataset.m != null ? +c.dataset.m : null; }
        else if (p) { r = p.dataset.r || null; m = +p.closest('.mc-mapa').dataset.m; }
        else if (e.target.closest('.mc-mapa')) m = +e.target.closest('.mc-mapa').dataset.m;
        if (r !== hov.r || m !== hov.m) { hov = { r, m }; aplicar(); }
        if (c?.classList.contains('mc-c')) tipCelda(m, jDe[r], enMc(e));
        else if (p && r && r !== 'valle') tipCelda(m, jDe[r], enMc(e));
        else if (p && r === 'valle') tipRegion('valle', enMc(e));
        else if (c?.classList.contains('mc-rh')) tipRegion(r, enMc(e));
        else tip.ocultar();
      });
      mc.addEventListener('pointerleave', () => { hov = { r: null, m: null }; aplicar(); tip.ocultar(); });
      mc.addEventListener('focusin', e => {
        const c = e.target.closest('.mc-c, .mc-rh, .mc-mh'); if (!c) return;
        hov = { r: c.dataset.r || null, m: c.dataset.m != null ? +c.dataset.m : null }; aplicar();
        if (c.classList.contains('mc-c')) { // con teclado: al enfocar una celda se ve su detalle
          const rc = c.getBoundingClientRect(), mr = mc.getBoundingClientRect();
          tipCelda(hov.m, jDe[hov.r], [rc.left - mr.left + rc.width * .6, rc.bottom - mr.top - 8]);
        }
      });
      mc.addEventListener('focusout', () => { hov = { r: null, m: null }; aplicar(); tip.ocultar(); });
      // Flechas para moverse por la matriz (un solo punto de tabulación); Enter o espacio para fijar.
      mtx.addEventListener('keydown', e => {
        const c = e.target.closest('.mc-c'); if (!c) return;
        let i = +c.dataset.m, j = jDe[c.dataset.r];
        // Las flechas siguen el orden que se ve (la matriz puede estar ordenada).
        let vi = filas.indexOf(i), vj = colsO.indexOf(j);
        const mov = { ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowDown: [1, 0], ArrowUp: [-1, 0] }[e.key];
        if (mov) { vi = Math.max(0, Math.min(M.length - 1, vi + mov[0])); vj = Math.max(0, Math.min(R.length - 1, vj + mov[1])); }
        else if (e.key === 'Home') vj = 0;
        else if (e.key === 'End') vj = R.length - 1;
        else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); const r = c.dataset.r, mismo = fijo.m === i && fijo.r === r; fijar(mismo ? null : r, mismo ? null : i); return; }
        else return;
        i = filas[vi]; j = colsO[vj];
        e.preventDefault();
        const n = celda(i, j); celdas.forEach(x => { x.tabIndex = -1; }); n.tabIndex = 0; n.focus();
      });
      const fijar = (r, m) => { fijo = { r, m }; hallFijo = -1; G.$$('.mc-h', root).forEach(h => h.classList.remove('on')); aplicar(); alFijar(); tip.ocultar(); }; // la ficha dice lo mismo y en el celular el globo la tapa
      mc.addEventListener('click', e => {
        if (e.target.closest('.mc-ficha')) { clicFicha(e); return; }
        const ord = e.target.closest('.mc-ordenable');
        if (ord) { ordenarPorTotal(ord); return; }
        const met2 = e.target.closest('[data-met]');
        if (met2) { cambiarMetrica(met2.dataset.met); return; }
        const h = e.target.closest('.mc-h');
        if (h) { usarHallazgo(+h.dataset.k); return; }
        if (e.target.closest('.mc-mapa-ir')) return;
        // Región: selecciona la columna entera y ordena las marcas por ella. Otro clic la suelta.
        const rh = e.target.closest('.mc-rh'); if (rh) { selColumna(rh.dataset.r); return; }
        // Marca (encabezado o mapa): selecciona la fila entera y ordena las regiones por ella.
        const mh = e.target.closest('.mc-mh, .mc-mapa'); if (mh) { selFila(+mh.dataset.m); return; }
        const c = e.target.closest('.mc-c'); if (c) { const i = +c.dataset.m, r = c.dataset.r; fijar(fijo.m === i && fijo.r === r ? null : r, fijo.m === i && fijo.r === r ? null : i); }
      });
      const tecla = e => { if (e.key === 'Escape' && (fijo.r || fijo.m != null)) soltar(); };
      mc.addEventListener('keydown', e => { const o = e.target.closest('.mc-ordenable'); if (o && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); ordenarPorTotal(o); } });
      document.addEventListener('keydown', tecla);
      ctx.alSalir(() => document.removeEventListener('keydown', tecla));

      function cambiarMetrica(k) {
        if (k === met) return;
        met = k;
        G.$$('[data-met]', root).forEach(b => { b.classList.toggle('on', b.dataset.met === k); b.setAttribute('aria-pressed', b.dataset.met === k); });
        pintarMatriz(false); pintarMapas();
        if (ordenF || ordenC) reordenar(); // el orden sigue a la métrica
        if (!ficha.hidden) alFijar(false);
      }

      // ---------- hallazgos generados de los datos ----------
      const celdasL = []; M.forEach((m, i) => R.forEach((r, j) => celdasL.push({ i, j, v: D.v[i][j], g: D.g[i][j], p: D.part[i][j], idx: D.part[i][j] / D.nac[i] })));
      const hall = [];
      const sube = celdasL.filter(c => c.v >= 40).sort((a, b) => b.g - a.g)[0];
      hall.push({ tono: 'ok', k: 'Oportunidad', met: 'crece', i: sube.i, r: R[sube.j].id,
        t: `${M[sube.i].nombre} crece ${G.pct(Math.abs(Math.round(sube.g)), 0)} en ${R[sube.j].nombre}`,
        d: `Allá ya pesa ${G.pct(sube.p, 0)} de las ventas, frente a ${G.pct(D.nac[sube.i], 0)} en el país. Conviene asegurar inventario con ${R[sube.j].distribuidor}.` });
      const pierde = celdasL.filter(c => c.g < 0).map(c => ({ ...c, menos: c.v / (1 + c.g / 100) - c.v })).sort((a, b) => b.menos - a.menos)[0];
      const mejor = R.map((r, j) => ({ r, g: D.g[pierde.i][j] })).sort((a, b) => b.g - a.g)[0];
      hall.push({ tono: 'mal', k: 'Alerta', met: 'crece', i: pierde.i, r: R[pierde.j].id,
        t: `${M[pierde.i].nombre} cae ${G.pct(Math.abs(Math.round(pierde.g)), 0)} en ${R[pierde.j].nombre}`,
        d: `Son ${G.mill(pierde.menos)} al mes menos que hace un año. En ${mejor.r.nombre} todavía ${mejor.g >= 0 ? 'crece' : 'cae'} ${G.pct(Math.abs(Math.round(mejor.g)), 0)}.` });
      const fuerte = celdasL.filter(c => c.v >= 40 && c.i !== sube.i).sort((a, b) => b.idx - a.idx)[0];
      const veces = fuerte.idx >= 1.85 && fuerte.idx < 2.4 ? 'el doble' : fuerte.idx >= 2.75 && fuerte.idx < 3.4 ? 'el triple' : `${G.dec(fuerte.idx, 1)} veces lo normal`;
      hall.push({ tono: 'info', k: 'Fortaleza', met: 'part', i: fuerte.i, r: R[fuerte.j].id,
        t: `${M[fuerte.i].nombre} pesa ${veces} en ${R[fuerte.j].nombre}`,
        d: `Allá es ${G.pct(fuerte.p, 0)} de las ventas, frente a ${G.pct(D.nac[fuerte.i], 0)} en el país.${fuerte.i === pierde.i ? ` Mientras cae en ${R[pierde.j].nombre}, aquí sostiene la marca.` : ' Buena plaza para lanzar referencias nuevas.'}` });
      const s = G.sinCobertura, dondeVa = R.find(r => r.id === s.contadoEn)?.nombre || 'otra región';
      hall.push({ tono: 'alerta', k: 'Escenario por confirmar', met: 'ventas', i: null, r: 'valle',
        t: `${s.region}, sin distribuidor`,
        d: `En el sitio de Gesto Agro no figura distribuidor en ${s.ciudad}. Los ${G.mill(s.ventasEnLinea)} al mes en línea ya están en ${dondeVa}. Con distribuidor, el escenario es de unos ${G.mill(s.potencial)} al mes.` });
      $('#mc-hall').innerHTML = `<h3 class="mc-hall-t">Hallazgos <span class="sutil">Calculados sobre los datos de demostración, como los calcularía Gesto con los de SAP. Haz clic para verlos en la matriz y en los mapas.</span></h3>`
        + hall.map((h, k) => `<button type="button" class="mc-h ${h.tono}" data-k="${k}" style="--d:${300 + k * 90}ms"><span class="mc-h-k">${h.k}</span><b>${h.t}</b><span class="mc-h-p">${h.d}</span></button>`).join('');
      function usarHallazgo(k) {
        if (hallFijo === k) { fijar(null, null); return; }
        const h = hall[k];
        cambiarMetrica(h.met);
        fijo = { r: h.r, m: h.i }; hallFijo = k;
        G.$$('.mc-h', root).forEach(b => b.classList.toggle('on', +b.dataset.k === k));
        aplicar(); alFijar();
      }

      // =====================================================================================================
      // Orden animado, selección de fila o columna, marco y ficha
      // =====================================================================================================
      const panelM = $('#mc-mtx-p'), marco = $('#mc-marco'), ficha = $('#mc-ficha');
      let filas = M.map((_, i) => i), colsO = R.map((_, j) => j), ordenF = null, ordenC = null;
      const val = (i, j) => met === 'ventas' ? D.v[i][j] : met === 'crece' ? D.g[i][j] : D.part[i][j] / D.nac[i];
      const totF = i => met === 'ventas' ? M[i].ventas : met === 'crece' ? M[i].crece : D.nac[i];
      const totC = j => met === 'ventas' ? R[j].ventas : met === 'crece' ? D.gReg[j] : R[j].ventas / D.T;
      // Cada pieza de la matriz va a una fila y columna explícitas de la grilla; ordenar = cambiar esos números.
      const piezas = G.$$('.mc-fila > *', mtx);
      function colocar() {
        const pf = [], pc = [];
        filas.forEach((i, k) => { pf[i] = k; }); colsO.forEach((j, k) => { pc[j] = k; });
        const ultF = M.length + 2, ultC = R.length + 2;
        piezas.forEach(el => {
          const m = el.dataset.m != null ? +el.dataset.m : null, r = el.dataset.r != null && el.dataset.r !== '' ? jDe[el.dataset.r] : null;
          let fila = 1, col = 1;
          if (el.matches('.mc-th')) col = ultC;
          else if (el.matches('.mc-trh')) fila = ultF;
          else if (el.matches('.mc-esq2')) { fila = ultF; col = ultC; }
          else if (el.matches('.mc-tr')) { fila = ultF; col = 2 + pc[r]; }
          else if (el.matches('.mc-rh')) col = 2 + pc[r];
          else if (el.matches('.mc-mh')) fila = 2 + pf[m];
          else if (el.matches('.mc-t')) { fila = 2 + pf[m]; col = ultC; }
          else if (el.matches('.mc-c')) { fila = 2 + pf[m]; col = 2 + pc[r]; }
          el.style.gridRow = fila; el.style.gridColumn = col;
        });
        // Indicador del orden en el encabezado que lo manda.
        G.$$('.mc-rh', mtx).forEach(h => h.classList.toggle('ord', ordenF?.por === 'region' && R[ordenF.j].id === h.dataset.r));
        G.$$('.mc-mh', mtx).forEach(h => h.classList.toggle('ord', ordenC?.por === 'marca' && ordenC.i === +h.dataset.m));
        $('#mc-th-total').classList.toggle('ord', ordenF?.por === 'total');
        $('#mc-tr-et').classList.toggle('ord', ordenC?.por === 'total');
      }
      function reordenar(animar = true) {
        const antes = animar && !G.reducir ? new Map(piezas.map(el => [el, el.getBoundingClientRect()])) : null;
        const enCurso = antes && mtx.getAnimations({ subtree: true }).some(x => !(x instanceof CSSTransition));
        filas = M.map((_, i) => i); colsO = R.map((_, j) => j);
        if (ordenF?.por === 'region') filas.sort((a, b) => val(b, ordenF.j) - val(a, ordenF.j));
        else if (ordenF?.por === 'total') filas.sort((a, b) => totF(b) - totF(a));
        if (ordenC?.por === 'marca') colsO.sort((a, b) => val(ordenC.i, b) - val(ordenC.i, a));
        else if (ordenC?.por === 'total') colsO.sort((a, b) => totC(b) - totC(a));
        colocar();
        // En reposo se mide todo junto y después se anima: alternar las dos cosas obliga a recalcular estilos en cada pieza.
        // Con animaciones en curso se mide pieza por pieza: sus transformaciones pueden desbordar la vista y mostrar la barra
        // de desplazamiento, y entonces cada medida depende de cuáles ya se reemplazaron.
        const despues = antes && !enCurso ? piezas.map(el => el.getBoundingClientRect()) : null;
        if (antes) piezas.forEach((el, k) => {
          const a = antes.get(el), b = despues ? despues[k] : el.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top;
          if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
          const viaje = Math.hypot(dx, dy);
          el.animate([{ transform: `translate(${dx}px,${dy}px)`, zIndex: 3 }, { transform: 'none', zIndex: 3 }],
            { duration: 480 + Math.min(320, viaje * .5), delay: Math.min(140, viaje * .12), easing: 'cubic-bezier(.3,.75,.2,1)', fill: 'backwards' });
        });
        posMarco(); posFicha();
      }
      // Clic en los totales: ordena por ellos (otro clic vuelve al orden original). "Marca" vuelve todo al original.
      function ordenarPorTotal(el) {
        if (el.matches('.mc-esq')) { ordenF = null; ordenC = null; }
        else if (el.matches('.mc-th')) ordenF = ordenF?.por === 'total' ? null : { por: 'total' };
        else if (el.matches('.mc-trh')) ordenC = ordenC?.por === 'total' ? null : { por: 'total' };
        reordenar();
      }
      function selColumna(r) {
        const j = jDe[r], ya = fijo.r === r && fijo.m == null;
        ordenF = ya ? null : { por: 'region', j };
        fijar(ya ? null : r, null); reordenar();
      }
      function selFila(i) {
        const ya = fijo.m === i && !fijo.r;
        ordenC = ya ? null : { por: 'marca', i };
        fijar(null, ya ? null : i); reordenar();
      }
      // Soltar la selección (Esc o ×): el orden que venía de ella también se suelta.
      function soltar() {
        if (ordenF?.por === 'region') ordenF = null;
        if (ordenC?.por === 'marca') ordenC = null;
        fijar(null, null); reordenar();
      }

      // ---------- marco de la selección (posiciones de la grilla, sin las transformaciones de la animación) ----------
      const rectRel = el => ({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight });
      const union = els => { const rs = els.filter(Boolean).map(rectRel), x = Math.min(...rs.map(q => q.x)), y = Math.min(...rs.map(q => q.y)); return { x, y, w: Math.max(...rs.map(q => q.x + q.w)) - x, h: Math.max(...rs.map(q => q.y + q.h)) - y }; };
      const zonaSel = () => {
        const { r, m } = fijo;
        if (r === 'valle' || (!r && m == null)) return null;
        if (r && m != null) return union([celda(m, jDe[r])]);
        if (r) return union([G.$(`.mc-rh[data-r="${r}"]`, mtx), G.$(`.mc-tr[data-r="${r}"]`, mtx)]);
        return union([G.$(`.mc-mh[data-m="${m}"]`, mtx), G.$(`.mc-t[data-m="${m}"]`, mtx)]);
      };
      function posMarco() {
        const z = zonaSel();
        marco.classList.toggle('on', !!z);
        if (!z) return;
        Object.assign(marco.style, { left: z.x - 3 + 'px', top: z.y - 3 + 'px', width: z.w + 6 + 'px', height: z.h + 6 + 'px' });
      }

      // ---------- ficha de la selección ----------
      const rankDe = (arr, k) => arr.indexOf(k) + 1;
      const barra = (n, v, max, txt) => `<div class="mc-f-b"><span>${n}</span><span class="prog"><i style="width:${Math.max(2, v / max * 100).toFixed(1)}%"></i></span><b>${txt}</b></div>`;
      function htmlFicha() {
        const { r, m: i } = fijo;
        if (r === 'valle' || (!r && i == null)) return '';
        const x = '<button type="button" class="mc-f-x" data-cerrar aria-label="Cerrar la ficha">×</button>';
        if (r && i != null) {
          const j = jDe[r], m = M[i], reg = R[j], idx = D.part[i][j] / D.nac[i];
          const rkR = rankDe(M.map((_, k) => k).sort((a, b) => D.v[b][j] - D.v[a][j]), i), rkM = rankDe(R.map((_, k) => k).sort((a, b) => D.v[i][b] - D.v[i][a]), j);
          const mx = Math.max(D.part[i][j], D.nac[i]) * 1.1;
          return `<header>${ME.imgMarca(m, 'mc-f-logo')}<div><b>${G.esc(m.nombre)}</b><span>en ${reg.nombre}</span></div>${x}</header>
            <div class="mc-f-kpis"><div><span>Ventas al mes</span><b>${G.mill(D.v[i][j])}</b></div><div><span>Crecimiento</span><b class="${D.g[i][j] >= 0 ? 'ok-t' : 'mal-t'}">${ME.signo(D.g[i][j])}</b></div><div><span>Puesto allá</span><b>${rkR} de ${M.length}</b></div></div>
            <div class="mc-f-sec"><span class="mc-f-t">Cuánto pesa en lo que se vende</span>${barra('En la región', D.part[i][j], mx, G.pct(D.part[i][j]))}${barra('En el país', D.nac[i], mx, G.pct(D.nac[i]))}</div>
            <p>${idx >= 1.15 ? `Pesa ${G.dec(idx, 1)} veces lo que pesa en el país.` : idx <= .85 ? 'Pesa menos que en el país: hay espacio para crecer.' : 'Pesa casi lo mismo que en el país.'} Es su región número ${rkM} de ${R.length}. Atiende: ${G.esc(reg.distribuidor)}.</p>
            <footer><button type="button" data-sel-fila="${i}">Toda la fila</button><button type="button" data-sel-col="${reg.id}">Toda la columna</button><a href="#mercadeo/marcas/${m.id}">Ficha de la marca →</a></footer>`;
        }
        if (i != null) {
          const m = M[i], porV = R.map((_, k) => k).sort((a, b) => D.v[i][b] - D.v[i][a]), porG = R.map((_, k) => k).sort((a, b) => D.g[i][b] - D.g[i][a]);
          const mx = D.v[i][porV[0]] * 1.05;
          return `<header>${ME.imgMarca(m, 'mc-f-logo')}<div><b>${G.esc(m.nombre)}</b><span>${G.esc(m.categoria)}</span></div>${x}</header>
            <div class="mc-f-kpis"><div><span>Ventas al mes</span><b>${G.mill(m.ventas)}</b></div><div><span>Crecimiento</span><b class="${m.crece >= 0 ? 'ok-t' : 'mal-t'}">${ME.signo(m.crece)}</b></div><div><span>Peso en el país</span><b>${G.pct(D.nac[i])}</b></div></div>
            <div class="mc-f-sec"><span class="mc-f-t">Dónde más vende</span>${porV.slice(0, 3).map(k => barra(R[k].nombre, D.v[i][k], mx, G.mill(D.v[i][k]))).join('')}</div>
            <p>Crece más en <b>${R[porG[0]].nombre}</b> (${ME.signo(D.g[i][porG[0]])}) y ${D.g[i][porG[R.length - 1]] < 0 ? 'cae' : 'crece menos'} en <b>${R[porG[R.length - 1]].nombre}</b> (${ME.signo(D.g[i][porG[R.length - 1]])}). Las regiones quedaron ordenadas por esta marca.</p>
            <footer><a href="#mercadeo/marcas/${m.id}">Ficha de la marca →</a></footer>`;
        }
        const j = jDe[r], reg = R[j], porV = M.map((_, k) => k).sort((a, b) => D.v[b][j] - D.v[a][j]), porG = M.map((_, k) => k).filter(k => D.v[k][j] >= 20).sort((a, b) => D.g[b][j] - D.g[a][j]);
        const mx = D.v[porV[0]][j] * 1.05, cumple = reg.ventas / reg.meta * 100;
        return `<header><span class="mc-f-reg"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M8 14.5s4.5-4.2 4.5-8a4.5 4.5 0 0 0-9 0c0 3.8 4.5 8 4.5 8Z" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="8" cy="6.4" r="1.7" fill="currentColor"/></svg></span><div><b>${reg.nombre}</b><span>${G.esc(reg.distribuidor)}</span></div>${x}</header>
          <div class="mc-f-kpis"><div><span>Ventas al mes</span><b>${G.mill(reg.ventas)}</b></div><div><span>Crecimiento</span><b class="${D.gReg[j] >= 0 ? 'ok-t' : 'mal-t'}">${ME.signo(D.gReg[j])}</b></div><div><span>Meta del mes</span><b class="${cumple >= 100 ? 'ok-t' : cumple >= 95 ? 'alerta-t' : 'mal-t'}">${G.pct(cumple, 0)}</b></div></div>
          <div class="mc-f-sec"><span class="mc-f-t">Las marcas que más venden allá</span>${porV.slice(0, 3).map(k => barra(M[k].nombre, D.v[k][j], mx, G.mill(D.v[k][j]))).join('')}</div>
          <p>La que más crece es <b>${M[porG[0]].nombre}</b> (${ME.signo(D.g[porG[0]][j])}). Las marcas quedaron ordenadas por ${reg.nombre}.</p>`;
      }
      // Ubica la ficha junto a la selección: a la derecha, a la izquierda, debajo o encima, dentro de la vista.
      function posFicha() {
        const z = zonaSel(); if (!z || ficha.hidden) return;
        const pr = panelM.getBoundingClientRect(), mr = mc.getBoundingClientRect();
        const a = { l: pr.left - mr.left + z.x - panelM.scrollLeft, t: pr.top - mr.top + z.y, w: z.w, h: z.h };
        const fw = ficha.offsetWidth, fh = ficha.offsetHeight, W = mc.clientWidth, Hh = mc.clientHeight, g = 12;
        const cabe = (x, y) => x >= 0 && y >= 0 && x + fw <= W && y + fh <= Hh;
        const yLado = Math.max(0, Math.min(Hh - fh, a.t + a.h / 2 - fh / 2)), xVert = Math.max(0, Math.min(W - fw, a.l + Math.min(a.w, 260) / 2 - fw / 2 + (a.w > 400 ? 130 : 0)));
        const ops = [[a.l + a.w + g, yLado], [a.l - fw - g, yLado], [xVert, a.t + a.h + g], [xVert, a.t - fh - g]];
        const [x, y] = ops.find(([x2, y2]) => cabe(x2, y2)) || [Math.max(0, Math.min(W - fw, a.l + a.w + g)), Math.max(0, Math.min(Hh - fh, a.t))];
        ficha.style.left = x + 'px'; ficha.style.top = y + 'px';
      }
      let fichaClave = '';
      function alFijar(animar = true) {
        posMarco();
        const html = htmlFicha();
        if (!html) { ficha.hidden = true; fichaClave = ''; return; }
        const clave = `${fijo.r}|${fijo.m}`, nueva = ficha.hidden;
        ficha.innerHTML = html; ficha.hidden = false;
        if (nueva) { ficha.classList.add('sin-mov'); posFicha(); void ficha.offsetWidth; ficha.classList.remove('sin-mov'); }
        else posFicha();
        if (animar && clave !== fichaClave && !G.reducir) { ficha.classList.remove('entra'); void ficha.offsetWidth; ficha.classList.add('entra'); }
        fichaClave = clave;
        // El mapa de la marca elegida da un pequeño salto para que el ojo lo encuentre.
        if (animar && fijo.m != null && mapas && !G.reducir) { const fg = mapas[fijo.m]; fg.classList.remove('foco'); void fg.offsetWidth; fg.classList.add('foco'); }
      }
      function clicFicha(e) {
        if (e.target.closest('[data-cerrar]')) { soltar(); return; }
        const f = e.target.closest('[data-sel-fila]'); if (f) { selFila(+f.dataset.selFila); return; }
        const c = e.target.closest('[data-sel-col]'); if (c) { selColumna(c.dataset.selCol); }
      }
      colocar();
      const roM = new ResizeObserver(() => { posMarco(); posFicha(); });
      roM.observe(mc);
      // Reiniciar demo: sin selección, orden original y la métrica de ventas.
      const quitarReinicio = G.escuchar('reinicio', () => { if (!ctx.vigente()) return; ordenF = null; ordenC = null; cambiarMetrica('ventas'); fijar(null, null); reordenar(false); });
      ctx.alSalir(() => { roM.disconnect(); quitarReinicio(); });

      // ---------- arranque ----------
      pintarMatriz(true);
      aplicar();
      if (!G.reducir) { mc.classList.add('mc-entra'); const t = setTimeout(() => mc.classList.remove('mc-entra'), 1800); ctx.alSalir(() => clearTimeout(t)); }
      let d3 = null;
      try { d3 = await G.lib.d3(); } catch (e) { console.warn(e); sinD3 = true; }
      if (!ctx.vigente()) return;
      construirMapas(d3);
      if (fijo.m != null || fijo.r) alFijar(false);
      if (sinD3) $('#mc-mapas').insertAdjacentHTML('beforebegin', '<p class="mc-aviso">No cargó la librería de mapas (d3). Los mapas usan una versión simplificada; la matriz y los hallazgos están completos.</p>');
      aplicar();
    },
  });

  G.estilo('calor', `
    .mc{position:relative;display:grid;grid-template-rows:auto minmax(0,1fr) auto;gap:12px;height:100%;min-height:640px}
    .mc-cab{display:flex;justify-content:space-between;align-items:flex-end;gap:10px 24px;flex-wrap:wrap}
    .mc-tit h2{font-size:21px}
    .mc-tit p{margin-top:2px;max-width:58ch}
    .mc-ctrl{display:flex;align-items:center;gap:8px 18px;flex-wrap:wrap;justify-content:flex-end}
    .mc-escala{display:grid;grid-template-columns:auto auto;align-items:start;gap:2px 16px;font-size:11.5px;color:var(--tinta-2)}
    .mc-esc-b{position:relative;width:200px;height:26px}
    .mc-esc-b i{position:absolute;left:0;right:0;top:0;height:8px;border-radius:4px}
    .mc-esc-b span{position:absolute;top:11px;transform:translateX(-50%);font-size:11px;white-space:nowrap;font-variant-numeric:tabular-nums;color:var(--tinta-2)}
    .mc-esc-b span:first-of-type{transform:none}.mc-esc-b span:last-of-type{transform:translateX(-100%)}
    .mc-escala p{grid-column:1/-1;font-size:11px;color:var(--tinta-3);text-align:right}
    .mc-esc-v{display:inline-flex;align-items:center;gap:6px;margin-top:-2px}
    .mc-esc-v i{width:14px;height:10px;border-radius:2px;background:repeating-linear-gradient(45deg,#D9A43A 0 2px,#FBF3E2 2px 5px)}
    .mc-cuerpo{display:grid;grid-template-columns:minmax(0,1.42fr) minmax(0,1fr);gap:12px;min-height:0}
    .mc-mtx-p{position:relative;padding:12px 14px;display:flex;min-height:0}
    .mc-mtx{flex:1;display:grid;grid-template-columns:minmax(118px,1.3fr) repeat(9,minmax(0,1fr)) minmax(54px,.9fr);grid-template-rows:auto repeat(var(--filas),minmax(24px,1fr)) minmax(26px,auto);gap:2px;font-size:12.5px;min-height:0}
    .mc-esq,.mc-th,.mc-trh{font-size:11.5px;color:var(--tinta-3);display:flex;align-items:flex-end;padding:0 4px 6px}
    .mc-th{justify-content:center;text-align:center}
    .mc-fila{display:contents}
    .mc-rh,.mc-mh{display:flex;min-width:0;transition:opacity .2s}
    .mc-rh{border-radius:6px 6px 0 0;color:var(--tinta-2)}
    .mc-mh{color:var(--tinta-2);border-radius:6px}
    .mc .mc-rh-b{flex:1;font-size:11.5px;line-height:1.2;text-align:center;padding:0 2px 6px;display:flex;align-items:flex-end;justify-content:center}
    .mc .mc-rh-b:hover,.mc .mc-mh-b:hover{color:var(--tinta)}
    .mc .mc-mh-b{flex:1;display:flex;align-items:center;gap:8px;padding:0 6px 0 2px;font-size:12.5px;min-width:0}
    .mc .mc-mh-b span:last-child{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .mc .mc-mh .me-img{width:24px;height:24px;border-radius:50%;border:1px solid var(--linea);flex:none}
    .mc .mc-mh .me-img img{padding:2px}
    .mc .mc-mh .me-img img[data-foto]{padding:0;object-fit:cover}
    .mc .mc-mh .me-ini{font-size:9px}
    .mc-c{position:relative;display:grid;place-items:center;border-radius:5px;font-variant-numeric:tabular-nums;font-size:12.5px;color:var(--tinta);transition:background-color .45s,opacity .2s,color .3s}
    .mc-c:focus-visible{outline:2px solid var(--tinta);outline-offset:-2px;border-radius:5px;z-index:3}
    .mc-c span{transition:opacity .14s}
    .mc-mtx.cambiando .mc-c span{opacity:0}
    .mc-t,.mc-tr{display:grid;place-items:center;font-variant-numeric:tabular-nums;font-size:12.5px;font-weight:600;transition:opacity .2s}
    .mc-t{border-left:1px solid var(--linea);margin-left:4px}
    .mc-tr{border-top:1px solid var(--linea);margin-top:3px}
    .mc-trh{align-items:center;border-top:1px solid var(--linea);margin-top:3px;font-weight:500;color:var(--tinta-2)}
    .mc-esq2{border-left:1px solid var(--linea);margin-left:4px}
    .mc-mapas-p{padding:12px 14px;display:flex;flex-direction:column;min-height:0}
    .mc-mapas{flex:1;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));grid-template-rows:repeat(3,minmax(0,1fr));gap:8px;min-height:0}
    .mc-mapas>.cargando{grid-column:1/-1;grid-row:1/-1}
    .mc-mapa{margin:0;display:flex;flex-direction:column;min-height:0;border:1px solid var(--linea);border-radius:10px;padding:6px 6px 4px;cursor:pointer;transition:opacity .25s,border-color .25s,box-shadow .25s}
    .mc-mapa:hover{border-color:var(--linea-2)}
    .mc-mapa figcaption{position:relative;display:grid;font-size:12.5px;line-height:1.2;padding:0 2px;min-width:0}
    .mc-mapa figcaption b{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
    .mc-mapa-v{color:var(--tinta-2);font-size:11.5px;white-space:nowrap;font-variant-numeric:tabular-nums}
    .mc-mapa-ir{position:absolute;right:0;bottom:0;font-size:11.5px;color:var(--verde)!important;font-weight:600;white-space:nowrap;background:#fff;padding-left:6px;opacity:0;transition:opacity .15s}
    .mc-mapa:hover .mc-mapa-ir,.mc-mapa-ir:focus-visible{opacity:1}
    .mc-mapa svg{flex:1;min-height:0;width:100%;display:block;margin-top:2px}
    .mc-mapa path.dep{stroke:#fff;stroke-width:.45;transition:fill .5s,opacity .2s}
    .mc-mapa path.fuera{fill:#F6F7F5;stroke:#E1E5E0}
    .mc-mapa path.valle{fill:url(#mc-rayas)}
    .mc-borde{fill:none;stroke:var(--tinta);stroke-width:.9;stroke-linejoin:round;pointer-events:none}
    .mc-cali{display:none;pointer-events:none}
    .mc[data-hr="valle"] .mc-cali{display:inline}
    .mc-cali circle{fill:var(--alerta);stroke:#fff;stroke-width:.8}
    .mc-cali .pulso{fill:none;stroke:var(--alerta);stroke-width:1.2;r:7px;transform-box:fill-box;transform-origin:center}
    .mc[data-hr="valle"] .pulso{animation:mcPulso 1.6s ease-out infinite}
    @keyframes mcPulso{from{transform:scale(.343);opacity:.9}to{transform:scale(1.571);opacity:0}}
    @media (prefers-reduced-motion:reduce){.mc-cali .pulso{r:3px}}
    .mc-hall{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}
    .mc-hall-t{grid-column:1/-1;font-size:14px;display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}
    .mc-hall-t span{font-size:12px;font-weight:400}
    .mc .mc-h{position:relative;background:#fff;border:1px solid var(--linea);border-radius:var(--radio);padding:11px 14px 12px 16px!important;display:flex;flex-direction:column;gap:3px;text-align:left;min-width:0;transition:border-color .2s,box-shadow .2s,transform .2s}
    .mc .mc-h::before{content:'';position:absolute;left:-1px;top:12px;bottom:12px;width:3px;border-radius:0 3px 3px 0;background:var(--hc)}
    .mc .mc-h:hover{border-color:var(--hc);box-shadow:var(--sombra)}
    .mc .mc-h.on{border-color:var(--hc);box-shadow:0 0 0 3px color-mix(in srgb,var(--hc) 18%,transparent)}
    .mc-h.ok{--hc:var(--ok);--ht:#23794A}.mc-h.mal{--hc:var(--mal);--ht:#B23A30}.mc-h.alerta{--hc:var(--alerta);--ht:#8A5F07}.mc-h.info{--hc:var(--info);--ht:#2A579F}
    .mc-h-k{font-size:11.5px;font-weight:600;color:var(--ht)}
    .mc-h b{font-size:15px;line-height:1.25;letter-spacing:-.01em}
    .mc-h-p{display:block;font-size:12.5px;color:var(--tinta-2);line-height:1.4}
    .mc-aviso{font-size:12px;color:var(--alerta-t);background:rgba(201,138,14,.1);border-radius:8px;padding:6px 10px;margin-bottom:8px}
    .mc-entra .mc-c{animation:mcCelda .5s cubic-bezier(.2,.8,.2,1) both;animation-delay:var(--d)}
    .mc-entra .mc-mapa{animation:mcMapa .6s cubic-bezier(.2,.8,.2,1) both;animation-delay:var(--d)}
    .mc-entra .mc-h{animation:mcMapa .5s cubic-bezier(.2,.8,.2,1) both;animation-delay:var(--d)}
    @keyframes mcCelda{from{opacity:0;transform:scale(.6)}}
    @keyframes mcMapa{from{opacity:0;transform:translateY(10px)}}
    /* orden por encabezados */
    .mc-ordenable{cursor:pointer;user-select:none;transition:color .15s}
    .mc-ordenable:hover{color:var(--tinta)}
    .mc .mc-rh-b,.mc .mc-mh-b{position:relative}
    .mc .mc-rh-b{padding-bottom:14px!important}
    .mc .mc-rh-b::after{content:'↓';position:absolute;left:50%;bottom:1px;transform:translateX(-50%);font-size:10px;line-height:1;color:var(--verde);opacity:0;transition:opacity .15s}
    .mc .mc-rh:hover .mc-rh-b::after{opacity:.45}
    .mc .mc-rh.ord .mc-rh-b::after{opacity:1;font-weight:700}
    .mc .mc-mh-b::after{content:'→';position:absolute;right:1px;top:50%;transform:translateY(-50%);padding:0 3px;border-radius:5px;background:#fff;font-size:11px;line-height:16px;color:var(--verde);opacity:0;transition:opacity .15s}
    .mc .mc-mh:hover .mc-mh-b::after{opacity:.45}
    .mc .mc-mh.ord .mc-mh-b::after{opacity:1;font-weight:700}
    .mc-th.ord::after{content:'↓';margin-left:3px;color:var(--verde);font-weight:700}
    .mc-trh.ord::after{content:'→';margin-left:4px;color:var(--verde);font-weight:700}
    .mc-th.ord,.mc-trh.ord{color:var(--tinta)}
    /* marco de la selección */
    .mc-marco{position:absolute;left:0;top:0;width:0;height:0;z-index:4;pointer-events:none;border:2px solid var(--verde);border-radius:8px;box-shadow:0 0 0 4px rgba(31,107,67,.13);opacity:0;transition:left .38s cubic-bezier(.3,.75,.2,1),top .38s cubic-bezier(.3,.75,.2,1),width .38s cubic-bezier(.3,.75,.2,1),height .38s cubic-bezier(.3,.75,.2,1),opacity .2s}
    .mc-marco.on{opacity:1}
    /* ficha de la selección */
    .mc-ficha{position:absolute;z-index:40;width:300px;background:#fff;border:1px solid var(--linea);border-radius:14px;box-shadow:var(--sombra-alta);padding:12px 14px 12px;display:grid;gap:10px;font-size:12.5px;transition:left .3s cubic-bezier(.3,.75,.2,1),top .3s cubic-bezier(.3,.75,.2,1)}
    .mc-ficha.sin-mov{transition:none}
    .mc-ficha[hidden]{display:none}
    .mc-ficha.entra{animation:mcFicha .32s cubic-bezier(.2,.9,.3,1.15)}
    @keyframes mcFicha{from{opacity:0;transform:translateY(6px) scale(.97)}}
    .mc-ficha header{display:flex;align-items:center;gap:10px}
    .mc-ficha header>div{flex:1;min-width:0;display:grid;line-height:1.25}
    .mc-ficha header b{font-size:15px}
    .mc-ficha header span{font-size:12px;color:var(--tinta-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .mc-ficha .mc-f-logo{width:36px;height:36px;border-radius:50%;border:1px solid var(--linea);flex:none}
    .mc-ficha .mc-f-logo img{padding:3px}
    .mc-ficha .mc-f-logo img[data-foto]{padding:0;object-fit:cover}
    .mc-f-reg{width:36px;height:36px;border-radius:50%;display:grid;place-items:center;flex:none;background:var(--verde-claro);color:var(--verde);font-weight:700;font-size:12px}
    .mc .mc-f-x{width:26px;height:26px;border-radius:8px;display:grid;place-items:center;font-size:18px;line-height:1;color:var(--tinta-2);flex:none;text-align:center}
    .mc .mc-f-x:hover{background:var(--panel-2);color:var(--tinta)}
    .mc-f-kpis{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));border:1px solid var(--linea);border-radius:10px}
    .mc-f-kpis>div{padding:6px 9px;display:grid;min-width:0}
    .mc-f-kpis>div+div{border-left:1px solid var(--linea)}
    .mc-f-kpis span{font-size:11px;color:var(--tinta-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .mc-f-kpis b{font-size:16px;letter-spacing:-.01em;font-variant-numeric:tabular-nums;white-space:nowrap}
    .mc-f-sec{display:grid;gap:5px}
    .mc-f-t{font-size:11.5px;font-weight:600;color:var(--tinta-2)}
    .mc-f-b{display:grid;grid-template-columns:92px minmax(0,1fr) auto;gap:8px;align-items:center;font-size:12px}
    .mc-f-b span:first-child{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--tinta-2)}
    .mc-f-b b{font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}
    .mc-f-b .prog i{background:var(--verde);transition:width .5s cubic-bezier(.2,.8,.2,1)}
    .mc-ficha p{font-size:12px;color:var(--tinta-2);line-height:1.4}
    .mc-ficha p b{color:var(--tinta);font-weight:600}
    .mc-ficha footer{display:flex;align-items:center;gap:6px;flex-wrap:wrap;border-top:1px solid var(--linea);padding-top:9px}
    .mc .mc-ficha footer button{font-size:11.5px;font-weight:600;color:var(--tinta-2);border:1px solid var(--linea-2);border-radius:7px;padding:3px 8px}
    .mc .mc-ficha footer button:hover{background:var(--panel-2);color:var(--tinta)}
    .mc-ficha footer a{margin-left:auto;font-size:12px;font-weight:600;color:var(--verde)!important;white-space:nowrap}
    .mc-ficha footer a:hover{text-decoration:underline}
    .mc-c{cursor:pointer}
    .mc-mapa.foco{animation:mcFoco .55s cubic-bezier(.2,1.4,.4,1)}
    @keyframes mcFoco{0%{transform:scale(1)}35%{transform:scale(1.06)}100%{transform:none}}
    @container (max-width:1360px){.mc-mtx{font-size:12px}.mc-c{font-size:11.5px}.mc .mc-rh-b{font-size:11px}.mc-h b{font-size:14px}.mc-h-p{font-size:12px}}
    @container (max-width:1100px){.mc-cuerpo{grid-template-columns:1fr}.mc-mapas{grid-template-columns:repeat(6,minmax(0,1fr));grid-template-rows:repeat(2,180px)}.mc-hall{grid-template-columns:repeat(2,minmax(0,1fr))}.mc{height:auto}}
    /* en el teléfono la matriz se recorre hacia los lados, con la marca fija a la izquierda */
    @container (max-width:600px){.mc-mtx-p{overflow-x:auto;scroll-padding-left:136px}.mc-mtx{flex:none;width:760px}.mc-mh,.mc-esq{position:sticky;left:-14px;z-index:3;background:#fff}}
    @container (max-width:760px){.mc-cuerpo{grid-template-columns:minmax(0,1fr)}.mc-mapas{grid-template-columns:repeat(3,minmax(0,1fr));grid-template-rows:repeat(4,170px)}.mc-ficha{max-width:100%}}
    @container (max-width:480px){.mc-hall{grid-template-columns:minmax(0,1fr)}}
    @media (max-height:860px){.mc{gap:10px}.mc-hall{gap:10px}.mc .mc-h{padding:9px 12px 10px 14px!important}.mc-h b{font-size:14px}}
  `);
  G.estilo('calor-reglas', reglas());
})();
