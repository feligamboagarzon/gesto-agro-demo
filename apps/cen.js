//# allFunctionsCalledOnLoad
// Comercial · Órdenes de cadenas.
// Órdenes de compra que llegan por CEN de Carvajal (EDI, mensaje ORDERS EANCOM D96A) desde D1, Olímpica, CebaPets y
// Agrocampo. Tablero por etapa con transiciones animadas, la orden como documento EDI con fotos y stock por línea,
// y los flujos "Crear pedido en SAP" y "Pedir cita en CEDI".
// Usa Gesto.comercial (productos, precios por canal, fotos), que define apps/flota.js.
(() => {
  'use strict';
  const G = window.Gesto;

  const ETAPAS = ['Nueva', 'Validada', 'Pedido en SAP', 'Cita en CEDI', 'Despachada'];
  const ETAPAS_COL = ['Nuevas', 'Validadas', 'Pedido en SAP', 'Cita en CEDI', 'Despachadas'];
  const d = (mes, dia, h, m) => new Date(2026, mes, dia, h, m).getTime(); // 9 = octubre, 10 = noviembre
  const ean = base => { const s = [...base].reduce((a, c, i) => a + +c * (i % 2 ? 3 : 1), 0); return base + (10 - s % 10) % 10; };

  // Cadenas y tiendas con canal confirmado (docs/investigacion-gesto-agro.md). Razón social solo donde es pública.
  // Los GLN, listas de precios, CEDI y responsables de cuenta son INVENTADOS para la demo. ruta = trayecto de vendor/flota.js;
  // destino = clave de Gesto.ciudades para los despachos que se crean al soltar una orden en "Despachadas".
  const CADENAS = {
    D1: { razon: 'Koba Colombia S.A.S. (D1)', canal: 'Cadena', gln: ean('770999810000'), cedi: 'CEDI Funza', lugar: 'Funza, Cundinamarca', glnCedi: ean('770999810012'), lista: 'Lista 12, D1 marca propia', responsable: 'Paola Rincón', muelles: 6, ruta: 'd1funza', ciudad: 'Funza', depto: 'Cundinamarca', local: true, destino: 'bogota' },
    'Olímpica': { razon: 'Supertiendas y Droguerías Olímpica S.A.', canal: 'Cadena', gln: ean('770999820000'), cedi: 'CEDI Barranquilla', lugar: 'Barranquilla, Atlántico', glnCedi: ean('770999820017'), lista: 'Lista 14, Olímpica marca propia', responsable: 'Paola Rincón', muelles: 8, ruta: 'olimpica', ciudad: 'Barranquilla', depto: 'Atlántico', local: false, destino: 'barranquilla' },
    CebaPets: { razon: 'CebaPets', canal: 'Tienda especializada', gln: ean('770999830000'), cedi: 'CD Bogotá', lugar: 'Bogotá, Montevideo', glnCedi: ean('770999830016'), lista: 'Lista 8, CebaPets', responsable: 'Camilo Vargas', muelles: 3, ruta: 'cebapets', ciudad: 'Bogotá', depto: 'Bogotá', local: true, destino: 'bogota' },
    Agrocampo: { razon: 'Agrocampo', canal: 'Tienda especializada', gln: ean('770999840000'), cedi: 'CEDI Fontibón', lugar: 'Bogotá', glnCedi: ean('770999840015'), lista: 'Lista 9, Agrocampo', responsable: 'Camilo Vargas', muelles: 4, ruta: 'cebapets', ciudad: 'Bogotá', depto: 'Bogotá', local: true, destino: 'bogota' },
  };
  // Comprador sin ficha: su orden se ve en el tablero, pero no se procesa (no tiene lista de precios ni CEDI). Ver reparos().
  const asegurarCadena = c => { CADENAS[c] ??= { sinFicha: true, razon: c, canal: 'Cadena', gln: 'sin registrar', cedi: 'CEDI sin registrar', lugar: '', glnCedi: '', lista: 'lista sin asignar', responsable: 'Comercial', muelles: 1, ruta: '', ciudad: '', depto: '', local: true, destino: 'bogota' }; };
  const GLN_GESTO = ean('770880800000'); // el prefijo 7708808 es el de sus códigos de barras (Tommy Dog 7708808596468)
  const EAN_REAL = { 'TOMD-ADU-15': '7708808596468', 'TOMD-ADU-25': '7708808596000' };
  // El EAN depende del código, no del puesto en G.productos: una referencia nueva se agrega AL FINAL de esta lista.
  const REF_EAN = 'BRFC-VSEN-15 BRFC-VSEN-3 BRFC-VURI-3 BRFC-WKIT-3 BRFC-WADU-3 BRFC-PCAS-10 BRFD-WADU-4 BRFD-WPUP-4 BRFD-PRGR-20 TOMC-ADU-7 TOMC-CAS-15 TOMD-ADU-15 TOMD-ADU-25 MICH-ADU-8 MICH-SACH-4 MICH-TOFU-25 FOFI-MAN-10 KING-CAF-45 GATI-45 CANL-SA-18 MOUS-POL-415 ARTU-CAR-1230 PREM-HUE-400'.split(' ');
  const numRef = sku => { const i = REF_EAN.indexOf(sku); return i >= 0 ? 59000 + i * 37 : 60000 + [...sku].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 39999, 7); };
  const eanDe = p => EAN_REAL[p.sku] || (p.ean ? ean(p.ean.slice(0, 12)) : ean('7708808' + numRef(p.sku)));

  // Órdenes semilla. lineas: [sku, cantidad, precioOC opcional (si difiere de la lista en SAP)].
  // ev: hora de cada evento EDI o de SAP ya ocurrido (ORDRSP = pedido creado y confirmado, CITA = cita pedida,
  // DESADV = despacho, RECADV = recibo en el CEDI, INVOIC = factura). Los que ocurren en la demo se registran con el
  // reloj compartido (Gesto.comercial.ahora).
  const ORDENES = [
    { id: 'CP-26-11873', cadena: 'CebaPets', recibida: d(10, 2, 7, 48), entrega: d(10, 5, 8, 0), etapa: 0, ev: {},
      lineas: [['BRFC-VSEN-3', 120], ['BRFC-VURI-3', 60], ['BRFC-WADU-3', 150], ['BRFD-WADU-4', 90], ['TOMC-CAS-15', 40], ['CANL-SA-18', 30], ['MOUS-POL-415', 480]] },
    { id: '4500913390', cadena: 'D1', recibida: d(10, 2, 7, 2), entrega: d(10, 6, 6, 0), etapa: 0, ev: {},
      lineas: [['MPD1-ARE-45', 2400], ['MPD1-GAT-1', 1800], ['MPD1-PER-2', 1200]] },
    { id: '0098817', cadena: 'Agrocampo', recibida: d(10, 2, 6, 40), entrega: d(10, 4, 7, 0), etapa: 0, ev: {},
      lineas: [['BRFC-PCAS-10', 160], ['BRFC-WKIT-3', 120, 82900], ['BRFC-VSEN-15', 80], ['FOFI-MAN-10', 300], ['KING-CAF-45', 400]] },
    { id: '99812440', cadena: 'Olímpica', recibida: d(9, 31, 17, 25), entrega: d(10, 9, 6, 0), etapa: 1, ev: {},
      lineas: [['MPOL-ARE-10', 1200], ['MPOL-GAT-3', 1400], ['MPOL-PER-8', 700]] },
    { id: '0098790', cadena: 'Agrocampo', recibida: d(9, 31, 15, 10), entrega: d(10, 5, 7, 0), etapa: 1, ev: {},
      lineas: [['TOMD-ADU-15', 200], ['TOMC-ADU-7', 120], ['MICH-TOFU-25', 300], ['PREM-HUE-400', 400]] },
    { id: 'CP-26-11850', cadena: 'CebaPets', recibida: d(10, 1, 11, 2), entrega: d(10, 3, 8, 0), etapa: 2, pedido: 45231, ev: { ORDRSP: d(10, 1, 11, 40) },
      lineas: [['BRFC-WKIT-3', 80], ['MICH-ADU-8', 60], ['FOFI-MAN-10', 200], ['MICH-SACH-4', 1200]] },
    { id: '4500912876', cadena: 'D1', recibida: d(9, 30, 9, 15), entrega: d(10, 5, 6, 0), etapa: 2, pedido: 45226, ev: { ORDRSP: d(9, 30, 10, 2) },
      lineas: [['MPD1-ARE-45', 2400], ['MPD1-GAT-1', 1800], ['MPD1-PER-2', 1200]] },
    { id: '99812301', cadena: 'Olímpica', recibida: d(9, 29, 16, 5), entrega: d(10, 3, 6, 0), etapa: 3, pedido: 45210, cita: { t: d(10, 3, 6, 0), muelle: 5, n: 88197 }, envio: 'olimpica',
      ev: { ORDRSP: d(9, 29, 17, 1), CITA: d(9, 29, 17, 30) },
      lineas: [['MPOL-ARE-10', 1400], ['MPOL-GAT-3', 1600], ['MPOL-PER-8', 900]] },
    { id: '0098755', cadena: 'Agrocampo', recibida: d(9, 29, 10, 30), entrega: d(10, 4, 7, 30), etapa: 3, pedido: 45214, cita: { t: d(10, 4, 7, 30), muelle: 2, n: 88201 },
      ev: { ORDRSP: d(9, 29, 11, 12), CITA: d(9, 29, 11, 40) },
      lineas: [['BRFD-WPUP-4', 60], ['BRFD-PRGR-20', 30], ['GATI-45', 500], ['ARTU-CAR-1230', 240]] },
    { id: '4500912345', cadena: 'D1', recibida: d(9, 28, 8, 20), entrega: d(10, 2, 12, 0), etapa: 4, pedido: 45207, cita: { t: d(10, 2, 12, 0), muelle: 4, n: 88176 }, envio: 'd1funza',
      ev: { ORDRSP: d(9, 28, 9, 4), CITA: d(9, 28, 9, 30) },
      lineas: [['MPD1-ARE-45', 2400], ['MPD1-GAT-1', 1800], ['MPD1-PER-2', 1200]] },
    { id: 'CP-26-11822', cadena: 'CebaPets', recibida: d(9, 28, 14, 40), entrega: d(10, 2, 10, 0), etapa: 4, pedido: 45205, cita: { t: d(10, 2, 10, 0), muelle: 1, n: 88180 }, envio: 'cebapets',
      ev: { ORDRSP: d(9, 28, 15, 2), CITA: d(9, 28, 15, 20) },
      lineas: [['BRFC-VSEN-15', 60], ['BRFC-WADU-3', 80], ['BRFD-WADU-4', 60], ['CANL-SA-18', 20], ['MOUS-POL-415', 480]] },
    { id: '99811987', cadena: 'Olímpica', recibida: d(9, 22, 9, 10), entrega: d(9, 27, 6, 0), etapa: 4, pedido: 45192, cita: { t: d(9, 27, 6, 0), muelle: 3, n: 88142 }, factura: 'FE-88231',
      ev: { ORDRSP: d(9, 22, 10, 0), CITA: d(9, 22, 10, 30), DESADV: d(9, 26, 10, 0), RECADV: d(9, 27, 6, 10), INVOIC: d(9, 27, 8, 0) },
      lineas: [['MPOL-ARE-10', 1000], ['MPOL-GAT-3', 1200], ['MPOL-PER-8', 600]] },
  ];
  // Orden que llega por CEN mientras se mira el tablero (una vez por sesión).
  const ENTRANTE = { id: '4500913412', cadena: 'D1', entrega: d(10, 7, 6, 0), etapa: 0, ev: {},
    lineas: [['MPD1-ARE-45', 1200], ['MPD1-GAT-1', 600]] };
  // "Simular orden nueva": las cadenas se turnan y cada orden sale de una semilla fija (la demo se repite igual).
  const SIM_CADENAS = ['CebaPets', 'Olímpica', 'Agrocampo', 'D1'];
  const SIM_ID = { D1: n => '45009134' + (20 + n), 'Olímpica': n => '998125' + String(10 + n).padStart(2, '0'), CebaPets: n => 'CP-26-119' + String(10 + n).padStart(2, '0'), Agrocampo: n => '00988' + String(30 + n).padStart(2, '0') };
  // Qué hace Gesto en cada etapa al soltar una orden más adelante en el tablero.
  const PASO_TXT = ['', 'valida precios y stock', 'crea el pedido en SAP', 'pide la cita', 'despacha'];
  const enLista = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1];

  // Horarios de cita de cada CEDI (ocupados inventados, deterministas).
  const HORAS_CITA = [[6, 0], [7, 30], [9, 0], [10, 30], [13, 0], [14, 30]];
  const ALISTAR_H = 2; // horas para alistar y cargar antes de salir de Cota
  // Camiones disponibles para despachos nuevos (placas inventadas).
  const FLOTA_LIBRE = [['TKR 318', 'Nelson Garzón'], ['SPV 552', 'Jairo Quintero'], ['WMN 704', 'Rubén Darío Salas'], ['SZE 129', 'Mauricio Pardo'], ['TJX 863', 'Alexánder Rojas']];

  // =====================================================================================================
  G.estilo('cen', `
    .cn{height:100%;min-height:600px;display:grid;grid-template-rows:auto minmax(0,1fr);gap:14px}
    .cn-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr)) minmax(0,1.35fr);gap:12px}
    .cn-kpis .kpi{padding:12px 16px}
    .cn-kpis .kpi-v{font-size:25px}
    .cn-cen{background:#fff;border:1px solid var(--linea);border-radius:var(--radio);padding:12px 16px;display:grid;gap:5px;align-content:start;min-width:0}
    .cn-cen-t{display:flex;align-items:center;gap:8px;font-size:12.5px;color:var(--tinta-2)}
    .cn-feed{list-style:none;margin:0;padding:0;display:grid;gap:3px;font-size:12px;font-variant-numeric:tabular-nums}
    .cn-feed li{display:grid;grid-template-columns:40px 64px 1fr;gap:6px;white-space:nowrap;color:var(--tinta-2);overflow:hidden}
    .cn-feed li b{font-weight:600;color:var(--tinta)}
    .cn-feed li span:last-child{overflow:hidden;text-overflow:ellipsis}
    .cn-feed li.llega{animation:cn-llega .6s ease-out}
    @keyframes cn-llega{from{opacity:0;transform:translateY(-6px)}}
    .cn-cuerpo{display:grid;grid-template-columns:minmax(0,1fr) clamp(500px,44cqi,700px);gap:14px;min-height:0}

    /* tablero */
    .cn-tablero{display:flex;flex-direction:column;min-height:0;padding:16px 16px 12px}
    .cn-tablero .panel-cab{margin-bottom:12px}
    .cn-tablero .segm button{padding:5px 10px!important;font-size:12.5px}
    .cn-cols{flex:1;min-height:0;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px}
    .cn-col{display:flex;flex-direction:column;min-height:0;background:var(--hundido);border-radius:12px;border:1px solid var(--linea)}
    .cn-col header{padding:10px 10px 8px;display:grid;gap:1px}
    .cn-col header b{font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .cn-col header small{font-size:11.5px;color:var(--tinta-3);font-variant-numeric:tabular-nums;display:flex;justify-content:space-between;gap:6px;white-space:nowrap}
    .cn-col header small span:last-child{color:var(--tinta-2);font-weight:600}
    .cn-lista{flex:1;min-height:0;overflow:auto;padding:2px 6px 8px;display:flex;flex-direction:column;gap:6px;list-style:none;margin:0}
    .cn-item{position:relative;display:block}
    .cn-card{width:100%}
    .cn-card-m.mal{color:var(--mal-t);font-weight:600}
    .cn-cab-der{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
    .cn-reiniciar{font-size:12px;color:var(--tinta-2)!important;padding:6px 8px!important;border-radius:8px}
    .cn-reiniciar:hover{background:var(--panel-2)!important;color:var(--tinta)!important}
    .cn-traza{display:flex;flex-wrap:wrap;align-items:center;gap:4px 2px;font-size:12px;font-variant-numeric:tabular-nums;margin-top:-6px}
    .cn-traza span{padding:3px 8px;border-radius:7px;background:var(--panel-2);color:var(--tinta-2);white-space:nowrap}
    .cn-traza span b{font-weight:600;color:var(--tinta)}
    .cn-traza i{font-style:normal;color:var(--tinta-3);padding:0 2px}
    .cn-traza button{color:var(--verde)!important;font-weight:600;padding:3px 6px!important;text-decoration:underline;text-underline-offset:2px}
    .cn-riesgo{display:grid;grid-template-columns:auto 1fr;gap:3px 10px;padding:12px 14px;border-radius:12px;background:rgba(210,70,60,.07);border:1px solid rgba(210,70,60,.2)}
    .cn-riesgo svg{grid-row:span 2;width:18px;height:18px;color:#fff;background:var(--mal);border-radius:50%;padding:2px;margin-top:1px}
    .cn-riesgo b{font-size:13.5px;color:#9C3329}
    .cn-riesgo p{font-size:12.5px;color:var(--tinta-2)}
    .cn-aviso{display:flex;gap:8px;align-items:flex-start;font-size:12.5px;color:#7A5507;background:rgba(201,138,14,.09);border:1px solid rgba(201,138,14,.25);border-radius:10px;padding:9px 12px}
    .cn-aviso svg{flex:none;width:16px;height:16px;color:#fff;background:var(--alerta);border-radius:50%;padding:2px;margin-top:1px}
    .cn-slot.tarde{border-color:rgba(201,138,14,.5)!important}
    .cn-slot.tarde small{color:#9A6A08}
    .cn-slot.tarde.on{background:var(--alerta)!important;border-color:var(--alerta)!important}
    .cn-card{position:relative;display:grid!important;gap:3px;padding:10px 10px 9px!important;background:#fff!important;border:1px solid var(--linea)!important;border-radius:10px;box-shadow:0 1px 2px rgba(24,33,28,.04);transition:border-color .15s,box-shadow .15s;will-change:transform}
    .cn-card:hover{border-color:var(--linea-2)!important;box-shadow:0 4px 14px rgba(24,33,28,.08)}
    .cn-card.on{border-color:var(--verde)!important;box-shadow:0 0 0 1px var(--verde),0 6px 18px rgba(31,107,67,.14)}
    .cn-card-t{display:flex;align-items:center;gap:6px;min-width:0}
    .cn-card-t b{font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .cn-card-t time{margin-left:auto;font-size:11px;color:var(--tinta-3);white-space:nowrap;font-variant-numeric:tabular-nums}
    .cn-card-oc{font-size:11.5px;color:var(--tinta-2);font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .cn-card-m{font-size:11px;color:var(--tinta-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;border-top:1px solid var(--linea);padding-top:5px;margin-top:3px;font-variant-numeric:tabular-nums}
    .cn-card-v{display:flex;align-items:center;justify-content:space-between;gap:6px;margin-top:3px}
    .cn-card-v b{font-size:14px;font-weight:600;font-variant-numeric:tabular-nums;letter-spacing:-.01em;white-space:nowrap}
    .cn-cumple{display:inline-flex;align-items:center;gap:4px;font-size:11.5px;white-space:nowrap;font-variant-numeric:tabular-nums;color:var(--tinta-2)}
    .cn-cumple.alerta{color:#9A6A08}
    .cn-anillo{width:16px;height:16px;transform:rotate(-90deg);flex:none}
    .cn-anillo circle{fill:none;stroke-width:3.2}
    .cn-anillo .f{stroke:var(--linea)}
    .cn-anillo .v{stroke:var(--ok);stroke-linecap:round;transition:stroke-dashoffset .8s ease}
    .cn-anillo.alerta .v{stroke:var(--alerta)}
    .cn-card .cn-nueva{width:7px;height:7px;border-radius:50%;background:var(--verde);flex:none}
    .cn-card.llega{animation:cn-card-llega 1.6s ease-out}
    @keyframes cn-card-llega{0%{opacity:0;transform:translateY(-14px) scale(.97)}18%{opacity:1;transform:none;box-shadow:0 0 0 3px rgba(31,107,67,.35)}100%{box-shadow:0 1px 2px rgba(24,33,28,.04)}}
    .cn-card.trabajando::after{content:'';position:absolute;left:10px;right:10px;bottom:0;height:2px;border-radius:2px;background:linear-gradient(90deg,transparent,var(--verde),transparent);background-size:50% 100%;background-repeat:no-repeat;animation:cn-barrido 1.1s linear infinite}
    @keyframes cn-barrido{from{background-position:-50% 0}to{background-position:150% 0}}
    .cn-vacia{font-size:12px;color:var(--tinta-3);padding:8px 4px;text-align:center}

    /* arrastrar y soltar */
    .cn-tit{min-width:0}
    .cn-tit small{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--tinta-3);margin-top:2px}
    .cn-tit small svg{width:14px;height:14px;flex:none;color:var(--verde)}
    .cn-simular{display:inline-flex!important;align-items:center;gap:6px;font-size:12.5px;font-weight:600;color:var(--verde)!important;border:1px solid rgba(31,107,67,.35)!important;background:var(--verde-suave)!important;padding:6px 11px!important;border-radius:9px;white-space:nowrap;transition:background .15s}
    .cn-simular:hover{background:var(--verde-claro)!important}
    .cn-simular svg{width:15px;height:15px}
    .cn-card{cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none}
    .cn-card::before{content:'';position:absolute;left:3px;top:50%;width:4px;height:16px;margin-top:-8px;background:radial-gradient(circle,var(--tinta-3) 1px,transparent 1.4px) 0 0/4px 4px;opacity:0;transition:opacity .15s}
    .cn-card:hover::before{opacity:.6}
    .cn-item.cn-hueco .cn-card{opacity:.35;border-style:dashed!important;box-shadow:none}
    .cn-item.cn-hueco .cn-card::before{opacity:0}
    .app .cn-fantasma{position:fixed;z-index:70;margin:0;pointer-events:none;border-color:var(--verde)!important;box-shadow:0 22px 44px rgba(24,33,28,.22),0 0 0 1px var(--verde)!important;will-change:transform}
    .cn-arrastrando,.cn-arrastrando *{cursor:grabbing!important}
    .cn-col{position:relative;transition:background .15s,border-color .15s,box-shadow .15s,opacity .2s}
    .cn-arrastrando .cn-col.cn-va{border-style:dashed;border-color:rgba(31,107,67,.5)}
    .cn-arrastrando .cn-col.cn-no{opacity:.5}
    .cn-col.cn-sobre.cn-va{background:var(--verde-suave);border-color:var(--verde);box-shadow:inset 0 0 0 1px var(--verde)}
    .cn-col.cn-sobre.cn-no{opacity:.85;background:rgba(210,70,60,.05);border-color:rgba(210,70,60,.45)}
    .cn-col[data-pista]::after{content:attr(data-pista);position:absolute;z-index:4;left:8px;right:8px;bottom:8px;padding:7px 9px;border-radius:9px;font-size:11.5px;line-height:1.3;text-align:center;background:var(--verde);color:#fff;font-weight:600;box-shadow:var(--sombra-alta);pointer-events:none;animation:cn-entra .2s ease-out}
    .cn-col.cn-no[data-pista]::after{background:var(--mal-t)}
    .cn-item.aterriza .cn-card{animation:cn-aterriza .55s cubic-bezier(.2,1.5,.4,1)}
    @keyframes cn-aterriza{0%{transform:scale(1.07);box-shadow:0 0 0 4px rgba(31,107,67,.3)}100%{transform:none}}
    .cn-item.sacude{animation:cn-sacude .42s}
    @keyframes cn-sacude{20%,60%{transform:translateX(-6px)}40%,80%{transform:translateX(6px)}}
    .app .cn-edi-vuela{position:fixed;z-index:75;left:0;top:0;display:flex;align-items:center;gap:7px;padding:7px 11px 7px 9px;border-radius:10px;background:#fff;border:1px solid rgba(31,107,67,.4);box-shadow:0 14px 34px rgba(24,33,28,.22);font:600 12px/1 var(--fuente);color:var(--verde);pointer-events:none;white-space:nowrap}
    .cn-edi-vuela svg{width:18px;height:18px}
    .cn-edi-vuela small{font-weight:500;color:var(--tinta-2)}
    .cn-col.recibe{animation:cn-recibe 1.1s ease-out}
    @keyframes cn-recibe{0%{box-shadow:0 0 0 0 rgba(31,107,67,.45)}35%{box-shadow:0 0 0 5px rgba(31,107,67,.2);border-color:var(--verde)}100%{box-shadow:0 0 0 0 rgba(31,107,67,0)}}
    .cn-kpis .kpi.pulsa .kpi-v{animation:cn-pulsa .7s cubic-bezier(.2,1.4,.4,1)}
    @keyframes cn-pulsa{0%{transform:scale(1.25);color:var(--verde)}100%{transform:none}}
    .cn-kpis .kpi-v{transform-origin:left center}
    .cn-toast{display:flex;align-items:center;gap:10px}
    .cn-toast a{color:#A7E3BF;font-weight:600;text-decoration:underline;text-underline-offset:2px;white-space:nowrap}

    /* documento */
    .cn-doc{position:relative;display:flex;flex-direction:column;min-height:0;background:#fff;border:1px solid var(--linea);border-radius:var(--radio);box-shadow:var(--sombra);overflow:hidden}
    .cn-doc-barra{display:flex;align-items:center;gap:10px;padding:10px 14px 10px 20px;border-bottom:1px solid var(--linea);background:var(--hundido)}
    .cn-doc-barra .cn-via{font-size:12px;color:var(--tinta-2);display:flex;align-items:center;gap:7px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .cn-doc-barra .segm{margin-left:auto}
    .cn-doc-barra .segm button{padding:4px 10px!important;font-size:12px;white-space:nowrap}
    .cn-papel{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain}
    .cn-papel-in{padding:20px 22px 18px;display:grid;gap:16px}
    .cn-papel-in.entra{animation:cn-entra .35s ease-out}
    @keyframes cn-entra{from{opacity:0;transform:translateY(8px)}}
    .cn-enc{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;position:relative}
    .cn-enc-l{font-size:12px;color:var(--tinta-2)}
    .cn-enc h2{font-size:26px;letter-spacing:-.025em;font-variant-numeric:tabular-nums;line-height:1.1;margin-top:2px}
    .cn-enc p{font-size:12.5px;color:var(--tinta-2);margin-top:3px}
    .cn-sello{flex:none;border:2px solid var(--verde);color:var(--verde);border-radius:10px;padding:6px 12px;transform:rotate(-4deg);text-align:center;display:grid;line-height:1.2;margin-top:2px;background:rgba(255,255,255,.9)}
    .cn-sello small{font-size:10.5px;font-weight:500}
    .cn-sello b{font-size:17px;font-variant-numeric:tabular-nums;letter-spacing:-.01em}
    .cn-sello.estampa{animation:cn-estampa .55s cubic-bezier(.2,1.6,.4,1)}
    @keyframes cn-estampa{0%{opacity:0;transform:rotate(-12deg) scale(1.9)}60%{opacity:1}100%{transform:rotate(-4deg) scale(1)}}
    .cn-partes{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));border-block:1px solid var(--linea)}
    .cn-partes div{padding:10px 12px 10px 0;display:grid;gap:1px;min-width:0;font-size:12.5px;align-content:start}
    .cn-partes div+div{padding-left:12px;border-left:1px solid var(--linea)}
    .cn-partes span{font-size:11px;color:var(--tinta-3)}
    .cn-partes b{font-weight:600;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .cn-partes small{font-size:11.5px;color:var(--tinta-2);font-variant-numeric:tabular-nums;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .cn-lineas{width:100%;border-collapse:collapse}
    .cn-lineas th{font-size:11.5px;font-weight:500;color:var(--tinta-3);text-align:left;padding:0 6px 7px;border-bottom:1px solid var(--linea-2);white-space:nowrap}
    .cn-lineas th.der,.cn-lineas td.der{text-align:right}
    .cn-lineas td{padding:9px 6px;border-bottom:1px solid var(--linea);vertical-align:middle;font-size:13px;font-variant-numeric:tabular-nums}
    .cn-lineas tr.revisando td{background:var(--verde-suave);transition:background .3s}
    .cn-prod{display:flex;align-items:center;gap:10px;min-width:0}
    .cn-foto{width:44px;height:44px}
    .cn-prod b{display:block;font-size:13px;font-weight:600;line-height:1.25}
    .cn-prod small{display:block;font-size:11px;color:var(--tinta-3);font-variant-numeric:tabular-nums}
    .cn-lineas{table-layout:fixed}
    .cn-papel-in{min-width:0}
    .cn-precio{display:grid;justify-items:end;gap:1px;white-space:nowrap}
    .cn-precio small{font-size:11px;color:var(--tinta-3);display:inline-flex;align-items:center;gap:4px}
    .cn-precio small.ok{color:#23794A}
    .cn-precio small.alerta{color:#9A6A08}
    .cn-precio small svg{width:12px;height:12px}
    .cn-stock{display:grid;gap:4px}
    .cn-stock .pista{height:6px;border-radius:3px;background:var(--panel-2);overflow:hidden;position:relative}
    .cn-stock .pista i{position:absolute;inset:0 auto 0 0;background:var(--ok);border-radius:3px;width:0;transition:width .7s cubic-bezier(.2,.8,.2,1)}
    .cn-stock.parcial .pista i{background:var(--alerta)}
    .cn-stock small{font-size:11px;color:var(--tinta-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .cn-stock.parcial small{color:#9A6A08}
    .cn-confirma{font-weight:600;display:grid;justify-items:end;line-height:1.25}
    .cn-confirma small{font-weight:400;font-size:11px;color:var(--tinta-3)}
    .cn-lineas th:nth-child(2),.cn-lineas td:nth-child(2){width:104px}
    .cn-lineas th:nth-child(3),.cn-lineas td:nth-child(3){width:118px}
    .cn-lineas th:nth-child(4),.cn-lineas td:nth-child(4){width:66px}
    .cn-lineas th:first-child,.cn-lineas td:first-child{padding-left:0}
    .cn-lineas th:last-child,.cn-lineas td:last-child{padding-right:0}
    .cn-confirma.parcial{color:#9A6A08}
    .cn-confirma.parcial small{color:#9A6A08}
    .cn-tot{display:grid;grid-template-columns:auto 1fr;gap:18px;align-items:center;padding:14px 16px;border-radius:12px;background:var(--hundido);border:1px solid var(--linea)}
    .cn-gauge{position:relative;width:84px;height:84px}
    .cn-gauge svg{width:84px;height:84px;transform:rotate(-90deg)}
    .cn-gauge circle{fill:none;stroke-width:8}
    .cn-gauge .f{stroke:#E6EAE6}
    .cn-gauge .v{stroke:var(--ok);stroke-linecap:round;transition:stroke-dashoffset 1s cubic-bezier(.2,.8,.2,1)}
    .cn-gauge.alerta .v{stroke:var(--alerta)}
    .cn-gauge b{position:absolute;inset:0;display:grid;place-items:center;font-size:19px;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
    .cn-tot-d{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
    .cn-tot-d div{display:grid;gap:1px}
    .cn-tot-d span{font-size:11.5px;color:var(--tinta-2)}
    .cn-tot-d b{font-size:17px;font-variant-numeric:tabular-nums;letter-spacing:-.01em}
    .cn-tot-d p{grid-column:1/-1;font-size:12px;color:var(--tinta-2)}
    .cn-nota{font-size:11.5px;color:var(--tinta-3);margin-top:-8px}
    .cn-sec{font-size:13px;font-weight:600;margin-bottom:8px}
    .cn-msjs{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:6px}
    .cn-msjs li{border:1px solid var(--linea);border-radius:10px;padding:7px 9px;display:grid;gap:1px;font-size:11px;color:var(--tinta-3);min-width:0}
    .cn-msjs li b{font-size:12px;color:var(--tinta-2);font-weight:600;display:flex;align-items:center;gap:5px}
    .cn-msjs li b i{font-style:normal;font-weight:400}
    .cn-msjs li.hecho{background:var(--verde-suave);border-color:rgba(31,107,67,.2);color:var(--tinta-2)}
    .cn-msjs li.hecho b{color:var(--verde)}
    .cn-msjs li span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .cn-flujo{border:1px solid var(--linea);border-radius:12px;padding:6px 14px;display:grid}
    .cn-paso{display:grid;grid-template-columns:22px 1fr;gap:2px 10px;padding:8px 0;align-items:start}
    .cn-paso+.cn-paso{border-top:1px solid var(--linea)}
    .cn-paso-i{width:20px;height:20px;border-radius:50%;display:grid;place-items:center;margin-top:1px;color:var(--tinta-3);box-shadow:inset 0 0 0 1.5px var(--linea-2)}
    .cn-paso-i svg{width:12px;height:12px}
    .cn-paso.ok .cn-paso-i{background:var(--verde);color:#fff;box-shadow:none}
    .cn-paso.alerta .cn-paso-i{background:var(--alerta);color:#fff;box-shadow:none}
    .cn-paso.va .cn-paso-i{box-shadow:none;color:var(--verde)}
    .cn-paso b{font-size:13px;font-weight:600}
    .cn-paso p{grid-column:2;font-size:12px;color:var(--tinta-2)}
    .cn-paso.pend b{color:var(--tinta-3);font-weight:500}
    .cn-citas{display:grid;gap:10px}
    .cn-dias{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
    .cn-dia{display:grid;gap:5px;align-content:start}
    .cn-dia>span{font-size:12px;font-weight:600}
    .cn-slot{padding:6px 8px!important;border-radius:8px;border:1px solid var(--linea-2)!important;font-size:12.5px;font-variant-numeric:tabular-nums;display:flex!important;justify-content:space-between;gap:6px;background:#fff!important}
    .cn-slot small{font-size:10.5px;color:var(--tinta-3)}
    .cn-slot:hover:not(:disabled){border-color:var(--verde)!important}
    .cn-slot:disabled{background:var(--panel-2)!important;color:var(--tinta-3)!important;cursor:not-allowed;border-color:transparent!important;opacity:.75}
    .cn-slot.on{background:var(--verde)!important;color:#fff!important;border-color:var(--verde)!important}
    .cn-slot.on small{color:rgba(255,255,255,.8)}
    .cn-pie{display:flex;align-items:center;gap:10px;padding:12px 20px;border-top:1px solid var(--linea);background:#fff}
    .cn-pie p{font-size:12px;color:var(--tinta-2);flex:1;min-width:0}
    .cn-fase{display:inline-block;max-width:100%;margin-bottom:4px;font-size:10.5px;line-height:1.35;color:var(--tinta-3);border:1px dashed var(--linea-2);border-radius:8px;padding:1px 8px}
    .cn-pie .btn{white-space:nowrap}
    .cn-pie .btn:disabled{opacity:.6;cursor:progress}
    .cn-edi{margin:0;padding:16px 22px;display:grid;font:12.5px/1.5 ui-monospace,'Cascadia Mono',Consolas,monospace;color:var(--tinta-2)}
    .cn-edi div{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:14px;padding:3px 0;border-bottom:1px dashed var(--linea)}
    .cn-edi code{font:inherit;word-break:break-all}
    .cn-edi .seg{color:var(--verde);font-weight:600}
    .cn-edi .sep{color:var(--tinta-3)}
    .cn-edi .com{color:var(--tinta-3);font-family:var(--fuente);font-size:12px;white-space:nowrap;text-align:right}
    .cn-edi div.lin{margin-top:6px}

    @container (max-width:1340px){.cn-partes{grid-template-columns:repeat(2,minmax(0,1fr))}.cn-partes div:nth-child(3){border-left:0;padding-left:0}.cn-partes div:nth-child(n+3){border-top:1px solid var(--linea)}.cn-kpis{grid-template-columns:repeat(4,minmax(0,1fr))}.cn-cen{display:none}.cn-cuerpo{grid-template-columns:minmax(0,1fr) 470px}.cn-cols{gap:6px}.cn-lista{padding:2px 4px 8px}.cn-card{padding:9px 8px 8px!important}.cn-card-v b{font-size:13px}.cn-cumple{font-size:11px;gap:3px}.cn-cumple .cn-anillo{width:13px;height:13px}.cn-lineas td:nth-child(2),.cn-lineas th:nth-child(2){width:92px}.cn-lineas td:nth-child(3),.cn-lineas th:nth-child(3){width:100px}.cn-card-t time{display:none}.cn-msjs{grid-template-columns:repeat(3,minmax(0,1fr))}}
    @container (max-width:1100px){.cn-cuerpo{grid-template-columns:1fr;grid-template-rows:auto auto}.cn{height:auto}.cn-cols{min-height:360px}.cn-doc{min-height:600px}}
    /* tablero y documento en el teléfono: las etapas se recorren hacia los lados y cada línea pone el precio debajo del producto */
    @container (max-width:760px){.cn-cuerpo{grid-template-columns:minmax(0,1fr)}.cn-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.cn-tablero .panel-cab{flex-wrap:wrap}.cn-tablero .segm{flex-wrap:wrap}.cn-cols{grid-template-columns:repeat(5,minmax(158px,1fr));overflow-x:auto;padding-bottom:6px}.cn-lista{max-height:420px}.cn-card{touch-action:pan-y}
      .cn-papel-in{padding:16px 14px}.cn-enc{flex-wrap:wrap}.cn-doc-barra{flex-wrap:wrap}.cn-lineas,.cn-lineas :is(thead,tbody){display:block}.cn-lineas tr{display:grid;grid-template-columns:1fr 1.2fr .8fr;gap:6px 12px;padding:10px 0;border-bottom:1px solid var(--linea)}.cn-lineas :is(th,td):nth-child(n){width:auto;min-width:0;padding:0;border:0}.cn-lineas :is(th,td):first-child{grid-column:1/-1}.cn-lineas :is(th,td):nth-child(2){text-align:left}.cn-precio{justify-items:start}
      .cn-tot{grid-template-columns:minmax(0,1fr)}.cn-msjs{grid-template-columns:repeat(2,minmax(0,1fr))}.cn-pie{flex-wrap:wrap}.cn-pie p{flex-basis:100%}.cn-edi div{grid-template-columns:minmax(0,1fr)}.cn-edi .com{white-space:normal;text-align:left}}
    @media (prefers-reduced-motion:reduce){.cn-card.trabajando::after{animation:none}.cn-edi-vuela{display:none}}
  `);

  const IC = {
    ok: '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="m2.5 6.3 2.2 2.2 4.8-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    alerta: '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 2.5v4.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="6" cy="9.2" r="1" fill="currentColor"/></svg>',
    entra: '←', sale: '→',
  };

  // =====================================================================================================
  // Estado de la sesión (vive en Gesto.comercial.sesion().cen: cambiar de pestaña no lo borra)
  // =====================================================================================================
  const nuevaLinea = (o, [sku, q, poc]) => ({ sku: G.skuVigente(sku), q, poc: poc ?? null, conf: o.etapa >= 2 ? q : null, desp: o.etapa >= 4 ? q : null });
  const crearEstado = () => ({
    ordenes: ORDENES.map(o => ({ ...o, ev: { ...o.ev }, cita: o.cita && { ...o.cita }, lineas: o.lineas.map(l => nuevaLinea(o, l)) })),
    siguientePedido: 45238, siguienteCita: 88214, siguienteFactura: 88240, camiones: 0, simuladas: 0,
    entrante: false, sel: 'CP-26-11873', filtro: 'Todas', pasos: {},
    feed: [
      { t: d(10, 2, 7, 48), tipo: 'ORDERS', txt: 'CebaPets, OC CP-26-11873' },
      { t: d(10, 2, 7, 2), tipo: 'ORDERS', txt: 'D1, OC 4500913390' },
      { t: d(10, 2, 6, 40), tipo: 'ORDERS', txt: 'Agrocampo, OC 0098817' },
    ],
  });
  const estado = () => { const S = G.comercial.sesion(); return S.cen || (S.cen = crearEstado()); };
  // La orden viene de afuera. Por qué no sirve una línea ('' = sirve): el tablero la muestra, pero no se procesa ni se suma.
  const malaLinea = l => !G.comercial.producto(l.sku) ? 'no está en el catálogo' : !(Number.isInteger(l.q) && l.q > 0) ? `trae una cantidad que no sirve (${l.q})` : l.poc != null && !(l.poc !== '' && l.poc >= 0) ? `trae un precio que no sirve (${l.poc})` : '';
  // Vista de solo lectura de las órdenes de la sesión vigente (la usa el copiloto). Se arma en cada lectura.
  // confirmado y pendiente son null mientras no exista pedido en SAP; despachado es null hasta que sale el camión.
  if (G.comercial?.sesion) Object.defineProperty(G.comercial, 'ordenes', {
    configurable: true, enumerable: true,
    get: () => estado().ordenes.map(o => ({
      id: o.id, cadena: o.cadena, etapa: o.etapa, etapaNombre: ETAPAS[o.etapa], pedido: o.pedido ?? null,
      recibida: o.recibida, entrega: o.entrega, cita: o.cita ? { ...o.cita } : null, envio: o.envio ?? null, factura: o.factura ?? null,
      lineas: o.lineas.map(l => ({ sku: l.sku, precio: l.poc ?? null, pedido: l.q, confirmado: l.conf ?? null, despachado: l.desp ?? null, pendiente: l.conf == null ? null : l.q - l.conf, error: malaLinea(l) || null })),
    })),
  });
  // Órdenes CEN recibidas hoy (la portada lo muestra). Incluye la orden que llega durante la demo.
  if (G.comercial) G.comercial.ordenesHoy = () => estado().ordenes.filter(o => o.recibida >= d(10, 2, 0, 0)).length;
  const envioDe = o => o.envio ? G.comercial.envio(o.envio) : null;
  // Efecto de despachar: lo no confirmado queda pendiente y el stock físico baja por lo confirmado, una sola vez por pedido
  // (asentar no repite lo que ya descontó Pedidos en ruta, Andenes o la Bodega).
  const aplicarDespacho = (o, t, placa) => {
    if (o.etapa >= 4) return;
    G.inventario.asentar(o.pedido, o.lineas.map(l => ({ sku: l.sku, unidades: -(l.conf ?? 0) })), 'Despacho', `pedido ${o.pedido}`);
    o.lineas.forEach(l => { l.desp = l.conf ?? 0; });
    o.falloSap = false; o.etapa = 4; o.ev.DESADV = t; estado().feed.unshift({ t, tipo: 'DESADV', txt: `${o.cadena}, camión ${placa}` });
  };
  // Lo que pasa por el reloj sin que nadie haga clic: un camión que sale a su hora, una entrega, una factura. Corre con el
  // tablero abierto o cerrado; st.cambio le dice al tablero que hay algo nuevo por pintar.
  const sincronizar = () => {
    const st = estado(), t = G.reloj.ahora();
    st.ordenes.forEach(o => {
      const e = envioDe(o), dsp = o.despacho;
      if (e && o.etapa === 3 && t >= e.salida) {
        try { aplicarDespacho(o, e.salida, e.placa); st.cambio = true; } catch (err) { // se dice una vez, queda en la tarjeta y se reintenta cada segundo
          // El aviso espera un instante: si esto corre mientras se cambia de vista, la pantalla de ahora está por borrarse.
          if (!o.falloSap) { o.falloSap = st.cambio = true; console.error(err); setTimeout(() => o.falloSap && G.toast(`SAP no registró la salida del pedido ${o.pedido}. Gesto lo sigue intentando.`), 0); }
          return;
        }
      }
      const llega = e ? e.llegada : dsp?.llegada;
      if (o.etapa === 4 && !o.ev.RECADV && t >= llega) { o.ev.RECADV = llega; st.cambio = true; }
    });
    // Se factura en el orden de los recibos, y nunca lo que no salió.
    st.ordenes.filter(o => (envioDe(o) || o.despacho) && o.ev.RECADV && !o.ev.INVOIC && t >= o.ev.RECADV + 40 * 6e4 && o.lineas.some(l => l.desp > 0))
      .sort((a, b) => a.ev.RECADV - b.ev.RECADV).forEach(o => { o.ev.INVOIC = o.ev.RECADV + 40 * 6e4; o.factura = 'FE-' + st.siguienteFactura++; st.cambio = true; });
  };
  if (G.comercial?.sesion) G.escuchar?.('al-dia', sincronizar);

  Gesto.registrar('cen', {
    html: () => `<div class="cn">
      <div class="cn-kpis" id="cn-kpis"></div>
      <div class="cn-cuerpo">
        <section class="panel cn-tablero" aria-label="Tablero de órdenes por etapa">
          <div class="panel-cab"><div class="cn-tit"><h2 data-foco tabindex="-1" aria-level="1">Órdenes que llegan por CEN</h2>
              <small><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.5v13M1.5 8h13M8 1.5 6 3.5M8 1.5l2 2M8 14.5l-2-2M8 14.5l2-2M1.5 8l2-2M1.5 8l2 2M14.5 8l-2-2M14.5 8l-2 2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>Arrastra una orden a otra etapa: Gesto hace los pasos que faltan.</small></div>
            <div class="cn-cab-der"><div class="segm" role="group" aria-label="Filtrar por cadena" id="cn-filtro">${['Todas', 'D1', 'Olímpica', 'CebaPets', 'Agrocampo'].map(c => `<button data-f="${c}">${c}</button>`).join('')}</div>
            <button class="cn-simular" data-simular title="Hace llegar por CEN una orden de compra de prueba"><svg viewBox="0 0 16 16" aria-hidden="true"><rect x="1.5" y="3.5" width="13" height="9" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="m2 4.5 6 4.5 6-4.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>Simular orden nueva</button>
            ${G.reporte?.boton('cen', 'Generar reporte', '', 'compacto') || ''}<button class="cn-reiniciar" data-reiniciar title="Vuelve al lunes 2 nov, 11:20 y deshace lo hecho en Comercial">Reiniciar demo</button></div></div>
          <div class="cn-cols" id="cn-cols">${ETAPAS_COL.map((n, k) => `<div class="cn-col"><header><b>${n}</b><small><span data-n="${k}">0</span><span data-v="${k}"></span></small></header><ul class="cn-lista" data-etapa="${k}" aria-label="${n}"></ul></div>`).join('')}</div>
        </section>
        <section class="cn-doc" aria-label="Detalle de la orden" id="cn-doc"></section>
      </div>
    </div>`,

    montar(root, ctx) {
      if (!G.comercial?.sesion) throw new Error('faltan los datos comerciales');
      const C = G.comercial, { producto, precio, miniatura, cuando, hm, DIAS, ahora, dur } = C;
      C.fotosRotas(G.$('.cn', root));
      C.sesion().envios.forEach(C.prepararEnvio);
      const st = estado(), ordenes = st.ordenes;
      ordenes.forEach(o => asegurarCadena(o.cadena));
      // Dos cadenas pueden usar el mismo número de orden. La que llega después se distingue con el nombre de su cadena; o.oc guarda
      // el número tal como lo mandó.
      const distinguir = (o, i = ordenes.length) => { if (ordenes.slice(0, i).some(x => x.id === o.id)) { o.oc = o.id; o.id = `${o.oc} · ${o.cadena}`; } };
      ordenes.forEach((o, i) => distinguir(o, i));
      // Un flujo que quedó a medias al cambiar de pestaña no puede quedar "girando".
      Object.keys(st.pasos).forEach(k => { if (st.pasos[k].some(p => p.estado === 'va')) delete st.pasos[k]; });
      if (C.verOrden) { if (ordenes.some(o => o.id === C.verOrden)) st.sel = C.verOrden; C.verOrden = null; }
      let sel = ordenes.find(o => o.id === st.sel) || ordenes[0], vista = 'doc', ocupado = false;
      const timers = new Set();
      const espera = ms => new Promise(ok => { const t = setTimeout(() => { timers.delete(t); ok(); }, G.reducir ? Math.min(ms, 120) : ms); timers.add(t); });
      ctx.alSalir(() => timers.forEach(clearTimeout));
      const fechaCorta = ms => { const x = new Date(ms); return `${DIAS[x.getDay()]} ${G.fecha(x)}`; };

      // ---------- inventario: físico en Cota, reservado por pedidos en SAP, despachado ----------
      const stockDe = sku => G.inventario.stock(sku); // físico en Cota, compartido con Logística y Compras
      const reservado = (sku, sin) => ordenes.reduce((s, o) => s + (o !== sin && (o.etapa === 2 || o.etapa === 3) ? o.lineas.filter(l => l.sku === sku).reduce((a, l) => a + (l.conf || 0), 0) : 0), 0);
      // Todo lo que impide procesar una orden: comprador sin ficha y líneas que no sirven (malaLinea).
      const reparos = o => [...(CADENAS[o.cadena].sinFicha ? [`el comprador ${o.cadena} no está registrado`] : []), ...o.lineas.flatMap((l, i) => malaLinea(l) ? [`línea ${i + 1}, ${l.sku}: ${malaLinea(l)}`] : [])];
      const lineasDe = o => {
        const cad = CADENAS[o.cadena], usado = {}; // usado: lo que ya tomó otra línea del mismo producto en esta orden
        return o.lineas.filter(l => !malaLinea(l)).map(l => {
          const p = producto(l.sku), lista = precio(p, cad.canal), poc = +(l.poc ?? lista);
          const disp = Math.max(0, stockDe(l.sku) - reservado(l.sku, o) - (usado[l.sku] || 0));
          const conf = l.conf ?? Math.min(l.q, disp); // antes del pedido es lo que se podría confirmar hoy
          usado[l.sku] = (usado[l.sku] || 0) + conf;
          return { l, p, q: l.q, lista, poc, dif: poc !== lista, disp, conf, desp: l.desp, pend: l.q - conf };
        });
      };
      const resumen = o => {
        const ls = lineasDe(o);
        const valor = ls.reduce((s, l) => s + l.q * l.poc, 0), conf = ls.reduce((s, l) => s + l.conf * l.poc, 0);
        const pendU = ls.reduce((s, l) => s + l.pend, 0), pendV = ls.reduce((s, l) => s + l.pend * l.poc, 0);
        return { ls, valor: valor / 1e6, conf: conf / 1e6, cumple: valor ? conf / valor : ls.length && !pendU ? 1 : 0, parciales: ls.filter(l => l.pend > 0), pendU, pendV: pendV / 1e6 };
      };
      const medidor = f => { const c = 2 * Math.PI * 36; return `<svg viewBox="0 0 84 84" aria-hidden="true"><circle class="f" cx="42" cy="42" r="36"/><circle class="v" cx="42" cy="42" r="36" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${(c * (1 - f)).toFixed(1)}"/></svg>`; };
      const anillo = (f, cls = 'cn-anillo', r = 6) => { const c = 2 * Math.PI * r; return `<svg class="${cls} ${f < 0.98 ? 'alerta' : ''}" viewBox="0 0 ${2 * r + 4} ${2 * r + 4}" aria-hidden="true"><circle class="f" cx="${r + 2}" cy="${r + 2}" r="${r}"/><circle class="v" cx="${r + 2}" cy="${r + 2}" r="${r}" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${(c * (1 - f)).toFixed(2)}"/></svg>`; };

      sincronizar(); st.cambio = false;

      // Riesgo de la cita: el camión (en el andén o en ruta) llega después de la cita.
      const riesgo = o => {
        const e = envioDe(o); if (!e || !e.cita || e.retraso <= 0 || o.ev.RECADV) return null;
        const yaSalio = ahora() >= e.salida;
        const siSaleYa = ahora() + (e.llegada - e.salida), tardeYa = Math.round((siSaleYa - e.cita) / 6e4);
        return { e, yaSalio, tardeYa, txt: `El camión ${e.placa} llega ${cuando(e.llegada)}, ${dur(e.retraso)} después de la cita (${cuando(e.cita)}).`
          + (yaSalio ? ' Avísale a la cadena o pide reprogramar la cita.' : ` Para cumplir debía salir a las ${hm(e.salidaIdeal)}. Si sale ya, llega ${tardeYa > 0 ? dur(tardeYa) + ' tarde' : 'a tiempo'}.`) };
      };

      // ---------- indicadores y bandeja CEN ----------
      const kpis = G.$('#cn-kpis', root);
      const pintarKpis = (nuevoFeed = false) => {
        const hoy = ordenes.filter(o => o.recibida >= d(10, 2, 0, 0));
        const abiertas = ordenes.filter(o => o.etapa < 4).map(resumen);
        const valorHoy = hoy.reduce((s, o) => s + resumen(o).valor, 0);
        const vAb = abiertas.reduce((s, r) => s + r.valor, 0), cAb = abiertas.reduce((s, r) => s + r.conf, 0);
        const t = ahora();
        const citas = ordenes.filter(o => o.cita && o.cita.t >= t && !o.ev.RECADV).sort((a, b) => a.cita.t - b.cita.t);
        const enRiesgo = citas.filter(riesgo).length, prox = citas[0];
        const pendientes = ordenes.filter(o => o.etapa >= 2).reduce((s, o) => s + resumen(o).pendV, 0);
        kpis.innerHTML = G.kpi('Órdenes recibidas hoy', hoy.length, `${hoy.filter(o => o.etapa === 0).length} sin procesar`, hoy.some(o => o.etapa === 0) ? 'alerta' : 'ok')
          + G.kpi('Valor recibido hoy', G.mill(valorHoy), 'antes de IVA')
          + G.kpi('Cumplimiento previsto', vAb ? G.pct(cAb / vAb * 100) : '—', pendientes > 0 ? `${G.mill(pendientes)} en pendientes (backorder)` : abiertas.length ? `${G.mill(vAb - cAb)} sin stock en órdenes abiertas` : 'sin órdenes abiertas', !vAb || cAb / vAb >= 0.97 ? 'ok' : 'alerta')
          + G.kpi('Citas en CEDI por venir', citas.length, enRiesgo ? `${enRiesgo} en riesgo de llegar tarde` : prox ? `Próxima: ${prox.cadena}, ${cuando(prox.cita.t)}` : 'Sin citas', enRiesgo ? 'mal' : '')
          + `<div class="cn-cen"><span class="cn-cen-t"><i class="punto"></i>Bandeja CEN de Carvajal conectada</span>
            <ul class="cn-feed" aria-label="Últimos mensajes EDI">${st.feed.slice(0, 3).map((f, i) => `<li class="${nuevoFeed && !i ? 'llega' : ''}"><span>${hm(f.t)}</span><b>${f.tipo}</b><span>${G.esc(f.txt)}</span></li>`).join('')}</ul></div>`;
      };

      // ---------- tablero ----------
      const cols = G.$$('.cn-lista', root);
      const tarjetas = new Map(); // id → <li> con su botón
      // Mientras Gesto hace los pasos de una orden que se soltó más adelante, la tarjeta ya se ve en la etapa destino.
      const destinoVis = new Map(), progreso = new Map(); // id → etapa visible · id → texto del paso en curso
      const vis = o => destinoVis.get(o.id) ?? o.etapa;
      const metaDe = o => {
        const e = envioDe(o), r = riesgo(o);
        if (progreso.has(o.id)) return [progreso.get(o.id), ''];
        if (o.falloSap) return ['SAP no registró la salida', 'mal'];
        if (o.etapa === 0) return [`Llegó ${cuando(o.recibida).replace(/, /, ' ')}`, ''];
        if (o.etapa === 1) return [`Entrega ${fechaCorta(o.entrega)}`, ''];
        if (o.etapa === 2) return [`Pedido ${o.pedido}`, ''];
        if (o.etapa === 3) return r ? [`${dur(r.e.retraso)} tarde`, 'mal'] : e ? [`Camión sale ${cuando(e.salida).replace(/, /, ' ')}`, ''] : [`Cita ${fechaCorta(o.cita.t)} ${hm(o.cita.t)}`, ''];
        if (o.ev.INVOIC) return [`Facturada ${o.factura}`, ''];
        if (o.ev.RECADV) return [`Entregada ${cuando(o.ev.RECADV)}`, ''];
        if (e) return r ? [`En ruta · ${dur(r.e.retraso)} tarde`, 'mal'] : [`En ruta · llega ${cuando(e.llegada)}`, ''];
        if (o.despacho) return [`En ruta · llega ${cuando(o.despacho.llegada)}`, ''];
        return ['Despachada', ''];
      };
      const tarjeta = o => {
        let li = tarjetas.get(o.id);
        if (!li) { li = document.createElement('li'); li.className = 'cn-item'; li.innerHTML = `<button class="cn-card" data-oc="${G.esc(o.id)}"></button>`; tarjetas.set(o.id, li); }
        const b = li.firstElementChild, r = resumen(o), [meta, tono] = metaDe(o);
        b.innerHTML = `<span class="cn-card-t">${o.etapa === 0 ? '<i class="cn-nueva" title="Sin procesar"></i>' : ''}<b>${G.esc(o.cadena)}</b></span>
          <span class="cn-card-oc">OC ${G.esc(o.id)}</span>
          <span class="cn-card-v"><b>${G.mill(r.valor)}</b><span class="cn-cumple ${r.cumple < 0.98 ? 'alerta' : ''}">${anillo(r.cumple)}${G.pct(r.cumple * 100, 0)}</span></span>
          <span class="cn-card-m ${tono}">${meta}</span>`;
        b.classList.toggle('on', o === sel);
        b.setAttribute('aria-label', `${o.cadena}, orden ${o.id}, ${ETAPAS[o.etapa]}, ${G.mill(r.valor)}. ${meta}`);
        return li;
      };
      const pintarTablero = () => {
        cols.forEach((col, k) => {
          const es = ordenes.filter(o => vis(o) === k && (st.filtro === 'Todas' || o.cadena === st.filtro)).sort((a, b) => b.recibida - a.recibida);
          const nodos = es.map(tarjeta);
          [...col.children].forEach(n => { if (!nodos.includes(n)) n.remove(); });
          nodos.forEach((n, i) => { if (col.children[i] !== n) col.insertBefore(n, col.children[i] || null); });
          if (!nodos.length) col.innerHTML = '<li class="cn-vacia">Sin órdenes</li>';
          G.$(`[data-v="${k}"]`, root).textContent = es.length ? G.mill(es.reduce((s, o) => s + resumen(o).valor, 0)) : '';
          G.$(`[data-n="${k}"]`, root).textContent = es.length === 1 ? '1 orden' : es.length + ' órdenes';
        });
      };
      // FLIP: cada tarjeta que cambia de lugar se desliza desde donde estaba.
      const conFlip = async (cambio, destacar, omitir) => {
        const antes = new Map([...tarjetas].filter(([, li]) => li.isConnected).map(([id, li]) => [id, li.getBoundingClientRect()]));
        cambio();
        if (G.reducir) return;
        const anims = [];
        tarjetas.forEach((li, id) => {
          const a = antes.get(id); if (!a || !li.isConnected || id === omitir) return;
          const n = li.getBoundingClientRect(), dx = a.left - n.left, dy = a.top - n.top;
          if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
          const viaja = id === destacar;
          li.style.zIndex = viaja ? 5 : '';
          anims.push(li.animate(viaja
            ? [{ transform: `translate(${dx}px,${dy}px)` }, { transform: `translate(${dx * 0.5}px,${dy * 0.5 - 18}px) scale(1.04)`, filter: 'drop-shadow(0 18px 24px rgba(24,33,28,.18))', offset: 0.45 }, { transform: 'none' }]
            : [{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }],
          { duration: viaja ? 820 : 420, easing: 'cubic-bezier(.3,.7,.2,1)' }).finished.then(() => { li.style.zIndex = ''; }).catch(() => {}));
        });
        await Promise.all(anims);
      };

      // ---------- documento ----------
      const doc = G.$('#cn-doc', root);
      const msjs = o => {
        const e = envioDe(o);
        const m = [
          ['ORDERS', 'entra', 'Orden recibida', o.recibida],
          ['ORDRSP', 'sale', o.pedido ? `Pedido ${o.pedido}` : 'Confirmación', o.ev.ORDRSP],
          ['Cita', 'sale', o.cita ? `${fechaCorta(o.cita.t)} ${hm(o.cita.t)}` : 'Agenda del CEDI', o.ev.CITA],
          ['DESADV', 'sale', e ? `Camión ${e.placa}` : o.despacho ? `Camión ${o.despacho.placa}` : 'Despacho', o.ev.DESADV],
          ['RECADV', 'entra', 'Recibo en CEDI', o.ev.RECADV],
          ['INVOIC', 'sale', o.factura || 'Factura', o.ev.INVOIC],
        ];
        return `<div><div class="cn-sec">Mensajes EDI y eventos de esta orden</div><ol class="cn-msjs">${m.map(([t, dir, n, cuandoT]) => `<li class="${cuandoT ? 'hecho' : ''}"><b>${t}<i>${IC[dir]}</i></b><span>${n}</span><span>${cuandoT ? cuando(cuandoT) : 'pendiente'}</span></li>`).join('')}</ol></div>`;
      };
      const traza = o => {
        if (o.etapa < 2) return '';
        const e = envioDe(o), s = e && C.estadoEn(e, ahora());
        return `<div class="cn-traza" aria-label="Trazabilidad"><span>OC <b>${G.esc(o.id)}</b></span><i>→</i><span>Pedido <b>${o.pedido}</b></span>${o.cita ? `<i>→</i><span>Cita <b>${o.cita.n}</b> · muelle ${o.cita.muelle}</span>` : ''}${e ? `<i>→</i><span>Camión <b>${e.placa}</b> · ${s.k === 'cargado' ? 'en el andén' : s.txt.toLowerCase()}</span><button data-accion="flota">Ver el camión</button>` : o.despacho ? `<i>→</i><span>Camión <b>${o.despacho.placa}</b> · ${o.ev.RECADV ? 'entregado' : 'en ruta'}</span><button data-accion="flota">Ver el camión</button>` : ''}</div>`;
      };
      const flujoHtml = pasos => pasos ? `<div class="cn-flujo" id="cn-flujo" aria-live="polite">${pasos.map(p => `<div class="cn-paso ${p.estado}"><span class="cn-paso-i">${p.estado === 'va' ? '<span class="girando"></span>' : p.estado === 'ok' ? IC.ok : p.estado === 'alerta' ? IC.alerta : ''}</span><b>${p.t}</b>${p.d ? `<p>${p.d}</p>` : ''}</div>`).join('')}</div>` : '';

      const pintarDoc = ({ animar = true, estampar = false } = {}) => {
        if (!sel) { doc.innerHTML = '<div class="cn-papel"><div class="cn-papel-in"><p>CEN no tiene órdenes para mostrar. La próxima que llegue se abre aquí.</p></div></div>'; return; }
        const o = sel, cad = CADENAS[o.cadena], r = resumen(o), validada = o.etapa >= 1, rg = riesgo(o), malo = o.etapa < 2 ? reparos(o) : [];
        const pasos = st.pasos[o.id];
        const cuerpo = vista === 'edi' ? `<div class="cn-edi" role="document" aria-label="Mensaje EDI original">${ediTexto(o)}</div>` : `<div class="cn-papel-in ${animar && !G.reducir ? 'entra' : ''}">
          <div class="cn-enc"><div><div class="cn-enc-l">Orden de compra de ${G.esc(o.cadena)}</div><h2>${G.esc(o.id)}</h2>
            <p>${ETAPAS[o.etapa]} · ${cad.lista}</p></div>
            ${o.pedido ? `<div class="cn-sello ${estampar ? 'estampa' : ''}"><small>Pedido en SAP</small><b>${o.pedido}</b><small>${fechaCorta(o.ev.ORDRSP)}</small></div>` : ''}</div>
          ${traza(o)}
          ${rg ? `<div class="cn-riesgo">${IC.alerta}<b>Esta orden llega tarde a la cita</b><p>${rg.txt}</p></div>` : ''}
          <div class="cn-partes">
            <div><span>Comprador</span><b title="${G.esc(cad.razon)}">${G.esc(cad.razon)}</b><small>GLN ${cad.gln}</small></div>
            <div><span>Proveedor</span><b>${G.empresa.nombre}</b><small>NIT ${G.empresa.nit}</small></div>
            <div><span>Entregar en</span><b>${cad.cedi}</b><small title="${G.esc(cad.lugar)}">${cad.lugar}</small></div>
            <div><span>Fechas</span><b>Entrega ${fechaCorta(o.entrega)}</b><small>Recibida ${cuando(o.recibida)}</small></div>
          </div>
          ${flujoHtml(pasos)}
          ${o.etapa === 2 && !(pasos && pasos.some(p => p.cita)) ? citasHtml(o) : ''}
          <table class="cn-lineas"><thead><tr><th>Producto</th><th class="der">Precio unitario</th><th>${o.etapa >= 4 ? 'Despacho' : o.etapa >= 2 ? 'Reserva en Cota' : 'Stock en Cota'}</th><th class="der">${o.etapa >= 4 ? 'Despachó' : 'Confirma'}</th></tr></thead>
            <tbody>${r.ls.map((l, i) => {
              const parcial = l.pend > 0;
              const estadoPrecio = !validada ? '<small>sin validar</small>' : l.dif ? `<small class="alerta" title="Lista en SAP: ${G.pesos(l.lista)}">${IC.alerta}lista ${G.pesos(l.lista)}</small>` : `<small class="ok">${IC.ok}igual a la lista</small>`;
              const base = o.etapa >= 4 ? l.desp : o.etapa >= 2 ? l.conf : l.disp;
              const txt = o.etapa >= 4 ? `Salieron ${G.n(l.desp)}${parcial ? `, pendientes ${G.n(l.pend)}` : ''}` : o.etapa >= 2 ? `Reservadas ${G.n(l.conf)}${parcial ? `, pendientes ${G.n(l.pend)}` : ''}` : parcial ? `Hay ${G.n(l.disp)}, faltan ${G.n(l.q - l.disp)}` : `Hay ${G.n(l.disp)}`;
              return `<tr data-l="${i}"><td><span class="cn-prod">${miniatura(l.p, 'cn-foto')}<span><b>${G.esc(l.p.nombre)} ${l.p.pres}</b><small>${l.p.propia ? 'Marca propia ' + l.p.cadena + ' · ' : ''}EAN ${eanDe(l.p)}</small></span></span></td>
                <td class="der"><span class="cn-precio" data-precio>${G.pesos(l.poc)}${estadoPrecio}</span></td>
                <td><span class="cn-stock ${parcial ? 'parcial' : ''}"><span class="pista"><i data-w="${(Math.min(1, base / l.q) * 100).toFixed(1)}"></i></span><small>${txt}</small></span></td>
                <td class="der"><span class="cn-confirma ${parcial ? 'parcial' : ''}">${G.n(o.etapa >= 4 ? l.desp : l.conf)}<small>${parcial ? `de ${G.n(l.q)}` : 'completo'}</small></span></td></tr>`;
            }).join('')}</tbody></table>
          ${malo.length ? `<p class="cn-aviso">${IC.alerta}${G.esc(`No se puede crear el pedido. ${malo.join('; ')}. Estas líneas no están en el total; ${cad.responsable} debe pedir la corrección a la cadena.`)}</p>` : ''}
          <p class="cn-nota">Listas de precios y stock de demostración. En producción salen de SAP Business One en el momento de validar.</p>
          <div class="cn-tot"><div class="cn-gauge ${r.cumple < 0.98 ? 'alerta' : ''}">${medidor(r.cumple)}<b>${G.pct(r.cumple * 100, r.cumple < 1 ? 1 : 0)}</b></div>
            <div class="cn-tot-d"><div><span>Valor de la orden</span><b>${G.mill(r.valor)}</b></div><div><span>${o.etapa >= 4 ? 'Despachado' : o.etapa >= 2 ? 'Confirmado' : 'Se puede despachar'}</span><b>${G.mill(r.conf)}</b></div><div><span>Pendiente</span><b class="${r.pendU ? 'alerta-t' : ''}">${r.pendU ? G.n(r.pendU) + ' und.' : 'Nada'}</b></div>
              <p>${r.pendU ? (o.etapa >= 2 ? `Quedan ${G.n(r.pendU)} unidades por ${G.mill(r.pendV)} como pendiente (backorder) del pedido ${o.pedido}. ${r.parciales.map(l => `${l.p.nombre} ${l.p.pres}: ${G.n(l.pend)}`).join('; ')}.` : `Cumplimiento previsto por valor. ${r.parciales.map(l => `${l.p.nombre} ${l.p.pres}: faltan ${G.n(l.pend)}`).join('; ')}.`) : o.etapa >= 4 ? 'Despachada completa.' : malo.length ? 'Hay líneas por corregir.' : 'Hay stock para despachar la orden completa.'}</p></div></div>
          ${msjs(o)}
        </div>`;
        doc.innerHTML = `<div class="cn-doc-barra"><span class="cn-via" title="Recibida por CEN de Carvajal como mensaje ORDERS, EANCOM D96A"><i class="punto"></i>CEN de Carvajal · ORDERS D96A</span>
            <div class="segm" role="group" aria-label="Vista de la orden"><button data-vista="doc" class="${vista === 'doc' ? 'on' : ''}" aria-pressed="${vista === 'doc'}">Documento</button><button data-vista="edi" class="${vista === 'edi' ? 'on' : ''}" aria-pressed="${vista === 'edi'}">Mensaje EDI</button></div></div>
          <div class="cn-papel">${cuerpo}</div>
          <div class="cn-pie">${pie(o, r)}</div>`;
        const barras = G.$$('.cn-stock .pista i', doc);
        if (G.reducir || !animar) barras.forEach(b => { b.style.transition = 'none'; b.style.width = b.dataset.w + '%'; });
        else requestAnimationFrame(() => requestAnimationFrame(() => barras.forEach(b => { b.style.width = b.dataset.w + '%'; })));
      };
      // Los flujos que escriben en SAP o hablan con CEN/CEDI son de una fase posterior: hoy la plataforma solo lee SAP.
      const FASE = '<span class="cn-fase" title="Hoy la plataforma solo lee SAP. Crear pedidos, pedir citas y despachar son de una fase posterior.">Fase posterior: escritura en SAP e integración CEN/CEDI</span>';
      const pie = (o, r) => pieBase(o, r).replace('<p>', o.etapa <= 3 ? '<p>' + FASE : '<p>');
      const pieBase = (o, r) => {
        const cad = CADENAS[o.cadena], e = envioDe(o);
        if (o.etapa <= 1) return `<p>${o.etapa === 0 ? `Valida precios contra la ${cad.lista} y el stock antes de crear el pedido.` : 'Precios y stock validados. Falta crear el pedido.'}</p><button class="btn" data-accion="sap" ${ocupado ? 'disabled' : ''}>Crear pedido en SAP</button>`;
        if (o.etapa === 2) {
          const c = citaElegida && citaElegida.oc === o.id ? citaElegida : null;
          return `<p>Pedido ${o.pedido} en SAP. ${c ? `Cita elegida: ${fechaCorta(c.t)}, ${hm(c.t)}, muelle ${c.muelle}.` : 'Elige un horario libre del CEDI.'}</p><button class="btn" data-accion="cita" ${ocupado || !c ? 'disabled' : ''}>${c && c.tarde ? 'Pedir reprogramación' : 'Pedir cita en CEDI'}</button>`;
        }
        if (o.etapa === 3) return `<p>Cita ${o.cita.n}: ${fechaCorta(o.cita.t)}, ${hm(o.cita.t)}, muelle ${o.cita.muelle}.${e ? ` Camión ${e.placa} cargado; sale ${cuando(e.salida)}.` : ''}</p>${e ? '<button class="btn-sec" data-accion="flota">Ver el camión</button>' : ''}<button class="btn" data-accion="${e ? 'ya' : 'despachar'}" ${ocupado ? 'disabled' : ''}>${e ? 'Despachar ya' : 'Programar despacho'}</button>`;
        return `<p>${o.ev.INVOIC ? `Entregada ${cuando(o.ev.RECADV)}. Factura electrónica ${o.factura} enviada por CEN.` : o.ev.RECADV ? `Entregada ${cuando(o.ev.RECADV)}. La factura sale al confirmar el recibo.` : e ? `En ruta. Llega ${cuando(e.llegada)}.` : o.despacho ? `En ruta en el camión ${o.despacho.placa}. Llega ${cuando(o.despacho.llegada)}.` : 'Despachada.'}${r.pendU ? ` Quedan ${G.n(r.pendU)} und. pendientes.` : ''}</p>${e || o.despacho ? '<button class="btn-sec" data-accion="flota">Ver en Pedidos en ruta</button>' : ''}`;
      };

      // ---------- agenda del CEDI ----------
      // Un horario sirve si está libre y si el camión alcanza a llegar (alistar + viaje). Los que quedan después de la
      // fecha pedida por la cadena se marcan y se piden como reprogramación.
      let citaElegida = null;
      const opcionesCita = o => {
        const cad = CADENAS[o.cadena], t0 = ahora(), viaje = (ALISTAR_H + C.horasRuta(cad.ruta)) * 36e5;
        const hoy = new Date(t0), dias = [];
        for (let k = 1; dias.length < 3 && k < 10; k++) { const x = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + k); if (x.getDay() !== 0) dias.push(x); }
        const r = G.rng(+String(o.id).replace(/\D/g, '').slice(-6) || 7);
        // Un cupo (hora y muelle) que ya tiene otra orden en el mismo CEDI no se ofrece otra vez.
        const tomados = new Set(ordenes.filter(x => x !== o && x.cita && CADENAS[x.cadena].cedi === cad.cedi).map(x => x.cita.t + '|' + x.cita.muelle));
        return dias.map(x => ({ x, slots: HORAS_CITA.map(([h, m]) => {
          const t = new Date(x.getFullYear(), x.getMonth(), x.getDate(), h, m).getTime(), libre = r() > 0.4, muelle = 1 + Math.floor(r() * cad.muelles);
          return { t, libre: libre && !tomados.has(t + '|' + muelle), alcanza: t >= t0 + viaje, tarde: t > o.entrega, muelle };
        }) }));
      };
      const sirve = s => s.libre && s.alcanza;
      // El primer horario libre que alcanza y cumple la fecha pedida; si no hay, el primero libre (reprogramación).
      const citaPorDefecto = o => { const todos = opcionesCita(o).flatMap(dd => dd.slots), s = todos.find(s => sirve(s) && !s.tarde) || todos.find(sirve); return s ? { ...s, oc: o.id } : null; };
      const asegurarCita = o => { if (!citaElegida || citaElegida.oc !== o.id) citaElegida = citaPorDefecto(o); return !!citaElegida; };
      const citasHtml = o => {
        const ops = opcionesCita(o);
        asegurarCita(o);
        const c = citaElegida;
        return `<div class="cn-citas"><div class="cn-sec" style="margin:0">Agenda del ${CADENAS[o.cadena].cedi} · la cadena pidió entrega el ${fechaCorta(o.entrega)} a las ${hm(o.entrega)}</div>
          <div class="cn-dias">${ops.map(dd => `<div class="cn-dia"><span>${DIAS[dd.x.getDay()]} ${G.fecha(dd.x)}</span>${dd.slots.map(s => `<button class="cn-slot ${c && c.t === s.t ? 'on' : ''} ${s.tarde && sirve(s) ? 'tarde' : ''}" data-slot="${s.t}" data-muelle="${s.muelle}" data-tarde="${s.tarde}" ${sirve(s) ? '' : 'disabled'} aria-pressed="${!!(c && c.t === s.t)}">${hm(s.t)}<small>${!s.libre ? 'ocupado' : !s.alcanza ? 'no alcanza' : s.tarde ? 'fuera de fecha' : 'muelle ' + s.muelle}</small></button>`).join('')}</div>`).join('')}</div>
          ${c && c.tarde ? `<p class="cn-aviso">${IC.alerta}Este horario queda ${dur((c.t - o.entrega) / 6e4)} después de la entrega pedida. Se enviará como solicitud de reprogramación y ${G.esc(o.cadena)} debe aceptarla.</p>` : ''}
          ${!c ? `<p class="cn-aviso">${IC.alerta}No hay horarios libres que alcancen en los próximos tres días. Llama al CEDI para pedir un cupo.</p>` : ''}</div>`;
      };

      // ---------- flujos ----------
      const marcarTrabajo = (o, v) => tarjetas.get(o.id)?.firstElementChild.classList.toggle('trabajando', v);
      const ponerPasos = (o, pasos) => { st.pasos[o.id] = pasos; if (sel === o && vista === 'doc') { const f = G.$('#cn-flujo', doc); if (f) f.outerHTML = flujoHtml(pasos); } };
      const empezarFlujo = (o, pasos) => { st.pasos[o.id] = pasos; vista = 'doc'; pintarDoc({ animar: false }); G.$('.cn-papel', doc)?.scrollTo({ top: 0, behavior: G.reducir ? 'auto' : 'smooth' }); };

      // soloValidar: se detiene al dejar la orden validada (cuando se suelta en "Validadas").
      const crearPedido = async (o, soloValidar = false) => {
        const cad = CADENAS[o.cadena], malo = reparos(o);
        if (malo.length) { // nada se confirma a medias: la orden se queda donde está hasta que la cadena la corrija
          empezarFlujo(o, [{ t: 'Revisar los datos de la orden', estado: 'alerta', d: G.esc(`${malo.join('; ')}. No se crea el pedido y se avisa a ${cad.responsable}, responsable de cuenta.`) }]);
          aviso(`OC ${o.id}: hay datos por corregir. No se creó el pedido.`);
          return;
        }
        const r0 = resumen(o);
        const pasos = [
          { t: `Validar precios contra la ${cad.lista}`, estado: o.etapa >= 1 ? 'ok' : 'pend', d: o.etapa >= 1 ? 'Validado antes.' : '' },
          { t: 'Revisar stock en la bodega de Cota', estado: o.etapa >= 1 ? 'ok' : 'pend', d: o.etapa >= 1 ? `Cumplimiento previsto ${G.pct(r0.cumple * 100)}.` : '' },
          { t: 'Crear el pedido de venta en SAP Business One', estado: 'pend' },
        ];
        empezarFlujo(o, pasos);
        const filasDe = () => sel === o && vista === 'doc' ? G.$$('.cn-lineas tbody tr', doc) : [];
        if (o.etapa === 0) {
          pasos[0].estado = 'va'; ponerPasos(o, pasos);
          for (let i = 0; i < r0.ls.length; i++) {
            const fila = filasDe()[i]; fila?.classList.add('revisando');
            await espera(260); if (!ctx.vigente()) return;
            const l = r0.ls[i], celda = fila && G.$('[data-precio]', fila);
            if (celda) celda.innerHTML = `${G.pesos(l.poc)}${l.dif ? `<small class="alerta">${IC.alerta}lista ${G.pesos(l.lista)}</small>` : `<small class="ok">${IC.ok}igual a la lista</small>`}`;
            fila?.classList.remove('revisando');
          }
          const difs = r0.ls.filter(l => l.dif);
          pasos[0].estado = difs.length ? 'alerta' : 'ok';
          pasos[0].d = difs.length ? `${r0.ls.length} líneas revisadas. ${difs.map(l => `${l.p.nombre} ${l.p.pres} llega a ${G.pesos(l.poc)} y la lista vigente es ${G.pesos(l.lista)}`).join('; ')}. Se respeta el precio de la orden y se avisa a ${cad.responsable}, responsable de cuenta.` : `${r0.ls.length} líneas revisadas, todas con el precio de la lista.`;
          pasos[1].estado = 'va'; ponerPasos(o, pasos);
          const barras = sel === o ? G.$$('.cn-stock .pista i', doc) : [];
          if (!G.reducir) { barras.forEach(b => { b.style.transition = 'none'; b.style.width = '0'; }); void doc.offsetWidth; barras.forEach(b => { b.style.transition = ''; }); }
          for (let i = 0; i < barras.length; i++) { barras[i].style.width = barras[i].dataset.w + '%'; await espera(140); if (!ctx.vigente()) return; }
          await espera(400); if (!ctx.vigente()) return;
          pasos[1].estado = r0.parciales.length ? 'alerta' : 'ok';
          pasos[1].d = r0.parciales.length ? `Cumplimiento previsto ${G.pct(r0.cumple * 100)}. ${r0.parciales.map(l => `De ${l.p.nombre} ${l.p.pres} se confirman ${G.n(l.conf)} de ${G.n(l.q)}`).join('; ')}. Lo que falta queda pendiente (backorder) en el pedido.` : 'Hay stock para todas las líneas.';
          ponerPasos(o, pasos);
          await conFlip(() => { o.etapa = 1; pintarTablero(); }, o.id); if (!ctx.vigente()) return;
          pintarKpis();
          if (progreso.has(o.id)) ponerProgreso(o, soloValidar ? 'Validada' : 'Creando el pedido en SAP…');
          if (soloValidar) {
            pasos[2].d = 'Falta crear el pedido. Arrastra la orden a "Pedido en SAP" o usa el botón de abajo.';
            ponerPasos(o, pasos);
            aviso(`OC ${o.id} validada: cumplimiento previsto ${G.pct(r0.cumple * 100)}.`);
            return;
          }
        }
        pasos[2].estado = 'va'; ponerPasos(o, pasos);
        await espera(1100); if (!ctx.vigente()) return;
        // Se congela lo confirmado con el stock disponible en este momento: eso queda reservado. En un reintento se recalcula
        // y se conserva el número que SAP ya había dado: una orden no puede quedar con dos pedidos.
        o.lineas.forEach(l => { l.conf = null; });
        lineasDe(o).forEach(x => { x.l.conf = x.conf; });
        // Comercial usa del 45190 al 45299: del 45300 en adelante hay pedidos de Andenes, la Bodega y Pedidos en ruta.
        if (st.siguientePedido === 45300) st.siguientePedido = 45500;
        o.pedido ??= st.siguientePedido++; o.ev.ORDRSP = ahora();
        const r1 = resumen(o);
        pasos[2].estado = 'ok';
        pasos[2].d = `Pedido ${o.pedido} creado con ${r1.ls.length} líneas por ${G.mill(r1.conf)}${r1.pendU ? `; ${G.n(r1.pendU)} und. quedan pendientes` : ''}. La confirmación ORDRSP salió a ${o.cadena} por CEN a las ${hm(o.ev.ORDRSP)}.`;
        st.feed.unshift({ t: o.ev.ORDRSP, tipo: 'ORDRSP', txt: `${o.cadena}, pedido ${o.pedido}` });
        await conFlip(() => { o.etapa = 2; pintarTablero(); }, o.id); if (!ctx.vigente()) return;
        pintarKpis(true);
        if (sel === o) pintarDoc({ animar: false, estampar: true });
        aviso(`Pedido ${o.pedido} creado en SAP para la OC ${o.id} de ${o.cadena}.`);
      };
      const pedirCita = async o => {
        const cad = CADENAS[o.cadena], c = citaElegida && citaElegida.oc === o.id ? citaElegida : null;
        if (!c) return;
        if (!opcionesCita(o).some(dd => dd.slots.some(s => s.t === c.t && s.muelle === c.muelle && sirve(s)))) { // la agenda pudo quedar abierta un rato
          citaElegida = null; if (sel === o) pintarDoc({ animar: false });
          aviso('Ese horario ya no sirve. Elige otro en la agenda del CEDI.');
          return;
        }
        const pasos = [{ t: c.tarde ? `Pedir reprogramación al ${cad.cedi} por CEN` : `Solicitar cita al ${cad.cedi} por CEN`, estado: 'va', cita: true, d: `${fechaCorta(c.t)} a las ${hm(c.t)}, muelle ${c.muelle}.` }, { t: 'Confirmación del CEDI', estado: 'pend', cita: true }];
        empezarFlujo(o, pasos);
        await espera(900); if (!ctx.vigente()) return;
        pasos[0].estado = 'ok'; pasos[1].estado = 'va'; ponerPasos(o, pasos);
        await espera(1000); if (!ctx.vigente()) return;
        o.cita = { t: c.t, muelle: c.muelle, n: st.siguienteCita++, reprogramada: c.tarde };
        o.ev.CITA = ahora();
        pasos[1].estado = c.tarde ? 'alerta' : 'ok';
        pasos[1].d = c.tarde ? `Cita ${o.cita.n} aceptada como reprogramación: ${dur((c.t - o.entrega) / 6e4)} después de la fecha pedida. ${o.cadena} quedó notificada.` : `Cita ${o.cita.n} confirmada a las ${hm(o.ev.CITA)}. Logística ya la ve en Andenes de hoy.`;
        st.feed.unshift({ t: o.ev.CITA, tipo: 'Cita', txt: `${cad.cedi}, ${fechaCorta(c.t)} ${hm(c.t)}` });
        citaElegida = null;
        await conFlip(() => { o.etapa = 3; pintarTablero(); }, o.id); if (!ctx.vigente()) return;
        pintarKpis(true);
        if (sel === o) pintarDoc({ animar: false });
        aviso(`Cita ${o.cita.n} en el ${cad.cedi}: ${fechaCorta(c.t)}, ${hm(c.t)}, muelle ${c.muelle}.`);
      };
      // Programa el camión para llegar a la cita (sale solo a esa hora) o, con "ya", lo despacha en este momento.
      const salidaPlan = o => o.cita.t - C.horasRuta(CADENAS[o.cadena].ruta) * 36e5 - 45 * 6e4;
      const despachar = async (o, ya) => {
        const cad = CADENAS[o.cadena];
        let e = envioDe(o);
        if (!e && resumen(o).conf <= 0) { aviso('No hay stock en Cota para despachar esta orden.'); return; }
        const t = ya || e ? ahora() : Math.max(ahora(), salidaPlan(o));
        const programa = t > ahora() + 5 * 6e4;
        const pasos = [{ t: programa ? 'Asignar camión y programar la salida' : 'Asignar camión y cargar', estado: 'va' }, { t: programa ? 'Aviso de despacho (DESADV) al salir' : 'Enviar el aviso de despacho (DESADV) por CEN', estado: 'pend' }];
        empezarFlujo(o, pasos);
        await espera(900); if (!ctx.vigente()) return;
        if (e) { C.despacharEnvio(e.id, t); G.logistica?.liberar?.({ id: `pedido ${o.pedido}`, envio: e.id, salida: t }); } // el andén queda libre
        else {
          // Camión nuevo en Pedidos en ruta con lo confirmado del pedido.
          const ls = lineasDe(o).filter(x => x.conf > 0), kg = ls.reduce((s, x) => s + x.p.kg * x.conf, 0);
          const [placa, conductor] = FLOTA_LIBRE[st.camiones++ % FLOTA_LIBRE.length];
          const [camion, cap] = kg > 17000 ? ['Tractomula', 34000] : kg > 9000 ? ['Doble troque', 17000] : ['Camión sencillo', 9000];
          e = C.crearEnvio({ id: 'oc-' + o.id, rutaId: cad.ruta, cliente: `${o.cadena}, ${cad.cedi}`, canal: cad.canal, ciudad: cad.ciudad, depto: cad.depto, local: cad.local,
            pedido: o.pedido, oc: o.id, placa, conductor, camion, cap, salida: t, cita: o.cita.t, citaN: o.cita.n, muelle: o.cita.muelle,
            hitosFijos: [o.ev.ORDRSP, t - 70 * 6e4, t - 20 * 6e4], lineas: ls.map(x => [x.l.sku, x.conf]) });
          o.envio = e.id;
        }
        if (programa) {
          pasos[0].estado = 'ok'; pasos[0].d = `Camión ${e.placa}, ${G.dec(e.kg / 1000)} t. Sale de Cota ${cuando(t)} para llegar ${cuando(e.llegada)} a la cita de las ${hm(o.cita.t)}.`;
          pasos[1].estado = 'pend'; pasos[1].d = 'Se envía solo cuando el camión salga. Puedes despacharlo antes con "Despachar ya".';
          ponerPasos(o, pasos); pintarTablero(); pintarKpis();
          if (sel === o) pintarDoc({ animar: false });
          aviso(`Camión ${e.placa} programado: sale ${cuando(t)}. Ya aparece en Pedidos en ruta.`);
          return;
        }
        pasos[0].estado = 'ok'; pasos[0].d = `Camión ${e.placa}, ${G.dec(e.kg / 1000)} t. Salió de Cota a las ${hm(t)}.`;
        pasos[1].estado = 'va'; ponerPasos(o, pasos);
        await espera(900); if (!ctx.vigente()) return;
        const r = resumen(o);
        pasos[1].estado = e.retraso > 0 ? 'alerta' : 'ok';
        pasos[1].d = `Llega ${cuando(e.llegada)}${e.retraso > 0 ? `, ${dur(e.retraso)} después de la cita` : ', a tiempo para la cita'}.${r.pendU ? ` Quedan ${G.n(r.pendU)} und. pendientes (backorder) en el pedido ${o.pedido}.` : ''}`;
        await conFlip(() => { aplicarDespacho(o, t, e.placa); pintarTablero(); }, o.id); if (!ctx.vigente()) return;
        pintarKpis(true);
        if (sel === o) pintarDoc({ animar: false });
        avisar(`OC ${o.id} despachada en el camión ${e.placa}.`, 'Ver en Pedidos en ruta', 'comercial/flota');
      };
      const ejecutar = async (o, fn) => {
        if (ocupado) return;
        ocupado = true; marcarTrabajo(o, true);
        G.$$('[data-accion]', doc).forEach(b => { b.disabled = true; });
        try { await fn(o); } catch (err) { // SAP o CEN no respondieron: el paso no puede quedar girando
          console.error(err);
          const pasos = st.pasos[o.id], va = pasos?.find(p => p.estado === 'va');
          if (va) { va.estado = 'alerta'; va.d = 'No hubo respuesta. Vuelve a intentarlo: Gesto no lo hace dos veces.'; }
          if (ctx.vigente()) { if (va) ponerPasos(o, pasos); aviso(`OC ${o.id}: SAP no respondió y el paso no se completó. Puedes reintentar.`); }
        } finally {
          ocupado = false;
          if (ctx.vigente()) {
            marcarTrabajo(o, false);
            if (sel === o) { G.$$('[data-accion]', doc).forEach(b => { b.disabled = false; }); try { G.$('.cn-pie', doc).innerHTML = pie(o, resumen(o)); } catch (err) { /* sin stock que leer: queda el pie anterior */ } }
          }
        }
      };

      // ---------- pequeñas ayudas de animación y avisos ----------
      const appEl = root.closest('.app') || document.body, cn = G.$('.cn', root), colEls = G.$$('.cn-col', root);
      // Temporizador real (sin el recorte de "movimiento reducido" de espera): para quitar clases y avisos.
      const luego = (ms, fn) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };
      const animar = (el, kf, op) => G.reducir ? Promise.resolve() : el.animate(kf, op).finished.catch(() => {});
      const claseUnaVez = (el, cls, ms) => { if (!el || G.reducir) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); luego(ms, () => el.classList.remove(cls)); };
      const sacudir = o => claseUnaVez(tarjetas.get(o.id), 'sacude', 450);
      const aterriza = o => claseUnaVez(tarjetas.get(o.id), 'aterriza', 600);
      const ponerProgreso = (o, txt) => { if (txt) progreso.set(o.id, txt); else progreso.delete(o.id); if (tarjetas.has(o.id)) tarjeta(o); };
      // Un aviso a la vez: los que se cruzan (orden que llega + paso que termina) no se encima.
      const avisos = document.getElementById('avisos');
      const aviso = msg => { avisos.replaceChildren(); G.toast(msg); };
      // Aviso con enlace (G.toast solo muestra texto).
      const avisar = (msg, texto, ruta) => {
        avisos.replaceChildren();
        const t = document.createElement('div');
        t.className = 'toast cn-toast';
        t.innerHTML = `<span>${G.esc(msg)}</span><a href="#${ruta}">${G.esc(texto)} →</a>`;
        avisos.appendChild(t); ctx.alSalir(() => t.remove());
        luego(5200, () => t.classList.add('fuera')); luego(5600, () => t.remove());
      };

      // ---------- mover una orden de etapa (arrastrando o con Mayús + flecha) ----------
      // null = misma columna (no pasa nada); '' = se puede; texto = por qué no.
      const motivoNo = (o, k) => {
        if (k === vis(o)) return null;
        if (ocupado || destinoVis.size) return 'Espera a que Gesto termine el paso en curso.';
        if (o.etapa === 4) return 'Esta orden ya salió de la bodega.';
        if (k < o.etapa) return o.etapa >= 2 ? `No vuelve atrás: el pedido ${o.pedido} ya está en SAP.` : 'Ya está validada: no vuelve a Nuevas.';
        if (k === 4 && resumen(o).conf <= 0) return 'No hay stock en Cota para despachar esta orden.';
        return '';
      };
      const pistaDe = (o, k) => {
        const m = motivoNo(o, k);
        if (m) return m;
        if (m === null) return '';
        const pasos = []; for (let j = o.etapa + 1; j <= k; j++) pasos.push(PASO_TXT[j]);
        if (pasos.length > 2) pasos[0] = 'valida';
        return `Al soltar, Gesto ${enLista(pasos)}`;
      };
      // Lleva la orden hasta la etapa k haciendo los pasos que faltan; la tarjeta ya se ve en k mientras tanto.
      const avanzar = async (o, k) => {
        let falla = '';
        await ejecutar(o, async o => {
          if (o.etapa < 2) { ponerProgreso(o, o.etapa === 0 ? 'Validando precios y stock…' : 'Creando el pedido en SAP…'); await crearPedido(o, k === 1); if (!ctx.vigente()) return; }
          if (k >= 3 && o.etapa === 2) {
            if (!asegurarCita(o)) { falla = `El ${CADENAS[o.cadena].cedi} no tiene horarios libres en los próximos tres días.`; return; }
            ponerProgreso(o, 'Pidiendo la cita al CEDI…'); await pedirCita(o);
          }
        });
        if (!ctx.vigente()) return;
        progreso.delete(o.id); // sin repintar todavía: si la lectura de stock sigue caída, lo que sigue debe alcanzar a soltar la tarjeta
        if (k === 4 && o.etapa === 3 && !falla) { ofrecerDespacho(o); return; }
        if (o.etapa !== k) { await devolver(o, falla); return; }
        destinoVis.delete(o.id); pintarTablero(); aterriza(o); pintarKpis();
      };
      const devolver = async (o, msg) => {
        destinoVis.delete(o.id); progreso.delete(o.id);
        await conFlip(pintarTablero, o.id); if (!ctx.vigente()) return;
        sacudir(o); pintarKpis();
        if (msg) aviso(msg);
      };
      // Despacho al soltar en "Despachadas": la tarjeta del camión con la carga confirmada y el botón Despachar.
      const horasViaje = cad => { const [x1, y1] = G.ciudades.cota, [x2, y2] = G.ciudades[cad.destino] || G.ciudades.bogota; return Math.max(1, Math.round(Math.hypot(x2 - x1, y2 - y1) * 111 * 1.35) / 45); }; // igual que Gesto.despachos
      let observador = null;
      ctx.alSalir(() => observador?.disconnect());
      const ofrecerDespacho = o => {
        const cad = CADENAS[o.cadena], e = envioDe(o), ls = lineasDe(o).filter(x => x.conf > 0);
        const llega = ahora() + (e ? e.llegada - e.salida : horasViaje(cad) * 36e5), tarde = llega > o.cita.t;
        ponerProgreso(o, 'Camión listo en el andén');
        let hecho = false;
        G.camion.mostrar({
          titulo: `OC ${o.id} · ${o.cadena}`, sub: `Pedido ${o.pedido} para el ${cad.cedi}, ${cad.lugar}`,
          placa: e?.placa, conductor: e?.conductor || 'Se asigna al despachar',
          estado: `Cita ${o.cita.n}: ${fechaCorta(o.cita.t)}, ${hm(o.cita.t)}, muelle ${o.cita.muelle} · ${tarde ? 'llegaría ' + dur((llega - o.cita.t) / 6e4) + ' tarde' : 'llega a tiempo'}`,
          tono: tarde ? 'alerta' : 'ok', avance: 0, origen: 'Bodega de Cota', destino: cad.cedi, eta: cuando(llega),
          carga: ls.map(x => ({ nombre: `${x.p.nombre} ${x.p.pres}`, unidades: x.conf })),
          acciones: [{ texto: 'Despachar', principal: true, sale: true, fn: () => { hecho = true; despacharYa(o); } }],
        });
        // Si la tarjeta se cierra sin despachar (Cerrar, Esc o clic afuera), la orden vuelve a "Cita en CEDI".
        const capa = document.querySelector('.cm-capa');
        observador?.disconnect();
        observador = new MutationObserver(() => {
          if (capa?.isConnected) return;
          observador.disconnect(); observador = null;
          if (!hecho && ctx.vigente()) devolver(o, 'El camión no salió: la orden sigue en Cita en CEDI.');
        });
        observador.observe(document.body, { childList: true });
      };
      const despacharYa = async o => {
        if (!ctx.vigente()) return;
        progreso.delete(o.id);
        if (envioDe(o)) { // ya tenía camión programado para la cita: sale ahora
          await ejecutar(o, x => despachar(x, true)); if (!ctx.vigente()) return;
          destinoVis.delete(o.id); pintarTablero(); aterriza(o); return;
        }
        const cad = CADENAS[o.cadena], ls = lineasDe(o).filter(x => x.conf > 0);
        // Gesto.despachos descuenta el inventario de Cota y avisa a Pedidos en ruta y a la portada.
        const dsp = G.despachos.intentar({ cliente: `${o.cadena}, ${cad.cedi}`, destino: cad.destino, origen: 'Órdenes de cadenas', oc: o.id, pedido: o.pedido,
          carga: ls.map(x => ({ sku: x.l.sku, nombre: `${x.p.nombre} ${x.p.pres}`, unidades: x.conf })) });
        if (!dsp) { devolver(o); return; }
        aplicarDespacho(o, dsp.salida, dsp.placa);
        o.despacho = { id: dsp.id, placa: dsp.placa, conductor: dsp.conductor, salida: dsp.salida, llegada: dsp.salida + dsp.horas * 36e5 };
        const pend = resumen(o).pendU;
        st.pasos[o.id] = [
          { t: 'Asignar camión y cargar', estado: 'ok', d: `Camión ${dsp.placa} con ${dsp.conductor}. Salió de Cota a las ${hm(dsp.salida)}.` },
          { t: 'Enviar el aviso de despacho (DESADV) por CEN', estado: o.despacho.llegada > o.cita.t ? 'alerta' : 'ok',
            d: `Llega ${cuando(o.despacho.llegada)}${o.despacho.llegada > o.cita.t ? `, ${dur((o.despacho.llegada - o.cita.t) / 6e4)} después de la cita` : ', a tiempo para la cita'}.${pend ? ` Quedan ${G.n(pend)} und. pendientes (backorder) en el pedido ${o.pedido}.` : ''}` },
        ];
        destinoVis.delete(o.id);
        pintarTablero(); aterriza(o); pintarKpis(true);
        if (sel === o) pintarDoc({ animar: false });
        avisar(`OC ${o.id} despachada: el camión ${dsp.placa} salió de Cota hacia el ${cad.cedi}.`, 'Ver en Pedidos en ruta', 'comercial/flota');
      };
      // dd = datos del arrastre (la tarjeta fantasma aterriza en su lugar); sin dd, la tarjeta viaja sola (teclado).
      const soltarEn = async (o, k, dd) => {
        elegir(o);
        destinoVis.set(o.id, k);
        progreso.set(o.id, k === 4 && o.etapa === 3 ? 'Camión listo en el andén' : 'En proceso…');
        const li = tarjetas.get(o.id);
        if (dd) {
          li.style.visibility = 'hidden';
          const flip = conFlip(pintarTablero, null, o.id);
          li.scrollIntoView({ block: 'nearest' });
          const r = li.getBoundingClientRect(), g = dd.ghost;
          await animar(g, [{ transform: g.style.transform }, { transform: `translate(${r.left - dd.r.left}px,${r.top - dd.r.top}px)` }], { duration: 320, easing: 'cubic-bezier(.3,.7,.2,1)', fill: 'forwards' });
          g.remove(); li.style.visibility = ''; li.classList.remove('cn-hueco'); aterriza(o);
          await flip;
        } else await conFlip(pintarTablero, o.id);
        if (!ctx.vigente()) return;
        await avanzar(o, k);
      };

      // ---------- arrastrar y soltar con eventos de puntero ----------
      let drag = null, clicAnulado = 0;
      const colEn = (x, y) => { const c = document.elementFromPoint(x, y)?.closest('.cn-col'); return c ? colEls.indexOf(c) : -1; };
      const limpiarCols = () => { colEls.forEach(c => { c.classList.remove('cn-va', 'cn-no', 'cn-sobre'); delete c.dataset.pista; }); cn.classList.remove('cn-arrastrando'); };
      const iniciarArrastre = () => {
        const { o, card, li } = drag, r = card.getBoundingClientRect(), g = card.cloneNode(true);
        g.classList.remove('on', 'trabajando', 'llega'); g.classList.add('cn-fantasma');
        g.removeAttribute('data-oc'); g.setAttribute('aria-hidden', 'true'); g.tabIndex = -1;
        Object.assign(g.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
        appEl.appendChild(g);
        Object.assign(drag, { ghost: g, r, activo: true, k: -2, etapa: o.etapa });
        li.classList.add('cn-hueco'); cn.classList.add('cn-arrastrando');
        colEls.forEach((c, k) => { const m = motivoNo(o, k); c.classList.toggle('cn-va', m === ''); c.classList.toggle('cn-no', !!m); });
      };
      const quitarOyentes = () => { removeEventListener('pointermove', alMover); removeEventListener('pointerup', alSoltar); removeEventListener('pointercancel', alCancelar); };
      const alMover = e => {
        if (!drag || e.pointerId !== drag.id) return;
        const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
        if (!drag.activo) { if (Math.hypot(dx, dy) < 6) return; iniciarArrastre(); }
        e.preventDefault();
        drag.ghost.style.transform = `translate(${dx}px,${dy}px) rotate(-2.5deg) scale(1.04)`;
        const k = colEn(e.clientX, e.clientY);
        if (k === drag.k) return;
        drag.k = k;
        colEls.forEach((c, j) => { const p = j === k ? pistaDe(drag.o, j) : ''; c.classList.toggle('cn-sobre', j === k); if (p) c.dataset.pista = p; else delete c.dataset.pista; });
      };
      const regresar = async dd => {
        await animar(dd.ghost, [{ transform: dd.ghost.style.transform }, { transform: 'none' }], { duration: 280, easing: 'cubic-bezier(.3,.7,.2,1)', fill: 'forwards' });
        dd.ghost.remove(); dd.li.classList.remove('cn-hueco');
      };
      const alSoltar = async e => {
        if (!drag || e.pointerId !== drag.id) return;
        quitarOyentes();
        const dd = drag; drag = null;
        if (!dd.activo) return;
        clicAnulado = performance.now();
        const k = colEn(e.clientX, e.clientY), m = k < 0 ? null : motivoNo(dd.o, k);
        limpiarCols();
        if (dd.o.etapa !== dd.etapa) { await regresar(dd); pintarTablero(); aviso(`El camión de la orden ${dd.o.id} salió a su hora mientras la movías: ya está en Despachadas.`); return; }
        if (m === null) { await regresar(dd); return; }
        if (m) { await regresar(dd); sacudir(dd.o); aviso(m); return; }
        await soltarEn(dd.o, k, dd);
      };
      const alCancelar = () => { if (!drag) return; quitarOyentes(); const dd = drag; drag = null; limpiarCols(); if (dd.activo) regresar(dd); };
      root.addEventListener('pointerdown', e => {
        if (e.button !== 0 || drag) return;
        const card = e.target.closest('.cn-card'), o = card && ordenes.find(x => x.id === card.dataset.oc); if (!o) return;
        drag = { o, card, li: card.parentElement, x0: e.clientX, y0: e.clientY, id: e.pointerId, activo: false };
        addEventListener('pointermove', alMover); addEventListener('pointerup', alSoltar); addEventListener('pointercancel', alCancelar);
      });
      ctx.alSalir(() => { quitarOyentes(); drag?.ghost?.remove(); drag = null; });

      // ---------- órdenes que llegan por CEN: el sobre EDI vuela hasta "Nuevas" ----------
      const SOBRE = '<svg viewBox="0 0 18 18" aria-hidden="true"><rect x="1.5" y="3.5" width="15" height="11" rx="2" fill="#E3EEE7" stroke="currentColor" stroke-width="1.5"/><path d="m2.2 4.6 6.8 5.2 6.8-5.2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>';
      const llegaOrden = async (o, desde) => {
        asegurarCadena(o.cadena);
        const ya = ordenes.find(x => (x.oc ?? x.id) === o.id && x.cadena === o.cadena); // el CEN puede reenviar el mismo mensaje
        if (ya) {
          const de = x => JSON.stringify([x.entrega, x.lineas.map(l => [l.sku, l.q, l.poc])]), cambia = de(ya) !== de(o);
          st.feed.unshift({ t: o.recibida, tipo: 'ORDERS', txt: `${o.cadena}, OC ${o.id} (repetida${cambia ? ' con cambios' : ''})` }); pintarKpis(true);
          aviso(`La orden ${o.id} de ${o.cadena} ya estaba en el tablero: no se duplica.${cambia ? ' Llegó con cambios: confírmalos con la cadena.' : ''}`);
          return;
        }
        distinguir(o); ordenes.push(o);
        st.feed.unshift({ t: o.recibida, tipo: 'ORDERS', txt: `${o.cadena}, OC ${o.id}` });
        G.registrarPedido?.('CEN');
        if (st.filtro !== 'Todas' && st.filtro !== o.cadena) { st.filtro = 'Todas'; marcarFiltro(); }
        const lista = cols[0], col = colEls[0];
        if (desde?.offsetParent && !G.reducir) {
          lista.scrollTo({ top: 0 });
          const v = document.createElement('div'); v.className = 'cn-edi-vuela';
          v.innerHTML = `${SOBRE}ORDERS <small>${G.esc(o.cadena)} · OC ${G.esc(o.id)}</small>`;
          appEl.appendChild(v);
          const a = desde.getBoundingClientRect(), b = lista.getBoundingClientRect(), w = v.offsetWidth, h = v.offsetHeight;
          const x0 = a.left + a.width / 2 - w / 2, y0 = a.top + a.height / 2 - h / 2, x1 = b.left + b.width / 2 - w / 2, y1 = b.top + 12;
          const mx = (x0 + x1) / 2, my = Math.min(y0, y1) - 60;
          await animar(v, [
            { transform: `translate(${x0}px,${y0}px) scale(.5)`, opacity: 0 },
            { transform: `translate(${x0}px,${y0 - 12}px) scale(1)`, opacity: 1, offset: .14 },
            { transform: `translate(${mx}px,${my}px) scale(1.06) rotate(-5deg)`, offset: .55 },
            { transform: `translate(${x1}px,${y1}px) scale(.9)`, opacity: 1, offset: .88 },
            { transform: `translate(${x1}px,${y1 + 10}px) scale(.7)`, opacity: 0 },
          ], { duration: 1200, easing: 'cubic-bezier(.45,.05,.25,1)' });
          v.remove();
          if (!ctx.vigente()) return;
        }
        await conFlip(pintarTablero); if (!ctx.vigente()) return;
        const li = tarjetas.get(o.id);
        claseUnaVez(li?.firstElementChild, 'llega', 1700); li?.scrollIntoView({ block: 'nearest' });
        claseUnaVez(col, 'recibe', 1200);
        pintarKpis(true); claseUnaVez(kpis.firstElementChild, 'pulsa', 800);
        if (!sel) elegir(o);
        aviso(`Llegó por CEN la orden ${o.id} de ${o.cadena} por ${G.mill(resumen(o).valor)}.`);
      };
      // Orden de prueba: la cadena se turna; las líneas salen de una semilla fija para que la demo se repita igual.
      const simularOrden = () => {
        const n = st.simuladas++, cadena = SIM_CADENAS[n % SIM_CADENAS.length], r = G.rng(4242 + n * 97);
        let lineas;
        if (!CADENAS[cadena].canal.startsWith('Tienda')) lineas = C.MARCA_PROPIA.filter(p => p.cadena === cadena).map(p => [p.sku, 100 * (4 + Math.floor(r() * 9))]);
        else {
          const pool = G.productos.slice();
          for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
          lineas = pool.slice(0, 4 + Math.floor(r() * 3)).map(p => [p.sku, p.kg >= 10 ? 10 * (2 + Math.floor(r() * 7)) : p.kg < 1 ? 120 * (2 + Math.floor(r() * 7)) : 20 * (2 + Math.floor(r() * 9))]);
        }
        const hoy = new Date(ahora()), x = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + 3 + Math.floor(r() * 3), [6, 7, 8][Math.floor(r() * 3)], 0);
        if (x.getDay() === 0) x.setDate(x.getDate() + 1);
        const o = { id: SIM_ID[cadena](n), cadena, recibida: ahora(), entrega: x.getTime(), etapa: 0, ev: {} };
        o.lineas = lineas.map(l => nuevaLinea(o, l));
        llegaOrden(o, bandeja());
      };
      // El sobre sale de la bandeja CEN (si se ve a este ancho) o del botón.
      const bandeja = () => { const b = G.$('.cn-cen', root); return b?.offsetParent ? b : G.$('[data-simular]', root); };

      // ---------- eventos ----------
      const elegir = o => {
        if (sel === o) return;
        sel = o; st.sel = o.id; vista = 'doc';
        tarjetas.forEach((li, id) => li.firstElementChild.classList.toggle('on', id === o.id));
        pintarDoc();
      };
      const marcarFiltro = () => G.$$('[data-f]', root).forEach(b => { b.classList.toggle('on', b.dataset.f === st.filtro); b.setAttribute('aria-pressed', b.dataset.f === st.filtro); });
      root.addEventListener('click', e => {
        if (performance.now() - clicAnulado < 400 && e.target.closest('.cn-cols')) return; // el clic que deja un arrastre
        if (e.target.closest('[data-reiniciar]')) { C.reiniciar(); return; }
        if (e.target.closest('[data-simular]')) { simularOrden(); return; }
        const card = e.target.closest('.cn-card');
        if (card) { elegir(ordenes.find(o => o.id === card.dataset.oc)); return; }
        const f = e.target.closest('[data-f]');
        if (f) { st.filtro = f.dataset.f; marcarFiltro(); conFlip(pintarTablero); return; }
        const v = e.target.closest('[data-vista]');
        if (v) { vista = v.dataset.vista; pintarDoc({ animar: false }); return; }
        const s = e.target.closest('[data-slot]');
        if (s && !s.disabled) {
          citaElegida = { t: +s.dataset.slot, muelle: +s.dataset.muelle, tarde: s.dataset.tarde === 'true', oc: sel.id };
          const y = G.$('.cn-papel', doc).scrollTop;
          pintarDoc({ animar: false }); G.$('.cn-papel', doc).scrollTop = y;
          G.$(`[data-slot="${s.dataset.slot}"]`, doc)?.focus();
          return;
        }
        const a = e.target.closest('[data-accion]');
        if (!a || a.disabled) return;
        const acc = a.dataset.accion;
        if (acc === 'sap') ejecutar(sel, crearPedido);
        else if (acc === 'cita') ejecutar(sel, pedirCita);
        else if (acc === 'despachar') ejecutar(sel, o => despachar(o, false));
        else if (acc === 'ya') ejecutar(sel, o => despachar(o, true));
        else if (acc === 'flota') { C.verEnvio = sel.envio; G.ir('comercial/flota'); }
      });
      // Teclado: flechas para moverse entre tarjetas de la misma columna o entre columnas.
      root.addEventListener('keydown', e => {
        const card = e.target.closest('.cn-card'); if (!card) return;
        const li = card.parentElement, k = cols.indexOf(li.parentElement);
        // Mayús + flecha: mueve la orden de etapa, como arrastrarla.
        if (e.shiftKey && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
          e.preventDefault();
          const o = ordenes.find(x => x.id === card.dataset.oc), dest = vis(o) + (e.key === 'ArrowRight' ? 1 : -1);
          if (dest < 0 || dest > 4) return;
          const m = motivoNo(o, dest);
          if (m) { sacudir(o); aviso(m); } else if (m === '') soltarEn(o, dest).then(() => tarjetas.get(o.id)?.firstElementChild.focus({ preventScroll: true }));
          return;
        }
        let destino = null;
        if (e.key === 'ArrowDown') destino = li.nextElementSibling?.querySelector('.cn-card');
        else if (e.key === 'ArrowUp') destino = li.previousElementSibling?.querySelector('.cn-card');
        else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          const paso = e.key === 'ArrowRight' ? 1 : -1;
          for (let j = k + paso; j >= 0 && j < cols.length && !destino; j += paso) destino = G.$('.cn-card', cols[j]);
        }
        if (destino) { e.preventDefault(); destino.focus(); elegir(ordenes.find(o => o.id === destino.dataset.oc)); }
      });

      marcarFiltro(); pintarKpis(); pintarTablero(); pintarDoc();
      tarjetas.get(sel?.id)?.scrollIntoView({ block: 'nearest' });

      // El reloj sigue corriendo: salidas a su hora, entregas y facturas se reflejan solas.
      const iv = setInterval(() => {
        if (drag?.activo) return;
        if (ocupado) return;
        sincronizar(); if (!st.cambio) { pintarTablero(); return; }
        st.cambio = false; pintarKpis(); pintarTablero(); if (vista === 'doc') { const y = G.$('.cn-papel', doc)?.scrollTop || 0; pintarDoc({ animar: false }); const p = G.$('.cn-papel', doc); if (p) p.scrollTop = y; }
      }, 3000);
      ctx.alSalir(() => clearInterval(iv));
      // El stock también se mueve desde otras vistas o por el reloj, y con él el cumplimiento previsto. Un repintado por tanda.
      let porPintar = 0;
      ctx.alSalir(G.escuchar?.('inventario', () => { porPintar ||= setTimeout(() => { porPintar = 0; if (ctx.vigente() && !ocupado && !drag?.activo) pintarKpis(); }, 0); }));

      // Llega una orden nueva por CEN a los pocos segundos (una vez por sesión).
      if (!st.entrante) {
        const t = setTimeout(async () => {
          timers.delete(t);
          if (!ctx.vigente() || st.entrante) return;
          st.entrante = true;
          const o = { ...ENTRANTE, recibida: ahora(), ev: {} };
          o.lineas = ENTRANTE.lineas.map(l => nuevaLinea(o, l));
          llegaOrden(o, bandeja());
        }, 6500);
        timers.add(t);
      }
    },
  });

  // Texto del mensaje ORDERS en EANCOM D96A. UNT cuenta los segmentos desde UNH hasta UNT, ambos incluidos.
  function ediTexto(o) {
    const cad = CADENAS[o.cadena];
    const ymd = ms => { const x = new Date(ms); return `${x.getFullYear()}${String(x.getMonth() + 1).padStart(2, '0')}${String(x.getDate()).padStart(2, '0')}`; };
    const hhmm = ms => { const x = new Date(ms); return `${String(x.getHours()).padStart(2, '0')}${String(x.getMinutes()).padStart(2, '0')}`; };
    const ref = String(184200 + estado().ordenes.indexOf(o)).padStart(9, '0'); // consecutivo de la bandeja: no se repite entre órdenes
    const lib = v => String(v).replace(/[?+:']/g, '?$&'); // carácter de liberación (ISO 9735): el dato puede traer separadores
    const mensaje = [
      'UNH+1+ORDERS:D:96A:UN:EAN008',
      `BGM+220+${lib(o.oc ?? o.id)}+9`,
      `DTM+137:${ymd(o.recibida)}:102`,
      `DTM+2:${ymd(o.entrega)}${hhmm(o.entrega)}:203`,
      `NAD+BY+${cad.gln}::9`,
      `NAD+SU+${GLN_GESTO}::9`,
      `NAD+DP+${cad.glnCedi}::9`,
      'CUX+2:COP:9',
    ];
    // El original es lo que mandó la cadena: todas las líneas, aunque alguna no se pueda procesar.
    o.lineas.forEach((l, i) => { const p = G.comercial.producto(l.sku), poc = l.poc ?? (p && G.comercial.precio(p, cad.canal)); mensaje.push(`LIN+${i + 1}++${p ? eanDe(p) : lib(l.sku)}:EN`, `QTY+21:${lib(l.q)}`, ...(poc == null ? [] : [`PRI+AAA:${lib(poc)}`])); });
    mensaje.push('UNS+S', `CNT+2:${o.lineas.length}`);
    mensaje.push(`UNT+${mensaje.length + 1}+1`); // +1: el propio UNT
    const segs = [`UNB+UNOA:2+${cad.gln}:14+${GLN_GESTO}:14+${ymd(o.recibida).slice(2)}:${hhmm(o.recibida)}+${ref}`, ...mensaje, `UNZ+1+${ref}`];
    const COM = [['UNB+', 'sobre del intercambio'], ['UNH+', 'tipo de mensaje'], ['BGM+', 'número de la orden'], ['DTM+137', 'fecha de la orden'], ['DTM+2:', 'entrega pedida'],
      ['NAD+BY', 'comprador'], ['NAD+SU', 'proveedor: Gesto Agro'], ['NAD+DP', 'lugar de entrega'], ['CUX+', 'moneda'], ['LIN+', 'línea, código EAN'], ['QTY+', 'cantidad pedida'], ['PRI+', 'precio unitario'], ['CNT+', 'número de líneas'], ['UNT+', `${mensaje.length} segmentos de UNH a UNT`]];
    return segs.map(s => {
      const com = COM.find(([p]) => s.startsWith(p));
      const [tag, ...resto] = s.split('+');
      return `<div class="${tag === 'LIN' ? 'lin' : ''}"><code><span class="seg">${tag}</span><span class="sep">+</span>${G.esc(resto.join('+')).replace(/\+/g, '<span class="sep">+</span>')}<span class="sep">'</span></code><span class="com">${com ? com[1] : ''}</span></div>`;
    }).join('');
  }
})();
