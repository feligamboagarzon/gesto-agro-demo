//# allFunctionsCalledOnLoad
// Caja a 90 días (Administración y finanzas).
// Proyección semanal del saldo de caja del 2 nov 2026 al 31 ene 2027, con bandas de confianza, recaudo y pagos de cada
// semana, y los eventos que mueven la caja: giros de importación en USD y EUR, prima de diciembre e impuestos DIAN.
// Los controles de escenario (dólar, euro, días de recaudo, descuento por pronto pago) recalculan la curva con animación.
// El recaudo sale de las facturas abiertas de Gesto.finanzas.cartera() (apps/cartera.js) más las ventas proyectadas.
(() => {
  'use strict';
  const G = window.Gesto;

  const SEMANAS = 13, DIAS = 91;
  const CAJA_HOY = 5200; // millones COP en bancos hoy a las 11:20 (inventado, calibrado con ventas de $112.000 M al año)
  const COLCHON = 2500; // mínimo de caja que la empresa no quiere romper (unas dos semanas de nómina y proveedores)
  const BANCOS = [['Bancolombia', 2480], ['Davivienda', 1360], ['BBVA', 860], ['Banco de Bogotá', 500]];
  // Tasas de partida: las compartidas con Compras (G.TASAS en datos.js); si faltan, unas de respaldo.
  const TASAS = G.TASAS || { USD: 3955, EUR: 4610, fecha: '2 nov 2026' };
  const BASE = { usd: TASAS.USD, eur: TASAS.EUR, dso: 39, desc: 0, partir: false };
  const VENTAS_MES = [9700, 10600, 8900]; // nov, dic, ene: diciembre es temporada
  const OPERACION_DIA = 205; // proveedores locales, fletes, arriendo y servicios por día hábil
  const BRUTO = 1.12; // lo que se cobra por cada peso vendido: IVA incluido y menos las retenciones de los clientes

  // Pagos que mueven la caja. dia = días desde hoy (lunes 2 nov). monto en USD o EUR; cop en millones.
  const EVENTOS = [
    { dia: 8, tipo: 'eur', monto: 330000, corto: 'el giro a United Petfood', nombre: 'Giro a United Petfood (España)' },
    { dia: 11, tipo: 'nomina', cop: 390, nombre: 'Nómina, primera quincena de noviembre' },
    { dia: 16, tipo: 'dian', cop: 1425, nombre: 'IVA de sep y oct, y retención de octubre' },
    { dia: 22, tipo: 'usd', monto: 285000, corto: 'el pago en dólares a un proveedor (ilustrativo)', nombre: 'Proveedor en dólares (ilustrativo)' },
    { dia: 28, tipo: 'nomina', cop: 390, nombre: 'Nómina, segunda quincena de noviembre' },
    { dia: 29, tipo: 'usd', monto: 96000, corto: 'el pago a Canada Litter', nombre: 'Canada Litter (Canadá)' },
    { dia: 43, tipo: 'eur', monto: 640000, corto: 'el giro de temporada a United Petfood', nombre: 'Giro a United Petfood (España)', partible: true },
    { dia: 43, tipo: 'nomina', cop: 390, nombre: 'Nómina, primera quincena de diciembre' },
    { dia: 45, tipo: 'dian', cop: 250, nombre: 'Retención en la fuente de noviembre' },
    { dia: 46, tipo: 'prima', cop: 395, corto: 'la prima de diciembre', nombre: 'Prima de servicios de diciembre' },
    { dia: 58, tipo: 'nomina', cop: 390, nombre: 'Nómina, segunda quincena de diciembre' },
    { dia: 64, tipo: 'eur', monto: 135000, corto: 'el giro por las latas Moustache y Artù', nombre: 'Latas Moustache y Artù' },
    { dia: 71, tipo: 'usd', monto: 300000, corto: 'el pago en dólares a un proveedor (ilustrativo)', nombre: 'Proveedor en dólares (ilustrativo)' },
    { dia: 74, tipo: 'nomina', cop: 390, nombre: 'Nómina, primera quincena de enero' },
    { dia: 78, tipo: 'dian', cop: 1575, nombre: 'IVA de nov y dic, y retención de diciembre' },
    { dia: 85, tipo: 'eur', monto: 450000, corto: 'el giro a United Petfood', nombre: 'Giro a United Petfood (España)' },
    { dia: 88, tipo: 'nomina', cop: 390, nombre: 'Nómina, segunda quincena de enero' },
    { dia: 88, tipo: 'cesantias', cop: 118, corto: 'los intereses de cesantías', nombre: 'Intereses de cesantías' },
  ];
  const CATEGORIAS = [
    { id: 'operacion', nombre: 'Proveedores y operación', corto: 'Proveedores', color: '#CBD2CD' },
    { id: 'personal', nombre: 'Nómina y prestaciones', corto: 'Nómina', color: '#97A39B' },
    { id: 'import', nombre: 'Importaciones', corto: 'Importaciones', color: '#5B83C6' },
    { id: 'impuestos', nombre: 'Impuestos', corto: 'Impuestos', color: '#D9A23A' },
  ];
  const catDe = t => t === 'eur' || t === 'usd' ? 'import' : t === 'dian' ? 'impuestos' : 'personal';
  const MARCAS = { eur: 'EUR', usd: 'USD', dian: 'DIAN', prima: 'Prima' };
  const TOTAL_USD = EVENTOS.filter(e => e.tipo === 'usd').reduce((s, e) => s + e.monto, 0);
  const TOTAL_EUR = EVENTOS.filter(e => e.tipo === 'eur').reduce((s, e) => s + e.monto, 0);
  const habil = d => d % 7 === 5 ? d + 2 : d % 7 === 6 ? d + 1 : d;
  const ventaDia = d => { const f = G.masDias(d), m = f.getMonth(); const i = m === 10 ? 0 : m === 11 ? 1 : 2; return VENTAS_MES[i] / new Date(f.getFullYear(), m + 1, 0).getDate(); };
  // Cómo se reparte el pago de una venta alrededor de los días de recaudo (unos pagan antes, otros después).
  const NUCLEO = [[-8, .04], [-5, .09], [-3, .14], [0, .26], [3, .2], [6, .13], [10, .09], [15, .05]];

  // ---------- modelo ----------
  function proyectar(e) {
    const cartera = G.finanzas?.cartera?.();
    const rec = new Float64Array(DIAS + 30), pag = CATEGORIAS.map(() => new Float64Array(DIAS));
    const porEvento = [];
    // 1) Facturas que ya están en la calle: si los clientes pagan más lento o más rápido, se corren parcialmente.
    if (cartera) cartera.porDia(Math.round((e.dso - BASE.dso) * 0.6), DIAS).forEach((v, d) => { rec[d] += v; });
    // 2) Ventas nuevas desde hoy. Con descuento por pronto pago, una parte de los clientes paga a 10 días con descuento.
    const adopcion = Math.min(0.5, e.desc * 0.12); // con 2 % lo toma uno de cada cuatro clientes
    let costoDesc = 0;
    for (let s = 0; s < DIAS; s++) {
      const v = ventaDia(s) * BRUTO;
      const pronto = habil(s + 10);
      if (adopcion && pronto < DIAS) { rec[pronto] += v * adopcion * (1 - e.desc / 100); costoDesc += v * adopcion * e.desc / 100; }
      NUCLEO.forEach(([k, w]) => { const d = habil(Math.max(0, s + e.dso + k)); if (d < DIAS) rec[d] += v * (1 - adopcion) * w; });
    }
    // 3) Pagos.
    for (let d = 0; d < DIAS; d++) if (d % 7 < 5) pag[0][d] += OPERACION_DIA;
    EVENTOS.forEach(ev => {
      let cop = ev.tipo === 'eur' ? ev.monto * e.eur / 1e6 : ev.tipo === 'usd' ? ev.monto * e.usd / 1e6 : ev.cop;
      const partes = ev.partible && e.partir ? [[ev.dia, cop / 2, 0.5], [71, cop / 2, 0.5]] : [[ev.dia, cop, 1]];
      partes.forEach(([dia, v, frac]) => {
        pag[CATEGORIAS.findIndex(c => c.id === catDe(ev.tipo))][dia] += v;
        porEvento.push({ ...ev, dia, valor: v, frac, semana: Math.floor(dia / 7) });
      });
    });
    // 4) Semanas.
    const semanas = [];
    let saldo = CAJA_HOY, acumRec = 0;
    for (let w = 0; w < SEMANAS; w++) {
      const a = w * 7, b = a + 7;
      const r = rec.slice(a, b).reduce((x, y) => x + y, 0);
      const cats = pag.map(arr => arr.slice(a, b).reduce((x, y) => x + y, 0));
      const p = cats.reduce((x, y) => x + y, 0);
      acumRec += r;
      saldo += r - p;
      // Incertidumbre: crece con el tiempo y con lo que falta por cobrar.
      const sigma = 95 * Math.sqrt(w + 1) + acumRec * 0.018;
      semanas.push({ w, inicio: G.masDias(a), fin: G.masDias(a + 6), rec: r, cats, pag: p, saldo, sigma, eventos: porEvento.filter(x => x.semana === w) });
    }
    const minima = semanas.reduce((m, s) => s.saldo < m.saldo ? s : m, semanas[0]);
    return { semanas, minima, cierre: semanas[SEMANAS - 1], costoDesc, adopcion, recTotal: semanas.reduce((s, x) => s + x.rec, 0), pagTotal: semanas.reduce((s, x) => s + x.pag, 0) };
  }
  const exposicion = e => (TOTAL_USD * e.usd + TOTAL_EUR * e.eur) / 1e6;
  G.finanzas = G.finanzas || {};
  G.finanzas.caja = { proyectar, BASE, CAJA_HOY, COLCHON }; // lo pueden usar otras vistas (por ejemplo, el copiloto)
  const igual = (a, b) => Object.keys(BASE).every(k => a[k] === b[k]);

  // ---------- estilos ----------
  G.estilo('caja', `
    .cj{--cj-ease:cubic-bezier(.65,0,.25,1);display:grid;grid-template-rows:auto minmax(0,1fr);gap:14px;height:100%;min-height:640px}
    .cj-cab{display:grid;grid-template-columns:clamp(220px,17cqi,290px) repeat(4,minmax(0,1fr));gap:12px}
    .cj-tit{padding:2px 2px 0;display:flex;flex-direction:column;justify-content:center}
    .cj-tit h1{font-size:25px;letter-spacing:-.025em;line-height:1.1}
    .cj-tit p{font-size:12.5px;color:var(--tinta-2);margin-top:5px;line-height:1.4}
    .cj-k{background:#fff;border:1px solid var(--linea);border-radius:var(--radio);padding:12px 15px;display:grid;gap:1px;align-content:start;min-width:0;transition:border-color .3s}
    .cj-k-l{font-size:12.5px;color:var(--tinta-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .cj-k-v{font-size:26px;font-weight:600;letter-spacing:-.025em;line-height:1.15;font-variant-numeric:tabular-nums;white-space:nowrap}
    .cj-k-n{font-size:12px;color:var(--tinta-3);line-height:1.35}
    .cj-k.mal{border-color:rgba(210,70,60,.45)} .cj-k.mal .cj-k-v{color:var(--mal-t)}
    .cj-cuerpo{display:grid;grid-template-columns:minmax(0,1fr) clamp(330px,25cqi,390px);gap:14px;min-height:0}
    .cj-graf{display:flex;flex-direction:column;min-height:0;padding:15px 18px 12px}
    .cj-graf .panel-cab{margin-bottom:6px}
    .cj-graf h2 span{font-weight:400;color:var(--tinta-2);font-size:13.5px;margin-left:6px}
    .cj-ley{display:flex;gap:6px 14px;flex-wrap:wrap;font-size:12px;color:var(--tinta-2)}
    .cj-ley span{display:inline-flex;align-items:center;gap:6px;white-space:nowrap}
    .cj-ley i{display:inline-block;width:14px;height:9px;border-radius:2px;background:var(--c)}
    .cj-ley i.ln{height:2.5px;border-radius:2px}
    .cj-ley i.ds{height:0;border-top:2px dashed var(--c);background:none}
    .cj-svg{position:relative;flex:1;min-height:300px}
    .cj-svg svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;font-family:var(--fuente)}
    .cj-svg svg:focus{outline:none}
    .cj-svg svg:focus-visible .cj-guia{stroke:var(--ac)}
    .cj-svg text{font-size:11px;fill:var(--tinta-3)}
    .cj-eje .domain{display:none}
    .cj-eje line{stroke:var(--linea)}
    .cj-eje text{font-size:11px;fill:var(--tinta-3);font-variant-numeric:tabular-nums}
    .cj-pill rect{stroke-width:1}
    .cj-pill text{font-size:10.5px;font-weight:600}
    .cj-pill{cursor:default}
    .cj-sem{fill:transparent;cursor:crosshair}
    .cj-guia{stroke:var(--tinta);stroke-width:1;stroke-dasharray:2 3;opacity:0;transition:opacity .15s}
    .cj-ley .sep{width:6px}
    .cj-ctls{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px 22px;border-top:1px solid var(--linea);margin-top:10px;padding-top:11px}
    .cj-ctl{display:grid!important;gap:2px!important;color:var(--tinta)!important;min-width:0}
    .cj-ctl-cab{display:flex;justify-content:space-between;align-items:baseline;gap:8px}
    .cj-ctl-cab span{font-size:13px;font-weight:600;white-space:nowrap}
    .cj-ctl-cab output{font-size:15px;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}
    .cj-ctl input[type=range]{width:100%;padding:0!important;background:none!important;border:0!important;accent-color:var(--ac);height:22px;margin:0;cursor:pointer}
    .cj-ctl-pie{font-size:11.5px;color:var(--tinta-3);line-height:1.3;min-height:2.6em}
    .cj-sup{position:static;font-size:12px}
    .cj-graf{position:relative}
    .cj-sup summary{cursor:pointer;color:var(--ac);font-weight:600;list-style:none}
    .cj-sup summary::-webkit-details-marker{display:none}
    .cj-sup summary:focus-visible{outline:2px solid var(--ac);outline-offset:2px;border-radius:4px}
    .cj-sup>div{position:absolute;bottom:118px;left:18px;width:min(460px,80%);background:#fff;border:1px solid var(--linea);border-radius:11px;box-shadow:var(--sombra-alta);padding:12px 14px;display:grid;gap:8px;z-index:20;color:var(--tinta-2);line-height:1.45;white-space:normal}
    .cj-sup>div b{color:var(--tinta)}
    .cj-ctl-pie b{font-weight:600}
    .cj-ctl-pie.mal b{color:var(--mal-t)} .cj-ctl-pie.ok b{color:var(--ok-t)}
    .cj-chips{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
    .cj-chips>span{font-size:12px;color:var(--tinta-3);margin-right:2px}
    .cj-chips button{font-size:12px!important;padding:4px 10px!important;border-radius:999px;border:1px solid var(--linea-2)!important;color:var(--tinta-2)!important;background:#fff!important;transition:background .15s,border-color .15s;white-space:nowrap}
    .cj-chips button:hover{background:var(--panel-2)!important}
    .cj-chips button.on{border-color:var(--ac)!important;color:var(--ac)!important;background:var(--verde-suave)!important;font-weight:600}
    .cj-svg .tip{max-width:340px}
    .cj-hall{padding:16px 18px;display:flex;flex-direction:column;gap:10px;overflow:auto;min-height:0}
    .cj-hall>*{flex:none}
    .cj-hall-cab{display:flex;justify-content:space-between;align-items:center;gap:8px}
    .cj-hall-cab h2{font-size:16px;white-space:nowrap}
    .cj-hall-sem{display:flex;align-items:baseline;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:2px}
    .cj-hall-sem b{font-size:24px;letter-spacing:-.02em;font-weight:600}
    .cj-hall-sem span{font-size:24px;font-weight:600;font-variant-numeric:tabular-nums;letter-spacing:-.02em}
    .cj-hall p{font-size:12.5px;color:var(--tinta-2);line-height:1.45}
    .cj-hall p b{color:var(--tinta);font-weight:600}
    .cj-hall .cj-hall-r{margin-top:-6px}
    .cj-hall h3{font-size:13.5px;font-weight:600;margin-top:4px}
    .cj-fl{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:6px 10px;align-items:center;font-size:12.5px;color:var(--tinta-2);padding:10px 0;border-top:1px solid var(--linea);border-bottom:1px solid var(--linea)}
    .cj-fl b{font-variant-numeric:tabular-nums;font-weight:600;color:var(--tinta);text-align:right}
    .cj-fl b.ok-t{color:var(--ok-t)}
    .cj-fl-b{display:flex;gap:1px;height:14px}
    .cj-fl-b i{display:block;height:100%;background:var(--c);width:0;transition:width .8s var(--cj-ease)}
    .cj-fl-b i:first-child{border-radius:3px 0 0 3px} .cj-fl-b i:last-child{border-radius:0 3px 3px 0} .cj-fl-b i:only-child{border-radius:3px}
    .cj-causas{display:grid;gap:5px}
    .cj-causa{display:grid;grid-template-columns:9px minmax(0,1fr) auto;gap:8px;font-size:12.5px;align-items:baseline}
    .cj-causa span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .cj-cart a{color:var(--ac);font-weight:600;white-space:nowrap}
    .cj-hall>.cj-agenda{flex:1 1 0;min-height:0;display:flex;flex-direction:column;gap:6px;border-top:1px solid var(--linea);padding-top:10px}
    .cj-agenda ol{list-style:none;margin:0;padding:0;flex:1;min-height:0;overflow:hidden;position:relative}
    .cj-agenda li{display:grid;grid-template-columns:48px minmax(0,1fr) auto;gap:8px;align-items:baseline;font-size:12.5px;padding:5px 6px;border-radius:7px}
    .cj-agenda li.on{background:rgba(210,70,60,.07)} .cj-agenda li.on :is(.f,small){color:var(--tinta-2)}
    .cj-agenda li[hidden],.cj-hall>.cj-agenda[hidden]{display:none}
    .cj-agenda .f{color:var(--tinta-3);font-variant-numeric:tabular-nums}
    .cj-agenda .n{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .cj-agenda small{color:var(--tinta-3);font-size:11.5px;margin-left:6px}
    .cj-agenda b{font-weight:600;font-variant-numeric:tabular-nums}
    .cj-causa i{width:9px;height:9px;border-radius:2px;background:var(--c);transform:translateY(1px)}
    .cj-causa small{color:var(--tinta-3);margin-left:6px;font-size:11.5px;white-space:nowrap}
    .cj-causa b{font-variant-numeric:tabular-nums;font-weight:600}
    .cj-acc{display:grid;gap:6px}
    .cj-acc>div{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 10px;align-items:center;padding:9px 10px;border:1px solid var(--linea);border-radius:10px;background:var(--hundido);transition:border-color .2s,background .2s}
    .cj-acc>div.on{border-color:var(--ac);background:var(--verde-suave)}
    .cj-acc p{font-size:12.5px;color:var(--tinta)!important;line-height:1.38}
    .cj-acc small{display:block;font-size:11.5px;color:var(--tinta-2);margin-top:2px}
    .cj-acc small b{color:var(--ok-t)!important;font-weight:600}
    .cj-acc button{font-size:12.5px!important;padding:6px 11px!important;border-radius:8px;border:1px solid var(--linea-2)!important;background:#fff!important;white-space:nowrap;font-weight:600}
    .cj-acc .on button{background:var(--ac)!important;color:#fff!important;border-color:var(--ac)!important}
    .cj-acc a{font-size:12.5px;color:var(--ac);font-weight:600;white-space:nowrap}
    .cj-min{display:grid;gap:4px;margin-top:8px}
    .cj-min div{display:grid;grid-template-columns:62px 1fr 74px;gap:8px;align-items:center;font-size:12px}
    .cj-min i{display:block;height:12px;border-radius:3px;background:var(--ac);transition:width .4s}
    .cj-min i.mal{background:var(--mal)}
    @container (max-width:1340px){.cj-cab{grid-template-columns:repeat(4,minmax(0,1fr))}.cj-tit{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}.cj-k-v{font-size:23px}.cj-cuerpo{grid-template-columns:minmax(0,1fr) 320px}.cj-ctls{gap:8px 16px}.cj-chips>span{display:none}}
    /* en angosto: título visible, indicadores de a dos y la gráfica encima del hallazgo */
    @container (max-width:1000px){.cj{height:auto;min-height:0}.cj-cab{grid-template-columns:repeat(2,minmax(0,1fr))}.cj-tit{position:static;width:auto;height:auto;clip:auto;grid-column:1/-1}.cj-k-l{white-space:normal}.cj-cuerpo{grid-template-columns:minmax(0,1fr)}.cj-svg{flex:none;min-height:340px}.cj-ctls{grid-template-columns:repeat(2,minmax(0,1fr))}.cj-ctl input[type=range]{height:24px}.cj-hall>.cj-agenda{flex:none}}
    @container (max-width:520px){.cj-graf .panel-cab{flex-wrap:wrap}.cj-ctls{grid-template-columns:minmax(0,1fr)}.cj-ctl-pie{min-height:0}.cj-sup>div{width:auto;right:18px}}
    @media (max-height:860px){.cj-hall h3{margin-top:0}.cj-fl{padding:7px 0}.cj-k{padding:10px 13px}.cj-k-v{font-size:22px}.cj-hall{gap:8px;padding:13px 15px}.cj-acc>div{padding:7px 9px}.cj-hall-sem b,.cj-hall-sem span{font-size:21px}}
  `);

  const kpi = (id, l, v, n) => `<div class="cj-k" id="cj-k-${id}"><span class="cj-k-l">${l}</span><span class="cj-k-v num">${v}</span><span class="cj-k-n">${n}</span></div>`;
  const rango = (s, z = 1.28) => [s.saldo - z * s.sigma, s.saldo + z * s.sigma];
  const fSemana = s => `${s.inicio.getDate()}${s.inicio.getMonth() === s.fin.getMonth() ? '' : ' ' + G.MESES[s.inicio.getMonth()]} al ${G.fecha(s.fin)}`;
  const tasa = v => '$' + G.n(v);
  const mill = v => (v < 0 ? '−' : '') + G.mill(Math.abs(v));
  const signo = v => (v >= 0 ? '+' : '−') + mill(Math.abs(v));
  const fx = ev => ev.tipo === 'eur' ? `EUR ${G.n(ev.monto * ev.frac)}` : ev.tipo === 'usd' ? `USD ${G.n(ev.monto * ev.frac)}` : '';

  const CONTROLES = [
    { k: 'usd', nombre: 'Dólar', min: 3600, max: 4800, paso: 5, f: tasa, pista: `Tasa de referencia del ${TASAS.fecha}, la misma de Compras. Mueve los giros en USD.` },
    { k: 'eur', nombre: 'Euro', min: 4100, max: 5400, paso: 5, f: tasa, pista: `Tasa de referencia del ${TASAS.fecha}, la misma de Compras. Mueve los giros en EUR.` },
    { k: 'dso', nombre: 'Días de recaudo', min: 28, max: 60, paso: 1, f: v => v + ' días', pista: 'Lo que tardan hoy los clientes en pagar.' },
    { k: 'desc', nombre: 'Pronto pago', min: 0, max: 4, paso: 0.5, f: v => v ? G.dec(v, 1) + ' %' : 'Sin descuento', pista: 'Descuento por pagar a 10 días.' },
  ];
  const ESCENARIOS = [
    { id: 'base', nombre: 'Hoy', e: {} },
    { id: 'fx', nombre: 'Dólar y euro 10 % más caros', e: { usd: Math.round(TASAS.USD * 1.1 / 5) * 5, eur: Math.round(TASAS.EUR * 1.1 / 5) * 5 } },
    { id: 'lento', nombre: 'Clientes pagan 8 días después', e: { dso: 47 } },
    { id: 'pronto', nombre: 'Pronto pago 2 %', e: { desc: 2 } },
  ];

  G.registrar('caja', {
    html() {
      const p = proyectar(BASE);
      return `<div class="cj">
        <div class="cj-cab">
          <div class="cj-tit"><h1 data-foco tabindex="-1">Caja a 90 días</h1><p>Semana a semana, del 2 nov 2026 al 31 ene 2027. Corte de demostración: 2 nov, 11:20.</p></div>
          ${kpi('hoy', 'Caja hoy', mill(CAJA_HOY), `En ${BANCOS.length} bancos. ${BANCOS.slice(0, 2).map(b => b[0] + ' ' + mill(b[1])).join(', ')}.`)}
          ${kpi('cierre', 'Saldo al 31 de enero', mill(p.cierre.saldo), '')}
          ${kpi('min', 'Semana más apretada', mill(p.minima.saldo), '')}
          ${kpi('fx', 'Pagos en dólares y euros', mill(exposicion(BASE)), '')}
        </div>
        <div class="cj-cuerpo">
          <section class="panel cj-graf" aria-label="Saldo de caja proyectado">
            <div class="panel-cab"><h2>Saldo de caja proyectado<span>millones de pesos, al cierre de cada semana</span></h2>
              <div class="cj-chips" role="group" aria-label="Escenarios rápidos"><span>Probar:</span>${ESCENARIOS.map(s => `<button data-esc="${s.id}" class="${s.id === 'base' ? 'on' : ''}">${s.nombre}</button>`).join('')}</div></div>
            <div class="cj-svg" id="cj-svg"><div class="cargando"><span class="girando"></span>Proyectando la caja</div></div>
            <div class="cj-ley"><span><i class="ln" style="--c:var(--ac)"></i>Saldo</span><span><i style="--c:color-mix(in srgb,var(--ac) 22%,#fff)"></i>Banda de sensibilidad (ilustrativa)</span><span><i class="ds" style="--c:var(--mal)"></i>Colchón</span><span id="cj-ley-base" style="display:none"><i class="ds" style="--c:var(--tinta-3)"></i>Escenario de hoy</span><span class="sep"></span><span><i style="--c:color-mix(in srgb,var(--ac) 55%,#fff)"></i>Recaudo</span>${CATEGORIAS.map(c => `<span><i style="--c:${c.color}"></i>${c.corto}</span>`).join('')}
              <details class="cj-sup"><summary>Supuestos</summary><div>
                <p><b>La banda no es un intervalo de confianza.</b> Es ilustrativa: al saldo esperado se le suma y resta 1,28 × ($95 M × √semanas + 1,8 % del recaudo acumulado), para ver cuánto se movería la caja si el recaudo se desvía.</p>
                <p>Ventas de $9.700 M en noviembre, $10.600 M en diciembre y $8.900 M en enero; se cobra 12 % más por IVA, neto de retenciones. Proveedores y operación: ${mill(OPERACION_DIA)} por día hábil. Nómina: $390 M por quincena. Cartera actual: la del mapa de cartera. Todas son cifras de demostración.</p></div></details></div>
            <div class="cj-ctls" role="group" aria-label="Escenario">${CONTROLES.map(c => `<label class="cj-ctl"><span class="cj-ctl-cab"><span>${c.nombre}</span><output id="cj-o-${c.k}">${c.f(BASE[c.k])}</output></span>
                <input type="range" data-k="${c.k}" min="${c.min}" max="${c.max}" step="${c.paso}" value="${BASE[c.k]}" aria-label="${c.nombre}" aria-valuetext="${c.f(BASE[c.k])}">
                <span class="cj-ctl-pie" id="cj-ef-${c.k}">${c.pista}</span></label>`).join('')}</div>
          </section>
          <section class="panel cj-hall" id="cj-hall" aria-live="polite"></section>
        </div>
      </div>`;
    },

    async montar(root, ctx) {
      const est = { ...BASE };
      const pBase = proyectar(BASE);
      let p = pBase;
      const rafs = new Set();
      const cuadro = fn => { const id = requestAnimationFrame(t => { rafs.delete(id); fn(t); }); rafs.add(id); return id; };
      ctx.alSalir(() => rafs.forEach(cancelAnimationFrame));

      // ---------- KPI que cuentan ----------
      const kv = {};
      const kpiNum = (id, valor, fmt = mill) => {
        const el = G.$(`#cj-k-${id} .cj-k-v`, root), desde = kv[id] ?? 0;
        kv[id] = valor;
        if (G.reducir || desde === valor) { el.textContent = fmt(valor); return; }
        const t0 = performance.now(), dur = 650;
        const paso = t => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(desde + (valor - desde) * e); if (k < 1 && kv[id] === valor) cuadro(paso); };
        cuadro(paso);
      };
      function pintarKpis() {
        const c = p.cierre, [a, b] = rango(c), m = p.minima;
        kpiNum('hoy', CAJA_HOY);
        kpiNum('cierre', c.saldo);
        G.$('#cj-k-cierre .cj-k-n', root).textContent = `${signo(c.saldo - CAJA_HOY)} frente a hoy. Banda ilustrativa: ${mill(a)} a ${mill(b)}.`;
        kpiNum('min', m.saldo);
        const falta = COLCHON - m.saldo;
        G.$('#cj-k-min', root).classList.toggle('mal', falta > 0);
        G.$('#cj-k-min .cj-k-n', root).innerHTML = `Semana del ${fSemana(m)}. ${falta > 0 ? `<span class="mal-t">${mill(falta)} por debajo del colchón.</span>` : `${mill(-falta)} por encima del colchón.`}`;
        kpiNum('fx', exposicion(est));
        G.$('#cj-k-fx .cj-k-n', root).textContent = `USD ${G.n(TOTAL_USD)} y EUR ${G.n(TOTAL_EUR)}. Cada $100 de más en las tasas suma ${mill((TOTAL_USD + TOTAL_EUR) * 100 / 1e6)}.`;
      }

      // ---------- controles ----------
      const inputs = G.$$('.cj-ctl input', root);
      function pintarControles() {
        CONTROLES.forEach(c => {
          const inp = G.$(`input[data-k="${c.k}"]`, root);
          if (+inp.value !== est[c.k]) inp.value = est[c.k];
          G.$(`#cj-o-${c.k}`, root).textContent = c.f(est[c.k]);
          inp.setAttribute('aria-valuetext', c.f(est[c.k]));
          const ef = G.$(`#cj-ef-${c.k}`, root);
          if (est[c.k] === BASE[c.k]) { ef.textContent = c.pista; ef.className = 'cj-ctl-pie'; return; }
          // Efecto aislado de este control sobre la semana más apretada.
          const solo = proyectar({ ...BASE, partir: est.partir, [c.k]: est[c.k] });
          const ref = proyectar({ ...BASE, partir: est.partir });
          const d = solo.minima.saldo - ref.minima.saldo;
          const extra = c.k === 'desc' ? `; cuesta ${mill(solo.costoDesc)}` : '';
          ef.innerHTML = `<b>${signo(d)}</b> en la semana más apretada${extra}`;
          ef.className = 'cj-ctl-pie ' + (Math.abs(d) < 1 ? '' : d > 0 ? 'ok' : 'mal');
        });
        const esc = ESCENARIOS.find(s => igual(est, { ...BASE, partir: s.id === 'base' ? false : est.partir, ...s.e }));
        G.$$('[data-esc]', root).forEach(b => b.classList.toggle('on', !!esc && b.dataset.esc === esc.id));
        G.$('#cj-ley-base', root).style.display = igual(est, BASE) ? 'none' : '';
      }

      // ---------- hallazgo ----------
      const hall = G.$('#cj-hall', root);
      function pintarHallazgo() {
        const m = p.minima, [a, b] = rango(m), bajo = m.saldo < COLCHON;
        const tono = bajo ? 'mal' : m.saldo < COLCHON * 1.25 ? 'alerta' : 'ok';
        const eventos = [...m.eventos].sort((x, y) => (x.tipo === 'nomina') - (y.tipo === 'nomina') || y.valor - x.valor); // la nómina es rutina: va de última
        const causas = eventos.map(ev => ({ nombre: ev.nombre.replace(/ \((España|Canadá)\)$/, '').replace(/, primera quincena de \w+|, segunda quincena de \w+/, ' (quincena)'), fx: fx(ev), valor: ev.valor, color: CATEGORIAS.find(c => c.id === catDe(ev.tipo)).color }));
        if (!causas.length) causas.push({ nombre: 'Proveedores locales y operación', valor: m.cats[0], color: CATEGORIAS[0].color });
        const maxF = Math.max(m.pag, m.rec);
        const grandes = [...new Set(eventos.filter(ev => ev.tipo !== 'nomina').map(ev => ev.corto || (ev.tipo === 'dian' ? 'los impuestos de la DIAN' : ev.nombre.toLowerCase())))];
        const frase = grandes.length > 1 ? `Coinciden ${grandes.slice(0, -1).join(', ')} y ${grandes[grandes.length - 1]}` : grandes.length ? `Pesa ${grandes[0]}` : 'Los pagos de la semana superan el recaudo';
        // Acciones: se simulan contra el mismo escenario sin la acción. Se muestra la semana original antes y después,
        // y si la más apretada cambia de fecha, también la nueva.
        const comparar = (sin, con) => {
          const w0 = sin.minima.w, despues = con.semanas[w0].saldo, nueva = con.minima;
          return `${fSemana(sin.minima)}: ${mill(sin.minima.saldo)} → <b>${mill(despues)}</b>. ` +
            (nueva.w === w0 ? 'Sigue siendo la más apretada.' : `Ahora la más apretada es la del ${fSemana(nueva)}, con ${mill(nueva.saldo)}.`);
        };
        const sinPartir = est.partir ? proyectar({ ...est, partir: false }) : p, conPartir = est.partir ? p : proyectar({ ...est, partir: true });
        const descAct = est.desc;
        const sinDesc = descAct > 0 ? proyectar({ ...est, desc: 0 }) : p, conDesc = descAct > 0 ? p : proyectar({ ...est, desc: 2 });
        const cartera = G.finanzas?.cartera?.();
        const finSem = m.w * 7 + 6;
        const mas = cartera ? cartera.mas30(finSem, Math.round((est.dso - BASE.dso) * 0.6)) : null;
        const hueco = COLCHON - m.saldo;
        const barra = lista => `<span class="cj-fl-b">${lista.map(([v, c]) => v > 0 ? `<i style="--c:${c}" data-w="${v / maxF * 100}"></i>` : '').join('')}</span>`;
        hall.innerHTML = `
          <div class="cj-hall-cab"><h2>La semana más apretada</h2><span class="chip ${tono}">${bajo ? 'Bajo el colchón' : tono === 'alerta' ? 'Justa' : 'Cubierta'}</span></div>
          <div class="cj-hall-sem"><b>${fSemana(m)}</b><span class="${bajo ? 'mal-t' : ''}">${mill(m.saldo)}</span></div>
          <p class="cj-hall-r">${bajo ? `${mill(hueco)} por debajo del colchón de ${mill(COLCHON)}.` : `${mill(-hueco)} por encima del colchón de ${mill(COLCHON)}.`} Banda de sensibilidad (ilustrativa): ${mill(a)} a ${mill(b)}.</p>
          <div class="cj-fl">
            <span>Entra</span>${barra([[m.rec, 'color-mix(in srgb,var(--ac) 55%,#fff)']])}<b class="ok-t">${mill(m.rec)}</b>
            <span>Sale</span>${barra(CATEGORIAS.map((c, i) => [m.cats[i], c.color]).reverse())}<b>${mill(m.pag)}</b>
          </div>
          <p>${frase}.</p>
          <div class="cj-causas">${causas.slice(0, 3).map(c => `<div class="cj-causa"><i style="--c:${c.color}"></i><span>${G.esc(c.nombre)}${c.fx ? `<small>${c.fx}</small>` : ''}</span><b>${mill(c.valor)}</b></div>`).join('')}</div>
          <h3>Cómo cubrirla</h3>
          <div class="cj-acc">
            <div class="${est.partir ? 'on' : ''}"><p>Pagar la mitad del giro de diciembre a United Petfood el 12 ene<small>${est.partir ? 'Aplicado. ' : ''}${comparar(sinPartir, conPartir)}</small></p><button data-accion="partir" aria-pressed="${est.partir}">${est.partir ? 'Quitar' : 'Probar'}</button></div>
            <div class="${descAct > 0 ? 'on' : ''}"><p>${descAct > 0 ? `Descuento de ${G.dec(descAct, 1)} % por pagar a 10 días` : 'Dar 2 % de descuento por pagar a 10 días'}<small>${descAct > 0 ? 'Aplicado. ' : ''}${comparar(sinDesc, conDesc)} Cuesta ${mill(conDesc.costoDesc)} en el trimestre.</small></p><button data-accion="desc" aria-pressed="${descAct > 0}">${descAct > 0 ? 'Quitar' : 'Probar'}</button></div>
          </div>
          <p class="cj-cart">${mas ? `Hay ${mill(mas.total)} de cartera con más de 30 días de mora; la proyección ya cuenta ${mill(mas.proyectado)} cobrados antes del ${G.fecha(m.fin)}, así que quedan ${mill(mas.adicional)} por recuperar.` : ''}${bajo && mas ? (hueco <= mas.adicional ? ` Recuperar ${mill(hueco)} de esos antes del ${G.fecha(m.fin)} cubre el hueco.` : ` Aun recuperándolos todos, faltarían <b>${mill(hueco - mas.adicional)}</b>: haría falta un crédito de tesorería u otra medida.`) : ''} <a href="#finanzas/cartera">Ver cartera</a></p>
          <div class="cj-agenda"><h3>Próximos pagos grandes</h3><ol>${p.semanas.flatMap(k => k.eventos).filter(ev => ev.tipo !== 'nomina').sort((x, y) => x.dia - y.dia)
            .map(ev => `<li class="${ev.semana === m.w ? 'on' : ''}"><span class="f">${G.fecha(G.masDias(ev.dia))}</span><span class="n">${G.esc(ev.nombre.replace(/ \((España|Canadá)\)$/, ''))}${fx(ev) ? `<small>${fx(ev)}</small>` : ''}</span><b>${mill(ev.valor)}</b></li>`).join('')}</ol></div>`;
        recortarAgenda();
        cuadro(() => cuadro(() => G.$$('.cj-fl-b i', hall).forEach(i => { i.style.width = i.dataset.w + '%'; })));
      }

      // La agenda ocupa el espacio que sobre: se muestran solo las filas que caben completas.
      function recortarAgenda() {
        const ag = G.$('.cj-agenda', hall); if (!ag) return;
        const ol = G.$('ol', ag), filas = [...ol.children];
        filas.forEach(li => { li.hidden = false; });
        ag.hidden = false;
        const alto = ol.clientHeight;
        filas.forEach(li => { li.hidden = li.offsetTop - ol.offsetTop + li.offsetHeight > alto; });
        ag.hidden = filas.filter(li => !li.hidden).length < 3;
      }

      // ---------- gráfico ----------
      const caja = G.$('#cj-svg', root);
      let d3;
      try { d3 = await G.lib.d3(); } catch (err) { console.error(err); }
      if (!ctx.vigente()) return;

      let dibujar;
      if (!d3) {
        // Versión mínima sin d3: barras del saldo por semana.
        caja.innerHTML = `<div class="aviso-error">No se pudo cargar la librería de gráficos (revisa la conexión a internet). Mostramos el saldo de cada semana.</div><div class="cj-min" id="cj-min"></div>`;
        dibujar = () => {
          const max = Math.max(CAJA_HOY, ...p.semanas.map(s => s.saldo));
          G.$('#cj-min', root).innerHTML = p.semanas.map(s => `<div><span>${G.fecha(s.inicio)}</span><span><i class="${s.saldo < COLCHON ? 'mal' : ''}" style="width:${Math.max(1, s.saldo / max * 100)}%"></i></span><b class="num der">${mill(s.saldo)}</b></div>`).join('');
        };
      } else {
        caja.innerHTML = '';
        const tip = G.tip(caja);
        const svg = d3.select(caja).append('svg').attr('role', 'img').attr('tabindex', 0)
          .attr('aria-label', 'Saldo de caja proyectado por semana. Usa las flechas para recorrer las semanas.');
        const defs = svg.append('defs');
        const clipBajo = defs.append('clipPath').attr('id', 'cj-bajo').append('rect');
        const clipArriba = defs.append('clipPath').attr('id', 'cj-arriba').append('rect');
        const gEjeY = svg.append('g').attr('class', 'cj-eje');
        const gEjeF = svg.append('g').attr('class', 'cj-eje');
        const gFechas = svg.append('g');
        const banda90 = svg.append('path').attr('fill', 'color-mix(in srgb, var(--ac) 10%, #fff)');
        const banda50 = svg.append('path').attr('fill', 'color-mix(in srgb, var(--ac) 20%, #fff)');
        const hueco = svg.append('path').attr('fill', 'rgba(210,70,60,.16)').attr('clip-path', 'url(#cj-bajo)');
        const colchon = svg.append('line').attr('stroke', 'var(--mal)').attr('stroke-width', 1.2).attr('stroke-dasharray', '5 4');
        const colchonT = svg.append('text').attr('text-anchor', 'end').style('fill', 'var(--mal)').style('font-weight', 600).text(`Colchón ${mill(COLCHON)}`);
        const fantasma = svg.append('path').attr('fill', 'none').attr('stroke', 'var(--tinta-3)').attr('stroke-width', 1.5).attr('stroke-dasharray', '4 4').attr('opacity', 0);
        const linea = svg.append('path').attr('fill', 'none').attr('stroke', 'var(--ac)').attr('stroke-width', 2.6).attr('stroke-linejoin', 'round').attr('clip-path', 'url(#cj-arriba)');
        const lineaR = svg.append('path').attr('fill', 'none').attr('stroke', 'var(--mal)').attr('stroke-width', 2.6).attr('stroke-linejoin', 'round').attr('clip-path', 'url(#cj-bajo)');
        const gPuntos = svg.append('g');
        const marcaMin = svg.append('g').attr('pointer-events', 'none');
        marcaMin.append('circle').attr('r', 11).attr('fill', 'rgba(210,70,60,.14)');
        marcaMin.append('circle').attr('r', 5).attr('fill', '#fff').attr('stroke', 'var(--mal)').attr('stroke-width', 2.4);
        const marcaMinT = marcaMin.append('text').attr('text-anchor', 'middle').style('font-weight', 600).style('font-size', '12px');
        const gCero = svg.append('line').attr('stroke', 'var(--linea-2)');
        const gBarras = svg.append('g');
        const gPills = svg.append('g');
        const guia = svg.append('line').attr('class', 'cj-guia');
        const gSem = svg.append('g');
        const tFlujo = svg.append('text').text('Entra (arriba) y sale (abajo) cada semana').style('font-weight', 600).style('fill', 'var(--tinta-2)');
        let semSel = null, geo = null;

        dibujar = (dur = 0) => {
          const W = caja.clientWidth, H = caja.clientHeight;
          if (!W || !H) return;
          const L = 58, R = 18, T = 14, abajo = 22;
          const hPills = 66, hFlujo = Math.max(96, Math.min(150, H * 0.26));
          const yS1 = H - abajo - hFlujo - hPills - 6; // base del gráfico de saldo
          const x = d3.scaleLinear([0, SEMANAS], [L, W - R]);
          const s = p.semanas;
          const pts = [{ i: 0, saldo: CAJA_HOY, sigma: 0 }, ...s.map((k, j) => ({ i: j + 1, saldo: k.saldo, sigma: k.sigma }))];
          const ptsB = [{ i: 0, saldo: CAJA_HOY }, ...pBase.semanas.map((k, j) => ({ i: j + 1, saldo: k.saldo }))];
          const lo = Math.min(COLCHON, d3.min(pts, d => d.saldo - 1.28 * d.sigma), d3.min(ptsB, d => d.saldo)), hi = Math.max(d3.max(pts, d => d.saldo + 1.28 * d.sigma), d3.max(ptsB, d => d.saldo));
          const y = d3.scaleLinear([lo - (hi - lo) * 0.08, hi + (hi - lo) * 0.06], [yS1, T]).nice();
          const yF0 = H - abajo - hFlujo / 2 + 4; // línea cero de flujos
          const fMax = Math.max(d3.max(s, k => k.rec), d3.max(s, k => k.pag), d3.max(pBase.semanas, k => Math.max(k.rec, k.pag)));
          const f = d3.scaleLinear([0, fMax], [0, hFlujo / 2 - 4]);
          geo = { x, y, W, H, yS1, T };
          const T_ = sel => dur ? sel.transition().duration(dur).ease(d3.easeCubicInOut) : sel.interrupt();
          const curva = d3.line().x(d => x(d.i)).y(d => y(d.saldo)).curve(d3.curveMonotoneX);
          const area = z => d3.area().x(d => x(d.i)).y0(d => y(d.saldo - z * d.sigma)).y1(d => y(d.saldo + z * d.sigma)).curve(d3.curveMonotoneX);

          clipBajo.attr('x', 0).attr('width', W).attr('y', y(COLCHON)).attr('height', Math.max(0, yS1 - y(COLCHON) + 40));
          clipArriba.attr('x', 0).attr('width', W).attr('y', -40).attr('height', y(COLCHON) + 40);
          T_(gEjeY).attr('transform', `translate(${L},0)`).call(d3.axisLeft(y).ticks(5).tickSize(-(W - L - R)).tickFormat(v => (v < 0 ? '−$' : '$') + G.n(Math.abs(v))));
          gEjeY.selectAll('text').attr('x', -8);
          gEjeF.attr('transform', `translate(${L},0)`).call(d3.axisLeft(d3.scaleLinear([-fMax, fMax], [yF0 + hFlujo / 2 - 4, yF0 - hFlujo / 2 + 4])).ticks(3).tickSize(0).tickFormat(v => v > 0 ? '+$' + G.n(v) : v < 0 ? '−$' + G.n(-v) : '0'));
          gEjeF.selectAll('text').attr('x', -8);
          gEjeF.selectAll('line').remove();
          tFlujo.attr('x', L).attr('y', yF0 - hFlujo / 2 - 4).style('font-size', '11.5px');

          T_(banda90).attr('d', area(1.28)(pts));
          T_(banda50).attr('d', area(0.67)(pts));
          T_(hueco).attr('d', d3.area().x(d => x(d.i)).y0(y(COLCHON)).y1(d => y(d.saldo)).curve(d3.curveMonotoneX)(pts));
          T_(colchon).attr('x1', L).attr('x2', W - R).attr('y1', y(COLCHON)).attr('y2', y(COLCHON));
          T_(colchonT).attr('x', W - R).attr('y', y(COLCHON) - 6);
          fantasma.attr('d', curva(ptsB));
          T_(fantasma).attr('opacity', igual(est, BASE) ? 0 : 0.9);
          T_(linea).attr('d', curva(pts));
          T_(lineaR).attr('d', curva(pts));
          const pt = gPuntos.selectAll('circle').data(pts);
          T_(pt.join('circle').attr('r', d => d.i ? 3 : 4).attr('stroke-width', 1.6).attr('stroke', 'var(--ac)'))
            .attr('cx', d => x(d.i)).attr('cy', d => y(d.saldo)).attr('fill', d => d.i ? '#fff' : 'var(--ac)');
          const m = p.minima, mx = x(m.w + 1), my = y(m.saldo);
          T_(marcaMin).attr('transform', `translate(${mx},${my})`);
          marcaMinT.attr('y', my + 26 > yS1 ? -16 : 24).text(mill(m.saldo)).style('fill', m.saldo < COLCHON ? 'var(--mal)' : 'var(--tinta)');

          // Fechas de cada semana.
          gFechas.selectAll('text').data(s).join('text').attr('text-anchor', 'middle').attr('x', k => x(k.w + 0.5)).attr('y', H - 5)
            .text(k => G.fecha(k.inicio)).style('font-weight', k => k.w === m.w ? 600 : 400).style('fill', k => k.w === m.w ? 'var(--tinta)' : null);

          // Flujos: recaudo hacia arriba, pagos hacia abajo apilados por categoría.
          gCero.attr('x1', L).attr('x2', W - R).attr('y1', yF0).attr('y2', yF0);
          const bw = Math.min(26, (x(1) - x(0)) * 0.3);
          const gs = gBarras.selectAll('g.cj-b').data(s).join(en => { const g = en.append('g').attr('class', 'cj-b'); g.append('rect').attr('class', 'r'); CATEGORIAS.forEach((c, i) => g.append('rect').attr('class', 'p' + i).attr('fill', c.color)); return g; });
          T_(gs.select('rect.r')).attr('x', k => x(k.w + 0.5) - bw - 1).attr('width', bw).attr('y', k => yF0 - f(k.rec)).attr('height', k => f(k.rec)).attr('rx', 2)
            .attr('fill', 'color-mix(in srgb, var(--ac) 55%, #fff)');
          CATEGORIAS.forEach((c, i) => {
            T_(gs.select('rect.p' + i)).attr('x', k => x(k.w + 0.5) + 1).attr('width', bw)
              .attr('y', k => yF0 + f(d3.sum(k.cats.slice(0, i)))).attr('height', k => Math.max(0, f(k.cats[i]) - (k.cats[i] > 0 ? 0.6 : 0)));
          });

          // Marcas de eventos (importaciones, prima, DIAN) entre el saldo y los flujos.
          const pills = s.flatMap(k => {
            const evs = k.eventos.filter(ev => MARCAS[ev.tipo]);
            const vistos = new Map();
            evs.forEach(ev => { const key = ev.tipo; vistos.set(key, (vistos.get(key) || []).concat(ev)); });
            return [...vistos.entries()].map(([tipo, lista], j) => ({ k, tipo, lista, j, id: k.w + tipo }));
          });
          const pw = Math.min(56, (x(1) - x(0)) - 6);
          const pg = gPills.selectAll('g.cj-pill').data(pills, d => d.id).join(en => {
            const g = en.append('g').attr('class', 'cj-pill').attr('opacity', 0);
            g.append('line').attr('stroke', 'var(--linea-2)').attr('stroke-dasharray', '2 2');
            g.append('rect').attr('rx', 9).attr('height', 18);
            g.append('text').attr('text-anchor', 'middle');
            return g;
          }, up => up, ex => ex.transition().duration(dur ? 200 : 0).attr('opacity', 0).remove());
          const colP = { eur: ['rgba(47,98,181,.1)', 'rgba(47,98,181,.35)', '#2A5397'], usd: ['rgba(47,98,181,.1)', 'rgba(47,98,181,.35)', '#2A5397'], dian: ['rgba(201,138,14,.12)', 'rgba(201,138,14,.45)', '#8A5F07'], prima: ['var(--panel-2)', 'var(--linea-2)', 'var(--tinta)'] };
          pg.attr('transform', d => `translate(${x(d.k.w + 0.5)},${yS1 + 10 + d.j * 21})`);
          T_(pg).attr('opacity', 1);
          pg.select('rect').attr('x', -pw / 2).attr('width', pw).attr('fill', d => colP[d.tipo][0]).attr('stroke', d => colP[d.tipo][1]);
          pg.select('text').attr('y', 12.5).style('fill', d => colP[d.tipo][2]).text(d => MARCAS[d.tipo]);
          pg.select('line').attr('y1', 18).attr('y2', d => yF0 - d.j * 21 - yS1 - 10 - f(d.k.rec) - 2).attr('opacity', d => d.j === d3.max(pills.filter(q => q.k === d.k), q => q.j) ? 1 : 0);

          // Zonas para pasar el mouse.
          gSem.selectAll('rect').data(s).join('rect').attr('class', 'cj-sem').attr('x', k => x(k.w)).attr('width', x(1) - x(0)).attr('y', T).attr('height', H - T - abajo + 6);
          if (semSel != null) mostrarSemana(semSel, true);
        };

        const textoSemana = k => {
          const filas = k.eventos.filter(ev => ev.tipo !== 'nomina' || true).sort((a, b) => b.valor - a.valor)
            .map(ev => `<span style="display:flex;justify-content:space-between;gap:14px"><span>${G.esc(ev.nombre)}${fx(ev) ? ` · ${fx(ev)}` : ''}</span><span class="num">${mill(ev.valor)}</span></span>`).join('');
          const [a, b] = rango(k);
          return `<b>Semana del ${fSemana(k)}</b><span style="display:flex;justify-content:space-between;gap:14px"><span>Entra</span><span class="num">${mill(k.rec)}</span></span>
            <span style="display:flex;justify-content:space-between;gap:14px"><span>Sale</span><span class="num">${mill(k.pag)}</span></span>
            <span style="display:block;opacity:.8;margin-top:4px;font-size:11.5px">${filas}<span style="display:flex;justify-content:space-between;gap:14px"><span>Proveedores y operación</span><span class="num">${mill(k.cats[0])}</span></span></span>
            <span style="display:flex;justify-content:space-between;gap:14px;border-top:1px solid rgba(255,255,255,.2);margin-top:5px;padding-top:4px"><span>Saldo al cierre</span><b class="num" style="display:inline;font-size:12.5px">${mill(k.saldo)}</b></span>
            <span style="opacity:.7;font-size:11.5px">Banda de sensibilidad (ilustrativa): ${mill(a)} a ${mill(b)}</span>`;
        };
        function mostrarSemana(w, quieto) {
          semSel = w;
          const k = p.semanas[w];
          guia.attr('x1', geo.x(w + 1)).attr('x2', geo.x(w + 1)).attr('y1', geo.T).attr('y2', geo.H - 22).style('opacity', 1);
          gPuntos.selectAll('circle').attr('r', d => d.i === w + 1 ? 5 : d.i ? 3 : 4);
          const px = geo.x(w + 0.5), py = Math.max(geo.T, geo.y(k.saldo) - 30);
          tip.mostrar(textoSemana(k), px > geo.W * 0.6 ? px - 300 : px + 8, py);
          if (!quieto) svg.attr('aria-label', `Semana del ${fSemana(k)}: entra ${mill(k.rec)}, sale ${mill(k.pag)}, saldo ${mill(k.saldo)}.`);
        }
        function ocultarSemana() {
          semSel = null; tip.ocultar(); guia.style('opacity', 0);
          gPuntos.selectAll('circle').attr('r', d => d.i ? 3 : 4);
        }
        svg.on('pointermove', ev => {
          const [mx] = d3.pointer(ev);
          const w = Math.floor(geo.x.invert(mx));
          if (w < 0 || w >= SEMANAS) return ocultarSemana();
          if (w !== semSel) mostrarSemana(w);
        }).on('pointerleave', ocultarSemana)
          .on('keydown', ev => {
            if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight' && ev.key !== 'Escape') return;
            ev.preventDefault();
            if (ev.key === 'Escape') return ocultarSemana();
            const w = semSel == null ? p.minima.w : Math.max(0, Math.min(SEMANAS - 1, semSel + (ev.key === 'ArrowRight' ? 1 : -1)));
            mostrarSemana(w);
          }).on('blur', ocultarSemana);
      }

      // ---------- recalcular ----------
      function recalcular(dur) {
        p = proyectar(est);
        dibujar(G.reducir ? 0 : dur);
        pintarKpis(); pintarControles(); pintarHallazgo();
      }
      // Animación de un escenario a otro: los controles y la curva se mueven juntos.
      let anim = 0;
      function irA(destino) {
        const desde = { ...est }, id = ++anim;
        if (G.reducir) { Object.assign(est, destino); recalcular(0); return; }
        const t0 = performance.now(), dur = 750;
        const paso = t => {
          if (id !== anim) return;
          const k = Math.min(1, (t - t0) / dur), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
          CONTROLES.forEach(c => { const v = desde[c.k] + (destino[c.k] - desde[c.k]) * e; est[c.k] = k < 1 ? Math.round(v / c.paso) * c.paso : destino[c.k]; });
          est.partir = destino.partir;
          p = proyectar(est); dibujar(0); pintarControles();
          if (k < 1) cuadro(paso); else recalcular(0);
        };
        cuadro(paso);
      }

      inputs.forEach(inp => inp.addEventListener('input', () => {
        anim++;
        est[inp.dataset.k] = +inp.value;
        recalcular(260);
      }));
      root.addEventListener('click', e => {
        const esc = e.target.closest('[data-esc]');
        if (esc) irA(esc.dataset.esc === 'base' ? { ...BASE } : { ...BASE, partir: est.partir, ...ESCENARIOS.find(s => s.id === esc.dataset.esc).e });
        const acc = e.target.closest('[data-accion]');
        if (acc) {
          if (acc.dataset.accion === 'partir') { anim++; est.partir = !est.partir; recalcular(700); }
          else irA({ ...est, desc: est.desc > 0 ? 0 : 2 }); // solo toca el descuento
        }
      });

      // Primera pintura: la curva sale plana desde la caja de hoy y se despliega.
      if (d3 && !G.reducir) {
        const real = p;
        p = { ...real, semanas: real.semanas.map(k => ({ ...k, saldo: CAJA_HOY, sigma: 0, rec: 0, pag: 0, cats: k.cats.map(() => 0) })), minima: { ...real.minima, saldo: CAJA_HOY } };
        dibujar(0);
        p = real;
        cuadro(() => dibujar(1100));
      } else dibujar(0);
      pintarKpis(); pintarControles(); pintarHallazgo();

      let medida = [caja.clientWidth, caja.clientHeight];
      const ro = new ResizeObserver(() => {
        const ahora = [caja.clientWidth, caja.clientHeight];
        if (ahora[0] === medida[0] && ahora[1] === medida[1]) return;
        medida = ahora; dibujar(0); recortarAgenda();
      });
      ro.observe(caja);
      ctx.alSalir(() => ro.disconnect());
    },
  });
})();
