//# allFunctionsCalledOnLoad
// Logística · Andenes de hoy: programación por andén (Gantt) sincronizada con una vista 3D del patio y los muelles.
// Define Gesto.logistica.turnos(), que también usa la Bodega en 3D para saber qué camión está en cada andén a las 11:20.
// Turnos, placas, transportadoras y conductores son inventados; clientes y referencias salen de datos.js.
(() => {
  'use strict';
  const G = window.Gesto;
  const L = (G.logistica = G.logistica || {});
  const PI = Math.PI;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const suave = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const hh = s => { const [h, m] = s.split(':').map(Number); return h + m / 60; };
  const AHORA = 11 + 20 / 60;
  const H0 = 3.5; let H1 = 18.5; // ventana del Gantt; H1 crece si un turno termina más tarde (un recibo corrido por un cierre en la vía)
  const horaTxt = h => { const m = Math.round(h * 60); const H = Math.floor(m / 60), M = m % 60; return `${H > 12 ? H - 12 : H}:${String(M).padStart(2, '0')} ${H >= 12 ? 'p. m.' : 'a. m.'}`; };
  const horaCorta = h => { const m = Math.round(h * 60); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };

  // ---------- programación del día ----------
  // Los despachos a clientes de Comercial (apps/flota.js, G.comercial.envios) aparecen aquí con la misma placa, pedido,
  // conductor, líneas y hora de salida de Cota. Esta tabla solo pone el andén y las horas en la bodega.
  // [id del envío en Comercial, andén, vehículo, llegada al patio, inicio, fin, corto]
  const DE_COMERCIAL = [
    ['medellin', 1, 'doble', '3:40', '3:55', '5:05', 'Agroinsumos Paisa'],
    ['yopal', 2, 'sencillo', '3:58', '4:10', '5:15', 'Casanare Agro'],
    ['pereira', 3, 'sencillo', '4:45', '5:00', '6:05', 'Café Pets'],
    ['neiva', 4, 'sencillo', '5:20', '5:35', '6:35', 'Surtiagro'],
    ['villavicencio', 1, 'sencillo', '7:35', '7:50', '8:55', 'Llanopets'],
    ['cebapets', 2, 'sencillo', '8:05', '8:15', '9:15', 'CebaPets'],
    ['d1funza', 3, 'tractomula', '9:20', '9:35', '11:00', 'D1'],
    ['olimpica', 2, 'tractomula', '10:48', '11:00', '12:25', 'Olímpica'],
  ];
  // Respaldo por si Comercial no está cargado: los mismos datos de apps/flota.js.
  const ESPEJO = {
    medellin: ['Agroinsumos Paisa', 'Medellín', 45201, 'SXT 418', 'Jhon Fredy Ruiz', [['BRFD-WADU-4', 240], ['BRFC-WADU-3', 300], ['TOMD-ADU-25', 180], ['TOMC-CAS-15', 120], ['GATI-45', 600], ['MOUS-POL-415', 960]]],
    yopal: ['Casanare Agro', 'Yopal', 45202, 'WOT 115', 'Hernán Darío Cárdenas', [['TOMD-ADU-25', 160], ['TOMC-ADU-7', 100], ['FOFI-MAN-10', 200]]],
    pereira: ['Café Pets', 'Pereira', 45203, 'TJR 664', 'Carlos Andrés Mejía', [['BRFC-WKIT-3', 90], ['BRFD-WPUP-4', 80], ['MICH-TOFU-25', 400], ['TOMC-ADU-7', 150], ['MICH-SACH-4', 1200]]],
    neiva: ['Surtiagro Huila', 'Neiva', 45204, 'SNE 902', 'Yesid Cuéllar', [['TOMD-ADU-25', 140], ['GATI-45', 500], ['BRFD-PRGR-20', 40], ['PREM-HUE-400', 400]]],
    villavicencio: ['Llanopets', 'Villavicencio', 45208, 'WFK 207', 'Édgar Monroy', [['TOMD-ADU-15', 120], ['TOMC-ADU-7', 90], ['FOFI-MAN-10', 160], ['MICH-ADU-8', 60], ['PREM-HUE-400', 300]]],
    cebapets: ['CebaPets', 'Bogotá', 45205, 'JHU 228', 'Diego Alejandro Pinzón', [['BRFC-VSEN-15', 60], ['BRFC-WADU-3', 80], ['BRFD-WADU-4', 60], ['CANL-SA-18', 20], ['MOUS-POL-415', 480]]],
    d1funza: ['D1, CEDI Funza', 'Funza', 45207, 'SRD 641', 'Freddy Alarcón', [['MPD1-ARE-45', 2400], ['MPD1-GAT-1', 1800], ['MPD1-PER-2', 1200]]],
    olimpica: ['Olímpica, CEDI Barranquilla', 'Barranquilla', 45210, 'SOK 739', 'Wilson Peña', [['MPOL-ARE-10', 1400], ['MPOL-GAT-3', 1600], ['MPOL-PER-8', 900]]],
  };
  // Turnos propios de la bodega: clientes locales que Comercial no sigue en ruta y descargues de proveedores.
  // Pedidos desde el 45301: Comercial usa del 45190 al 45299.
  // [id, andén, C/D, placa, vehículo, cliente, corto, destino u origen, cita inicio, cita fin, llegada, inicio, fin, transportadora, conductor, documento, líneas [sku, unidades], nota]
  const PROPIOS = [
    ['m1', 4, 'C', 'NHR 231', 'sencillo', 'Clínicas veterinarias (142)', 'Veterinarias', 'Ruta Bogotá norte', '7:00', '7:55', '6:50', '7:00', '7:55', 'Flota propia', 'Camilo Vargas', 45301, [['BRFC-VSEN-15', 480], ['BRFC-VURI-3', 240], ['BRFC-VREN-3', 240], ['BRFD-VGAS-4', 160], ['MOUS-POL-415', 1920]]],
    ['m2', 4, 'C', 'NPR 118', 'sencillo', 'Tiendas de barrio (1.180)', 'Tiendas de barrio', 'Ruta Sabana occidente', '9:45', '10:50', '9:40', '10:10', '11:30', 'Flota propia', 'Mauricio Pinzón', 45303, [['TOMD-ADU-15', 150], ['FOFI-MAN-10', 180], ['KING-CAF-45', 360], ['MICH-SACH-4', 1440], ['PREM-HUE-400', 600]], 'falta:FOFI-MAN-10'],
    ['m3', 4, 'C', 'TKX 090', 'sencillo', 'Clínicas veterinarias (142)', 'Veterinarias', 'Ruta Bogotá sur', '11:40', '12:40', '10:45', '11:45', '12:45', 'Rutas de la Sabana', 'Néstor Chaparro', 45305, [['BRFC-VSEN-3', 48], ['BRFC-VSEN-15', 480], ['BRFC-PCAS-10', 60], ['BRFD-WPUP-4', 160], ['MOUS-POL-415', 960]], 'El andén 4 sigue ocupado por la ruta de tiendas de barrio. El turno se corre 5 minutos y el camión ya lleva 35 minutos en el patio.'],
    ['m4', 4, 'C', 'NHR 640', 'sencillo', 'Tiendas de barrio (1.180)', 'Tiendas de barrio', 'Ruta Soacha', '15:30', '16:30', '15:15', '15:30', '16:30', 'Flota propia', 'Mauricio Pinzón', 45310, [['TOMD-ADU-15', 150], ['TOMC-ADU-7', 80], ['KING-CAF-45', 360], ['MICH-SACH-4', 1440], ['FOFI-MAN-10', 120]]],
    ['m5', 1, 'C', 'UPQ 902', 'doble', 'Agrocampo', 'Agrocampo', 'Tiendas de Bogotá', '10:40', '12:00', '10:22', '10:40', '12:00', 'Rutas de la Sabana', 'Wilmer Cárdenas', 45304, [['BRFC-WADU-3', 480], ['BRFC-WKIT-3', 240], ['BRFD-WADU-4', 320], ['BRFD-PRGR-20', 80], ['MICH-TOFU-25', 600], ['CANL-SA-18', 45], ['ARTU-CAR-1230', 720], ['BRFC-PCAS-10', 60]]],
    ['m6', 1, 'C', 'SPL 663', 'sencillo', 'Vendedores Mercado Libre', 'Mercado Libre', 'Bodega de Mercado Libre, Funza', '13:30', '14:30', '11:08', '13:30', '14:30', 'Rutas de la Sabana', 'Óscar Rincón', 45307, [['BRFC-WADU-3', 240], ['CANL-SA-18', 45], ['MICH-TOFU-25', 300], ['BRFD-WADU-4', 160], ['KING-CAF-45', 180], ['PREM-HUE-400', 600]], 'Llegó más de dos horas antes de su cita. Si se libera un andén, se puede adelantar.'],
    ['m7', 6, 'C', 'GHT 271', 'doble', 'Agrocampo', 'Agrocampo', 'Tiendas de Chía y Cajicá', '11:20', '12:40', '11:12', '11:20', '12:40', 'Rutas de la Sabana', 'Edwin Sarmiento', 45311, [['TOMD-ADU-15', 200], ['BRFC-WADU-3', 240], ['BRFD-PRGR-20', 80], ['MICH-TOFU-25', 300], ['FOFI-MAN-10', 240]]],
    ['m8', 3, 'C', 'NHR 455', 'sencillo', 'Petus by Silveragro', 'Petus', 'Bogotá', '11:10', '12:10', '11:00', '11:10', '12:10', 'Flota propia', 'Andrés Suárez', 45306, [['BRFC-WKIT-3', 240], ['BRFC-VURI-3', 240], ['BRFD-WPUP-4', 160], ['MOUS-POL-415', 1920], ['CANL-MC-18', 90], ['BRFC-PSAL-10', 60]]],
    ['m9', 3, 'C', 'MLB 902', 'sencillo', 'Clínicas veterinarias (142)', 'Veterinarias', 'Ruta Chapinero', '14:00', '15:00', '13:45', '14:00', '15:00', 'Flota propia', 'Camilo Vargas', 45308, [['BRFC-VSEN-15', 480], ['BRFC-VREN-3', 240], ['BRFD-VGAS-4', 160], ['BRFC-PCAS-10', 60]]],
    ['m10', 2, 'C', 'TJX 845', 'doble', 'Tiendas de barrio (1.180)', 'Tiendas de barrio', 'Ruta Bogotá sur', '14:30', '15:40', '14:15', '14:30', '15:40', 'Rutas de la Sabana', 'Sergio Ávila', 45309, [['TOMD-ADU-15', 250], ['TOMC-ADU-7', 160], ['FOFI-MAN-10', 240], ['GATI-45', 180], ['PREM-HUE-400', 600]]],
    ['m11', 3, 'C', 'FLR 118', 'sencillo', 'Petus by Silveragro', 'Petus', 'Bogotá', '16:30', '17:30', '16:15', '16:30', '17:30', 'Flota propia', 'Andrés Suárez', 45312, [['BRFC-WADU-3', 240], ['BRFD-WADU-4', 160], ['MICH-ADU-8', 70], ['CANL-SA-18', 45]]],
    ['d4', 6, 'D', 'NHR 377', 'sencillo', 'Devoluciones de Agrocampo', 'Devolución Agrocampo', 'Empaque averiado en transporte', '8:30', '9:15', '8:25', '8:30', '9:15', 'Flota propia', 'Andrés Suárez', 'Devolución 1127', [['BRFC-WADU-3', 24], ['MICH-TOFU-25', 30], ['KING-CAF-45', 16], ['TOMC-ADU-7', 6]]],
  ];

  // Recibos de proveedores: salen de Compras (G.compras.cargamentos), los que llegan hoy a Cota o tenían cita hoy.
  // Respaldo con las mismas cifras de apps/importaciones.js por si Compras no está cargado.
  const RESPALDO_RECIBOS = [
    { id: 'N3', numero: 'OC 4486', tipo: 'nacional', proveedor: 'Proveedor nacional de arenas', origen: 'Planta de arenas, Duitama', placa: 'SNW 338', transportador: 'Fletes Boyacá', conductor: 'Wilson Patiño', cotaH: 12 + 50 / 60, citaH: 13.5, carga: [['KING-CAF-45', 3200], ['FOFI-MAN-10', 2000]] },
    { id: 'C9', numero: 'CSNU 588102-9', tipo: 'importado', proveedor: 'Proveedor de arena de tofu en China', origen: 'Terminal de Buenaventura (SPB)', placa: 'TTQ 205', transportador: 'Carga Pacífico', conductor: 'Jhon Jairo Valencia', cotaH: 24 + 40 / 60, citaH: 14, carga: [['MICH-TOFU-25', 3600]] },
    { id: 'C10', numero: 'MSCU 640512-6', tipo: 'importado', proveedor: 'Proveedor de húmedos en Italia', origen: 'Terminal de Cartagena (SPRC)', placa: 'SXT 482', transportador: 'Logística Costa Norte', conductor: 'Édgar Mendoza', cotaH: 15 + 40 / 60, citaH: 16, carga: [['MOUS-POL-415', 12000], ['ARTU-CAR-1230', 2400]] },
    { id: 'N1', numero: 'OC 4483', tipo: 'nacional', proveedor: 'Maquila nacional de alimento seco', origen: 'Maquila, Ibagué', placa: 'WPN 760', transportador: 'Transportes Tolima Express', conductor: 'Diana Carolina Ortiz', cotaH: 16, citaH: 16.5, carga: [['TOMC-ADU-7', 1900], ['MICH-ADU-8', 1100]] },
  ];
  const horaDeMs = ms => { const d0 = new Date(G.HOY); d0.setHours(0, 0, 0, 0); return (ms - d0.getTime()) / 3.6e6; };
  const recibosHoy = () => {
    const cg = G.compras?.cargamentos;
    if (!Array.isArray(cg)) return RESPALDO_RECIBOS;
    return cg.map(c => ({ id: c.id, numero: c.numero, tipo: c.tipo, proveedor: c.proveedor, origen: c.tipo === 'importado' ? c.puerto : c.origen, placa: c.placa, transportador: c.transportador, conductor: c.conductor,
      cotaH: horaDeMs(c.cota), citaH: horaDeMs(c.cita), carga: c.carga.map(x => [x.sku, x.unidades]) }))
      .filter(r => (r.citaH >= 0 && r.citaH < 24) || (r.cotaH >= 0 && r.cotaH < 24));
  };
  const armarLineas = lin => lin.map(([sku, unidades]) => { const p = L.producto(sku); return { sku, unidades, pallets: p ? unidades / p.porPallet : 1 }; });
  // Cuando los andenes 5 y 6 están ocupados a la hora de un recibo: el que antes se desocupe y desde qué hora.
  const hueco = (ocupa, ini, dur) => [5, 6].map(a => ({ anden: a, ini: ocupa.filter(x => x.anden === a && !x.noLlega).sort((x, y) => x.ini - y.ini).reduce((h, x) => h < x.fin && h + dur > x.ini ? x.fin : h, ini) })).sort((x, y) => x.ini - y.ini)[0];
  function construirTurnos() {
    const envios = G.comercial?.envios || [];
    const deCom = DE_COMERCIAL.map(([eid, anden, vehiculo, lleg, ini, fin, corto]) => {
      const e = envios.find(x => x.id === eid);
      const [cliente, ciudad, pedido, placa, conductor, lineas] = e ? [e.cliente, e.ciudad, e.pedido, e.placa, e.conductor, e.lineas] : ESPEJO[eid];
      const salida = e?.salida ? new Date(e.salida) : null;
      const finH = salida && salida.getDate() === G.HOY.getDate() ? salida.getHours() + salida.getMinutes() / 60 - 0.05 : hh(fin);
      return { id: 'c-' + eid, envio: eid, anden, tipo: 'Cargue', placa, vehiculo, cliente, corto, destino: ciudad, cita: [hh(ini), finH], llegada: hh(lleg), ini: hh(ini), fin: finH,
        transp: 'Transportadora contratada por Comercial', conductor, documento: `Pedido de venta ${pedido}`, pedido, lineas: armarLineas(lineas), nota: '', comercial: true };
    });
    const propios = PROPIOS.map(([id, anden, tc, placa, vehiculo, cliente, corto, destino, c0, c1, lleg, ini, fin, transp, conductor, doc, lin, nota]) => {
      const tipo = tc === 'C' ? 'Cargue' : 'Descargue', lineas = armarLineas(lin);
      if (nota && nota.startsWith('falta:')) {
        const l = lineas.find(x => x.sku === nota.slice(6)), p = L.producto(l.sku);
        nota = `Faltaban ${Math.ceil(l.pallets)} pallets de ${p.corto} en el alistamiento y hubo que bajarlos del nivel 4. Va ${Math.round((hh(ini) - hh(c0)) * 60)} minutos tarde.`;
      }
      return { id, anden, tipo, placa, vehiculo, cliente, corto, destino, cita: [hh(c0), hh(c1)], llegada: hh(lleg), ini: hh(ini), fin: hh(fin), transp, conductor,
        documento: typeof doc === 'number' ? `Pedido de venta ${doc}` : doc, pedido: typeof doc === 'number' ? doc : null, numero: typeof doc === 'number' ? null : doc, lineas, nota: nota || '' };
    });
    // recibos de Compras en los andenes 5 y 6, en el primero que esté libre a la hora de su cita
    const ocupa = [...deCom, ...propios];
    const libre = (a, i, f) => !ocupa.some(T => T.anden === a && !T.noLlega && i < T.fin && f > T.ini);
    const recibos = recibosHoy().sort((a, b) => a.citaH - b.citaH).map(r => {
      const lineas = armarLineas(r.carga), pallets = lineas.reduce((s, l) => s + l.pallets, 0);
      const noLlega = r.cotaH >= 24, dur = clamp(0.4 + pallets * 0.035, 0.8, 2.2);
      let ini = noLlega ? r.citaH : Math.max(r.citaH, r.cotaH + 0.15);
      let anden = [5, 6].find(a => libre(a, ini, ini + dur));
      if (!anden) ({ anden, ini } = noLlega ? { anden: 6, ini } : hueco(ocupa, ini, dur));
      const marcas = [...new Set(lineas.map(l => L.marca(L.producto(l.sku)?.marca).nombre))].slice(0, 2).join(' y ');
      const llegaTxt = `${r.cotaH >= 24 ? 'mañana' : 'hoy'} a las ${horaCorta(r.cotaH % 24)}`;
      const T = { id: 'r-' + r.id, anden, tipo: 'Descargue', placa: r.placa || 'Por asignar', vehiculo: r.tipo === 'importado' ? 'contenedor' : 'tractomula',
        cliente: r.proveedor, corto: marcas, destino: r.origen, cita: [r.citaH, r.citaH + dur], llegada: noLlega ? 99 : r.cotaH, ini, fin: ini + dur,
        transp: r.transportador || 'Por asignar', conductor: r.conductor || 'Por asignar', documento: r.tipo === 'importado' ? `Contenedor ${r.numero}` : r.numero, numero: r.numero,
        lineas, compras: true, noLlega, cotaH: r.cotaH,
        nota: noLlega ? `No alcanza la cita de hoy: llega a Cota ${llegaTxt}. Compras lo sigue en Cargamentos en camino; hay que darle un turno nuevo.`
          : r.cotaH > r.citaH ? `Llega ${llegaTxt}, después de su cita de las ${horaCorta(r.citaH)}.` : `Llega a Cota ${llegaTxt}. Dato de Compras.` };
      ocupa.push(T);
      return T;
    });
    const todos = [...ocupa].sort((a, b) => a.anden - b.anden || a.ini - b.ini);
    todos.forEach(T => {
      T.previo = T.fin <= AHORA; // su carga ya está en el stock con el que arranca la demo
      T.retraso = T.noLlega ? 0 : Math.round((T.ini - T.cita[0]) * 60);
      T.pallets = Math.max(1, Math.ceil(T.lineas.reduce((s, l) => s + l.pallets, 0) - 0.02));
      const v = L.vehiculos[T.vehiculo];
      if (T.tipo === 'Cargue' && T.pallets > v.cap) console.warn(`Turno ${T.placa}: ${T.pallets} pallets no caben en ${v.nombre} (${v.cap}).`);
      const kg = T.lineas.reduce((s, l) => s + l.unidades * (L.producto(l.sku)?.kg || 0), 0);
      if (kg > v.kg) console.warn(`Turno ${T.placa}: ${Math.round(kg)} kg superan la carga de ${v.nombre} (${v.kg} kg).`);
    });
    void recibos;
    return todos;
  }
  let _turnos;
  L.turnos = () => (_turnos ??= construirTurnos());
  L.estadoTurno = (T, h) => (T.noLlega ? 'reprogramado' : h < T.llegada ? 'programado' : h < T.ini ? 'patio' : h < T.fin ? 'muelle' : 'terminado');
  // Inventario: al terminar cada turno propio (cargue de pedidos propios o recibo de Compras) se mueve G.inventario.
  // Los despachos de pedidos de Comercial los descuenta Comercial cuando sale el camión.
  L.horaReloj = () => (G.reloj ? G.reloj.horas() : AHORA);
  let aplicados = new Set(), enlazados = new Set(); // turnos que ya movieron inventario · despachos que ya pasaron por su turno
  L.sincronizar = (h = L.horaReloj()) => {
    if (!G.inventario) return;
    // Un despacho que no alcanzó a liberar su turno (falló el aviso) se enlaza aquí, antes de descontar nada.
    for (const d of G.despachos?.lista || []) if (!enlazados.has(d.id)) { try { L.liberar(d); enlazados.add(d.id); } catch (e) { /* se reintenta en el siguiente segundo */ } }
    for (const T of L.turnos()) {
      // Un recibo no entra antes de que su camión llegue a Cota (cotaH, dato de Compras), diga lo que diga la programación.
      if (T.comercial || T.noLlega || T.previo || T.fin > h || T.cotaH > h || aplicados.has(T.id)) continue;
      const carg = T.tipo === 'Cargue';
      // Se marca después de asentar: si SAP falla a mitad, no queda nada a medias y se reintenta en el siguiente segundo.
      try {
        G.inventario.asentar(carg ? T.pedido : T.id, T.lineas.map(l => ({ sku: l.sku, unidades: (carg ? -1 : 1) * l.unidades })), carg ? 'Cargue' : 'Recibo', carg ? `Pedido ${T.pedido}` : T.numero || T.documento);
        aplicados.add(T.id); T.falloSap = '';
      } catch (err) {
        if (T.falloSap) continue; // ya se dijo
        T.falloSap = `SAP no registró ${carg ? 'el cargue' : 'el recibo'} de ${T.placa}. Gesto lo sigue intentando.`;
        console.error(err); setTimeout(() => T.falloSap && G.toast(T.falloSap), 0); // un instante después: puede estar cambiando la vista
      }
    }
  };
  // Con Pedidos o la Bodega todavía por llegar se armarían los turnos de respaldo, y quedarían así toda la sesión.
  G.escuchar?.('al-dia', () => { if (G.lista('andenes')) L.sincronizar(); });
  // Al reiniciar la demo, la programación vuelve a la de las 11:20 (deshace turnos movidos y andenes liberados).
  G.escuchar?.('reinicio', () => { aplicados = new Set(); enlazados = new Set(); _turnos = undefined; });
  // Compras movió la llegada de un cargamento (cierre en la vía): su turno toma la hora nueva si el camión no estaba en el andén.
  G.escuchar?.('cargamento', ({ id }) => {
    const T = _turnos?.find(x => x.id === 'r-' + id), N = T && construirTurnos().find(x => x.id === T.id);
    if (!N || (!T.noLlega && L.horaReloj() >= T.ini)) return;
    const dur = N.fin - N.ini;
    ['llegada', 'noLlega', 'cotaH', 'nota'].forEach(k => { T[k] = N[k]; });
    Object.assign(T, N.noLlega ? { ini: N.ini } : hueco(_turnos.filter(x => x !== T), Math.max(N.cita[0], N.llegada + 0.15, T.aMano ?? 0), dur));
    T.fin = T.ini + dur; T.retraso = N.noLlega ? 0 : Math.round((T.ini - T.cita[0]) * 60);
  });
  G.escuchar?.('aviso-bodega', d => { const T = L.turnos().find(x => x.id === 'r-' + d.id); if (T && !/^Compras avisó/.test(T.nota)) T.nota = `Compras avisó a las ${horaCorta(L.horaReloj())}. ${T.nota}`; });
  L.avance = (T, h) => clamp((h - T.ini) / (T.fin - T.ini), 0, 1);

  // ---------- despachos (G.despachos, datos.js) ----------
  // Clave de G.ciudades para el destino de un turno ('Ruta Bogotá norte' → 'bogota'); si no se reconoce, Bogotá.
  const sinTilde = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, '');
  L.claveCiudad = texto => Object.keys(G.ciudades).find(k => k !== 'cota' && sinTilde(texto).includes(k.toLowerCase())) || 'bogota';
  // Turno que corresponde a un despacho: el que trae (turno), el que ya liberó, el del envío de Comercial o el que
  // estaba en el andén (anden, de 1 a 6) a la hora de salida.
  L.turnoDeDespacho = d => {
    const Ts = L.turnos();
    const T = Ts.find(x => (d.turno && x.id === d.turno) || x.liberadoPor === d.id) || (d.envio && Ts.find(x => x.envio === d.envio));
    if (T || !d.anden) return T || null;
    const h = horaDeMs(d.salida ?? G.reloj.ahora());
    return Ts.find(x => x.anden === +d.anden && x.tipo === 'Cargue' && (!d.pedido || x.pedido === +d.pedido) && L.estadoTurno(x, h) === 'muelle') || null;
  };
  // Un despacho libera el andén: el turno termina a la hora de salida y su carga no se vuelve a descontar del
  // inventario (ya la descontó G.despachos.crear). Solo si el camión estaba en el andén.
  L.liberar = d => {
    const T = L.turnoDeDespacho(d), h = horaDeMs(d.salida ?? G.reloj.ahora());
    if (!T || T.liberadoPor || L.estadoTurno(T, h) !== 'muelle') return null;
    // Un segundo antes: G.reloj.horas() no cuenta milisegundos y el turno debe verse terminado de inmediato.
    T.fin = Math.max(T.ini + 0.02, h - 1 / 3600); T.liberadoPor = d.id; aplicados.add(T.id);
    return T;
  };
  G.escuchar?.('despacho', d => { L.liberar(d); enlazados.add(d.id); });

  // ---------- estilos ----------
  G.estilo('andenes', `
    .and{display:grid;grid-template-rows:auto minmax(260px,1fr) auto;gap:14px;height:100%;min-height:600px}
    .and-cab{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;flex-wrap:wrap}
    .and-cab h1{font-size:22px;letter-spacing:-.02em}
    .and-cab p{color:var(--tinta-2);font-size:13px;margin-top:2px}
    .and-kpis{display:flex;gap:10px;flex-wrap:wrap}
    .and-kpi{background:#fff;border:1px solid var(--linea);border-radius:12px;padding:9px 14px;min-width:132px;display:grid;gap:1px}
    .and-kpi span{font-size:12px;color:var(--tinta-2)}
    .and-kpi b{font-size:22px;font-weight:600;letter-spacing:-.02em;line-height:1.15;font-variant-numeric:tabular-nums}
    .and-kpi small{font-size:11.5px;color:var(--tinta-3)}
    .and-kpi small.mal{color:var(--mal-t)} .and-kpi small.alerta{color:var(--alerta-t)} .and-kpi small.ok{color:var(--ok-t)}
    .and-medio{display:grid;grid-template-columns:minmax(0,1fr) 360px;gap:14px;min-height:0}
    .and-vista{position:relative;border-radius:var(--radio);border:1px solid var(--linea);background:#EDF0EC;overflow:hidden;min-height:260px}
    .and-vista canvas{display:block;outline:none}
    .and-vista canvas:focus-visible{outline:2px solid var(--ac);outline-offset:-3px}
    .and-etqs{position:absolute;inset:0;pointer-events:none}
    .and-hora{position:absolute;left:12px;top:12px;display:flex;align-items:center;gap:10px;background:rgba(255,255,255,.95);border:1px solid var(--linea);border-radius:10px;padding:7px 12px;font-size:12.5px;color:var(--tinta-2);box-shadow:var(--sombra);z-index:4}
    .and-hora b{font-size:17px;color:var(--tinta);font-weight:600;font-variant-numeric:tabular-nums;letter-spacing:-.01em}
    .and-ctrl{position:absolute;right:12px;top:12px;display:flex;gap:8px;z-index:4}
    .and-ctrl .btn-sec{background:rgba(255,255,255,.96)!important;padding:7px 12px!important;font-size:12.5px}
    .and-ctrl .btn-sec[aria-pressed=true]{border-color:var(--ac)!important;color:var(--ac)!important;font-weight:600}
    .and-patio{position:absolute;left:12px;bottom:12px;background:rgba(255,255,255,.96);border:1px solid var(--linea);border-radius:12px;padding:10px 12px;box-shadow:var(--sombra);z-index:4;width:258px}
    .and-patio h3{font-size:13px;display:flex;justify-content:space-between;align-items:baseline}
    .and-patio h3 span{font-weight:400;color:var(--tinta-3);font-size:11.5px}
    .and-patio ul{list-style:none;margin:6px 0 0;padding:0;display:grid;gap:2px}
    .and-patio li button{display:grid!important;grid-template-columns:62px 1fr auto;gap:8px;align-items:center;width:100%;padding:4px 6px!important;margin:0 -6px;border-radius:7px;font-size:12px;width:calc(100% + 12px)}
    .and-patio li button:hover{background:var(--panel-2)!important}
    .and-patio li b{font-variant-numeric:tabular-nums}
    .and-patio li span{color:var(--tinta);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.25}
    .and-patio li span small{display:block;color:var(--tinta-3);font-size:11px}
    .and-patio .vacio{font-size:12px;color:var(--tinta-3);margin-top:4px}
    .and-cargando{position:absolute;inset:0;display:grid;place-items:center;color:var(--tinta-2)}
    .and-camion{background:#fff;border:1px solid var(--linea);border-radius:7px;padding:1px 6px 2px;font:600 11px/1.35 var(--fuente);white-space:nowrap;box-shadow:0 3px 10px rgba(24,33,28,.13);pointer-events:auto;cursor:pointer;display:flex;align-items:center;gap:6px;transform:translateY(-4px);font-variant-numeric:tabular-nums;transition:background .15s,color .15s}
    .and-camion i{width:7px;height:7px;border-radius:50%;background:var(--c);flex:none}
    .and-camion small{font-weight:400;color:var(--tinta-2)}
    .and-camion.sel{background:var(--tinta);color:#fff;border-color:var(--tinta)}
    .and-camion.sel small{color:rgba(255,255,255,.75)}
    .and-det{display:flex;flex-direction:column;min-height:0;overflow:hidden;padding:0}
    .and-det-cab{padding:16px 18px 12px;border-bottom:1px solid var(--linea)}
    .and-det-cab .fila{display:flex;align-items:center;justify-content:space-between;gap:8px}
    .and-det-cab h2{font-size:22px;letter-spacing:-.01em;font-variant-numeric:tabular-nums}
    .and-det-cab p{font-size:12.5px;color:var(--tinta-2);margin-top:2px}
    .and-det-cuerpo{padding:12px 18px 16px;overflow:auto;min-height:0;display:grid;gap:12px;align-content:start}
    .and-cli{font-size:15px;font-weight:600;line-height:1.3}
    .and-cli small{display:block;font-weight:400;color:var(--tinta-2);font-size:12.5px}
    .and-horas{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
    .and-horas div{background:var(--hundido);border-radius:9px;padding:7px 9px;font-size:11.5px;color:var(--tinta-3)}
    .and-horas b{display:block;font-size:14px;color:var(--tinta);font-weight:600;font-variant-numeric:tabular-nums}
    .and-horas .mal b{color:var(--mal-t)}
    .and-avance{display:grid;gap:5px;font-size:12.5px;color:var(--tinta-2)}
    .and-avance .fila{display:flex;justify-content:space-between}
    .and-avance b{color:var(--tinta);font-variant-numeric:tabular-nums}
    .and-nota{font-size:12.5px;line-height:1.45;padding:9px 11px;border-radius:9px;background:var(--hundido);color:var(--tinta)}
    .and-nota.mal{background:rgba(210,70,60,.07)} .and-nota.alerta{background:rgba(201,138,14,.09)}
    .and-det table td,.and-det table th{padding:5px 4px;font-size:12px}
    .and-det table td:first-child{display:flex;align-items:center;gap:7px}
    .and-det table i{width:8px;height:8px;border-radius:2px;background:var(--c);flex:none}
    .and-datos{display:grid;grid-template-columns:96px 1fr;gap:4px 10px;font-size:12px;margin:0}
    .and-datos dt{color:var(--tinta-3)} .and-datos dd{margin:0}
    .and-gantt{padding:14px 18px 12px}
    .and-gantt .panel-cab{margin-bottom:8px}
    .gnt{position:relative;--lab:132px;user-select:none}
    .gnt-eje{position:relative;height:22px;margin-left:var(--lab);border-bottom:1px solid var(--linea);cursor:ew-resize}
    .gnt-eje span{position:absolute;bottom:4px;transform:translateX(-50%);font-size:11px;color:var(--tinta-3);font-variant-numeric:tabular-nums}
    .gnt-fila{display:grid;grid-template-columns:var(--lab) 1fr;align-items:center;height:36px;border-bottom:1px solid var(--linea)}
    .gnt-fila:last-child{border-bottom:0}
    .gnt-lab{font-size:12.5px;font-weight:600;line-height:1.2}
    .gnt-lab small{display:block;font-weight:400;color:var(--tinta-3);font-size:11px}
    .gnt-pista{position:relative;height:100%}
    .gnt-pista::before{content:'';position:absolute;inset:0;background:repeating-linear-gradient(90deg,transparent 0,transparent calc(100%/15 - 1px),rgba(24,33,28,.045) calc(100%/15 - 1px),rgba(24,33,28,.045) calc(100%/15));background-position:calc(100%/30) 0}
    .gnt-turno{position:absolute;top:6px;bottom:6px;border-radius:7px;font-size:11.5px;line-height:1.15;padding:0 8px!important;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;display:flex!important;align-items:center;gap:6px;border:1px solid var(--linea-2)!important;background:#fff!important;color:var(--tinta)!important;transition:box-shadow .15s,transform .15s;z-index:2}
    .gnt-turno b{font-weight:600;font-variant-numeric:tabular-nums}
    .gnt-turno span{color:var(--tinta-2);overflow:hidden;text-overflow:ellipsis}
    .gnt-turno:hover{box-shadow:0 3px 10px rgba(24,33,28,.15);z-index:3}
    .gnt-turno.terminado{background:var(--verde-claro)!important;border-color:transparent!important;color:#3D5A49!important}
    .gnt-turno.terminado.desc{background:#E6E9E7!important}
    .gnt-turno.muelle{background:var(--ac)!important;border-color:var(--ac)!important;color:#fff!important}
    .gnt-turno.muelle span{color:rgba(255,255,255,.82)}
    .gnt-turno.muelle.desc{background:#3F4F5A!important;border-color:#3F4F5A!important}
    .gnt-turno.muelle::after{content:'';position:absolute;inset:0 0 0 var(--av);background:rgba(255,255,255,.2);pointer-events:none}
    .gnt-turno.tarde{box-shadow:inset 3px 0 0 var(--mal)}
    .gnt-turno.reprogramado{background:repeating-linear-gradient(135deg,#fff 0 6px,rgba(201,138,14,.1) 6px 12px)!important;border:1.5px dashed var(--alerta)!important;color:var(--tinta-2)!important}
    .gnt-turno.sel{outline:2px solid var(--tinta);outline-offset:1px;z-index:4}
    .gnt-plan{position:absolute;top:5px;bottom:5px;border:1.5px dashed rgba(24,33,28,.25);border-radius:7px;pointer-events:none}
    .gnt-retraso{position:absolute;top:13px;bottom:13px;background:repeating-linear-gradient(135deg,rgba(210,70,60,.55) 0 3px,transparent 3px 6px);border-radius:3px;pointer-events:none}
    .gnt-espera{position:absolute;bottom:4px;height:3px;border-radius:2px;background:repeating-linear-gradient(90deg,var(--alerta) 0 4px,transparent 4px 7px);pointer-events:none}
    .gnt-ahora,.gnt-cursor{position:absolute;top:0;bottom:0;width:0;pointer-events:none;z-index:5}
    .gnt-ahora{border-left:2px solid var(--mal)}
    .gnt-ahora span{position:absolute;top:-1px;left:-1px;transform:translateX(-50%);background:var(--mal-t);color:#fff;font-size:10.5px;font-weight:600;border-radius:5px;padding:1px 6px;white-space:nowrap}
    .gnt-cursor{border-left:2px dashed var(--tinta)}
    .gnt-cursor button{position:absolute;top:0;left:0;transform:translateX(-50%);background:var(--tinta)!important;color:#fff!important;font-size:10.5px;font-weight:600;border-radius:5px;padding:1px 6px!important;white-space:nowrap;pointer-events:auto;cursor:ew-resize;font-variant-numeric:tabular-nums}
    .gnt-turno{cursor:pointer}
    .gnt-turno.movible{cursor:grab}
    .gnt-turno.movible:hover{transform:translateY(-1px)}
    .gnt-turno.arrastrando{cursor:grabbing;transition:none;z-index:6;box-shadow:0 8px 22px rgba(24,33,28,.25);transform:translateY(-2px)}
    .gnt-turno.choca{background:#FBE5E3!important;border-color:var(--mal)!important;color:var(--mal-t)!important;animation:gnt-tiembla .12s linear infinite alternate}
    .gnt-turno.choque-con{outline:2px dashed var(--mal);outline-offset:1px;z-index:5}
    .gnt-turno.invita{animation:gnt-invita 1.1s ease-in-out 2;box-shadow:0 0 0 3px rgba(31,107,67,.35)}
    .gnt-etq{position:absolute;top:-15px;background:var(--tinta);color:#fff;font-size:11px;font-weight:600;line-height:1.5;padding:0 7px;border-radius:6px;white-space:nowrap;pointer-events:none;z-index:8;font-variant-numeric:tabular-nums}
    .gnt-etq.mal{background:var(--mal)}
    .gnt-ayuda{display:block;font-size:12px;font-weight:400;color:var(--tinta-3);margin-top:1px}
    @keyframes gnt-tiembla{from{transform:translate(-1.5px,-2px)}to{transform:translate(1.5px,-2px)}}
    @keyframes gnt-invita{0%,100%{transform:none}25%{transform:translateX(7px)}75%{transform:translateX(-7px)}}
    .and-camion:hover,.and-camion.hover{background:var(--verde-claro);border-color:var(--verde)}
    .and-camion.sel:hover,.and-camion.sel.hover{background:var(--tinta)}
    .and-vista canvas.mano{cursor:pointer}
    .and-patio li button{cursor:pointer}
    @media (prefers-reduced-motion:reduce){.gnt-turno.choca,.gnt-turno.invita{animation:none}}
    .gnt-ley{display:flex;gap:14px;font-size:11.5px;color:var(--tinta-2);flex-wrap:wrap}
    .gnt-ley span{display:inline-flex;align-items:center;gap:6px}
    .gnt-ley i{width:16px;height:9px;border-radius:3px;background:var(--c);border:1px solid var(--b,transparent)}
    @media (max-height:860px){.and{gap:10px}.and-cab h1{font-size:19px}.and-kpi{padding:7px 12px}.and-kpi b{font-size:19px}.gnt-fila{height:31px}.gnt-turno{top:4px;bottom:4px}.and-gantt{padding:10px 16px 8px}.and-patio{width:260px}}
    @container (max-width:1300px){.and-medio{grid-template-columns:minmax(0,1fr) 320px}.and-kpi{min-width:112px}}
    @container (max-width:820px){.and-ctrl{left:12px;right:auto;top:60px}}
    /* en el teléfono: patio, detalle y programación, una debajo de otra; el Gantt se recorre hacia los lados con el andén fijo */
    @container (max-width:760px){.and{height:auto;min-height:0;grid-template-columns:minmax(0,1fr)}.and-medio{grid-template-columns:minmax(0,1fr)}.and-kpis{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));flex:1 1 100%}.and-kpi{align-content:start;min-width:0}.and-vista{min-height:430px}.and-gantt .panel-cab{flex-wrap:wrap}
      .gnt-caja{overflow-x:auto;scroll-padding-left:110px}.gnt{--lab:104px;min-width:860px}.gnt-lab{position:sticky;left:0;z-index:7;align-self:stretch;display:grid;align-content:center;background:#fff}}
  `);

  const ESTADO = {
    programado: ['Programado', '', 'var(--tinta-3)'],
    patio: ['En el patio', 'alerta', 'var(--alerta)'],
    muelle: ['En el andén', 'ac', 'var(--ok)'],
    terminado: ['Terminado', 'ok', 'var(--tinta-3)'],
    reprogramado: ['No llega hoy', 'alerta', 'var(--alerta)'],
  };
  const verbo = T => (T.tipo === 'Cargue' ? 'Cargando' : 'Descargando');
  // Indicadores a la hora h (la hora real o la que se eligió en el Gantt)
  const kpisHtml = h => {
    const Ts = L.turnos();
    const cargues = Ts.filter(T => T.tipo === 'Cargue'), desc = Ts.length - cargues.length;
    const iniciados = Ts.filter(T => T.ini <= h);
    const retProm = iniciados.length ? iniciados.reduce((s, T) => s + Math.max(0, T.retraso), 0) / iniciados.length : 0;
    const patio = Ts.filter(T => L.estadoTurno(T, h) === 'patio');
    const maxEsp = patio.length ? Math.max(...patio.map(T => (h - T.llegada) * 60)) : 0;
    const desp = cargues.reduce((s, T) => s + Math.round(L.avance(T, h) * T.pallets), 0), despTot = cargues.reduce((s, T) => s + T.pallets, 0);
    const termin = Ts.filter(T => T.fin <= h && !T.noLlega).length;
    const kpi = (l, v, n, tono = '') => `<div class="and-kpi"><span>${l}</span><b>${v}</b><small class="${tono}">${n}</small></div>`;
    return kpi('Turnos del día', Ts.length, `${cargues.length} cargues y ${desc} descargues`)
      + kpi(`Terminados a las ${horaCorta(h)}`, `${termin} de ${Ts.length}`, `${Ts.filter(T => L.estadoTurno(T, h) === 'muelle').length} en los andenes`)
      + kpi('Pallets despachados', `${desp} de ${despTot}`, G.pct(despTot ? desp / despTot * 100 : 0, 0) + ' del día')
      + kpi('En el patio', patio.length, patio.length ? `el que más espera lleva ${Math.round(maxEsp)} min` : 'nadie espera', patio.length ? 'alerta' : 'ok')
      + kpi('Retraso promedio', `${Math.round(retProm)} min`, 'en los turnos ya iniciados', retProm > 10 ? 'alerta' : 'ok');
  };

  G.registrar('andenes', {
    html: () => {
      return `<div class="and">
        <header class="and-cab">
          <div><div class="rep-fila-tit"><h1 data-foco tabindex="-1">Andenes de hoy</h1>${G.reporte?.boton('andenes', 'Generar reporte') || ''}</div><p>Bodega J156, Cota · ${G.fecha(G.HOY)} de ${G.HOY.getFullYear()} · 6 andenes</p></div>
          <div class="and-kpis" id="and-kpis">${kpisHtml(L.horaReloj())}</div>
        </header>
        <div class="and-medio">
          <div class="and-vista" id="and-vista">
            <div class="and-cargando"><span><span class="girando"></span> Cargando el patio en 3D</span></div>
            <div class="and-hora" id="and-hora"></div>
            <div class="and-ctrl"><button class="btn-sec" id="and-play" aria-pressed="false">Reproducir el día</button><button class="btn-sec" id="and-ahora">Volver a ahora</button></div>
            <div class="and-patio" id="and-patio"></div>
          </div>
          <aside class="panel and-det" id="and-det" aria-label="Detalle del turno" aria-live="polite"></aside>
        </div>
        <section class="panel and-gantt">
          <div class="panel-cab"><div><h2>Programación por andén</h2><small class="gnt-ayuda">Clic en un turno para ver el camión · arrastra los programados para moverlos</small></div>
            <div class="gnt-ley"><span><i style="--c:var(--ac)"></i>Cargue</span><span><i style="--c:#3F4F5A"></i>Descargue</span><span><i style="--c:var(--verde-claro)"></i>Terminado</span><span><i style="--c:#fff;--b:var(--linea-2)"></i>Programado</span><span><i style="--c:transparent;--b:rgba(24,33,28,.3)"></i>Cita original</span><span><i style="--c:repeating-linear-gradient(135deg,rgba(210,70,60,.6) 0 3px,transparent 3px 6px)"></i>Retraso</span><span><i style="--c:repeating-linear-gradient(90deg,var(--alerta) 0 4px,transparent 4px 7px);height:3px"></i>Espera en el patio</span></div></div>
          <div class="gnt-caja"><div class="gnt" id="gnt"></div></div>
        </section>
      </div>`;
    },

    async montar(root, ctx) {
      const $ = s => G.$(s, root);
      const Ts = L.turnos();
      const limpiezas = [];
      ctx.alSalir(() => limpiezas.splice(0).reverse().forEach(f => { try { f(); } catch (e) { console.error(e); } }));
      const on = (el, ev, fn, op) => { el.addEventListener(ev, fn, op); limpiezas.push(() => el.removeEventListener(ev, fn, op)); };
      L.sincronizar();
      let ahora = L.horaReloj(), vista = ahora, jugando = false, sel = null, vivo = true;
      const pctX = h => (h - H0) / (H1 - H0) * 100;
      // Se pueden mover los turnos que no han empezado (los de Comercial se mueven desde Pedidos en ruta).
      const movible = T => !T.noLlega && !T.comercial && T.ini > ahora + 0.01;

      // ---------- Gantt ----------
      const gnt = $('#gnt');
      const pintarGantt = () => {
        H1 = Math.max(18.5, ...Ts.filter(T => !T.noLlega).map(T => Math.ceil(T.fin * 2) / 2));
        const horas = []; for (let h = 4; h < H1; h++) horas.push(h);
        gnt.innerHTML = `<div class="gnt-eje" id="gnt-eje">${horas.filter(h => Math.abs(h - ahora) > 0.45).map(h => `<span style="left:${pctX(h)}%">${h}:00</span>`).join('')}</div>
          ${[1, 2, 3, 4, 5, 6].map(a => `<div class="gnt-fila"><div class="gnt-lab">Andén ${a}<small>${a <= 4 ? 'Despacho' : a === 5 ? 'Recepción' : 'Recepción y despacho'}</small></div><div class="gnt-pista">${Ts.filter(T => T.anden === a).map(T => {
            const est = L.estadoTurno(T, ahora), av = L.avance(T, ahora);
            const desv = T.retraso >= 10;
            return `${desv ? `<i class="gnt-plan" style="left:${pctX(T.cita[0])}%;width:${pctX(T.cita[1]) - pctX(T.cita[0])}%"></i>` : ''}
              ${T.ini - T.llegada > 0.34 && T.llegada < ahora ? `<i class="gnt-espera" style="left:${pctX(T.llegada)}%;width:${pctX(Math.min(T.ini, Math.max(ahora, T.llegada))) - pctX(T.llegada)}%"></i>` : ''}
              ${T.retraso >= 10 ? `<i class="gnt-retraso" style="left:${pctX(T.cita[0])}%;width:${pctX(T.ini) - pctX(T.cita[0])}%"></i>` : ''}
              <button class="gnt-turno ${est} ${T.tipo === 'Descargue' ? 'desc' : ''} ${T.retraso >= 10 ? 'tarde' : ''} ${sel === T ? 'sel' : ''} ${movible(T) ? 'movible' : ''}" data-turno="${T.id}" title="${movible(T) ? 'Clic: ver el camión · arrastra: mover el turno' : 'Clic: ver el camión'}" style="left:${pctX(T.ini)}%;width:${pctX(T.fin) - pctX(T.ini)}%;--av:${av * 100}%" aria-label="${T.tipo} ${T.placa}, ${G.esc(T.cliente)}, de ${horaCorta(T.ini)} a ${horaCorta(T.fin)}, ${ESTADO[est][0]}${T.retraso >= 5 ? `, ${T.retraso} minutos tarde` : ''}"><b>${T.placa}</b><span>${G.esc(T.corto)}</span></button>`;
          }).join('')}</div></div>`).join('')}
          <div class="gnt-ahora" style="left:calc(var(--lab) + (100% - var(--lab)) * ${pctX(ahora) / 100})"><span>Ahora ${horaCorta(ahora)}</span></div>
          <div class="gnt-cursor" id="gnt-cursor" ${Math.abs(vista - ahora) < 0.02 ? 'hidden' : ''} style="left:calc(var(--lab) + (100% - var(--lab)) * ${pctX(vista) / 100})"><button role="slider" aria-label="Hora de la vista 3D" aria-valuemin="${H0}" aria-valuemax="${H1}" aria-valuenow="${vista.toFixed(2)}" aria-valuetext="${horaCorta(vista)}">${horaCorta(vista)}</button></div>`;
      };
      const moverCursor = () => {
        const c = $('#gnt-cursor'); if (!c) return;
        c.hidden = Math.abs(vista - ahora) < 0.02;
        c.style.left = `calc(var(--lab) + (100% - var(--lab)) * ${pctX(vista) / 100})`;
        const b = c.firstElementChild; b.textContent = horaCorta(vista); b.setAttribute('aria-valuenow', vista.toFixed(2)); b.setAttribute('aria-valuetext', horaCorta(vista));
      };
      let kpiClave = '';
      const pintarKpis = () => { const k = horaCorta(vista); if (k === kpiClave) return; kpiClave = k; $('#and-kpis').innerHTML = kpisHtml(vista); };
      const pintarHora = () => {
        const d = vista - ahora;
        const txt = Math.abs(d) < 0.02 ? 'En vivo' : d > 0 ? 'Proyección: cursor sobre la programación' : 'Repetición: cursor sobre lo que pasó';
        $('#and-hora').innerHTML = `<i class="punto" style="${Math.abs(d) < 0.02 ? '' : 'background:var(--tinta-3);box-shadow:none'}"></i><b>${horaTxt(vista)}</b><span>${txt}</span>`;
      };
      const pintarPatio = () => {
        const p = Ts.filter(T => L.estadoTurno(T, vista) === 'patio').sort((a, b) => a.llegada - b.llegada);
        G.refrescar($('#and-patio'), `<h3>En el patio <span>${p.length ? `${p.length} camiones esperan` : 'nadie espera'}</span></h3>${p.length ? `<ul>${p.map(T => `<li><button data-turno="${T.id}"><b>${T.placa}</b><span>${G.esc(T.corto)}<small>Andén ${T.anden} a las ${horaCorta(T.ini)}</small></span><span class="chip ${(vista - T.llegada) * 60 > 30 ? 'alerta' : ''}">${Math.round((vista - T.llegada) * 60)} min</span></button></li>`).join('')}</ul>` : '<p class="vacio">Todos los camiones que llegaron ya tienen andén.</p>'}`);
      };

      // ---------- detalle del turno ----------
      const pintarDetalle = () => {
        const T = sel, el = $('#and-det');
        if (!T) { el.innerHTML = '<div class="and-det-cuerpo"><p class="sutil">Elige un turno en la programación o un camión en el patio.</p></div>'; return; }
        const hv = vivo ? ahora : vista, est = L.estadoTurno(T, hv), av = L.avance(T, hv), hechos = Math.round(av * T.pallets);
        const [nomEst, tono] = ESTADO[est];
        const v = L.vehiculos[T.vehiculo];
        const carg = T.tipo === 'Cargue';
        const espera = est === 'patio' ? Math.round((hv - T.llegada) * 60) : 0;
        let accion = '';
        const estAhora = L.estadoTurno(T, ahora);
        if (estAhora === 'muelle') accion = `<button class="btn" data-acc="camion">${carg ? 'Despachar el camión' : 'Cerrar el descargue'}</button><button class="btn-sec" data-acc="bodega">Ver el andén en la bodega 3D</button>`;
        else if (est === 'muelle') accion = `<p class="sutil peq">La bodega 3D muestra la operación de ahora (${horaCorta(ahora)}), no la de las ${horaCorta(hv)}.</p>`;
        else if (est === 'patio') accion = `<button class="btn" data-acc="avisar">Avisarle al conductor por WhatsApp</button>`;
        else if (est === 'programado') accion = `<button class="btn-sec" data-acc="reprogramar">Proponer otro horario</button>`;
        else if (est === 'reprogramado') accion = `<button class="btn" data-acc="turnoManana">Asignarle turno mañana</button>`;
        else accion = `<button class="btn-sec" data-acc="remision">Ver la remisión</button>`;
        if (T.comercial) accion += `<p class="sutil peq" style="flex-basis:100%">Comercial sigue este despacho en Pedidos en ruta.</p>`;
        if (T.retraso >= 5 && est !== 'terminado' && carg) accion += `<button class="btn-sec" data-acc="cliente">Avisarle a ${G.esc(T.corto)}</button>`;
        el.innerHTML = `<div class="and-det-cab"><div class="fila"><h2>${T.placa}</h2><span class="chip ${tono}">${est === 'muelle' ? verbo(T) : nomEst}</span></div>
            <p>${T.tipo} en el andén ${T.anden} · ${v.nombre}</p></div>
          <div class="and-det-cuerpo">
            <div class="and-cli">${G.esc(T.cliente)}<small>${G.esc(T.destino)} · ${T.documento}</small></div>
            <div class="and-horas">
              <div>Cita<b>${horaCorta(T.cita[0])}</b></div>
              ${T.noLlega ? `<div class="mal">Llega a Cota<b>${T.cotaH >= 24 ? 'mañana ' : ''}${horaCorta(T.cotaH % 24)}</b></div><div>Turno<b>Por asignar</b></div>` : `<div class="${T.retraso >= 10 ? 'mal' : ''}">${est === 'programado' || est === 'patio' ? 'Inicio previsto' : 'Inició'}<b>${horaCorta(T.ini)}${T.retraso >= 5 ? ` · +${T.retraso}` : ''}</b></div>
              <div>${est === 'terminado' ? 'Terminó' : 'Termina'}<b>${horaCorta(T.fin)}</b></div>`}
            </div>
            ${T.noLlega ? '' : `<div class="and-avance"><div class="fila"><span>${carg ? 'Pallets cargados' : 'Pallets descargados'}</span><b>${hechos} de ${T.pallets}</b></div><div class="prog"><i style="width:${av * 100}%;${carg ? '' : 'background:#3F4F5A'}"></i></div></div>`}
            ${T.falloSap ? `<p class="and-nota mal">${G.esc(T.falloSap)}</p>` : ''}${T.nota ? `<p class="and-nota ${T.retraso >= 10 ? 'mal' : espera ? 'alerta' : ''}">${G.esc(T.nota)}</p>` : espera ? `<p class="and-nota alerta">Lleva ${espera} minutos en el patio.</p>` : ''}
            <table><thead><tr><th>Referencia</th><th class="der">Unidades</th><th class="der">Pallets</th></tr></thead><tbody>
              ${T.lineas.map(l => { const p = L.producto(l.sku); return `<tr><td style="--c:${L.marca(p.marca).color}"><i></i>${G.esc(p.corto)}</td><td class="der">${G.n(l.unidades)}</td><td class="der">${Math.abs(l.pallets - Math.round(l.pallets)) < 0.05 ? Math.round(l.pallets) : G.dec(l.pallets, 1)}</td></tr>`; }).join('')}
            </tbody></table>
            <dl class="and-datos"><dt>Transportadora</dt><dd>${G.esc(T.transp)}</dd><dt>Conductor</dt><dd>${G.esc(T.conductor)}</dd><dt>Llegó al patio</dt><dd>${T.llegada <= hv ? horaCorta(T.llegada) : 'Todavía no llega'}</dd></dl>
            <div class="fila-btn">${accion}</div>
          </div>`;
      };
      const seleccionar = (T, desde3d) => {
        sel = T; pintarDetalle();
        G.$$('.gnt-turno', root).forEach(b => b.classList.toggle('sel', b.dataset.turno === T?.id));
        v3?.seleccionar(T, desde3d);
      };

      // ---------- tiempo ----------
      const ponerVista = (h, desdeUsuario) => {
        vista = clamp(h, H0, H1);
        if (desdeUsuario) { vivo = Math.abs(vista - ahora) < 0.02; }
        moverCursor(); pintarHora(); pintarPatio(); pintarKpis(); v3?.tiempo(vista);
      };
      const eje = () => G.$('.gnt-pista', gnt).getBoundingClientRect();
      let arrastre = false, mov = null, ignorarClic = false;
      const desdeX = cx => { const r = eje(); return H0 + clamp((cx - r.left) / r.width, 0, 1) * (H1 - H0); };
      // Arrastrar una barra la mueve en su andén, de a 15 minutos; si choca con otro turno se pone roja y no se aplica.
      const moverTurno = e => {
        const m = mov, dx = e.clientX - m.x0;
        if (!m.movio) {
          if (Math.abs(dx) < 5) return;
          if (!movible(m.T)) {
            mov = null; ignorarClic = true;
            G.toast(m.T.noLlega ? `${m.T.placa} no llega hoy: dale un turno nuevo desde su tarjeta.` : m.T.comercial ? 'Ese despacho lo programa Comercial en Pedidos en ruta.' : `El turno de ${m.T.placa} ya empezó: no se puede mover.`);
            return;
          }
          Object.assign(m, { movio: true, ini0: m.T.ini, dur: m.T.fin - m.T.ini });
          try { gnt.setPointerCapture(m.pid); } catch { /* puntero sintético */ }
          m.b.classList.add('arrastrando');
          m.etq = document.createElement('span'); m.b.parentElement.appendChild(m.etq);
        }
        const r = eje(), min = Math.max(H0, Math.ceil((ahora + 0.01) * 4) / 4);
        m.ini = clamp(Math.round((m.ini0 + dx / r.width * (H1 - H0)) * 4) / 4, min, H1 - m.dur);
        m.choca = Ts.find(x => x !== m.T && x.anden === m.T.anden && !x.noLlega && m.ini < x.fin - 0.001 && m.ini + m.dur > x.ini + 0.001) || null;
        m.antes = !m.choca && m.T.cotaH > m.ini; // a esa hora el camión todavía viene en la carretera (dato de Compras)
        m.b.style.left = pctX(m.ini) + '%';
        m.b.classList.toggle('choca', !!m.choca || m.antes);
        G.$$('.gnt-turno.choque-con', gnt).forEach(x => x.classList.remove('choque-con'));
        if (m.choca) G.$(`[data-turno="${m.choca.id}"]`, gnt)?.classList.add('choque-con');
        m.etq.className = 'gnt-etq' + (m.choca || m.antes ? ' mal' : '');
        m.etq.style.left = pctX(m.ini) + '%';
        m.etq.textContent = m.choca ? `Choca con ${m.choca.placa}, de ${horaCorta(m.choca.ini)} a ${horaCorta(m.choca.fin)}` : m.antes ? `El camión llega a las ${horaCorta(m.T.cotaH)}` : `${horaCorta(m.ini)} a ${horaCorta(m.ini + m.dur)}`;
      };
      const soltarTurno = () => {
        const m = mov; mov = null;
        if (!m?.movio) return;
        ignorarClic = true;
        const T = m.T, dlt = m.ini - m.ini0;
        if (m.choca) G.toast(`No se movió: a las ${horaCorta(m.ini)} el andén ${T.anden} está ocupado por ${m.choca.placa}.`);
        else if (m.antes) G.toast(`No se movió: ${T.placa} llega a Cota a las ${horaCorta(T.cotaH)}, según Compras.`);
        else if (Math.abs(dlt) > 0.001) {
          T.ini += dlt; T.fin += dlt; T.aMano = T.ini;
          // Si el camión no ha llegado, la cita se corre con el turno; si ya está en el patio, solo cambia el turno.
          if (T.llegada > ahora) { T.llegada = clamp(T.llegada + dlt, ahora + 0.02, T.ini - 0.02); T.cita = [T.cita[0] + dlt, T.cita[1] + dlt]; }
          T.retraso = Math.round((T.ini - T.cita[0]) * 60);
          T.nota = `Turno movido de las ${horaCorta(m.ini0)} a las ${horaCorta(T.ini)}. ${T.transp} ya tiene el aviso.`;
          v3?.rearmar();
          G.toast(`Turno de ${T.placa} movido a las ${horaCorta(T.ini)} en el andén ${T.anden}. Le avisamos a ${T.transp}.`);
          sel = T;
        }
        pintarGantt(); kpiClave = ''; pintarKpis(); pintarPatio(); claveDet = ''; seleccionar(sel);
      };
      on(gnt, 'pointerdown', e => {
        ignorarClic = false;
        const b = e.target.closest('.gnt-turno');
        if (b) { if (e.button === 0) mov = { b, T: Ts.find(x => x.id === b.dataset.turno), x0: e.clientX, pid: e.pointerId, movio: false }; return; }
        if (!e.target.closest('#gnt-eje') && !e.target.closest('#gnt-cursor')) return;
        arrastre = true; gnt.setPointerCapture(e.pointerId); pausar(); ponerVista(desdeX(e.clientX), true);
      });
      on(gnt, 'pointermove', e => { if (mov) moverTurno(e); else if (arrastre) ponerVista(desdeX(e.clientX), true); });
      on(gnt, 'pointerup', () => { if (mov) soltarTurno(); arrastre = false; });
      on(gnt, 'pointercancel', () => { const m = mov; mov = null; arrastre = false; if (m?.movio) pintarGantt(); });
      // Señala una barra que se puede mover (desde la tarjeta del camión o cuando se libera su andén).
      const invitar = T => {
        const b = G.$(`[data-turno="${T.id}"]`, gnt); if (!b) return;
        b.scrollIntoView({ block: 'nearest', behavior: G.reducir ? 'auto' : 'smooth' });
        b.classList.remove('invita'); void b.offsetWidth; b.classList.add('invita');
        const t = setTimeout(() => b.classList.remove('invita'), 2400); limpiezas.push(() => clearTimeout(t));
      };

      // ---------- tarjeta del camión (G.camion, nucleo.js) y despacho ----------
      const QUIEN = { bodega: 'La Bodega en 3D', comercial: 'Comercial' };
      const mostrarTurno = T => {
        if (!T) return;
        // La tarjeta cuenta cómo está el camión ahora (aunque la vista 3D esté repitiendo otra hora).
        const hv = ahora, est = L.estadoTurno(T, hv), estA = est;
        const carg = T.tipo === 'Cargue', av = L.avance(T, hv), hechos = Math.round(av * T.pallets), v = L.vehiculos[T.vehiculo];
        const estado = {
          muelle: `${verbo(T)} en el andén ${T.anden}`, patio: `En el patio hace ${Math.round((hv - T.llegada) * 60)} min · andén ${T.anden} a las ${horaCorta(T.ini)}`,
          programado: `Programado: andén ${T.anden} a las ${horaCorta(T.ini)}`, terminado: T.liberadoPor ? `Despachado a las ${horaCorta(T.fin)}` : `Terminó a las ${horaCorta(T.fin)}`,
          reprogramado: 'No llega hoy: necesita turno nuevo',
        }[est];
        const acciones = [];
        if (estA === 'muelle') acciones.push(carg ? { texto: 'Despachar', principal: true, sale: true, fn: () => despachar(T) } : { texto: 'Cerrar el descargue', principal: true, sale: true, fn: () => cerrarDescargue(T) });
        if (estA === 'muelle') acciones.push({ texto: 'Ver el andén en la bodega 3D', fn: () => { if (!ctx.vigente()) return; L.focoAnden = T.anden - 1; G.ir('logistica/bodega'); } });
        if (estA === 'patio') acciones.push({ texto: 'Avisarle por WhatsApp', principal: true, fn: () => G.toast(`Le escribimos a ${T.conductor}: su turno es en el andén ${T.anden} a las ${horaCorta(T.ini)}.`) });
        if (movible(T)) acciones.push({ texto: 'Mover el turno', fn: () => { if (ctx.vigente()) { invitar(T); G.toast('Arrastra la barra del turno en la programación. Se ajusta de a 15 minutos.'); } } });
        if (est === 'reprogramado') acciones.push({ texto: 'Asignarle turno mañana', principal: true, fn: () => G.toast(`Turno propuesto para ${T.placa}: mañana a las 7:00 en el andén ${T.anden}. Le avisamos a ${T.transp}.`) });
        if (T.comercial && G.puedeVer?.('comercial')) acciones.push({ texto: 'Verlo en Pedidos en ruta', fn: () => { if (!ctx.vigente()) return; G.comercial.verEnvio = T.envio; G.ir('comercial/flota'); } });
        G.camion.mostrar({
          placa: T.placa === 'Por asignar' ? '' : T.placa, titulo: T.cliente, sub: `${T.tipo} · ${v.nombre} · ${T.documento}`, estado,
          tono: est === 'reprogramado' || est === 'patio' ? 'alerta' : T.retraso >= 10 && est !== 'terminado' ? 'mal' : est === 'programado' ? '' : 'ok',
          avance: T.noLlega ? 0 : av,
          origen: T.noLlega ? T.destino : `${hechos} de ${T.pallets} pallets ${carg ? 'cargados' : 'descargados'}`,
          destino: T.noLlega ? `Cota, ${T.cotaH >= 24 ? 'mañana' : 'hoy'} ${horaCorta(T.cotaH % 24)}` : `${est === 'terminado' ? 'Terminó' : 'Termina'} ${horaCorta(T.fin)} · ${T.destino}`,
          conductor: T.conductor === 'Por asignar' ? '' : `${T.conductor} (${T.transp})`,
          carga: T.lineas.map(l => ({ nombre: L.producto(l.sku)?.corto || l.sku, unidades: l.unidades })), acciones,
        });
      };
      const alVivo = () => { pausar(); vivo = true; ponerVista(ahora, true); };
      // Despachar: G.despachos.crear descuenta el inventario y avisa a todos; el oyente del módulo libera el andén y
      // el de esta vista saca el camión en 3D.
      const despachar = T => {
        if (!ctx.vigente()) return;
        if (L.estadoTurno(T, L.horaReloj()) !== 'muelle') { G.toast(`${T.placa} ya no está en el andén.`); return; }
        alVivo();
        G.despachos.intentar({ cliente: T.cliente, destino: L.claveCiudad(T.destino), carga: T.lineas.map(l => ({ sku: l.sku, nombre: L.producto(l.sku)?.corto || l.sku, unidades: l.unidades })),
          anden: T.anden, turno: T.id, envio: T.envio, origen: 'andenes', placa: T.placa, conductor: T.conductor, pedido: T.pedido });
      };
      // Cerrar un descargue: el turno termina ahora; el recibo entra al inventario en el siguiente tic (L.sincronizar).
      const cerrarDescargue = T => {
        if (!ctx.vigente() || L.estadoTurno(T, L.horaReloj()) !== 'muelle') return;
        alVivo();
        T.fin = Math.max(T.ini + 0.02, L.horaReloj() - 1 / 3600);
        alLiberar(T, `${T.placa} terminó de descargar.${T.numero ? ` El recibo de ${T.numero} entra al inventario.` : ''} El andén ${T.anden} quedó libre.`);
      };
      const alLiberar = (T, msg) => {
        ahora = L.horaReloj(); if (vivo) vista = ahora; kpiClave = ''; claveDet = '';
        pintarGantt(); pintarPatio(); pintarKpis();
        v3?.salir(T); seleccionar(T);
        const sig = Ts.filter(x => x !== T && x.anden === T.anden && !x.noLlega && x.ini > ahora).sort((a, b) => a.ini - b.ini)[0];
        const espera = sig && L.estadoTurno(sig, ahora) === 'patio' && movible(sig);
        G.toast(msg + (espera ? ` ${sig.placa} espera en el patio: arrastra su turno para adelantarlo.` : ''));
        if (espera) { const t = setTimeout(() => ctx.vigente() && invitar(sig), 900); limpiezas.push(() => clearTimeout(t)); }
      };
      limpiezas.push(G.escuchar('despacho', d => {
        const T = Ts.find(x => x.liberadoPor === d.id); if (!T || !ctx.vigente()) return;
        alLiberar(T, d.origen === 'andenes' ? `Salió ${T.placa} hacia ${T.destino}. El andén ${T.anden} quedó libre.` : `${QUIEN[d.origen] || 'La bodega'} despachó ${T.placa}: el andén ${T.anden} quedó libre.`);
      }));
      on(gnt, 'keydown', e => {
        const b = e.target.closest('.gnt-turno'), dir = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (b && dir) { // con el teclado, las flechas mueven el turno de a 15 minutos, igual que arrastrarlo
          e.preventDefault();
          const id = b.dataset.turno;
          mov = { b, T: Ts.find(x => x.id === id), x0: 0, movio: false };
          moverTurno({ clientX: dir * eje().width / (H1 - H0) / 4 }); soltarTurno(); ignorarClic = false;
          G.$(`[data-turno="${id}"]`, gnt)?.focus({ preventScroll: true });
          return;
        }
        if (!e.target.closest('#gnt-cursor')) return;
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); pausar(); ponerVista(vista + (e.key === 'ArrowRight' ? 1 : -1) / 6, true); }
      });
      const play = $('#and-play');
      const pausar = () => { jugando = false; play.textContent = 'Reproducir el día'; play.setAttribute('aria-pressed', 'false'); };
      on(play, 'click', () => {
        if (jugando) { pausar(); return; }
        jugando = true; play.textContent = 'Pausar'; play.setAttribute('aria-pressed', 'true');
        if (vista >= H1 - 0.05 || Math.abs(vista - ahora) < 0.02) ponerVista(4, true);
      });
      on($('#and-ahora'), 'click', () => { pausar(); vivo = true; ponerVista(ahora, true); });
      on(root, 'click', e => {
        if (e.target.closest('[data-reintentar]')) { G.ir(location.hash.slice(1)); return; }
        const b = e.target.closest('[data-turno]');
        if (b) { if (ignorarClic) { ignorarClic = false; return; } const T = Ts.find(x => x.id === b.dataset.turno); seleccionar(T); mostrarTurno(T); return; }
        const a = e.target.closest('[data-acc]'); if (!a || !sel) return;
        const T = sel;
        if (a.dataset.acc === 'camion') mostrarTurno(T);
        else if (a.dataset.acc === 'bodega') { if (L.estadoTurno(T, ahora) !== 'muelle') { G.toast('La bodega muestra la operación de ahora.'); return; } L.focoAnden = T.anden - 1; G.ir('logistica/bodega'); }
        else if (a.dataset.acc === 'avisar') G.toast(`Le escribimos a ${T.conductor}: su turno es en el andén ${T.anden} a las ${horaCorta(T.ini)}.`);
        else if (a.dataset.acc === 'cliente') G.toast(`Le avisamos a ${T.corto} que el despacho sale a las ${horaCorta(T.fin)}.`);
        else if (a.dataset.acc === 'reprogramar') G.toast(`Propuesta enviada a ${T.transp}: el andén ${T.anden} queda libre desde las ${horaCorta(T.ini - 0.5)}.`);
        else if (a.dataset.acc === 'turnoManana') G.toast(`Turno propuesto para ${T.placa}: mañana a las 7:00 en el andén ${T.anden}. Le avisamos a ${T.transp}.`);
        else if (a.dataset.acc === 'remision') G.toast(`Abrimos la remisión del ${T.documento.toLowerCase()} en SAP.`);
      });

      let claveDet = '', minuto = Math.floor(ahora * 60);
      const tic = () => {
        ahora = L.horaReloj(); L.sincronizar(ahora);
        if (vivo && !jugando) { vista = clamp(ahora, H0, H1); moverCursor(); }
        pintarHora(); pintarKpis(); if (!jugando) pintarPatio();
        const m = Math.floor(ahora * 60); if (m !== minuto && !mov?.movio) { minuto = m; pintarGantt(); }
        const k = sel && L.estadoTurno(sel, vivo ? ahora : vista) + Math.round(L.avance(sel, vivo ? ahora : vista) * sel.pallets) + (sel.falloSap || '');
        if (k !== claveDet) { claveDet = k; pintarDetalle(); }
      };
      const intervalo = setInterval(tic, 1000);
      limpiezas.push(() => clearInterval(intervalo));
      limpiezas.push(G.escuchar('reinicio', () => setTimeout(() => G.ir(location.hash.slice(1)), 0)));
      pintarGantt(); pintarHora(); pintarPatio();
      const foco = L.foco?.turno && Ts.find(T => T.id === L.foco.turno); L.foco = null;
      sel = foco || Ts.find(T => T.id === 'm2'); pintarDetalle();
      gnt.parentElement.scrollLeft = G.$('.gnt-ahora', gnt).offsetLeft - gnt.parentElement.clientWidth * .6; // en el teléfono abre en la hora actual; se mide al final, con todo pintado

      // ---------- vista 3D ----------
      let v3 = null;
      const vistaEl = $('#and-vista');
      let mods;
      try {
        mods = await G.conPlazo(Promise.all([
          G.lib.three(), import('three/addons/controls/OrbitControls.js'), import('three/addons/environments/RoomEnvironment.js'),
          import('three/addons/renderers/CSS2DRenderer.js'), import('three/addons/utils/BufferGeometryUtils.js'), import('three/addons/geometries/RoundedBoxGeometry.js'),
          import('three/addons/postprocessing/EffectComposer.js'), import('three/addons/postprocessing/RenderPass.js'),
          import('three/addons/postprocessing/OutlinePass.js'), import('three/addons/postprocessing/OutputPass.js'),
        ]), 12000, 'el motor 3D');
      } catch (err) {
        if (!ctx.vigente()) return;
        console.warn('Andenes sin 3D:', err.message);
        G.$('.and-cargando', vistaEl).innerHTML = `<div class="aviso-error" style="max-width:440px">${/lenta/.test(err.message) ? G.esc(err.message) + '.' : 'No se pudo cargar la vista 3D del patio.'} La programación y el detalle de cada turno siguen funcionando. <button class="btn-sec" type="button" data-reintentar style="margin-top:8px">Reintentar</button></div>`;
        return;
      }
      if (!ctx.vigente()) return;
      await Promise.race([document.fonts?.load('600 40px "Instrument Sans"'), G.esperar(1200)]).catch(() => {});
      if (!ctx.vigente()) return;
      const [THREE, { OrbitControls }, { RoomEnvironment }, { CSS2DRenderer, CSS2DObject }, BGU, { RoundedBoxGeometry }, { EffectComposer }, { RenderPass }, { OutlinePass }, { OutputPass }] = mods;
      const B = L.bodega, PATIO = L.patio;
      const M = L.modelos(THREE, BGU, RoundedBoxGeometry);
      limpiezas.push(() => M.dispose());
      G.$('.and-cargando', vistaEl).remove();
      const W = () => vistaEl.clientWidth || 800, Hh = () => vistaEl.clientHeight || 400;
      let renderer;
      try { renderer = new THREE.WebGLRenderer({ antialias: true }); } catch (e) { console.error(e); return; }
      const pr = Math.min(devicePixelRatio || 1, 2);
      renderer.setPixelRatio(pr); renderer.setSize(W(), Hh());
      renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.toneMapping = THREE.NeutralToneMapping;
      const cv = renderer.domElement; cv.tabIndex = 0; cv.setAttribute('aria-label', 'Vista 3D del patio y los andenes');
      vistaEl.prepend(cv);
      const css2d = new CSS2DRenderer(); css2d.setSize(W(), Hh()); css2d.domElement.className = 'and-etqs'; vistaEl.appendChild(css2d.domElement);
      limpiezas.push(() => { renderer.dispose(); renderer.forceContextLoss(); cv.remove(); css2d.domElement.remove(); });
      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#EDF0EC');
      const pm = new THREE.PMREMGenerator(renderer); const env = pm.fromScene(new RoomEnvironment(), 0.04); pm.dispose();
      scene.environment = env.texture; scene.environmentIntensity = 0.5;
      limpiezas.push(() => env.dispose());
      scene.add(new THREE.HemisphereLight('#FFFFFF', '#C9D1CB', 0.6));
      const sol = new THREE.DirectionalLight('#FFF8EC', 2.3); sol.position.set(-20, 60, 60); sol.target.position.set(28, 0, 36); scene.add(sol, sol.target);
      sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048);
      Object.assign(sol.shadow.camera, { left: -60, right: 60, top: 50, bottom: -50, near: 10, far: 200 });
      sol.shadow.bias = -0.0005; sol.shadow.normalBias = 0.04;

      // cámara ortográfica en isométrico desde el patio
      const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 600);
      const objetivo = new THREE.Vector3(19, 0, 36.5);
      const DIR = new THREE.Vector3(26, 92, 100);
      cam.position.copy(objetivo).add(DIR);
      const encuadre = () => { const a = W() / Hh(), alto = Math.max(19, 52 / a); cam.left = -alto * a; cam.right = alto * a; cam.top = alto; cam.bottom = -alto; cam.updateProjectionMatrix(); };
      encuadre();
      const ctr = new OrbitControls(cam, cv);
      ctr.target.copy(objetivo); ctr.enableDamping = true; ctr.minZoom = 0.7; ctr.maxZoom = 3.5; ctr.minPolarAngle = 0.5; ctr.maxPolarAngle = 1.15;
      const az = Math.atan2(DIR.x, DIR.z); ctr.minAzimuthAngle = az - 0.8; ctr.maxAzimuthAngle = az + 0.6;
      ctr.update();
      limpiezas.push(() => ctr.dispose());

      // escenario: patio, muelles y el frente de la bodega abierto
      M.patio(scene);
      const MU = M.muelles(scene);
      const piso = M.textura(40 * 20, 14 * 20, (x, w, h) => {
        x.fillStyle = '#E8EAE6'; x.fillRect(0, 0, w, h);
        const px = v => (v + 20) * 20, pz = v => (v - 4) * 20;
        x.strokeStyle = '#E0B035'; x.lineWidth = 2;
        x.strokeRect(px(-16.2), pz(8.8), 18 * 20, 8.8 * 20); x.strokeRect(px(6.55), pz(8.8), 10 * 20, 8.8 * 20);
        x.fillStyle = 'rgba(92,104,97,.6)'; x.font = '600 18px "Instrument Sans", sans-serif'; x.textAlign = 'center';
        x.fillText('Despacho', px(-7.2), pz(16)); x.fillText('Recepción', px(11.5), pz(16));
        B.andenes.forEach((a, i) => { x.font = '600 26px "Instrument Sans", sans-serif'; x.fillText(String(i + 1), a * 20 + 400, pz(14.2)); });
      });
      const pisoM = new THREE.Mesh(M.t(new THREE.PlaneGeometry(40, 14).rotateX(-PI / 2)), M.t(new THREE.MeshStandardMaterial({ map: piso, roughness: 0.7 })));
      pisoM.position.set(0, 0.002, 11); pisoM.receiveShadow = true; scene.add(pisoM);
      const losa = new THREE.Mesh(M.t(new THREE.BoxGeometry(40, 1.2, 35.4).translate(0, -0.6, -0.3)), M.mat('losa', { color: '#CDD2CE', roughness: 0.9 }));
      losa.receiveShadow = true; scene.add(losa);
      const mMuro = M.mat('muroA', { color: '#EEF0EE', roughness: 0.8 });
      const vol = [M.caja(40, 8.6, 22, 0, 4.3, -7, 1)];
      vol.push(M.caja(0.2, 8.6, 14, -20.1, 4.3, 11, 1), M.caja(0.2, 1.4, 14, 20.1, 0.7, 11, 1));
      const volM = new THREE.Mesh(M.unir(vol), M.mat('volA', { vertexColors: true, color: '#F1F3F1', roughness: 0.85 })); volM.castShadow = volM.receiveShadow = true; scene.add(volM);
      const techo = new THREE.Shape(); techo.moveTo(-20, 8.6); techo.lineTo(0, 10.2); techo.lineTo(20, 8.6); techo.closePath();
      const tm = new THREE.Mesh(M.t(new THREE.ExtrudeGeometry(techo, { depth: 22, bevelEnabled: false })), M.mat('techoA', { color: '#DDE2DF', roughness: 0.6, metalness: 0.2 }));
      tm.position.z = -18; tm.castShadow = true; scene.add(tm);
      const letrero = M.textura(1024, 128, (x, w, h) => { x.fillStyle = '#1F4D2E'; x.fillRect(0, 0, w, h); x.fillStyle = '#F4EBD0'; x.font = '600 62px "Instrument Sans", sans-serif'; x.textBaseline = 'middle'; x.fillText('Gesto Agro S.A.S. · Bodega J156', 40, h / 2); });
      const let1 = new THREE.Mesh(M.t(new THREE.PlaneGeometry(16, 2)), M.t(new THREE.MeshStandardMaterial({ map: letrero, roughness: 0.6 })));
      let1.position.set(-4, 6.6, 4.02); scene.add(let1);
      void mMuro;

      // pallets en los carriles de despacho y recepción (se llenan o vacían con el avance de cada turno)
      const geoB = M.geoBase(), geoC = M.geoCarga();
      const PMAX = 6 * 6;
      const pb = new THREE.InstancedMesh(geoB, M.mat('maderaA', { vertexColors: true, color: '#C8A274', roughness: 0.9 }), PMAX);
      const pc = new THREE.InstancedMesh(geoC, M.t(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 })), PMAX);
      pb.castShadow = pc.castShadow = true; scene.add(pb, pc);
      const o3 = new THREE.Object3D(), CERO = new THREE.Matrix4().makeScale(0, 0, 0), col = new THREE.Color();
      for (let i = 0; i < PMAX; i++) { pb.setMatrixAt(i, CERO); pc.setMatrixAt(i, CERO); pc.setColorAt(i, col.set('#ccc')); }

      // camiones
      const COLS_CAB = ['#F2F3F1', '#2F4A5E', '#C9D1CC', '#7C2A25', '#3C5A45', '#E6E8E5'];
      const COLS_CONT = ['#B4573E', '#2F6F7E', '#8C9692'];
      const h32 = s => [...s].reduce((a, c) => Math.imul(a ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0;
      const V = (x, z) => new THREE.Vector3(x, 0, z);
      // puestos de espera: se asignan en orden de llegada (se recalculan si se mueve un turno)
      const puestoDe = new Map();
      const asignarPuestos = () => {
        const ocup = PATIO.puestos.map(() => -1);
        puestoDe.clear();
        [...Ts].sort((a, b) => a.llegada - b.llegada).forEach(T => {
          if (T.ini - T.llegada < 0.15) return;
          let k = ocup.findIndex(h => h <= T.llegada + 0.01); if (k < 0) k = 0;
          ocup[k] = T.ini; puestoDe.set(T.id, k);
        });
      };
      asignarPuestos();
      const entrada = [V(118, 69), V(92, 66), V(80, 56), V(74, 46.5)];
      // Recorrido del camión según las horas de su turno: entra, espera (si le toca), se acomoda en reversa y sale.
      const armarSegs = c => {
        const { T, ax } = c, largo = c.g.userData.largo, P = V(ax - 11, PATIO.carril), segs = [], k = puestoDe.get(T.id);
        const tE = 0.07, tA = 0.05, tR = 0.07, tS = 0.09;
        if (k != null) {
          const xr = PATIO.puestos[k] + largo, z = PATIO.filaEspera;
          segs.push({ t0: T.llegada, t1: T.llegada + tE, c: new THREE.CatmullRomCurve3([...entrada, V(xr + 5, z + 0.3), V(xr, z)]) });
          segs.push({ t0: T.ini - tA - tR, t1: T.ini - tR, c: new THREE.CatmullRomCurve3([V(xr, z), V(xr - 6, z - 0.4), V(xr - 13, 44), V(Math.min(xr - 18, P.x + 9), PATIO.carril + 0.1), P]) });
        } else {
          segs.push({ t0: T.ini - tR - tA - tE, t1: T.ini - tR, c: new THREE.CatmullRomCurve3([...entrada, V(66, 42.6), V(40, 41.6), P]) });
        }
        segs.push({ t0: T.ini - tR, t1: T.ini - 0.004, c: L.curvaReversa(THREE, ax), rev: true });
        segs.push({ t0: T.fin + 0.01, t1: T.fin + 0.01 + tS, c: new THREE.CatmullRomCurve3([V(ax, B.zCamion), V(ax, 26), V(ax + 4, 34), V(ax + 14, PATIO.salida), V(44, PATIO.salida + 0.2), V(66, 40), V(76, 50), V(86, 62), V(112, 69.5)]) });
        c.segs = segs;
      };
      const camiones = Ts.map(T => {
        const r = h32(T.placa);
        const g = M.camion({ tipo: T.vehiculo, cabina: COLS_CAB[r % COLS_CAB.length], color: T.vehiculo === 'contenedor' ? COLS_CONT[r % 3] : '#F4F5F3' });
        g.visible = false; scene.add(g);
        const div = document.createElement('button'); div.type = 'button'; div.className = 'and-camion';
        div.setAttribute('aria-label', `${T.placa}, ${T.cliente}: ver el camión`);
        div.innerHTML = `<i></i><span>${T.placa} <small></small></span>`;
        const etq = new CSS2DObject(div); etq.position.set(0, 4.2, 0); scene.add(etq);
        on(div, 'click', () => { seleccionar(T, true); mostrarTurno(T); });
        const c = { T, g, div, etq, ax: B.andenes[T.anden - 1], chico: div.querySelector('small'), sale: 0 };
        armarSegs(c);
        return c;
      });
      const tg = new THREE.Vector3();
      // Al despachar en vivo, el camión sale del andén en unos segundos (a la hora del reloj tardaría minutos).
      const SALE_MS = G.reducir ? 1 : 4200;
      const pose = (c, h) => {
        if (c.T.noLlega) { c.g.visible = false; return false; }
        const { T, g, segs } = c;
        const ultimo = segs[segs.length - 1];
        if (c.sale && h >= T.fin - 0.001 && h < ultimo.t1) {
          const u = (performance.now() - c.sale) / SALE_MS;
          if (u >= 1) { g.visible = false; return false; }
          const k = suave(clamp(u, 0, 1)), p = ultimo.c.getPointAt(k); ultimo.c.getTangentAt(k, tg);
          g.visible = true; g.position.set(p.x, 0, p.z); g.rotation.y = Math.atan2(tg.x, tg.z);
          return false;
        }
        let s = null, enMuelle = false;
        if (h < segs[0].t0 || h > segs[segs.length - 1].t1) { g.visible = false; return false; }
        g.visible = true;
        for (const x of segs) if (h >= x.t0 && h <= x.t1) { s = x; break; }
        if (s) {
          const u = suave(clamp((h - s.t0) / (s.t1 - s.t0), 0, 1));
          const p = s.c.getPointAt(u); s.c.getTangentAt(u, tg);
          g.position.set(p.x, 0, p.z); g.rotation.y = s.rev ? Math.atan2(-tg.x, -tg.z) : Math.atan2(tg.x, tg.z);
        } else {
          let ult = null; for (const x of segs) if (x.t1 <= h) ult = x;
          if (ult && ult.rev) { g.position.set(c.ax, 0, B.zCamion); g.rotation.y = 0; enMuelle = true; }
          else if (ult) { const p = ult.c.getPointAt(1); ult.c.getTangentAt(1, tg); g.position.set(p.x, 0, p.z); g.rotation.y = Math.atan2(tg.x, tg.z); }
        }
        void T;
        return enMuelle;
      };
      const eLabel = (c, h) => {
        const T = c.T, est = L.estadoTurno(T, h);
        const tarde = T.retraso >= 10 && est !== 'terminado';
        const color = tarde ? 'var(--mal)' : est === 'patio' ? 'var(--alerta)' : est === 'muelle' ? (T.tipo === 'Cargue' ? 'var(--ok)' : '#3F4F5A') : 'var(--tinta-3)';
        c.div.style.setProperty('--c', color);
        const txt = est === 'patio' ? `${Math.round((h - T.llegada) * 60)} min` : est === 'muelle' ? `${Math.round(L.avance(T, h) * T.pallets)}/${T.pallets}` : est === 'terminado' ? 'sale' : 'llega';
        if (c.chico.textContent !== txt) c.chico.textContent = txt;
        c.div.classList.toggle('sel', sel === T);
      };
      const ponerPallets = h => {
        let i = 0;
        for (let d = 0; d < 6; d++) {
          const T = Ts.find(x => x.anden === d + 1 && !x.noLlega && h >= x.ini - 0.4 && h < x.fin + 0.02);
          let n = 0;
          if (T) {
            const hechos = Math.round(L.avance(T, h) * T.pallets);
            n = T.tipo === 'Cargue' ? Math.min(6, T.pallets - hechos) : Math.min(6, hechos);
          }
          const ax = B.andenes[d];
          for (let k = 0; k < 6; k++) {
            if (k < n) {
              const lin = T.lineas[k % T.lineas.length], p = L.producto(lin.sku);
              o3.position.set(ax + (k % 3 - 1) * 1.15, 0, 11.6 - Math.floor(k / 3) * 1.45); o3.rotation.set(0, PI, 0); o3.scale.set(1, 1, 1); o3.updateMatrix(); pb.setMatrixAt(i, o3.matrix);
              o3.position.y = 0.155; o3.updateMatrix(); pc.setMatrixAt(i, o3.matrix); pc.setColorAt(i, col.set(L.marca(p.marca).color));
            } else { pb.setMatrixAt(i, CERO); pc.setMatrixAt(i, CERO); }
            i++;
          }
        }
        pb.instanceMatrix.needsUpdate = pc.instanceMatrix.needsUpdate = true; pc.instanceColor.needsUpdate = true;
      };
      const tiempo = h => {
        const ocupado = [0, 0, 0, 0, 0, 0];
        camiones.forEach(c => {
          if (pose(c, h)) ocupado[c.T.anden - 1] = c.T;
          c.etq.visible = c.g.visible;
          c.div.hidden = !c.g.visible;
          if (c.g.visible) { const off = c.g.userData.largo * (L.estadoTurno(c.T, h) === 'muelle' ? (c.T.anden % 2 ? 0.78 : 0.3) : 0.5); const yaw = c.g.rotation.y; c.etq.position.set(c.g.position.x + Math.sin(yaw) * off, 4.3, c.g.position.z + Math.cos(yaw) * off); eLabel(c, h); }
        });
        MU.puertas.forEach((pu, d) => {
          const T = ocupado[d];
          MU.abrir(pu, T ? clamp((h - T.ini) / 0.03, 0, 1) * clamp((T.fin - h) / 0.01, 0, 1) : 0);
          MU.semaforo(pu, T ? (T.retraso >= 10 ? 'mal' : 'ok') : null);
        });
        ponerPallets(h);
        marcarContorno();
      };
      let hov = null;
      const marcarContorno = () => {
        const objs = [...new Set([camiones.find(x => x.T === sel), hov].filter(c => c && c.g.visible).map(c => c.g))];
        contorno.selectedObjects = objs; contorno.enabled = objs.length > 0;
      };

      // contorno del camión elegido
      const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W() * pr, Hh() * pr, { type: THREE.HalfFloatType, samples: 4 }));
      composer.setPixelRatio(pr); composer.setSize(W(), Hh());
      composer.addPass(new RenderPass(scene, cam));
      const contorno = new OutlinePass(new THREE.Vector2(W(), Hh()), scene, cam, []);
      Object.assign(contorno, { edgeStrength: 5, edgeGlow: 0, edgeThickness: 1.5 });
      contorno.visibleEdgeColor.set('#1F6B43'); contorno.hiddenEdgeColor.set('#7DB592');
      composer.addPass(contorno); composer.addPass(new OutputPass());
      limpiezas.push(() => { composer.renderTarget1.dispose(); composer.renderTarget2.dispose(); composer.dispose(); contorno.dispose?.(); });

      // interacción con los camiones
      const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
      let abajo = null;
      const tocado = e => {
        const rc = cv.getBoundingClientRect();
        ptr.set(((e.clientX - rc.left) / rc.width) * 2 - 1, -((e.clientY - rc.top) / rc.height) * 2 + 1);
        ray.setFromCamera(ptr, cam);
        const vis = camiones.filter(c => c.g.visible);
        const h = ray.intersectObjects(vis.map(c => c.g), true)[0];
        return h ? vis.find(c => { let o = h.object; while (o && o !== c.g) o = o.parent; return o === c.g; }) || null : null;
      };
      on(cv, 'pointerdown', e => { abajo = [e.clientX, e.clientY]; });
      on(cv, 'pointerup', e => {
        if (!abajo || Math.hypot(e.clientX - abajo[0], e.clientY - abajo[1]) > 5) return;
        const c = tocado(e); if (c) { seleccionar(c.T, true); mostrarTurno(c.T); }
      });
      // Pasar el puntero por un camión lo resalta (contorno y etiqueta) y muestra la mano. Se revisa una vez por cuadro.
      let puntero = null;
      on(cv, 'pointermove', e => { if (!e.buttons) puntero = e; });
      on(cv, 'pointerleave', () => { puntero = null; if (hov) { hov.div.classList.remove('hover'); hov = null; cv.classList.remove('mano'); marcarContorno(); } });
      const revisarPuntero = () => {
        if (!puntero) return;
        const c = tocado(puntero); puntero = null;
        if (c === hov) return;
        hov?.div.classList.remove('hover'); hov = c; c?.div.classList.add('hover');
        cv.classList.toggle('mano', !!c); marcarContorno();
      };
      let volar = null;
      v3 = {
        tiempo,
        rearmar: () => { asignarPuestos(); camiones.forEach(armarSegs); tiempo(vista); },
        salir: T => { const c = camiones.find(x => x.T === T); if (!c) return; armarSegs(c); c.sale = performance.now(); tiempo(vista); },
        seleccionar: (T, desde3d) => {
          tiempo(vista);
          const c = camiones.find(x => x.T === T);
          if (!c || desde3d) return;
          if (!c.g.visible && !T.noLlega) { const h = clamp(T.ini + 0.05, H0, H1); if (!jugando && (vista < T.llegada || vista > T.fin + 0.1)) { ponerVista(h, true); } }
          if (!G.reducir && c.g.visible) volar = { t: 0, o0: ctr.target.clone(), o1: new THREE.Vector3(c.g.position.x * 0.35 + objetivo.x * 0.65, 0, c.g.position.z * 0.35 + objetivo.z * 0.65) };
        },
      };

      const ro = new ResizeObserver(() => { renderer.setSize(W(), Hh()); composer.setSize(W(), Hh()); css2d.setSize(W(), Hh()); encuadre(); });
      ro.observe(vistaEl); limpiezas.push(() => ro.disconnect());
      tiempo(vista);
      if (sel) seleccionar(sel);

      let raf = 0, ult = performance.now(), acum = 0;
      const loop = t => {
        raf = requestAnimationFrame(loop);
        const dt = Math.min(0.05, (t - ult) / 1000); ult = t;
        acum += dt;
        if (jugando) {
          const nv = vista + dt * (G.reducir ? 0.5 : 0.22);
          if (nv >= H1) { ponerVista(H1, true); pausar(); } else ponerVista(nv, true);
        } else if (vivo) { vista = ahora; v3.tiempo(vista); }

        revisarPuntero();
        if (volar) { volar.t += dt; const k = suave(clamp(volar.t / 1.1, 0, 1)); const nt = new THREE.Vector3().lerpVectors(volar.o0, volar.o1, k); const d = nt.clone().sub(ctr.target); ctr.target.add(d); cam.position.add(d); if (k >= 1) volar = null; }
        ctr.update();
        composer.render(dt);
        css2d.render(scene, cam);
      };
      raf = requestAnimationFrame(loop);
      limpiezas.push(() => cancelAnimationFrame(raf));
      limpiezas.push(() => {
        camiones.forEach(c => c.div.remove());
        scene.traverse(o => {
          if (o.isMesh || o.isInstancedMesh) {
            o.geometry?.dispose();
            (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (!m) return; Object.values(m).forEach(v => v?.isTexture && v.dispose()); m.dispose(); });
            o.dispose?.();
          }
        });
      });
    },
  });
})();
