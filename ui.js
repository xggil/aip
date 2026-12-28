export const $ = i => document.getElementById(i);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const dm = d => d ? d.slice(8) + '/' + d.slice(5, 7) : 'sin fecha';
export const dmy = d => d ? dm(d) + '/' + d.slice(2, 4) : 'sin fecha';
let tAviso;
export function aviso(t, malo) { const a = $('aviso'); a.textContent = t; a.className = malo ? 'malo' : ''; a.hidden = !t; clearTimeout(tAviso); if (t && !malo) tAviso = setTimeout(() => { a.hidden = true; }, 9000); }
export const opc = (lista, sel) => lista.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(sel ?? '') ? ' selected' : ''}>${esc(t)}</option>`).join('');
/* Diálogo con formulario. guardar(form) puede lanzar un error, que se muestra dentro */
export function dialogo({ titulo, cuerpo, boton, guardar, extra = '' }) {
  const d = $('dlg');
  d.innerHTML = `<form method="dialog"><h2>${esc(titulo)}</h2>${cuerpo}<p class="err" aria-live="polite"></p><div class="fila"><button type="button" class="cerrar">${boton ? 'Cancelar' : 'Cerrar'}</button>${extra}${boton ? `<button class="p" value="ok">${esc(boton)}</button>` : ''}</div></form>`;
  const f = d.querySelector('form'), err = d.querySelector('.err');
  const cerrar = () => d.close();
  d.querySelector('.cerrar').onclick = cerrar;
  const correr = async fn => { err.textContent = ''; const b = [...d.querySelectorAll('button')]; b.forEach(x => x.disabled = true); try { const r = await fn(f); if (r !== false) cerrar(); } catch (e) { err.textContent = e.message; } finally { b.forEach(x => x.disabled = false); } };
  f.onsubmit = e => { e.preventDefault(); if (guardar) correr(guardar); };
  if (!d.open) d.showModal();
  return { d, f, correr, cerrar };
}
/* Días laborables */
let fest = new Map();
export const ponerFestivos = l => { fest = new Map(l.map(f => [f.fecha, f.laborable])); };
export function dias(a, b) { if (!a || !b) return null; let n = 0; const x = new Date(a + 'T12:00Z'), y = new Date(b + 'T12:00Z'); while (x < y) { x.setUTCDate(x.getUTCDate() + 1); const f = fest.get(x.toISOString().slice(0, 10)); if (x.getUTCDay() % 6 ? f === undefined : f === true) n++; } return n; }
