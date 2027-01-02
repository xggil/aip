import { esc, opc, aviso, dialogo } from './ui.js';
/* Tabla de maestros: clic en una celda para editar la fila, botón Añadir en la cabecera (nueva()), papelera por fila.
   cols: {k, t, ver(f), tipo: texto|num|sel, ops(v), ancho, re, editar(v), leer(td, v), fijo}  */
const ICONO = '<svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M3 4h10M6.5 4V2.5h3V4M4.5 4l.6 9.5h5.8l.6-9.5M7 6.500v5M9 6.500v5" fill="none" stroke="currentColor" stroke-width="1.200"/></svg>';
export function rejilla(el, o) {
  let ed = null, ocupado = false;
  const cols = () => typeof o.cols === 'function' ? o.cols(ed?.v) : o.cols, fila = id => o.filas.find(f => String(f.id) === String(id));
  const ver = (c, f) => c.ver ? c.ver(f) : esc(f[c.k]);
  const control = (c, v) => c.editar ? c.editar(v) : c.fijo ? (c.ver ? c.ver(v) : esc(v[c.k])) : c.tipo === 'sel' ? `<select name="${c.k}" aria-label="${esc(c.t)}">${opc(c.ops(v), v[c.k])}</select>` : `<input name="${c.k}" aria-label="${esc(c.t)}" ${c.tipo === 'num' ? 'type="number" min="' + (c.min ?? 1) + '"' : ''} value="${esc(v[c.k])}" style="width:${c.ancho || 10}ch" ${c.max ? `maxlength="${c.max}"` : ''} ${c.lista ? `list="${c.lista}"` : ''}>`;
  const trEd = cs => `<tr class="ed" data-ed>${cs.map(c => `<td data-k="${c.k}">${control(c, ed.v)}</td>`).join('')}<td class="acc"></td></tr>`;
  function pintar() {
    const cs = cols(), n = cs.length + 1, v = el.querySelector('.alta'), sx = v?.scrollLeft, sy = v?.scrollTop;
    el.innerHTML = `<div class="tabla alta"><table class="rej"><thead><tr>${cs.map(c => `<th>${esc(c.t)}</th>`).join('')}<th></th></tr></thead><tbody>${ed?.nueva ? trEd(cs) : ''}${o.filas.map(f => f.aviso ? `<tr class="faltan" ${o.admin && f.nuevo ? `data-falta="${o.filas.indexOf(f)}" tabindex="0"` : ''}><td colspan="${n}">${esc(f.aviso)}${o.admin && f.nuevo ? ' <b>Completar</b>' : ''}</td></tr>`
      : ed && !ed.nueva && String(ed.id) === String(f.id) ? trEd(cs) : `<tr data-id="${f.id}" class="${o.clase?.(f) || ''}" ${o.admin ? 'tabindex="0"' : ''} ${o.arrastra && o.admin ? 'draggable="true"' : ''}>${cs.map(c => `<td data-k="${c.k}">${ver(c, f)}</td>`).join('')}<td class="acc">${o.admin ? (o.acciones?.(f) || '') + (o.borrar && !(o.sinBorrar?.(f)) ? `<button class="ico" data-borra title="Eliminar" aria-label="Eliminar">${ICONO}</button>` : '') : ''}</td></tr>`).join('')}
      ${!o.filas.length && !ed ? `<tr><td colspan="${n}" class="soft">${esc(o.vacio || 'Todavía no hay datos.')}</td></tr>` : ''}</tbody></table></div>`; if (v) el.querySelector('.alta').scrollTo(sx, ed?.nueva ? 0 : sy);
  }
  const trE = () => el.querySelector('[data-ed]');
  function leer() { const tr = trE(); if (!tr) return; for (const c of cols()) { if (c.fijo) continue; const td = tr.querySelector(`[data-k="${c.k}"]`); if (c.leer) c.leer(td, ed.v); else { const i = td?.querySelector(`[name="${c.k}"]`); if (i) ed.v[c.k] = i.value; } } }
  function enfocar(k) { const tr = trE(), i = tr?.querySelector(`[data-k="${k}"] :is(input,select,button)`) || tr?.querySelector('input,select'); i?.focus(); if (i?.select && i.type !== 'number') i.select(); }
  function repintar(k) { ocupado = true; pintar(); enfocar(k); ocupado = false; }
  function editar(v, nueva, k) { ed = { v: structuredClone(v), id: v.id, nueva }; leerInicial(); repintar(k); }
  function leerInicial() { ed.antes = JSON.stringify(ed.v); }
  const cancelar = () => { ed = null; ocupado = true; pintar(); ocupado = false; };
  async function guardar(intro) {
    if (!ed || ocupado) return true; leer();
    if (!(intro && ed.nueva) && JSON.stringify(ed.v, (k, x) => x == null ? '' : typeof x === 'number' ? String(x) : x) === JSON.stringify(JSON.parse(ed.antes), (k, x) => x == null ? '' : typeof x === 'number' ? String(x) : x)) { cancelar(); return true; }
    ocupado = true; const tr = trE(); tr.classList.add('espera');
    try { await o.guardar(ed.v, ed.nueva); ed = null; aviso(''); await o.recargar(); return true; } catch (e) { aviso(e.message, true); tr.classList.remove('espera'); return false; } finally { ocupado = false; }
  }
  const confirmar = f => dialogo({ titulo: 'Eliminar', cuerpo: `<p>${esc(o.quien(f))}</p>`, boton: 'Eliminar', guardar: async () => { if (await o.borrar(f) === false) return false; await o.recargar(); aviso('Eliminado.'); } });
  el.onclick = async e => {
    const f0 = e.target.closest('tr[data-id]'); if (f0 && !e.target.closest('[data-acc],[data-borra]')) o.alPulsar?.(fila(f0.dataset.id));
    if (!o.admin || e.target.closest('[data-ed]')) return;
    const b = e.target.closest('[data-borra]'), ac = e.target.closest('[data-acc]'), tr = e.target.closest('tr'); if (!tr || !el.contains(tr) || tr.closest('thead')) return;
    const id = tr.dataset.id, k = e.target.closest('td')?.dataset.k;
    if (ed) { if (!await guardar()) return; }
    if (b) return o.confirmar ? o.confirmar(fila(id)) : confirmar(fila(id)); if (ac) return o.accion(ac.dataset.acc, fila(id));
    if (tr.dataset.falta) return editar(o.filas[tr.dataset.falta].nuevo, true); if (id && fila(id) && !o.soloLectura) editar(o.abrir ? o.abrir(fila(id)) : fila(id), false, k);
  };
  el.onkeydown = e => { const en = e.target.closest('[data-ed]'); if (en) { if (e.key === 'Escape') { e.preventDefault(); cancelar(); aviso(''); } else if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') { e.preventDefault(); guardar(true); } } else if (e.key === 'Enter' && e.target.tagName === 'TR') { e.preventDefault(); e.target.click(); } };
  el.onchange = e => { const td = e.target.closest('[data-ed] td'); if (!td) return; const c = cols().find(c => c.k === td.dataset.k); if (c?.re) { leer(); c.re(ed.v); repintar(td.dataset.k); } };
  el.addEventListener('pulsa', e => { leer(); e.detail(ed.v); repintar(e.target.closest('td').dataset.k); });
  el.addEventListener('focusout', e => { if (!ed || ocupado) return; const n = e.relatedTarget; setTimeout(() => { if (!ed || ocupado || trE()?.contains(document.activeElement)) return; if (n || !trE()?.matches(':hover')) guardar(); }, 120); });
  if (o.arrastra) { let q; el.ondragstart = e => { q = e.target.closest('tr[data-id]'); e.dataTransfer.effectAllowed = 'move'; }; el.ondragover = e => { const t = e.target.closest('tr[data-id]'); if (!q || !t) return; e.preventDefault(); el.querySelectorAll('.aqui').forEach(x => x.classList.remove('aqui')); t.classList.add('aqui'); }; el.ondragend = () => { q = null; el.querySelectorAll('.aqui').forEach(x => x.classList.remove('aqui')); }; el.ondrop = e => { e.preventDefault(); const t = e.target.closest('tr[data-id]'); if (q && t && t !== q) o.arrastra(fila(q.dataset.id), fila(t.dataset.id)); }; }
  pintar(); return { nueva: () => editar(o.nuevo(), true) };
}
export const pulsa = (b, fn) => b.dispatchEvent(new CustomEvent('pulsa', { bubbles: true, detail: fn }));
