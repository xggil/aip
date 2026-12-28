import { rpc, leer, crear, cambiar, borrar } from './datos.js';
import { $, esc, aviso, dialogo, opc, dmy } from './ui.js';

const TIPOS = [['tren', 'Tren'], ['tranvia', 'Tranvía'], ['metro', 'Metro']], SIT = [['firme', 'Firme'], ['previsto', 'Previsto'], ['terminado', 'Terminado']], UNI = [['coche', 'Por coche'], ['tren', 'Con el último coche del tren']];
const ZONAS = [['caldereria', 'Calderería'], ['blanco', 'En blanco'], ['pintura', 'En pintura'], ['pintadas', 'Pintadas'], ['linea', 'Estación de línea'], ['tras_pc9', 'Tras PC9'], ['pc11', 'PC11 dado'], ['exw', 'EXW'], ['pac', 'PAC']], HITOS = [['', 'Ninguno'], ['PC2', 'PC2'], ['PC3', 'PC3'], ['PC9', 'PC9'], ['PC11', 'PC11']];
const HOJAS = [['proyectos', 'Proyectos'], ['composicion', 'Composición'], ['lineas', 'Líneas y puntos'], ['rutas', 'Rutas'], ['orden', 'Orden de planificación'], ['calendario', 'Calendario']];
let P, admin = false, hoja = 'proyectos', alCambiar = () => {}, turno = 0;
const nombre = (l, v) => (l.find(x => x[0] === v) || [0, v])[1], num = v => v === '' ? null : +v;
const rango = a => { const o = []; for (const n of a) { const u = o.at(-1); if (u && n === u[1] + 1) u[1] = n; else o.push([n, n]); } return o.map(([a, b]) => a === b ? `TS${String(a).padStart(3, '0')}` : `TS${String(a).padStart(3, '0')} a TS${String(b).padStart(3, '0')}`).join(', '); };
const listaTipos = t => t.toUpperCase().split(/[\s,;+]+/).filter(Boolean);
const tabla = (cab, filas) => `<div class="tabla"><table><thead><tr>${cab.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${filas.map(f => `<tr>${f.map(c => `<td>${c}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${cab.length}" class="soft">Todavía no hay datos.</td></tr>`}</tbody></table></div>`;
const bot = (a, id, t) => admin ? `<button class="mini" data-a="${a}" data-id="${id}">${t}</button>` : '';

export async function abrir(proyecto, rol, cb) { P = proyecto; admin = rol === 'admin'; if (cb) alCambiar = cb; await pintar(); }
async function pintar() {
  $('hojas').innerHTML = HOJAS.map(([k, t]) => `<button data-h="${k}" ${k === hoja ? 'aria-current="page"' : ''}>${t}</button>`).join('');
  const t = ++turno, html = await VISTA[hoja](); if (t === turno) { $('hoja').innerHTML = html; ENGANCHAR[hoja]?.(); }
}
const listo = async t => { await pintar(); aviso(t); };
let C = {};

const VISTA = {
  async proyectos() {
    const [ps, vs, ts] = await Promise.all([leer('proyectos'), leer('v_coches'), leer('trenes')]); C.ps = ps;
    return `<div class="cab"><h2>Proyectos</h2>${admin ? '<button class="p" data-a="nuevoP">Nuevo proyecto</button>' : ''}</div>` + tabla(['Código', 'Nombre', 'Destino', 'Tipo', 'Trenes', 'Coches', 'PC2, PC3, PC9 y PC11', 'Situación', ''], ps.map(p => [`<b>${esc(p.codigo)}</b>`, esc(p.nombre), esc(p.destino), nombre(TIPOS, p.tipo), ts.filter(t => t.proyecto_id === p.id).length || '<span class="falta">Falta</span>', vs.filter(c => c.proyecto_id === p.id).length || '<span class="falta">Falta</span>', nombre(UNI, p.unidad_pcx), nombre(SIT, p.situacion), bot('editP', p.id, 'Editar')]));
  },
  async composicion() {
    const [k, v] = await Promise.all([leer('tipos_coche', { proyecto_id: P.id }, 'orden'), leer('v_coches', { proyecto_id: P.id })]); C.k = k; C.v = v;
    const t = new Map(); v.forEach(c => { if (!t.has(c.numero)) t.set(c.numero, []); t.get(c.numero).push(c); });
    const g = new Map(); [...t].sort((a, b) => a[0] - b[0]).forEach(([n, cs]) => { const s = cs.sort((a, b) => a.tipo_orden - b.tipo_orden).map(c => c.tipo).join(' + '); if (!g.has(s)) g.set(s, []); g.get(s).push(n); });
    return `<div class="cab"><h2>Composición de ${esc(P.codigo)}</h2>${admin ? '<button class="p" data-a="rango">Definir trenes</button>' : ''}</div><p class="soft">${t.size} trenes y ${v.length} coches. Cada tren tiene una efectividad por tipo de coche, por ejemplo ${esc(v[0]?.efectividad || P.codigo + '001A')}.</p>` + tabla(['Trenes', 'Composición', 'Coches por tren'], [...g].map(([s, n]) => [rango(n), `<b>${esc(s)}</b>`, s.split(' + ').length]))
      + `<h3>Tipos de coche</h3><p class="soft">Al cambiar el código se renombran todas sus efectividades. Las fechas se mantienen.</p>` + tabla(['Código', 'Orden en el tren', 'Con cabina', 'Coches', ''], k.map(k => [`<b>${esc(k.codigo)}</b>`, k.orden, k.cabina ? 'Sí' : 'No', v.filter(c => c.tipo_id === k.id).length, bot('editK', k.id, 'Editar')]));
  },
  async lineas() {
    const [l, p, x] = await Promise.all([leer('lineas', {}, 'orden'), leer('puntos', {}, 'orden'), leer('puntos_proyecto', { proyecto_id: P.id }, 'punto_id')]); Object.assign(C, { l, p, x }); C.lin ??= l.find(l => l.sector === 'fitting')?.id; const L = l.find(a => a.id === C.lin) || l[0]; C.lin = L.id;
    const ps = p.filter(p => p.linea_id === L.id);
    return `<div class="cab"><h2>Líneas y puntos de referencia</h2>${admin ? '<button data-a="nuevaL">Nueva línea</button>' : ''}</div><div class="fichas">${l.map(a => `<button data-a="verL" data-id="${a.id}" aria-pressed="${a.id === L.id}">${esc(a.nombre)}</button>`).join('')}</div><div class="cab"><h3>${esc(L.nombre)}: ${ps.length} puntos</h3><span>${bot('editL', L.id, 'Editar línea')} ${admin ? '<button class="p" data-a="nuevoU">Nuevo punto</button>' : ''}</span></div>`
      + tabla(['Orden', 'Punto de referencia', 'Código MPS', 'Estación física', 'Zona', 'Hito', 'Capacidad', 'Acopla', ''], ps.map(p => { const e = x.find(x => x.punto_id === p.id); return [p.orden, `<b>${esc(p.nombre)}</b>`, esc(p.codigo_mps), esc(p.estacion), nombre(ZONAS, p.zona), e ? `${e.hito || 'Ninguno'} <span class="soft">solo en ${esc(P.codigo)}</span>` : p.hito || '', p.capacidad ? `${p.capacidad} ${p.unidad_capacidad === 'TS' ? 'TS' : p.capacidad === 1 ? 'coche' : 'coches'}` : '', p.acopla ? `${p.acopla} coches` : '', bot('editU', p.id, 'Editar')]; }));
  },
  async rutas() {
    const [r, l, k] = await Promise.all([leer('rutas', {}, 'proyecto_id'), leer('lineas', {}, 'orden'), leer('tipos_coche', {}, 'orden')]); Object.assign(C, { r, l, k });
    const pr = C.ps || (C.ps = await leer('proyectos')), nl = i => l.find(l => l.id === i)?.nombre || '';
    const fila = r => [`<b>${esc(pr.find(p => p.id === r.proyecto_id)?.codigo)}</b>`, esc(nl(r.linea_id)), `TS${String(r.ts_desde).padStart(3, '0')}`, r.ts_hasta ? `TS${String(r.ts_hasta).padStart(3, '0')}` : 'En adelante', r.tipo_id ? esc(k.find(k => k.id === r.tipo_id)?.codigo) : 'Todos'];
    return `<div class="cab"><h2>Rutas de ${esc(P.codigo)}</h2>${admin ? '<button class="p" data-a="nuevaR">Nueva ruta</button>' : ''}</div><p class="soft">En qué línea se monta cada tren. Una ruta para un tipo de coche concreto manda sobre la de todos.</p>` + tabla(['Proyecto', 'Línea', 'Desde', 'Hasta', 'Coches', ''], r.filter(r => r.proyecto_id === P.id).map(r => [...fila(r), bot('editR', r.id, 'Editar')]))
      + '<h3>Resto de proyectos</h3>' + tabla(['Proyecto', 'Línea', 'Desde', 'Hasta', 'Coches'], r.filter(r => r.proyecto_id !== P.id).map(fila));
  },
  async orden() {
    const [v, h, l] = await Promise.all([leer('v_coches', { proyecto_id: P.id }, 'orden'), leer('v_posicion', {}, 'coche_id'), leer('lineas', {}, 'orden')]);
    const hechos = new Set(h.map(h => h.coche_id)); C.o = v.filter(c => !hechos.has(c.id));
    const ls = l.filter(l => C.o.some(c => c.linea_id === l.id)), g = ls.map(l => [l.nombre, C.o.filter(c => c.linea_id === l.id)]), s = C.o.filter(c => !c.linea_id); if (s.length) g.push(['Sin línea asignada', s]);
    return `<div class="cab"><h2>Orden de planificación de ${esc(P.codigo)}</h2></div><p class="soft">Coches que aún no han pasado por el PC2, en el orden en que se harán. Los 3 primeros de cada línea son los que se ven en calderería.${admin ? ' Arrastra un coche o usa las flechas para cambiarlo.' : ''}</p><div class="cols">${g.map(([n, c]) => `<section><h3>${esc(n)} <span class="soft">(${c.length})</span></h3><ol class="orden">${c.map((c, i) => `<li data-id="${c.id}" ${admin ? 'draggable="true"' : ''} class="${i < 3 ? 'sig' : ''}"><span>${i + 1}</span><b>${esc(c.efectividad)}</b>${admin ? `<button class="mini" data-a="sube" data-id="${c.id}" aria-label="Adelantar ${esc(c.efectividad)}" ${i ? '' : 'disabled'}>↑</button><button class="mini" data-a="baja" data-id="${c.id}" aria-label="Retrasar ${esc(c.efectividad)}">↓</button>` : ''}</li>`).join('')}</ol></section>`).join('') || '<p>No quedan coches por planificar.</p>'}</div>`;
  },
  async calendario() {
    const f = (await leer('festivos', {}, 'fecha')).map(f => f.fecha), a = [...new Set(f.map(f => f.slice(0, 4)))]; C.f = f; if (!a.includes(C.anyo)) C.anyo = a.includes(String(new Date().getFullYear())) ? String(new Date().getFullYear()) : a[0];
    return `<div class="cab"><h2>Días sin producción</h2>${admin ? '<button class="p" data-a="nuevoF">Añadir día</button>' : ''}</div><p class="soft">Festivos y cierres entre semana. Se usan para contar los días laborables; los fines de semana ya no cuentan.</p><div class="fichas">${a.map(x => `<button data-a="anyo" data-id="${x}" aria-pressed="${x === C.anyo}">${x}</button>`).join('')}</div><div class="fest">${f.filter(x => x.startsWith(C.anyo || '-')).map(x => admin ? `<button class="mini" data-a="quitaF" data-id="${x}" aria-label="Quitar ${dmy(x)}">${dmy(x)} ×</button>` : `<span>${dmy(x)}</span>`).join('')}</div>`;
  }
};

/* Arrastrar en el orden de planificación */
const ENGANCHAR = { orden() {
  if (!admin) return; let q;
  $('hoja').querySelectorAll('.orden').forEach(o => {
    o.ondragstart = e => { q = e.target.closest('li'); e.dataTransfer.effectAllowed = 'move'; };
    o.ondragover = e => { const s = e.target.closest('li'); if (!q || q.parentNode !== o) return; e.preventDefault(); o.querySelectorAll('.aqui').forEach(x => x.classList.remove('aqui')); s?.classList.add('aqui'); };
    o.ondragend = () => { o.querySelectorAll('.aqui').forEach(x => x.classList.remove('aqui')); q = null; };
    o.ondrop = e => { e.preventDefault(); const s = e.target.closest('li'); if (q && s && s !== q) reordenar(+q.dataset.id, +s.dataset.id); };
  });
} };
async function reordenar(id, antes) { try { await rpc('mover_orden', { p_coche: id, p_antes_de: antes }); await pintar(); } catch (e) { aviso(e.message, true); } }

const camposP = p => `<div class="dos"><label>Código (3 caracteres)<input name="codigo" maxlength="3" pattern="[A-Za-z0-9]{3}" required value="${esc(p?.codigo)}"></label><label>Situación<select name="situacion">${opc(SIT, p?.situacion || 'previsto')}</select></label></div><label>Nombre<input name="nombre" required value="${esc(p?.nombre)}"></label><div class="dos"><label>Destino<input name="destino" value="${esc(p?.destino)}"></label><label>Tipo<select name="tipo">${opc(TIPOS, p?.tipo)}</select></label></div><label>Los hitos PCx se dan<select name="unidad">${opc(UNI, p?.unidad_pcx)}</select></label>`;
const borrador = (tabla, id, que, tras) => ({ extra: '<button type="button" class="borra">Borrar</button>', con(x) { const b = x.d.querySelector('.borra'); let s = 0; b.onclick = () => { if (!s++) { b.textContent = `Sí, borrar ${que}`; return; } x.correr(async () => { await borrar(tabla, { id }); await tras?.(); await listo('Borrado.'); }); }; } });
function dlgPunto(p) {
  const e = p && C.x.find(x => x.punto_id === p.id), b = p && borrador('puntos', p.id, 'el punto'), max = Math.max(0, ...C.p.filter(q => q.linea_id === C.lin).map(q => q.orden));
  const x = dialogo({ titulo: p ? `Punto ${p.nombre}` : 'Nuevo punto de referencia', extra: b?.extra, boton: 'Guardar', cuerpo: `<div class="dos"><label>Nombre<input name="nombre" required value="${esc(p?.nombre)}"></label><label>Orden<input name="orden" type="number" min="0" required value="${p?.orden ?? max + 1}"></label><label>Código MPS<input name="mps" value="${esc(p?.codigo_mps)}"></label><label>Estación física<input name="estacion" value="${esc(p?.estacion)}"></label><label>Zona de la vista<select name="zona">${opc(ZONAS, p?.zona || 'linea')}</select></label><label>Hito<select name="hito">${opc(HITOS, p?.hito)}</select></label><label>Capacidad<input name="cap" type="number" min="1" value="${p?.capacidad ?? ''}"></label><label>Unidad<select name="uni">${opc([['coche', 'Coches'], ['TS', 'TS']], p?.unidad_capacidad)}</select></label></div><label>Coches que se acoplan aquí<input name="acopla" type="number" min="2" value="${p?.acopla ?? ''}" placeholder="Solo tranvías"></label>${p ? `<label>Hito en ${esc(P.codigo)}<select name="exc">${opc([['=', 'El mismo que el general'], ['', 'Ninguno'], ...HITOS.slice(1)], e ? e.hito || '' : '=')}</select></label>` : ''}`,
    guardar: async f => {
      const v = { nombre: f.nombre.value.trim(), orden: +f.orden.value, codigo_mps: f.mps.value.trim(), estacion: f.estacion.value.trim(), zona: f.zona.value, hito: f.hito.value || null, capacidad: num(f.cap.value), unidad_capacidad: f.uni.value, acopla: num(f.acopla.value) };
      if (p) { await cambiar('puntos', { id: p.id }, v); const w = f.exc.value, k = { proyecto_id: P.id, punto_id: p.id }; if (w === '=') { if (e) await borrar('puntos_proyecto', k); } else if (e) await cambiar('puntos_proyecto', k, { hito: w || null }); else await crear('puntos_proyecto', { ...k, hito: w || null }); }
      else await crear('puntos', { ...v, linea_id: C.lin });
      await listo('Punto guardado.');
    } }); b?.con(x);
}
function dlgLinea(l) {
  const b = l && borrador('lineas', l.id, 'la línea', () => { C.lin = undefined; });
  const x = dialogo({ titulo: l ? l.nombre : 'Nueva línea', extra: b?.extra, boton: 'Guardar', cuerpo: `<div class="dos"><label>Código<input name="codigo" required value="${esc(l?.codigo)}" placeholder="L7"></label><label>Nombre<input name="nombre" required value="${esc(l?.nombre)}" placeholder="Línea 7"></label><label>Sector<select name="sector">${opc([['fitting', 'Montaje'], ['caldereria', 'Calderería'], ['pintura', 'Pintura'], ['final', 'Final']], l?.sector)}</select></label><label>Orden<input name="orden" type="number" required value="${l?.orden ?? C.l.length + 1}"></label></div>`,
    guardar: async f => { const v = { codigo: f.codigo.value.trim(), nombre: f.nombre.value.trim(), sector: f.sector.value, orden: +f.orden.value }; if (l) await cambiar('lineas', { id: l.id }, v); else C.lin = (await crear('lineas', v))[0].id; await listo('Línea guardada.'); } }); b?.con(x);
}
function dlgRuta(r) {
  const b = r && borrador('rutas', r.id, 'la ruta');
  const x = dialogo({ titulo: r ? `Ruta de ${P.codigo}` : `Nueva ruta de ${P.codigo}`, extra: b?.extra, boton: 'Guardar', cuerpo: `<div class="dos"><label>Línea<select name="linea">${opc(C.l.filter(l => l.sector === 'fitting').map(l => [l.id, l.nombre]), r?.linea_id)}</select></label><label>Coches<select name="tipo">${opc([['', 'Todos'], ...C.k.filter(k => k.proyecto_id === P.id).map(k => [k.id, k.codigo])], r?.tipo_id)}</select></label><label>Desde el tren<input name="desde" type="number" min="1" required value="${r?.ts_desde ?? 1}"></label><label>Hasta el tren<input name="hasta" type="number" min="1" value="${r?.ts_hasta ?? ''}" placeholder="En adelante"></label></div>`,
    guardar: async f => { const v = { linea_id: +f.linea.value, tipo_id: num(f.tipo.value), ts_desde: +f.desde.value, ts_hasta: num(f.hasta.value) }; if (v.ts_hasta && v.ts_hasta < v.ts_desde) throw new Error('El tren final va antes que el inicial.'); if (r) await cambiar('rutas', { id: r.id }, v); else await crear('rutas', { ...v, proyecto_id: P.id }); await listo('Ruta guardada.'); } }); b?.con(x);
}
const ACC = {
  nuevoP: () => dialogo({ titulo: 'Nuevo proyecto', boton: 'Crear proyecto', cuerpo: camposP() + `<div class="dos"><label>Número de trenes<input name="trenes" type="number" min="0" max="999" value="0"></label><label>Tipos de coche<input name="tipos" placeholder="AAA BBB CCC"></label></div><p class="soft">Si aún no sabes los nombres, usa AAA, BBB, CCC. Podrás cambiarlos cuando quieras.</p>`,
    guardar: async f => { const t = listaTipos(f.tipos.value), n = +f.trenes.value; if (n && !t.length) throw new Error('Indica los tipos de coche de cada tren.'); const id = await rpc('crear_proyecto', { p_codigo: f.codigo.value.toUpperCase(), p_nombre: f.nombre.value.trim(), p_destino: f.destino.value.trim(), p_tipo: f.tipo.value, p_unidad: f.unidad.value, p_situacion: f.situacion.value, p_trenes: n, p_tipos: t }); await alCambiar(id); await listo('Proyecto creado. Falta indicar su línea en Rutas.'); } }),
  editP(id) { const p = C.ps.find(p => p.id === id), b = borrador('proyectos', id, p.codigo, () => alCambiar()); b.con(dialogo({ titulo: `Proyecto ${p.codigo}`, extra: b.extra, boton: 'Guardar', cuerpo: camposP(p) + `<label>Notas<textarea name="notas" rows="2">${esc(p.notas)}</textarea></label>`, guardar: async f => { await cambiar('proyectos', { id }, { codigo: f.codigo.value.toUpperCase(), nombre: f.nombre.value.trim(), destino: f.destino.value.trim(), tipo: f.tipo.value, unidad_pcx: f.unidad.value, situacion: f.situacion.value, notas: f.notas.value }); await alCambiar(); await listo('Proyecto guardado.'); } })); },
  rango: () => dialogo({ titulo: `Definir trenes de ${P.codigo}`, boton: 'Guardar composición', cuerpo: `<div class="dos"><label>Del tren<input name="desde" type="number" min="1" max="999" required value="1"></label><label>Al tren<input name="hasta" type="number" min="1" max="999" required value="${Math.max(1, ...C.v.map(c => c.numero))}"></label></div><label>Tipos de coche, en orden<input name="tipos" required value="${esc(C.k.map(k => k.codigo).join(' '))}" placeholder="AAA BBB CCC"></label><p class="soft">Crea los trenes que falten y deja el rango con esa composición. Los coches con fechas reales no se pueden quitar.</p>`,
    guardar: async f => { const r = await rpc('definir_composicion', { p_proyecto: P.id, p_desde: +f.desde.value, p_hasta: +f.hasta.value, p_tipos: listaTipos(f.tipos.value) }); await listo(r); } }),
  editK(id) { const k = C.k.find(k => k.id === id); dialogo({ titulo: `Tipo de coche ${k.codigo}`, boton: 'Guardar', cuerpo: `<div class="dos"><label>Código<input name="codigo" maxlength="4" pattern="[A-Za-z0-9]{1,4}" required value="${esc(k.codigo)}"></label><label>Orden en el tren<input name="orden" type="number" min="1" required value="${k.orden}"></label></div><label class="check"><input type="checkbox" name="cabina" ${k.cabina ? 'checked' : ''}>Lleva cabina</label>`, guardar: async f => { await cambiar('tipos_coche', { id }, { codigo: f.codigo.value.toUpperCase(), orden: +f.orden.value, cabina: f.cabina.checked }); await listo('Tipo de coche guardado.'); } }); },
  verL(id) { C.lin = id; return pintar(); }, nuevaL: () => dlgLinea(), editL: id => dlgLinea(C.l.find(l => l.id === id)), nuevoU: () => dlgPunto(), editU: id => dlgPunto(C.p.find(p => p.id === id)),
  nuevaR: () => dlgRuta(), editR: id => dlgRuta(C.r.find(r => r.id === id)),
  sube(id) { const c = C.o.find(c => c.id === id), q = C.o.filter(x => x.linea_id === c.linea_id), i = q.indexOf(c); return reordenar(id, q[i - 1].id); },
  baja(id) { const c = C.o.find(c => c.id === id), q = C.o.filter(x => x.linea_id === c.linea_id), i = q.indexOf(c); if (q[i + 1]) return reordenar(id, q[i + 2]?.id ?? null); },
  anyo(x) { C.anyo = String(x); return pintar(); },
  async quitaF(x) { await borrar('festivos', { fecha: x }); await listo(`${dmy(x)} vuelve a ser laborable.`); },
  nuevoF: () => dialogo({ titulo: 'Añadir día sin producción', boton: 'Añadir', cuerpo: '<label>Fecha<input name="fecha" type="date" required></label>', guardar: async f => { const d = f.fecha.value; if (!(new Date(d + 'T12:00Z').getUTCDay() % 6)) throw new Error('Es fin de semana: ya no cuenta como laborable.'); await crear('festivos', { fecha: d }); C.anyo = d.slice(0, 4); await listo('Día añadido.'); } })
};
export function preparar() {
  $('hojas').onclick = e => { const b = e.target.closest('[data-h]'); if (b) { hoja = b.dataset.h; pintar().catch(e => aviso(e.message, true)); } };
  $('hoja').onclick = async e => { const b = e.target.closest('[data-a]'); if (!b) return; try { await ACC[b.dataset.a](/^\d+$/.test(b.dataset.id) ? +b.dataset.id : b.dataset.id); } catch (er) { aviso(er.message, true); } };
}
