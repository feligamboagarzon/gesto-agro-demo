//# allFunctionsCalledOnLoad
// Mapa de cartera (Administración y finanzas).
// Treemap animado con d3: cada cliente es un bloque partido por antigüedad (al día, 1 a 30, 31 a 60, más de 60 días)
// y se reagrupa por cliente, canal, región o antigüedad. Al elegir un cliente: facturas, cupo, comportamiento de pago
// y la vista previa del cobro por WhatsApp.
// Publica Gesto.finanzas.cartera(): facturas abiertas y día esperado de pago de cada una. caja.js lo usa para que el
// recaudo de la proyección de caja cuadre con esta vista.
(() => {
  'use strict';
  const G = window.Gesto;

  const EDADES = [
    { nombre: 'Al día', color: '#B7DAC3', prob: 1 },
    { nombre: '1 a 30 días', color: '#EECF86', prob: 0.97 },
    { nombre: '31 a 60 días', color: '#DF9A36', prob: 0.9 },
    { nombre: 'Más de 60 días', color: '#D2463C', prob: 0.6, blanco: true },
  ];

  // Perfil de crédito de cada cliente (inventado, coherente con su cartera en datos.js).
  // plazo y dias = plazo pactado y días promedio de pago de los últimos 3 meses; tend = cambio de esos días en 6 meses.
  const PERFIL = {
    'D1 (marca propia)': { corto: 'D1', cod: 'C10021', plazo: 60, dias: 66, tend: 1, cupo: 3000, contacto: 'Juliana Barrera', cargo: 'Tesorería', cel: '310 ··· 2291' },
    'Olímpica (marca propia)': { corto: 'Olímpica', cod: 'C10034', plazo: 60, dias: 74, tend: 6, cupo: 1500, contacto: 'Ricardo Mendoza', cargo: 'Cuentas por pagar', cel: '300 ··· 8812' },
    'CebaPets': { cod: 'C10112', plazo: 45, dias: 49, tend: -2, cupo: 1200, contacto: 'Laura Castaño', cargo: 'Tesorería', cel: '315 ··· 4407' },
    'Agrocampo': { cod: 'C10118', plazo: 45, dias: 55, tend: 3, cupo: 1100, contacto: 'Diego Salazar', cargo: 'Pagos a proveedores', cel: '316 ··· 1930' },
    'Agroinsumos Paisa': { cod: 'C20045', plazo: 30, dias: 52, tend: 9, cupo: 900, contacto: 'Hernán Restrepo', cargo: 'Gerencia', cel: '311 ··· 6024' },
    'Distrimascotas del Caribe': { corto: 'Distrimascotas', cod: 'C20051', plazo: 30, dias: 61, tend: 14, cupo: 850, contacto: 'Mauricio Peña', cargo: 'Gerencia financiera', cel: '301 ··· 7735' },
    'Pet Market Santander': { corto: 'Pet Market', cod: 'C20063', plazo: 30, dias: 38, tend: 2, cupo: 700, contacto: 'Silvia Ardila', cargo: 'Contabilidad', cel: '317 ··· 2286' },
    'Petus by Silveragro': { corto: 'Petus', cod: 'C30007', plazo: 30, dias: 33, tend: 0, cupo: 450, contacto: 'Camilo Rojas', cargo: 'Tesorería', cel: '318 ··· 5510' },
    'Café Pets': { cod: 'C20072', plazo: 30, dias: 47, tend: 5, cupo: 500, contacto: 'Paula Giraldo', cargo: 'Gerencia', cel: '312 ··· 9047' },
    'Llanopets': { cod: 'C20080', plazo: 30, dias: 51, tend: 8, cupo: 450, contacto: 'Óscar Rey', cargo: 'Administración', cel: '313 ··· 3368' },
    'Surtiagro Huila': { corto: 'Surtiagro', cod: 'C20088', plazo: 30, dias: 63, tend: 11, cupo: 400, contacto: 'Andrea Cuéllar', cargo: 'Gerencia', cel: '320 ··· 1172' },
    'Casanare Agro': { cod: 'C20091', plazo: 30, dias: 39, tend: -1, cupo: 300, contacto: 'Jhon Fredy Pérez', cargo: 'Administración', cel: '314 ··· 6650' },
    'Amazonía Pets': { cod: 'C20097', plazo: 30, dias: 72, tend: 16, cupo: 250, contacto: 'Yesid Trujillo', cargo: 'Gerencia', cel: '322 ··· 0439' },
    'Vendedores Mercado Libre': { corto: 'Mercado Libre', cod: 'G30015', plazo: 15, dias: 17, tend: 0, cupo: 300, grupo: { n: 37, tipo: 'vendedores', cada: 'Cada uno de los vendedores', rango: [2, 9],
      quienes: [['PetShop Online S.A.S.', 'Natalia Uribe', '319 ··· 2840'], ['Mascotienda Express', 'Felipe Arango', '305 ··· 1147'], ['Zoo Market Colombia', 'Sandra Molina', '310 ··· 7720']] } },
    'Clínicas veterinarias (142)': { corto: 'Clínicas veterinarias', cod: 'G40001', plazo: 30, dias: 44, tend: 4, cupo: 900, grupo: { n: 142, tipo: 'clínicas', cada: 'Cada una de las clínicas', rango: [1.4, 8.5],
      quienes: [['Clínica Veterinaria Dover', 'Dra. Marcela Ríos', '310 ··· 5531'], ['Hospital Veterinario Usaquén', 'Carlos Ortiz', '315 ··· 0928'], ['Vet Center Chicó', 'Dra. Ana Lucía Vélez', '300 ··· 6612'], ['Clínica Animal Cedritos', 'Jorge Patiño', '312 ··· 4419'], ['Clínica Huellitas Chía', 'Diana Pardo', '317 ··· 3306']] } },
    'Tiendas de barrio (1.180)': { corto: 'Tiendas de barrio', cod: 'G50001', plazo: 15, dias: 27, tend: 3, cupo: 1300, grupo: { n: 1180, tipo: 'tiendas', cada: 'Cada una de las tiendas', rango: [0.4, 2.6],
      quienes: [['Mascotas Doña Gloria', 'Gloria Cárdenas', '321 ··· 8845'], ['Agro y Mascotas Fontibón', 'Wilson Ramírez', '311 ··· 2093'], ['Granero San José Mosquera', 'Luz Dary Gómez', '314 ··· 7751'], ['Pet Shop Zipaquirá', 'Andrés Forero', '313 ··· 6602'], ['Tienda Agrícola Funza', 'Martha Rincón', '318 ··· 1184']] } },
  };
  // La ficha se busca por nombre; si cambió la razón social se prueba sin el sufijo (S.A.S., S.A., Ltda.).
  const fichaDe = n => PERFIL[n] || PERFIL[n.replace(/,?\s+(S\.?\s?A\.?(\s?S\.?)?|Ltda\.?)$/i, '')];

  const DIA = 864e5;
  const deMill = m => Math.round(m * 1e6);
  const regionDe = c => G.regiones.find(r => r.ciudad === c.ciudad || c.ciudad.startsWith(r.ciudad)) || { id: 'nacional', nombre: 'Nacional, en línea' };
  const codigo = (r, n) => Array.from({ length: n }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(r() * 32)]).join('');
  const nombreCorto = c => c.perfil.corto || c.nombre;
  // El día 0 es lunes: lo que caería en fin de semana se abona el lunes siguiente.
  const habil = d => d % 7 === 5 ? d + 2 : d % 7 === 6 ? d + 1 : d;

  // ---------- modelo ----------
  let modelo = null;
  function crearModelo() {
    const r = G.rng(20261102);
    let num = 49120;
    const clientes = G.clientes.map((c, i) => {
      const p = fichaDe(c.nombre) || { cod: 'C9' + String(i).padStart(4, '0'), plazo: 30, dias: 38, tend: 0, cupo: Math.round(c.saldo * 1.2), contacto: 'Tesorería', cargo: 'Tesorería', cel: '' };
      const retraso = Math.max(0, p.dias - p.plazo);
      const facturas = [];
      c.cartera.forEach((monto, b) => {
        if (!monto) return;
        const total = deMill(monto);
        const rangoDias = [[1, p.plazo - 1], [1, 30], [31, 60], [61, 98]][b];
        const diasDe = () => { const d = Math.round(rangoDias[0] + r() * (rangoDias[1] - rangoDias[0])); return b === 0 ? -d : d; };
        const partes = [];
        if (p.grupo) {
          const [a, z] = p.grupo.rango;
          let resto = total;
          for (let k = 0; k < 3; k++) { const v = Math.round((a + r() * (z - a)) * 1e3) * 1e3; partes.push({ valor: v, quien: p.grupo.quienes[(b + k * 2) % p.grupo.quienes.length] }); resto -= v; }
          const cuantas = Math.max(1, Math.round(resto / ((a + z) / 2 * 1e6)));
          partes.push({ valor: resto, otras: cuantas });
        } else {
          const k = Math.max(1, Math.min(b ? 4 : 5, Math.round(monto / (b ? 70 : 150))));
          const pesos = Array.from({ length: k }, () => 0.55 + r());
          const suma = pesos.reduce((s, w) => s + w, 0);
          let resto = total;
          pesos.forEach((w, j) => { const v = j === k - 1 ? resto : Math.round(total * w / suma / 1e3) * 1e3; partes.push({ valor: v }); resto -= v; });
        }
        partes.forEach(pt => {
          const dias = pt.otras ? (b === 0 ? -Math.round(p.plazo / 2) : Math.round((rangoDias[0] + rangoDias[1]) / 2)) : diasDe();
          // Día esperado de pago, contado desde hoy, según cómo paga el cliente.
          let off;
          if (dias < 0) off = -dias + retraso + Math.round((r() - 0.5) * 6);
          else {
            const falta = retraso - dias;
            off = falta > 2 ? falta : Math.round([0, r() * 5, 1 + r() * 16, 6 + r() * 45][b]);
          }
          const vence = new Date(G.HOY.getTime() - dias * DIA);
          facturas.push({
            num: pt.otras ? null : 'FE ' + (num += 3 + Math.floor(r() * 40)), valor: pt.valor, edad: b, dias, vence,
            emitida: new Date(vence.getTime() - p.plazo * DIA), off: habil(Math.max(0, off)), prob: EDADES[b].prob, otras: pt.otras || 0, quien: pt.quien || null,
          });
        });
      });
      facturas.sort((a, b) => (!!a.otras - !!b.otras) || b.dias - a.dias);
      // Días promedio de pago, nov 2025 a oct 2026: plano los primeros 6 meses y con la tendencia en los últimos 6.
      const hist = Array.from({ length: 12 }, (_, m) => {
        const base = p.dias - p.tend + (m > 5 ? p.tend * (m - 5) / 6 : 0);
        return m === 11 ? p.dias : Math.round(base + (r() - 0.5) * 4);
      });
      return { ...c, i, perfil: p, region: regionDe(c), facturas, hist, retraso, enlace: 'pagos.gestoagro.net/c/' + p.cod.slice(1) + '-' + codigo(r, 4) };
    });
    // Día en que se espera el pago. delta corre los pagos que faltan: lo que ya está por pagarse esta semana
    // casi no se mueve y el efecto crece con el plazo.
    const diaPago = (f, delta) => {
      const corr = delta * Math.min(1, f.off / 14);
      return habil(Math.round(delta >= 0 ? f.off + corr : Math.max(Math.min(f.off, 2), f.off + corr)));
    };
    const semana = Array(7).fill(0);
    clientes.forEach(c => c.facturas.forEach(f => { if (f.off < 7) semana[f.off] += f.valor * f.prob / 1e6; }));
    const venceSemana = clientes.reduce((s, c) => s + c.facturas.filter(f => f.dias <= 0 && f.dias > -7).reduce((t, f) => t + f.valor, 0), 0) / 1e6;
    return {
      clientes, recaudoDias: semana, recaudoSemana: semana.reduce((a, b) => a + b, 0), venceSemana,
      edades: EDADES.map((e, b) => G.clientes.reduce((s, c) => s + c.cartera[b], 0)),
      dso: G.carteraTotal / (G.ventasMes / 30),
      dsoHist: [35, 34, 36, 35, 36, 36, 35, 36, 37, 37, 38, Math.round(G.carteraTotal / (G.ventasMes / 30))],
      // Recaudo esperado por día (millones) desde hoy. delta corre los pagos que faltan (días de recaudo distintos a los de hoy).
      porDia(delta = 0, dias = 120) {
        const out = new Float64Array(dias);
        clientes.forEach(c => c.facturas.forEach(f => {
          const dh = diaPago(f, delta);
          if (dh < dias) out[dh] += f.valor * f.prob / 1e6;
        }));
        return out;
      },
      // Cartera con más de 30 días de mora: total, lo que la proyección ya cuenta como cobrado hasta el día `hasta`
      // y lo adicional que todavía se podría recuperar antes de esa fecha (millones).
      mas30(hasta, delta = 0) {
        let total = 0, proyectado = 0;
        clientes.forEach(c => c.facturas.forEach(f => {
          if (f.edad < 2) return;
          total += f.valor;
          if (diaPago(f, delta) <= hasta) proyectado += f.valor * f.prob;
        }));
        return { total: total / 1e6, proyectado: proyectado / 1e6, adicional: (total - proyectado) / 1e6 };
      },
    };
  }
  G.finanzas = G.finanzas || {};
  G.finanzas.cartera = () => (modelo ??= crearModelo());
  G.finanzas.EDADES = EDADES;
  G.finanzas.cobros = G.finanzas.cobros || new Map(); // cobros enviados (simulados) en esta sesión de la demo
  G.escuchar?.('reinicio', () => G.finanzas.cobros.clear());

  // ---------- estilos ----------
  G.estilo('cartera', `
    .cm{--cm-ease:cubic-bezier(.65,0,.25,1);display:grid;grid-template-columns:clamp(232px,18cqi,300px) minmax(0,1fr) clamp(340px,27cqi,430px);gap:14px;height:100%;min-height:640px}
    .cm-col{display:flex;flex-direction:column;gap:11px;min-height:0;min-width:0}
    .cm-titulo{padding:2px 2px 4px}
    .cm-titulo h1{font-size:25px;letter-spacing:-.025em;line-height:1.1}
    .cm-titulo p{font-size:12.5px;color:var(--tinta-2);margin-top:5px;display:flex;align-items:center;gap:7px}
    .cm-k{background:#fff;border:1px solid var(--linea);border-radius:var(--radio);padding:12px 15px 13px;display:grid;gap:1px;min-width:0}
    .cm-k-l{font-size:12.5px;color:var(--tinta-2);display:flex;justify-content:space-between;gap:8px;align-items:baseline}
    .cm-k-v{font-size:27px;font-weight:600;letter-spacing:-.025em;line-height:1.15;font-variant-numeric:tabular-nums;display:flex;align-items:baseline;gap:8px}
    .cm-k-v small{font-size:13px;font-weight:500;color:var(--tinta-2);letter-spacing:0}
    .cm-k-n{font-size:12px;color:var(--tinta-3);line-height:1.4}
    .cm-k svg{display:block;width:100%;height:auto;margin-top:6px;overflow:visible}
    .cm-k svg text{font-size:9.5px;fill:var(--tinta-3);font-family:var(--fuente)}
    .cm-top{flex:1;min-height:0;display:flex;flex-direction:column}
    .cm-top ol{list-style:none;margin:8px 0 0;padding:0;display:grid;gap:2px;overflow:auto;min-height:0}
    .cm-top button{width:100%;display:grid!important;grid-template-columns:16px minmax(0,1fr) auto;gap:2px 8px;align-items:center;padding:6px 6px!important;border-radius:8px;transition:background .15s}
    .cm-top button:hover,.cm-top button.on{background:var(--panel-2)!important}
    .cm-top .rk{font-size:11px;color:var(--tinta-2);font-variant-numeric:tabular-nums}
    .cm-top .nm{font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .cm-top .vl{font-size:12.5px;font-variant-numeric:tabular-nums;font-weight:600}
    .cm-top .br{grid-column:2/4;display:flex;height:5px;border-radius:3px;overflow:hidden;background:var(--panel-2)}
    .cm-top .br i{display:block;height:100%;transition:width .9s var(--cm-ease)}
    .cm-mapa{display:flex;flex-direction:column;padding:15px 18px 16px;min-height:0}
    .cm-mapa .panel-cab{margin-bottom:12px}
    .cm-mapa h2 span{font-weight:400;color:var(--tinta-2);font-size:14px;margin-left:6px}
    .cm-edades{display:flex;height:12px;border-radius:6px;overflow:hidden;gap:2px;background:#fff}
    .cm-edades i{display:block;height:100%;background:var(--c);transition:opacity .25s,flex-grow .9s var(--cm-ease);flex:var(--f) 1 0;min-width:3px;cursor:pointer}
    .cm-ley{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin:8px 0 12px}
    .cm-ley button{display:grid!important;grid-template-columns:10px 1fr;gap:0 7px;align-items:center;padding:6px 8px!important;border-radius:8px;border:1px solid transparent!important;transition:background .15s,border-color .15s,opacity .2s}
    .cm-ley button:hover{background:var(--panel-2)!important}
    .cm-ley button[aria-pressed=true]{border-color:var(--linea-2)!important;background:#fff!important;box-shadow:var(--sombra)}
    .cm-ley i{width:10px;height:10px;border-radius:3px;background:var(--c)}
    .cm-ley span{font-size:12.5px;color:var(--tinta-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .cm-ley b{grid-column:2;font-size:14px;font-variant-numeric:tabular-nums;font-weight:600;white-space:nowrap}
    .cm-ley b small{font-weight:400;color:var(--tinta-3);font-size:12px;margin-left:5px}
    .cm-filtro .cm-edades i:not(.on),.cm-filtro .cm-ley button[aria-pressed=false]{opacity:.35}
    .cm-tm{position:relative;flex:1;min-height:260px}
    .cm-h{position:absolute;left:0;top:0;border-radius:2px;transition:left .85s var(--cm-ease),top .85s var(--cm-ease),width .85s var(--cm-ease),height .85s var(--cm-ease),opacity .3s,transform .6s var(--cm-ease);transform-origin:50% 50%}
    .cm-h.nace{opacity:0;transform:scale(.6)}
    .cm-h.apaga{opacity:.13}
    .cm-h>span{position:absolute;left:5px;top:4px;right:4px;font-size:11.5px;line-height:1.25;opacity:0;transition:opacity .3s;pointer-events:none;overflow:hidden}
    .cm-h>span b{display:block;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .cm-h.blanco>span{color:#fff}
    .cm-edad .cm-h.rot>span{opacity:1}
    .cm-edad .cm-h{cursor:pointer}
    .cm-edad .cm-h:hover{filter:brightness(.94)}
    .cm-edad .cm-h.on{box-shadow:inset 0 0 0 2px var(--tinta)}
    .cm-h:focus-visible{outline:2.5px solid var(--tinta)!important;outline-offset:-3px!important;z-index:3}
    .cm-c{position:absolute!important;left:0;top:0;border-radius:3px;transition:left .85s var(--cm-ease),top .85s var(--cm-ease),width .85s var(--cm-ease),height .85s var(--cm-ease),opacity .35s,box-shadow .18s}
    .cm-c:hover{box-shadow:inset 0 0 0 2px rgba(24,33,28,.4)}
    .cm-c.on{box-shadow:inset 0 0 0 2.5px var(--tinta),0 6px 18px rgba(24,33,28,.18);z-index:2}
    .cm-c:focus-visible{outline-offset:-3px!important}
    .cm-edad .cm-c{opacity:0;pointer-events:none;visibility:hidden;transition:opacity .25s,visibility 0s .25s}
    .cm-tag{position:absolute;left:6px;top:6px;max-width:calc(100% - 12px);background:rgba(255,255,255,.88);border-radius:6px;padding:4px 7px 5px;display:grid;line-height:1.22;pointer-events:none;transition:opacity .3s}
    .cm-tag b{font-size:12.5px;font-weight:600;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
    .cm-tag span{font-size:12px;font-variant-numeric:tabular-nums;white-space:nowrap}
    .cm-tag small{font-size:11px;color:var(--tinta-2);white-space:nowrap}
    .cm-c.s0 .cm-tag{opacity:0}
    .cm-c.s1 .cm-tag span,.cm-c.s1 .cm-tag small,.cm-c.s2 .cm-tag small{display:none}
    .cm-c.s1 .cm-tag b{-webkit-line-clamp:1;font-size:11.5px}
    .cm-g{position:absolute;left:0;top:0;height:34px;display:grid;align-content:start;line-height:1.3;white-space:nowrap;transition:opacity .4s,left .85s var(--cm-ease),top .85s var(--cm-ease),width .85s var(--cm-ease)}
    .cm-g b{font-size:12.5px;font-weight:600;overflow:hidden;text-overflow:ellipsis}
    .cm-g span{font-size:11.5px;font-weight:400;color:var(--tinta-2);font-variant-numeric:tabular-nums;overflow:hidden;text-overflow:ellipsis}
    .cm-g.fuera{opacity:0}
    .cm-g:hover,.cm-g:focus-visible{width:max-content!important;height:auto;background:#fff;box-shadow:var(--sombra-alta);border-radius:7px;padding:2px 8px 4px;margin:-2px 0 0 -8px;z-index:6;outline:none}
    .cm-g:hover b,.cm-g:hover span,.cm-g:focus-visible b,.cm-g:focus-visible span{overflow:visible}
    .cm-ayuda{font-size:12px;color:var(--tinta-3);margin-top:10px}
    .cm-lista{display:grid;gap:6px;overflow:auto}
    .cm-lista button{display:grid!important;grid-template-columns:minmax(120px,220px) 1fr 90px;gap:12px;align-items:center;padding:6px 8px!important;border-radius:8px}
    .cm-lista button:hover,.cm-lista button.on{background:var(--panel-2)!important}
    .cm-lista .br{display:flex;height:12px;border-radius:3px;overflow:hidden}

    .cm-det{display:flex;flex-direction:column;padding:0;overflow:hidden}
    .cm-det-in{flex:1;min-height:0;overflow:auto;padding:16px 18px 6px;display:flex;flex-direction:column;gap:15px}
    .cm-det-in.entra>*{animation:cm-entra .45s var(--cm-ease) both}
    .cm-det-in.entra>*:nth-child(2){animation-delay:.04s}.cm-det-in.entra>*:nth-child(3){animation-delay:.08s}.cm-det-in.entra>*:nth-child(4){animation-delay:.12s}.cm-det-in.entra>*:nth-child(5){animation-delay:.16s}
    @keyframes cm-entra{from{opacity:0;transform:translateY(8px)}}
    .cm-d-cab{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}
    .cm-d-cab h2{font-size:20px;line-height:1.15;letter-spacing:-.02em}
    .cm-d-cab p{font-size:12px;color:var(--tinta-3);margin-bottom:3px}
    .cm-d-nums{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
    .cm-d-nums div{display:grid;gap:1px}
    .cm-d-nums span{font-size:12px;color:var(--tinta-2)}
    .cm-d-nums b{font-size:19px;font-weight:600;letter-spacing:-.02em;font-variant-numeric:tabular-nums;white-space:nowrap}
    .cm-d-barra{display:flex;height:8px;border-radius:4px;overflow:hidden;gap:2px;margin-top:9px}
    .cm-d-barra i{display:block;height:100%;background:var(--c);transition:flex-grow .7s var(--cm-ease);flex:var(--f) 1 0}
    .cm-sec h3{font-size:13.5px;font-weight:600;display:flex;justify-content:space-between;gap:8px;align-items:baseline;margin-bottom:7px}
    .cm-sec h3 span{font-weight:400;font-size:12px;color:var(--tinta-3)}
    .cm-cupo{position:relative;height:10px;border-radius:5px;background:var(--panel-2);overflow:visible}
    .cm-cupo i{position:absolute;left:0;top:0;bottom:0;border-radius:5px;background:var(--c);width:0;transition:width .9s var(--cm-ease)}
    .cm-cupo em{position:absolute;top:-4px;bottom:-4px;width:2px;background:var(--tinta);border-radius:1px}
    .cm-sec p{font-size:12.5px;color:var(--tinta-2);margin-top:7px;line-height:1.45}
    .cm-sec p b{color:var(--tinta);font-weight:600}
    .cm-pago svg{display:block;width:100%;height:auto;overflow:visible}
    .cm-pago svg text{font-family:var(--fuente);font-size:10px;fill:var(--tinta-3)}
    .cm-pago .ln{fill:none;stroke:var(--tinta);stroke-width:1.8;stroke-linejoin:round;stroke-linecap:round}
    .cm-fac{flex:1;min-height:120px;display:flex;flex-direction:column}
    .cm-fac-t{overflow:auto;min-height:0;flex:1;margin:0 -4px}
    .cm-fac table{font-size:12.5px}
    .cm-fac th{position:sticky;top:0;background:#fff;font-size:11.5px;padding:5px 4px}
    .cm-fac td{padding:6px 4px;white-space:nowrap}
    .cm-fac td small{display:block;font-size:11px;color:var(--tinta-3);max-width:150px;overflow:hidden;text-overflow:ellipsis}
    .cm-dias{display:inline-block;min-width:44px;text-align:center;font-size:11.5px;padding:1px 6px;border-radius:999px;background:var(--panel-2);color:var(--tinta-2)}
    .cm-dias.e1{background:rgba(201,138,14,.13);color:#8A5F07}.cm-dias.e2{background:rgba(223,154,54,.22);color:#86520A}.cm-dias.e3{background:rgba(210,70,60,.13);color:#B23A30}
    .cm-acciones{flex:none;display:flex;gap:8px;padding:12px 18px 14px;border-top:1px solid var(--linea);background:#fff}
    .cm-acciones .btn{flex:1;white-space:nowrap}
    .cm-acciones .btn-sec{white-space:nowrap}
    .cm-enviado{display:flex;align-items:center;gap:8px;font-size:12.5px;color:#23794A;background:rgba(46,158,91,.1);border-radius:9px;padding:7px 11px;flex:1 1 100%!important}
    .cm-acciones{flex-wrap:wrap}
    .cm-acciones .btn-sec{flex:1}

    .cm-wa{position:fixed;inset:0;z-index:80;display:grid;place-items:center;background:rgba(24,33,28,.42);padding:2vh 2vw;animation:cm-fondo .25s ease-out}
    @keyframes cm-fondo{from{opacity:0}}
    .cm-wa-caja{display:grid;grid-template-columns:auto minmax(320px,400px);gap:28px;align-items:center;background:var(--fondo);border-radius:20px;padding:24px 28px;box-shadow:var(--sombra-alta);max-height:96vh;animation:cm-entra .35s var(--cm-ease)}
    .cm-tel{width:340px;height:min(660px,calc(96vh - 48px));border-radius:42px;background:#101512;padding:10px;box-shadow:0 30px 60px rgba(24,33,28,.28)}
    .cm-tel-in{height:100%;border-radius:33px;overflow:hidden;display:flex;flex-direction:column;background:#EFEAE2;font-family:-apple-system,'Segoe UI',Roboto,var(--fuente);color:#111B21}
    .cm-tel-st{display:flex;justify-content:space-between;align-items:center;padding:10px 24px 4px;font-size:13px;font-weight:600;background:#fff}
    .cm-tel-st i{display:inline-block;width:16px;height:9px;border:1.5px solid #111B21;border-radius:3px;position:relative}
    .cm-tel-st i::after{content:'';position:absolute;inset:1px 3px 1px 1px;background:#111B21;border-radius:1px}
    .cm-wa-cab{display:flex;align-items:center;gap:10px;padding:8px 12px 10px;background:#fff;border-bottom:1px solid #E9EDEF}
    .cm-wa-cab svg{flex:none}
    .cm-wa-cab b{font-size:15px;display:flex;align-items:center;gap:5px}
    .cm-wa-cab small{display:block;font-size:12px;color:#667781}
    .cm-wa-chat{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;display:flex;flex-direction:column;padding:10px 12px 8px;gap:6px;position:relative;scrollbar-width:thin}
    .cm-wa-chat>*{flex:none}
    .cm-wa-chat>:first-child{margin-top:auto}
    .cm-wa-chat:focus-visible{outline:2px solid #00A884!important;outline-offset:-2px!important}
    .cm-wa-estado{font-size:12.5px;color:var(--tinta-2);min-height:1.2em;margin-top:-6px}
    .cm-doc-capa{align-items:stretch}
    .cm-doc-caja{display:flex;flex-direction:column;gap:12px;width:min(860px,96vw);max-height:96vh;animation:cm-entra .35s var(--cm-ease)}
    .cm-doc-barra{display:flex;align-items:center;gap:10px;background:#fff;border-radius:12px;padding:10px 12px 10px 14px;box-shadow:var(--sombra)}
    .cm-doc{background:#fff;border-radius:6px;box-shadow:var(--sombra-alta);padding:40px 48px 34px;overflow:auto;min-height:0;font-size:12.5px;color:var(--tinta)}
    .cm-doc:focus,.cm-doc:focus-visible{outline:none!important}
    .cm-doc-cab{display:flex;justify-content:space-between;gap:20px;padding-bottom:18px;border-bottom:2px solid var(--tinta)}
    .cm-doc-cab b{font-size:15px;display:block}
    .cm-doc-cab span{display:block;color:var(--tinta-2);font-size:11.5px;line-height:1.5}
    .cm-doc-cab h2{font-size:24px;letter-spacing:-.02em;margin-bottom:2px}
    .cm-doc .der{text-align:right}
    .cm-doc-cli{display:grid;grid-template-columns:1.4fr 1fr 1fr;gap:16px;padding:16px 0;border-bottom:1px solid var(--linea)}
    .cm-doc-cli span,.cm-doc-res span{display:block;color:var(--tinta-3);font-size:11px}
    .cm-doc-cli b{display:block;font-size:13.5px;margin:1px 0}
    .cm-doc-res{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px 16px;padding:16px 0 14px}
    .cm-doc-res>div>b{font-size:18px;font-variant-numeric:tabular-nums;letter-spacing:-.01em}
    .cm-doc-ed{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:6px 18px}
    .cm-doc-ed span{display:inline-flex!important;align-items:center;gap:6px;color:var(--tinta-2)!important;font-size:11.5px!important}
    .cm-doc-ed i{width:9px;height:9px;border-radius:2px}
    .cm-doc-ed b{color:var(--tinta);font-variant-numeric:tabular-nums}
    .cm-doc table{font-size:12px;margin-top:4px}
    .cm-doc th{border-bottom:1.5px solid var(--tinta)!important;color:var(--tinta-2)!important;font-size:11px}
    .cm-doc td{padding:6px 8px}
    .cm-doc td small{display:block;color:var(--tinta-3);font-size:10.5px}
    .cm-doc tr.otras td{color:var(--tinta-2);font-style:italic}
    .cm-doc tfoot td{font-weight:600;font-size:13px;border-bottom:0;border-top:1.5px solid var(--tinta)}
    .cm-doc-pie{margin-top:22px;display:grid;gap:12px}
    .cm-doc-pie span{display:block;color:var(--tinta-2);line-height:1.5}
    .cm-doc-pie p{font-size:11px;color:var(--tinta-3);border-top:1px solid var(--linea);padding-top:10px}
    .cm-wa-fecha{align-self:center;background:#fff;border-radius:7px;padding:3px 10px;font-size:11.5px;color:#54656F;box-shadow:0 1px .5px rgba(11,20,26,.13)}
    .cm-wa-aviso{align-self:center;background:#FFEECD;border-radius:7px;padding:5px 10px;font-size:11px;color:#54656F;text-align:center;max-width:92%}
    .cm-burb{background:#fff;border-radius:0 8px 8px 8px;padding:7px 9px 6px;font-size:12.8px;line-height:1.36;max-width:94%;box-shadow:0 1px .5px rgba(11,20,26,.13);white-space:pre-line;flex:none}
    .cm-burb .t{display:flex;justify-content:flex-end;align-items:center;gap:3px;font-size:11px;color:#667781;margin-top:2px}
    .cm-burb .ft{color:#667781;font-size:12px;display:block;margin-top:4px}
    .cm-burb a{color:#027EB5}
    .cm-wa-bots{display:grid;gap:4px;max-width:94%}
    .cm-wa-bots span{background:#fff;border-radius:8px;text-align:center;padding:8px;font-size:13.5px;color:#027EB5;font-weight:500;box-shadow:0 1px .5px rgba(11,20,26,.13)}
    .cm-wa-in{display:flex;align-items:center;gap:8px;padding:6px 10px 14px}
    .cm-wa-in span{flex:1;background:#fff;border-radius:20px;padding:9px 14px;color:#8696A0;font-size:14px}
    .cm-wa-in i{width:38px;height:38px;border-radius:50%;background:#00A884;display:grid;place-items:center}
    .cm-envio{display:flex;flex-direction:column;gap:14px;max-height:calc(96vh - 48px);overflow:auto;padding:2px}
    .cm-envio h2{font-size:21px;letter-spacing:-.02em}
    .cm-envio .para{display:grid;grid-template-columns:auto 1fr;gap:3px 12px;font-size:13px;background:#fff;border:1px solid var(--linea);border-radius:11px;padding:11px 13px}
    .cm-envio .para span{color:var(--tinta-3)}
    .cm-sel{background:#fff;border:1px solid var(--linea);border-radius:11px;padding:6px 6px;max-height:210px;overflow:auto}
    .cm-sel label{display:grid!important;grid-template-columns:18px 1fr auto;gap:8px;align-items:center;padding:6px 7px;border-radius:7px;font-size:13px;color:var(--tinta)!important;cursor:pointer}
    .cm-sel label:hover{background:var(--panel-2)}
    .cm-sel input{accent-color:var(--ac);width:16px;height:16px;padding:0}
    .cm-sel small{color:var(--tinta-3);font-size:11.5px;margin-left:4px}
    .cm-sel .v{font-variant-numeric:tabular-nums;font-weight:600}
    .cm-envio .tot{display:flex;justify-content:space-between;align-items:baseline;font-size:13px;color:var(--tinta-2)}
    .cm-envio .tot b{font-size:20px;color:var(--tinta);font-variant-numeric:tabular-nums}
    .cm-envio .nota{font-size:12px;color:var(--tinta-3);line-height:1.45}
    .cm-envio .fila-btn .btn{flex:1}
    @container (max-width:1340px){.cm{grid-template-columns:clamp(220px,19cqi,250px) minmax(0,1fr) clamp(330px,29cqi,360px);gap:12px}.cm-k-v{font-size:24px}.cm-ley b small{display:none}}
    /* en angosto: indicadores, mapa y cliente, una debajo de otra */
    @container (max-width:1000px){.cm{grid-template-columns:minmax(0,1fr);height:auto;min-height:0}.cm-col{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr))}.cm-titulo{grid-column:1/-1}.cm-tm{flex:none;height:440px}.cm-det-in{overflow:visible}}
    @container (max-width:640px){.cm-mapa .panel-cab{flex-wrap:wrap}.cm-mapa .panel-cab .segm{flex-wrap:wrap}.cm-ley{grid-template-columns:repeat(2,minmax(0,1fr))}}
    /* los diálogos cuelgan de la vista, no de una columna: se acomodan con el ancho de la ventana */
    @media screen and (max-width:820px){.cm-wa{place-items:start center;overflow:auto}.cm-wa-caja{grid-template-columns:minmax(0,1fr);gap:18px;padding:16px;max-height:none;width:100%}.cm-tel{width:min(340px,100%);height:560px;justify-self:center}.cm-envio{max-height:none}}
    @media screen and (max-width:640px){.cm-doc-barra{flex-wrap:wrap}.cm-doc{padding:20px 16px}.cm-doc-cab,.cm-doc-pie{flex-wrap:wrap}.cm-doc-cli{grid-template-columns:minmax(0,1fr)}.cm-doc-res{grid-template-columns:repeat(2,minmax(0,1fr))}}
    @media (max-height:860px){.cm-col{gap:9px}.cm-top ol{gap:0}.cm-top button{padding:4px 6px!important}.cm-top ol{margin-top:5px}.cm-k-n{line-height:1.3}.cm-titulo{padding-bottom:0}.cm-k{padding:10px 13px 11px}.cm-k-v{font-size:23px}.cm-titulo h1{font-size:22px}.cm-k svg{margin-top:3px}.cm-det-in{gap:12px}}
  `);

  // ---------- utilidades ----------
  const fechaCorta = d => G.fecha(d);
  const pesosM = v => v >= 1e8 ? G.mill(v / 1e6) : '$' + G.dec(v / 1e6, 1) + ' M';
  const pct = (a, b) => b ? a / b * 100 : 0;
  const plural = (n, s, p) => `${G.n(n)} ${n === 1 ? s : p}`;
  const vencidas = c => c.facturas.filter(f => f.dias > 0);
  const tonoCliente = c => { const v = pct(c.vencido, c.saldo), m = c.cartera[2] + c.cartera[3]; return m / c.saldo > 0.25 || c.cartera[3] > 0 && v > 40 ? 'mal' : v > 15 ? 'alerta' : 'ok'; };
  const tonoTexto = (t, c) => t === 'ok' ? (c.vencido ? 'Riesgo bajo' : 'Al día') : t === 'alerta' ? 'Vigilar' : 'En mora';
  const icoCheck = (dos, c = 'currentColor') => `<svg width="${dos ? 17 : 12}" height="11" viewBox="0 0 ${dos ? 17 : 12} 11" aria-hidden="true"><path d="M1 6l3.2 3.2L11 1.5" fill="none" stroke="${c}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>${dos ? `<path d="M7.5 8.6l.6.6L15 1.5" fill="none" stroke="${c}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>` : ''}</svg>`;

  function sparkDSO(m) {
    const v = m.dsoHist, W = 220, H = 34, lo = Math.min(...v) - 1, hi = Math.max(...v) + 1;
    const x = i => i / (v.length - 1) * W, y = d => H - (d - lo) / (hi - lo) * H;
    const meta = 35;
    return `<svg viewBox="0 0 ${W} ${H + 12}" role="img" aria-label="Días de cartera de los últimos 12 meses">
      <line x1="0" x2="${W}" y1="${y(meta)}" y2="${y(meta)}" stroke="var(--ok)" stroke-dasharray="3 3" stroke-width="1"/>
      <text x="0" y="${y(meta) - 4}">Meta 35</text>
      <path d="${v.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(d).toFixed(1)}`).join('')}" fill="none" stroke="var(--tinta)" stroke-width="1.6" stroke-linejoin="round"/>
      <circle cx="${W}" cy="${y(v[v.length - 1])}" r="3" fill="var(--mal)"/>
      <text x="0" y="${H + 11}">nov 2025</text><text x="${W}" y="${H + 11}" text-anchor="end">oct 2026</text></svg>`;
  }
  function barrasSemana(m) {
    const d = m.recaudoDias.slice(0, 5), W = 220, H = 36, max = Math.max(...d), bw = W / 5;
    const nom = ['lun 2', 'mar 3', 'mié 4', 'jue 5', 'vie 6'];
    return `<svg viewBox="0 0 ${W} ${H + 12}" role="img" aria-label="Recaudo esperado por día de esta semana">${d.map((v, i) => {
      const h = Math.max(2, v / max * H);
      return `<rect x="${i * bw + 4}" y="${H - h}" width="${bw - 8}" height="${h}" rx="2" fill="${i === 0 ? 'var(--ac)' : 'color-mix(in srgb,var(--ac) 45%,#fff)'}"><title>${nom[i]}: ${G.mill(v)}</title></rect><text x="${i * bw + bw / 2}" y="${H + 11}" text-anchor="middle">${nom[i]}</text>`;
    }).join('')}</svg>`;
  }

  // ---------- vista ----------
  G.registrar('cartera', {
    html() {
      const m = G.finanzas.cartera();
      const pv = pct(G.carteraVencida, G.carteraTotal), mas30 = m.edades[2] + m.edades[3];
      const top = [...m.clientes].sort((a, b) => b.vencido - a.vencido).slice(0, 5);
      const topSuma = top.reduce((s, c) => s + c.vencido, 0), topMax = top[0].vencido;
      return `<div class="cm">
        <div class="cm-col">
          <div class="cm-titulo"><div class="rep-fila-tit" style="justify-content:space-between"><h1 data-foco tabindex="-1">Mapa de cartera</h1>${G.reporte?.boton('cartera', 'Generar reporte', '', 'compacto') || ''}</div><p><i class="punto"></i>Corte de demostración, ${G.fecha(G.HOY)}, ${G.hora(11 + 20 / 60)}</p></div>
          <div class="cm-k"><span class="cm-k-l">Días de cartera (DSO)</span>
            <span class="cm-k-v num"><span data-contar="${m.dso}" data-fmt="n">${G.n(m.dso)}</span><small>días</small><span class="chip mal" style="margin-left:auto">+3 en 6 meses</span></span>
            ${sparkDSO(m)}</div>
          <div class="cm-k"><span class="cm-k-l">Cartera vencida</span>
            <span class="cm-k-v num"><span data-contar="${pv}" data-fmt="pct">${G.pct(pv)}</span><small>${G.mill(G.carteraVencida)}</small></span>
            <span class="cm-k-n">${G.mill(mas30)} con más de 30 días. De ${G.mill(G.carteraTotal)} en total.</span></div>
          <div class="cm-k"><span class="cm-k-l">Recaudo esperado esta semana</span>
            <span class="cm-k-v num" data-contar="${m.recaudoSemana}" data-fmt="mill">${G.mill(m.recaudoSemana)}</span>
            <span class="cm-k-n">Del 2 al 8 nov, según cómo paga cada cliente. Vencen ${G.mill(m.venceSemana)} esta semana.</span>
            ${barrasSemana(m)}</div>
          <div class="cm-k cm-top"><span class="cm-k-l">Dónde se concentra lo vencido</span>
            <span class="cm-k-n" style="color:var(--tinta-2)">5 clientes suman <b style="color:var(--tinta)">${G.pct(topSuma / G.carteraVencida * 100, 0)}</b> de lo vencido (${G.mill(topSuma)}).</span>
            <ol>${top.map((c, k) => `<li><button data-cli="${c.i}"><span class="rk">${k + 1}</span><span class="nm">${G.esc(nombreCorto(c))}</span><span class="vl">${G.mill(c.vencido)}</span>
              <span class="br">${[1, 2, 3].map(b => `<i style="width:0;background:${EDADES[b].color}" data-w="${c.cartera[b] / topMax * 100}"></i>`).join('')}</span></button></li>`).join('')}</ol></div>
        </div>
        <section class="panel cm-mapa" aria-label="Cartera por cliente y antigüedad">
          <div class="panel-cab"><h2>Quién nos debe<span>${G.mill(G.carteraTotal)} en ${G.clientes.length} clientes y grupos</span></h2>
            <div class="segm" role="group" aria-label="Agrupar la cartera">${[['cliente', 'Cliente'], ['canal', 'Canal'], ['region', 'Región'], ['edad', 'Antigüedad']].map(([k, t], j) => `<button data-modo="${k}" class="${j ? '' : 'on'}" aria-pressed="${!j}">${t}</button>`).join('')}</div></div>
          <div class="cm-edades" role="img" aria-label="Cartera por antigüedad">${m.edades.map((v, b) => `<i data-edad="${b}" style="--c:${EDADES[b].color};--f:0" title="${EDADES[b].nombre}: ${G.mill(v)}"></i>`).join('')}</div>
          <div class="cm-ley">${m.edades.map((v, b) => `<button data-edad="${b}" aria-pressed="false" style="--c:${EDADES[b].color}"><i></i><span>${EDADES[b].nombre}</span><b>${G.mill(v)}<small>${G.pct(pct(v, G.carteraTotal))}</small></b></button>`).join('')}</div>
          <div class="cm-tm" id="cm-tm"><div class="cargando"><span class="girando"></span>Armando el mapa</div></div>
          <p class="cm-ayuda">El tamaño es el saldo. Cada bloque se parte por antigüedad, de lo más reciente a lo más viejo. Toca un cliente para ver sus facturas.</p>
        </section>
        <section class="panel cm-det" id="cm-det" aria-live="polite"></section>
      </div>`;
    },

    async montar(root, ctx) {
      const m = G.finanzas.cartera();
      const clientes = m.clientes;
      const timers = new Set(), rafs = new Set();
      const espera = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); return t; };
      const cuadro = fn => { const id = requestAnimationFrame(t => { rafs.delete(id); fn(t); }); rafs.add(id); return id; };
      ctx.alSalir(() => { timers.forEach(clearTimeout); rafs.forEach(cancelAnimationFrame); });
      const cobros = G.finanzas.cobros; // sobrevive a la navegación: lo enviado se puede volver a ver tal cual
      let sel = clientes.findIndex(c => c.nombre === 'Distrimascotas del Caribe');
      if (sel < 0) sel = 0;
      let filtro = null, modo = 'cliente';

      // Números que cuentan hasta su valor al entrar.
      const fmt = { n: v => G.n(v), pct: v => G.pct(v), mill: v => G.mill(v) };
      const contar = el => {
        const fin = +el.dataset.contar, f = fmt[el.dataset.fmt], nodo = el.firstChild;
        if (G.reducir || !nodo) return;
        const t0 = performance.now(), dur = 900;
        const paso = t => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); nodo.textContent = f(fin * e); if (k < 1) cuadro(paso); };
        cuadro(paso);
      };
      G.$$('[data-contar]', root).forEach(contar);
      cuadro(() => cuadro(() => {
        G.$$('.cm-top .br i', root).forEach(i => { i.style.width = i.dataset.w + '%'; });
        G.$$('.cm-edades i', root).forEach((i, b) => i.style.setProperty('--f', m.edades[b]));
      }));

      // ---------- detalle del cliente ----------
      const det = G.$('#cm-det', root);
      function graficoPago(c) {
        const v = c.hist, p = c.perfil.plazo, W = 360, H = 92, L = 4, R = 30;
        const lo = Math.min(p, ...v) - 6, hi = Math.max(p, ...v) + 6;
        const x = i => L + i / 11 * (W - L - R), y = d => 8 + (1 - (d - lo) / (hi - lo)) * (H - 8);
        const linea = v.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(d).toFixed(1)}`).join('');
        const sobre = `${linea}L${x(11)} ${y(p)}L${x(0)} ${y(p)}Z`;
        const meses = ['nov', 'dic', 'ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct'];
        return `<svg viewBox="0 0 ${W} ${H + 18}" role="img" aria-label="Días promedio de pago por mes">
          <defs><clipPath id="cm-clip-${c.i}"><rect x="0" y="0" width="${W}" height="${y(p)}"/></clipPath></defs>
          <path d="${sobre}" fill="rgba(210,70,60,.12)" clip-path="url(#cm-clip-${c.i})"/>
          <line x1="${L}" x2="${W - R}" y1="${y(p)}" y2="${y(p)}" stroke="var(--ok)" stroke-width="1.2" stroke-dasharray="4 3"/>
          <text x="${W - R + 5}" y="${y(p) + 3.5}" style="fill:var(--ok)">Plazo ${p}</text>
          <path class="ln" d="${linea}" pathLength="1" style="stroke-dasharray:1;stroke-dashoffset:${G.reducir ? 0 : 1};transition:stroke-dashoffset 1.1s cubic-bezier(.65,0,.25,1)"/>
          ${v.map((d, i) => `<circle cx="${x(i)}" cy="${y(d)}" r="${i === 11 ? 3.6 : 2}" fill="${i === 11 ? 'var(--tinta)' : '#fff'}" stroke="var(--tinta)" stroke-width="1.3"><title>${meses[i]}: ${d} días</title></circle>`).join('')}
          <text x="${x(11) + 7}" y="${y(v[11]) - 6}" style="fill:var(--tinta);font-weight:600;font-size:11px">${v[11]} d</text>
          ${v.map((d, i) => i % 2 ? '' : `<text x="${x(i)}" y="${H + 15}" text-anchor="middle">${meses[i]}</text>`).join('')}
        </svg>`;
      }
      function verCliente(i, foco) {
        sel = i;
        const c = clientes[i], p = c.perfil, tono = tonoCliente(c);
        const uso = pct(c.saldo, p.cupo), sobre = c.saldo - p.cupo;
        const colorCupo = uso > 100 ? 'var(--mal)' : uso >= 85 ? 'var(--alerta)' : 'var(--ok)';
        const tend = p.tend, textoTend = tend >= 5 ? `<b class="mal-t">Empeora:</b> paga ${tend} días más tarde que hace 6 meses.` : tend <= -2 ? `<b class="ok-t">Mejora:</b> paga ${-tend} días antes que hace 6 meses.` : tend > 0 ? `Estable, con ${tend} ${tend === 1 ? 'día' : 'días'} más que hace 6 meses.` : 'Estable en los últimos 6 meses.';
        const listadas = c.facturas.filter(f => !f.otras), otras = c.facturas.filter(f => f.otras);
        const nFact = c.facturas.reduce((t, f) => t + (f.otras || 1), 0); // mismo modelo que la tabla
        const env = cobros.get(i);
        det.innerHTML = `<div class="cm-det-in ${G.reducir ? '' : 'entra'}">
          <div class="cm-d-cab"><div><p>${p.cod} · ${G.esc(c.canal)} · ${G.esc(c.ciudad)}</p><h2 tabindex="-1" id="cm-d-nombre">${G.esc(c.nombre)}</h2></div><span class="chip ${tono}">${tonoTexto(tono, c)}</span></div>
          <div><div class="cm-d-nums"><div><span>Saldo</span><b>${G.mill(c.saldo)}</b></div><div><span>Vencido</span><b class="${c.vencido ? (tono === 'ok' ? '' : tono + '-t') : ''}">${G.mill(c.vencido)}</b></div><div><span>Paga en</span><b>${p.dias} días</b></div></div>
            <div class="cm-d-barra">${c.cartera.map((v, b) => v ? `<i style="--c:${EDADES[b].color};--f:${v}" title="${EDADES[b].nombre}: ${G.mill(v)}"></i>` : '').join('')}</div></div>
          <div class="cm-sec"><h3>Cupo de crédito<span>${G.pct(uso, 0)} usado</span></h3>
            <div class="cm-cupo"><i style="--c:${colorCupo}" data-w="${Math.min(uso, 100)}"></i>${uso > 100 ? `<em style="left:${100 / (uso / 100)}%" title="Cupo aprobado"></em>` : ''}</div>
            <p>Usa <b>${G.mill(c.saldo)}</b> de un cupo de ${G.mill(p.cupo)}. ${sobre > 0 ? `<b class="mal-t">Sobrecupo de ${G.mill(sobre)}:</b> con el bloqueo por cupo de SAP, sus pedidos nuevos quedarían retenidos hasta que abone.` : uso >= 85 ? `Le quedan ${G.mill(-sobre)}; un pedido grande lo deja sin cupo.` : `Le quedan ${G.mill(-sobre)} disponibles.`}</p></div>
          <div class="cm-sec cm-pago"><h3>Comportamiento de pago<span>días para pagar, 12 meses</span></h3>${graficoPago(c)}
            <p>Plazo de ${p.plazo} días; paga en ${p.dias} en promedio${c.retraso ? `, <b>${c.retraso} días tarde</b>` : ''}. ${textoTend}</p></div>
          <div class="cm-sec cm-fac"><h3>Facturas abiertas<span>${plural(nFact, 'factura', 'facturas')}${p.grupo ? ` de ${G.n(p.grupo.n)} ${p.grupo.tipo}` : ''}</span></h3>
            <div class="cm-fac-t"><table><thead><tr><th>Factura</th><th>Vence</th><th>Mora</th><th class="der">Valor</th></tr></thead><tbody>
            ${listadas.map(f => `<tr><td>${f.num}${f.quien ? `<small>${G.esc(f.quien[0])}</small>` : ''}</td><td>${fechaCorta(f.vence)}</td><td><span class="cm-dias e${f.edad}">${f.dias > 0 ? f.dias + ' d' : 'al día'}</span></td><td class="der">${G.pesos(f.valor)}</td></tr>`).join('')}
            ${otras.map(f => `<tr><td colspan="2" class="sutil">Otras ${G.n(f.otras)} facturas</td><td><span class="cm-dias e${f.edad}">${EDADES[f.edad].nombre.replace(' días', ' d')}</span></td><td class="der">${G.pesos(f.valor)}</td></tr>`).join('')}
            </tbody></table></div></div>
        </div>
        <div class="cm-acciones">${env ? `<span class="cm-enviado">${icoCheck(true)}Envío simulado hoy, ${env.hora}</span>
          <button class="btn-sec" data-ver>Ver mensaje</button>` : `<button class="btn" data-cobrar>${c.vencido ? 'Cobrar por WhatsApp' : 'Enviar estado por WhatsApp'}</button>`}
          <button class="btn-sec" data-estado>Estado de cuenta</button></div>`;
        cuadro(() => cuadro(() => {
          const ci = G.$('.cm-cupo i', det); if (ci) ci.style.width = ci.dataset.w + '%';
          const ln = G.$('.cm-pago .ln', det); if (ln) ln.style.strokeDashoffset = 0;
        }));
        G.$$('.cm-c', root).forEach(b => { const on = +b.dataset.cli === i; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
        G.$$('.cm-h', root).forEach(h => h.classList.toggle('on', +h.dataset.cli === i));
        G.$$('.cm-top button, .cm-lista button', root).forEach(b => b.classList.toggle('on', +b.dataset.cli === i));
        if (foco) G.$('#cm-d-nombre', det)?.focus({ preventScroll: true });
      }

      // ---------- capas modales (cobro y estado de cuenta) ----------
      function abrirCapa(html, clase) {
        const previo = document.activeElement;
        const capa = document.createElement('div');
        capa.className = 'cm-wa ' + (clase || '');
        capa.innerHTML = html;
        G.$('#app').appendChild(capa);
        const capaApi = { capa, cerrada: false, alCerrar: null };
        const tecla = e => {
          if (e.key === 'Escape') { e.stopPropagation(); capaApi.cerrar(); }
          if (e.key === 'Tab') {
            const f = G.$$('button:not(:disabled), input:not(:disabled), a[href], [tabindex="0"]', capa).filter(x => x.offsetParent);
            const i = f.indexOf(document.activeElement);
            if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1]?.focus(); }
            else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0]?.focus(); }
          }
        };
        capaApi.cerrar = () => {
          if (capaApi.cerrada) return; capaApi.cerrada = true;
          document.removeEventListener('keydown', tecla, true);
          capaApi.alCerrar?.();
          capa.remove();
          if (ctx.vigente()) (previo && previo.isConnected ? previo : G.$('[data-cobrar], [data-ver]', det))?.focus?.({ preventScroll: true });
        };
        document.addEventListener('keydown', tecla, true);
        ctx.alSalir(capaApi.cerrar);
        capa.addEventListener('click', e => { if (e.target === capa || e.target.closest('[data-cerrar]')) capaApi.cerrar(); });
        return capaApi;
      }

      // ---------- cobro por WhatsApp ----------
      const telefono = contacto => `<div><p class="sutil peq" style="margin:0 0 8px 6px">Así lo vería ${G.esc(contacto)} en su WhatsApp</p>
          <div class="cm-tel"><div class="cm-tel-in">
            <div class="cm-tel-st"><span>11:20</span><span style="display:flex;gap:6px;align-items:center"><svg width="16" height="11" viewBox="0 0 16 11" aria-hidden="true"><rect x="0" y="7" width="3" height="4" rx="1" fill="#111B21"/><rect x="4.3" y="5" width="3" height="6" rx="1" fill="#111B21"/><rect x="8.6" y="2.5" width="3" height="8.5" rx="1" fill="#111B21"/><rect x="12.9" y="0" width="3" height="11" rx="1" fill="#111B21"/></svg><i></i></span></div>
            <div class="cm-wa-cab"><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="#54656F" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>${G.logo(36)}<div><b>Gesto Agro</b><small>Cuenta de empresa</small></div></div>
            <div class="cm-wa-chat" tabindex="0" aria-label="Vista previa de la conversación"><span class="cm-wa-fecha">Hoy</span><span class="cm-wa-aviso">Vista previa de demostración: no se envía ningún mensaje real.</span>
              <div class="cm-burb"></div>
              <div class="cm-wa-bots"><span>Pagar en línea</span><span>Ya pagué, envío soporte</span><span>Hablar con Natalia</span></div></div>
            <div class="cm-wa-in"><span>Mensaje</span><i><svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.9V21h2v-2.1A7 7 0 0 0 19 12z" fill="#fff"/></svg></i></div>
          </div></div></div>`;
      const marcaEnvio = estado => estado === 'enviando' ? '<svg width="12" height="12" viewBox="0 0 12 12" aria-label="Enviando"><circle cx="6" cy="6" r="4.6" fill="none" stroke="#8696A0" stroke-width="1.3"/><path d="M6 3.4V6l1.8 1" fill="none" stroke="#8696A0" stroke-width="1.3" stroke-linecap="round"/></svg>'
        : estado === 'enviado' ? icoCheck(false, '#8696A0') : estado === 'entregado' ? icoCheck(true, '#53BDEB') : '';
      // Muestra el principio del mensaje: si es largo, el chat se desplaza y el resto queda a un gesto.
      const pintarBurbuja = (capa, cuerpo, estado, alInicio) => {
        const burb = G.$('.cm-burb', capa), chat = G.$('.cm-wa-chat', capa);
        burb.innerHTML = `${cuerpo}<span class="ft">Gesto Agro · Cartera</span><span class="t">11:20 ${marcaEnvio(estado)}</span>`;
        if (alInicio) chat.scrollTop = Math.max(0, burb.offsetTop - 10);
      };

      function abrirCobro(c) {
        const p = c.perfil;
        // Para los grupos (clínicas, tiendas, vendedores) se arma un mensaje por tercero; mostramos el del que más debe.
        let facturas = c.facturas.filter(f => !f.otras), quien = null;
        if (p.grupo) {
          const venc = facturas.filter(f => f.dias > 0).sort((a, b) => b.dias - a.dias);
          quien = (venc[0] || facturas[0]).quien;
          facturas = facturas.filter(f => f.quien === quien);
        }
        const contacto = quien ? quien[1] : p.contacto, cel = quien ? quien[2] : p.cel, empresa = quien ? quien[0] : nombreCorto(c);
        const cargo = quien ? '' : p.cargo;
        if (!cel) { G.toast(`${empresa} no tiene celular en su ficha de SAP: no se puede enviar el cobro por WhatsApp.`); return; }
        const nombrePila = contacto.replace(/^(Dra?\.)\s+/, '').split(' ')[0];
        const sel = new Set(facturas.map((f, k) => f.dias > 0 ? k : -1).filter(k => k >= 0));
        if (!sel.size) facturas.forEach((f, k) => { if (k < 2) sel.add(k); });
        let tono = c.cartera[3] > 0 || p.tend >= 8 ? 'firme' : 'amable';
        let fase = 'editando'; // editando → enviando → entregado. Solo se puede enviar desde "editando".
        let registro = null;
        const hayVencidas = facturas.some(f => f.dias > 0);
        const viernes = new Date(2026, 10, 6);

        const api = abrirCapa(`<div class="cm-wa-caja" role="dialog" aria-modal="true" aria-labelledby="cm-wa-t">
          ${telefono(contacto)}
          <div class="cm-envio">
            <div><p class="sutil peq">${G.esc(c.nombre)}${quien ? ` · una muestra de ${G.n(p.grupo.n)} ${p.grupo.tipo}` : ''}</p><h2 id="cm-wa-t">${hayVencidas ? 'Revisa el cobro antes de enviarlo' : 'Revisa el estado de cuenta antes de enviarlo'}</h2></div>
            <div class="para"><span>Para</span><b>${G.esc(contacto)}${cargo ? ` · ${G.esc(cargo)}` : ''}</b><span>Número</span><span style="color:var(--tinta)">+57 ${cel}</span><span>Plantilla</span><span style="color:var(--tinta)">recordatorio_cartera (plantilla de demostración)</span></div>
            <div><div class="segm" role="group" aria-label="Tono del mensaje"><button data-tono="amable">Amable</button><button data-tono="firme">Firme</button></div></div>
            <div><p class="peq sutil" style="margin-bottom:6px">Facturas en el mensaje</p><div class="cm-sel">${facturas.map((f, k) => `<label><input type="checkbox" data-f="${k}" ${sel.has(k) ? 'checked' : ''}><span>${f.num}<small>${f.dias > 0 ? `${f.dias} días de mora` : `vence el ${fechaCorta(f.vence)}`}</small></span><span class="v">${pesosM(f.valor)}</span></label>`).join('')}</div></div>
            <div class="tot"><span>Total a cobrar</span><b id="cm-wa-tot"></b></div>
            <p class="nota" id="cm-wa-nota">Lleva el enlace de pago con PSE o tarjeta. Si el cliente responde, la conversación llegaría a Natalia Ríos y quedaría como actividad del cliente en SAP.${quien ? ` ${p.grupo.cada} con saldo vencido recibiría su propio mensaje con sus facturas.` : ''}</p>
            <p class="cm-wa-estado" id="cm-wa-estado" role="status"></p>
            <div class="fila-btn"><button class="btn" id="cm-wa-env">Enviar por WhatsApp</button><button class="btn-sec" data-cerrar id="cm-wa-cerrar">Cancelar</button></div>
          </div></div>`);
        const capa = api.capa, btnEnv = G.$('#cm-wa-env', capa);

        const armar = () => {
          const lista = facturas.filter((f, k) => sel.has(k));
          const total = lista.reduce((s, f) => s + f.valor, 0);
          const venc = lista.filter(f => f.dias > 0), maxMora = Math.max(0, ...venc.map(f => f.dias));
          const lineas = lista.map(f => `• ${f.num} (${f.dias > 0 ? 'venció' : 'vence'} ${fechaCorta(f.vence)}): <b>${G.pesos(f.valor)}</b>`).join('\n');
          let cuerpo;
          if (!lista.length) cuerpo = '<span style="color:#8696A0">Elige al menos una factura.</span>';
          else if (!venc.length) cuerpo = `<b>Estado de cuenta, Gesto Agro</b>\nHola, ${G.esc(nombrePila)}. Te compartimos las facturas de ${G.esc(empresa)} que vencen pronto:\n${lineas}\nTotal: <b>${G.pesos(total)}</b>\n\nPuedes pagar en línea con PSE o tarjeta:\n<a>https://${c.enlace}</a>\nGracias por tu compra.`;
          else if (tono === 'amable') cuerpo = `<b>Recordatorio de pago, Gesto Agro</b>\nHola, ${G.esc(nombrePila)}. Te escribe Natalia Ríos, de cartera de Gesto Agro. ${G.esc(empresa)} tiene ${plural(lista.length, 'factura pendiente', 'facturas pendientes')}:\n${lineas}\nTotal: <b>${G.pesos(total)}</b>\n\nPuedes pagar en línea con PSE o tarjeta:\n<a>https://${c.enlace}</a>\nSi ya pagaste, responde con el soporte y lo aplicamos hoy mismo.`;
          else cuerpo = `<b>Cartera vencida, Gesto Agro</b>\nHola, ${G.esc(nombrePila)}. ${G.esc(empresa)} tiene ${plural(lista.length, 'factura', 'facturas')} por <b>${G.pesos(total)}</b>, con hasta ${maxMora} días de mora:\n${lineas}\n\nPara no detener los despachos, necesitamos el pago o un acuerdo antes del viernes ${fechaCorta(viernes)}.\nPaga aquí con PSE o tarjeta:\n<a>https://${c.enlace}</a>\nO responde este mensaje para acordar fechas.`;
          return { lista, total, venc, cuerpo };
        };
        // Pinta la vista previa y bloquea los controles según la fase, sin importar lo que esté seleccionado.
        const pintar = (marca, alInicio) => {
          const { lista, total, venc, cuerpo } = fase === 'editando' ? armar() : { lista: registro.facturas, total: registro.total, venc: registro.facturas.filter(f => f.dias > 0), cuerpo: registro.cuerpo };
          pintarBurbuja(capa, cuerpo, marca, alInicio);
          G.$('#cm-wa-tot', capa).textContent = G.pesos(total);
          const libre = fase === 'editando';
          btnEnv.disabled = !libre || !lista.length;
          G.$$('input[data-f]', capa).forEach(x => { x.disabled = !libre; });
          G.$$('[data-tono]', capa).forEach(b => { b.classList.toggle('on', b.dataset.tono === tono); b.setAttribute('aria-pressed', b.dataset.tono === tono); b.disabled = !libre || !venc.length; });
        };
        pintar('', true);

        const terminar = () => {
          if (!registro || registro.estado === 'entregado') return;
          registro.estado = 'entregado'; fase = 'entregado';
        };
        api.alCerrar = terminar; // si se cierra o se navega a mitad del envío, el envío simulado igual se completa
        capa.addEventListener('click', e => {
          const t = e.target.closest('[data-tono]');
          if (t && fase === 'editando' && !t.disabled) { tono = t.dataset.tono; pintar(''); }
        });
        capa.addEventListener('change', e => {
          const k = e.target.dataset.f; if (k == null || fase !== 'editando') return;
          e.target.checked ? sel.add(+k) : sel.delete(+k); pintar('');
        });
        btnEnv.addEventListener('click', () => {
          if (fase !== 'editando') return; // protección contra reentrada
          const { lista, total, cuerpo } = armar();
          if (!lista.length) return;
          fase = 'enviando';
          registro = { cliente: c.i, contacto, cargo, cel, empresa, tono, cuerpo, total, hora: '11:20', estado: 'enviando',
            facturas: lista.map(f => ({ num: f.num, valor: f.valor, dias: f.dias, vence: f.vence })) };
          cobros.set(c.i, registro);
          btnEnv.innerHTML = '<span class="girando"></span>Enviando';
          G.$('#cm-wa-estado', capa).textContent = 'Enviando (simulación)…';
          pintar('enviando');
          espera(() => { if (!api.cerrada) pintar('enviado'); }, 650);
          espera(() => {
            if (api.cerrada) return;
            terminar();
            pintar('entregado');
            btnEnv.innerHTML = `${icoCheck(true)}Entregado`;
            G.$('#cm-wa-estado', capa).textContent = 'Envío simulado completo. No se envió ningún mensaje real.';
            const cerrar = G.$('#cm-wa-cerrar', capa); cerrar.textContent = 'Cerrar'; cerrar.focus({ preventScroll: true });
            G.toast(`Envío simulado a ${contacto}, de ${empresa}. Quedaría registrado en SAP como actividad del cliente.`);
            if (ctx.vigente()) verCliente(c.i);
          }, 1400);
        });
        btnEnv.focus({ preventScroll: true });
      }

      // "Ver mensaje": muestra exactamente lo que se envió (destinatario, facturas, tono y texto guardados).
      function verEnviado(c) {
        const r = cobros.get(c.i); if (!r) return;
        const api = abrirCapa(`<div class="cm-wa-caja" role="dialog" aria-modal="true" aria-labelledby="cm-wa-t">
          ${telefono(r.contacto)}
          <div class="cm-envio">
            <div><p class="sutil peq">${G.esc(c.nombre)}</p><h2 id="cm-wa-t">Mensaje enviado</h2></div>
            <div class="para"><span>Para</span><b>${G.esc(r.contacto)}${r.cargo ? ` · ${G.esc(r.cargo)}` : ''}</b><span>Número</span><span style="color:var(--tinta)">+57 ${r.cel}</span><span>Tono</span><span style="color:var(--tinta)">${r.tono === 'firme' ? 'Firme' : 'Amable'}</span><span>Estado</span><span style="color:var(--tinta)">${r.estado === 'entregado' ? 'Entregado' : 'Enviando'} (simulación), hoy ${r.hora}</span></div>
            <div><p class="peq sutil" style="margin-bottom:6px">Facturas incluidas</p><div class="cm-sel">${r.facturas.map(f => `<label style="cursor:default"><span style="color:var(--ok)">${icoCheck(false)}</span><span>${f.num}<small>${f.dias > 0 ? `${f.dias} días de mora` : `vence el ${fechaCorta(f.vence)}`}</small></span><span class="v">${pesosM(f.valor)}</span></label>`).join('')}</div></div>
            <div class="tot"><span>Total cobrado</span><b>${G.pesos(r.total)}</b></div>
            <p class="nota">Envío simulado en la demostración. En producción quedaría como actividad del cliente en SAP.</p>
            <div class="fila-btn"><button class="btn-sec" data-cerrar style="flex:1">Cerrar</button></div>
          </div></div>`);
        pintarBurbuja(api.capa, r.cuerpo, r.estado === 'entregado' ? 'entregado' : 'enviando', true);
        G.$('[data-cerrar]', api.capa).focus({ preventScroll: true });
      }

      // ---------- estado de cuenta (vista previa como documento) ----------
      function verEstado(c) {
        const p = c.perfil, porVencer = c.cartera[0];
        const filas = c.facturas.map(f => f.otras
          ? `<tr class="otras"><td colspan="3">Otras ${G.n(f.otras)} facturas (${EDADES[f.edad].nombre.toLowerCase()})</td><td></td><td class="der">${G.pesos(f.valor)}</td></tr>`
          : `<tr><td>${f.num}${f.quien ? `<small>${G.esc(f.quien[0])}</small>` : ''}</td><td>${G.fecha(f.emitida, true)}</td><td>${G.fecha(f.vence, true)}</td><td class="der">${f.dias > 0 ? f.dias : '—'}</td><td class="der">${G.pesos(f.valor)}</td></tr>`).join('');
        const api = abrirCapa(`<div class="cm-doc-caja" role="dialog" aria-modal="true" aria-labelledby="cm-doc-t">
          <div class="cm-doc-barra"><span class="chip alerta">Documento de demostración</span><span class="sutil peq">Vista previa. No se genera ningún archivo.</span>
            <span style="margin-left:auto;display:flex;gap:8px">${c.vencido && !cobros.get(c.i) ? '<button class="btn" data-doc-cobrar style="padding:7px 13px!important;font-size:13px">Cobrar por WhatsApp</button>' : ''}<button class="btn-sec" data-cerrar>Cerrar</button></span></div>
          <article class="cm-doc" tabindex="0" aria-label="Estado de cuenta de ${G.esc(c.nombre)}">
            <header class="cm-doc-cab"><div style="display:flex;gap:12px;align-items:center">${G.logo(42)}<div><b>${G.esc(G.empresa.nombre)}</b><span>NIT ${G.empresa.nit}</span><span>${G.esc(G.empresa.bodega)}</span></div></div>
              <div class="der"><h2 id="cm-doc-t">Estado de cuenta</h2><span>Corte: ${G.fecha(G.HOY, true)}</span><span>Ejemplo con datos inventados</span></div></header>
            <section class="cm-doc-cli"><div><span>Cliente</span><b>${G.esc(c.nombre)}</b><span>${p.cod} · ${G.esc(c.canal)} · ${G.esc(c.ciudad)}</span></div>
              <div><span>Condiciones</span><b>Plazo ${p.plazo} días</b><span>Cupo ${G.mill(p.cupo)}</span></div>
              <div><span>Contacto</span><b>${G.esc(p.contacto || (p.grupo ? `${G.n(p.grupo.n)} ${p.grupo.tipo}` : ''))}</b><span>${G.esc(p.cargo || 'Cuentas por pagar')}</span></div></section>
            <section class="cm-doc-res">${[['Saldo total', c.saldo, ''], ['Por vencer', porVencer, ''], ['Vencido', c.vencido, c.vencido ? 'mal-t' : '']].map(([l, v, k]) => `<div><span>${l}</span><b class="${k}">${G.pesos(v * 1e6)}</b></div>`).join('')}
              <div class="cm-doc-ed">${c.cartera.map((v, b) => `<span><i style="background:${EDADES[b].color}"></i>${EDADES[b].nombre}<b>${G.mill(v)}</b></span>`).join('')}</div></section>
            <table><thead><tr><th>Factura</th><th>Emitida</th><th>Vence</th><th class="der">Días de mora</th><th class="der">Valor</th></tr></thead><tbody>${filas}</tbody>
              <tfoot><tr><td colspan="4">Total adeudado</td><td class="der">${G.pesos(c.saldo * 1e6)}</td></tr></tfoot></table>
            <footer class="cm-doc-pie"><div><b>Cómo pagar</b><span>En línea con PSE o tarjeta: https://${c.enlace}</span><span>Si ya pagó, envíe el soporte a cartera@gestoagro.net para aplicarlo.</span></div>
              <p>Documento de demostración generado con datos inventados. No tiene validez contable ni tributaria.</p></footer>
          </article></div>`, 'cm-doc-capa');
        G.$('[data-doc-cobrar]', api.capa)?.addEventListener('click', () => { api.cerrar(); abrirCobro(c); });
        G.$('.cm-doc', api.capa).focus({ preventScroll: true });
      }

      root.addEventListener('click', e => {
        const c = e.target.closest('[data-cli]');
        if (c && root.contains(c)) { verCliente(+c.dataset.cli, c.closest('.cm-top') && e.detail === 0); return; } // foco al detalle solo con teclado
        if (e.target.closest('[data-cobrar]')) abrirCobro(clientes[sel]);
        if (e.target.closest('[data-ver]')) verEnviado(clientes[sel]);
        if (e.target.closest('[data-estado]')) verEstado(clientes[sel]);
      });
      verCliente(sel);

      // ---------- treemap ----------
      const tm = G.$('#cm-tm', root);
      let d3;
      try { d3 = await G.lib.d3(); } catch (err) { console.error(err); }
      if (!ctx.vigente()) return;
      if (!d3) {
        tm.style.overflow = 'auto';
        tm.innerHTML = `<div class="aviso-error">No se pudo cargar la librería del mapa (revisa la conexión a internet). Mostramos la cartera en lista.</div>
          <div class="cm-lista">${[...clientes].sort((a, b) => b.saldo - a.saldo).map(c => `<button data-cli="${c.i}" class="${c.i === sel ? 'on' : ''}"><span>${G.esc(c.nombre)}</span>
          <span class="br" style="width:${c.saldo / clientes.reduce((x, k) => Math.max(x, k.saldo), 0) * 100}%">${c.cartera.map((v, b) => v ? `<i style="flex:${v};background:${EDADES[b].color}"></i>` : '').join('')}</span><b class="num der">${G.mill(c.saldo)}</b></button>`).join('')}</div>`;
        G.$$('.cm-ley button', root).forEach(b => { b.disabled = true; });
        G.$$('[data-modo]', root).forEach(b => { b.disabled = true; });
        return;
      }

      tm.innerHTML = '';
      const tip = G.tip(tm);
      const hojasDe = c => c.cartera.map((v, b) => ({ tipo: 'hoja', id: c.i + '-' + b, c, b, v })).filter(h => h.v > 0);
      const nodoCli = c => ({ tipo: 'cliente', id: 'c' + c.i, c, children: hojasDe(c) });
      function datos(md) {
        if (md === 'cliente') return { tipo: 'raiz', children: clientes.map(nodoCli) };
        if (md === 'edad') return { tipo: 'raiz', children: EDADES.map((e, b) => ({ tipo: 'grupo', id: 'e' + b, nombre: e.nombre, b, children: clientes.filter(c => c.cartera[b]).map(c => ({ tipo: 'hoja', id: c.i + '-' + b, c, b, v: c.cartera[b] })) })) };
        const clave = md === 'canal' ? c => c.canal : c => c.region.nombre;
        const grupos = d3.groups(clientes, clave);
        return { tipo: 'raiz', children: grupos.map(([k, cs]) => ({ tipo: 'grupo', id: md + k, nombre: k, children: cs.map(nodoCli) })) };
      }
      const tile = (n, x0, y0, x1, y1) => {
        if (n.data.tipo === 'cliente') return (x1 - x0 >= (y1 - y0) * 0.45 ? d3.treemapDice : d3.treemapSlice)(n, x0, y0, x1, y1);
        d3.treemapSquarify.ratio(1.25)(n, x0, y0, x1, y1);
      };
      function layout(md, W, H) {
        const raiz = d3.hierarchy(datos(md)).sum(d => d.tipo === 'hoja' ? d.v : 0)
          .sort((a, b) => (a.data.tipo === 'hoja' && a.parent.data.tipo === 'cliente') ? a.data.b - b.data.b : (a.data.tipo === 'grupo' && a.data.b != null) ? a.data.b - b.data.b : b.value - a.value);
        d3.treemap().size([W, H]).tile(tile).round(true)
          .paddingInner(n => n.data.tipo === 'cliente' ? 1 : n.data.tipo === 'raiz' ? (md === 'cliente' ? 4 : 10) : 4)
          .paddingTop(n => n.data.tipo === 'grupo' ? 36 : 0)(raiz);
        return raiz;
      }

      const capaG = document.createElement('div'), capaH = document.createElement('div'), capaC = document.createElement('div');
      tm.append(capaG, capaH, capaC);
      const hojaEl = new Map(), cliEl = new Map();
      clientes.forEach(c => {
        hojasDe(c).forEach(h => {
          const el = document.createElement('div');
          el.className = 'cm-h nace' + (EDADES[h.b].blanco ? ' blanco' : '');
          el.dataset.cli = c.i; el.dataset.edad = h.b;
          el.setAttribute('role', 'button'); el.tabIndex = -1;
          el.setAttribute('aria-label', `${c.nombre}, ${EDADES[h.b].nombre.toLowerCase()}: ${G.mill(h.v)}`);
          el.style.background = EDADES[h.b].color;
          el.innerHTML = `<span><b>${G.esc(nombreCorto(c))}</b>${G.mill(h.v)}</span>`;
          capaH.appendChild(el); hojaEl.set(h.id, el);
        });
        const b = document.createElement('button');
        b.className = 'cm-c'; b.dataset.cli = c.i;
        b.setAttribute('aria-label', `${c.nombre}: saldo ${G.mill(c.saldo)}, vencido ${G.mill(c.vencido)}`);
        b.setAttribute('aria-pressed', c.i === sel);
        b.innerHTML = `<span class="cm-tag"><b>${G.esc(c.nombre)}</b><span>${G.mill(c.saldo)}</span><small>${c.vencido ? G.pct(pct(c.vencido, c.saldo), 0) + ' vencido' : 'Todo al día'}</small></span>`;
        capaC.appendChild(b); cliEl.set(c.i, b);
      });
      verCliente(sel);

      const pos = (el, n) => { el.style.left = n.x0 + 'px'; el.style.top = n.y0 + 'px'; el.style.width = Math.max(0, n.x1 - n.x0) + 'px'; el.style.height = Math.max(0, n.y1 - n.y0) + 'px'; };
      function dibujar(animar = true) {
        const W = tm.clientWidth, H = tm.clientHeight;
        if (!W || !H) return;
        tm.classList.toggle('cm-edad', modo === 'edad');
        if (!animar) tm.classList.add('sin-trans');
        const raiz = layout(modo, W, H);
        raiz.leaves().forEach((n, k) => {
          const el = hojaEl.get(n.data.id); if (!el) return;
          pos(el, n);
          el.style.transitionDelay = animar && !G.reducir ? (k % 24) * 9 + 'ms' : '0ms';
          const w = n.x1 - n.x0, h = n.y1 - n.y0;
          el.classList.toggle('rot', w > 58 && h > 34);
        });
        raiz.descendants().filter(n => n.data.tipo === 'cliente').forEach(n => {
          const el = cliEl.get(n.data.c.i); pos(el, n);
          const w = n.x1 - n.x0, h = n.y1 - n.y0;
          el.className = 'cm-c ' + (w < 62 || h < 28 ? 's0' : h < 50 || w < 92 ? 's1' : h < 76 || w < 120 ? 's2' : 's3') + (n.data.c.i === sel ? ' on' : '');
          el.tabIndex = 0;
        });
        if (modo === 'edad') cliEl.forEach(el => { el.tabIndex = -1; });
        // En Antigüedad cada hoja es un cliente dentro de un tramo: se recorre con Tab, cliente por cliente.
        raiz.leaves().forEach(n => { const el = hojaEl.get(n.data.id); if (el) el.tabIndex = modo === 'edad' ? 0 : -1; });
        // Encabezados de grupo: los viejos se desvanecen y los nuevos aparecen cuando los bloques llegan.
        G.$$('.cm-g', capaG).forEach(g => { if (!animar) g.remove(); else { g.classList.add('fuera'); espera(() => g.remove(), 420); } });
        (raiz.children || []).filter(n => n.data.tipo === 'grupo').forEach(n => {
          const g = document.createElement('div');
          g.className = 'cm-g' + (animar ? ' fuera' : '');
          const venc = modo === 'edad' ? '' : ` · ${G.pct(pct(d3.sum(n.leaves().filter(l => l.data.b > 0), l => l.value), n.value), 0)} vencido`;
          g.innerHTML = `<b>${G.esc(n.data.nombre)}</b><span>${G.mill(n.value)}${venc}</span>`;
          g.title = `${n.data.nombre}: ${G.mill(n.value)}${venc}`;
          g.tabIndex = 0; g.setAttribute('aria-label', g.title); // al enfocar muestra el texto completo
          g.style.left = n.x0 + 'px'; g.style.top = n.y0 + 1 + 'px'; g.style.width = (n.x1 - n.x0) + 'px';
          capaG.appendChild(g);
          if (animar) espera(() => g.classList.remove('fuera'), G.reducir ? 0 : 520);
        });
        if (!animar) { tm.offsetWidth; tm.classList.remove('sin-trans'); }
      }
      G.estilo('cartera-sin-trans', '.cm-tm.sin-trans *{transition:none!important}');

      // Primera aparición: los bloques crecen desde su sitio, del cliente más grande al más chico.
      dibujar(false);
      const orden = [...clientes].sort((a, b) => b.saldo - a.saldo).map(c => c.i);
      cuadro(() => cuadro(() => {
        hojaEl.forEach(el => {
          const k = orden.indexOf(+el.dataset.cli);
          el.style.transitionDelay = G.reducir ? '0ms' : (k * 38 + +el.dataset.edad * 30) + 'ms';
          el.classList.remove('nace');
        });
        G.$$('.cm-g', capaG).forEach(g => g.classList.remove('fuera'));
        espera(() => hojaEl.forEach(el => { el.style.transitionDelay = '0ms'; }), 1400);
      }));

      // Agrupar.
      G.$$('[data-modo]', root).forEach(b => b.addEventListener('click', () => {
        if (modo === b.dataset.modo) return;
        modo = b.dataset.modo;
        G.$$('[data-modo]', root).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
        tip.ocultar();
        dibujar(true);
      }));

      // Filtro por antigüedad (barra y leyenda).
      const mapa = G.$('.cm-mapa', root);
      const filtrar = b => {
        filtro = filtro === b ? null : b;
        mapa.classList.toggle('cm-filtro', filtro != null);
        G.$$('.cm-ley button', root).forEach(x => x.setAttribute('aria-pressed', filtro != null && +x.dataset.edad === filtro));
        G.$$('.cm-edades i', root).forEach(x => x.classList.toggle('on', +x.dataset.edad === filtro));
        hojaEl.forEach(el => el.classList.toggle('apaga', filtro != null && +el.dataset.edad !== filtro));
      };
      G.$$('[data-edad]', mapa).forEach(x => { if (x.closest('.cm-ley, .cm-edades')) x.addEventListener('click', () => filtrar(+x.dataset.edad)); });
      const tecla = e => { if (e.key === 'Escape' && filtro != null && !G.$('.cm-wa')) filtrar(filtro); };
      document.addEventListener('keydown', tecla);
      ctx.alSalir(() => document.removeEventListener('keydown', tecla));

      // Tooltip.
      tm.addEventListener('pointermove', e => {
        const t = e.target.closest('.cm-c, .cm-h'); if (!t) return tip.ocultar();
        const c = clientes[+t.dataset.cli], rc = tm.getBoundingClientRect();
        const filas = c.cartera.map((v, b) => v ? `<span style="display:flex;justify-content:space-between;gap:14px"><span><i style="display:inline-block;width:8px;height:8px;border-radius:2px;background:${EDADES[b].color};margin-right:6px"></i>${EDADES[b].nombre}</span><span class="num">${G.mill(v)}</span></span>` : '').join('');
        tip.mostrar(`<b>${G.esc(c.nombre)}</b><span style="opacity:.75">${G.esc(c.canal)} · ${G.esc(c.region.nombre)}</span>${filas}<span style="display:flex;justify-content:space-between;gap:14px;border-top:1px solid rgba(255,255,255,.2);margin-top:4px;padding-top:4px"><span>Saldo</span><b class="num" style="display:inline;font-size:12.5px">${G.mill(c.saldo)}</b></span>`, e.clientX - rc.left, e.clientY - rc.top);
      });
      tm.addEventListener('pointerleave', () => tip.ocultar());
      tm.addEventListener('keydown', e => {
        const h = e.target.closest('.cm-h');
        if (!h || (e.key !== 'Enter' && e.key !== ' ')) return;
        e.preventDefault(); verCliente(+h.dataset.cli);
      });

      // Redimensionar sin animación.
      let ultimo = [tm.clientWidth, tm.clientHeight];
      const ro = new ResizeObserver(() => {
        const ahora = [tm.clientWidth, tm.clientHeight];
        if (ahora[0] === ultimo[0] && ahora[1] === ultimo[1]) return;
        ultimo = ahora; dibujar(false);
      });
      ro.observe(tm);
      ctx.alSalir(() => ro.disconnect());
    },
  });
})();
