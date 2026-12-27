//# allFunctionsCalledOnLoad
// Compras e importaciones · Días de inventario.
// Usa G.compras (definido en importaciones.js, que index.html carga antes): proveedores, contenedores, órdenes y la
// proyección diaria del inventario. Stock y venta diaria salen de G.productos (datos.js).
(() => {
  'use strict';
  const G = window.Gesto;
  const H = 90; // horizonte en días
  const CICLO = { importado: 60, nacional: 30 }; // días de venta que cubre cada pedido
  const CAP_40 = 24000; // kg útiles de un contenedor de 40 pies con alimento y arena

  G.estilo('cobertura', `
    .cob{position:relative;display:grid;grid-template-rows:auto auto minmax(0,1fr);gap:14px;height:100%;min-height:640px}
    .cob-cab{display:flex;align-items:flex-end;gap:14px 24px;flex-wrap:wrap}
    .cob-cab h1{font-size:22px;letter-spacing:-.02em}
    .cob-cab p{color:var(--tinta-2);font-size:13px;margin-top:2px;max-width:70ch}
    .cob-filtros{margin-left:auto;display:flex;gap:10px;align-items:center;flex-wrap:wrap}
    .cob-filtros select{padding:8px 30px 8px 12px;font-size:13px;background-color:#fff;max-width:220px;-webkit-appearance:none;appearance:none;background-image:linear-gradient(45deg,transparent 50%,var(--tinta-2) 50%),linear-gradient(135deg,var(--tinta-2) 50%,transparent 50%);background-position:calc(100% - 15px) 52%,calc(100% - 10px) 52%;background-size:5px 5px;background-repeat:no-repeat}
    .cob-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}
    .cob-kpis .kpi{padding:12px 16px}
    .cob-kpis .kpi-v{font-size:25px}
    .cob-cuerpo{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:14px;min-height:0}
    .cob-panel{display:flex;flex-direction:column;min-height:0;padding:0;overflow:hidden}
    .cob-panel-cab{display:flex;align-items:center;gap:8px 16px;padding:14px 18px 10px;flex-wrap:wrap}
    .cob-panel-cab h2{font-size:16px}
    .cob-ley{display:flex;gap:6px 14px;flex-wrap:wrap;font-size:11.5px;color:var(--tinta-2);margin-left:auto}
    .cob-ley span{display:inline-flex;align-items:center;gap:6px;white-space:nowrap}
    .cob-ley i{display:inline-block;width:16px;height:8px;border-radius:2px;background:var(--c)}
    .cob-ley i.area{background:rgba(31,107,67,.18);border-top:1.5px solid var(--verde);border-radius:0;height:7px}
    .cob-ley i.lt{background:repeating-linear-gradient(135deg,rgba(24,33,28,.13) 0 2px,transparent 2px 5px);border:1px solid var(--linea-2)}
    .cob-ley i.ped{background:repeating-linear-gradient(135deg,var(--alerta) 0 2px,rgba(201,138,14,.25) 2px 5px)}
    .cob-ley i.fut{background:repeating-linear-gradient(135deg,rgba(24,33,28,.3) 0 2px,transparent 2px 5px)}
    .cob-ley i.lim{width:8px;height:8px;transform:rotate(45deg);background:var(--alerta);border-radius:1px}
    .cob-ley i.lleg{width:9px;height:9px;border-radius:50%;background:var(--verde);box-shadow:0 0 0 2px #fff,0 0 0 3px var(--verde)}
    .cob-scroll{position:relative;flex:1;overflow:auto;min-height:0;overscroll-behavior:contain;scroll-padding-top:66px}
    .cob-g{--izq:248px;--der:170px;padding:0 18px 10px}
    .cob-g>.cob-sticky,.cob-fila{display:grid;grid-template-columns:var(--izq) minmax(0,1fr) var(--der);column-gap:14px}
    .cob-g>.cob-sticky{position:sticky;top:0;z-index:4;background:#fff;padding:4px 0 6px;border-bottom:1px solid var(--linea)}
    .cob-th{font-size:11.5px;color:var(--tinta-3);align-self:end;padding-bottom:2px}
    .cob-cal{position:relative}
    .cob-cal svg{display:block;width:100%;height:22px}
    .cob-th-cal{align-self:start;display:grid;justify-items:end;line-height:11px;font-size:10.5px;padding-top:0}
    .cob-th-cal span:first-child{display:none}
    .cob-eje{position:relative;height:28px;margin-top:4px}
    .cob-eje span{position:absolute;top:0;font-size:10.5px;color:var(--tinta-3);transform:translateX(-50%);white-space:nowrap;font-variant-numeric:tabular-nums}
    .cob-eje span.mes{top:14px;font-weight:600;color:var(--tinta-2);transform:none}
    .cob-eje span.hoy{color:var(--verde);font-weight:600;transform:none}
    /* La fila que no está a la vista no se dibuja. El margen deja ver la marca verde de la elegida, que va por fuera; sin él, se recorta. */
    @supports (overflow-clip-margin:18px){.cob-fila{content-visibility:auto;overflow-clip-margin:18px}}
    .cob-fila{align-items:center;height:34px;border-bottom:1px solid var(--linea);cursor:pointer;position:relative;transition:background .12s}
    .cob-fila:hover,.cob-fila:focus-visible{background:var(--hundido)}
    .cob-fila:focus-visible{outline:2px solid var(--ac);outline-offset:-2px}
    .cob-fila.on{background:var(--verde-suave)}
    .cob-fila.on::before{content:'';position:absolute;left:-18px;top:4px;bottom:4px;width:3px;border-radius:0 2px 2px 0;background:var(--verde)}
    .cob-ref{display:flex;align-items:center;gap:9px;min-width:0}
    .cob-ref .cmp-foto{width:28px;height:28px;border-radius:7px}
    .cob-ref .cmp-foto img{padding:2px}
    .cob-ref-t{min-width:0;line-height:1.2}
    .cob-ref-t b{display:block;font-size:12.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .cob-ref-t small{display:block;font-size:11px;color:var(--tinta-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .cob-carril{position:relative;height:30px}
    .cob-lt{position:absolute;left:0;top:2px;bottom:2px;background:repeating-linear-gradient(135deg,rgba(24,33,28,.075) 0 2px,transparent 2px 6px);border-right:1px dashed rgba(24,33,28,.28);pointer-events:none}
    .cob-carril svg{position:absolute;inset:2px 0 0 0;width:100%;height:28px;overflow:visible}
    .cob-g.entra .cob-carril svg{animation:cob-dibuja 1.1s cubic-bezier(.3,.7,.2,1) backwards;animation-delay:calc(var(--i) * 28ms)}
    .cob-g.entra .cob-q,.cob-g.entra .cob-lleg,.cob-g.entra .cob-lim{animation:cob-aparece .4s ease-out backwards;animation-delay:calc(var(--i) * 28ms + 700ms)}
    @keyframes cob-dibuja{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}
    @keyframes cob-aparece{from{opacity:0}}
    .cob-carril .area{fill:rgba(31,107,67,.16)}
    .cob-carril .linea{fill:none;stroke:var(--verde);stroke-width:1.5;vector-effect:non-scaling-stroke;stroke-linejoin:round}
    .cob-q{position:absolute;bottom:2px;height:9px;border-radius:2px;pointer-events:none;transition:opacity .4s}
    .cob-q.mal{background:var(--mal);bottom:1px;height:12px;display:flex;align-items:center;justify-content:center;color:#fff;font-size:10px;font-weight:600;overflow:hidden;white-space:nowrap}
    .cob-q.ped{background:repeating-linear-gradient(135deg,var(--alerta) 0 2px,rgba(201,138,14,.28) 2px 5px)}
    .cob-q.fut{background:repeating-linear-gradient(135deg,rgba(24,33,28,.32) 0 2px,transparent 2px 5px)}
    .cob-lim{position:absolute;bottom:0;width:9px;height:9px;margin-left:-4.5px;transform:rotate(45deg);background:#fff;border:1.5px solid var(--tinta-3);z-index:1}
    .cob-lim.ped{border-color:var(--alerta);background:var(--alerta)}
    .cob-lleg{position:absolute;top:1px;width:9px;height:9px;margin-left:-4.5px;border-radius:50%;background:var(--verde);box-shadow:0 0 0 2px #fff;z-index:1}
    .cob-lleg.nac{background:#fff;border:2px solid var(--verde)}
    .cob-lleg.tarde{background:var(--mal)}
    .cob-lleg.sim{background:var(--alerta);animation:cob-pop .5s ease-out}
    @keyframes cob-pop{from{transform:scale(0)}}
    .cob-sit{min-width:0;display:grid;gap:1px;justify-items:start;line-height:1.2}
    .cob-sit .chip{font-size:11.5px;padding:1px 9px}
    .cob-sit small{font-size:11px;color:var(--tinta-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
    .cob-cruz{position:absolute;top:0;bottom:0;width:1px;background:var(--tinta);opacity:.35;pointer-events:none;z-index:3;display:none}
    .cob-cruz b{position:sticky;top:2px;display:block;transform:translateX(-50%);background:var(--tinta);color:#fff;font-size:11px;font-weight:600;padding:2px 7px;border-radius:6px;white-space:nowrap;width:max-content}
    .cob-vacia{padding:40px 18px;text-align:center;color:var(--tinta-2)}

    .cob-det{overflow:auto;padding:0}
    .cob-det-in{padding:18px;display:grid;gap:14px;animation:cob-det .25s ease-out}
    @keyframes cob-det{from{opacity:0;transform:translateY(4px)}}
    .cob-det-cab{display:grid;grid-template-columns:auto minmax(0,1fr);gap:12px;align-items:center}
    .cob-det-cab .cmp-foto{width:74px;height:74px;border-radius:12px}
    .cob-det-cab h2{font-size:17px;line-height:1.2}
    .cob-det-cab small{display:block;font-size:12px;color:var(--tinta-2);margin-top:3px}
    .cob-tres{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));border:1px solid var(--linea);border-radius:10px;overflow:hidden}
    .cob-tres div{padding:9px 10px;display:grid;gap:1px}
    .cob-tres div+div{border-left:1px solid var(--linea)}
    .cob-tres span{font-size:11px;color:var(--tinta-3)}
    .cob-tres b{font-size:17px;font-weight:600;font-variant-numeric:tabular-nums;letter-spacing:-.01em}
    .cob-msg{border-radius:10px;padding:11px 13px;font-size:12.5px;line-height:1.45;color:var(--tinta-2);background:var(--verde-suave);border:1px solid color-mix(in srgb,var(--verde) 22%,transparent)}
    .cob-msg b{display:block;color:var(--tinta);font-size:13.5px;margin-bottom:2px}
    .cob-msg.mal{background:rgba(210,70,60,.06);border-color:rgba(210,70,60,.3)}
    .cob-msg.ped{background:rgba(201,138,14,.07);border-color:rgba(201,138,14,.35)}
    .cob-msg a{color:var(--verde);font-weight:600}
    .cob-h3{font-size:13px;font-weight:600;display:flex;justify-content:space-between;gap:8px}
    .cob-h3 span{font-weight:400;color:var(--tinta-3);font-size:12px}
    .cob-lt-barra{display:flex;height:22px;border-radius:6px;overflow:hidden;margin-top:7px;gap:2px}
    .cob-lt-barra i{display:flex;align-items:center;justify-content:center;font-style:normal;font-size:10.5px;color:#fff;text-shadow:0 0 2px rgba(0,0,0,.25);font-weight:600;min-width:3px;background:var(--c);white-space:nowrap;overflow:hidden}
    .cob-lt-ley{display:flex;flex-wrap:wrap;gap:3px 12px;margin-top:6px;font-size:11px;color:var(--tinta-2)}
    .cob-lt-ley span{display:inline-flex;align-items:center;gap:5px}
    .cob-lt-ley i{width:8px;height:8px;border-radius:2px;background:var(--c)}
    .cob-camino{list-style:none;margin:6px 0 0;padding:0;display:grid}
    .cob-camino li{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid var(--linea);font-size:12.5px}
    .cob-camino li:last-child{border-bottom:0}
    .cob-camino i{width:9px;height:9px;border-radius:50%;background:var(--verde)}
    .cob-camino i.nac{background:#fff;border:2px solid var(--verde)}
    .cob-camino i.tarde{background:var(--mal)}
    .cob-camino small{display:block;color:var(--tinta-3);font-size:11.5px}
    .cob-camino a{color:var(--verde);font-weight:500}
    .cob-camino a:hover{text-decoration:underline}
    .cob-camino .der{text-align:right;font-variant-numeric:tabular-nums}
    .cob-sug{display:grid;gap:4px;padding:12px 13px;border-radius:10px;border:1px dashed var(--linea-2);font-size:12.5px;color:var(--tinta-2)}
    .cob-sug b{color:var(--tinta);font-size:13.5px}

    .cob-sim{display:flex;align-items:center;gap:12px;padding:8px 18px;background:rgba(201,138,14,.08);border-top:1px solid rgba(201,138,14,.25);border-bottom:1px solid rgba(201,138,14,.25);font-size:12.5px;color:#7A5506}
    .cob-sim b{color:var(--tinta)}
    .cob-sim button{margin-left:auto;font-weight:600;color:var(--tinta)!important;text-decoration:underline;white-space:nowrap}
    .cob-sim[hidden]{display:none}

    .cob-velo{position:absolute;inset:-18px -20px -20px;background:rgba(24,33,28,.28);z-index:20;opacity:0;transition:opacity .25s;pointer-events:none}
    .cob-velo.on{opacity:1;pointer-events:auto}
    .cob-oc{position:absolute;top:-18px;right:-20px;bottom:-20px;width:min(720px,94%);background:var(--fondo);z-index:21;box-shadow:var(--sombra-alta);display:flex;flex-direction:column;transform:translateX(104%);transition:transform .35s cubic-bezier(.2,.8,.2,1);visibility:hidden}
    .cob-oc.on{transform:none;visibility:visible}
    .cob-oc-cab{padding:20px 24px 14px;background:#fff;border-bottom:1px solid var(--linea);display:grid;gap:12px}
    .cob-oc-cab h2{font-size:21px;padding-right:44px}
    .cob-oc-cab h2:focus{outline:none}
    .cob-oc-cab p{font-size:12.5px;color:var(--tinta-2);margin-top:3px}
    .cob-oc-x{position:absolute;top:16px;right:18px;width:34px;height:34px;border-radius:9px;display:grid!important;place-items:center;color:var(--tinta-2)}
    .cob-oc-x:hover{background:var(--panel-2)!important;color:var(--tinta)}
    .cob-oc-res{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:0;border:1px solid var(--linea);border-radius:10px;overflow:hidden}
    .cob-oc-res div{padding:9px 12px;display:grid;gap:1px}
    .cob-oc-res div+div{border-left:1px solid var(--linea)}
    .cob-oc-res span{font-size:11px;color:var(--tinta-3)}
    .cob-oc-res b{font-size:18px;font-weight:600;font-variant-numeric:tabular-nums;letter-spacing:-.01em}
    .cob-oc-lista{flex:1;overflow:auto;padding:16px 24px;display:flex;flex-direction:column;gap:14px;min-height:0}
    .cob-orden{flex:none;background:#fff;border:1px solid var(--linea);border-radius:12px;overflow:hidden;animation:cob-det .35s ease-out backwards}
    .cob-orden-cab{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 14px;padding:13px 16px;border-bottom:1px solid var(--linea)}
    .cob-orden-cab h3{font-size:15px;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
    .cob-orden-cab small{font-size:12px;color:var(--tinta-2)}
    .cob-orden-cab .der{text-align:right}
    .cob-orden-cab .der b{display:block;font-size:17px;font-variant-numeric:tabular-nums}
    .cob-orden table{font-size:12.5px}
    .cob-orden th{font-size:11px;padding:7px 8px}
    .cob-orden th:first-child,.cob-orden td:first-child{padding-left:16px}
    .cob-orden th:last-child,.cob-orden td:last-child{padding-right:16px}
    .cob-orden td{vertical-align:middle}
    .cob-orden tr:last-child td{border-bottom:0}
    .cob-orden .refc{display:flex;align-items:center;gap:9px;min-width:0}
    .cob-orden .refc .cmp-foto{width:34px;height:34px;border-radius:8px}
    .cob-orden .refc b{display:block;font-weight:600;font-size:12.5px;line-height:1.25}
    .cob-orden .refc small{display:block;font-size:11px;color:var(--tinta-3)}
    .cob-orden .motivo{font-size:11.5px;color:var(--tinta-2)}
    .cob-orden .motivo.ped{color:#9A6A08}
    .cob-orden-pie{display:flex;align-items:center;gap:12px;padding:10px 16px;background:var(--hundido);border-top:1px solid var(--linea);font-size:12px;color:var(--tinta-2)}
    .cob-orden-pie .prog{flex:0 0 140px;height:7px}
    .cob-orden-pie .prog i{transition:width .8s ease-out}
    .cob-oc-pie{display:flex;gap:10px;align-items:center;padding:14px 24px;background:#fff;border-top:1px solid var(--linea)}
    .cob-oc-pie button{white-space:nowrap;flex:none}
    .cob-oc-pie p{font-size:11.5px;color:var(--tinta-3);margin-right:auto;max-width:44ch}
    @container (max-width:1460px){.cob-cuerpo{grid-template-columns:minmax(0,1fr) 300px}.cob-g{--izq:220px;--der:150px}.cob-ley .opc{display:none}}
    @container (max-width:1100px){.cob-cuerpo{grid-template-columns:minmax(0,1fr)}.cob-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.cob{height:auto}.cob-panel{max-height:640px}}
    /* en el teléfono la pista de 90 días se recorre hacia los lados, con la referencia fija a la izquierda */
    @container (max-width:760px){.cob-scroll{scroll-padding-left:180px}.cob-g{--izq:158px;--der:176px;min-width:796px}.cob-fila{background:#fff}.cob-ref,.cob-th-cal{position:sticky;left:0;z-index:3;background:inherit;align-self:stretch;align-content:center}.cob-oc-res{grid-template-columns:repeat(2,minmax(0,1fr))}.cob-oc-res div:nth-child(3){border-left:0}.cob-oc-pie{flex-wrap:wrap}
      .cob-oc{width:calc(100% + 40px)}.cob-oc-lista{padding:16px 12px}.cob-orden{overflow-x:auto}.cob-orden th,.cob-orden td{padding-left:6px;padding-right:6px}}
    /* la orden sugerida espera fuera de la vista: que no ensanche el lienzo */
    .lienzo:has(>.cob){overflow-x:hidden}
  `);

  const C = () => G.compras;
  const pct = d => (Math.max(0, Math.min(H, d)) / H * 100).toFixed(3) + '%';
  const tramos = dias => { const out = []; for (const d of dias) { const u = out.at(-1); if (u && d === u[1] + 1) u[1] = d; else out.push([d, d]); } return out; };
  const plural = (n, a, b) => `${G.n(n)} ${n === 1 ? a : b}`;
  const MARCA_CORTA = r => r.titulo.replace(/^(Arena|Lata|Snacks) /, '');
  const rango = (a, b) => { const fa = G.masDias(a), fb = G.masDias(b); return fa.getMonth() === fb.getMonth() ? `${fa.getDate()} a ${fb.getDate()} ${G.MESES[fb.getMonth()]}` : `${G.fecha(fa)} a ${G.fecha(fb)}`; };

  const extrasDe = ordenes => { const ex = {}; for (const o of ordenes) for (const l of o.lineas) (ex[l.r.sku] ||= []).push({ d: o.llega, q: l.q }); return ex; };
  // Sugerencia de orden de compra para lo que hay que pedir en los próximos 21 días (más el relleno del contenedor).
  const sugerir = () => {
    const M = C();
    const porProv = new Map();
    for (const r of M.refs) {
      const s = M.situacion(r.sku);
      if (s.tipo !== 'pedir') continue;
      const lista = porProv.get(r.prov.id) || []; lista.push({ r, s, motivo: 'pedir' }); porProv.set(r.prov.id, lista);
    }
    const ordenes = [];
    for (const [pid, lineas] of porProv) {
      const prov = M.proveedor(pid), A = prov.ltTotal, ciclo = prov.nacional ? CICLO.nacional : CICLO.importado;
      const cantidad = (l, dias) => { const inv = l.s.inv[A - 1] ?? 0; return Math.max(l.r.empaque, Math.ceil(Math.max(0, l.r.ventaDia * dias - inv) / l.r.empaque) * l.r.empaque); };
      for (const l of lineas) l.q = cantidad(l, ciclo);
      if (!prov.nacional) {
        // completar el contenedor con lo siguiente que se va a necesitar del mismo proveedor
        let kg = lineas.reduce((s, l) => s + l.q * l.r.kg, 0);
        const extra = M.refs.filter(r => r.prov.id === pid && !lineas.some(l => l.r === r)).map(r => ({ r, s: M.situacion(r.sku), motivo: 'llenar' })).sort((a, b) => (a.s.limite ?? 999) - (b.s.limite ?? 999));
        for (const l of extra) {
          if (kg / CAP_40 >= 0.82) break;
          l.q = Math.max(cantidad(l, ciclo), Math.round(l.r.ventaDia * 45 / l.r.empaque) * l.r.empaque);
          const libre = CAP_40 * 0.92 - kg;
          if (l.q * l.r.kg > libre) l.q = Math.floor(libre / l.r.kg / l.r.empaque) * l.r.empaque;
          if (l.q <= 0) continue;
          lineas.push(l); kg += l.q * l.r.kg;
        }
      }
      for (const l of lineas) { l.valor = l.q * l.r.costo; l.kg = l.q * l.r.kg; }
      const valor = lineas.reduce((s, l) => s + l.valor, 0), kg = lineas.reduce((s, l) => s + l.kg, 0);
      const limite = Math.min(...lineas.filter(l => l.motivo === 'pedir').map(l => l.s.limite));
      ordenes.push({ prov, lineas, valor, kg, cop: valor * M.tasa(prov.moneda), llega: A, limite });
    }
    ordenes.sort((a, b) => a.limite - b.limite);
    // Venta protegida = venta perdida a 90 días sin el borrador menos con el borrador, en todas las referencias.
    const extra = extrasDe(ordenes);
    for (const o of ordenes) o.protege = o.lineas.reduce((s, l) => s + l.s.ventaPerdida - M.situacion(l.r.sku, extra[l.r.sku] || []).ventaPerdida, 0);
    return ordenes;
  };

  G.registrar('cobertura', {
    html() {
      const M = C();
      if (!M) return '<div class="aviso-error">Faltan los datos de compras (importaciones.js).</div>';
      const marcas = [...new Set(M.refs.map(r => r.marca))].map(id => G.marca(id));
      return `<div class="cob">
        <header class="cob-cab">
          <div><h1 data-foco tabindex="-1">Días de inventario</h1><p>Para cuántos días alcanza cada referencia con el stock, la venta diaria y lo que viene en camino, frente al tiempo que tarda su proveedor en reponer. Proyección con datos de demostración; en operación, stock y venta saldrían de SAP.</p></div>
          <div class="cob-filtros">
            <select id="cob-marca" aria-label="Filtrar por marca"><option value="">Todas las marcas</option>${marcas.map(m => `<option value="${m.id}">${G.esc(m.nombre)}</option>`).join('')}</select>
            <select id="cob-prov" aria-label="Filtrar por proveedor"><option value="">Todos los proveedores</option>${M.proveedores.map(p => `<option value="${p.id}">${G.esc(p.etiqueta)}</option>`).join('')}</select>
            <div class="segm" role="group" aria-label="Qué referencias ver"><button class="on" data-ver="todas" aria-pressed="true">Todas</button><button data-ver="urgentes" aria-pressed="false">Urgentes</button></div>
            <span id="cob-guardado"></span>${G.reporte?.boton('cobertura', 'Generar reporte', '', 'compacto') || ''}<button class="btn" data-sugerir>Sugerir orden de compra</button>
          </div>
        </header>
        <div class="cob-kpis" id="cob-kpis"></div>
        <div class="cob-cuerpo">
          <section class="panel cob-panel" aria-label="Pista de 90 días">
            <div class="cob-panel-cab"><div><h2>Cómo se agota cada referencia en los próximos 90 días</h2><p class="sutil peq" id="cob-cuenta"></p></div>
              <div class="cob-ley"><span><i class="area"></i>Días de inventario</span><span><i class="lleg"></i>Llegada</span><span class="opc"><i class="lt"></i>Tiempo de reposición</span><span><i style="--c:var(--mal)"></i>Quiebre</span><span><i class="ped"></i>Pedir ya</span><span class="opc"><i class="lim"></i>Fecha límite</span><span class="opc"><i class="fut"></i>Pedir más adelante</span></div></div>
            <div class="cob-sim" id="cob-sim" hidden></div>
            <div class="cob-scroll" id="cob-scroll"><div class="cob-g" id="cob-g"></div></div>
          </section>
          <aside class="panel cob-det" id="cob-det" aria-label="Detalle de la referencia" aria-live="polite"></aside>
        </div>
        <div class="cob-velo" id="cob-velo"></div>
        <section class="cob-oc" id="cob-oc" role="dialog" aria-modal="true" aria-labelledby="cob-oc-t" aria-hidden="true"></section>
      </div>`;
    },

    montar(root, ctx) {
      const M = C(); if (!M) return;
      const $ = s => G.$(s, root);
      const st = { marca: '', prov: '', ver: 'todas', sel: null, extra: {}, sim: null, anim: null, ordenes: null,
        base: M.refs.map(r => M.situacion(r.sku)).filter(x => x.tipo === 'quiebre' || x.tipo === 'pedir').map(x => x.r.sku) };
      const timers = [];
      ctx.alSalir(() => { cancelAnimationFrame(st.anim); timers.forEach(clearTimeout); document.removeEventListener('keydown', teclaGlobal); G.$$('.barra', document).forEach(el => { el.inert = false; }); });
      root.addEventListener('error', e => { if (e.target.tagName === 'IMG') e.target.parentElement?.classList.add('roto'); }, true);

      const sit = sku => M.situacion(sku, st.extra[sku] || []);
      const orden = { quiebre: 0, pedir: 1, vigilar: 2, ok: 3 };
      const lista = () => M.refs.map(r => ({ r, s: sit(r.sku) }))
        .filter(({ r, s }) => (!st.marca || r.marca === st.marca) && (!st.prov || r.prov.id === st.prov) && (st.ver === 'todas' || s.tipo === 'quiebre' || s.tipo === 'pedir'))
        .sort((a, b) => orden[a.s.tipo] - orden[b.s.tipo] || (a.s.limite ?? 999) - (b.s.limite ?? 999) || (a.s.q ?? 999) - (b.s.q ?? 999));

      // ---------- KPIs ----------
      const kpis = () => {
        const todas = M.refs.map(r => sit(r.sku));
        const q = todas.filter(s => s.tipo === 'quiebre'), p = todas.filter(s => s.tipo === 'pedir');
        const riesgo = st.base.reduce((s, sku) => s + sit(sku).ventaPerdida, 0);
        const antes = st.base.reduce((s, sku) => s + M.situacion(sku).ventaPerdida, 0);
        const valorInv = M.refs.reduce((s, r) => s + M.stock(r.sku) * r.precioVenta, 0), valorDia = M.refs.reduce((s, r) => s + r.ventaDia * r.precioVenta, 0);
        const prox = p.length ? p.reduce((a, b) => (a.limite < b.limite ? a : b)) : null;
        $('#cob-kpis').innerHTML =
          G.kpi('Quiebres que ya no se evitan', q.length, q.length ? `${q.map(s => MARCA_CORTA(s.r)).join(', ')}: llega tarde` : 'Ninguno', q.length ? 'mal' : 'ok') +
          G.kpi('Pedidos que vencen en 21 días', p.length, prox ? `El primero, antes del ${M.dia(prox.limite)}` : 'Todo pedido a tiempo', p.length ? 'alerta' : 'ok') +
          G.kpi('Venta en riesgo a 90 días', G.mill(riesgo / 1e6), st.sim ? `Con el borrador: baja ${G.mill((antes - riesgo) / 1e6)} desde ${G.mill(antes / 1e6)}` : `En las ${st.base.length} referencias urgentes, si no se pide`, riesgo > 0 ? 'mal' : 'ok') +
          G.kpi('Inventario para', `${G.n(valorInv / valorDia)} días`, 'Promedio ponderado por venta');
      };

      // ---------- pista ----------
      const H_CARRIL = 28;
      const yDe = (v, r) => (H_CARRIL - 2 - Math.min(v / r.ventaDia, 60) / 60 * (H_CARRIL - 4)).toFixed(2);
      const puntos = (inv, r, lleg) => {
        const llegDia = {}; for (const l of lleg) llegDia[l.d] = (llegDia[l.d] || 0) + l.q;
        const pts = []; let prev = M.stock(r.sku);
        for (let d = 0; d < H; d++) { const ini = prev + (llegDia[d] || 0); pts.push([d, ini], [d + 1, inv[d]]); prev = inv[d]; }
        return pts;
      };
      const caminos = (pts, r) => {
        const l = pts.map(([x, v], i) => `${i ? 'L' : 'M'}${x} ${yDe(v, r)}`).join('');
        return { linea: l, area: `${l}L${H} ${H_CARRIL}L0 ${H_CARRIL}Z` };
      };
      const barras = s => tramos(s.vacioH).map(([a, b]) => {
        const n = b - a + 1, cls = a < s.lt ? 'mal' : a - s.lt <= M.VENTANA ? 'ped' : 'fut';
        return `<i class="cob-q ${cls}" style="left:${pct(a)};width:${pct(n)}">${cls === 'mal' && n >= 4 ? `${n} días` : ''}</i>`;
      }).join('');
      const marcasLlegada = (s, r) => s.llegadas.filter(l => l.d < H).map(l => {
        const f = l.fuente, tarde = f?.tarde > 0, nac = f?.prov?.nacional, sim = !f;
        const t = sim ? `Borrador de compra: +${G.n(l.q)} ${r.unidad}` : `${f.numero || f.oc} · ${f.prov.corto}: +${G.n(l.q)} ${r.unidad}`;
        return `<span class="cob-lleg ${nac ? 'nac' : ''} ${tarde ? 'tarde' : ''} ${sim ? 'sim' : ''}" style="left:${pct(l.d)}" data-tip="${G.esc(`<b>${M.dia(l.d)}</b>${t}`)}"></span>`;
      }).join('');
      const situacionHtml = s => {
        const r = s.r;
        if (s.tipo === 'quiebre') return `<span class="chip mal">Quiebre ${rango(s.q, s.fin)}</span><small>Lo que viene llega tarde</small>`;
        if (s.tipo === 'pedir') return `<span class="chip alerta">Pedir antes del ${M.dia(s.limite)}</span><small>Se acaba el ${M.dia(s.q)}</small>`;
        if (s.tipo === 'vigilar') return `<span class="chip">Pedir antes del ${M.dia(s.limite)}</span><small>Alcanza hasta el ${M.dia(s.q)}</small>`;
        return `<span class="chip ok">Cubierto</span><small>Alcanza ${s.q == null ? 'más de 5 meses' : 'hasta el ' + M.dia(s.q)}</small>`;
      };
      const calendario = filas => {
        const rojo = new Array(H).fill(0), amb = new Array(H).fill(0);
        for (const { s } of filas) for (const d of s.vacioH) (d < s.lt ? rojo : amb)[d]++;
        const maxA = Math.max(1, ...amb);
        const celdas = (arr, y, col, max) => arr.map((v, d) => `<rect x="${d + 0.08}" y="${y}" width="0.84" height="0.86" fill="${v ? col : 'rgba(24,33,28,.06)'}" fill-opacity="${v ? (0.35 + 0.65 * v / max).toFixed(2) : 1}"><title>${M.dia(d)}: ${v} ${v === 1 ? 'referencia' : 'referencias'} sin producto</title></rect>`).join('');
        return `<div class="cob-cal"><svg viewBox="0 0 ${H} 2" preserveAspectRatio="none" aria-hidden="true">${celdas(rojo, 0, '#D2463C', Math.max(1, ...rojo))}${celdas(amb, 1.06, '#C98A0E', maxA)}</svg>
          <div class="cob-eje">${Array.from({ length: Math.ceil(H / 7) }, (_, i) => i * 7).map(d => `<span class="${d === 0 ? 'hoy' : ''}" style="left:${pct(d)}">${d === 0 ? 'Hoy' : G.masDias(d).getDate()}</span>`).join('')}
            ${Array.from({ length: H }, (_, d) => d).filter(d => G.masDias(d).getDate() === 1).map(d => `<span class="mes" style="left:${pct(d)}">${G.MESES[G.masDias(d).getMonth()]}${G.masDias(d).getMonth() === 0 ? ' 2027' : ''}</span>`).join('')}
            <span class="mes" style="left:0">nov</span></div></div>`;
      };
      const pintarPista = () => {
        const filas = lista();
        const g = $('#cob-g');
        $('#cob-cuenta').textContent = `${plural(filas.length, 'referencia', 'referencias')}, de la más urgente a la más tranquila`;
        g.innerHTML = `<div class="cob-sticky"><span class="cob-th cob-th-cal"><span>Días sin producto</span><span>Quiebre</span><span>Si no se pide</span></span>${calendario(filas)}<span class="cob-th">Qué hacer</span></div>
          ${filas.length ? filas.map(({ r, s }, i) => {
            const { linea, area } = caminos(puntos(s.inv, r, s.llegadas), r);
            return `<div class="cob-fila ${r.sku === st.sel ? 'on' : ''}" style="--i:${i}" data-sku="${r.sku}" tabindex="0" role="button" aria-label="${G.esc(`${r.titulo}: ${s.tipo === 'ok' ? 'cubierto' : s.tipo === 'quiebre' ? 'quiebre' : 'pedir antes del ' + M.dia(s.limite)}`)}">
              <span class="cob-ref">${M.foto(r)}<span class="cob-ref-t"><b>${G.esc(MARCA_CORTA(r))}</b><small>${G.esc(r.prov.corto)} ${r.prov.cod} · ${s.lt} días</small></span></span>
              <span class="cob-carril"><span class="cob-lt" style="width:${pct(s.lt)}"></span>
                <svg viewBox="0 0 ${H} ${H_CARRIL}" preserveAspectRatio="none" aria-hidden="true"><path class="area" d="${area}"/><path class="linea" d="${linea}"/></svg>
                ${barras(s)}${marcasLlegada(s, r)}${(s.tipo === 'pedir' || s.tipo === 'vigilar') && s.limite < H ? `<span class="cob-lim ${s.tipo === 'pedir' ? 'ped' : ''}" style="left:${pct(s.limite)}" data-tip="${G.esc(`<b>Pedir antes del ${M.dia(s.limite)}</b>Después de esta fecha el pedido llega tarde`)}"></span>` : ''}</span>
              <span class="cob-sit">${situacionHtml(s)}</span></div>`;
          }).join('') : '<p class="cob-vacia">Ninguna referencia cumple el filtro.</p>'}
          <span class="cob-cruz" id="cob-cruz"><b></b></span>`;
      };

      // ---------- detalle ----------
      const COL_LT = ['#1F6B43', '#4E8C69', '#8DB79C', '#C3D8CA'];
      const detalle = () => {
        const r = M.ref(st.sel); if (!r) return;
        const s = sit(r.sku), p = r.prov;
        const nombresLt = ['Producción', 'Mar', 'Puerto y aduana', 'Camión'];
        let msg;
        if (s.tipo === 'quiebre') {
          const c = s.llegadas.find(l => l.d > s.q)?.fuente;
          msg = `<div class="cob-msg mal"><b>Se queda sin producto del ${rango(s.q, s.fin)}.</b>Un pedido nuevo tardaría ${s.lt} días: ya no alcanza. ${c ? `Lo que viene es el contenedor ${c.numero || c.oc}${c.tarde > 0 ? `, con ${c.tarde} días de retraso frente al plan` : ''}. ` : ''}Conviene pedir prioridad a la naviera y avisar a los clientes con pedidos abiertos. Venta en riesgo: ${G.mill(s.ventaPerdida / 1e6)}.${c?.numero ? ` <a href="#compras/importaciones/${c.id}">Ver el contenedor</a>` : ''}</div>`;
        } else if (s.tipo === 'pedir') msg = `<div class="cob-msg ped"><b>Hay que pedir antes del ${M.dia(s.limite)}.</b>Con lo que hay y lo que viene alcanza hasta el ${M.dia(s.q)}. Como ${p.corto} tarda ${s.lt} días en reponer, un pedido después de esa fecha deja la referencia sin producto.</div>`;
        else if (s.tipo === 'vigilar') msg = `<div class="cob-msg"><b>Alcanza hasta el ${M.dia(s.q)}.</b>Hay tiempo: el pedido se puede hacer hasta el ${M.dia(s.limite)}.</div>`;
        else msg = `<div class="cob-msg"><b>Cubierta ${s.q == null ? 'por más de 5 meses' : `hasta el ${M.dia(s.q)}`}.</b>Con el stock y lo que viene en camino no hay que pedir por ahora.</div>`;
        // qué contenedor evita el quiebre (cruce con Contenedores en el mar)
        const salva = s.tipo !== 'quiebre' && s.llegadas.filter(l => l.fuente?.numero).map(l => ({ c: l.fuente, q: M.proyectar(r.sku, { sin: l.fuente.id }).quiebre })).find(x => x.q != null && x.q >= x.c.bodega && x.q - x.c.bodega <= 21);
        if (salva) msg = msg.replace('</div>', ` <br>Según la proyección, sin el contenedor <a href="#compras/importaciones/${salva.c.id}">${salva.c.numero}</a> se acabaría el ${M.dia(salva.q)}; entra a la bodega el ${M.dia(salva.c.bodega)}.</div>`);
        const sug = (() => {
          if (s.tipo !== 'pedir' && s.tipo !== 'vigilar') return '';
          const ciclo = p.nacional ? CICLO.nacional : CICLO.importado, inv = s.inv[p.ltTotal - 1] ?? 0;
          const q = Math.max(r.empaque, Math.ceil(Math.max(0, r.ventaDia * ciclo - inv) / r.empaque) * r.empaque);
          return `<div class="cob-sug"><span>Sugerencia</span><b>Pedir ${G.n(q)} ${r.unidad} a ${G.esc(p.corto)}</b>Cubren ${ciclo} días de venta. Si se piden hoy llegan el ${M.dia(p.ltTotal)}. Valor: ${M.dinero(q * r.costo, p.moneda)}${p.moneda !== 'COP' ? ` (${G.mill(q * r.costo * M.tasa(p.moneda) / 1e6)})` : ''}.</div>`;
        })();
        const lleg = s.llegadas.filter(l => l.d >= 0);
        $('#cob-det').innerHTML = `<div class="cob-det-in">
          <div class="cob-det-cab">${M.foto(r)}<div><h2>${G.esc(r.titulo)}</h2><small>${G.esc(r.marcaObj?.nombre || '')} · ${r.sku}</small><small><span class="cmp-pais">${p.cod}</span> ${G.esc(p.nombre)}${p.real ? (p.ilustrativa ? '<span class="cmp-demo">planta ilustrativa</span>' : '') : '<span class="cmp-demo">dato de demo</span>'}</small></div></div>
          <div class="cob-tres"><div><span>Stock en Cota</span><b>${G.n(M.stock(r.sku))}</b></div><div><span>Venta diaria</span><b>${G.n(r.ventaDia)}</b></div><div><span>Alcanza para</span><b>${G.dec(r.cobertura)} días</b></div></div>
          ${msg}
          <div><div class="cob-h3">Tiempo de reposición<span>${s.lt} días</span></div>
            <div class="cob-lt-barra">${p.lt.map((d, i) => d ? `<i style="--c:${COL_LT[i]};flex:${d}" title="${nombresLt[i]}: ${d} días">${d >= 3 ? d : ''}</i>` : '').join('')}</div>
            <div class="cob-lt-ley">${p.lt.map((d, i) => d ? `<span><i style="--c:${COL_LT[i]}"></i>${nombresLt[i]} ${d} d</span>` : '').join('')}</div></div>
          <div><div class="cob-h3">En camino<span>${lleg.length ? plural(lleg.reduce((a, l) => a + l.q, 0), r.unidad.replace(/s$/, ''), r.unidad) : 'nada'}</span></div>
            ${lleg.length ? `<ul class="cob-camino">${lleg.map(l => { const f = l.fuente; return `<li><i class="${f?.prov?.nacional ? 'nac' : ''} ${f?.tarde > 0 ? 'tarde' : ''}"></i>
              <span>${f ? (f.numero ? `<a href="#compras/importaciones/${f.id}">${f.numero}</a>` : `<b>${f.oc}</b>`) : '<b>Borrador de compra</b>'}<small>${f ? (f.numero ? `${f.eta < 0 ? 'Ya en Colombia' : 'En el mar'}, ${f.naviera}${f.tarde > 0 ? `, ${f.tarde} días de retraso` : ''}` : f.zarpe != null ? `En producción, zarpa ${M.dia(f.zarpe)}` : 'Camión desde el proveedor') : 'Simulación'}</small></span>
              <span class="der">${M.dia(l.d)}<small>+${G.n(l.q)}</small></span></li>`; }).join('')}</ul>` : '<p class="sutil peq" style="margin-top:6px">No hay compras en camino.</p>'}</div>
          ${sug}
        </div>`;
      };
      const seleccionar = sku => {
        st.sel = sku;
        G.$$('.cob-fila', root).forEach(f => f.classList.toggle('on', f.dataset.sku === sku));
        detalle();
      };

      // ---------- interacción ----------
      const scroll = $('#cob-scroll');
      const tip = G.tip(scroll);
      root.addEventListener('click', e => {
        const f = e.target.closest('.cob-fila'); if (f) { seleccionar(f.dataset.sku); return; }
        const v = e.target.closest('[data-ver]');
        if (v) { st.ver = v.dataset.ver; G.$$('[data-ver]', root).forEach(b => { b.classList.toggle('on', b === v); b.setAttribute('aria-pressed', b === v); }); alFiltrar(); return; }
        if (e.target.closest('[data-sugerir]')) abrirOc();
        if (e.target.closest('[data-cerrar]') || e.target.id === 'cob-velo') cerrarOc();
        if (e.target.closest('[data-aplicar]')) aplicar();
        if (e.target.closest('[data-guardar]')) {
          M.borrador = { ordenes: st.ordenes, guardado: new Date() };
          G.toast(`Borrador guardado en esta sesión de la demo: ${plural(st.ordenes.length, 'orden', 'órdenes')}. No se envía a SAP ni a los proveedores.`);
          cerrarOc(); pintarGuardado();
        }
        if (e.target.closest('[data-abrir-guardado]')) abrirOc(M.borrador.ordenes);
        if (e.target.closest('[data-quitar]')) quitarSim();
      });
      root.addEventListener('keydown', e => { const f = e.target.closest('.cob-fila'); if (f && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); seleccionar(f.dataset.sku); } });
      const alFiltrar = () => {
        pintarPista();
        const vis = lista();
        if (!vis.some(x => x.r.sku === st.sel)) {
          if (vis.length) seleccionar(vis[0].r.sku);
          else { st.sel = null; $('#cob-det').innerHTML = '<div class="cob-det-in"><p class="sutil">Ninguna referencia cumple el filtro. Cambia la marca, el proveedor o la vista.</p></div>'; }
        }
      };
      $('#cob-marca').addEventListener('change', e => { st.marca = e.target.value; alFiltrar(); });
      $('#cob-prov').addEventListener('change', e => { st.prov = e.target.value; alFiltrar(); });

      // cruz que sigue al ratón con la fecha, y globo con el inventario del día
      scroll.addEventListener('mousemove', e => {
        const carril = G.$('.cob-carril', scroll), cruz = $('#cob-cruz');
        if (!carril || !cruz) return;
        const rc = carril.getBoundingClientRect(), rs = scroll.getBoundingClientRect(), g = $('#cob-g').getBoundingClientRect();
        const x = e.clientX - rc.left;
        if (x < 0 || x > rc.width) { cruz.style.display = 'none'; tip.ocultar(); return; }
        const d = Math.min(H - 1, Math.floor(x / rc.width * H));
        cruz.style.display = 'block'; cruz.style.left = (e.clientX - g.left) + 'px';
        G.$('b', cruz).textContent = d === 0 ? 'Hoy' : `${C().DIAS[G.masDias(d).getDay()].slice(0, 3)} ${M.dia(d)}`;
        const marca = e.target.closest('[data-tip]');
        const fila = e.target.closest('.cob-fila');
        const px = e.clientX - rs.left, py = e.clientY - rs.top + scroll.scrollTop;
        if (marca) tip.mostrar(marca.dataset.tip, px, py);
        else if (fila) {
          const r = M.ref(fila.dataset.sku), s = sit(r.sku), v = s.inv[d];
          tip.mostrar(`<b>${G.esc(MARCA_CORTA(r))}</b>${M.dia(d)}: ${v > 0 ? `${G.n(v)} ${r.unidad}, ${G.n(v / r.ventaDia)} días` : 'sin producto'}`, px, py);
        } else tip.ocultar();
      });
      scroll.addEventListener('mouseleave', () => { const cruz = $('#cob-cruz'); if (cruz) cruz.style.display = 'none'; tip.ocultar(); });

      // ---------- borrador de orden de compra ----------
      const ocEl = $('#cob-oc'), velo = $('#cob-velo');
      let focoAntes = null;
      const teclaGlobal = e => {
        if (!ocEl.classList.contains('on')) return;
        if (e.key === 'Escape') { e.preventDefault(); cerrarOc(); return; }
        if (e.key !== 'Tab') return;
        const f = G.$$('button, a[href], select, input, [tabindex]:not([tabindex="-1"])', ocEl).filter(x => !x.disabled && x.offsetParent);
        if (!f.length) return;
        const a = f[0], z = f.at(-1);
        if (!ocEl.contains(document.activeElement)) { e.preventDefault(); a.focus(); }
        else if (e.shiftKey && (document.activeElement === a || document.activeElement.id === 'cob-oc-t')) { e.preventDefault(); z.focus(); }
        else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
      };
      const fondo = () => [G.$('.cob-cab', root), G.$('.cob-kpis', root), G.$('.cob-cuerpo', root), ...G.$$('.barra', document)].filter(Boolean);
      document.addEventListener('keydown', teclaGlobal);
      const pintarGuardado = () => {
        const b = M.borrador;
        $('#cob-guardado').innerHTML = b ? `<button class="btn-sec" data-abrir-guardado>Borrador guardado, ${plural(b.ordenes.length, 'orden', 'órdenes')}</button>` : '';
      };
      const abrirOc = guardadas => {
        st.ordenes = guardadas || sugerir();
        const os = st.ordenes;
        const totalCop = os.reduce((s, o) => s + o.cop, 0), protege = os.reduce((s, o) => s + o.protege, 0), lineas = os.reduce((s, o) => s + o.lineas.length, 0);
        const primera = os.length ? Math.min(...os.map(o => o.llega)) : 0, ultima = os.length ? Math.max(...os.map(o => o.llega)) : 0;
        ocEl.innerHTML = `<div class="cob-oc-cab">
            <div><h2 id="cob-oc-t" tabindex="-1">Borrador de órdenes de compra</h2><p>Para todo lo que hay que pedir en los próximos 21 días. Cantidades para ${CICLO.importado} días de venta en lo importado y ${CICLO.nacional} en lo nacional, con la venta diaria de los últimos 28 días.</p></div>
            <button class="cob-oc-x" data-cerrar aria-label="Cerrar"><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M2 2l10 10M12 2L2 12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></button>
            <div class="cob-oc-res"><div><span>Órdenes</span><b>${os.length}</b></div><div><span>Referencias</span><b>${lineas}</b></div><div><span>Valor total</span><b>${G.mill(totalCop / 1e6)}</b></div><div><span>Venta que protege</span><b>${G.mill(protege / 1e6)}</b></div></div>
          </div>
          <div class="cob-oc-lista">${os.length ? os.map((o, i) => {
            const lleno = o.kg / CAP_40;
            return `<article class="cob-orden" style="animation-delay:${i * 70}ms">
              <div class="cob-orden-cab"><div><h3><span class="cmp-pais">${o.prov.cod}</span>${G.esc(o.prov.nombre)}${o.prov.real ? (o.prov.ilustrativa ? '<span class="cmp-demo">planta ilustrativa</span>' : '') : '<span class="cmp-demo">dato de demo</span>'}</h3>
                <small>Pedir antes del ${M.dia(o.limite)} · si se envía hoy llega a la bodega el <b>${C().DIAS[G.masDias(o.llega).getDay()]} ${M.dia(o.llega)}</b>${o.prov.nacional ? ', en camión' : `, por ${C().puertos[o.prov.destino].nombre}`}</small></div>
                <div class="der"><b>${M.dinero(o.valor, o.prov.moneda)}</b><small>${o.prov.moneda !== 'COP' ? G.mill(o.cop / 1e6) + ' · ' : ''}${G.dec(o.kg / 1000)} t</small></div></div>
              <table><thead><tr><th>Referencia</th><th class="der">Cantidad</th><th class="der">Valor</th><th>Por qué</th></tr></thead><tbody>
                ${o.lineas.map(l => `<tr><td><span class="refc">${M.foto(l.r)}<span><b>${G.esc(l.r.titulo)}</b><small>${l.r.sku} · ${G.dec(l.kg / 1000)} t</small></span></span></td>
                  <td class="der">${G.n(l.q)}<br><small class="sutil">${l.r.unidad}</small></td><td class="der">${M.dinero(l.valor, o.prov.moneda)}</td>
                  <td class="motivo ${l.motivo === 'pedir' ? 'ped' : ''}">${l.motivo === 'pedir' ? `Se acaba el ${M.dia(l.s.q)}` : 'Completa el contenedor'}</td></tr>`).join('')}
              </tbody></table>
              <div class="cob-orden-pie">${o.prov.nacional ? `<span>Entrega del proveedor en Cota. Tiempo de reposición: ${o.llega} días.</span>` : `<span class="prog"><i style="width:0" data-lleno="${Math.min(100, lleno * 100).toFixed(0)}%"></i></span><span>Un contenedor de 40 pies, ${G.pct(lleno * 100, 0)} lleno${lleno < 0.7 ? `. Cabe más: hasta ${G.n(Math.floor((CAP_40 * 0.92 - o.kg) / 1000))} t adicionales` : ''}</span>`}</div>
            </article>`;
          }).join('') : '<p class="sutil">No hay nada que pedir en los próximos 21 días.</p>'}</div>
          <div class="cob-oc-pie"><p>Llegadas entre el ${M.dia(primera)} y el ${M.dia(ultima)}. Nada se envía a SAP ni a los proveedores sin aprobación.</p>
            <button class="btn-sec" data-guardar>Guardar borrador (demo)</button><button class="btn" data-aplicar>Ver el efecto en la pista</button></div>`;
        focoAntes = document.activeElement;
        fondo().forEach(el => { el.inert = true; });
        ocEl.setAttribute('aria-hidden', 'false');
        velo.classList.add('on'); ocEl.classList.add('on');
        timers.push(setTimeout(() => G.$$('[data-lleno]', ocEl).forEach(i => { i.style.width = i.dataset.lleno; }), 250));
        G.$('#cob-oc-t', ocEl).focus({ preventScroll: true });
      };
      const cerrarOc = () => {
        velo.classList.remove('on'); ocEl.classList.remove('on'); ocEl.setAttribute('aria-hidden', 'true');
        fondo().forEach(el => { el.inert = false; });
        focoAntes?.focus?.({ preventScroll: true });
      };

      // aplica el borrador: los carriles se rellenan con una transición
      const animarCambio = cambio => {
        const antes = {};
        for (const r of M.refs) antes[r.sku] = sit(r.sku).inv.slice();
        cambio();
        kpis();
        const filas = lista();
        pintarPista();
        if (G.reducir) return;
        const objetivos = filas.map(({ r, s }) => ({ r, s, a: antes[r.sku], b: s.inv, el: G.$(`.cob-fila[data-sku="${r.sku}"]`, root) })).filter(o => o.el && o.a.some((v, i) => v !== o.b[i]));
        if (!objetivos.length) return;
        for (const o of objetivos) { o.lin = G.$('.linea', o.el); o.are = G.$('.area', o.el); G.$$('.cob-q', o.el).forEach(q => { q.style.opacity = 0; }); }
        const ini = performance.now(), dur = 900;
        cancelAnimationFrame(st.anim);
        const paso = ahora => {
          const k = Math.min(1, (ahora - ini) / dur), e = 1 - Math.pow(1 - k, 3);
          for (const o of objetivos) {
            const inv = o.a.map((v, i) => v + (o.b[i] - v) * e);
            const lleg = o.s.llegadas.map(l => ({ ...l, q: l.fuente ? l.q : l.q * e }));
            const { linea, area } = caminos(puntos(inv, o.r, lleg), o.r);
            o.lin.setAttribute('d', linea); o.are.setAttribute('d', area);
          }
          if (k < 1) st.anim = requestAnimationFrame(paso);
          else for (const o of objetivos) G.$$('.cob-q', o.el).forEach(q => { q.style.opacity = ''; });
        };
        st.anim = requestAnimationFrame(paso);
      };
      const aplicar = () => {
        const os = st.ordenes || sugerir();
        cerrarOc();
        animarCambio(() => {
          st.extra = {};
          for (const o of os) for (const l of o.lineas) (st.extra[l.r.sku] ||= []).push({ d: o.llega, q: l.q });
          st.sim = os;
        });
        const quedan = M.refs.map(r => sit(r.sku)).filter(s => s.tipo === 'pedir').length;
        const protege = os.reduce((s, o) => s + o.protege, 0);
        const sim = $('#cob-sim');
        sim.hidden = false;
        sim.innerHTML = `<span><b>Simulación con el borrador.</b> ${plural(os.length, 'orden', 'órdenes')} con ${plural(os.reduce((s, o) => s + o.lineas.length, 0), 'referencia', 'referencias')}: protege ${G.mill(protege / 1e6)} de venta a 90 días y los pedidos urgentes pasan a ${quedan}. Lo nacional se vuelve a agotar dentro de los 90 días porque cada pedido cubre un mes; el quiebre de Canada Litter no cambia.</span><button data-quitar>Quitar simulación</button>`;
        detalle();
      };
      const quitarSim = () => {
        animarCambio(() => { st.extra = {}; st.sim = null; });
        $('#cob-sim').hidden = true;
        detalle();
      };

      // ---------- arranque ----------
      const pedido = G.ruta().split('/')[2];
      kpis();
      pintarPista();
      $('#cob-g').classList.add('entra');
      timers.push(setTimeout(() => $('#cob-g')?.classList.remove('entra'), 2400));
      pintarGuardado();
      seleccionar(M.ref(pedido) ? pedido : lista()[0]?.r.sku);
      // El stock es el de la bodega compartida: si Comercial despacha o Logística recibe, la pista se recalcula.
      let pendiente = 0;
      const recalcular = () => { cancelAnimationFrame(pendiente); pendiente = requestAnimationFrame(() => { if (!ctx.vigente()) return; kpis(); pintarPista(); if (st.sel) detalle(); }); };
      ctx.alSalir(() => cancelAnimationFrame(pendiente));
      ctx.alSalir(G.escuchar?.('inventario', recalcular));
      ctx.alSalir(G.escuchar?.('reinicio', () => {
        if (ocEl.classList.contains('on')) cerrarOc();
        st.extra = {}; st.sim = null; st.ordenes = null; $('#cob-sim').hidden = true; pintarGuardado(); recalcular();
      }));
      if (M.ref(pedido)) timers.push(setTimeout(() => G.$('.cob-fila.on', root)?.scrollIntoView({ block: 'center', behavior: G.reducir ? 'auto' : 'smooth' }), 120));
    },
  });
})();
