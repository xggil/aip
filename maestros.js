import { rpc, leer, crear, borrar } from './datos.js';
import { $, esc, aviso, dialogo, dmy } from './ui.js';
import { rejilla, pulsa } from './rejilla.js';

const TIPOS = [['tren', 'Tren'], ['tranvia', 'Tranvía'], ['metro', 'Metro']], SIT = [['firme', 'Firme'], ['previsto', 'Previsto'], ['terminado', 'Terminado']];
export const SECC = [['caldereria', 'Calderería'], ['pintura', 'Pintura'], ['fitting', 'Fitting'], ['final', 'Testing']];
const HITOS = [['', ''], ['PC2', 'PC2'], ['PC3', 'PC3'], ['PC9', 'PC9'], ['PC11', 'PC11']], HOJAS = [['proyectos', 'Proyectos'], ['composicion', 'Composición'], ['lineas', 'Líneas'], ['rutas', 'Rutas'], ['orden', 'Orden'], ['calendario', 'Calendario']];
const nom = (l, v) => (l.find(x => String(x[0]) === String(v)) || [0, ''])[1], ts = n => 'TS' + String(n).padStart(3, '0'), txtR = ([a, b]) => a === b ? ts(a) : `${ts(a)} a ${ts(b)}`;
let admin = false, hoja = 'proyectos', turno = 0, C = {}, F = {};
const porLinea = (a, b) => SECC.findIndex(s => s[0] === a.sector) - SECC.findIndex(s => s[0] === b.sector) || a.codigo.length - b.codigo.length || a.codigo.localeCompare(b.codigo);
const huecos = (desde, hasta, rs) => { const o = []; let a = desde; for (const r of rs.filter(r => r[1] >= desde && r[0] <= hasta).sort((x, y) => x[0] - y[0])) { if (r[0] > a) o.push([a, r[0] - 1]); a = Math.max(a, r[1] + 1); } if (a <= hasta) o.push([a, hasta]); return o; };
const fichas = (n, l, sel) => `<div class="fichas" data-f="${n}">${l.map(([v, t]) => `<button data-v="${esc(v)}" aria-pressed="${String(v) === String(sel)}">${esc(t)}</button>`).join('')}</div>`;

export async function abrir(rol) { admin = rol === 'admin'; await pintar(); }
async function pintar() {
  $('hojas').innerHTML = HOJAS.map(([k, t]) => `<button data-h="${k}" ${k === hoja ? 'aria-current="page"' : ''}>${t}</button>`).join('');
  const t = ++turno, y = scrollY, [ps, ks, cs, rs, ls] = await Promise.all([leer('proyectos'), leer('tipos_coche', {}, 'id'), leer('composiciones'), leer('rutas'), leer('lineas')]);
  if (t !== turno) return; Object.assign(C, { ps, ks: ks.sort((a, b) => a.orden - b.orden), cs, rs, ls: ls.sort(porLinea) });
  await VISTA[hoja](t); if (t === turno) scrollTo(0, y);
}
const pro = i => C.ps.find(p => p.id === +i), cod = i => pro(i)?.codigo || '', tipo = i => C.ks.find(k => k.id === +i)?.codigo || '?', tiposDe = i => C.ks.filter(k => k.proyecto_id === +i), ordP = i => C.ps.findIndex(p => p.id === +i);
const prefijos = i => [...new Set(C.cs.filter(c => c.proyecto_id === +i).map(c => c.prefijo))];
function faltan(p) { const cs = C.cs.filter(c => c.proyecto_id === p.id), n = cs.reduce((s, c) => s + c.ts_hasta - c.ts_desde + 1, 0); if (n >= p.trenes) return null; if (prefijos(p.id).length > 1) return { txt: `faltan ${p.trenes - n} trenes por configurar` }; const h = huecos(1, p.trenes, cs.map(c => [c.ts_desde, c.ts_hasta])); return { txt: 'faltan ' + h.map(txtR).join(', '), h: h[0] }; }
const opP = () => [['', 'Elige'], ...C.ps.map(p => [p.id, p.codigo])];
const filtroP = () => fichas('p', [['', 'Todos'], ...C.ps.map(p => [p.id, p.codigo])], F.p || '');
const pasa = f => !F.p || String(f.proyecto_id) === String(F.p);
const marco = (tit, resto = '', nota = '') => { $('hoja').innerHTML = `<div class="cab"><h2>${tit}</h2></div>${nota ? `<p class="soft">${nota}</p>` : ''}${resto}<div id="rej"></div>`; };

const VISTA = {
  proyectos() {
    marco('Proyectos');
    rejilla($('rej'), { admin, filas: C.ps, recargar: pintar, clase: f => f.situacion === 'terminado' ? 'term' : '', quien: f => `Se borrará ${f.codigo}, ${f.nombre}, con sus trenes y rutas. Solo es posible si ningún coche tiene fechas reales.`,
      abrir: f => ({ ...f, coches: tiposDe(f.id).map(k => ({ id: k.id, codigo: k.codigo })) }), nuevo: () => ({ codigo: '', nombre: '', destino: '', tipo: 'tren', trenes: 0, secuencia: '', situacion: 'previsto', coches: [{ id: '', codigo: '' }] }),
      guardar: v => rpc('guardar_proyecto', { p: { ...v, trenes: +v.trenes || 0 } }), borrar: f => borrar('proyectos', { id: f.id }),
      cols: [{ k: 'codigo', t: 'Código', ancho: 5, ver: f => `<b>${esc(f.codigo)}</b>` }, { k: 'nombre', t: 'Nombre', ancho: 28 }, { k: 'destino', t: 'Destino', ancho: 18 }, { k: 'tipo', t: 'Tipo', tipo: 'sel', ops: () => TIPOS, ver: f => nom(TIPOS, f.tipo) }, { k: 'situacion', t: 'Situación', tipo: 'sel', ops: () => SIT, ver: f => nom(SIT, f.situacion) },
        { k: 'trenes', t: 'Trenes', tipo: 'num', min: 0, ancho: 7, ver: f => f.trenes || '<span class="falta">Falta</span>' },
        { k: 'n', t: 'Coches', fijo: 1, ver: f => { if (!f.id) return ''; const n = C.cs.filter(c => c.proyecto_id === f.id).reduce((s, c) => s + (c.ts_hasta - c.ts_desde + 1) * c.tipos.length, 0), x = faltan(pro(f.id)); return (n || '') + (x && f.trenes ? ` <span class="falta" title="${esc(x.txt)}">${n ? 'incompleto' : 'Falta composición'}</span>` : ''); } },
        { k: 'coches', t: 'Nombres de los coches', ver: f => tiposDe(f.id).map(k => esc(k.codigo)).join(' '), editar: v => `<span class="varios">${v.coches.map(c => `<input data-cid="${c.id}" value="${esc(c.codigo)}" maxlength="4" style="width:6ch" aria-label="Nombre de coche">`).join('')}<button type="button" class="mini" data-otro title="Añadir otro coche">+</button></span>`, leer: (td, v) => { v.coches = [...td.querySelectorAll('input')].map(i => ({ id: i.dataset.cid, codigo: i.value.trim().toUpperCase() })); } },
        { k: 'secuencia', t: 'Secuencia de trenes', ancho: 30, ver: f => esc(f.secuencia) || '<span class="soft">Correlativa</span>' }] });
  },
  composicion() {
    marco('Composición de trenes', filtroP(), 'Los coches van en su orden físico en el tren. El primero y el último llevan cabina.');
    const fs = []; for (const p of C.ps) { if (!pasa({ proyecto_id: p.id })) continue; fs.push(...C.cs.filter(c => c.proyecto_id === p.id).sort((a, b) => prefijos(p.id).indexOf(a.prefijo) - prefijos(p.id).indexOf(b.prefijo) || a.ts_desde - b.ts_desde)); const x = p.trenes && faltan(p); if (x) fs.push({ aviso: `${p.codigo}: ${x.txt}`, nuevo: nuevaC(p.id) }); }
    const max = Math.max(6, ...C.cs.map(c => c.tipos.length));
    rejilla($('rej'), { admin, filas: fs, recargar: pintar, quien: f => `Se borrará la composición ${f.prefijo} ${txtR([f.ts_desde, f.ts_hasta])} y sus trenes. Solo es posible si no tienen fechas reales.`, nuevo: () => nuevaC(F.p || ''), guardar: v => rpc('guardar_composicion', { p: { ...v, tipos: v.tipos.map(String) } }), borrar: f => rpc('borrar_composicion', { p_id: f.id }),
      cols: v => [{ k: 'proyecto_id', t: 'Proyecto', tipo: 'sel', ops: opP, ver: f => `<b>${esc(cod(f.proyecto_id))}</b>`, re: v => Object.assign(v, { ...nuevaC(v.proyecto_id), id: v.id }) }, { k: 'prefijo', t: 'Prefijo', ancho: 5 }, { k: 'ts_desde', t: 'Tren inicial', tipo: 'num', ancho: 7 }, { k: 'ts_hasta', t: 'Tren final', tipo: 'num', ancho: 7 },
        { k: 'n', t: 'Coches', ver: f => f.tipos.length, editar: v => `<input name="n" type="number" min="1" max="20" value="${v.tipos.length}" style="width:6ch" aria-label="Número de coches">`, leer: (td, v) => { const n = Math.min(20, Math.max(1, +td.querySelector('input').value || 1)); while (v.tipos.length < n) v.tipos.push(''); v.tipos.length = n; }, re: () => {} },
        ...Array.from({ length: Math.max(max, v?.tipos.length || 0) }, (_, i) => ({ k: 'c' + i, t: 'Coche ' + (i + 1), ver: f => f.tipos[i] ? esc(tipo(f.tipos[i])) : '', editar: v => i < v.tipos.length ? `<select aria-label="Coche ${i + 1}"><option value="">Elige</option>${tiposDe(v.proyecto_id).map(k => `<option value="${k.id}" ${k.id === +v.tipos[i] ? 'selected' : ''}>${esc(k.codigo)}</option>`).join('')}</select>` : '', leer: (td, v) => { const s = td?.querySelector('select'); if (s && i < v.tipos.length) v.tipos[i] = s.value; } }))] });
  },
  async lineas(t) {
    const [ps, xs] = await Promise.all([leer('puntos'), leer('puntos_proyecto', {}, 'punto_id')]); if (t !== turno) return;
    const L = C.ls.find(l => l.id === +F.l) || (F.l === 'nueva' ? { id: 'nueva', codigo: '', nombre: '', sector: 'fitting' } : C.ls.find(l => l.sector === 'fitting') || C.ls[0]); F.l = L.id;
    const mias = ps.filter(p => p.linea_id === L.id && !p.por_asignar).sort((a, b) => a.orden - b.orden), pend = ps.filter(p => p.linea_id === L.id && p.por_asignar).sort((a, b) => a.orden - b.orden), edif = [...new Set(ps.map(p => p.edificio).filter(Boolean))];
    $('hoja').innerHTML = `<div class="cab"><h2>Líneas</h2></div><div class="secciones">${SECC.map(([s, n]) => `<div><h4>${n}</h4>${fichas('l', C.ls.filter(l => l.sector === s).map(l => [l.id, l.sector === 'fitting' ? l.codigo : l.nombre]), F.l)}</div>`).join('')}${admin ? '<button class="sutil" data-addl>+ Añadir línea</button>' : ''}</div><datalist id="edif">${edif.map(e => `<option value="${esc(e)}">`).join('')}</datalist><div id="rejL"></div>${L.id === 'nueva' ? '' : `<h3>Estaciones de ${esc(L.nombre)}</h3><div id="rej"></div>${pend.length ? `<h3>Puntos de referencia por asignar <span class="soft">(${pend.length})</span></h3><p class="soft">Vienen de los MPS con sus fechas. Elige su línea y pasarán a ella; hasta entonces no se ven en la vista de las líneas.</p><div id="rejP"></div>` : ''}${L.sector === 'fitting' ? '<h3>Hito distinto en algún proyecto</h3><div id="rejX"></div>' : ''}`}`;
    const g = rejilla($('rejL'), { admin, filas: L.id === 'nueva' ? [] : [L], recargar: pintar, quien: f => `Se borrará la ${f.nombre} con sus estaciones. Solo es posible si no tiene rutas ni fechas reales.`, nuevo: L.id === 'nueva' ? () => L : null, guardar: async v => { F.l = await rpc('guardar_linea', { p: { ...v, id: v.id === 'nueva' ? null : v.id } }); }, borrar: f => rpc('borrar_linea', { p_id: f.id }),
      cols: [{ k: 'codigo', t: 'Línea', ancho: 6, ver: f => `<b>${esc(f.codigo)}</b>` }, { k: 'nombre', t: 'Nombre', ancho: 26 }, { k: 'sector', t: 'Sector', tipo: 'sel', ops: () => SECC, ver: f => nom(SECC, f.sector) }] });
    if (L.id === 'nueva') return g.nueva();
    const base = [{ k: 'nombre', t: 'Estación', ancho: 14, ver: f => `<b>${esc(f.nombre)}</b>` }, { k: 'estacion', t: 'Nombre de la estación', ancho: 22 }, { k: 'codigo_mps', t: 'Punto de referencia', ancho: 10 }, { k: 'edificio', t: 'Edificio', ancho: 12, lista: 'edif' }];
    const guardar = v => rpc('guardar_punto', { p: { ...v, linea_id: +v.linea_id, por_asignar: v.por_asignar || false } }), mover = async (f, n) => { try { await rpc('mover_punto', { p_id: f.id, p_orden: n }); await pintar(); } catch (e) { aviso(e.message, true); } };
    rejilla($('rej'), { admin, filas: mias, recargar: pintar, clase: f => f.activa ? '' : 'inactiva', sinBorrar: f => f.sistema, nuevo: () => ({ linea_id: L.id, nombre: '', estacion: '', codigo_mps: '', edificio: '', hito: '', capacidad: 1, unidad_capacidad: 'coche', acopla: '' }), guardar,
      quien: f => `Se eliminará la estación ${f.nombre}.`, borrar: async f => { try { await rpc('borrar_punto', { p_id: f.id }); } catch (e) { if (!/inactiva/.test(e.message)) throw e; dialogo({ titulo: `${f.nombre} tiene fechas reales`, cuerpo: '<p>No se puede eliminar sin perder el historial de los coches. Puedes marcarla como inactiva: deja de salir en la línea y conserva sus fechas.</p>', boton: 'Marcar como inactiva', guardar: () => activar(f, false) }); return false; } },
      acciones: f => (f.activa ? '' : '<button class="mini" data-acc="activar">Activar</button>') + (f.sistema === 'fin' ? '' : '<button class="ico" data-acc="sube" title="Subir" aria-label="Subir">↑</button><button class="ico" data-acc="baja" title="Bajar" aria-label="Bajar">↓</button>'),
      accion: (a, f) => a === 'activar' ? activar(f, true).catch(e => aviso(e.message, true)) : avisaOrden(f, f.orden + (a === 'sube' ? -1 : 1), mias.length, mover), arrastra: (f, d) => avisaOrden(f, d.orden, mias.length, mover),
      cols: [{ k: 'orden', t: 'Orden', fijo: 1 }, ...base, { k: 'hito', t: 'Hito', tipo: 'sel', ops: () => HITOS }, { k: 'capacidad', t: 'Capacidad', tipo: 'num', ancho: 6 }, { k: 'unidad_capacidad', t: 'Unidad', tipo: 'sel', ops: () => [['coche', 'Coche'], ['TS', 'TS']], ver: f => f.capacidad ? f.unidad_capacidad === 'TS' ? 'TS' : 'Coche' : '' }, { k: 'acopla', t: 'Acopla', tipo: 'num', min: 2, ancho: 6 }] });
    if (pend.length) rejilla($('rejP'), { admin, filas: pend, recargar: pintar, quien: f => `Se eliminará el punto ${f.codigo_mps}, ${f.nombre}.`, borrar: f => rpc('borrar_punto', { p_id: f.id }), abrir: f => ({ ...f, a: '' }), guardar: v => guardar({ ...v, linea_id: v.a || v.linea_id, por_asignar: !v.a }),
      cols: [{ ...base[2] }, { ...base[0], ancho: 26 }, { ...base[1] }, base[3], { k: 'a', t: 'Línea', tipo: 'sel', ops: () => [['', 'Por asignar'], ...C.ls.map(l => [l.id, l.sector === 'fitting' ? l.codigo : l.nombre])], ver: () => '<span class="falta">Por asignar</span>' }] });
    if (L.sector === 'fitting') { const filas = xs.filter(x => mias.some(p => p.id === x.punto_id)).map(x => ({ ...x, id: x.proyecto_id + '-' + x.punto_id, hito: x.hito || '' })).sort((a, b) => ordP(a.proyecto_id) - ordP(b.proyecto_id));
      rejilla($('rejX'), { admin, filas, recargar: pintar, vacio: 'Ninguno.', quien: f => `${cod(f.proyecto_id)} volverá a usar el hito general de la estación.`, nuevo: () => ({ proyecto_id: '', punto_id: mias[0]?.id, hito: 'PC9' }), borrar: f => borrar('puntos_proyecto', { proyecto_id: f.proyecto_id, punto_id: f.punto_id }),
        guardar: async v => { if (!v.proyecto_id) throw new Error('Elige un proyecto.'); if (v.id) { const [a, b] = v.id.split('-'); await borrar('puntos_proyecto', { proyecto_id: +a, punto_id: +b }); } await crear('puntos_proyecto', { proyecto_id: +v.proyecto_id, punto_id: +v.punto_id, hito: v.hito || null }); },
        cols: [{ k: 'proyecto_id', t: 'Proyecto', tipo: 'sel', ops: opP, ver: f => `<b>${esc(cod(f.proyecto_id))}</b>` }, { k: 'punto_id', t: 'Estación', tipo: 'sel', ops: () => mias.map(p => [p.id, p.nombre]), ver: f => esc(mias.find(p => p.id === f.punto_id)?.nombre) }, { k: 'hito', t: 'Hito', tipo: 'sel', ops: () => [['', 'Ninguno'], ...HITOS.slice(1)], ver: f => f.hito || 'Ninguno' }] }); }
  },
  rutas() {
    marco('Rutas', filtroP(), 'Marca los coches en su orden de fabricación: de ahí sale el orden estándar de cada línea.');
    const sec = i => C.ls.find(l => l.id === +i)?.sector || 'fitting', fs = [], nueva = (p = '', x = {}) => ({ proyecto_id: p, sector: 'fitting', linea_id: '', prefijo: '', ts_desde: 1, ts_hasta: pro(p)?.trenes || '', tipos: [], ...x });
    for (const p of C.ps) { if (!pasa({ proyecto_id: p.id })) continue; const rs = C.rs.filter(r => r.proyecto_id === p.id).map(r => ({ ...r, sector: sec(r.linea_id), prefijo: r.prefijo || '' }));
      fs.push(...rs.sort((a, b) => SECC.findIndex(s => s[0] === a.sector) - SECC.findIndex(s => s[0] === b.sector) || a.prefijo.localeCompare(b.prefijo) || a.ts_desde - b.ts_desde || a.linea_id - b.linea_id));
      const g = new Map(); for (const c of C.cs.filter(c => c.proyecto_id === p.id)) for (const k of c.tipos) for (const h of huecos(c.ts_desde, c.ts_hasta, rs.filter(r => r.sector === 'fitting' && r.tipos.includes(k) && (!r.prefijo || r.prefijo === c.prefijo)).map(r => [r.ts_desde, r.ts_hasta]))) { const q = c.prefijo + '|' + h.join('-'); if (!g.has(q)) g.set(q, { h, pre: c.prefijo, k: [] }); g.get(q).k.push(k); }
      for (const x of g.values()) fs.push({ aviso: `${x.pre}: ${txtR(x.h)} sin línea de Fitting (${x.k.map(tipo).join(', ')})`, nuevo: nueva(p.id, { ts_desde: x.h[0], ts_hasta: x.h[1], tipos: x.k, prefijo: prefijos(p.id).length > 1 ? x.pre : '' }) }); }
    rejilla($('rej'), { admin, filas: fs, recargar: pintar, quien: f => `Se eliminará la ruta de ${cod(f.proyecto_id)} por ${C.ls.find(l => l.id === f.linea_id)?.nombre}, ${txtR([f.ts_desde, f.ts_hasta])}.`, nuevo: () => nueva(F.p || ''), guardar: v => rpc('guardar_ruta', { p: { ...v, sector: undefined, tipos: v.tipos.map(String) } }), borrar: f => rpc('borrar_ruta', { p_id: f.id }),
      cols: [{ k: 'proyecto_id', t: 'Proyecto', ver: f => `<b>${esc(cod(f.proyecto_id))}</b>${f.prefijo ? ` <span class="soft">trenes ${esc(f.prefijo)}</span>` : ''}`, editar: v => { const q = prefijos(v.proyecto_id); return `<select name="proyecto_id" aria-label="Proyecto">${C.ps.length ? opP().map(([a, b]) => `<option value="${a}" ${String(a) === String(v.proyecto_id) ? 'selected' : ''}>${esc(b)}</option>`).join('') : ''}</select>${q.length > 1 ? ` <select name="prefijo" aria-label="Prefijo"><option value="">Todos</option>${q.map(x => `<option ${x === v.prefijo ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>` : ''}`; },
        leer: (td, v) => { const n = td.querySelector('[name=proyecto_id]').value; v.prefijo = td.querySelector('[name=prefijo]')?.value || ''; if (String(n) !== String(v.proyecto_id)) Object.assign(v, { proyecto_id: n, tipos: [], prefijo: '', ts_hasta: pro(n)?.trenes || '' }); }, re: () => {} },
        { k: 'sector', t: 'Sección', tipo: 'sel', ops: () => SECC, ver: f => nom(SECC, f.sector), re: v => { v.linea_id = ''; const l = C.ls.filter(l => l.sector === v.sector); if (l.length === 1) v.linea_id = l[0].id; } }, { k: 'linea_id', t: 'Línea', tipo: 'sel', ops: v => [['', 'Elige'], ...C.ls.filter(l => l.sector === v.sector).map(l => [l.id, l.nombre])], ver: f => esc(C.ls.find(l => l.id === f.linea_id)?.nombre) }, { k: 'ts_desde', t: 'TS inicial', tipo: 'num', ancho: 7 }, { k: 'ts_hasta', t: 'TS final', tipo: 'num', ancho: 7 },
        { k: 'tipos', t: 'Coches', ver: f => f.tipos.map(k => esc(tipo(k))).join(', '), editar: v => `<span class="varios">${tiposDe(v.proyecto_id).map(k => { const i = v.tipos.indexOf(k.id); return `<button type="button" class="mini marca" data-tipo="${k.id}" aria-pressed="${i >= 0}">${esc(k.codigo)}${i >= 0 ? `<sup>${i + 1}</sup>` : ''}</button>`; }).join('') || '<span class="soft">Elige proyecto</span>'}</span>`, leer: () => {} }] });
  },
  async orden(t) {
    const con = C.ps.filter(p => C.rs.some(r => r.proyecto_id === p.id) && p.situacion !== 'terminado'); if (!con.some(p => p.id === +F.op)) F.op = con[0]?.id; F.os ||= 'fitting';
    const ls = C.ls.filter(l => l.sector === F.os && C.rs.some(r => r.proyecto_id === +F.op && r.linea_id === l.id)); if (F.ol && !ls.some(l => l.id === +F.ol)) F.ol = '';
    const vis = ls.filter(l => !F.ol || l.id === +F.ol), d = await Promise.all(vis.map(l => rpc('datos_orden', { p_proyecto: +F.op, p_linea: l.id }))); if (t !== turno) return;
    const filas = vis.flatMap((l, i) => d[i].map((x, j) => ({ ...x, id: l.id + '-' + x.id, coche: x.id, l, pos: j + 1, n: d[i].length })));
    marco('Orden', `<div class="filtros">${fichas('op', con.map(p => [p.id, p.codigo]), F.op)}${fichas('os', SECC, F.os)}${ls.length > 1 ? fichas('ol', [['', 'Todas'], ...ls.map(l => [l.id, l.codigo])], F.ol || '') : ''}</div>`, `Coches que aún no han entrado en la sección, según el estándar de Rutas.${admin ? ' Para moverlos, arrástralos, usa las flechas o haz clic en la posición y escribe la nueva.' : ''}`);
    const mover = async (f, n) => { try { await rpc('mover_orden', { p_coche: f.coche, p_linea: f.l.id, p_posicion: Math.max(1, Math.min(f.n, n)) }); await pintar(); const r = $('rej').querySelector(`[data-id="${f.id}"]`); r?.classList.add('movida'); aviso(`${f.e} pasa a la posición ${Math.max(1, Math.min(f.n, n))} de la ${f.l.nombre}.`); } catch (e) { aviso(e.message, true); } };
    rejilla($('rej'), { admin, filas, recargar: async () => {}, clase: f => f.m ? 'manual' : '', vacio: 'No quedan coches por entrar en esta sección.', guardar: async v => { await mover(v, +v.pos || 1); }, arrastra: (f, x) => f.l.id === x.l.id ? mover(f, x.pos) : aviso('Solo se puede mover dentro de su línea.', true),
      acciones: f => `<button class="ico" data-acc="sube" title="Subir" aria-label="Subir ${esc(f.e)}" ${f.pos > 1 ? '' : 'disabled'}>↑</button><button class="ico" data-acc="baja" title="Bajar" aria-label="Bajar ${esc(f.e)}" ${f.pos < f.n ? '' : 'disabled'}>↓</button>`,
      accion: async (a, f) => { if (a === 'std') { try { await rpc('restaurar_orden', { p_coche: f.coche, p_linea: f.l.id }); await pintar(); aviso(`${f.e} vuelve al orden estándar.`); } catch (e) { aviso(e.message, true); } } else mover(f, f.pos + (a === 'sube' ? -1 : 1)); },
      cols: [{ k: 'pos', t: 'Posición', tipo: 'num', ancho: 7 }, { k: 's', t: 'Sección', fijo: 1, ver: () => nom(SECC, F.os) }, { k: 'l', t: 'Línea', fijo: 1, ver: f => esc(f.l.nombre) }, { k: 'e', t: 'Efectividad', fijo: 1, ver: f => `<b>${esc(f.e)}</b>` }, { k: 'm', t: 'Cambio manual', fijo: 1, ver: f => f.m ? `${esc(f.m)}, ${new Date(f.f).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })} ${admin ? '<button class="mini" data-acc="std">Volver al estándar</button>' : ''}` : '' }] });
  },
  async calendario(t) {
    C.f = new Map((await leer('festivos', {}, 'fecha')).map(f => [f.fecha, f.laborable])); if (t !== turno) return; const h = new Date(); F.a ??= h.getFullYear(); F.mes ??= h.getMonth(); F.modo ||= 'anyo'; calendario();
  }
};
const nuevaC = i => { const p = pro(i), x = p && faltan(p), u = C.cs.filter(c => c.proyecto_id === +i).at(-1); return { proyecto_id: i, prefijo: u?.prefijo || p?.codigo || '', ts_desde: x?.h?.[0] || 1, ts_hasta: x?.h?.[1] || p?.trenes || '', tipos: u ? [...u.tipos] : tiposDe(i).map(k => k.id).concat(tiposDe(i).length ? [] : ['']) }; };
const activar = async (f, a) => { await rpc('activar_punto', { p_id: f.id, p_activa: a }); await pintar(); aviso(`${f.nombre} ${a ? 'vuelve a estar activa' : 'queda inactiva'}.`); };
function avisaOrden(f, n, max, mover) { if (n < 1 || n > max || n === f.orden) return; if (F.okOrden === f.linea_id) return mover(f, n); dialogo({ titulo: `Mover ${f.nombre}`, cuerpo: '<p>El orden de las estaciones define por dónde avanzan los coches. Si ya tienen fechas en esta línea, puede cambiar la estación en la que aparecen en Actual.</p>', boton: 'Mover', guardar: async () => { F.okOrden = f.linea_id; await mover(f, n); } }); }

/* Calendario */
const iso = (a, m, d) => `${a}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`, MES = m => new Date(2026, m, 1).toLocaleDateString('es-ES', { month: 'long' });
const finde = f => !(new Date(f + 'T12:00Z').getUTCDay() % 6), labora = f => finde(f) ? C.f.get(f) === true : !C.f.has(f);
function mes(a, m) {
  const n = new Date(a, m + 1, 0).getDate(), v = (new Date(a, m, 1).getDay() + 6) % 7, hoy = new Date().toLocaleDateString('sv-SE'); let lab = 0, o = '';
  for (let d = 1; d <= n; d++) { const f = iso(a, m, d), l = labora(f); lab += l; o += `<button data-dia="${f}" class="${l ? finde(f) ? 'lab extra' : 'lab' : finde(f) ? 'finde' : 'fest'}${f === hoy ? ' hoy' : ''}" ${admin ? '' : 'disabled'} aria-label="${dmy(f)}, ${l ? 'laborable' : finde(f) ? 'fin de semana' : 'festivo'}">${d}</button>`; }
  return { lab, html: `<section class="mes"><h3>${MES(m)} <span class="soft">${lab} laborables</span></h3><div class="dias">${['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(x => `<span>${x}</span>`).join('')}${'<i></i>'.repeat(v)}${o}</div></section>` };
}
function calendario() {
  const ms = Array.from({ length: 12 }, (_, m) => mes(F.a, m)), tot = ms.reduce((s, m) => s + m.lab, 0), uno = F.modo === 'mes';
  $('hoja').innerHTML = `<div class="cab"><h2>Calendario</h2></div><div class="filtros"><span class="paso"><button data-cal="-1" aria-label="Anterior">←</button><b>${uno ? MES(F.mes) + ' ' + F.a : F.a}</b><button data-cal="1" aria-label="Siguiente">→</button></span>${fichas('modo', [['anyo', 'Año'], ['mes', 'Mes']], F.modo)}<span class="total"><b>${tot}</b> días laborables en ${F.a}</span></div><p class="leyenda"><i class="lab"></i>Laborable <i class="fest"></i>Festivo o cierre <i class="finde"></i>Fin de semana <i class="lab extra"></i>Fin de semana trabajado${admin ? '. Haz clic en un día para cambiarlo.' : ''}</p><div class="${uno ? 'cal uno' : 'cal'}">${uno ? ms[F.mes].html : ms.map(m => m.html).join('')}</div>`;
}
async function dia(f) { const h = C.f.has(f); try { if (h) { C.f.delete(f); calendario(); await borrar('festivos', { fecha: f }); } else { C.f.set(f, finde(f)); calendario(); await crear('festivos', { fecha: f, laborable: finde(f) }); } $('hoja').querySelector(`[data-dia="${f}"]`)?.focus(); } catch (e) { aviso(e.message, true); await pintar(); } }

export function preparar() {
  $('hojas').onclick = e => { const b = e.target.closest('[data-h]'); if (b) { hoja = b.dataset.h; aviso(''); $('hoja').innerHTML = ''; pintar().catch(e => aviso(e.message, true)); } };
  $('hoja').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.otro != null) return pulsa(b, v => v.coches.push({ id: '', codigo: '' }));
    if (b.dataset.tipo) return pulsa(b, v => { const k = +b.dataset.tipo, i = v.tipos.indexOf(k); i < 0 ? v.tipos.push(k) : v.tipos.splice(i, 1); });
    if (b.dataset.dia) return dia(b.dataset.dia);
    if (b.dataset.cal) { const s = +b.dataset.cal; if (F.modo === 'mes') { F.mes += s; if (F.mes < 0) { F.mes = 11; F.a--; } if (F.mes > 11) { F.mes = 0; F.a++; } } else F.a += s; return calendario(); }
    const f = b.closest('[data-f]')?.dataset.f; if (b.dataset.addl != null) F.l = 'nueva'; else if (f) F[f] = b.dataset.v; else return;
    if (f === 'modo') return calendario(); aviso(''); pintar().catch(e => aviso(e.message, true));
  });
}
