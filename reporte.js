//# allFunctionsCalledOnLoad
// Motor de reportes de la demo: "un clic y sale el reporte completo".
//
// Gesto.reporte.generar(def) abre una experiencia a pantalla completa en dos tiempos:
//   1. Generación (4 a 7 s): a la izquierda, los pasos ("Consultando SAP Business One" con las tools del conector,
//      "Cruzando con CEN y GPS", "Redactando con IA"); a la derecha, las hojas tamaño carta que aparecen, se componen,
//      dibujan sus gráficos, cuentan sus cifras, y el resumen ejecutivo que se escribe solo.
//   2. Final: el documento para recorrer, con Descargar PDF (window.print con CSS de impresión, carta, una hoja por
//      página), Enviar por correo, Compartir por WhatsApp y Programar cada lunes 7:00 a. m. Escape o ✕ cierran.
//   Con prefers-reduced-motion todo aparece de inmediato. Al cerrar o al cambiar de vista (hashchange) se limpian
//   timers, cuadros de animación y listeners; el foco queda dentro del informe y vuelve al botón que lo abrió.
//
// Forma del def (todo opcional salvo titulo y paginas):
//   {
//     titulo: 'Informe semanal de operación',
//     subtitulo: 'Semana del 26 de octubre al 1 de noviembre de 2026',   // admite **negrita**
//     kicker: 'Junta directiva',           // línea pequeña sobre el título de la portada
//     para: 'Junta directiva',             // destinatario (portada y encabezado de cada hoja)
//     area: 'Dirección',                   // quién lo prepara (portada)
//     consultas: [['ventas_periodo', '9 regiones · 30 días', 'precálculo'], ...],  // tools del MCP; origen: 'sap' | 'caché' | 'precálculo'
//     cruces: ['CEN de Carvajal', 'GPS de la flota'],    // lo que se cruza después de SAP
//     destinatarios: { correo: 'la junta directiva (7 personas)', whatsapp: 'el grupo Junta Gesto Agro' },
//     origen: botón que lo abrió (para devolverle el foco; si falta, el elemento activo),
//     paginas: [
//       { tipo: 'portada', frase?: 'Titular del panel verde', destacados: [{ l, v, fmt, n }] },  // la portada (siempre la primera);
//                                                  sin frase usa el titular de la segunda hoja
//       { seccion: 'Ventas', titulo: 'Titular de la hoja', bajada: 'Una o dos líneas', bloques: [ ... ] },
//     ],
//   }
//   Cada bloque: { tipo, titulo?, nota?, fuente?, ancho?: 'completo' | 'medio' | 'tercio' | 'dostercios', dosFilas?: true } más lo suyo:
//     resumen    { parrafos: [{ etiqueta: 'Lo mejor', tono: 'ok', texto: '…' }] }      ← lo escribe la "IA" en vivo
//     kpis       { items: [{ l, v: número, fmt, n: 'nota', tono: 'ok'|'alerta'|'mal' }] } (o texto en vez de v)
//     barras     { datos: [{ l, sub?, v, meta?, tono?, color?, extra?, extraTono? }], fmt, orientacion?: 'columnas',
//                  etiqueta?: ancho px de la etiqueta, leyenda?: [{ l, c }] }  (valores negativos → barras divergentes)
//     linea      { etiquetas: [...], series: [{ nombre, valores, color?, banda?: [[lo, hi], ...] }], fmt, fmtEje?,
//                  area?: true, alto?, umbral?: { v, l }, marca?: { i, l, tono } }
//     dona       { datos: [{ l, v, color? }], fmt, centro?: { v, fmt, l } }
//     tabla      { columnas: [{ l, der?, fmt?, ancho?, nw?: sin partir }], filas: [[celda…]], total?: [celda…] }
//                  celda = texto | número (usa el fmt de la columna) | { t, tono?, chip?: true, sub? }
//     mapa       { regiones: [{ id: id de Gesto.regiones, v, tono?, etiqueta? }], fmt, cali?: true }  (Colombia por región)
//     alertas    { items: [{ tono, t, d, v? }], columnas?: 2 }
//     decisiones { items: [{ t, d, quien?, cuando?, impacto? }] }                        ← los propone la "IA"
//     texto      { parrafos: ['…'] }  (o texto: '…'); destacado: true → con raya verde; pie: true → nota al pie
//     cronograma { desde: 4, hasta: 19, ahora?: 11.33, filas: [{ l, sub?, tramos: [{ ini, fin, t, tono: 'cargue'|'descargue'|'hecho'|'pend'|'tarde' }] }] }
//   fmt: 'mill' | 'n' | 'pct' | 'pct0' | 'dias' | 'usd' | 'dec' | 'signo' o una función. Textos admiten **negrita** y `código`.
//
// Gesto.reporte.boton(id, texto?) devuelve el botón "Generar reporte" de un informe del catálogo
// (Gesto.reporte.informes[id], que arma el def con los modelos de cada área al momento de generar).
// Gesto.reporte.abrir(id, origen) lo genera desde código.
(() => {
  'use strict';
  const G = window.Gesto;
  const R = (G.reporte = G.reporte || {});

  // ---------- utilidades ----------
  const esc = s => G.esc(s ?? '');
  // Cifra y unidad nunca se separan al final de una línea ("99,5 %", "$9.280 M", "39 días").
  const nb = h => h.replace(/(\d) (%|M\b|días\b|min\b)/g, '$1&nbsp;$2');
  const escN = s => nb(esc(s));
  const rico = s => nb(esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`(.+?)`/g, '<code>$1</code>'));
  const signo = (v, d = 1) => { const r = Math.round(v * 10 ** d) / 10 ** d; return (r > 0 ? '+' : r < 0 ? '−' : '') + G.pct(Math.abs(r), d); };
  const FMT = {
    mill: G.mill, n: G.n, pct: v => G.pct(v), pct0: v => G.pct(v, 0), dias: v => G.n(v) + ' días',
    usd: G.usd, dec: v => G.dec(v, 1), signo: v => signo(v), signo0: v => signo(v, 0),
  };
  const fmt = (v, f = 'n') => typeof f === 'function' ? f(v) : (FMT[f] || FMT.n)(v);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const suma = a => a.reduce((s, x) => s + x, 0);
  const MESES_L = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const fechaLarga = (d, anio = true) => `${d.getDate()} de ${MESES_L[d.getMonth()]}${anio ? ' de ' + d.getFullYear() : ''}`;
  const horaTxt = d => { const h = d.getHours(), m = d.getMinutes(); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'a. m.' : 'p. m.'}`; };
  const horaDec = h => { const hh = Math.floor(h), mm = Math.round((h - hh) * 60); return `${hh % 12 || 12}:${String(mm).padStart(2, '0')} ${hh < 12 ? 'a. m.' : 'p. m.'}`; };
  const TONO = { ok: '#2E9E5B', alerta: '#C98A0E', mal: '#D2463C', info: '#2F62B5' };
  const reducido = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const logo = (alto, icono) => G.logoEmpresa ? G.logoEmpresa(alto, icono) : `<img src="${G.empresa.logo}" alt="Gesto Agro" style="height:${alto}px">`;

  // Íconos de línea (16 px).
  const ico = {
    chispa: '<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.5c.5 3.4 1.9 5 5.5 5.5-3.6.5-5 2.1-5.5 5.5C7.5 9.1 6.1 7.5 2.5 7 6.1 6.5 7.5 4.9 8 1.5Z" fill="currentColor"/><path d="M13 11.2c.2 1.3.7 1.9 2 2.1-1.3.2-1.8.8-2 2.1-.2-1.3-.7-1.9-2-2.1 1.3-.2 1.8-.8 2-2.1Z" fill="currentColor" opacity=".6"/></svg>',
    doc: '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 1.75h5.2L12.5 5v8.25a1 1 0 0 1-1 1h-7.5a1 1 0 0 1-1-1V2.75a1 1 0 0 1 1-1Z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M9 1.9V5.2h3.3M5.5 8.5h5M5.5 11h3.2" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
    pdf: '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2v8M4.8 7 8 10.2 11.2 7M2.75 12.5v.75a1 1 0 0 0 1 1h8.5a1 1 0 0 0 1-1v-.75" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    correo: '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><rect x="1.75" y="3.25" width="12.5" height="9.5" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="m2.5 4.5 5.5 4.25 5.5-4.25" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>',
    wa: '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.75a6.25 6.25 0 0 0-5.4 9.4L1.9 14.1l3-.7A6.25 6.25 0 1 0 8 1.75Z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M5.9 5.3c.2-.4.6-.4.8 0l.5 1.1c.1.3 0 .5-.2.7l-.3.3c.4.9 1.1 1.6 2 2l.3-.3c.2-.2.5-.3.7-.2l1.1.5c.4.2.4.6 0 .8-.6.5-1.4.6-2.2.2a6 6 0 0 1-2.9-2.9c-.4-.8-.3-1.6.2-2.2Z" fill="currentColor"/></svg>',
    reloj: '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.25" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M8 4.5V8l2.4 1.6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
    cerrar: '<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="m3 3 8 8M11 3l-8 8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    chulo: '<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="m2.5 6.3 2.3 2.2 4.7-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  };
  R.icono = ico;

  // ---------- estilos ----------
  G.estilo('reporte', `
    /* overlay */
    body.rep-abierto{overflow:hidden}
    .rep{--ac:#1F6B43;position:fixed;inset:0;z-index:400;display:grid;grid-template-rows:auto minmax(0,1fr);background:#E6E9E5;color:var(--tinta);font-family:var(--fuente);font-size:14px;line-height:1.45;-webkit-font-smoothing:antialiased;animation:rep-in .32s ease-out}
    .rep.sale{opacity:0;transition:opacity .18s}
    @keyframes rep-in{from{opacity:0}}
    .rep :where(button){font:inherit;color:inherit;background:none;border:0;cursor:pointer;padding:0;text-align:inherit}
    .rep :focus-visible{outline:2px solid var(--ac);outline-offset:2px;border-radius:6px}
    .rep [tabindex="-1"]:focus{outline:none}
    .rep h1,.rep h2,.rep h3{margin:0;font-weight:600}
    .rep p{margin:0}
    .rep code{font-family:ui-monospace,'Cascadia Mono',Consolas,monospace;font-size:.88em;background:rgba(24,33,28,.06);padding:1px 5px;border-radius:4px}

    .rep-barra{position:relative;display:flex;align-items:center;gap:16px;height:62px;padding:0 18px 0 20px;background:#fff;border-bottom:1px solid var(--linea);z-index:2}
    .rep-barra-izq{display:flex;align-items:center;gap:13px;min-width:0;margin-right:auto}
    .rep-barra-izq .logo-ga{height:26px;width:auto}
    .rep-barra-t{display:grid;line-height:1.25;min-width:0;padding-left:13px;border-left:1px solid var(--linea-2)}
    .rep-barra-t b{font-size:14.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .rep-estado{display:flex;align-items:center;gap:7px;font-size:12px;color:var(--tinta-2);white-space:nowrap}
    .rep-estado .girando{width:11px;height:11px;border-width:1.6px;color:var(--ac)}
    .rep-estado .ok{display:inline-grid;place-items:center;width:15px;height:15px;border-radius:50%;background:var(--ok);color:#fff}
    .rep-estado .ok svg{width:9px;height:9px}
    .rep-prog{position:absolute;left:0;bottom:-1px;height:2px;width:100%;background:var(--ac);transform-origin:left;transform:scaleX(var(--p,0));transition:transform .5s cubic-bezier(.3,.7,.3,1),opacity .6s .4s}
    .rep.listo .rep-prog{opacity:0}
    .rep-acc{display:flex;align-items:center;gap:8px;transition:opacity .4s}
    .rep:not(.listo) .rep-acc{opacity:.35;pointer-events:none}
    .rep-a{display:inline-flex!important;align-items:center;gap:7px;height:36px;padding:0 13px!important;border-radius:9px;border:1px solid var(--linea-2)!important;background:#fff!important;font-size:13px;font-weight:500;white-space:nowrap;transition:background .15s,border-color .15s}
    .rep-a:hover{background:var(--panel-2)!important}
    .rep-a svg{flex:none;color:var(--tinta-2)}
    .rep-a.prim{background:var(--ac)!important;border-color:var(--ac)!important;color:#fff!important;font-weight:600}
    .rep-a.prim svg{color:#fff}
    .rep-a.prim:hover{filter:brightness(1.08)}
    .rep-a.hecho{border-color:color-mix(in srgb,var(--ok) 45%,var(--linea-2))!important;background:var(--verde-suave)!important;color:var(--ok-t)}
    .rep-a.hecho svg{color:var(--ok-t)}
    .rep.listo .rep-a.prim{animation:rep-latido 1.1s ease-out .2s 2}
    @keyframes rep-latido{0%{box-shadow:0 0 0 0 rgba(31,107,67,.45)}100%{box-shadow:0 0 0 10px rgba(31,107,67,0)}}
    .rep-a .c{display:none}
    .rep-zoom{display:flex;align-items:center;border:1px solid var(--linea-2);border-radius:9px;height:36px;overflow:hidden;transition:opacity .4s}
    .rep:not(.listo) .rep-zoom{opacity:.35;pointer-events:none}
    .rep-zoom button{width:32px;height:100%;display:grid;place-items:center;font-size:16px;color:var(--tinta-2)}
    .rep-zoom button:hover{background:var(--panel-2)}
    .rep-zoom span{min-width:46px;text-align:center;font-size:12px;font-variant-numeric:tabular-nums;color:var(--tinta-2)}
    .rep-cerrar{display:inline-flex!important;align-items:center;gap:8px;height:36px;padding:0 10px 0 12px!important;border-radius:9px;color:var(--tinta-2)!important;font-size:13px;margin-left:4px}
    .rep-cerrar:hover{background:var(--panel-2)!important;color:var(--tinta)!important}
    .rep-cerrar kbd{font:inherit;font-size:11px;border:1px solid var(--linea-2);border-radius:5px;padding:0 5px;color:var(--tinta-3)}
    @container (max-width:1560px){.rep-a .l{display:none}.rep-a .c{display:inline}}
    @container (max-width:1360px){.rep-cerrar kbd{display:none}.rep-barra{gap:10px}.rep-zoom{display:none}}

    .rep-cuerpo{display:grid;grid-template-columns:330px minmax(0,1fr);min-height:0;container-type:inline-size}
    .rep-barra{container-type:inline-size}
    /* en el teléfono: Cerrar siempre a la vista, el índice arriba y las hojas a todo el ancho */
    @media screen and (max-width:760px){.rep-barra{flex-wrap:wrap;height:auto;padding:8px 12px;gap:8px}.rep-barra-izq{order:-2;flex:1 1 calc(100% - 100px)}.rep-estado{white-space:normal}.rep-zoom{margin-left:auto}.rep-cerrar{order:-1;margin:0}.rep-zoom{display:flex}.rep-acc{flex:1 1 100%;overflow-x:auto}
      .rep-cuerpo{grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr)}.rep-lado{max-height:34vh;border-right:0;border-bottom:1px solid var(--linea);padding:14px 16px 16px}.rep-mesa{padding:20px 16px 40px}}

    /* panel de pasos */
    .rep-lado{background:#FBFCFB;border-right:1px solid var(--linea);overflow:auto;padding:24px 22px 28px;display:flex;flex-direction:column;gap:22px}
    .rep-gen{display:grid;grid-template-columns:1fr auto;align-items:end;gap:2px 10px}
    .rep-gen-k{grid-column:1/-1;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--tinta-3);font-weight:600}
    .rep-gen-v{font-size:38px;font-weight:600;letter-spacing:-.03em;line-height:1.05;font-variant-numeric:tabular-nums}
    .rep-gen-t{font-size:12px;color:var(--tinta-3);font-variant-numeric:tabular-nums;padding-bottom:6px}
    .rep-gen-barra{grid-column:1/-1;height:4px;border-radius:2px;background:var(--linea);overflow:hidden;margin-top:10px}
    .rep-gen-barra i{display:block;height:100%;background:var(--ac);transform-origin:left;transform:scaleX(var(--p,0));transition:transform .5s cubic-bezier(.3,.7,.3,1)}
    .rep.listo .rep-gen-v{color:var(--ok-t)}
    .rep-pasos{list-style:none;margin:0;padding:0;display:grid;gap:4px}
    .rep-paso{position:relative;display:grid;grid-template-columns:22px minmax(0,1fr);gap:11px;padding:9px 0 10px}
    .rep-paso:not(:last-child)::before{content:'';position:absolute;left:10.5px;top:31px;bottom:-6px;width:1px;background:var(--linea-2)}
    .rep-paso-i{width:22px;height:22px;border-radius:50%;display:grid;place-items:center;border:1.5px solid var(--linea-2);background:#fff;color:#fff;transition:background .25s,border-color .25s}
    .rep-paso.activo .rep-paso-i{border-color:var(--ac);border-right-color:transparent;animation:gira .8s linear infinite}
    .rep-paso.listo .rep-paso-i{background:var(--ac);border-color:var(--ac);animation:rep-pop .35s ease-out}
    .rep-paso-i svg{opacity:0;transition:opacity .2s}
    .rep-paso.listo .rep-paso-i svg{opacity:1}
    @keyframes rep-pop{50%{transform:scale(1.18)}}
    .rep-paso b{display:block;font-size:13.5px;font-weight:600;color:var(--tinta-3);transition:color .25s}
    .rep-paso.activo b,.rep-paso.listo b{color:var(--tinta)}
    .rep-paso-d{display:block;font-size:12px;color:var(--tinta-3);margin-top:1px}
    .rep-tools{list-style:none;margin:9px 0 0;padding:0;display:grid;gap:3px}
    .rep-tool{display:grid;grid-template-columns:12px minmax(0,1fr) auto;align-items:center;column-gap:8px;font-size:11.5px;color:var(--tinta-3);padding:3px 8px 4px 6px;border-radius:7px;transition:background .25s,color .25s}
    .rep-tool i{width:7px;height:7px;border-radius:50%;background:var(--linea-2);justify-self:center;transition:background .2s}
    .rep-tool code{background:none;padding:0;font-size:11.5px;color:inherit}
    .rep-tool span{grid-column:2/-1;font-size:10.5px;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .rep-tool em{grid-row:1;grid-column:3;font-style:normal;font-variant-numeric:tabular-nums;font-size:10.5px;white-space:nowrap}
    .rep-tool.activo{background:var(--verde-suave);color:var(--tinta)}
    .rep-tool.activo i{width:9px;height:9px;background:none;border:1.5px solid var(--ac);border-right-color:transparent;animation:gira .7s linear infinite}
    .rep-tool.listo{color:var(--tinta-2)}
    .rep-tool.listo code{color:var(--tinta)}
    .rep-tool.listo i{background:var(--ok)}
    .rep-tool.listo em{color:var(--tinta-3)}
    @media (max-height:860px){.rep-tool span{display:none}.rep-tools{gap:1px}.rep-lado{gap:16px;padding-top:18px}.rep-gen-v{font-size:32px}}
    .rep-toc{display:grid;gap:2px}
    .rep-lado-h{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--tinta-3);font-weight:600;margin-bottom:6px}
    .rep-toc button{display:grid!important;grid-template-columns:24px minmax(0,1fr) auto;gap:8px;align-items:baseline;padding:6px 8px!important;border-radius:8px;font-size:13px}
    .rep-toc button:hover{background:var(--panel-2)}
    .rep-toc button.on{background:var(--verde-suave)}
    .rep-toc button.on span{color:var(--tinta);font-weight:600}
    .rep-toc em{font-style:normal;color:var(--tinta-3);font-size:11.5px;font-variant-numeric:tabular-nums}
    .rep-toc span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--tinta-2)}
    .rep-toc small{font-size:11px;color:var(--tinta-3)}
    .rep-final{display:none;flex-direction:column;gap:22px;animation:rep-sube .45s ease-out}
    .rep.listo .rep-final{display:flex}
    .rep.listo .rep-pasos{display:none}
    .rep-hecho{display:grid;gap:7px;font-size:12px;color:var(--tinta-2)}
    .rep-hecho>div:not(.rep-lado-h){display:grid;grid-template-columns:14px minmax(0,1fr);gap:8px;align-items:start}
    .rep-hecho i{width:14px;height:14px;border-radius:50%;background:var(--verde-claro);color:var(--ac);display:grid;place-items:center;margin-top:2px}
    .rep-hecho i svg{width:8px;height:8px}
    .rep-hecho b{color:var(--tinta);font-weight:600}
    .rep-prox{border:1px dashed var(--linea-2);border-radius:10px;padding:11px 12px;font-size:12px;color:var(--tinta-2)}
    .rep-prox b{color:var(--tinta)}
    .rep-prox.on{border-style:solid;border-color:color-mix(in srgb,var(--ok) 40%,var(--linea-2));background:var(--verde-suave)}

    /* mesa y hojas */
    .rep-mesa{overflow:auto;padding:28px 32px 60px;scroll-behavior:auto;position:relative}
    .rep-hojas{--z:1;zoom:var(--z);display:flex;flex-direction:column;align-items:center;gap:28px}
    .rep-hoja{--ac:#1F6B43;position:relative;flex:none;width:816px;height:1056px;background:#fff;box-shadow:0 1px 2px rgba(24,33,28,.06),0 14px 44px -10px rgba(24,33,28,.16);overflow:hidden;padding:46px 56px 0;color:var(--tinta);font-family:var(--fuente)}
    /* Las hojas miden siempre lo mismo: el navegador se salta las que no se ven y las que esperan su turno. */
    .rep-hoja{content-visibility:auto;contain-intrinsic-size:816px 1056px}
    .rep-hoja.espera{visibility:hidden;content-visibility:hidden}
    /* Lo que no cabe en una carta sigue (antes se recortaba); se maqueta siempre, porque su alto ya no es el fijo. */
    .rep-hoja.larga{height:auto;min-height:1056px;padding-bottom:72px;content-visibility:visible}
    .rep-hojas{transition:opacity .24s ease-out,transform .3s cubic-bezier(.2,.75,.25,1)}
    .rep-hojas.cambia{opacity:0;transform:translateY(10px)}
    .rep-hojas.mosaico{flex-direction:row;flex-wrap:wrap;justify-content:center;align-content:flex-start;gap:44px;width:calc(var(--cols) * 816px + (var(--cols) - 1) * 44px);margin:0 auto}
    .rep-hojas.mosaico .rep-hoja{box-shadow:0 3px 8px rgba(24,33,28,.08),0 40px 90px -24px rgba(24,33,28,.3)}
    .rep.listo .rep-hojas.mosaico .rep-hoja{cursor:zoom-in;transition:outline-color .15s;outline:8px solid transparent}
    .rep.listo .rep-hojas.mosaico .rep-hoja:hover{outline-color:rgba(31,107,67,.45)}
    .rep-vista{display:flex;align-items:center;gap:2px;background:var(--panel-2);border:1px solid var(--linea);border-radius:9px;padding:2px;height:36px;transition:opacity .4s}
    .rep:not(.listo) .rep-vista{opacity:.35;pointer-events:none}
    .rep-vista button{height:100%;padding:0 11px!important;border-radius:7px;font-size:12.5px;color:var(--tinta-2)!important;white-space:nowrap}
    .rep-vista button.on{background:#fff!important;color:var(--tinta)!important;font-weight:600;box-shadow:0 1px 3px rgba(24,33,28,.12)}
    .rep-hoja.entra{animation:rep-hoja .55s cubic-bezier(.2,.75,.25,1)}
    @keyframes rep-hoja{from{opacity:0;transform:translateY(26px) scale(.985)}}
    @keyframes rep-sube{from{opacity:0;transform:translateY(8px)}}
    .rep-hoja-cab{display:flex;align-items:center;gap:9px;font-size:10.5px;color:var(--tinta-3);padding-bottom:12px;border-bottom:1px solid var(--linea);letter-spacing:.01em}
    .rep-hoja-cab .logo-ga{height:15px;width:auto}
    .rep-hoja-cab b{color:var(--tinta);font-weight:600}
    .rep-hoja-cab .der{margin-left:auto}
    .rep-hoja-pie{position:absolute;left:56px;right:56px;bottom:0;height:46px;display:flex;align-items:center;justify-content:space-between;gap:20px;border-top:1px solid var(--linea);font-size:10px;color:var(--tinta-3)}
    .rep-hoja-pie b{font-weight:600;color:var(--tinta-2)}
    .rep-hoja-pie .pag{font-variant-numeric:tabular-nums;color:var(--tinta-2)}
    .rep-sec{padding:26px 0 20px}
    .rep-sec-k{display:flex;align-items:center;gap:9px;font-size:10.5px;letter-spacing:.11em;text-transform:uppercase;font-weight:600;color:var(--ac)}
    .rep-sec-k i{font-style:normal;color:var(--tinta-3);font-variant-numeric:tabular-nums}
    .rep-sec h2{font-size:26px;line-height:1.14;letter-spacing:-.022em;margin-top:9px;max-width:640px;text-wrap:balance}
    .rep-sec p{font-size:13.5px;color:var(--tinta-2);margin-top:8px;max-width:600px;line-height:1.5;text-wrap:pretty}
    .rep-cont{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:24px 24px;align-content:start}

    /* aparición de bloques */
    .rep-b{opacity:0;transform:translateY(10px);transition:opacity .45s ease-out,transform .55s cubic-bezier(.2,.75,.25,1)}
    .rep-b.on{opacity:1;transform:none}
    .rep-bc{margin-bottom:11px}
    .rep-bc h3{font-size:13px;font-weight:600;letter-spacing:-.005em}
    .rep-bc p{font-size:11.5px;color:var(--tinta-3);margin-top:1px}
    .rep-fuente{margin-top:9px;font-size:10px;color:var(--tinta-3)}
    .rep-fuente code{font-size:9.5px;padding:0 4px}

    /* kpis */
    .rep-kpis{display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:18px}
    .rep-kpi{display:grid;align-content:start;gap:3px;padding-top:11px;border-top:1px solid var(--linea-2);position:relative}
    .rep-kpi::before{content:'';position:absolute;left:0;top:-1px;width:28px;height:2px;background:var(--c)}
    .rep-kpi-l{font-size:10.5px;letter-spacing:.05em;text-transform:uppercase;color:var(--tinta-2);font-weight:500}
    .rep-kpi-v{font-size:27px;font-weight:600;letter-spacing:-.025em;line-height:1.1;font-variant-numeric:tabular-nums;white-space:nowrap}
    .rep-kpi-n{font-size:11px;color:var(--tinta-3);line-height:1.35}
    .rep-kpi-n.ok{color:var(--ok-t)} .rep-kpi-n.alerta{color:var(--alerta-t)} .rep-kpi-n.mal{color:var(--mal-t)}

    /* barras horizontales */
    .rep-filas{display:grid;gap:7px}
    .rep-fila{display:grid;grid-template-columns:var(--et,118px) minmax(0,1fr) auto;align-items:center;gap:10px;font-size:11.5px}
    .rep-fila.x{grid-template-columns:var(--et,118px) minmax(0,1fr) auto 46px}
    .rep-fila-l{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.2}
    .rep-fila-l small{display:block;font-size:10px;color:var(--tinta-3)}
    .rep-pista{position:relative;height:11px;background:var(--hundido);border-radius:2px}
    .rep-barra-i{position:absolute;top:0;bottom:0;border-radius:2px;transform:scaleX(0);transition:transform .9s cubic-bezier(.2,.75,.25,1) calc(var(--i,0) * 55ms)}
    .on .rep-barra-i{transform:none}
    .rep-meta{position:absolute;top:-3px;bottom:-3px;width:2px;margin-left:-1px;background:var(--tinta);border-radius:1px;opacity:0;transition:opacity .3s calc(.5s + var(--i,0) * 55ms)}
    .on .rep-meta{opacity:1}
    .rep-cero{position:absolute;top:-4px;bottom:-4px;width:1px;background:var(--tinta-3)}
    .rep-fila-v{font-variant-numeric:tabular-nums;font-weight:600;white-space:nowrap;text-align:right;min-width:52px}
    .rep-fila-x{font-variant-numeric:tabular-nums;font-size:10.5px;text-align:right;color:var(--tinta-3)}
    .rep-fila-x.ok{color:var(--ok-t)} .rep-fila-x.alerta{color:var(--alerta-t)} .rep-fila-x.mal{color:var(--mal-t)}
    .rep-ley{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:10.5px;color:var(--tinta-2);margin-top:10px}
    .rep-ley span{display:inline-flex;align-items:center;gap:6px}
    .rep-ley i{width:9px;height:9px;border-radius:2px;background:var(--c)}
    .rep-ley i.meta{width:2px;height:11px;border-radius:1px;background:var(--tinta)}
    /* columnas */
    .rep-cols{display:flex;align-items:stretch;gap:10px}
    .rep-col{flex:1;display:grid;grid-template-rows:auto minmax(0,1fr) auto;gap:5px;min-width:0;text-align:center}
    .rep-col-v{font-size:11.5px;font-weight:600;font-variant-numeric:tabular-nums}
    .rep-col-p{position:relative;display:flex;align-items:flex-end;justify-content:center;border-bottom:1px solid var(--linea-2)}
    .rep-col-p i{display:block;width:min(100%,46px);border-radius:3px 3px 0 0;transform:scaleY(0);transform-origin:bottom;transition:transform .9s cubic-bezier(.2,.75,.25,1) calc(var(--i,0) * 70ms)}
    .on .rep-col-p i{transform:none}
    .rep-col-l{font-size:10.5px;color:var(--tinta-2);line-height:1.2}
    /* svg: líneas, donas, mapa */
    .rep-svg{display:block;overflow:visible}
    .rep-svg text{font-family:var(--fuente);font-size:10px;fill:var(--tinta-3)}
    .rep-trazo{stroke-dasharray:1;stroke-dashoffset:1;transition:stroke-dashoffset 1.4s cubic-bezier(.45,.1,.25,1) calc(var(--i,0) * 160ms)}
    .on .rep-trazo{stroke-dashoffset:0}
    .rep-relleno{opacity:0;transition:opacity .8s .7s}
    .on .rep-relleno{opacity:1}
    .rep-punto{opacity:0;transform-box:fill-box;transform-origin:center;transform:scale(.3);transition:opacity .3s 1.2s,transform .4s cubic-bezier(.3,1.6,.5,1) 1.2s}
    .on .rep-punto{opacity:1;transform:none}
    .rep-dona-w{display:flex;align-items:center;gap:16px}
    .rep-dona-g{position:relative;flex:none}
    .rep-seg{stroke-dasharray:0 100;transition:stroke-dasharray 1s cubic-bezier(.3,.7,.3,1) calc(var(--i,0) * 120ms)}
    .on .rep-seg{stroke-dasharray:var(--da)}
    .rep-dona-c{position:absolute;inset:0;display:grid;place-content:center;text-align:center;line-height:1.15}
    .rep-dona-c b{font-size:21px;font-weight:600;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
    .rep-dona-c small{font-size:10px;color:var(--tinta-3);max-width:90px}
    .rep-dona-l{flex:1;display:grid;gap:6px;min-width:0;font-size:11.5px}
    .rep-dona-l div{display:grid;grid-template-columns:9px minmax(0,1fr) auto auto;gap:7px;align-items:center}
    .rep-dona-l i{width:9px;height:9px;border-radius:2px;background:var(--c)}
    .rep-dona-l span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .rep-dona-l b{font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}
    .rep-dona-l em{font-style:normal;color:var(--tinta-3);font-size:10.5px;min-width:28px;text-align:right;font-variant-numeric:tabular-nums}
    .rep-depto{opacity:0;transition:opacity .5s calc(var(--i,0) * 18ms)}
    .on .rep-depto{opacity:1}
    .rep-mapa-et{opacity:0;transition:opacity .4s calc(.6s + var(--i,0) * 70ms)}
    .on .rep-mapa-et{opacity:1}
    .rep-mapa-et text{font-size:9.5px;fill:var(--tinta-2);paint-order:stroke;stroke:#fff;stroke-width:3px;stroke-linejoin:round}
    .rep-mapa-et .c{font-weight:600;fill:var(--tinta);font-size:10px}

    /* tabla */
    .rep-tabla{width:100%;border-collapse:collapse;font-size:11.5px}
    .rep-tabla th{font-size:9.5px;letter-spacing:.06em;text-transform:uppercase;font-weight:600;color:var(--tinta-3);text-align:left;padding:0 8px 7px 0;border-bottom:1px solid var(--tinta)}
    .rep-tabla td{padding:7px 8px 7px 0;border-bottom:1px solid var(--linea);font-variant-numeric:tabular-nums;vertical-align:top;line-height:1.3}
    .rep-tabla .der{text-align:right}
    .rep-tabla td.nw{white-space:nowrap}
    .rep-tabla td small{display:block;font-size:10px;color:var(--tinta-3)}
    .rep-tabla tfoot td{font-weight:600;border-bottom:0;border-top:1px solid var(--tinta)}
    .rep-tabla tbody tr{opacity:0;transition:opacity .35s calc(var(--i,0) * 45ms)}
    .on .rep-tabla tbody tr{opacity:1}
    .rep-tabla .ok{color:var(--ok-t)} .rep-tabla .alerta{color:var(--alerta-t)} .rep-tabla .mal{color:var(--mal-t)}
    .rep-chip{display:inline-block;font-size:10px;font-weight:600;padding:1px 7px;border-radius:999px;background:var(--panel-2);color:var(--tinta-2);white-space:nowrap}
    .rep-tabla .rep-chip.ok,.rep-chip.ok{background:rgba(46,158,91,.12);color:var(--ok-t)}
    .rep-tabla .rep-chip.alerta,.rep-chip.alerta{background:rgba(201,138,14,.14);color:var(--alerta-t)}
    .rep-tabla .rep-chip.mal,.rep-chip.mal{background:rgba(210,70,60,.11);color:var(--mal-t)}
    .rep-tabla .rep-chip.info,.rep-chip.info{background:rgba(47,98,181,.1);color:#2A5699}

    /* alertas */
    .rep-alertas{list-style:none;margin:0;padding:0;display:grid;gap:8px}
    .rep-alertas.dos{grid-template-columns:1fr 1fr;gap:8px 18px}
    .rep-alertas li{display:grid;grid-template-columns:3px minmax(0,1fr) auto;gap:11px;padding:2px 0;opacity:0;transform:translateX(-6px);transition:opacity .4s calc(var(--i,0) * 90ms),transform .5s calc(var(--i,0) * 90ms)}
    .on .rep-alertas li{opacity:1;transform:none}
    .rep-alertas li>i{border-radius:2px;background:var(--alerta)}
    .rep-alertas li.mal>i{background:var(--mal)} .rep-alertas li.ok>i{background:var(--ok)} .rep-alertas li.info>i{background:var(--info)}
    .rep-alertas b{display:block;font-size:12px;font-weight:600;line-height:1.3}
    .rep-alertas p{font-size:11px;color:var(--tinta-2);margin-top:2px;line-height:1.4}
    .rep-al-v{font-size:12px;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}

    /* decisiones */
    .rep-dec{background:linear-gradient(180deg,#F1F7F3,#F7FAF8);border:1px solid #D5E6DB;border-radius:10px;padding:18px 20px 8px}
    .rep-dec-cab{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:6px}
    .rep-dec-cab h3{font-size:15px;letter-spacing:-.01em;color:#16523A}
    .rep-dec ol{list-style:none;margin:0;padding:0}
    .rep-dec li{display:grid;grid-template-columns:26px minmax(0,1fr);gap:12px;padding:11px 0 12px;border-top:1px solid #DCE9E0}
    .rep-dec li:first-child{border-top:0}
    .rep-dec-n{width:24px;height:24px;border-radius:50%;background:var(--ac);color:#fff;display:grid;place-items:center;font-size:11.5px;font-weight:600;font-variant-numeric:tabular-nums}
    .rep-dec b{display:block;font-size:13px;line-height:1.3}
    .rep-dec p{font-size:11.5px;color:var(--tinta-2);margin-top:3px;line-height:1.45}
    .rep-dec-meta{display:flex;flex-wrap:wrap;gap:3px 16px;margin-top:6px;font-size:10.5px;color:var(--tinta-3)}
    .rep-dec-meta b{display:inline;font-size:10.5px;color:var(--tinta-2)}
    .rep-ia-chip{display:inline-flex;align-items:center;gap:6px;font-size:10.5px;font-weight:500;color:#16523A;background:#E3EEE7;border-radius:999px;padding:3px 10px 3px 8px;white-space:nowrap}
    .rep-ia-chip svg{width:12px;height:12px}
    .rep-ia .rep-dec li{opacity:0;transform:translateY(6px);transition:opacity .4s,transform .5s cubic-bezier(.2,.75,.25,1)}
    .rep-ia .rep-dec li.on,.rep-ia.listo .rep-dec li{opacity:1;transform:none}

    /* resumen que se escribe solo */
    .rep-res{display:grid;gap:15px}
    .rep-res-cab{display:flex;align-items:center;gap:10px}
    .rep-res-p{display:grid;grid-template-columns:136px minmax(0,1fr);gap:18px;padding-top:14px;border-top:1px solid var(--linea)}
    .rep-res-e{font-size:10.5px;letter-spacing:.08em;text-transform:uppercase;font-weight:600;color:var(--ac);padding-top:3px;display:flex;gap:7px;align-items:baseline}
    .rep-res-e::before{content:'';width:7px;height:7px;border-radius:2px;background:currentColor;flex:none;transform:translateY(-1px)}
    .rep-res-p.alerta .rep-res-e{color:var(--alerta-t)} .rep-res-p.mal .rep-res-e{color:var(--mal-t)} .rep-res-p.ok .rep-res-e{color:var(--ok-t)}
    .rep-res-p p{font-size:14px;line-height:1.62;color:#26302A;text-wrap:pretty;min-height:4.86em}
    .rep-res-p p b{font-weight:600;color:var(--tinta)}
    .rep-caret{display:inline-block;width:2px;height:1.05em;background:var(--ac);vertical-align:-2px;margin-left:1px;animation:rep-parpadeo .9s steps(1) infinite}
    @keyframes rep-parpadeo{50%{opacity:0}}
    .rep-esq{display:grid;gap:9px;padding-top:5px}
    .rep-esq i{display:block;height:9px;border-radius:5px;background:linear-gradient(90deg,#EEF1EE 0%,#E2E8E3 40%,#EEF1EE 80%);background-size:200% 100%;animation:rep-brilla 1.3s linear infinite}
    @keyframes rep-brilla{to{background-position:-200% 0}}
    .rep-texto{display:grid;gap:9px;font-size:12.5px;line-height:1.55;color:#26302A}
    .rep-texto b{font-weight:600}
    .rep-nota{border-left:2px solid var(--ac);padding:2px 0 2px 14px}
    .rep-texto.pie{font-size:11px;line-height:1.5;color:var(--tinta-2);padding-top:12px;border-top:1px solid var(--linea)}
    .rep-texto.pie b{color:var(--tinta)}

    /* cronograma */
    .rep-cro{font-size:10.5px}
    .rep-cro-h,.rep-cro-f{display:grid;grid-template-columns:78px minmax(0,1fr);align-items:center}
    .rep-cro-h{color:var(--tinta-3);font-size:9.5px;height:18px}
    .rep-cro-f{height:34px;border-top:1px solid var(--linea)}
    .rep-cro-f:last-child{border-bottom:1px solid var(--linea)}
    .rep-cro-l{line-height:1.15}
    .rep-cro-l b{display:block;font-weight:600;font-size:11px}
    .rep-cro-l small{font-size:9.5px;color:var(--tinta-3)}
    .rep-cro-p{position:relative;height:100%}
    .rep-cro-h .rep-cro-p>span{position:absolute;transform:translateX(-50%);white-space:nowrap}
    .rep-cro-t{position:absolute;top:7px;bottom:7px;border-radius:3px;padding:0 4px;display:block;line-height:20px;overflow:hidden;text-overflow:clip;white-space:nowrap;letter-spacing:-.01em;font-size:9.5px;font-weight:600;color:#fff;opacity:0;transform:scaleX(.4);transform-origin:left;transition:opacity .3s calc(var(--i,0) * 22ms),transform .5s cubic-bezier(.2,.75,.25,1) calc(var(--i,0) * 22ms)}
    .on .rep-cro-t{opacity:1;transform:none}
    .rep-cro-t.cargue{background:#1F6B43}.rep-cro-t.descargue{background:#3F4F5A}
    .rep-cro-t.hecho{background:#DCEBE1;color:#2B5A3F}
    .rep-cro-t.pend{background:#fff;color:var(--tinta-2);box-shadow:inset 0 0 0 1px var(--linea-2)}
    .rep-cro-t.pend,.rep-cro-t.hecho{font-weight:500}
    .rep-cro-t.tarde{background:#fff;color:var(--mal-t);box-shadow:inset 0 0 0 1px var(--mal);background-image:repeating-linear-gradient(135deg,rgba(210,70,60,.1) 0 4px,transparent 4px 8px)}
    .rep-cro-ahora{position:absolute;top:-2px;bottom:-2px;width:1.5px;background:var(--mal);z-index:1}
    .rep-cro-ahora b{position:absolute;top:-17px;left:50%;transform:translateX(-50%);background:var(--mal);color:#fff;font-size:9px;padding:1px 5px;border-radius:4px;white-space:nowrap;font-weight:600}

    /* portada */
    .rep-portada{padding:46px 56px 0}
    .rep-por-top{display:flex;align-items:center;justify-content:space-between}
    .rep-por-top .logo-ga{height:42px;width:auto}
    .rep-por-top span{font-size:10px;letter-spacing:.12em;text-transform:uppercase;color:var(--tinta-3);font-weight:600}
    .rep-por-tit{margin-top:86px}
    .rep-por-k{display:inline-flex;align-items:center;gap:9px;font-size:11px;letter-spacing:.12em;text-transform:uppercase;font-weight:600;color:var(--ac)}
    .rep-por-k::before{content:'';width:22px;height:2px;background:var(--ac)}
    .rep-por-tit h1{font-size:50px;line-height:1.02;letter-spacing:-.04em;margin-top:16px;max-width:620px;text-wrap:balance}
    .rep-por-tit p{font-size:16px;line-height:1.5;color:var(--tinta-2);margin-top:16px;max-width:540px;text-wrap:pretty}
    .rep-por-meta{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));margin:34px 0 0;border-top:1px solid var(--tinta)}
    .rep-por-meta div{padding:11px 14px 0 0}
    .rep-por-meta dt{font-size:9.5px;letter-spacing:.08em;text-transform:uppercase;color:var(--tinta-3);font-weight:600}
    .rep-por-meta dd{margin:3px 0 0;font-size:12.5px;font-weight:500;line-height:1.35}
    .rep-por-panel{position:absolute;left:0;right:0;bottom:0;height:432px;background:radial-gradient(120% 90% at 85% 10%,#2A7A50 0%,#1C5F3C 45%,#123F28 100%);color:#fff;overflow:hidden}
    .rep-por-frase{position:absolute;left:56px;top:44px;width:360px;font-size:19px;line-height:1.32;font-weight:500;letter-spacing:-.012em;color:#fff;text-wrap:balance}
    .rep-por-dest.bajo{top:150px}
    .rep-por-dest{position:absolute;left:56px;top:50px;width:340px;display:grid;grid-template-columns:1fr 1fr;gap:24px 28px}
    .rep-por-d{display:grid;gap:3px;padding-top:12px;border-top:1px solid rgba(255,255,255,.28)}
    .rep-por-d>span{font-size:9.5px;letter-spacing:.08em;text-transform:uppercase;color:rgba(255,255,255,.66);font-weight:600}
    .rep-por-d b{font-size:31px;font-weight:600;letter-spacing:-.03em;line-height:1.08;font-variant-numeric:tabular-nums;white-space:nowrap}
    .rep-por-d small{font-size:11px;color:rgba(255,255,255,.74);line-height:1.35}
    .rep-por-red{position:absolute;right:20px;top:14px}
    .rep-por-red .dep{fill:rgba(255,255,255,.055);stroke:rgba(255,255,255,.2);stroke-width:.6}
    .rep-por-red .ruta{fill:none;stroke:rgba(255,255,255,.55);stroke-width:1;stroke-linecap:round}
    .rep-por-red .nodo{fill:rgba(255,255,255,.16);stroke:#fff;stroke-width:1}
    .rep-por-red .nodo-c{fill:#fff}
    .rep-por-red text{font-family:var(--fuente);font-size:9px;fill:rgba(255,255,255,.82)}
    .rep-por-pie{position:absolute;left:56px;right:56px;bottom:0;height:52px;display:flex;align-items:center;justify-content:space-between;border-top:1px solid rgba(255,255,255,.18);font-size:10.5px;color:rgba(255,255,255,.72)}
    .rep-por-pie b{color:#fff;font-weight:600}
    .rep-por-pie em{font-style:normal;border:1px dashed rgba(255,255,255,.45);border-radius:999px;padding:3px 10px;font-size:10px}

    @media (prefers-reduced-motion:reduce){.rep *,.rep *::before,.rep *::after{animation:none!important;transition:none!important}}

    /* impresión: solo el informe, una hoja carta por página */
    @media print{
      @page{size:letter;margin:0}
      html,body{background:#fff!important;height:auto!important;overflow:visible!important}
      body.rep-abierto>:not(.rep){display:none!important}
      .rep{position:static!important;display:block!important;background:none!important;animation:none!important}
      .rep-barra,.rep-lado,.rep .toast{display:none!important}
      .rep-cuerpo{display:block!important}
      .rep-mesa{overflow:visible!important;padding:0!important;height:auto!important}
      .rep-hojas,.rep-hojas.mosaico{zoom:1!important;display:block!important;width:auto!important;margin:0!important;gap:0!important}
      .rep-hoja{display:block!important;content-visibility:visible!important;box-shadow:none!important;margin:0!important;break-after:page;page-break-after:always;animation:none!important}
      .rep-hoja:last-child{break-after:auto;page-break-after:auto}
      @page larga{size:letter;margin:40px 0}
      .rep-hoja.larga{page:larga;overflow:visible!important;min-height:calc(976px*(var(--pags) - 1) + 60px)!important;padding-top:6px!important}
      .rep-hoja.larga :is(tr,li,.rep-fila,.rep-bc){break-inside:avoid}
      .rep *{-webkit-print-color-adjust:exact;print-color-adjust:exact;transition:none!important;animation:none!important}
      .rep-caret{display:none}
    }
  `);

  // ---------- bloques ----------
  const SPAN = { completo: 6, medio: 3, tercio: 2, dostercios: 4 };
  const ANCHO_CONT = 704, GAP = 24;
  const anchoPx = span => (span / 6) * (ANCHO_CONT + GAP) - GAP;
  const contar = (v, f) => typeof v === 'number' && typeof f !== 'function' ? `<span data-contar="${v}" data-fmt="${f || 'n'}">${fmt(v, f)}</span>` : esc(typeof v === 'number' ? fmt(v, f) : v);

  // pasos "bonitos" para los ejes
  const paso = (lo, hi, n = 4) => {
    const raw = (hi - lo) / n || 1, p = 10 ** Math.floor(Math.log10(raw));
    return [1, 2, 2.5, 5, 10].map(k => k * p).find(k => k >= raw);
  };

  const B = {
    kpis(b) {
      return `<div class="rep-kpis" style="--n:${b.items.length}">${b.items.map(k => `<div class="rep-kpi" style="--c:${TONO[k.tono] || 'var(--tinta)'}">
        <span class="rep-kpi-l">${escN(k.l)}</span><span class="rep-kpi-v">${k.v != null ? contar(k.v, k.fmt) : esc(k.texto)}</span>${k.n ? `<span class="rep-kpi-n ${k.tono || ''}">${rico(k.n)}</span>` : ''}</div>`).join('')}</div>`;
    },

    barras(b, w) {
      const d = b.datos, f = b.fmt || 'n';
      if (b.orientacion === 'columnas') {
        const max = Math.max(...d.map(x => x.v)) || 1;
        return `<div class="rep-cols" style="height:${b.alto || 150}px">${d.map((x, i) => `<div class="rep-col" style="--i:${i}"><span class="rep-col-v">${fmt(x.v, f)}</span>
          <span class="rep-col-p"><i style="height:${Math.max(x.v / max * 100, 1.5)}%;background:${x.color || TONO[x.tono] || 'var(--ac)'}"></i></span><span class="rep-col-l">${esc(x.l)}</span></div>`).join('')}</div>${leyenda(b)}`;
      }
      const min = Math.min(0, ...d.map(x => x.v));
      const max = Math.max(0, ...d.map(x => Math.max(x.v, x.meta ?? -Infinity)));
      const rango = (max - min) * 1.03 || 1, X = v => (v - min) / rango * 100, cero = X(0);
      const extra = d.some(x => x.extra != null);
      const et = b.etiqueta || (w > 500 ? 150 : w > 300 ? 108 : 86);
      return `<div class="rep-filas" style="--et:${et}px">${d.map((x, i) => {
        const a = X(x.v), col = x.color || TONO[x.tono] || b.color || (x.v < 0 ? TONO.mal : 'var(--ac)');
        return `<div class="rep-fila${extra ? ' x' : ''}" style="--i:${i}"><span class="rep-fila-l" title="${esc(x.l)}">${esc(x.l)}${x.sub ? `<small>${esc(x.sub)}</small>` : ''}</span>
          <span class="rep-pista">${min < 0 ? `<i class="rep-cero" style="left:${cero}%"></i>` : ''}<i class="rep-barra-i" style="left:${Math.min(a, cero)}%;width:${Math.abs(a - cero)}%;background:${col};transform-origin:${x.v < 0 ? 'right' : 'left'}"></i>${x.meta != null ? `<i class="rep-meta" style="left:${X(x.meta)}%"></i>` : ''}</span>
          <span class="rep-fila-v">${fmt(x.v, f)}</span>${extra ? `<span class="rep-fila-x ${x.extraTono || ''}">${esc(x.extra ?? '')}</span>` : ''}</div>`;
      }).join('')}</div>${leyenda(b, d.some(x => x.meta != null))}`;
    },

    linea(b, w) {
      const H = b.alto || 190, M = { t: 14, r: 14, b: 24, l: 44 };
      const n = b.etiquetas.length, todos = [];
      b.series.forEach(s => { todos.push(...s.valores); (s.banda || []).forEach(([lo, hi]) => todos.push(lo, hi)); });
      if (b.umbral) todos.push(b.umbral.v);
      let lo = Math.min(...todos), hi = Math.max(...todos);
      if (b.desdeCero !== false && lo > 0 && lo < hi * 0.35) lo = 0;
      const st = paso(lo, hi); lo = Math.floor(lo / st) * st; hi = Math.ceil(hi / st) * st;
      const X = i => M.l + i * (w - M.l - M.r) / (n - 1), Y = v => M.t + (1 - (v - lo) / (hi - lo || 1)) * (H - M.t - M.b);
      const fe = b.fmtEje || (v => G.n(v));
      const ticks = []; for (let v = lo; v <= hi + 1e-9; v += st) ticks.push(v);
      const cada = Math.ceil(n / (w > 500 ? 13 : 7));
      const pts = s => s.valores.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`);
      let svg = ticks.map(v => `<line x1="${M.l}" x2="${w - M.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="${v === lo ? '#C9D0CA' : '#ECEFEC'}"/><text x="${M.l - 8}" y="${Y(v) + 3.5}" text-anchor="end">${fe(v)}</text>`).join('');
      svg += b.etiquetas.map((e, i) => i % cada === 0 || i === n - 1 ? `<text x="${X(i)}" y="${H - 6}" text-anchor="middle">${esc(e)}</text>` : '').join('');
      b.series.forEach((s, k) => {
        const c = s.color || (k ? '#9AA39D' : 'var(--ac)');
        if (s.banda) svg += `<path class="rep-relleno" d="M${s.banda.map(([, h], i) => `${X(i)},${Y(h)}`).join('L')}L${s.banda.map(([l], i) => `${X(i)},${Y(l)}`).reverse().join('L')}Z" fill="${c}" fill-opacity=".1"/>`;
        if (b.area && k === 0) svg += `<path class="rep-relleno" d="M${X(0)},${Y(lo)}L${pts(s).join('L')}L${X(n - 1)},${Y(lo)}Z" fill="${c}" fill-opacity=".09"/>`;
        svg += `<path class="rep-trazo" style="--i:${k}" pathLength="1" d="M${pts(s).join('L')}" fill="none" stroke="${c}" stroke-width="${k ? 1.6 : 2.2}" stroke-linejoin="round" stroke-linecap="round" ${s.punteada ? 'stroke-dasharray="4 4"' : ''}/>`;
        const u = s.valores.length - 1;
        if (!b.marca || b.marca.i !== u) svg += `<circle class="rep-punto" cx="${X(u)}" cy="${Y(s.valores[u])}" r="3.4" fill="${c}" stroke="#fff" stroke-width="1.5"/>`;
      });
      if (b.umbral) svg += `<line x1="${M.l}" x2="${w - M.r}" y1="${Y(b.umbral.v)}" y2="${Y(b.umbral.v)}" stroke="${TONO.mal}" stroke-width="1.2" stroke-dasharray="4 3"/><text x="${w - M.r}" y="${Y(b.umbral.v) - 5}" text-anchor="end" style="fill:var(--mal-t);font-weight:600">${esc(b.umbral.l)}</text>`;
      if (b.marca) {
        const v = b.series[0].valores[b.marca.i], x = X(b.marca.i), y = Y(v), c = TONO[b.marca.tono] || TONO.mal;
        const izq = x > w * 0.62, tw = Math.min(210, b.marca.l.length * 5.6 + 18);
        svg += `<g class="rep-punto"><circle cx="${x}" cy="${y}" r="9" fill="${c}" opacity=".18"/><circle cx="${x}" cy="${y}" r="4.2" fill="${c}" stroke="#fff" stroke-width="1.6"/>
          <rect x="${izq ? x - tw - 10 : x + 10}" y="${y + 10}" width="${tw}" height="22" rx="5" fill="var(--tinta)"/><text x="${izq ? x - 10 - tw / 2 : x + 10 + tw / 2}" y="${y + 24.5}" text-anchor="middle" style="fill:#fff;font-weight:600;font-size:10px">${esc(b.marca.l)}</text></g>`;
      }
      const ley = b.series.length > 1 || b.banda ? `<div class="rep-ley">${b.series.map((s, k) => `<span><i style="--c:${s.color || (k ? '#9AA39D' : 'var(--ac)')}"></i>${esc(s.nombre)}</span>`).join('')}${b.series.some(s => s.banda) ? '<span><i style="--c:rgba(31,107,67,.18)"></i>Rango probable</span>' : ''}</div>` : '';
      return `<svg class="rep-svg" width="${w}" height="${H}" viewBox="0 0 ${w} ${H}" role="img" aria-label="${esc(b.titulo || 'Gráfico de línea')}">${svg}</svg>${ley}`;
    },

    dona(b, w) {
      const d = b.datos, tot = suma(d.map(x => x.v)) || 1, f = b.fmt || 'n';
      const S = b.tamano || (w > 420 ? 150 : 122), sw = b.grosor || (S > 130 ? 19 : 16), r = S / 2 - sw / 2 - 1, c = S / 2;
      let acc = 0;
      const segs = d.map((x, i) => {
        const p = x.v / tot * 100, col = x.color || PALETA[i % PALETA.length];
        const s = `<circle class="rep-seg" style="--i:${i};--da:${Math.max(p - 0.7, 0.1)} ${100 - Math.max(p - 0.7, 0.1)}" r="${r}" cx="${c}" cy="${c}" pathLength="100" fill="none" stroke="${col}" stroke-width="${sw}" stroke-dashoffset="${-acc}" transform="rotate(-90 ${c} ${c})"/>`;
        acc += p; return s;
      }).join('');
      const centro = b.centro || { v: tot, fmt: f, l: 'Total' };
      return `<div class="rep-dona-w"><div class="rep-dona-g" style="width:${S}px;height:${S}px"><svg class="rep-svg" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}" role="img" aria-label="${esc(b.titulo || 'Gráfico de dona')}"><circle r="${r}" cx="${c}" cy="${c}" fill="none" stroke="#F0F3F0" stroke-width="${sw}"/>${segs}</svg>
        <div class="rep-dona-c"><b>${centro.v != null ? contar(centro.v, centro.fmt || f) : ''}</b><small>${esc(centro.l || '')}</small></div></div>
        <div class="rep-dona-l">${d.map((x, i) => `<div><i style="--c:${x.color || PALETA[i % PALETA.length]}"></i><span title="${esc(x.l)}">${esc(x.l)}</span><b>${fmt(x.v, f)}</b><em>${G.pct(x.v / tot * 100, 0)}</em></div>`).join('')}</div></div>`;
    },

    tabla(b) {
      const cols = b.columnas;
      const celda = (v, c) => {
        if (v == null || v === '') return '<span style="color:var(--tinta-3)">—</span>';
        if (typeof v === 'number') return fmt(v, c.fmt);
        if (typeof v === 'object') {
          const t = typeof v.t === 'number' ? fmt(v.t, v.fmt || c.fmt) : esc(v.t);
          return (v.chip ? `<span class="rep-chip ${v.tono || ''}">${t}</span>` : v.tono ? `<span class="${v.tono}">${t}</span>` : v.b ? `<b>${t}</b>` : t) + (v.sub ? `<small>${esc(v.sub)}</small>` : '');
        }
        return rico(v);
      };
      return `<table class="rep-tabla"><thead><tr>${cols.map(c => `<th class="${c.der ? 'der' : ''}"${c.ancho ? ` style="width:${c.ancho}"` : ''}>${esc(c.l)}</th>`).join('')}</tr></thead>
        <tbody>${b.filas.map((f, i) => `<tr style="--i:${i}">${f.map((v, j) => `<td class="${cols[j]?.der ? 'der' : ''}${cols[j]?.nw ? ' nw' : ''}">${celda(v, cols[j] || {})}</td>`).join('')}</tr>`).join('')}</tbody>
        ${b.total ? `<tfoot><tr>${b.total.map((v, j) => `<td class="${cols[j]?.der ? 'der' : ''}">${celda(v, cols[j] || {})}</td>`).join('')}</tr></tfoot>` : ''}</table>`;
    },

    mapa(b, w) {
      const feats = G.geo?.colombia?.features;
      if (!feats) return B.barras({ datos: b.regiones.map(x => ({ l: G.regiones.find(r => r.id === x.id)?.nombre || x.id, v: x.v, tono: x.tono })), fmt: b.fmt }, w);
      const L = { o: -79.1, e: -66.8, n: 12.55, s: -4.3 }, KX = Math.cos(4.3 * Math.PI / 180);
      const H = b.alto || Math.round(w * (L.n - L.s) / ((L.e - L.o) * KX));
      const k = Math.min(w / ((L.e - L.o) * KX), H / (L.n - L.s));
      const ox = (w - (L.e - L.o) * KX * k) / 2, oy = (H - (L.n - L.s) * k) / 2;
      const P = ([lon, lat]) => [ox + (lon - L.o) * KX * k, oy + (L.n - lat) * k];
      const porReg = new Map(b.regiones.map(x => [x.id, x]));
      const vals = b.regiones.map(x => x.v), vmax = Math.max(...vals), vmin = Math.min(...vals);
      const RELL = { ok: '#9DD0AF', alerta: '#F2D08A', mal: '#F0A79F', info: '#A8C1E8' };
      const relleno = x => x.tono ? RELL[x.tono] : `color-mix(in srgb,#1F6B43 ${Math.round(18 + 62 * (x.v - vmin) / ((vmax - vmin) || 1))}%,#F4F7F4)`;
      const deps = feats.map((f, i) => {
        const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
        const lon0 = polys[0][0].reduce((s, p) => s + p[0], 0) / polys[0][0].length;
        if (lon0 < -79.4) return ''; // San Andrés, fuera del encuadre
        const reg = G.regionDe?.(f.properties.nombre), x = reg && porReg.get(reg.id);
        const dpath = polys.map(poly => poly.map(ring => 'M' + ring.map(p => P(p).map(v => v.toFixed(1)).join(',')).join('L') + 'Z').join('')).join('');
        return `<path class="rep-depto" style="--i:${i}" d="${dpath}" fill="${x ? relleno(x) : '#EEF1ED'}" stroke="#fff" stroke-width=".7"><title>${esc(f.properties.nombre)}</title></path>`;
      }).join('');
      const LADO = { bogota: [0, -26, 'middle'], antioquia: [-8, -2, 'end'], caribe: [8, 2, 'start'], santanderes: [8, -2, 'start'], eje: [-8, 2, 'end'], meta: [8, 12, 'start'], huila: [8, 6, 'start'], casanare: [8, -2, 'start'], caqueta: [8, 6, 'start'] };
      const et = b.regiones.map((x, i) => {
        const r = G.regiones.find(q => q.id === x.id); if (!r) return '';
        const [px, py] = P(r.coord), [dx, dy, an] = LADO[x.id] || [8, 0, 'start'];
        return `<g class="rep-mapa-et" style="--i:${i}"><circle cx="${px}" cy="${py}" r="2.6" fill="var(--tinta)" stroke="#fff" stroke-width="1.2"/>
          <text x="${px + dx}" y="${py + dy}" text-anchor="${an}"><tspan class="c">${esc(r.ciudad)}</tspan><tspan x="${px + dx}" dy="11">${esc(x.etiqueta ?? fmt(x.v, b.fmt))}</tspan></text></g>`;
      }).join('');
      let cali = '';
      if (b.cali && G.sinCobertura) {
        const [cx, cy] = P(G.sinCobertura.coord);
        cali = `<g class="rep-mapa-et" style="--i:10"><circle cx="${cx}" cy="${cy}" r="7" fill="none" stroke="${TONO.alerta}" stroke-width="1.3" stroke-dasharray="2.5 2.5"/><text x="${cx - 10}" y="${cy + 3}" text-anchor="end"><tspan class="c" style="fill:var(--alerta-t)">Cali</tspan><tspan x="${cx - 10}" dy="11">sin distribuidor</tspan></text></g>`;
      }
      const ley = b.regiones.some(x => x.tono) ? `<div class="rep-ley"><span><i style="--c:${RELL.ok}"></i>Sobre la meta</span><span><i style="--c:${RELL.alerta}"></i>95 a 100 %</span><span><i style="--c:${RELL.mal}"></i>Debajo de 95 %</span></div>` : '';
      return `<svg class="rep-svg" width="${w}" height="${H}" viewBox="0 0 ${w} ${H}" role="img" aria-label="${esc(b.titulo || 'Mapa de Colombia por región')}">${deps}${et}${cali}</svg>${ley}`;
    },

    alertas(b) {
      return `<ul class="rep-alertas${b.columnas === 2 ? ' dos' : ''}">${b.items.map((a, i) => `<li class="${a.tono || 'alerta'}" style="--i:${i}"><i></i><div><b>${rico(a.t)}</b>${a.d ? `<p>${rico(a.d)}</p>` : ''}</div>${a.v ? `<span class="rep-al-v">${esc(a.v)}</span>` : '<span></span>'}</li>`).join('')}</ul>`;
    },

    decisiones(b) {
      return `<div class="rep-dec"><div class="rep-dec-cab"><h3>${esc(b.titulo || 'Decisiones sugeridas')}</h3><span class="rep-ia-chip">${ico.chispa}Propuestas por Gesto con IA</span></div>
        <ol>${b.items.map((d, i) => `<li><span class="rep-dec-n">${i + 1}</span><div><b>${rico(d.t)}</b>${d.d ? `<p>${rico(d.d)}</p>` : ''}
          <div class="rep-dec-meta">${d.quien ? `<span>Responsable: <b>${esc(d.quien)}</b></span>` : ''}${d.cuando ? `<span>Cuándo: <b>${esc(d.cuando)}</b></span>` : ''}${d.impacto ? `<span>Impacto: <b>${esc(d.impacto)}</b></span>` : ''}</div></div></li>`).join('')}</ol></div>`;
    },

    resumen(b, w, ctx) {
      return `<div class="rep-res"><div class="rep-res-cab"><span class="rep-ia-chip">${ico.chispa}Redactado por Gesto con IA a partir de ${ctx.consultas} consultas</span></div>
        ${b.parrafos.map((p, i) => `<div class="rep-res-p ${p.tono || ''}"><span class="rep-res-e">${esc(p.etiqueta || '')}</span><p data-escribir="${i}">${rico(p.texto)}</p></div>`).join('')}</div>`;
    },

    texto(b) {
      return `<div class="rep-texto${b.destacado ? ' rep-nota' : ''}${b.pie ? ' pie' : ''}">${(b.parrafos || [b.texto]).map(p => `<p>${rico(p)}</p>`).join('')}</div>`;
    },

    cronograma(b) {
      const a = b.desde, z = b.hasta, X = h => clamp((h - a) / (z - a) * 100, 0, 100);
      const horas = []; for (let h = Math.ceil(a); h <= z; h += 2) if (b.ahora == null || Math.abs(h - b.ahora) > 1.1) horas.push(h);
      let n = 0;
      return `<div class="rep-cro"><div class="rep-cro-h"><span></span><div class="rep-cro-p">${horas.map(h => `<span style="left:${X(h)}%">${h}:00</span>`).join('')}</div></div>
        ${b.filas.map(f => `<div class="rep-cro-f"><span class="rep-cro-l"><b>${esc(f.l)}</b>${f.sub ? `<small>${esc(f.sub)}</small>` : ''}</span><div class="rep-cro-p">
          ${f.tramos.map(t => `<div class="rep-cro-t ${t.tono || 'pend'}" style="--i:${n++};left:${X(t.ini)}%;width:${Math.max(X(t.fin) - X(t.ini), 0.8)}%" title="${esc(t.d || t.t)}">${esc(t.t)}</div>`).join('')}
          ${b.ahora != null && f === b.filas[0] ? `<i class="rep-cro-ahora" style="left:${X(b.ahora)}%"><b>Ahora ${G.hora(b.ahora)}</b></i>` : b.ahora != null ? `<i class="rep-cro-ahora" style="left:${X(b.ahora)}%"></i>` : ''}</div></div>`).join('')}</div>`;
    },
  };
  const PALETA = ['#1F6B43', '#5FA77C', '#A6D1B4', '#C98A0E', '#2F62B5', '#B4436C', '#6A4FC0', '#9AA39D', '#D9C79F'];
  const SIN_CAB = new Set(['decisiones']);
  const IA = new Set(['resumen', 'decisiones']);
  function leyenda(b, meta) {
    const items = [...(b.leyenda || []).map(x => `<span><i style="--c:${x.c}"></i>${esc(x.l)}</span>`), meta ? `<span><i class="meta"></i>${esc(b.metaL || 'Meta')}</span>` : ''].join('');
    return items ? `<div class="rep-ley">${items}</div>` : '';
  }

  function bloqueHtml(b, k, ctx) {
    const r = b && B[b.tipo];
    if (!r) { console.error('Bloque de reporte sin tipo conocido', b?.tipo ?? b); return `<div class="rep-b" style="grid-column:span 6" data-b="${k}"><p class="rep-fuente">${b?.titulo ? `${esc(b.titulo)}: este` : 'Este'} bloque no se pudo armar.</p></div>`; }
    const span = SPAN[b.ancho] || 6, w = anchoPx(span);
    let cuerpo;
    try { cuerpo = r(b, w, ctx); } catch (e) { console.error('Bloque de reporte', b.tipo, e); cuerpo = '<p class="rep-fuente">Este bloque no se pudo armar.</p>'; }
    const cab = b.titulo && !SIN_CAB.has(b.tipo) ? `<div class="rep-bc"><h3>${esc(b.titulo)}</h3>${b.nota ? `<p>${rico(b.nota)}</p>` : ''}</div>` : '';
    return `<div class="rep-b rep-b-${b.tipo}${IA.has(b.tipo) ? ' rep-ia' : ''}" style="grid-column:span ${span}${b.dosFilas ? ';grid-row:span 2' : ''}" data-b="${k}">${cab}${cuerpo}${b.fuente ? `<div class="rep-fuente">Fuente: ${rico(b.fuente)}</div>` : ''}</div>`;
  }

  // ---------- portada ----------
  function redColombia(W, H) {
    const feats = G.geo?.colombia?.features; if (!feats) return '';
    const L = { o: -79.1, e: -66.8, n: 12.55, s: -4.3 }, KX = Math.cos(4.3 * Math.PI / 180);
    const k = Math.min(W / ((L.e - L.o) * KX), H / (L.n - L.s)), ox = (W - (L.e - L.o) * KX * k) / 2, oy = (H - (L.n - L.s) * k) / 2;
    const P = ([lon, lat]) => [ox + (lon - L.o) * KX * k, oy + (L.n - lat) * k];
    const deps = feats.map(f => {
      const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
      if (polys[0][0][0][0] < -79.4) return '';
      return `<path class="dep" d="${polys.map(poly => poly.map(ring => 'M' + ring.map(p => P(p).map(v => v.toFixed(1)).join(',')).join('L') + 'Z').join('')).join('')}"/>`;
    }).join('');
    const [cx, cy] = P(G.empresa.coordBodega || [-74.165, 4.735]);
    const max = Math.max(...G.regiones.map(r => r.ventas));
    const rutas = G.regiones.filter(r => r.id !== 'bogota').map((r, i) => {
      const [x, y] = P(r.coord), mx = (cx + x) / 2 + (y - cy) * 0.18, my = (cy + y) / 2 - (x - cx) * 0.18;
      return `<path class="ruta rep-trazo" style="--i:${i}" pathLength="1" d="M${cx.toFixed(1)},${cy.toFixed(1)}Q${mx.toFixed(1)},${my.toFixed(1)} ${x.toFixed(1)},${y.toFixed(1)}"/>`;
    }).join('');
    const nodos = G.regiones.map(r => { const [x, y] = P(r.coord), rr = 3 + Math.sqrt(r.ventas / max) * 11; return `<g class="rep-punto"><circle class="nodo" cx="${x}" cy="${y}" r="${rr}"/><circle class="nodo-c" cx="${x}" cy="${y}" r="1.8"/></g>`; }).join('');
    return `<svg class="rep-por-red rep-svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true">${deps}${rutas}${nodos}<rect class="rep-punto" x="${cx - 4}" y="${cy - 4}" width="8" height="8" rx="1.5" fill="#fff"/><text class="rep-punto" x="${cx - 9}" y="${cy + 3}" text-anchor="end">Cota</text></svg>`;
  }

  function portadaHtml(def, P) {
    const fr = P.frase ?? def.paginas.find(x => x.tipo !== 'portada')?.titulo;
    const frase = fr ? (/[.!?]$/.test(fr) ? fr : fr + '.') : '';
    const meta = [['Para', def.para || 'Gerencia'], ['Fecha', `${fechaLarga(def.corte || G.HOY)}`], ['Preparado por', 'Gesto, con datos de SAP Business One'], ['Corte', `${horaTxt(def.corte || G.HOY)}, hora de Bogotá`]]; // corte: hora de los datos (operación) o G.HOY (cartera y ventas)
    return `<section class="rep-hoja rep-portada" data-p="0" aria-label="Portada">
      <div class="rep-por-top rep-b" data-b="0">${logo(42)}<span>${esc(def.confidencial || 'Confidencial · Uso interno')}</span></div>
      <div class="rep-por-tit rep-b" data-b="1"><span class="rep-por-k">${esc(def.kicker || def.area || '')}</span><h1>${esc(def.titulo)}</h1>${def.subtitulo ? `<p>${rico(def.subtitulo)}</p>` : ''}</div>
      <dl class="rep-por-meta rep-b" data-b="2">${meta.map(([t, d]) => `<div><dt>${t}</dt><dd>${esc(d)}</dd></div>`).join('')}</dl>
      <div class="rep-por-panel rep-b" data-b="3">
        ${frase ? `<p class="rep-por-frase">${rico(frase)}</p>` : ''}
        <div class="rep-por-dest${frase ? ' bajo' : ''}">${(P.destacados || []).slice(0, 4).map(x => `<div class="rep-por-d"><span>${esc(x.l)}</span><b>${x.v != null ? contar(x.v, x.fmt) : esc(x.texto)}</b>${x.n ? `<small>${rico(x.n)}</small>` : ''}</div>`).join('')}</div>
        ${redColombia(330, 372)}
        <div class="rep-por-pie"><span>Preparado por <b>Gesto</b> · ${esc(G.empresa.nombre)} · NIT ${esc(G.empresa.nit)}</span><em>Datos de demostración</em></div>
      </div>
    </section>`;
  }

  function hojaHtml(def, P, k, N, ctx) {
    const num = String(k).padStart(2, '0');
    return `<section class="rep-hoja" data-p="${k}" aria-label="Página ${k + 1}: ${esc(P.seccion || P.titulo)}">
      <header class="rep-hoja-cab">${logo(15, true)}<span><b>Gesto Agro</b> · ${esc(def.titulo)}</span><span class="der">${esc(def.para || '')}${def.para ? ' · ' : ''}${G.fecha(def.corte || G.HOY, true)}</span></header>
      <div class="rep-sec rep-b" data-b="s"><span class="rep-sec-k"><i>${num}</i>${esc(P.seccion || '')}</span><h2>${escN(P.titulo || '')}</h2>${P.bajada ? `<p>${rico(P.bajada)}</p>` : ''}</div>
      <div class="rep-cont">${(P.bloques || []).map((b, j) => bloqueHtml(b, j, ctx)).join('')}</div>
      <footer class="rep-hoja-pie"><span>${esc(G.empresa.nombre)} · ${esc(def.titulo)} · <b>Datos de demostración</b></span><span class="pag">Página ${k + 1} de ${N}</span></footer>
    </section>`;
  }

  // ---------- overlay ----------
  let actual = null; // { cerrar }
  R.abierto = () => !!actual;
  R.cerrar = () => actual?.cerrar(true);

  R.generar = def => {
    if (actual) actual.cerrar(false);
    const origen = def.origen || document.activeElement;
    const sinAnim = reducido();
    const paginas = def.paginas || [];
    const N = paginas.length;
    const consultas = (def.consultas || []).map(c => Array.isArray(c) ? { tool: c[0], d: c[1] || '', o: c[2] || 'sap' } : c);
    const cruces = def.cruces || ['CEN de Carvajal', 'GPS de la flota'];
    const ctx = { consultas: consultas.length + cruces.length };
    const rnd = G.rng((def.titulo || '').length * 97 + 11);

    // ---- marcado ----
    const hojas = paginas.map((P, k) => P.tipo === 'portada' ? portadaHtml(def, P) : hojaHtml(def, P, k, N, ctx)).join('');
    const toc = paginas.map((P, k) => `<button type="button" data-ir="${k}"><em>${String(k + 1).padStart(2, '0')}</em><span>${esc(P.tipo === 'portada' ? 'Portada' : P.seccion || P.titulo)}</span><small>${k + 1}</small></button>`).join('');
    const PASOS = [
      { id: 'con', t: 'Conectando con SAP Business One', d: 'Una sesión del Service Layer, solo lectura' },
      { id: 'sap', t: 'Consultando SAP Business One', d: `${consultas.length} consultas por el conector de Gesto`, tools: true },
      { id: 'cru', t: 'Cruzando con CEN y GPS', d: cruces.join(' · ') },
      { id: 'ia', t: 'Redactando con IA', d: 'Resumen ejecutivo y decisiones sugeridas' },
      { id: 'rev', t: 'Revisando cifras y diagramando', d: `${N} páginas tamaño carta` },
    ];
    const el = document.createElement('div');
    el.className = 'rep';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', def.titulo);
    el.innerHTML = `
      <header class="rep-barra">
        <div class="rep-barra-izq">${logo(26, true)}<div class="rep-barra-t"><b>${esc(def.titulo)}</b><span class="rep-estado" data-estado role="status"><span class="girando"></span>Generando con datos de SAP Business One…</span></div></div>
        <div class="rep-vista" role="group" aria-label="Vista"><button type="button" data-vista="lectura" class="on" aria-pressed="true">Página</button><button type="button" data-vista="mosaico" aria-pressed="false">Todas</button></div>
        <div class="rep-zoom" role="group" aria-label="Zoom"><button type="button" data-zoom="-1" aria-label="Alejar">−</button><span data-zoom-v>100 %</span><button type="button" data-zoom="1" aria-label="Acercar">+</button></div>
        <div class="rep-acc">
          <button type="button" class="rep-a prim" data-acc="pdf">${ico.pdf}<span class="l">Descargar PDF</span><span class="c">PDF</span></button>
          <button type="button" class="rep-a" data-acc="correo">${ico.correo}<span class="l">Enviar por correo</span><span class="c">Correo</span></button>
          <button type="button" class="rep-a" data-acc="wa">${ico.wa}<span class="l">Compartir por WhatsApp</span><span class="c">WhatsApp</span></button>
          <button type="button" class="rep-a" data-acc="prog" aria-pressed="false">${ico.reloj}<span class="l">Programar cada lunes 7:00 a. m.</span><span class="c">Cada lunes 7:00</span></button>
        </div>
        <button type="button" class="rep-cerrar" data-cerrar aria-label="Cerrar el informe">${ico.cerrar}<span>Cerrar</span><kbd>Esc</kbd></button>
        <i class="rep-prog" data-prog></i>
      </header>
      <div class="rep-cuerpo">
        <aside class="rep-lado" aria-label="Cómo se genera el informe">
          <div class="rep-gen"><span class="rep-gen-k" data-gen-k>Generando el informe</span><b class="rep-gen-v" data-pct>0 %</b><span class="rep-gen-t" data-t>0,0 s</span><div class="rep-gen-barra"><i data-gbar></i></div></div>
          <ol class="rep-pasos">${PASOS.map(p => `<li class="rep-paso" data-paso="${p.id}"><span class="rep-paso-i">${ico.chulo}</span><div><b>${esc(p.t)}</b><span class="rep-paso-d">${esc(p.d)}</span>
            ${p.tools ? `<ul class="rep-tools">${consultas.map((c, i) => `<li class="rep-tool" data-tool="${i}"><i></i><code>${esc(c.tool)}</code><span>${esc(c.d)}</span><em></em></li>`).join('')}</ul>` : ''}</div></li>`).join('')}</ol>
          <div class="rep-final">
            <nav class="rep-toc" aria-label="Contenido del informe"><div class="rep-lado-h">Contenido</div>${toc}</nav>
            <div class="rep-hecho"><div class="rep-lado-h">Cómo se armó</div><div data-hecho-sap></div><div><i>${ico.chulo}</i><span>Cruce con <b>${esc(cruces.join(', '))}</b></span></div><div><i>${ico.chulo}</i><span>Resumen y decisiones <b>redactados con IA</b>. Revísalos antes de enviar.</span></div><div><i>${ico.chulo}</i><span>Solo lectura: <b>nada se escribió en SAP</b>.</span></div></div>
            <div class="rep-prox" data-prox>Sin programación. Con <b>Programar</b>, este informe llega solo cada lunes a las 7:00 a. m.</div>
          </div>
        </aside>
        <div class="rep-mesa" data-mesa tabindex="0" role="region" aria-label="Páginas del informe"><div class="rep-hojas" data-hojas>${hojas}</div></div>
      </div>`;
    document.body.appendChild(el);
    document.body.classList.add('rep-abierto');
    const $ = s => el.querySelector(s), $$ = s => [...el.querySelectorAll(s)];
    const mesa = $('[data-mesa]'), cont = $('[data-hojas]');
    const hojasEl = $$('.rep-hoja');
    let papel = N; // páginas de papel: más que hojas si alguna no cabe en una (ver terminar)
    if (!sinAnim) hojasEl.forEach(h => h.classList.add('espera')); // antes de medir la mesa: así no se maquetan todas para mostrar la primera

    // ---- recursos que hay que limpiar ----
    let vivo = true, listo = false, seguir = true, zoomManual = null;
    const timers = new Set(), cuadros = new Set();
    const FIN = Symbol('fin');
    const espera = ms => new Promise((ok, mal) => { if (!vivo) return mal(FIN); const t = setTimeout(() => { timers.delete(t); vivo ? ok() : mal(FIN); }, ms); timers.add(t); });
    const cuadro = f => { const id = requestAnimationFrame(t => { cuadros.delete(id); if (vivo) f(t); }); cuadros.add(id); };
    const t0 = performance.now();

    // ---- vistas y zoom ----
    // mosaico: todas las hojas a la vista (mientras se arma y con "Todas"); lectura: una hoja entera de alto, se puede acercar.
    let modo = 'lectura';
    const SEP = 44;
    const ajustar = () => {
      const W = mesa.clientWidth - 64, H = mesa.clientHeight - 56;
      let z;
      if (modo === 'mosaico') {
        let mejor = { z: 0, c: 1, r: 1 };
        for (let c = 1; c <= N; c++) {
          const r = Math.ceil(N / c), zz = Math.min(W / (c * 816 + (c - 1) * SEP), H / (r * 1056 + (r - 1) * SEP));
          if (zz > mejor.z + 1e-4) mejor = { z: zz, c, r };
        }
        z = Math.min(mejor.z, 0.62);
        cont.style.setProperty('--cols', mejor.c);
        mesa.style.paddingTop = Math.max(28, 28 + (H - (mejor.r * 1056 + (mejor.r - 1) * SEP) * z) / 2) + 'px';
      } else {
        z = zoomManual ?? clamp(Math.min(H / 1056, W / 816), 0.42, 1.12);
        mesa.style.paddingTop = '';
      }
      cont.style.setProperty('--z', z.toFixed(3));
      $('[data-zoom-v]').textContent = Math.round(z * 100) + ' %';
      return z;
    };
    const alCambiarTamano = () => ajustar();
    addEventListener('resize', alCambiarTamano);

    // ---- cámara ----
    const topeDe = nodo => nodo.getBoundingClientRect().top - mesa.getBoundingClientRect().top + mesa.scrollTop;
    const mirar = (nodo, margen = 22, suave = !sinAnim) => { if (!seguir || !nodo || modo !== 'lectura') return; mesa.scrollTo({ top: Math.max(0, topeDe(nodo) - margen), behavior: suave ? 'smooth' : 'auto' }); };
    const ponerVista = m => {
      modo = m;
      cont.classList.toggle('mosaico', m === 'mosaico');
      $$('[data-vista]').forEach(b => { const on = b.dataset.vista === m; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
      ajustar();
    };
    // Cambio de vista con un fundido corto; deja a la vista la hoja indicada.
    const cambiarVista = async (m, hoja = null, margen = 22) => {
      if (sinAnim) { ponerVista(m); if (hoja) { seguir = true; mirar(hoja, margen, false); } else mesa.scrollTop = 0; return; }
      cont.classList.add('cambia');
      await espera(240);
      ponerVista(m);
      seguir = true;
      if (hoja && m === 'lectura') mirar(hoja, margen, false); else mesa.scrollTop = 0;
      cuadro(() => cont.classList.remove('cambia'));
    };
    ponerVista(sinAnim ? 'lectura' : 'mosaico');
    const soltar = () => { if (!listo) seguir = false; };
    mesa.addEventListener('wheel', soltar, { passive: true });
    mesa.addEventListener('touchstart', soltar, { passive: true });

    // ---- cifras que cuentan ----
    const animarCifras = raiz => {
      raiz.querySelectorAll('[data-contar]').forEach(n => {
        const v = +n.dataset.contar, f = n.dataset.fmt, dur = 950, ini = performance.now();
        if (sinAnim) { n.textContent = fmt(v, f); return; }
        const dec = Math.abs(v) < 100 && v % 1 !== 0;
        const pasoF = t => {
          const p = clamp((t - ini) / dur, 0, 1), e = 1 - (1 - p) ** 3, x = v * e;
          n.textContent = fmt(p < 1 && !dec && f !== 'pct' && f !== 'signo' ? Math.round(x) : x, f);
          if (p < 1) cuadro(pasoF);
        };
        n.textContent = fmt(0, f); cuadro(pasoF);
      });
    };

    // ---- texto de la IA ----
    const iaTextos = new Map(); // nodo p → texto crudo
    $$('[data-escribir]').forEach(p => {
      const blk = p.closest('[data-b]'), hoja = p.closest('.rep-hoja');
      const P = paginas[+hoja.dataset.p], b = P.bloques[+blk.dataset.b];
      iaTextos.set(p, b.parrafos[+p.dataset.escribir].texto);
    });
    const esqueleto = () => `<span class="rep-esq"><i style="width:96%"></i><i style="width:100%"></i><i style="width:88%"></i><i style="width:62%"></i></span>`;
    const prefijo = (s, n) => { // los primeros n caracteres visibles, con la negrita bien cerrada
      let out = '', vis = 0, neg = false;
      for (const parte of s.split(/(\*\*)/)) {
        if (parte === '**') { neg = !neg; continue; }
        const tomar = parte.slice(0, Math.max(0, n - vis)); vis += tomar.length;
        if (tomar) out += neg ? `<b>${esc(tomar)}</b>` : esc(tomar).replace(/`(.+?)`/g, '<code>$1</code>');
        if (vis >= n) break;
      }
      return out;
    };
    // Escribe el párrafo a cps caracteres por segundo. Si el informe se cierra, cuadro() deja de llamar y
    // la promesa queda pendiente sin consecuencias (nada más la espera).
    const escribir = (p, cps) => new Promise(ok => {
      const s = iaTextos.get(p), total = s.replace(/\*\*/g, '').length, ini = performance.now();
      const f = t => {
        const n = Math.floor((t - ini) / 1000 * cps);
        if (n >= total) { p.innerHTML = rico(s); ok(); return; }
        p.innerHTML = prefijo(s, n) + '<span class="rep-caret"></span>';
        cuadro(f);
      };
      cuadro(f);
    });

    // ---- pasos ----
    // El panel de pasos acompaña al paso activo cuando la pantalla es baja.
    const lado = $('.rep-lado');
    const verPaso = li => { const r = li.getBoundingClientRect(), L = lado.getBoundingClientRect(); if (r.bottom > L.bottom - 16) lado.scrollTo({ top: lado.scrollTop + r.bottom - L.bottom + 48, behavior: sinAnim ? 'auto' : 'smooth' }); };
    const marcarPaso = (id, estado) => { const li = $(`[data-paso="${id}"]`); if (!li) return; li.className = 'rep-paso ' + estado; if (estado === 'activo') verPaso(li); };
    let pct = 0;
    const progreso = p => {
      pct = Math.max(pct, p);
      el.style.setProperty('--p', pct.toFixed(3));
      $('[data-gbar]').style.setProperty('--p', pct.toFixed(3));
      $('[data-pct]').textContent = Math.round(pct * 100) + ' %';
    };
    const reloj = () => { $('[data-t]').textContent = G.dec((performance.now() - t0) / 1000, 1) + ' s'; if (!listo) cuadro(reloj); };
    const tiemposTool = consultas.map(c => c.o === 'caché' ? 0 : Math.round(c.o === 'precálculo' ? 60 + rnd() * 90 : 140 + rnd() * 260));
    const marcarTool = (i, estado) => {
      const li = $(`[data-tool="${i}"]`); if (!li) return;
      li.className = 'rep-tool ' + estado;
      if (estado === 'activo' && i > 2) verPaso(li);
      if (estado === 'listo') { const c = consultas[i]; li.querySelector('em').textContent = c.o === 'caché' ? 'caché' : c.o === 'precálculo' ? `${tiemposTool[i]} ms · anoche` : `${tiemposTool[i]} ms`; }
    };

    // ---- revelar ----
    const encender = blk => { blk.classList.add('on'); animarCifras(blk); };
    const prepararIA = blk => {
      if (blk.classList.contains('rep-b-resumen')) blk.querySelectorAll('[data-escribir]').forEach(p => { p.innerHTML = esqueleto(); });
    };
    // Aparece la hoja k y se componen sus bloques, uno tras otro cada pasoMs.
    const mostrarHoja = async (k, pasoMs = 80) => {
      const h = hojasEl[k]; if (!h) return;
      h.classList.remove('espera');
      if (!sinAnim) h.classList.add('entra');
      mirar(h);
      for (const blk of h.querySelectorAll('.rep-b')) {
        if (blk.classList.contains('rep-ia')) { prepararIA(blk); blk.classList.add('on'); continue; }
        await espera(pasoMs);
        encender(blk);
      }
    };

    // ---- terminar: estado final ----
    const terminar = () => {
      listo = true;
      hojasEl.forEach(h => h.classList.remove('espera'));
      $$('.rep-b').forEach(b => { if (!b.classList.contains('on')) { b.classList.add('on'); } b.classList.add('listo'); });
      $$('.rep-dec li').forEach(li => li.classList.add('on'));
      iaTextos.forEach((s, p) => { p.innerHTML = rico(s); });
      PASOS.forEach(p => marcarPaso(p.id, 'listo'));
      consultas.forEach((_, i) => marcarTool(i, 'listo'));
      progreso(1);
      const seg = (performance.now() - t0) / 1000;
      // Una hoja con más contenido del que cabe crece (en el PDF sigue en la página siguiente) en vez de taparlo con el pie. Al
      // imprimir ocupa --pags páginas de 976 px útiles; los 80 px de más son holgura porque las filas no se parten.
      const z = hojasEl[0].getBoundingClientRect().width / 816;
      papel = 0;
      hojasEl.forEach(h => {
        const c = h.querySelector('.rep-cont'), p = h.querySelector('.rep-hoja-pie');
        if (c && c.getBoundingClientRect().bottom > p.getBoundingClientRect().top) h.classList.add('larga');
        const pags = h.classList.contains('larga') ? Math.ceil((h.getBoundingClientRect().height / z + 40) / 976) : 1;
        h.style.setProperty('--pags', pags); h.dataset.fin = papel += pags;
      });
      if (papel > N) hojasEl.forEach(h => { const p = h.querySelector('.pag'); if (p) p.textContent = `Página ${h.dataset.fin} de ${papel}`; });
      el.classList.add('listo'); $('.rep-lado').scrollTop = 0;
      $('[data-gen-k]').textContent = 'Informe listo';
      $('[data-pct]').textContent = `${papel} páginas`;
      $('[data-t]').textContent = sinAnim ? '' : `en ${G.dec(seg, 1)} s`;
      const sap = consultas.filter(c => c.o !== 'caché').length, cache = consultas.length - sap;
      $('[data-hecho-sap]').innerHTML = `<i>${ico.chulo}</i><span><b>${consultas.length} consultas a SAP</b> en ${G.dec(suma(tiemposTool) / 1000, 1)} s${cache ? `, ${cache} desde la caché` : ''}, sin tocar la operación</span>`;
      $('[data-estado]').innerHTML = `<span class="ok">${ico.chulo}</span>Listo · ${papel} páginas · generado a las ${horaTxt(new Date(G.reloj ? G.reloj.ahora() : G.HOY))}`;
      seguir = true;
      if (modo !== 'lectura') ponerVista('lectura');
      if (!sinAnim) mesa.scrollTo({ top: 0, behavior: 'smooth' }); else mesa.scrollTop = 0;
      tocActivo(0);
    };

    // ---- secuencia de generación ----
    // 0,5 s portada · ~2,5 s SAP y hojas en mosaico · 0,4 s cruces · ~2,5 s la IA escribe en vista de lectura · 0,4 s revisión.
    const correr = async () => {
      cuadro(reloj);
      progreso(0.03);
      marcarPaso('con', 'activo');
      await mostrarHoja(0, 95);
      await espera(120);
      marcarPaso('con', 'listo'); progreso(0.1);
      marcarPaso('sap', 'activo');
      const datos = hojasEl.slice(1);
      const D = clamp(datos.length * 300, 1500, 2500);
      const nT = Math.max(consultas.length, 1);
      const herramientas = (async () => {
        for (let i = 0; i < consultas.length; i++) {
          marcarTool(i, 'activo');
          await espera(D * 0.84 / nT);
          marcarTool(i, 'listo');
          progreso(0.1 + 0.45 * (i + 1) / nT);
        }
        marcarPaso('sap', 'listo'); marcarPaso('cru', 'activo');
        await espera(420);
        marcarPaso('cru', 'listo');
      })();
      const armar = (async () => {
        const hechas = [];
        for (let k = 0; k < datos.length; k++) {
          hechas.push(mostrarHoja(k + 1, 70));
          progreso(0.12 + 0.5 * (k + 1) / datos.length);
          await espera(D / datos.length);
        }
        await Promise.all(hechas);
      })();
      await Promise.all([herramientas, armar]);
      progreso(0.66);
      // la "IA" escribe en la vista de lectura: primero el resumen, luego las decisiones
      marcarPaso('ia', 'activo');
      const parrafos = [...iaTextos.keys()];
      const chars = suma(parrafos.map(p => iaTextos.get(p).replace(/\*\*/g, '').length));
      const cps = Math.max(380, chars / 2.1);
      const primera = parrafos[0]?.closest('.rep-hoja') || $$('.rep-b-decisiones')[0]?.closest('.rep-hoja') || hojasEl[1];
      await cambiarVista('lectura', primera);
      await espera(260);
      let anterior = primera;
      for (const p of parrafos) {
        const hoja = p.closest('.rep-hoja');
        if (hoja !== anterior) { mirar(hoja); anterior = hoja; await espera(380); }
        await escribir(p, cps);
        progreso(0.66 + 0.22 * (parrafos.indexOf(p) + 1) / parrafos.length);
        await espera(110);
      }
      for (const blk of $$('.rep-b-decisiones')) {
        mirar(blk, 70); await espera(480);
        for (const li of blk.querySelectorAll('li')) { li.classList.add('on'); await espera(170); }
      }
      marcarPaso('ia', 'listo'); progreso(0.92);
      marcarPaso('rev', 'activo');
      await espera(380);
      terminar();
    };

    // ---- acciones ----
    const aviso = msg => {
      el.querySelectorAll('.toast').forEach(t => t.remove());
      const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg; el.appendChild(t);
      const a = setTimeout(() => t.classList.add('fuera'), 3400), b = setTimeout(() => t.remove(), 3800); timers.add(a); timers.add(b);
    };
    const dest = def.destinatarios || {}, clave = def.id || def.titulo;
    // La programación queda guardada por informe mientras dure la sesión: se ve igual al cerrarlo y volver a abrirlo.
    const pintarProg = () => {
      const on = R.programados.has(clave), b = $('[data-acc="prog"]'), prox = $('[data-prox]');
      b.setAttribute('aria-pressed', String(on)); b.classList.toggle('hecho', on); prox.classList.toggle('on', on);
      prox.innerHTML = on ? `<b>Programado.</b> Cada lunes a las 7:00 a. m. se arma con los datos del momento y se envía a ${esc(dest.correo || 'la junta directiva')}. Próximo: <b>lunes ${fechaLarga(G.masDias(7), false)}</b>.` : 'Sin programación. Con <b>Programar</b>, este informe llega solo cada lunes a las 7:00 a. m.';
    };
    pintarProg();
    let imprimiendo = false;
    const tocActivo = k => $$('[data-ir]').forEach(b => b.classList.toggle('on', +b.dataset.ir === k));
    const alClic = e => {
      const hoja = listo && modo === 'mosaico' && e.target.closest('.rep-hoja');
      if (hoja) { tocActivo(hojasEl.indexOf(hoja)); cambiarVista('lectura', hoja, 20).catch(() => {}); return; }
      const b = e.target.closest('button'); if (!b || !el.contains(b)) return;
      if (b.hasAttribute('data-cerrar')) return cerrar(true);
      if (b.dataset.ir != null) { const h = hojasEl[+b.dataset.ir]; tocActivo(+b.dataset.ir); if (modo !== 'lectura') cambiarVista('lectura', h, 20).catch(() => {}); else { seguir = true; mirar(h, 20); } return; }
      if (b.dataset.vista) { if (b.dataset.vista !== modo) cambiarVista(b.dataset.vista).catch(() => {}); return; }
      if (b.dataset.zoom) { const z = clamp(Math.round((+(cont.style.getPropertyValue('--z')) + 0.1 * +b.dataset.zoom) * 10) / 10, 0.5, 1.5); zoomManual = z; ajustar(); return; }
      const acc = b.dataset.acc; if (!acc || !listo) return;
      if (acc === 'pdf' && !imprimiendo) { imprimiendo = true; aviso(`En el diálogo de impresión elige «Guardar como PDF». Sale en tamaño carta, ${papel > N ? `en ${papel} páginas` : 'una hoja por página'}.`); const t = setTimeout(() => { imprimiendo = false; if (vivo) window.print(); }, 350); timers.add(t); }
      if ((acc === 'correo' || acc === 'wa') && b.classList.contains('hecho')) return aviso(`Este informe ya se ${acc === 'correo' ? 'envió por correo' : 'compartió por WhatsApp'}. Para repetir el envío, genera uno nuevo.`);
      if (acc === 'correo') { b.classList.add('hecho'); aviso(`Enviado por correo a ${dest.correo || 'la junta directiva (7 personas)'} con el PDF adjunto. Simulado en la demo.`); }
      if (acc === 'wa') { b.classList.add('hecho'); aviso(`Compartido por WhatsApp con ${dest.whatsapp || 'el grupo «Junta Gesto Agro»'}: resumen en el mensaje y el PDF adjunto. Simulado.`); }
      if (acc === 'prog') {
        const on = !R.programados.has(clave);
        if (on) R.programados.add(clave); else R.programados.delete(clave);
        pintarProg();
        aviso(on ? `Programado: cada lunes a las 7:00 a. m. Primer envío el lunes ${fechaLarga(G.masDias(7), false)}.` : 'Se quitó la programación semanal.');
      }
    };
    el.addEventListener('click', alClic);
    // contenido activo al recorrer
    const alDesplazar = () => {
      if (!listo || modo !== 'lectura') return;
      const top = mesa.getBoundingClientRect().top + mesa.clientHeight * 0.35;
      let k = 0; hojasEl.forEach((h, i) => { if (h.getBoundingClientRect().top <= top) k = i; });
      tocActivo(k);
    };
    mesa.addEventListener('scroll', alDesplazar, { passive: true });

    // ---- teclado y foco ----
    const enfocables = () => $$('button:not([disabled]), [href], [tabindex]:not([tabindex="-1"]), [data-mesa]').filter(n => n.offsetParent !== null || n === mesa);
    const alTecla = e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cerrar(true); return; }
      if (e.key === 'Tab') {
        const f = enfocables(); if (!f.length) return;
        const i = f.indexOf(document.activeElement);
        if (e.shiftKey && (i <= 0)) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && (i === f.length - 1 || i === -1)) { e.preventDefault(); f[0].focus(); }
      }
    };
    document.addEventListener('keydown', alTecla, true);
    const alFoco = e => { if (vivo && !el.contains(e.target)) $('[data-cerrar]').focus({ preventScroll: true }); };
    document.addEventListener('focusin', alFoco);
    // La vista ya se pintó, pero el informe todavía retenía el foco: al cerrarse queda en el título.
    const alNavegar = () => { cerrar(false); G.$('.app [data-foco]')?.focus({ preventScroll: true }); };
    addEventListener('hashchange', alNavegar);

    function cerrar(devolverFoco) {
      if (!vivo) return;
      vivo = false;
      timers.forEach(t => { clearTimeout(t); clearInterval(t); }); timers.clear();
      cuadros.forEach(id => cancelAnimationFrame(id)); cuadros.clear();
      removeEventListener('resize', alCambiarTamano);
      removeEventListener('hashchange', alNavegar);
      document.removeEventListener('keydown', alTecla, true);
      document.removeEventListener('focusin', alFoco);
      el.removeEventListener('click', alClic);
      document.body.classList.remove('rep-abierto');
      if (actual && actual.el === el) actual = null;
      if (sinAnim || !devolverFoco) el.remove(); else { el.classList.add('sale'); setTimeout(() => el.remove(), 190); }
      if (devolverFoco && origen?.isConnected) origen.focus({ preventScroll: true });
    }
    actual = { el, cerrar };

    $('[data-cerrar]').focus({ preventScroll: true });
    if (sinAnim) { terminar(); return { cerrar: () => cerrar(true) }; }
    correr().catch(e => { if (e !== FIN) { console.error(e); if (vivo) terminar(); } });
    return { cerrar: () => cerrar(true) };
  };

  // ---------- botones y catálogo ----------
  R.informes = R.informes || {};
  R.programados = new Set(); // informes con envío semanal en esta sesión
  G.escuchar?.('reinicio', () => R.programados.clear());
  R.abrir = (id, origen) => {
    const armar = R.informes[id];
    if (!armar) return G.toast?.('Este reporte todavía no está disponible.');
    try { return R.generar({ ...armar(), id, origen }); } catch (e) {
      console.error('Reporte', id, e);
      return G.toast?.(e.falta ? `No se pudo armar el reporte: ${e.falta.join(', ').replace(/, ([^,]*)$/, ' y $1')} no ${e.falta.length > 1 ? 'respondieron' : 'respondió'}. Vuelve a intentarlo en un momento.` : 'No se pudo armar el reporte con los datos de esta sesión.');
    }
  };
  document.addEventListener('click', e => {
    const b = e.target.closest?.('[data-reporte]');
    if (!b || b.closest('.rep')) return;
    e.preventDefault();
    R.abrir(b.dataset.reporte, b);
  });

  // =====================================================================================================
  // Informes del catálogo. Cada uno lee los modelos de las áreas al generar (no al cargar) y, si un módulo
  // no está, usa un respaldo con los datos de datos.js.
  // =====================================================================================================
  const intentar = (f, respaldo = null) => { try { const v = f(); return v ?? respaldo; } catch (e) { console.warn('Reporte: dato no disponible', e); return respaldo; } };
  const ahora = () => new Date(G.reloj ? G.reloj.ahora() : G.HOY.getTime());
  const hoyH = () => { const d = ahora(); return d.getHours() + d.getMinutes() / 60; };
  const semana = () => `${fechaLarga(G.masDias(-7), false)} al ${fechaLarga(G.masDias(-1))}`;

  // ---- análisis compartido ----
  // necesita: áreas sin las que ese informe no se puede armar. Si alguna falta o falla, no sale con cifras de respaldo.
  function analisis(...necesita) {
    const A = {}, sin = new Set();
    const de = (area, f, respaldo = null) => { try { const v = f(); if (v != null) return v; } catch (e) { console.warn('Reporte: dato no disponible', area, e); } sin.add(area); return respaldo; };
    G.emitir('al-dia'); // primero se aplica lo que ya pasó según el reloj; si no, dos informes del mismo instante salen distintos
    A.corte = ahora();
    A.reg = G.regiones.map(r => ({ ...r, c: r.ventas / r.meta * 100 }));
    A.meta = suma(G.regiones.map(r => r.meta));
    A.cumple = G.ventasMes / A.meta * 100;
    A.sobre = A.reg.filter(r => r.c >= 100);
    A.porCumpl = [...A.reg].sort((a, b) => b.c - a.c);
    A.crece = G.crecimientoAgregado ? G.crecimientoAgregado(G.marcas) : 8.4;
    A.marcasCrece = [...G.marcas].sort((a, b) => b.crece - a.crece);
    A.servicio = 95.8; // nivel de servicio nacional que muestra Pulso nacional
    // mercadeo
    A.mer = intentar(() => G.mercadeo?.datos?.());
    A.margen = A.mer?.margenProm ?? suma(G.marcas.map(m => m.margen * m.ventas)) / G.ventasMes;
    A.cuad = m => m.crece >= 0 ? (m.margen >= A.margen ? 'invertir' : 'cuidar') : (m.margen >= A.margen ? 'defender' : 'revisar');
    // pedidos de hoy
    A.pedidos = G.pedidosHoy ? G.pedidosHoy() : 186;
    A.cen = intentar(() => { const o = G.comercial?.ordenesHoy?.(); return Number.isFinite(o) ? o : null; }, 3);
    A.wa = 33 + Math.round(Math.max(0, A.pedidos - 186 - Math.max(0, A.cen - 3)) * 0.5);
    A.sap = A.pedidos - A.cen - A.wa;
    // envíos
    const ms = ahora().getTime();
    A.envios = de('Comercial', () => G.comercial?.envios, []);
    A.enRuta = A.envios.filter(e => e.salida <= ms && (!e.llegada || ms < e.llegada));
    // Más los camiones creados en la demo que Comercial no publica como envío (misma regla de la portada).
    const ya = new Set(A.envios.flatMap(e => [e.id, e.placa]));
    A.nuevos = (G.despachos?.lista || []).filter(d => !ya.has(d.id) && !ya.has(d.placa) && G.despachos.avance(d) < 1);
    A.detenidos = A.envios.filter(e => e.bloqueo?.hasta && e.salida <= ms && ms < e.bloqueo.hasta);
    A.tardeCita = A.envios.filter(e => e.cita && e.retraso >= 30);
    // órdenes de cadenas
    A.ordenes = de('Comercial', () => G.comercial?.ordenes, []);
    // Misma lógica de Órdenes de cadenas (apps/cen.js): el stock de Cota menos lo que ya reservaron los pedidos
    // creados en SAP (etapas 2 y 3); cumplimiento = valor que se puede confirmar sobre valor pedido.
    const prod = sku => intentar(() => G.comercial?.producto?.(sku)) || G.productos.find(p => p.sku === sku) || { pvp: 20000 };
    const CANAL_CADENA = { D1: 'Cadena', 'Olímpica': 'Cadena', CebaPets: 'Tienda especializada', Agrocampo: 'Tienda especializada' };
    const precio = (sku, cadena) => intentar(() => G.comercial.precio(prod(sku), CANAL_CADENA[cadena] || 'Cadena'), Math.round((prod(sku).pvp || 20000) * 0.75));
    const stock = sku => G.inventario?.existe?.(sku) ? G.inventario.stock(sku) : (G.productos.find(p => p.sku === sku)?.stock ?? 0);
    const reservado = (sku, sin) => suma(A.ordenes.filter(o => o !== sin && (o.etapa === 2 || o.etapa === 3)).flatMap(o => o.lineas.filter(l => l.sku === sku).map(l => l.confirmado || 0)));
    A.ordenes = A.ordenes.map(o => {
      const desp = o.etapa >= 4 || /Despach/.test(o.etapaNombre);
      const usado = {}; // lo que ya tomó otra línea del mismo producto en esta orden, igual que en el tablero
      const ls = o.lineas.filter(l => !l.error).map(l => {
        const pu = +(l.precio ?? precio(l.sku, o.cadena)), disp = Math.max(0, stock(l.sku) - reservado(l.sku, o) - (usado[l.sku] || 0));
        const conf = desp ? l.despachado ?? l.pedido : l.confirmado ?? Math.min(l.pedido, disp);
        usado[l.sku] = (usado[l.sku] || 0) + conf;
        return { ...l, pu, conf };
      });
      const valor = suma(ls.map(l => l.pedido * l.pu)) / 1e6, confV = suma(ls.map(l => l.conf * l.pu)) / 1e6;
      const faltan = ls.filter(l => l.conf < l.pedido).map(l => ({ sku: l.sku, falta: l.pedido - l.conf, nombre: `${prod(l.sku).nombre} ${prod(l.sku).pres || ''}`.trim() }));
      return { ...o, valor, confV, desp, cumple: valor ? confV / valor * 100 : ls.length && !faltan.length ? 100 : 0, faltan, malas: !desp && ls.length < o.lineas.length };
    });
    A.abiertas = A.ordenes.filter(o => !o.desp);
    const abierto = suma(A.abiertas.map(o => o.valor)), malas = A.abiertas.filter(o => o.malas);
    A.cumpleCadenas = abierto ? suma(A.abiertas.map(o => o.confV)) / abierto * 100 : Math.min(100, ...A.abiertas.map(o => o.cumple));
    // Lo que quedó fuera del total se dice en el informe, no se omite callado.
    A.porCorregir = malas.length ? ` ${malas.length > 1 ? `Las órdenes ${malas.map(o => o.id).join(', ')} traen` : `La orden ${malas[0].id} trae`} datos por corregir: esas líneas no están en el total.` : '';
    // logística
    A.log = de('Logística', () => G.logistica?.resumen?.()) || { posiciones: 560, ocupadas: 458, pct: 81.8, andenes: [], enMuelle: 5, enPatio: 2 };
    A.turnos = intentar(() => G.logistica?.turnos?.(), []) || [];
    // compras
    const C = G.compras;
    A.carg = de('Compras', () => C?.cargamentos, []);
    A.cargCol = A.carg.filter(c => c.donde !== 'mar' && c.donde !== 'cota');
    A.cargMar = A.carg.filter(c => c.donde === 'mar');
    A.cargTarde = A.carg.filter(c => c.retrasado && c.donde !== 'cota');
    A.sit = de('Compras', () => C?.refs.map(r => ({ r, s: C.situacion(r.sku) })), []);
    A.quiebres = A.sit.filter(x => x.s.tipo === 'quiebre');
    A.pedir = A.sit.filter(x => x.s.tipo === 'pedir').sort((a, b) => a.s.limite - b.s.limite);
    A.diaQ = d => fechaLarga(G.masDias(d), false);
    // El contenedor retrasado que trae la referencia de un quiebre (o null) y su motivo real para el texto.
    A.trae = x => A.cargTarde.find(c => c.motivo && c.carga.some(l => l.sku === x.r.sku)) || null;
    A.porque = x => { const m = A.trae(x)?.motivo.replace(/^./, c => c.toLowerCase()); return !m ? 'ningún cargamento en camino llega antes' : /^perdió/.test(m) ? `el contenedor ${m}` : `su contenedor viene tarde por ${m}`; };
    A.kingston = x => /Kingston/.test(A.trae(x)?.motivo || '');
    // finanzas
    A.cart = de('Finanzas', () => G.finanzas?.cartera?.());
    A.edades = A.cart?.edades || [0, 1, 2, 3].map(i => suma(G.clientes.map(c => c.cartera[i])));
    A.total = suma(A.edades); A.vencida = A.total - A.edades[0];
    A.pVenc = A.vencida / A.total * 100;
    A.dso = A.cart?.dso ?? G.carteraTotal / (G.ventasMes / 30);
    A.deudores = [...(A.cart?.clientes || G.clientes)].sort((a, b) => b.vencido - a.vencido);
    A.caja = de('Finanzas', () => G.finanzas?.caja.proyectar(G.finanzas.caja.BASE));
    A.cajaPartida = intentar(() => G.finanzas.caja.proyectar({ ...G.finanzas.caja.BASE, partir: true }));
    A.colchon = G.finanzas?.caja?.COLCHON ?? 2500;
    const falta = necesita.filter(a => sin.has(a));
    if (falta.length) throw Object.assign(new Error('Sin datos de ' + falta.join(' y ')), { falta });
    return A;
  }
  const nombreCorto = n => n.replace(/ \(marca propia\)/, '').replace(/ \(\d[\d.]*\)/, '');
  const tonoC = c => c >= 100 ? 'ok' : c >= 95 ? 'alerta' : 'mal';
  const regionTabla = A => A.porCumpl.map(r => ({ l: r.nombre, sub: r.ciudad, v: r.ventas, meta: r.meta, tono: tonoC(r.c), extra: G.pct(r.c, 0), extraTono: tonoC(r.c) }));
  const marcaBarras = (lista, n = 12) => lista.slice(0, n).map(m => ({ l: m.nombre, v: m.crece, tono: m.crece >= 0 ? 'ok' : 'mal' }));
  const donaMarcas = () => {
    const top = [...G.marcas].sort((a, b) => b.ventas - a.ventas), cinco = top.slice(0, 5);
    const col = ['#1F6B43', '#3E8A60', '#6FAE88', '#A3CDB2', '#C98A0E', '#D5DBD6'];
    return [...cinco.map((m, i) => ({ l: m.nombre, v: m.ventas, color: col[i] })), { l: `Otras ${top.length - 5} marcas`, v: suma(top.slice(5).map(m => m.ventas)), color: col[5] }];
  };
  const etapaChip = o => ({ t: o.etapaNombre, chip: true, tono: o.desp ? 'ok' : /Cita/.test(o.etapaNombre) ? 'info' : /Nueva/.test(o.etapaNombre) ? 'alerta' : '' });
  const fechaMs = ms => G.fecha(new Date(ms));
  const diasA = ms => Math.round((new Date(ms).setHours(0, 0, 0, 0) - new Date(G.HOY).setHours(0, 0, 0, 0)) / 864e5);
  const cuandoCota = ms => { const d = diasA(ms); return d <= 0 ? `Hoy, ${horaTxt(new Date(ms)).replace(' p. m.', ' p.\u00a0m.').replace(' a. m.', ' a.\u00a0m.')}` : d === 1 ? 'Mañana' : G.fecha(new Date(ms)); };
  const nombreRef = r => r.titulo || `${r.nombre} ${r.pres}`;
  const puertoCorto = p => String(p || '').replace(/^Terminal de /, '').replace(/ \(.*\)$/, '');
  const provCorto = n => G.compras?.proveedores?.find(p => p.nombre === n)?.corto || n;
  const andenesTurnos = (A, h) => [1, 2, 3, 4, 5, 6].map(n => ({
    l: `Andén ${n}`, sub: n === 5 ? 'Recepción' : n === 6 ? 'Mixto' : 'Despacho',
    tramos: A.turnos.filter(T => T.anden === n).map(T => ({
      ini: T.ini, fin: T.fin, t: T.placa, d: `${T.placa} · ${T.cliente}`,
      tono: T.noLlega ? 'tarde' : T.fin <= h ? 'hecho' : T.ini > h ? 'pend' : T.tipo === 'Cargue' ? 'cargue' : 'descargue',
    })),
  }));
  const CONSULTAS = {
    ventas: ['ventas_periodo', '9 regiones · 30 días', 'precálculo'],
    ranking: ['ranking', '12 marcas frente a 2025', 'precálculo'],
    pedidos: ['pedidos_abiertos', 'pedidos de hoy por canal'],
    estado: ['estado_pedido', '12 órdenes de cadenas'],
    stock: ['stock_producto', '23 referencias en Cota'],
    transito: ['compras_en_transito', '12 cargamentos y 4 OC'],
    cartera: ['cartera_vencida', '16 clientes por edades', 'precálculo'],
    cliente: ['resumen_cliente', '5 clientes con más mora'],
    facturas: ['cartera_cliente', 'facturas abiertas'],
    catalogo: ['buscar_producto', 'catálogo de 23 referencias', 'caché'],
    precio: ['precio_producto', 'listas de las cadenas', 'caché'],
    lotes: ['lotes_por_vencer', 'lotes a 90 días'],
    inventario: ['inventario_marca', 'stock por marca y bodega'],
  };
  const cons = (...k) => k.map(x => CONSULTAS[x]);

  // ---- 1. Informe semanal de operación (junta directiva) ----
  R.informes.junta = () => {
    const A = analisis('Comercial', 'Logística', 'Compras', 'Finanzas');
    const [mejor1, mejor2] = A.porCumpl, peores = A.porCumpl.slice(-3).reverse();
    const top3 = A.marcasCrece.slice(0, 3), neg = A.marcasCrece.filter(m => m.crece < 0);
    const deud = A.deudores[0];
    const q = A.quiebres[0], qTxt = q ? `**${nombreRef(q.s.r)}** se queda sin producto del ${A.diaQ(q.s.q)}${q.s.fin != null && q.s.fin !== q.s.q ? ' al ' + A.diaQ(q.s.fin + 1) : ''}` : '';
    const cj = A.caja, min = cj?.minima, minTxt = min ? `la semana del **${fechaLarga(min.inicio, false)}**` : 'mediados de diciembre';
    const minPart = A.cajaPartida?.minima;
    const ev = min?.eventos?.slice().sort((a, b) => b.valor - a.valor)[0];
    const tardeOli = A.tardeCita[0], det = A.detenidos[0];
    const resumen = [
      { etiqueta: 'Lo mejor', tono: 'ok', texto: `Las ventas de los últimos 30 días suman **${G.mill(G.ventasMes)}**, el **${G.pct(A.cumple)}** de la meta. ${A.sobre.length} de las 9 regiones la superan, con ${mejor1.nombre} (${G.pct(mejor1.c, 0)}) y ${mejor2.nombre} (${G.pct(mejor2.c, 0)}) a la cabeza. El portafolio crece **${signo(A.crece)}** frente a 2025, impulsado por ${top3.map(m => `${m.nombre} (${signo(m.crece, 0)})`).join(', ').replace(/, ([^,]*)$/, ' y $1')}.` },
      { etiqueta: 'Lo preocupante', tono: 'mal', texto: `La cartera vencida llega a **${G.mill(A.vencida)}**, el ${G.pct(A.pVenc)} del saldo, y los días de cartera subieron a ${G.n(A.dso)}. ${nombreCorto(deud.nombre)} concentra ${G.mill(deud.vencido)} vencidos y ${peores[0].nombre} va en ${G.pct(peores[0].c, 0)} de la meta. ${qTxt ? `${qTxt}: ${A.porque(q)}.` : ''} En ruta, ${A.detenidos.length ? `un camión sigue detenido por ${det?.bloqueo?.titulo?.toLowerCase() || 'un cierre vial'}` : 'los camiones van sin novedad'}${tardeOli ? ` y la entrega a ${tardeOli.cliente.split(',')[0]} llegará tarde a su cita` : ''}.` },
      { etiqueta: 'Por decidir', tono: 'alerta', texto: `La caja toca su punto más bajo ${minTxt}: **${G.mill(min?.saldo ?? 2315)}**, por debajo del colchón de ${G.mill(A.colchon)}${ev ? `, sobre todo por ${ev.corto || ev.nombre.toLowerCase()}` : ''}. Proponemos partir ese giro en dos pagos${minPart ? `, lo que deja el mínimo en ${G.mill(minPart.saldo)}` : ''}, un plan de cobro a los cinco clientes con más mora, prioridad naviera para Canada Litter y confirmar si se abre distribuidor en Cali.` },
    ];
    const ventasMarca = G.marcas.slice().sort((a, b) => b.ventas - a.ventas);
    const abiertas = A.abiertas.slice().sort((a, b) => a.entrega - b.entrega);
    const turnosHoy = A.turnos.length, termin = A.turnos.filter(T => T.fin <= hoyH() && !T.noLlega).length;
    const retrasos = A.turnos.filter(T => T.ini <= hoyH() && T.retraso > 0);
    // Misma cuenta de Andenes de hoy: minutos de retraso entre todos los turnos iniciados, no solo entre los que arrancaron tarde.
    const iniciados = A.turnos.filter(T => T.ini <= hoyH()).length, retProm = iniciados ? Math.round(suma(retrasos.map(T => T.retraso)) / iniciados) : 0;
    const cargTabla = [...A.carg.filter(c => c.donde !== 'cota')].sort((a, b) => (b.retrasado - a.retrasado) || a.cota - b.cota).slice(0, 6);
    const cobertura = A.sit.slice().sort((a, b) => a.s.r.cobertura - b.s.r.cobertura).slice(0, 6);
    const semanas = cj?.semanas || [];
    return {
      titulo: 'Informe semanal de operación', kicker: 'Junta directiva', para: 'Junta directiva', area: 'Dirección',
      subtitulo: `Ventas, comercial, logística, compras y finanzas de Gesto Agro en un solo documento. Semana del ${semana()}, con corte del ${A.corte.toLocaleDateString('es-CO', { weekday: 'long' })} ${fechaLarga(A.corte, false)} a las ${horaTxt(A.corte)}`, corte: A.corte,
      destinatarios: { correo: 'la junta directiva (7 personas)', whatsapp: 'el grupo «Junta Gesto Agro»' },
      consultas: cons('ventas', 'ranking', 'pedidos', 'estado', 'stock', 'transito', 'cartera', 'cliente', 'catalogo'),
      cruces: ['CEN de Carvajal', 'GPS de la flota', 'Caja a 90 días'],
      paginas: [
        { tipo: 'portada', frase: 'Una semana sobre la meta, con la caja de diciembre como punto a cuidar.', destacados: [
          { l: 'Ventas de 30 días', v: G.ventasMes, fmt: 'mill', n: `${G.pct(A.cumple)} de la meta` },
          { l: 'Crecimiento', v: A.crece, fmt: 'signo', n: 'del portafolio frente a 2025' },
          { l: 'Pedidos de hoy', v: A.pedidos, fmt: 'n', n: `al corte de las ${horaTxt(A.corte)}` },
          { l: 'Cartera vencida', v: A.pVenc, fmt: 'pct', n: `${G.mill(A.vencida)} de ${G.mill(A.total)}` },
        ] },
        { seccion: 'Resumen ejecutivo', titulo: `Una semana sobre la meta, con la caja de diciembre como punto a cuidar`, bajada: 'Lo esencial en una página: qué salió bien, qué preocupa y qué tiene que decidir la junta.', bloques: [
          { tipo: 'resumen', parrafos: resumen },
          { tipo: 'tabla', titulo: 'Semáforo de la operación', nota: 'Cada área frente a su referencia, al corte de hoy', columnas: [{ l: 'Área' }, { l: 'Indicador' }, { l: 'Hoy', der: true }, { l: 'Referencia', der: true }, { l: 'Estado', der: true }], filas: [
            ['**Dirección**', 'Ventas de 30 días frente a la meta', G.pct(A.cumple), 'Meta 100 %', { t: 'En meta', chip: true, tono: 'ok' }],
            ['**Comercial**', 'Nivel de servicio (pedidos completos)', G.pct(A.servicio), 'Meta 97 %', { t: 'Vigilar', chip: true, tono: 'alerta' }],
            ['**Logística**', 'Ocupación de la bodega de Cota', G.pct(A.log.pct, 0), 'Máximo 90 %', { t: 'Bien', chip: true, tono: 'ok' }],
            ['**Compras**', 'Cargamentos con retraso', `${A.cargTarde.length} de ${A.carg.filter(c => c.donde !== 'cota').length}`, '0', { t: 'Vigilar', chip: true, tono: 'alerta' }],
            ['**Finanzas**', 'Cartera vencida sobre el saldo', G.pct(A.pVenc), 'Máximo 25 %', { t: 'Actuar', chip: true, tono: 'mal' }],
            ['**Finanzas**', 'Caja mínima en 90 días', G.mill(min?.saldo ?? 2315), `Colchón ${G.mill(A.colchon)}`, { t: 'Actuar', chip: true, tono: 'mal' }],
          ] },
        ] },
        { seccion: 'Ventas', titulo: `Ventas en ${G.pct(A.cumple)} de la meta; ${A.sobre.length} de 9 regiones la superan`, bajada: `Bogotá y la Sabana pesan el ${G.pct(G.regiones[0].ventas / G.ventasMes * 100, 0)} de la venta. Costa Caribe y Huila y Tolima son las que más se alejan de la meta.`, bloques: [
          { tipo: 'kpis', items: [
            { l: 'Ventas de 30 días', v: G.ventasMes, fmt: 'mill', n: `Meta ${G.mill(A.meta)}`, tono: 'ok' },
            { l: 'Cumplimiento', v: A.cumple, fmt: 'pct', n: `${G.mill(G.ventasMes - A.meta)} sobre la meta`, tono: 'ok' },
            { l: 'Regiones en meta', texto: `${A.sobre.length} de 9`, n: `${9 - A.sobre.length} por debajo`, tono: 'alerta' },
            { l: 'Crecimiento', v: A.crece, fmt: 'signo', n: 'Portafolio frente a 2025', tono: 'ok' },
          ] },
          { tipo: 'mapa', titulo: 'Cumplimiento por región', nota: 'Color según ventas frente a la meta', ancho: 'medio', regiones: A.reg.map(r => ({ id: r.id, v: r.c, tono: tonoC(r.c), etiqueta: `${G.mill(r.ventas)} · ${G.pct(r.c, 0)}` })), cali: true, fuente: '`ventas_periodo`, precálculo de anoche' },
          { tipo: 'barras', titulo: 'Ventas de 30 días frente a la meta', nota: 'Millones de pesos; la raya negra es la meta', ancho: 'medio', fmt: 'mill', datos: regionTabla(A), fuente: '`ventas_periodo` por región' },
          { tipo: 'texto', destacado: true, parrafos: [`**Oportunidad por confirmar:** en el sitio de Gesto Agro no figura distribuidor en Cali, la tercera ciudad del país. Hoy se le vende ${G.mill(G.sinCobertura?.ventasEnLinea ?? 95)} al mes en línea desde Cota; el escenario de la demo estima **${G.mill(G.sinCobertura?.potencial ?? 780)} al mes** con un distribuidor.`] },
        ] },
        { seccion: 'Ventas por marca', titulo: `El portafolio crece ${signo(A.crece)}; ${top3.map(m => m.nombre).join(', ').replace(/, ([^,]*)$/, ' y $1')} lideran`, bajada: `${neg.length} marcas caen frente a 2025: ${neg.map(m => m.nombre).join(', ').replace(/, ([^,]*)$/, ' y $1')}. El margen bruto promedio del portafolio es ${G.pct(A.margen)}.`, bloques: [
          { tipo: 'barras', titulo: 'Crecimiento por marca', nota: 'Ventas de 30 días frente al mismo periodo de 2025', ancho: 'medio', dosFilas: true, fmt: 'signo0', datos: marcaBarras(A.marcasCrece), fuente: '`ranking`, precálculo de anoche' },
          { tipo: 'dona', titulo: 'Participación en la venta', nota: 'Ventas de 30 días por marca', ancho: 'medio', fmt: 'mill', datos: donaMarcas(), centro: { v: G.ventasMes, fmt: 'mill', l: '30 días' } },
          { tipo: 'texto', ancho: 'medio', destacado: true, parrafos: [`**Las cinco marcas más grandes suman el ${G.pct(suma([...G.marcas].sort((a, b) => b.ventas - a.ventas).slice(0, 5).map(m => m.ventas)) / G.ventasMes * 100, 0)} de la venta.** Br For Cat y Br For Dog, las de mejor margen entre las grandes, crecen a doble dígito; Tommy Dog, la cuarta en ventas, cae ${signo(G.marca('tommy-dog')?.crece ?? -3, 0)} y deja ${G.pct(G.marca('tommy-dog')?.margen ?? 26, 0)} de margen.`] },
          { tipo: 'tabla', titulo: 'Las marcas que más venden', columnas: [{ l: 'Marca' }, { l: 'Categoría' }, { l: 'Ventas 30 días', der: true, fmt: 'mill' }, { l: 'Crecimiento', der: true }, { l: 'Margen', der: true }, { l: 'Lectura', der: true }],
            filas: ventasMarca.slice(0, 8).map(m => { const q = A.cuad(m); return [`**${m.nombre}**`, m.categoria, m.ventas, { t: signo(m.crece, 0), tono: m.crece >= 0 ? 'ok' : 'mal' }, G.pct(m.margen, 0), { t: { invertir: 'Invertir', defender: 'Defender', cuidar: 'Cuidar margen', revisar: 'Revisar' }[q], chip: true, tono: { invertir: 'ok', defender: 'info', cuidar: 'alerta', revisar: 'mal' }[q] }]; }),
            fuente: '`ranking` y márgenes de la lista de precios' },
        ] },
        { seccion: 'Comercial', titulo: `${G.n(A.pedidos)} pedidos hoy; ${A.tardeCita.length + A.detenidos.length} entregas con novedad en ruta`, bajada: `El ${G.pct(A.wa / A.pedidos * 100, 0)} de los pedidos ya entra por WhatsApp B2B. Las cadenas tienen ${A.abiertas.length} órdenes abiertas por ${G.mill(suma(A.abiertas.map(o => o.valor)))}.${A.porCorregir}`, bloques: [
          { tipo: 'kpis', items: [
            { l: 'Pedidos de hoy', v: A.pedidos, fmt: 'n', n: `al corte de las ${horaTxt(A.corte)}` },
            { l: 'Camiones en ruta', v: A.enRuta.length + A.nuevos.length, fmt: 'n', n: `${A.detenidos.length} detenido por cierre`, tono: A.detenidos.length ? 'alerta' : 'ok' },
            { l: 'Órdenes de cadenas', v: A.abiertas.length, fmt: 'n', n: `Cumplimiento previsto ${G.pct(A.cumpleCadenas)}`, tono: A.cumpleCadenas >= 97 ? 'ok' : 'alerta' },
            { l: 'Nivel de servicio', v: A.servicio, fmt: 'pct', n: 'La meta es 97 %', tono: 'alerta' },
          ] },
          { tipo: 'dona', titulo: 'Pedidos de hoy por canal', ancho: 'medio', fmt: 'n', datos: [{ l: 'Vendedores en SAP', v: A.sap, color: '#1F6B43' }, { l: 'WhatsApp B2B', v: A.wa, color: '#6FAE88' }, { l: 'CEN de Carvajal', v: A.cen, color: '#C98A0E' }], centro: { v: A.pedidos, fmt: 'n', l: 'pedidos' }, fuente: '`pedidos_abiertos` y bandeja CEN' },
          { tipo: 'alertas', titulo: 'Entregas con novedad', ancho: 'medio', items: [
            ...A.detenidos.map(e => ({ tono: 'mal', t: `${e.placa}, ${e.cliente}: detenido`, d: `${e.bloqueo.titulo}. Se estima habilitar el paso a las ${horaTxt(new Date(e.bloqueo.hasta))}.` })),
            ...A.tardeCita.map(e => ({ tono: 'alerta', t: `${e.placa}, ${e.cliente.split(',')[0]}: tarde a la cita`, d: `Llega ${Math.floor(e.retraso / 60)} h ${e.retraso % 60} min después de su cita en el CEDI. Hay que avisar o reprogramar.` })),
            ...A.envios.filter(e => e.bloqueo && !e.bloqueo.hasta).slice(0, 1).map(e => ({ tono: 'info', t: `${e.placa}, ${e.cliente}: paso a un carril`, d: `${e.bloqueo.titulo}; suma unos ${e.retraso || 25} minutos.` })),
          ].slice(0, 3), fuente: 'GPS de la flota y citas CEN' },
          { tipo: 'tabla', titulo: 'Órdenes de cadenas abiertas', nota: 'Cumplimiento previsto con el stock de Cota', columnas: [{ l: 'Cadena' }, { l: 'Orden' }, { l: 'Etapa' }, { l: 'Entrega', der: true }, { l: 'Valor', der: true, fmt: 'mill' }, { l: 'Cumplimiento', der: true }],
            filas: abiertas.map(o => [`**${o.cadena}**`, o.id, etapaChip(o), fechaMs(o.entrega), o.valor, { t: G.pct(o.cumple, 0), tono: o.cumple >= 99.5 ? 'ok' : o.cumple >= 95 ? 'alerta' : 'mal' }]),
            fuente: '`estado_pedido` y órdenes ORDERS de CEN' },
        ] },
        { seccion: 'Logística', titulo: `Bodega al ${G.pct(A.log.pct, 0)}: ${A.log.enMuelle} de 6 andenes trabajando a las ${horaTxt(A.corte)}`, bajada: `Hoy hay ${turnosHoy} turnos de cargue y descargue; ${termin} ya terminaron. ${retrasos.length ? `${retrasos.length} arrancaron tarde, el peor con ${Math.max(...retrasos.map(T => T.retraso))} minutos por alistamiento.` : 'Ninguno arrancó tarde.'}`, bloques: [
          { tipo: 'kpis', items: [
            { l: 'Ocupación', v: A.log.pct, fmt: 'pct0', n: `${G.n(A.log.ocupadas)} de ${G.n(A.log.posiciones)} posiciones`, tono: A.log.pct > 90 ? 'mal' : 'ok' },
            { l: 'Turnos del día', v: turnosHoy, fmt: 'n', n: `${A.turnos.filter(T => T.tipo === 'Cargue').length} cargues y ${A.turnos.filter(T => T.tipo !== 'Cargue').length} descargues` },
            { l: 'En el patio', v: A.log.enPatio, fmt: 'n', n: 'camiones esperando turno', tono: A.log.enPatio > 2 ? 'alerta' : '' },
            { l: 'Retraso promedio', texto: `${retProm} min`, n: 'en los turnos ya iniciados', tono: retProm > 10 ? 'alerta' : 'ok' },
          ] },
          { tipo: 'cronograma', titulo: 'Programación por andén', nota: 'Turnos de hoy; la raya roja es la hora del corte', desde: 4, hasta: Math.max(19, ...A.turnos.filter(T => !T.noLlega).map(T => Math.ceil(T.fin))), ahora: hoyH(), filas: andenesTurnos(A, hoyH()), fuente: 'Turnos de bodega y recibos de Compras' },
          { tipo: 'dona', titulo: 'Posiciones de la bodega de Cota', ancho: 'medio', fmt: 'n', datos: [{ l: 'Ocupadas', v: A.log.ocupadas, color: '#1F6B43' }, { l: 'Libres', v: A.log.posiciones - A.log.ocupadas, color: '#DCE6DF' }], centro: { v: A.log.pct, fmt: 'pct0', l: 'ocupada' }, fuente: '`inventario_marca` por posición' },
          { tipo: 'barras', titulo: 'Pallets por andén hoy', ancho: 'medio', orientacion: 'columnas', alto: 140, fmt: 'n', datos: [1, 2, 3, 4, 5, 6].map(n => ({ l: `Andén ${n}`, v: suma(A.turnos.filter(T => T.anden === n).map(T => T.pallets || 0)), color: n >= 5 ? '#3F4F5A' : '#1F6B43' })), leyenda: [{ l: 'Despacho', c: '#1F6B43' }, { l: 'Recepción', c: '#3F4F5A' }] },
          { tipo: 'alertas', titulo: 'Novedades en los andenes', columnas: 2, items: A.turnos.filter(T => T.noLlega || (T.ini <= hoyH() && T.retraso > 0)).slice(0, 4).map(T => ({ tono: T.noLlega ? 'mal' : 'alerta', t: `${T.placa}, andén ${T.anden}: ${T.noLlega ? 'no llega a su cita' : `${T.retraso} min tarde`}`, d: T.noLlega ? `Recibo de ${T.corto || T.cliente}: llega a Cota mañana; hay que darle un turno nuevo.` : (T.nota || `${T.tipo} de ${T.cliente}.`) })) },
        ] },
        { seccion: 'Compras e importaciones', titulo: `${A.carg.filter(c => c.donde !== 'cota').length} cargamentos en camino${q ? `; ${q.s.r.marcaObj?.nombre || 'una referencia'} se quiebra del ${A.diaQ(q.s.q)}` : ''}`, bajada: `${A.cargCol.length} ya están en Colombia y ${A.cargMar.length} siguen en el mar. ${A.cargTarde.length} vienen con retraso. Hay ${A.pedir.length} órdenes de compra que se deben emitir en los próximos 21 días.`, bloques: [
          { tipo: 'kpis', items: [
            { l: 'En camino', v: A.carg.filter(c => c.donde !== 'cota').length, fmt: 'n', n: 'contenedores y camiones' },
            { l: 'En Colombia', v: A.cargCol.length, fmt: 'n', n: 'puerto, inspección o carretera' },
            { l: 'Con retraso', v: A.cargTarde.length, fmt: 'n', n: A.cargTarde.map(c => c.motivo).filter(Boolean)[0] || '', tono: 'mal' },
            { l: 'Quiebres', v: A.quiebres.length, fmt: 'n', n: q ? `${q.s.r.marcaObj?.nombre}: llega tarde` : 'Ninguno a la vista', tono: A.quiebres.length ? 'mal' : 'ok' },
          ] },
          { tipo: 'tabla', titulo: 'Cargamentos hacia Cota', nota: 'Primero los retrasados, luego por fecha de llegada', columnas: [{ l: 'Cargamento', ancho: '26%' }, { l: 'Proveedor' }, { l: 'Dónde va' }, { l: 'Llega a Cota', der: true, nw: true }, { l: 'Estado', der: true }],
            filas: cargTabla.map(c => [{ t: c.numero, b: true, sub: c.tipo === 'importado' ? `${c.origen} a ${puertoCorto(c.puerto)}` : c.origen }, provCorto(c.proveedor), c.etapa, cuandoCota(c.cota), c.retrasado ? { t: 'Retrasado', chip: true, tono: 'mal' } : { t: 'A tiempo', chip: true, tono: 'ok' }]),
            fuente: '`compras_en_transito` y seguimiento de navieras' },
          { tipo: 'barras', titulo: 'Días de inventario frente a la reposición', nota: 'La raya negra es lo que tarda el proveedor en reponer', ancho: 'medio', fmt: 'dias', metaL: 'Tiempo de reposición', datos: cobertura.map(x => ({ l: nombreRef(x.s.r).replace(/^Arena /, ''), v: Math.round(x.s.r.cobertura), meta: x.s.lt, tono: x.s.tipo === 'quiebre' ? 'mal' : x.s.r.cobertura < x.s.lt ? 'alerta' : 'ok' })), fuente: '`stock_producto` y venta diaria' },
          { tipo: 'alertas', titulo: 'Quiebres a la vista', ancho: 'medio', items: [
            ...A.quiebres.map(x => ({ tono: 'mal', t: `${nombreRef(x.s.r)}: sin producto del ${A.diaQ(x.s.q)}`, d: `Un pedido nuevo tardaría ${x.s.lt} días. Venta en riesgo: ${G.mill(x.s.ventaPerdida / 1e6)}.` })),
            ...A.pedir.slice(0, 1).map(x => ({ tono: 'alerta', t: `${nombreRef(x.s.r)}: pedir antes del ${A.diaQ(Math.max(0, x.s.limite))}`, d: `${x.s.r.prov.corto || x.s.r.prov.nombre} tarda ${x.s.lt} días; se acaba el ${A.diaQ(x.s.q)}.` })),
          ] },
        ] },
        { seccion: 'Finanzas', titulo: `Cartera vencida en ${G.pct(A.pVenc)}; la caja toca su punto más bajo ${min ? 'la semana del ' + fechaLarga(min.inicio, false) : 'en diciembre'}`, bajada: `Los días de cartera (DSO) están en ${G.n(A.dso)}, tres más que hace seis meses. Cinco clientes suman el ${G.pct(suma(A.deudores.slice(0, 5).map(c => c.vencido)) / A.vencida * 100, 0)} de lo vencido.`, bloques: [
          { tipo: 'kpis', items: [
            { l: 'Cartera total', v: A.total, fmt: 'mill', n: `${G.n(G.clientes.length)} clientes y grupos` },
            { l: 'Vencida', v: A.vencida, fmt: 'mill', n: `${G.pct(A.pVenc)} del saldo`, tono: 'mal' },
            { l: 'Más de 60 días', v: A.edades[3], fmt: 'mill', n: `${G.pct(A.edades[3] / A.total * 100)} del saldo`, tono: 'mal' },
            { l: 'Días de cartera', v: A.dso, fmt: 'n', n: '+3 en seis meses', tono: 'alerta' },
          ] },
          { tipo: 'dona', titulo: 'Cartera por antigüedad', ancho: 'medio', fmt: 'mill', datos: [{ l: 'Al día', v: A.edades[0], color: '#A6D1B4' }, { l: '1 a 30 días', v: A.edades[1], color: '#E8C25C' }, { l: '31 a 60 días', v: A.edades[2], color: '#DE8E2E' }, { l: 'Más de 60 días', v: A.edades[3], color: '#D2463C' }], centro: { v: A.total, fmt: 'mill', l: 'por cobrar' }, fuente: '`cartera_vencida`, precálculo de anoche' },
          { tipo: 'tabla', titulo: 'Quién concentra lo vencido', ancho: 'medio', columnas: [{ l: 'Cliente' }, { l: 'Vencido', der: true, fmt: 'mill' }, { l: '+60 días', der: true, fmt: 'mill' }],
            filas: A.deudores.slice(0, 5).map(c => [{ t: nombreCorto(c.nombre), b: true, sub: `${c.canal} · ${c.ciudad}` }, c.vencido, c.cartera[3] || null]), fuente: '`resumen_cliente`' },
          semanas.length ? { tipo: 'linea', titulo: 'Saldo de caja proyectado a 13 semanas', nota: 'Millones de pesos al cierre de cada semana, con el rango probable', etiquetas: semanas.map(s => G.fecha(s.inicio)), series: [{ nombre: 'Saldo proyectado', valores: semanas.map(s => s.saldo), banda: semanas.map(s => [s.saldo - s.sigma, s.saldo + s.sigma]) }], area: true, alto: 200, umbral: { v: A.colchon, l: `Colchón ${G.mill(A.colchon)}` }, marca: min ? { i: min.w, l: `Mínimo: ${G.mill(min.saldo)}, semana del ${G.fecha(min.inicio)}`, tono: 'mal' } : null, fuente: 'Caja a 90 días: facturas abiertas, ventas proyectadas y pagos programados' } : null,
        ].filter(Boolean) },
        { seccion: 'Riesgos y decisiones', titulo: `${q ? 'Cuatro' : 'Tres'} decisiones para esta semana`, bajada: 'Lo que puede salir mal en las próximas semanas y lo que Gesto propone hacer. Cada propuesta trae su responsable y su efecto estimado.', bloques: [
          { tipo: 'alertas', titulo: 'Riesgos a vigilar', columnas: 2, items: [
            { tono: 'mal', t: `Caja bajo el colchón la semana del ${min ? G.fecha(min.inicio) : '14 dic'}`, d: `${G.mill(min?.saldo ?? 2315)} frente a un mínimo de ${G.mill(A.colchon)}.` },
            { tono: 'mal', t: `Cartera vencida en ${G.pct(A.pVenc)}`, d: `${G.mill(A.edades[3])} con más de 60 días; ${nombreCorto(deud.nombre)} está sobre su cupo.` },
            q ? { tono: 'mal', t: `Quiebre de ${nombreRef(q.s.r)}`, d: `Del ${A.diaQ(q.s.q)} hasta que llegue ${A.trae(q) ? 'el contenedor retrasado' : 'el siguiente cargamento'}.` } : null,
            { tono: 'alerta', t: `Costa Caribe en ${G.pct(A.reg.find(r => r.id === 'caribe').c, 0)} de la meta`, d: 'La región con más brecha y el cliente con más mora.' },
            { tono: 'alerta', t: `Nivel de servicio en ${G.pct(A.servicio)}`, d: 'Por debajo de la meta de 97 %; faltantes en Br For Cat Vet.' },
            { tono: 'alerta', t: `${A.cargTarde.length} cargamentos retrasados`, d: A.cargTarde.map(c => c.motivo).filter(Boolean).join('; ') + '.' },
          ].filter(Boolean) },
          { tipo: 'decisiones', items: [
            { t: `Partir en dos ${ev?.corto || 'el giro a United Petfood'}`, d: `Pagar la mitad en diciembre y la otra mitad a mediados de enero, negociado con el proveedor. ${minPart ? `La caja mínima sube a ${G.mill(minPart.saldo)}.` : ''}`, quien: 'Finanzas', cuando: 'Antes del 20 nov', impacto: minPart && min ? `+${G.mill(minPart.saldo - min.saldo)} en el punto más bajo` : 'Caja sobre el colchón' },
            { t: `Plan de cobro a los cinco clientes con más mora`, d: `Empezar por ${nombreCorto(deud.nombre)} (${G.mill(deud.vencido)}) y retener pedidos nuevos a quien supere su cupo. Mensajes de cobro por WhatsApp con enlace de pago.`, quien: 'Cartera', cuando: 'Esta semana', impacto: `${G.mill(suma(A.deudores.slice(0, 5).map(c => c.vencido)))} vencidos en juego` },
            q ? { t: `${A.kingston(q) ? 'Prioridad naviera' : 'Envío anticipado'} para ${q.s.r.marcaObj?.nombre || 'el contenedor retrasado'} y aviso a clientes`, d: `${A.kingston(q) ? 'Pedir a la naviera el siguiente buque desde Kingston' : 'Pedir al proveedor lo que pueda salir antes'} y avisar a los clientes con pedidos abiertos de ${nombreRef(q.s.r)}.`, quien: 'Compras', cuando: 'Hoy', impacto: `${G.mill(q.s.ventaPerdida / 1e6)} de venta en riesgo` } : null,
            { t: 'Confirmar si se abre distribuidor en Cali', d: 'Validar con la empresa el escenario sin cobertura en el Valle del Cauca y, si aplica, buscar dos candidatos.', quien: 'Comercial', cuando: 'Próxima junta', impacto: `Hasta ${G.mill(G.sinCobertura?.potencial ?? 780)} al mes (escenario)` },
          ].filter(Boolean) },
          { tipo: 'texto', pie: true, parrafos: [`**Cómo se hizo este informe.** Gesto hizo nueve consultas de solo lectura a SAP Business One por su conector, cruzó las órdenes de CEN de Carvajal, el GPS de la flota y la proyección de caja, y redactó el resumen y las propuestas con IA. Cada cifra trae su fuente al pie del gráfico. Las cifras de esta demostración son simuladas.`] },
        ] },
      ],
    };
  };

  // ---- 2. Dirección: Informe de ventas por región ----
  R.informes.pulso = () => {
    const A = analisis(), M = A.mer;
    const peores = A.porCumpl.slice(-3).reverse(), brecha = suma(A.reg.filter(r => r.c < 100).map(r => r.meta - r.ventas));
    const gReg = M ? G.regiones.map((r, j) => ({ l: r.nombre, v: M.gReg[j], tono: M.gReg[j] >= A.crece ? 'ok' : M.gReg[j] >= 0 ? 'alerta' : 'mal' })).sort((a, b) => b.v - a.v) : null;
    return {
      titulo: 'Informe de ventas por región', kicker: 'Dirección · Pulso nacional', para: 'Gerencia general', area: 'Dirección',
      subtitulo: `Ventas de los últimos 30 días frente a la meta en las nueve regiones con distribuidor, con corte del ${fechaLarga(G.HOY)}.`,
      destinatarios: { correo: 'la gerencia general y los directores de área', whatsapp: 'el grupo «Comité de dirección»' },
      consultas: cons('ventas', 'ranking', 'pedidos', 'cliente'), cruces: ['Metas comerciales 2026', 'GPS de la flota'],
      paginas: [
        { tipo: 'portada', destacados: [
          { l: 'Ventas de 30 días', v: G.ventasMes, fmt: 'mill', n: `Meta ${G.mill(A.meta)}` },
          { l: 'Cumplimiento', v: A.cumple, fmt: 'pct', n: `${A.sobre.length} de 9 regiones en meta` },
          { l: 'Brecha a cerrar', v: brecha, fmt: 'mill', n: 'en las regiones bajo la meta' },
          { l: 'Crecimiento', v: A.crece, fmt: 'signo', n: 'frente a 2025' },
        ] },
        { seccion: 'Resumen ejecutivo', titulo: `El país cumple la meta, pero ${9 - A.sobre.length} regiones la dejan de cumplir`, bajada: 'Dónde se vende bien, dónde se queda corta la venta y qué hacer en las próximas cuatro semanas.', bloques: [
          { tipo: 'resumen', parrafos: [
            { etiqueta: 'Lo mejor', tono: 'ok', texto: `La venta nacional de 30 días es **${G.mill(G.ventasMes)}**, el ${G.pct(A.cumple)} de la meta. ${A.porCumpl.slice(0, 3).map(r => `${r.nombre} (${G.pct(r.c, 0)})`).join(', ').replace(/, ([^,]*)$/, ' y $1')} son las que más se pasan, y Bogotá y la Sabana, con cobertura propia desde Cota, aporta ${G.mill(G.regiones[0].ventas)}.` },
            { etiqueta: 'Lo preocupante', tono: 'mal', texto: `${peores.map(r => `**${r.nombre}** (${G.pct(r.c, 0)})`).join(', ').replace(/, ([^,]*)$/, ' y $1')} se quedan por debajo: entre todas las regiones bajo la meta faltan ${G.mill(brecha)}. En la Costa Caribe coincide con el cliente de más mora, Distrimascotas del Caribe.` },
            { etiqueta: 'Por decidir', tono: 'alerta', texto: `Reforzar la Costa Caribe con una promoción de arenas y Michiko, que ya crecen allá, revisar el plan con Surtiagro Huila y confirmar si se abre distribuidor en Cali, con un potencial estimado de ${G.mill(G.sinCobertura?.potencial ?? 780)} al mes.` },
          ] },
          { tipo: 'kpis', items: [
            { l: 'Ventas de 30 días', v: G.ventasMes, fmt: 'mill', n: `${G.pct(A.cumple)} de la meta`, tono: 'ok' },
            { l: 'Regiones en meta', texto: `${A.sobre.length} de 9`, n: `${9 - A.sobre.length} por debajo`, tono: 'alerta' },
            { l: 'Mejor región', texto: A.porCumpl[0].nombre, n: `${G.pct(A.porCumpl[0].c, 0)} de la meta`, tono: 'ok' },
            { l: 'Más rezagada', texto: peores[0].nombre, n: `${G.pct(peores[0].c, 0)} de la meta`, tono: 'mal' },
          ] },
        ] },
        { seccion: 'Regiones', titulo: 'Dónde se cumple y dónde no', bajada: 'Cumplimiento de la meta de 30 días por región. La raya negra de cada barra es la meta.', bloques: [
          { tipo: 'mapa', titulo: 'Cumplimiento por región', ancho: 'medio', regiones: A.reg.map(r => ({ id: r.id, v: r.c, tono: tonoC(r.c), etiqueta: `${G.mill(r.ventas)} · ${G.pct(r.c, 0)}` })), cali: true, fuente: '`ventas_periodo`, precálculo de anoche' },
          { tipo: 'barras', titulo: 'Ventas frente a la meta', nota: 'Millones de pesos', ancho: 'medio', fmt: 'mill', datos: regionTabla(A), fuente: '`ventas_periodo` por región' },
          { tipo: 'texto', destacado: true, parrafos: [`**Oportunidad por confirmar:** en el sitio de Gesto Agro no figura distribuidor en Cali. Hoy se le vende ${G.mill(G.sinCobertura?.ventasEnLinea ?? 95)} al mes en línea desde Cota; el escenario de la demo estima **${G.mill(G.sinCobertura?.potencial ?? 780)} al mes** con un distribuidor.`] },
        ] },
        { seccion: 'Detalle y crecimiento', titulo: `Qué regiones crecen más que el portafolio (${signo(A.crece)})`, bajada: 'El detalle de cada distribuidor, cómo crece cada región frente a 2025 y cómo se reparte la venta.', bloques: [
          { tipo: 'tabla', titulo: 'Detalle por región', columnas: [{ l: 'Región' }, { l: 'Distribuidor' }, { l: 'Ventas', der: true, fmt: 'mill' }, { l: 'Meta', der: true, fmt: 'mill' }, { l: 'Diferencia', der: true, nw: true }, { l: 'Cumplimiento', der: true }],
            filas: A.porCumpl.map(r => [`**${r.nombre}**`, r.distribuidor, r.ventas, r.meta, { t: (r.ventas >= r.meta ? '+' : '−') + G.mill(Math.abs(r.ventas - r.meta)), tono: r.ventas >= r.meta ? 'ok' : 'mal' }, { t: G.pct(r.c, 0), chip: true, tono: tonoC(r.c) }]),
            total: ['**Total nacional**', '', G.ventasMes, A.meta, { t: '+' + G.mill(G.ventasMes - A.meta), tono: 'ok' }, { t: G.pct(A.cumple, 0), chip: true, tono: 'ok' }], fuente: '`ventas_periodo` y metas comerciales 2026' },
          gReg ? { tipo: 'barras', titulo: 'Crecimiento por región', nota: 'Frente al mismo periodo de 2025', ancho: 'medio', fmt: 'signo', datos: gReg, fuente: '`ventas_periodo` comparado con 2025' } : { tipo: 'texto', ancho: 'medio', parrafos: ['**Crecimiento por región:** sin datos de Mercadeo en este momento.'] },
          { tipo: 'dona', titulo: 'Participación en la venta', ancho: 'medio', fmt: 'mill', datos: A.reg.slice().sort((a, b) => b.ventas - a.ventas).slice(0, 5).map((r, i) => ({ l: r.nombre, v: r.ventas, color: ['#1F6B43', '#3E8A60', '#6FAE88', '#A3CDB2', '#C98A0E'][i] })).concat([{ l: 'Otras 4 regiones', v: suma(A.reg.slice().sort((a, b) => b.ventas - a.ventas).slice(5).map(r => r.ventas)), color: '#D5DBD6' }]), centro: { v: G.ventasMes, fmt: 'mill', l: '30 días' } },
        ].filter(Boolean) },
        { seccion: 'Riesgos y decisiones', titulo: 'Tres decisiones para cerrar la brecha', bajada: 'Las regiones bajo la meta y lo que Gesto propone hacer en las próximas cuatro semanas.', bloques: [
          { tipo: 'alertas', titulo: 'Regiones bajo la meta', columnas: 2, items: A.reg.filter(r => r.c < 100).sort((a, b) => a.c - b.c).map(r => ({ tono: tonoC(r.c), t: `${r.nombre}: ${G.pct(r.c, 0)} de la meta`, d: `Faltan ${G.mill(r.meta - r.ventas)} para la meta de ${G.mill(r.meta)}. Distribuidor: ${r.distribuidor}.` })) },
          { tipo: 'decisiones', items: [
            { t: 'Promoción de arenas y Michiko en la Costa Caribe', d: 'Son las líneas que más crecen en la región; con exhibición en los puntos de Distrimascotas del Caribe se busca cerrar la brecha con la meta.', quien: 'Comercial y Mercadeo', cuando: 'Desde el 9 nov', impacto: `${G.mill(A.reg.find(r => r.id === 'caribe').meta - A.reg.find(r => r.id === 'caribe').ventas)} de brecha` },
            { t: 'Plan de choque con Surtiagro Huila', d: 'Revisar surtido, cupo y visitas del vendedor en Neiva e Ibagué.', quien: 'Comercial', cuando: 'Esta semana', impacto: `${G.mill(A.reg.find(r => r.id === 'huila').meta - A.reg.find(r => r.id === 'huila').ventas)} de brecha` },
            { t: 'Confirmar el escenario de Cali', d: 'Validar con la empresa que no hay distribuidor y buscar dos candidatos en el Valle del Cauca.', quien: 'Gerencia general', cuando: 'Próximo comité', impacto: `Hasta ${G.mill(G.sinCobertura?.potencial ?? 780)} al mes` },
          ] },
          { tipo: 'texto', pie: true, parrafos: ['**Cómo se hizo este informe.** Ventas de 30 días del precálculo nocturno de SAP Business One (`ventas_periodo`), cruzadas con las metas comerciales de 2026. Resumen y propuestas redactados con IA. Cifras de demostración.'] },
        ] },
      ],
    };
  };

  // ---- 3. Comercial: Reporte de cumplimiento a cadenas ----
  R.informes.cen = () => {
    const A = analisis('Comercial');
    const cadenas = [...new Set(['D1', 'Olímpica', 'CebaPets', 'Agrocampo', ...A.ordenes.map(o => o.cadena)])].map(c => {
      const os = A.ordenes.filter(o => o.cadena === c), ab = os.filter(o => !o.desp);
      const v = suma(ab.map(o => o.valor)), cu = v ? suma(ab.map(o => o.cumple * o.valor)) / v : Math.min(100, ...ab.map(o => o.cumple));
      return { c, os, ab, v, cu };
    });
    const faltas = A.abiertas.flatMap(o => o.faltan.map(f => ({ ...f, o })));
    const etapas = ['Nueva', 'Validada', 'Pedido en SAP', 'Cita en CEDI', 'Despachada'];
    const peor = cadenas.slice().sort((a, b) => a.cu - b.cu)[0];
    const tarde = A.tardeCita[0];
    return {
      titulo: 'Reporte de cumplimiento a cadenas', kicker: 'Comercial · Órdenes de cadenas', para: 'Dirección comercial', area: 'Comercial',
      subtitulo: `Órdenes de compra de D1, Olímpica, CebaPets y Agrocampo recibidas por CEN de Carvajal, su avance y el cumplimiento previsto con el stock de Cota. Corte del ${fechaLarga(A.corte)}.`, corte: A.corte,
      destinatarios: { correo: 'la dirección comercial y los ejecutivos de cuenta', whatsapp: 'el grupo «Cuentas clave»' },
      consultas: cons('estado', 'pedidos', 'stock', 'precio'), cruces: ['CEN de Carvajal', 'Citas en CEDI', 'GPS de la flota'],
      paginas: [
        { tipo: 'portada', destacados: [
          { l: 'Órdenes abiertas', v: A.abiertas.length, fmt: 'n', n: `de ${A.ordenes.length} en el tablero` },
          { l: 'Valor abierto', v: suma(A.abiertas.map(o => o.valor)), fmt: 'mill', n: 'antes de IVA' },
          { l: 'Cumplimiento previsto', v: A.cumpleCadenas, fmt: 'pct', n: 'con el stock de Cota' },
          { l: 'Citas en riesgo', v: A.tardeCita.length, fmt: 'n', n: 'camiones que llegan tarde' },
        ] },
        { seccion: 'Resumen ejecutivo', titulo: `Cumplimiento previsto de ${G.pct(A.cumpleCadenas)}; ${peor.c} es la cuenta a cuidar`, bajada: 'Cómo van las órdenes de las cadenas, qué falta para cumplirlas completas y qué entregas están en riesgo.', bloques: [
          { tipo: 'resumen', parrafos: [
            { etiqueta: 'Lo mejor', tono: 'ok', texto: `Hay **${A.ordenes.length} órdenes** de cadenas en el tablero y ${A.ordenes.filter(o => o.desp).length} ya salieron de Cota. ${(() => { const con = cadenas.filter(x => x.ab.length), ok = con.filter(x => x.cu >= 99.95 && !x.ab.some(o => o.malas)).map(x => x.c); return ok.length ? `Las órdenes abiertas de ${ok.join(' y ')} se pueden cumplir completas con el stock de hoy` : con.length ? `Cada cadena tiene cubierto al menos el ${Math.floor(Math.min(...con.map(x => x.cu)))} % de sus órdenes con el stock de hoy` : 'No quedan órdenes abiertas'; })()}, y las órdenes nuevas llegan por CEN sin digitar nada.` },
            { etiqueta: 'Lo preocupante', tono: 'mal', texto: `${faltas.length ? `Faltan unidades en ${faltas.length} líneas: **${faltas.slice(0, 2).map(f => `${f.nombre} (${G.n(f.falta)} para ${f.o.cadena})`).join(' y ')}**.` : 'No faltan unidades en las órdenes abiertas.'} ${tarde ? `El camión de ${tarde.cliente.split(',')[0]} llegará ${Math.floor(tarde.retraso / 60)} h ${tarde.retraso % 60} min tarde a su cita en el CEDI, con riesgo de multa o rechazo.` : ''}${A.porCorregir}` },
            { etiqueta: 'Por decidir', tono: 'alerta', texto: `Confirmar con ${peor.c} el despacho parcial o esperar el contenedor, pedir la reprogramación de la cita de ${tarde ? tarde.cliente.split(',')[0] : 'la cadena'} y priorizar el recibo de Br For Cat Vet en los andenes de recepción.` },
          ] },
          { tipo: 'kpis', items: [
            { l: 'Órdenes abiertas', v: A.abiertas.length, fmt: 'n', n: `${G.mill(suma(A.abiertas.map(o => o.valor)))} en valor` },
            { l: 'Cumplimiento previsto', v: A.cumpleCadenas, fmt: 'pct', n: 'La meta es 98 %', tono: A.cumpleCadenas >= 98 ? 'ok' : 'alerta' },
            { l: 'Líneas con faltante', v: faltas.length, fmt: 'n', n: faltas[0] ? `${faltas[0].nombre}` : 'Sin faltantes', tono: faltas.length ? 'alerta' : 'ok' },
            { l: 'Citas en riesgo', v: A.tardeCita.length, fmt: 'n', n: tarde ? `${tarde.placa}, ${tarde.cliente.split(',')[0]}` : 'Todas a tiempo', tono: A.tardeCita.length ? 'mal' : 'ok' },
          ] },
        ] },
        { seccion: 'Cumplimiento por cadena', titulo: 'Cada cadena, su avance y lo que se puede despachar completo', bloques: [
          { tipo: 'barras', titulo: 'Cumplimiento previsto por cadena', nota: 'Valor que se puede despachar sobre el pedido', ancho: 'medio', fmt: 'pct', datos: cadenas.map(x => ({ l: x.c, sub: `${x.ab.length} abiertas · ${G.mill(x.v)}`, v: x.cu, meta: 98, tono: x.cu >= 98 ? 'ok' : x.cu >= 95 ? 'alerta' : 'mal' })), metaL: 'Meta 98 %', fuente: '`stock_producto` contra las líneas de cada orden' },
          { tipo: 'barras', titulo: 'Órdenes por etapa', ancho: 'medio', orientacion: 'columnas', alto: 150, fmt: 'n', datos: etapas.map((e, i) => ({ l: e, v: A.ordenes.filter(o => o.etapaNombre === e).length, color: i === 4 ? '#2E9E5B' : i === 0 ? '#C98A0E' : '#1F6B43' })) },
          { tipo: 'tabla', titulo: 'Órdenes en el tablero', columnas: [{ l: 'Cadena' }, { l: 'Orden' }, { l: 'Etapa' }, { l: 'Recibida', der: true }, { l: 'Entrega', der: true }, { l: 'Valor', der: true, fmt: 'mill' }, { l: 'Cumple', der: true }],
            filas: A.ordenes.slice().sort((a, b) => a.desp - b.desp || a.entrega - b.entrega).map(o => [`**${o.cadena}**`, o.id, etapaChip(o), fechaMs(o.recibida), fechaMs(o.entrega), o.valor, o.malas ? { t: 'Por corregir', tono: 'mal' } : { t: G.pct(o.cumple, 0), tono: o.cumple >= 99.5 ? 'ok' : o.cumple >= 95 ? 'alerta' : 'mal' }]),
            fuente: 'Mensajes ORDERS de CEN de Carvajal y `estado_pedido`' },
        ] },
        { seccion: 'Riesgos y decisiones', titulo: 'Lo que hay que resolver antes de la próxima entrega', bajada: 'Faltantes, citas en riesgo y el valor abierto de cada cadena.', bloques: [
          { tipo: 'dona', titulo: 'Valor abierto por cadena', ancho: 'medio', fmt: 'mill', datos: cadenas.map((x, i) => ({ l: x.c, v: suma(x.ab.map(o => o.valor)), color: ['#1F6B43', '#C98A0E', '#6FAE88', '#2F62B5'][i] })), centro: { v: suma(A.abiertas.map(o => o.valor)), fmt: 'mill', l: 'abierto' } },
          { tipo: 'alertas', titulo: 'Faltantes y entregas en riesgo', ancho: 'medio', items: [
            ...faltas.slice(0, 3).map(f => ({ tono: 'alerta', t: `${f.nombre}: faltan ${G.n(f.falta)}`, d: `Orden ${f.o.id} de ${f.o.cadena}, entrega el ${fechaMs(f.o.entrega)}.` })),
            ...A.tardeCita.map(e => ({ tono: 'mal', t: `${e.placa} llega tarde al CEDI`, d: `${e.cliente}: ${Math.floor(e.retraso / 60)} h ${e.retraso % 60} min después de la cita.` })),
          ] },
          { tipo: 'decisiones', items: [
            { t: `Proponer a ${peor.c} un despacho parcial`, d: 'Enviar lo que hay hoy y completar con el próximo recibo, en vez de arriesgar la fecha de entrega completa.', quien: 'Ejecutivo de cuenta', cuando: 'Hoy', impacto: `${G.pct(100 - peor.cu, 1)} de su valor abierto` },
            tarde ? { t: `Reprogramar la cita de ${tarde.cliente.split(',')[0]}`, d: 'Solicitarla en el portal del CEDI antes de que el camión llegue fuera de su ventana.', quien: 'Coordinación de despachos', cuando: 'En la próxima hora', impacto: 'Evita multa o rechazo' } : null,
            { t: 'Priorizar el recibo de Br For Cat Vet', d: 'Asignar el primer turno libre del andén 5 al contenedor que trae la referencia faltante.', quien: 'Logística', cuando: 'Al llegar a Cota', impacto: 'Completa las órdenes de CebaPets' },
          ].filter(Boolean) },
        ] },
      ],
    };
  };

  // ---- 4. Logística: Reporte de operación del día ----
  R.informes.andenes = () => {
    const A = analisis('Logística'), h = hoyH();
    const Ts = A.turnos, term = Ts.filter(T => T.fin <= h && !T.noLlega), ini = Ts.filter(T => T.ini <= h);
    const tarde = ini.filter(T => T.retraso > 0), reprog = Ts.filter(T => T.noLlega);
    const pallets = suma(Ts.map(T => T.pallets || 0)), palletsHechos = suma(term.map(T => T.pallets || 0));
    const prox = Ts.filter(T => T.ini > h).sort((a, b) => a.ini - b.ini);
    const grande = prox.find(T => T.tipo === 'Descargue' && T.anden === 5 && T.pallets > 40); // solo si todavía no empieza
    const conNota = Ts.filter(T => T.nota && !/Dato de Compras/.test(T.nota) || T.noLlega || T.retraso > 0);
    return {
      titulo: 'Reporte de operación del día', kicker: 'Logística · Andenes de hoy', para: 'Jefatura de bodega', area: 'Logística',
      subtitulo: `Turnos de cargue y descargue de los seis andenes de la bodega de Cota el ${fechaLarga(G.HOY)}, con la ocupación y las novedades al corte de las ${horaDec(h)}.`, corte: A.corte,
      destinatarios: { correo: 'la jefatura de bodega y Comercial', whatsapp: 'el grupo «Bodega Cota»' },
      consultas: cons('pedidos', 'stock', 'inventario', 'transito'), cruces: ['Turnos de bodega', 'GPS de la flota', 'Recibos de Compras'],
      paginas: [
        { tipo: 'portada', destacados: [
          { l: 'Turnos del día', v: Ts.length, fmt: 'n', n: `${term.length} terminados` },
          { l: 'Pallets', v: pallets, fmt: 'n', n: `${G.n(palletsHechos)} ya movidos` },
          { l: 'Ocupación', v: A.log.pct, fmt: 'pct0', n: `${G.n(A.log.ocupadas)} posiciones` },
          { l: 'Andenes en uso', texto: `${A.log.enMuelle} de 6`, n: `${A.log.enPatio} camiones en el patio` },
        ] },
        { seccion: 'Resumen ejecutivo', titulo: `${term.length} de ${Ts.length} turnos terminados; ${tarde.length} ${tarde.length === 1 ? 'arrancó' : 'arrancaron'} tarde`, bajada: 'Cómo va el día en los andenes y qué hay que mover en la tarde.', bloques: [
          { tipo: 'resumen', parrafos: [
            { etiqueta: 'Lo mejor', tono: 'ok', texto: `A las ${horaDec(h)} van **${term.length} turnos terminados** y ${G.n(palletsHechos)} de ${G.n(pallets)} pallets movidos. ${A.log.enMuelle} de los 6 andenes están trabajando y la bodega está al ${G.pct(A.log.pct, 0)}, con espacio para los recibos de la tarde.` },
            { etiqueta: 'Lo preocupante', tono: 'mal', texto: `${tarde.length ? `**${tarde[0].placa}** (${tarde[0].corto || tarde[0].cliente}) arrancó ${tarde[0].retraso} minutos tarde: ${(tarde[0].nota || 'demoras en el alistamiento').replace(/\.$/, '').replace(/^./, c => c.toLowerCase())}.` : 'Ningún turno arrancó tarde.'} ${reprog.length ? `El recibo de ${reprog[0].corto || reprog[0].cliente} no alcanza su cita de hoy y necesita un turno nuevo.` : ''}` },
            { etiqueta: 'Por decidir', tono: 'alerta', texto: `Adelantar el alistamiento de los cargues de la tarde${grande ? ',' : ' y'} reasignar el turno del recibo que no llega${grande ? ` y dejar el andén 5 libre para la descarga grande de arenas (${grande.pallets} pallets)` : ''}.` },
          ] },
          { tipo: 'kpis', items: [
            { l: 'Turnos terminados', texto: `${term.length} de ${Ts.length}`, n: `${Ts.filter(T => T.tipo === 'Cargue').length} cargues y ${Ts.filter(T => T.tipo !== 'Cargue').length} descargues` },
            { l: 'Pallets movidos', v: palletsHechos, fmt: 'n', n: `${G.pct(pallets ? palletsHechos / pallets * 100 : 0, 0)} del día` },
            { l: 'Ocupación', v: A.log.pct, fmt: 'pct0', n: `${G.n(A.log.posiciones - A.log.ocupadas)} posiciones libres`, tono: 'ok' },
            { l: 'Turnos tarde', v: tarde.length, fmt: 'n', n: tarde.length ? `Hasta ${Math.max(...tarde.map(T => T.retraso))} min` : 'Ninguno', tono: tarde.length ? 'alerta' : 'ok' },
          ] },
        ] },
        { seccion: 'Programación', titulo: 'Los seis andenes, turno por turno', bajada: 'Verde: cargue en curso. Gris oscuro: descargue. Claro: terminado. Blanco: programado. Rayado: no llega a su cita.', bloques: [
          { tipo: 'cronograma', titulo: 'Programación por andén', desde: 4, hasta: Math.max(19, ...A.turnos.filter(T => !T.noLlega).map(T => Math.ceil(T.fin))), ahora: h, filas: andenesTurnos(A, h), fuente: 'Turnos de bodega, pedidos de SAP y recibos de Compras' },
          { tipo: 'tabla', titulo: 'Próximos turnos', nota: prox.length > 9 ? `Los primeros 9 de ${prox.length}` : '', columnas: [{ l: 'Hora', der: false }, { l: 'Andén' }, { l: 'Placa' }, { l: 'Tipo' }, { l: 'Cliente o proveedor' }, { l: 'Pallets', der: true }],
            filas: prox.slice(0, 9).map(T => [horaDec(T.ini), `Andén ${T.anden}`, `**${T.placa}**`, { t: T.tipo, chip: true, tono: T.tipo === 'Cargue' ? 'ok' : 'info' }, T.cliente, T.pallets]) },
        ] },
        { seccion: 'Novedades y decisiones', titulo: 'Lo que hay que mover en la tarde', bloques: [
          { tipo: 'barras', titulo: 'Pallets por andén', ancho: 'medio', orientacion: 'columnas', alto: 150, fmt: 'n', datos: [1, 2, 3, 4, 5, 6].map(n => ({ l: `Andén ${n}`, v: suma(Ts.filter(T => T.anden === n).map(T => T.pallets || 0)), color: n >= 5 ? '#3F4F5A' : '#1F6B43' })), leyenda: [{ l: 'Despacho', c: '#1F6B43' }, { l: 'Recepción', c: '#3F4F5A' }] },
          { tipo: 'dona', titulo: 'Posiciones de la bodega', ancho: 'medio', fmt: 'n', datos: [{ l: 'Ocupadas', v: A.log.ocupadas, color: '#1F6B43' }, { l: 'Libres', v: A.log.posiciones - A.log.ocupadas, color: '#DCE6DF' }], centro: { v: A.log.pct, fmt: 'pct0', l: 'ocupada' } },
          { tipo: 'alertas', titulo: 'Novedades del día', columnas: 2, items: conNota.slice(0, 4).map(T => ({ tono: T.noLlega ? 'mal' : 'alerta', t: `${T.placa}, andén ${T.anden}: ${T.noLlega ? 'no llega a su cita' : `${T.retraso} min tarde`}`, d: T.nota || `${T.tipo} de ${T.cliente}.` })) },
          { tipo: 'decisiones', items: [
            h < 13 ? { t: 'Adelantar el alistamiento de la tarde', d: 'Bajar del nivel 4 los pallets de los cargues de las 2:00 p. m. antes del almuerzo para no repetir la demora de la mañana.', quien: 'Jefatura de bodega', cuando: 'Antes de la 1:00 p. m.', impacto: 'Turnos a tiempo' } : null,
            reprog[0] ? { t: `Dar turno nuevo al recibo de ${reprog[0].corto || reprog[0].cliente}`, d: reprog[0].nota, quien: 'Logística con Compras', cuando: 'Hoy', impacto: 'Andén 6 libre en la tarde' } : null,
            grande ? { t: 'Reservar el andén 5 para la descarga de arenas', d: 'Es el turno más grande del día; conviene tener dos montacargas asignados.', quien: 'Supervisor de turno', cuando: '1:30 p. m.', impacto: 'Recibo en menos de 2 horas' } : null,
          ].filter(Boolean) },
        ] },
      ],
    };
  };

  // ---- 5. Finanzas: Informe de cartera para comité ----
  R.informes.cartera = () => {
    const A = analisis('Finanzas'), m = A.cart;
    const porReg = G.regiones.map(r => ({ r, v: suma((m?.clientes || []).filter(c => c.region?.id === r.id).map(c => c.vencido)) })).filter(x => x.v > 0).sort((a, b) => b.v - a.v);
    const top = A.deudores.slice(0, 8), top5 = suma(A.deudores.slice(0, 5).map(c => c.vencido));
    const meses = ['nov', 'dic', 'ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct'];
    const sobreCupo = (m?.clientes || []).filter(c => c.perfil?.cupo && c.saldo > c.perfil.cupo);
    return {
      titulo: 'Informe de cartera para comité', kicker: 'Finanzas · Mapa de cartera', para: 'Comité de cartera', area: 'Administración y finanzas',
      subtitulo: `Quién debe, cuánto y desde cuándo: cartera por antigüedad, clientes, regiones y recaudo esperado. Corte del ${fechaLarga(G.HOY)}.`,
      destinatarios: { correo: 'el comité de cartera (5 personas)', whatsapp: 'el grupo «Comité de cartera»' },
      consultas: cons('cartera', 'cliente', 'facturas', 'ventas'), cruces: ['Pagos recibidos en bancos', 'Caja a 90 días'],
      paginas: [
        { tipo: 'portada', destacados: [
          { l: 'Cartera total', v: A.total, fmt: 'mill', n: `${G.clientes.length} clientes y grupos` },
          { l: 'Vencida', v: A.pVenc, fmt: 'pct', n: G.mill(A.vencida) },
          { l: 'Días de cartera', v: A.dso, fmt: 'n', n: '+3 en seis meses' },
          { l: 'Recaudo esta semana', v: m?.recaudoSemana ?? 1883, fmt: 'mill', n: 'esperado del 2 al 8 nov' },
        ] },
        { seccion: 'Resumen ejecutivo', titulo: `La cartera vencida está en ${G.pct(A.pVenc)} y cinco clientes concentran el ${G.pct(top5 / A.vencida * 100, 0)}`, bajada: 'Lo que el comité necesita saber antes de decidir cupos, cobros y provisiones.', bloques: [
          { tipo: 'resumen', parrafos: [
            { etiqueta: 'Lo mejor', tono: 'ok', texto: `El **${G.pct(A.edades[0] / A.total * 100, 0)} de la cartera está al día** (${G.mill(A.edades[0])}). Esta semana se espera recaudar ${G.mill(m?.recaudoSemana ?? 1883)} según cómo paga cada cliente.` },
            { etiqueta: 'Lo preocupante', tono: 'mal', texto: `La cartera vencida suma **${G.mill(A.vencida)}** y ${G.mill(A.edades[3])} pasan de 60 días. Los días de cartera subieron a ${G.n(A.dso)}. ${nombreCorto(A.deudores[0].nombre)} debe ${G.mill(A.deudores[0].vencido)} vencidos y paga en ${A.deudores[0].perfil?.dias ?? 61} días promedio, el doble de su plazo.` },
            { etiqueta: 'Por decidir', tono: 'alerta', texto: `Retener pedidos a los clientes sobre su cupo, enviar cobro por WhatsApp con enlace de pago a los ${top.length} con más mora y decidir la provisión de la cartera de más de 60 días antes del cierre de noviembre.` },
          ] },
          { tipo: 'kpis', items: [
            { l: 'Cartera total', v: A.total, fmt: 'mill', n: 'por cobrar' },
            { l: 'Vencida', v: A.vencida, fmt: 'mill', n: `${G.pct(A.pVenc)} del saldo`, tono: 'mal' },
            { l: 'Más de 60 días', v: A.edades[3], fmt: 'mill', n: `${G.pct(A.edades[3] / A.total * 100)} del saldo`, tono: 'mal' },
            { l: 'Días de cartera', v: A.dso, fmt: 'n', n: 'Meta 35 días', tono: 'alerta' },
          ] },
        ] },
        { seccion: 'Antigüedad y clientes', titulo: 'Dónde está lo vencido', bloques: [
          { tipo: 'dona', titulo: 'Cartera por antigüedad', ancho: 'medio', fmt: 'mill', datos: [{ l: 'Al día', v: A.edades[0], color: '#A6D1B4' }, { l: '1 a 30 días', v: A.edades[1], color: '#E8C25C' }, { l: '31 a 60 días', v: A.edades[2], color: '#DE8E2E' }, { l: 'Más de 60 días', v: A.edades[3], color: '#D2463C' }], centro: { v: A.total, fmt: 'mill', l: 'por cobrar' }, fuente: '`cartera_vencida`, precálculo de anoche' },
          { tipo: 'linea', titulo: 'Días de cartera, últimos 12 meses', ancho: 'medio', alto: 170, etiquetas: meses, series: [{ nombre: 'DSO', valores: m?.dsoHist || [35, 34, 36, 35, 36, 36, 35, 36, 37, 37, 38, 39] }], umbral: { v: 35, l: 'Meta 35' }, desdeCero: false, fmtEje: v => G.n(v) },
          { tipo: 'tabla', titulo: 'Los clientes con más mora', columnas: [{ l: 'Cliente' }, { l: 'Saldo', der: true, fmt: 'mill' }, { l: '1 a 30', der: true, fmt: 'mill' }, { l: '31 a 60', der: true, fmt: 'mill' }, { l: '+60', der: true, fmt: 'mill' }, { l: 'Vencido', der: true }, { l: 'Paga en', der: true }],
            filas: top.map(c => [{ t: nombreCorto(c.nombre), b: true, sub: `${c.canal} · ${c.ciudad}` }, c.saldo, c.cartera[1] || null, c.cartera[2] || null, c.cartera[3] || null, { t: G.mill(c.vencido), tono: c.vencido / c.saldo > 0.4 ? 'mal' : 'alerta' }, c.perfil?.dias ? `${c.perfil.dias} días` : '']),
            total: ['**Total ocho clientes**', suma(top.map(c => c.saldo)), suma(top.map(c => c.cartera[1])), suma(top.map(c => c.cartera[2])), suma(top.map(c => c.cartera[3])), { t: G.mill(suma(top.map(c => c.vencido))) }, ''],
            fuente: '`resumen_cliente` y `cartera_cliente`' },
        ] },
        { seccion: 'Regiones y decisiones', titulo: 'Lo vencido por región y lo que propone Gesto', bloques: [
          { tipo: 'barras', titulo: 'Cartera vencida por región', ancho: 'medio', fmt: 'mill', datos: porReg.map(x => ({ l: x.r.nombre, v: x.v, tono: x.v > 700 ? 'mal' : 'alerta' })) },
          { tipo: 'alertas', titulo: 'Para el comité', ancho: 'medio', items: [
            { tono: 'mal', t: `${nombreCorto(A.deudores[0].nombre)}: ${G.mill(A.deudores[0].vencido)} vencidos`, d: 'Paga cada vez más tarde y está sobre su cupo de crédito.' },
            { tono: 'mal', t: `${G.mill(A.edades[3])} con más de 60 días`, d: 'Candidatos a provisión si no hay acuerdo de pago este mes.' },
            { tono: 'alerta', t: `${sobreCupo.length} clientes sobre su cupo`, d: 'SAP retendría sus pedidos nuevos hasta que abonen.' },
            { tono: 'ok', t: `${G.mill(m?.recaudoSemana ?? 1883)} de recaudo esperado esta semana`, d: `Vencen ${G.mill(m?.venceSemana ?? 984)} entre el 2 y el 8 nov.` },
          ] },
          { tipo: 'decisiones', items: [
            { t: `Acuerdo de pago con ${nombreCorto(A.deudores[0].nombre)}`, d: 'Abono inmediato de lo que pasa de 60 días y el resto en dos cuotas, con pedidos nuevos sujetos al abono.', quien: 'Coordinación de cartera', cuando: 'Esta semana', impacto: G.mill(A.deudores[0].vencido) },
            { t: `Cobro por WhatsApp a los ${top.length} con más mora`, d: 'Mensaje con estado de cuenta y enlace de pago, desde el Mapa de cartera.', quien: 'Cartera', cuando: 'Hoy', impacto: G.mill(suma(top.map(c => c.vencido))) },
            { t: 'Provisionar la cartera de más de 60 días sin acuerdo', d: 'Definir el porcentaje con contabilidad antes del cierre de noviembre.', quien: 'Comité de cartera', cuando: 'Antes del 30 nov', impacto: `Hasta ${G.mill(A.edades[3])}` },
          ] },
        ] },
      ],
    };
  };

  // ---- 6. Compras: Plan de compras de la semana ----
  R.informes.cobertura = () => {
    const A = analisis('Compras'), C = G.compras;
    const lista = [...A.quiebres, ...A.pedir].map(x => {
      const r = x.s.r, lt = x.s.lt, enCamino = suma((x.s.llegadas || []).map(l => l.q || 0));
      const objetivo = r.ventaDia * (lt + 30);
      const q = Math.max(r.empaque, Math.ceil(Math.max(0, objetivo - C.stock(r.sku) - enCamino) / r.empaque) * r.empaque);
      const valor = q * r.costo * C.tasa(r.prov.moneda) / 1e6;
      return { ...x, q, valor };
    });
    const total = suma(lista.map(x => x.valor));
    const porProv = Object.values(lista.reduce((o, x) => { const k = x.s.r.prov.corto || x.s.r.prov.nombre; (o[k] ??= { l: k, v: 0 }).v += x.valor; return o; }, {})).sort((a, b) => b.v - a.v);
    const riesgo = suma(A.sit.filter(x => x.s.tipo !== 'ok' && x.s.tipo !== 'vigilar').map(x => x.s.ventaPerdida)) / 1e6;
    const q0 = A.quiebres[0];
    const cobertura = A.sit.slice().sort((a, b) => a.s.r.cobertura - b.s.r.cobertura).slice(0, 12);
    return {
      titulo: 'Plan de compras de la semana', kicker: 'Compras · Días de inventario', para: 'Compras internacionales', area: 'Compras e importaciones',
      subtitulo: `Qué pedir, a quién y antes de cuándo para no quedarse sin producto en los próximos 90 días. Semana del ${fechaLarga(G.HOY, false)} al ${fechaLarga(G.masDias(6))}.`, corte: A.corte,
      destinatarios: { correo: 'Compras y la gerencia financiera', whatsapp: 'el grupo «Compras e importaciones»' },
      consultas: cons('stock', 'transito', 'ventas', 'catalogo', 'precio'), cruces: ['Navieras y puertos', 'Tasas del día: USD y EUR'],
      paginas: [
        { tipo: 'portada', destacados: [
          { l: 'Órdenes sugeridas', v: lista.length, fmt: 'n', n: 'para emitir en 21 días' },
          { l: 'Valor estimado', v: total, fmt: 'mill', n: 'a la tasa del día' },
          { l: 'Quiebres', v: A.quiebres.length, fmt: 'n', n: q0 ? nombreRef(q0.s.r) : 'Ninguno a la vista' },
          { l: 'Venta en riesgo', v: riesgo, fmt: 'mill', n: 'si no se pide a tiempo' },
        ] },
        { seccion: 'Resumen ejecutivo', titulo: `${lista.length} órdenes por emitir y ${A.quiebres.length === 1 ? 'un quiebre que ya no se evita' : `${A.quiebres.length} quiebres que ya no se evitan`} con un pedido normal`, bajada: 'Lo que hay que comprar esta semana, ordenado por urgencia.', bloques: [
          { tipo: 'resumen', parrafos: [
            { etiqueta: 'Lo mejor', tono: 'ok', texto: `${A.sit.filter(x => x.s.tipo === 'ok' || x.s.tipo === 'vigilar').length} de ${A.sit.length} referencias tienen inventario y llegadas suficientes para los próximos 90 días. Hay **${A.carg.filter(c => c.donde !== 'cota').length} cargamentos en camino** y ${A.cargCol.length} ya están en Colombia.` },
            { etiqueta: 'Lo preocupante', tono: 'mal', texto: `${q0 ? `**${nombreRef(q0.s.r)}** se queda sin producto del ${A.diaQ(q0.s.q)}: ${A.porque(q0)} y un pedido nuevo tardaría ${q0.s.lt} días.` : ''} Si no se pide a tiempo, la venta en riesgo a 90 días es de **${G.mill(riesgo)}**.` },
            { etiqueta: 'Por decidir', tono: 'alerta', texto: `Emitir las ${lista.length} órdenes sugeridas por ${G.mill(total)}, empezando por ${A.pedir.slice(0, 2).map(x => nombreRef(x.s.r)).join(' y ')}, y pedir prioridad a la naviera para el contenedor retrasado.` },
          ] },
          { tipo: 'kpis', items: [
            { l: 'Pedir ya', v: A.pedir.length, fmt: 'n', n: A.pedir[0] ? `El primero, antes del ${A.diaQ(Math.max(0, A.pedir[0].s.limite))}` : '', tono: 'alerta' },
            { l: 'Quiebres', v: A.quiebres.length, fmt: 'n', n: 'ya no se evitan con un pedido', tono: A.quiebres.length ? 'mal' : 'ok' },
            { l: 'Valor de compra', v: total, fmt: 'mill', n: `USD a ${G.n(G.TASAS.USD)} · EUR a ${G.n(G.TASAS.EUR)}` },
            { l: 'Venta en riesgo', v: riesgo, fmt: 'mill', n: 'a 90 días', tono: 'mal' },
          ] },
        ] },
        { seccion: 'Órdenes sugeridas', titulo: 'Qué pedir, a quién y antes de cuándo', bajada: 'Cantidad para cubrir el tiempo de reposición más 30 días de venta, en múltiplos de estiba o caja.', bloques: [
          { tipo: 'tabla', titulo: 'Órdenes de compra sugeridas', columnas: [{ l: 'Referencia' }, { l: 'Proveedor' }, { l: 'Pedir antes de', der: true }, { l: 'Se acaba', der: true }, { l: 'Cantidad', der: true, fmt: 'n' }, { l: 'Valor', der: true, fmt: 'mill' }],
            filas: lista.map(x => [{ t: nombreRef(x.s.r), b: true, sub: x.s.r.sku }, { t: x.s.r.prov.corto || x.s.r.prov.nombre, sub: `${x.s.lt} días · ${x.s.r.prov.moneda}` }, x.s.tipo === 'quiebre' ? { t: 'Ya es tarde', chip: true, tono: 'mal' } : { t: A.diaQ(Math.max(0, x.s.limite)), chip: true, tono: x.s.limite <= 10 ? 'alerta' : '' }, A.diaQ(x.s.q), x.q, x.valor]),
            total: ['**Total**', '', '', '', suma(lista.map(x => x.q)), total], fuente: '`stock_producto`, `compras_en_transito` y venta diaria' },
          { tipo: 'barras', titulo: 'Días de inventario frente a la reposición', nota: 'La raya negra es lo que tarda el proveedor', fmt: 'dias', metaL: 'Tiempo de reposición', etiqueta: 210, datos: cobertura.map(x => ({ l: nombreRef(x.s.r), v: Math.round(x.s.r.cobertura), meta: x.s.lt, tono: x.s.tipo === 'quiebre' ? 'mal' : x.s.r.cobertura < x.s.lt ? 'alerta' : 'ok' })) },
        ] },
        { seccion: 'Proveedores y decisiones', titulo: 'A quién se le compra y lo que hay que decidir', bloques: [
          { tipo: 'dona', titulo: 'Compra sugerida por proveedor', ancho: 'medio', fmt: 'mill', datos: porProv.map((p, i) => ({ ...p, color: PALETA[i % PALETA.length] })), centro: { v: total, fmt: 'mill', l: 'en total' } },
          { tipo: 'alertas', titulo: 'Riesgos de abastecimiento', ancho: 'medio', items: [
            ...A.quiebres.map(x => ({ tono: 'mal', t: `${nombreRef(x.s.r)}: quiebre del ${A.diaQ(x.s.q)}`, d: `Venta en riesgo: ${G.mill(x.s.ventaPerdida / 1e6)}.` })),
            ...A.cargTarde.slice(0, 3).map(c => ({ tono: 'alerta', t: `${c.numero}: ${c.etapa.toLowerCase()}`, d: c.motivo || 'Con retraso frente a la cita.' })),
          ] },
          { tipo: 'decisiones', items: [
            A.pedir[0] ? { t: `Emitir hoy las órdenes de ${A.pedir.slice(0, 2).map(x => x.s.r.marcaObj?.nombre || nombreRef(x.s.r)).filter((v, i, a) => a.indexOf(v) === i).join(' y ')}`, d: 'Son las que vencen primero; con el tiempo de reposición del proveedor no hay margen.', quien: 'Compras internacionales', cuando: `Antes del ${A.diaQ(Math.max(0, A.pedir[0].s.limite))}`, impacto: G.mill(suma(lista.filter(x => x.s.tipo === 'pedir').slice(0, 2).map(x => x.valor))) } : null,
            q0 ? { t: `${A.kingston(q0) ? 'Prioridad naviera' : 'Envío anticipado'} para ${q0.s.r.marcaObj?.nombre || 'el contenedor retrasado'}`, d: `${A.kingston(q0) ? 'Pedir el siguiente buque desde Kingston' : 'Pedir al proveedor lo que pueda salir antes'} y avisar a los clientes con pedidos abiertos.`, quien: 'Compras', cuando: 'Hoy', impacto: `${G.mill(q0.s.ventaPerdida / 1e6)} de venta` } : null,
            { t: 'Cubrir el dólar y el euro de las compras de diciembre', d: `Las órdenes en moneda extranjera suman ${G.mill(suma(lista.filter(x => x.s.r.prov.moneda !== 'COP').map(x => x.valor)))}; coordinar con Finanzas la compra de divisas.`, quien: 'Finanzas y Compras', cuando: 'Esta semana', impacto: 'Menos riesgo cambiario' },
          ].filter(Boolean) },
        ] },
      ],
    };
  };

  // ---- 7. Mercadeo: Desempeño del portafolio de marcas ----
  R.informes.marcas = () => {
    const A = analisis(), M = A.mer;
    const cu = { invertir: [], defender: [], cuidar: [], revisar: [] };
    G.marcas.forEach(m => cu[A.cuad(m)].push(m));
    const pct = k => suma(cu[k].map(m => m.ventas)) / G.ventasMes * 100;
    const top4 = [...G.marcas].sort((a, b) => b.ventas - a.ventas).slice(0, 4);
    const trim = M?.trim?.map(t => t.t === 'Hoy' ? 'Hoy' : `${t.t} ${t.a.slice(2)}`) || null;
    const CHIP = { invertir: ['Invertir', 'ok'], defender: ['Defender', 'info'], cuidar: ['Cuidar margen', 'alerta'], revisar: ['Revisar', 'mal'] };
    const mejor = A.marcasCrece[0], peor = A.marcasCrece[A.marcasCrece.length - 1];
    return {
      titulo: 'Desempeño del portafolio de marcas', kicker: 'Mercadeo · Mapa de marcas', para: 'Gerencia de marca', area: 'Mercadeo y marcas',
      subtitulo: `Ventas, crecimiento y margen de las ${G.marcas.length} marcas del portafolio en los últimos 30 días, frente al mismo periodo de 2025.`,
      destinatarios: { correo: 'Mercadeo y la dirección comercial', whatsapp: 'el grupo «Marcas Gesto Agro»' },
      consultas: cons('ranking', 'ventas', 'precio', 'inventario'), cruces: ['Pauta y exhibición', 'Precios al público'],
      paginas: [
        { tipo: 'portada', destacados: [
          { l: 'Ventas de 30 días', v: G.ventasMes, fmt: 'mill', n: `${G.marcas.length} marcas` },
          { l: 'Crecimiento', v: A.crece, fmt: 'signo', n: 'frente a 2025' },
          { l: 'Margen bruto', v: A.margen, fmt: 'pct', n: 'promedio ponderado' },
          { l: 'Para invertir', v: cu.invertir.length, fmt: 'n', n: `${G.pct(pct('invertir'), 0)} de la venta` },
        ] },
        { seccion: 'Resumen ejecutivo', titulo: `El portafolio crece ${signo(A.crece)}; ${mejor.nombre} lidera y ${peor.nombre} necesita revisión`, bajada: 'Qué marcas empujar, cuáles proteger y cuáles repensar.', bloques: [
          { tipo: 'resumen', parrafos: [
            { etiqueta: 'Lo mejor', tono: 'ok', texto: `**${cu.invertir.length} marcas crecen y dejan buen margen**: ${cu.invertir.map(m => m.nombre).join(', ').replace(/, ([^,]*)$/, ' y $1')}. Suman el ${G.pct(pct('invertir'), 0)} de la venta. ${mejor.nombre} crece ${signo(mejor.crece, 0)} y Br For Cat sigue siendo la marca más grande, con ${G.mill(G.marca('brfor-cat').ventas)} al mes.` },
            { etiqueta: 'Lo preocupante', tono: 'mal', texto: `${cu.revisar.map(m => `**${m.nombre}** (${signo(m.crece, 0)})`).join(' y ')} venden menos que en 2025 y dejan poco margen. ${G.marca('premio') ? `Premio cae ${signo(G.marca('premio').crece, 0)} aunque tiene el mejor margen del portafolio (${G.pct(G.marca('premio').margen, 0)}).` : ''}` },
            { etiqueta: 'Por decidir', tono: 'alerta', texto: `Mover pauta y exhibición hacia ${cu.invertir.slice(0, 3).map(m => m.nombre).join(', ').replace(/, ([^,]*)$/, ' y $1')}, revisar precio y descuentos de las marcas que cuidan margen y decidir si se reposiciona o se recorta el surtido de ${cu.revisar.map(m => m.nombre).join(' y ')}.` },
          ] },
          { tipo: 'kpis', items: Object.keys(cu).map(k => ({ l: CHIP[k][0], texto: `${cu[k].length} ${cu[k].length === 1 ? 'marca' : 'marcas'}`, n: `${G.pct(pct(k), 0)} de la venta`, tono: { invertir: 'ok', defender: '', cuidar: 'alerta', revisar: 'mal' }[k] })) },
        ] },
        { seccion: 'Portafolio', titulo: 'Crecimiento, participación y margen de cada marca', bloques: [
          { tipo: 'barras', titulo: 'Crecimiento por marca', nota: 'Frente al mismo periodo de 2025', ancho: 'medio', fmt: 'signo0', datos: marcaBarras(A.marcasCrece), fuente: '`ranking`, precálculo de anoche' },
          { tipo: 'dona', titulo: 'Participación en la venta', ancho: 'medio', fmt: 'mill', datos: donaMarcas(), centro: { v: G.ventasMes, fmt: 'mill', l: '30 días' } },
          { tipo: 'tabla', titulo: 'Las 12 marcas', columnas: [{ l: 'Marca' }, { l: 'Especie' }, { l: 'Ventas 30 días', der: true, fmt: 'mill' }, { l: 'Participación', der: true }, { l: 'Crecimiento', der: true }, { l: 'Margen', der: true }, { l: 'Lectura', der: true }],
            filas: [...G.marcas].sort((a, b) => b.ventas - a.ventas).map(m => { const k = A.cuad(m); return [{ t: m.nombre, b: true }, m.especie, m.ventas, G.pct(m.ventas / G.ventasMes * 100), { t: signo(m.crece, 0), tono: m.crece >= 0 ? 'ok' : 'mal' }, G.pct(m.margen, 0), { t: CHIP[k][0], chip: true, tono: CHIP[k][1] }]; }) },
        ] },
        { seccion: 'Tendencia y decisiones', titulo: 'Cómo vienen las marcas grandes y qué hacer', bloques: [
          M && trim ? { tipo: 'linea', titulo: 'Crecimiento por trimestre de las cuatro marcas más grandes', nota: 'Frente al mismo trimestre del año anterior', etiquetas: trim, alto: 190, desdeCero: false, fmt: 'signo', fmtEje: v => G.n(v) + ' %', series: top4.map((m, i) => ({ nombre: m.nombre, valores: M.hist[G.marcas.indexOf(m)].map(x => x.c), color: ['#1F6B43', '#2F62B5', '#C98A0E', '#B4436C'][i] })) } : { tipo: 'texto', parrafos: ['**Crecimiento por trimestre:** sin datos de Mercadeo en este momento.'] },
          { tipo: 'decisiones', items: [
            { t: `Más pauta y exhibición para ${cu.invertir.slice(0, 3).map(m => m.nombre).join(', ').replace(/, ([^,]*)$/, ' y $1')}`, d: 'Crecen por encima del portafolio y dejan buen margen: cada peso invertido rinde más aquí.', quien: 'Gerencia de marca', cuando: 'Plan de diciembre', impacto: `${G.pct(pct('invertir'), 0)} de la venta` },
            { t: `Revisar descuentos de ${cu.cuidar.slice(0, 3).map(m => m.nombre).join(', ').replace(/, ([^,]*)$/, ' y $1')}`, d: 'Venden bien pero dejan poco: revisar precio a cadenas, fletes y descuentos por volumen.', quien: 'Mercadeo y Comercial', cuando: 'Este mes', impacto: `${G.pct(pct('cuidar'), 0)} de la venta` },
            { t: `Decidir el futuro de ${cu.revisar.map(m => m.nombre).join(' y ')}`, d: 'Reposicionar con una presentación nueva o recortar referencias de baja rotación.', quien: 'Comité de marcas', cuando: 'Próximo comité', impacto: `${G.mill(suma(cu.revisar.map(m => m.ventas)))} al mes` },
          ] },
        ].filter(Boolean) },
      ],
    };
  };
})();
