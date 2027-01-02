import { rpc, leer } from './datos.js';
import { $, esc, aviso, guarda, lee } from './ui.js';
import { contexto } from './ficha.js';
import { nuevoF } from './filtros.js';
import * as tabla from './tabla.js';
import * as visual from './visual.js';
import * as mapa from './mapa.js';
/* Módulo Actual: proyectos elegidos, fecha, filtros y las vistas Efectividad, Fechas, Visual, Mapa y PCx */
export const OPCIONES = [['tabla', 'Efectividad'], ['fechas', 'Fechas'], ['visual', 'Visual'], ['mapa', 'Mapa'], ['pcx', 'PCx']], opcion = {};
const V = { tabla: tabla.efectividad, fechas: tabla.fechas, pcx: tabla.pcx, visual, mapa }, esTabla = v => v !== 'visual' && v !== 'mapa', SIT = ['firme', 'previsto', 'extra', 'terminado'];
export const S = { ps: [], sel: null, fecha: '', puede: false, D: null, F: nuevoF(), conFechas: lee('confechas') !== '0' };
let rol, turno = 0;
export const elegidos = () => { const c = S.ps.filter(p => S.sel.has(p.id)); return c.length ? c : S.ps; };
export async function cargarProyectos() {
  S.ps = (await leer('proyectos')).filter(p => p.trenes).sort((a, b) => SIT.indexOf(a.situacion) - SIT.indexOf(b.situacion) || a.id - b.id);
  if (!S.sel) { const g = lee('proyectos'); S.sel = new Set(g == null ? S.ps.slice(0, 1).map(p => p.id) : g.split(',').filter(Boolean).map(Number)); }
}
export const chips = ps => `<div class="proyectos" role="group" aria-label="Proyectos">${ps.map(p => `<button data-p="${p.id}" title="${esc(p.nombre)}" aria-pressed="${S.sel.has(p.id)}">${esc(p.codigo)}</button>`).join('')}</div>`;
export const alternar = i => { S.sel.has(i) ? S.sel.delete(i) : S.sel.add(i); guarda('proyectos', [...S.sel].join()); };
export async function abrir(r) {
  rol = r; const t = ++turno, v = opcion.v, dur = $('vista').dataset.v !== v; S.puede = rol !== 'lector' && !S.fecha;
  await cargarProyectos();
  const ids = elegidos().map(p => p.id), D = await rpc(esTabla(v) ? 'datos_tabla' : 'datos_actual', { p_proyectos: ids, p_fecha: S.fecha || null });
  if (t !== turno) return; if (D.filas) { const o = new Map(ids.map((x, i) => [x, i])); D.filas.sort((a, b) => o.get(a.pr) - o.get(b.pr)); } S.D = contexto(D); if (dur) { $('vista').innerHTML = ''; $('vista').dataset.v = v; }
  $('barra').innerHTML = `<div class="linea1"><label class="fecha" title="Elige un día para ver la situación de entonces"><input type="date" id="dia" value="${D.fecha}" max="${D.hoy}"></label>${S.fecha ? '<button class="mini" id="hoy">Volver a hoy</button>' : ''}${chips(S.ps)}${v === 'visual' ? `<span class="sep"></span><button class="inter" id="confechas" role="switch" aria-checked="${S.conFechas}">Fechas<i></i></button>` : ''}</div><div class="linea2" id="mandos"></div>`;
  await V[v].pintar(dur || S.salta); S.salta = false;
}
export const recargar = async () => { document.body.classList.add('cargando'); try { await abrir(rol); } finally { document.body.classList.remove('cargando'); } };
/* Deshacer: los últimos movimientos de los proyectos que se ven */
export const ultimas = async () => S.puede ? (await rpc('ultimas_operaciones', { p_proyectos: elegidos().map(p => p.id) })).map(o => ({ ...o, lineas: [o.que] })) : [];
export const deshacer = id => rpc('deshacer', { p_operacion: id });
export async function hacer(f, args) { const r = await rpc(f, args); await recargar(); aviso(r); }
export function preparar() {
  const fallo = x => aviso(x.message, true);
  $('barra').addEventListener('click', e => {
    const p = e.target.closest('[data-p]');
    if (p) { const i = +p.dataset.p; alternar(i); p.setAttribute('aria-pressed', S.sel.has(i)); S.salta = true; return recargar().catch(fallo); }
    if (e.target.id === 'hoy') { S.fecha = ''; S.salta = opcion.v === 'fechas'; return recargar().catch(fallo); }
    const s = e.target.closest('#confechas'); if (s) { S.conFechas = !S.conFechas; guarda('confechas', S.conFechas ? '1' : '0'); s.setAttribute('aria-checked', S.conFechas); visual.pintar(); }
  });
  $('barra').addEventListener('change', e => { if (e.target.id === 'dia' && e.target.value) { S.fecha = e.target.value >= S.D.hoy ? '' : e.target.value; S.salta = opcion.v === 'fechas'; recargar().catch(fallo); } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && S.D && !$('actual').hidden && !$('dlg').open && !mapa.eligiendo()) recargar().catch(fallo); });
  tabla.preparar(); visual.preparar();
}
