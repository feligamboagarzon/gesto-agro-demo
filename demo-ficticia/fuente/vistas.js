// Vistas de la demo ficticia. Solo leen de crearDemo(); no conocen ninguna otra fuente de datos.
function iniciarDemoFicticia(FIXTURE) {
  'use strict';
  const { resolverModo, verificarEntorno, crearDemo, ETAPAS } = globalThis.GestoFicticio;
  const app = document.getElementById('app'), avisos = document.getElementById('avisos');
  const nf = new Intl.NumberFormat('es-CO'), nf1 = new Intl.NumberFormat('es-CO', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const esc = (v) => String(v).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const pesos = (v) => '$\u00a0' + nf.format(Math.round(v));
  const mill = (v) => '$\u00a0' + nf1.format(v / 1e6) + '\u00a0M';
  const pct = (v) => nf1.format(v * 100) + '\u00a0%';
  const plural = (n, uno, varios) => n + ' ' + (n === 1 ? uno : varios);

  const VISTAS = { inicio: 'Inicio', pedidos: 'Pedidos', inventario: 'Inventario', despachos: 'Despachos', cartera: 'Cartera', ventas: 'Ventas' };
  let demo = null, vista = 'inicio', ordenes = {}, ultimo = null;

  // Las listas se ordenan al entrar a la vista y conservan ese orden: la fila sobre la que se actúa no salta de lugar.
  function ordenar(clave, lista, comparar) {
    ordenes[clave] ??= [...lista].sort(comparar).map((x) => x.id);
    return [...lista].sort((a, b) => ordenes[clave].indexOf(a.id) - ordenes[clave].indexOf(b.id));
  }
  const marca = (id) => demo.leer().marcas.find((m) => m.id === id);
  const ESTADO = { critico: ['critico', '▼', 'Crítico'], reponer: ['alerta', '▲', 'Reponer'], bien: ['bien', '✓', 'Bien'] };
  const sello = ([clase, icono, texto]) => `<span class="sello ${clase}"><span aria-hidden="true">${icono}</span> ${texto}</span>`;
  const boton = (hacer, id, texto, clase) => `<button type="button" class="${clase || 'secundario'}" data-hacer="${hacer}" data-id="${esc(id)}">${esc(texto)}</button>`;
  const ir = (destino, texto) => `<button type="button" class="enlace" data-ir="${destino}">${esc(texto)}</button>`;
  const tabla = (titulo, columnas, filas) => `<div class="desliza" tabindex="0" role="region" aria-label="${esc(titulo)}"><table><thead><tr>${columnas.map(([t, c]) => `<th scope="col" class="${c || ''}">${t}</th>`).join('')}</tr></thead><tbody>${filas.map((f) => `<tr>${f.map((celda, i) => i ? `<td class="${columnas[i][1] || ''}" data-titulo="${columnas[i][0]}">${celda && `<div>${celda}</div>`}</td>` : `<th scope="row">${celda}</th>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const doble = (a, b) => `${esc(a)}<small>${esc(b)}</small>`;

  function barra(valor, maximo, meta) {
    const x = (v) => (100 * Math.min(v, maximo) / maximo).toFixed(2) + '%';
    return `<svg class="barra" aria-hidden="true"><rect class="pista" width="100%" height="12" y="4"/><rect class="dato" width="${x(valor)}" height="12" y="4" rx="4"/><rect class="dato" width="${valor > 0 ? 4 : 0}" height="12" y="4"/>${meta ? `<line class="meta" x1="${x(meta)}" x2="${x(meta)}" y1="0" y2="20"/>` : ''}</svg>`;
  }

  function motivo(m) {
    if (m.tipo === 'cartera') return `Debe ${mill(m.valor)} vencidos hace más de 60 días. ${ir('cartera', 'Ver cartera')}`;
    if (m.tipo === 'cupo') return `Supera el cupo del cliente en ${pesos(m.valor)}. ${ir('cartera', 'Ver cartera')}`;
    return `Faltan ${plural(m.valor, 'unidad', 'unidades')} de ${esc(demo.producto(m.id).nombre)}. ${ir('inventario', 'Ver inventario')}`;
  }

  const pintar = {
    inicio() {
      const e = demo.leer(), porRevisar = e.pedidos.filter((p) => p.estado === 'por revisar');
      const listos = porRevisar.filter((p) => demo.revisarPedido(p.id).aprobable), frenados = porRevisar.filter((p) => !demo.revisarPedido(p.id).aprobable);
      const bajos = e.productos.filter((p) => demo.nivel(p.id) !== 'bien').sort((a, b) => demo.cobertura(a.id) - demo.cobertura(b.id));
      const ficha = (titulo, valor, nota, destino) => `<button type="button" class="ficha" data-ir="${destino}"><span>${titulo}</span><strong>${valor}</strong><small>${nota}</small></button>`;
      const pendientes = [
        ...frenados.map((p) => `<li><b>${esc(demo.cliente(p.cliente).nombre)}</b> tiene frenado el pedido <span class="id">${esc(p.id)}</span>. ${motivo(demo.revisarPedido(p.id).motivos[0])}</li>`),
        ...bajos.filter((p) => demo.nivel(p.id) === 'critico').map((p) => `<li><b>${esc(p.nombre)}</b> alcanza para ${nf1.format(demo.cobertura(p.id))} días de venta. ${ir('inventario', 'Ver inventario')}</li>`),
      ];
      return `<p class="entrada">${porRevisar.length ? `Hay ${plural(porRevisar.length, 'pedido', 'pedidos')} por revisar y ${listos.length === 1 ? '1 se puede' : listos.length + ' se pueden'} aprobar ya.` : 'No quedan pedidos por revisar.'}</p>
        <div class="fichas">
          ${ficha('Ventas del mes', mill(demo.ventasMes()), pct(demo.ventasMes() / demo.metaMes()) + ' de la meta', 'ventas')}
          ${ficha('Pedidos por revisar', porRevisar.length, mill(porRevisar.reduce((s, p) => s + demo.totalPedido(p.id), 0)) + ' en total', 'pedidos')}
          ${ficha('Productos por reponer', bajos.length, 'de ' + e.productos.length + ' en catálogo', 'inventario')}
          ${ficha('Cartera vencida', mill(demo.vencidoTotal()), pct(demo.vencidoTotal() / (demo.saldoTotal() || 1)) + ' del saldo', 'cartera')}
        </div>
        <div class="dos"><section><h2>Ventas de los últimos 12 meses</h2><div id="tendencia"></div>
          <details><summary>Ver como tabla</summary>${tabla('Ventas por mes', [['Mes'], ['Ventas', 'num']], serie().map((v, i) => [etiquetaMes(i), pesos(v)]))}</details></section>
        <section><h2>Qué atender primero</h2>${pendientes.length ? `<ul class="pendientes">${pendientes.join('')}</ul>` : '<p>Todo está al día.</p>'}</section></div>`;
    },
    pedidos() {
      const e = demo.leer(), orden = (p) => p.estado === 'aprobado' ? 2 : demo.revisarPedido(p.id).aprobable ? 0 : 1;
      return `<p class="entrada">Un pedido se aprueba cuando hay inventario, el cliente tiene cupo y no debe nada con más de 60 días de vencido.</p>
        <ul class="pedidos">${ordenar('pedidos', e.pedidos, (a, b) => orden(a) - orden(b)).map((p) => {
          const r = demo.revisarPedido(p.id), listo = p.estado === 'aprobado';
          return `<li><div><h2>${esc(demo.cliente(p.cliente).nombre)}</h2><small>${esc(p.id)}</small>
            <p>${p.lineas.map((l) => nf.format(l.cantidad) + ' × ' + esc(demo.producto(l.producto).nombre)).join('<br>')}</p>${r.motivos.length && !listo ? `<ul class="motivos">${r.motivos.map((m) => `<li>${motivo(m)}</li>`).join('')}</ul>` : ''}</div>
            <div class="cierre"><strong>${pesos(demo.totalPedido(p.id))}</strong>${listo ? sello(['bien', '✓', 'Aprobado']) : r.aprobable ? boton('aprobar', p.id, 'Aprobar pedido', 'primario') : sello(['critico', '■', 'Frenado'])}</div></li>`;
        }).join('')}</ul>`;
    },
    inventario() {
      const e = demo.leer();
      return `<p class="entrada">La cobertura son los días de venta que alcanza a cubrir la existencia actual.</p>${tabla('Inventario', [['Producto'], ['Marca'], ['Existencias', 'num'], ['Cobertura', 'num'], ['Estado'], ['Acción']],
        ordenar('productos', e.productos, (a, b) => demo.cobertura(a.id) - demo.cobertura(b.id)).map((p) => [doble(p.nombre, p.presentacion), esc(marca(p.marca).nombre), nf.format(p.existencias), nf1.format(demo.cobertura(p.id)) + ' días', sello(ESTADO[demo.nivel(p.id)]), demo.nivel(p.id) === 'bien' ? '' : boton('reponer', p.id, 'Recibir ' + nf.format(p.ventaMes))]))}`;
    },
    despachos() {
      return `<p class="entrada">Cada pedido aprobado crea su despacho.</p>${tabla('Despachos', [['Despacho'], ['Cliente'], ['Vehículo'], ['Etapa'], ['Acción']],
        demo.leer().despachos.map((d) => { const i = ETAPAS.indexOf(d.etapa); return [doble(d.id, d.pedido), esc(demo.cliente(demo.pedido(d.pedido).cliente).nombre), esc(d.vehiculo),
          `<ol class="etapas" aria-label="Etapa actual: ${d.etapa}">${ETAPAS.map((t, k) => `<li class="${k < i ? 'hecha' : k === i ? 'actual' : ''}">${t}</li>`).join('')}</ol>`, i < 2 ? boton('avanzar', d.id, i ? 'Marcar entregado' : 'Enviar a ruta') : '']; }))}`;
    },
    cartera() {
      return `<p class="entrada">El pago cubre primero lo vencido. Si no hay nada vencido, cubre lo que está por vencer.</p>${tabla('Cartera por cliente', [['Cliente'], ['Saldo', 'num'], ['Vencido hasta 60 días', 'num'], ['Vencido más de 60 días', 'num'], ['Cupo usado', 'ancha'], ['Acción']],
        ordenar('clientes', demo.leer().clientes, (a, b) => b.vencidoMas60 - a.vencidoMas60 || b.vencido - a.vencido).map((c) => { const s = demo.saldo(c.id); return [doble(c.nombre, demo.leer().regiones.find((r) => r.id === c.region).nombre), mill(s), c.vencido ? mill(c.vencido) : '–', c.vencidoMas60 ? `<b class="rojo">${mill(c.vencidoMas60)}</b>` : '–',
          `<span class="conbarra">${barra(s, c.cupo)}<span>${Math.round(100 * s / c.cupo)}\u00a0%<small>de ${mill(c.cupo)}</small></span></span>`, s ? boton('pagar', c.id, 'Registrar pago') : 'Al día']; }))}`;
    },
    ventas() {
      const e = demo.leer(), reg = e.regiones.map((r) => ({ ...r, v: demo.ventasRegion(r.id) })), mar = e.marcas.map((m) => ({ ...m, v: demo.ventasMarca(m.id) })).sort((a, b) => b.v - a.v);
      const tope = Math.max(...reg.flatMap((r) => [r.v, r.meta])), topeMarca = mar[0].v;
      return `<p class="entrada">El mes va en ${mill(demo.ventasMes())}, ${pct(demo.ventasMes() / demo.metaMes())} de la meta.</p>
        <section><h2>Por región</h2><p class="leyenda"><span class="m-dato"></span> Ventas <span class="m-meta"></span> Meta</p>${tabla('Ventas por región', [['Región'], ['Ventas y meta', 'ancha'], ['Ventas', 'num'], ['Meta', 'num'], ['Avance', 'num']], reg.map((r) => [esc(r.nombre), barra(r.v, tope, r.meta), mill(r.v), mill(r.meta), pct(r.v / r.meta)]))}</section>
        <section><h2>Por marca</h2>${tabla('Ventas por marca', [['Marca'], ['Ventas', 'ancha'], ['Valor', 'num'], ['Parte del total', 'num']], mar.map((m) => [`<span class="monograma" aria-hidden="true">${esc(m.nombre.slice(0, 2))}</span><span>${doble(m.nombre, m.categoria)}</span>`, barra(m.v, topeMarca), mill(m.v), pct(m.v / demo.ventasMes())]))}</section>`;
    },
  };

  const serie = () => [...demo.leer().historicoVentas, demo.ventasMes()];
  const etiquetaMes = (i) => i === 11 ? 'Este mes' : 'Hace ' + plural(11 - i, 'mes', 'meses');

  function pintarTendencia() {
    const caja = document.getElementById('tendencia'); if (!caja) return;
    const datos = serie(), W = Math.max(280, caja.clientWidth), H = 220, izq = 48, der = 64, arr = 14, aba = 26, tope = 600e6;
    const x = (i) => izq + i * (W - izq - der) / 11, y = (v) => arr + (1 - v / tope) * (H - arr - aba);
    const linea = datos.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join('');
    caja.innerHTML = `<svg width="${W}" height="${H}" role="img" aria-label="Las ventas pasaron de ${mill(datos[0])} hace 11 meses a ${mill(datos[11])} este mes">
      ${[0, 200, 400, 600].map((t) => `<line class="guia" x1="${izq}" x2="${W - der}" y1="${y(t * 1e6)}" y2="${y(t * 1e6)}"/><text x="${izq - 8}" y="${y(t * 1e6) + 4}" text-anchor="end">${t ? t + ' M' : '0'}</text>`).join('')}
      <path class="area" d="${linea}L${x(11)} ${y(0)}L${x(0)} ${y(0)}Z"/><path class="linea" d="${linea}"/>
      <line class="cruz" y1="${arr}" y2="${H - aba}" visibility="hidden"/><circle class="punto" r="5" cx="${x(11)}" cy="${y(datos[11])}"/>
      <text class="fuerte" x="${x(11) + 10}" y="${y(datos[11]) + 4}">${nf1.format(datos[11] / 1e6)} M</text>
      <text x="${x(0)}" y="${H - 6}">Hace 11 meses</text><text x="${x(11)}" y="${H - 6}" text-anchor="end">Este mes</text></svg><div class="globo" hidden></div>`;
    const svg = caja.firstElementChild, globo = caja.lastElementChild, cruz = svg.querySelector('.cruz'), punto = svg.querySelector('.punto');
    const marcar = (i) => { cruz.setAttribute('x1', x(i)); cruz.setAttribute('x2', x(i)); punto.setAttribute('cx', x(i)); punto.setAttribute('cy', y(datos[i])); };
    svg.addEventListener('pointermove', (ev) => {
      const i = Math.max(0, Math.min(11, Math.round((ev.clientX - svg.getBoundingClientRect().left - izq) / ((W - izq - der) / 11))));
      marcar(i); cruz.setAttribute('visibility', 'visible'); globo.hidden = false; globo.textContent = etiquetaMes(i) + ': ' + mill(datos[i]);
      globo.style.left = Math.max(0, Math.min(W - globo.offsetWidth, x(i) - globo.offsetWidth / 2)) + 'px';
    });
    svg.addEventListener('pointerleave', () => { marcar(11); cruz.setAttribute('visibility', 'hidden'); globo.hidden = true; });
  }

  function dibujar(enfocar) {
    app.innerHTML = `<nav aria-label="Módulos"><p class="logo">Gesto <small>${esc(demo.leer().empresa.nombre)}</small></p>${Object.entries(VISTAS).map(([id, t]) => `<button type="button" data-ir="${id}"${id === vista ? ' aria-current="page"' : ''}>${t}</button>`).join('')}<button type="button" class="reinicio" data-hacer="reiniciar" data-id="">Reiniciar demo</button></nav><main><h1 tabindex="-1">${VISTAS[vista]}</h1>${pintar[vista]()}</main>`;
    pintarTendencia();
    if (enfocar) { app.querySelector('h1').focus({ preventScroll: true }); scrollTo(0, 0); }
  }

  const ACCIONES = {
    aprobar: (id) => `Pedido ${id} aprobado. Se creó el despacho ${demo.aprobarPedido(id)}.`,
    reponer: (id) => `Entraron ${nf.format(demo.recibirReposicion(id))} unidades de ${demo.producto(id).nombre}.`,
    pagar: (id) => `Pago de ${demo.cliente(id).nombre} registrado: ${mill(demo.registrarPago(id))}.`,
    avanzar: (id) => `Despacho ${id}: ${demo.avanzarDespacho(id).toLowerCase()}.`,
    reiniciar: () => { demo.reiniciar(); vista = 'inicio'; ordenes = {}; recordar('replaceState'); return 'La demo volvió a su punto de partida.'; },
  };

  // El historial guarda solo el nombre de la vista, para que "Atrás" funcione dentro de la demo.
  const recordar = (metodo) => { try { history[metodo]({ vista }, ''); } catch { /* visor sin historial: la demo funciona igual */ } };
  function navegar(destino) { if (!Object.hasOwn(VISTAS, destino)) return; vista = destino; ordenes = {}; avisos.classList.remove('visible'); recordar('pushState'); dibujar(true); }

  function entrar() {
    verificarEntorno(window);
    demo = crearDemo(FIXTURE);
    recordar('replaceState');
    dibujar(true);
    addEventListener('popstate', (ev) => { vista = ev.state && Object.hasOwn(VISTAS, ev.state.vista) ? ev.state.vista : 'inicio'; ordenes = {}; avisos.classList.remove('visible'); dibujar(true); });
    addEventListener('resize', pintarTendencia);
  }

  function portada() {
    app.innerHTML = `<main class="portada"><p class="logo">Gesto</p><h1>Demo comercial con datos inventados</h1><p>La empresa, las marcas, los clientes y las cifras de este recorrido no existen. Nada de lo que hagas aquí se guarda ni sale de este navegador.</p><button type="button" class="primario" data-hacer="entrar" data-id="">Entrar a la demo ficticia</button></main>`;
  }
  function rechazar(error) {
    app.innerHTML = `<main class="portada"><p class="logo">Gesto</p><h1>La demo no arrancó</h1><p>${esc(error.detalle || 'Ocurrió un error inesperado.')}</p><p><small>${esc(error.codigo || 'ERROR')}</small></p></main>`;
  }

  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-ir],[data-hacer]'); if (!b) return;
    // Un doble clic o doble toque cuenta una vez: el segundo caería sobre el botón que apareció en ese lugar.
    const repetido = ev.detail && ultimo && ev.timeStamp - ultimo.t < 500 && Math.hypot(ev.clientX - ultimo.x, ev.clientY - ultimo.y) < 24;
    ultimo = { t: ev.timeStamp, x: ev.clientX, y: ev.clientY };
    if (repetido) return;
    if (b.dataset.ir) return navegar(b.dataset.ir);
    if (b.dataset.hacer === 'entrar') { try { entrar(); } catch (error) { rechazar(error); } return; }
    const mensaje = ACCIONES[b.dataset.hacer](b.dataset.id);
    dibujar(b.dataset.hacer === 'reiniciar');
    if (!ev.detail) (app.querySelector(`[data-hacer="${b.dataset.hacer}"][data-id="${b.dataset.id}"]`) || app.querySelector('h1')).focus({ preventScroll: true });
    avisos.textContent = mensaje; avisos.classList.add('visible');
    clearTimeout(avisos.reloj); avisos.reloj = setTimeout(() => avisos.classList.remove('visible'), 4500);
  });

  try { if (resolverModo(location.search)) entrar(); else portada(); } catch (error) { rechazar(error); }
}
