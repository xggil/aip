import { rpc, leer } from './datos.js';
import { $, esc, aviso, guarda, lee } from './ui.js';
import { contexto } from './ficha.js';
import * as tabla from './tabla.js';
import * as visual from './visual.js';
import * as mapa from './mapa.js';
/* Módulo Actual: proyectos elegidos, fecha y las vistas Efectividad, Fechas, Visual y Mapa */
export const OPCIONES = [['tabla', 'Efectividad'], ['fechas', 'Fechas'], ['visual', 'Visual'], ['mapa', 'Mapa']], opcion = {};
const V = { tabla: tabla.efectividad, fechas: tabla.fechas, visual, mapa }, esTabla = v => v === 'tabla' || v === 'fechas', SIT = ['firme', 'previsto', 'extra', 'terminado'];
export const S = { ps: [], sel: null, fecha: '', puede: false, D: null };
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
  const ids = elegidos().map(p => p.id), D = esTabla(v) ? await rpc('datos_tabla', { p_proyectos: ids }) : await rpc('datos_actual', { p_proyectos: ids, p_fecha: S.fecha || null });
  if (t !== turno) return; if (D.filas) { const o = new Map(ids.map((x, i) => [x, i])); D.filas.sort((a, b) => o.get(a.pr) - o.get(b.pr)); } S.D = contexto(D); if (dur) { $('vista').innerHTML = ''; $('vista').dataset.v = v; }
  $('barra').innerHTML = `<div class="linea1">${esTabla(v) ? `<b class="hoy">${dmyy(D.hoy)}</b>` : `<label class="fecha" title="Elige un día pasado para ver la situación de entonces"><input type="date" id="dia" value="${D.fecha}" max="${D.hoy}"></label>${S.fecha ? '<button class="mini" id="hoy">Volver a hoy</button>' : ''}`}${chips(S.ps)}</div><div class="linea2" id="mandos"></div>`;
  await V[v].pintar(dur || S.salta); S.salta = false;
}
const dmyy = d => d.split('-').reverse().join('/');
export const recargar = async () => { document.body.classList.add('cargando'); try { await abrir(rol); } finally { document.body.classList.remove('cargando'); } };
/* Deshacer: el último movimiento de los proyectos que se ven */
export const ultima = async () => { const o = S.D?.ultima; return o && S.puede ? { id: o.id, lineas: [o.descripcion], quien: o.quien, creada: o.creada } : null; };
export const deshacer = async id => { const r = await rpc('deshacer', { p_operacion: id }); await recargar(); return r; };
export async function hacer(f, args) { const r = await rpc(f, args); await recargar(); aviso(r); }
export function preparar() {
  $('barra').addEventListener('click', e => {
    const p = e.target.closest('[data-p]'), fallo = x => aviso(x.message, true);
    if (p) { const i = +p.dataset.p; alternar(i); p.setAttribute('aria-pressed', S.sel.has(i)); S.salta = true; return recargar().catch(fallo); }
    if (e.target.id === 'hoy') { S.fecha = ''; return recargar().catch(fallo); }
  });
  $('barra').addEventListener('change', e => { if (e.target.id === 'dia' && e.target.value) { S.fecha = e.target.value >= S.D.hoy ? '' : e.target.value; recargar().catch(x => aviso(x.message, true)); } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && S.D && !$('actual').hidden && !$('dlg').open) recargar().catch(e => aviso(e.message, true)); });
  tabla.preparar(); visual.preparar();
}
