export const $ = i => document.getElementById(i);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const dm = d => d ? d.slice(8) + '/' + d.slice(5, 7) : 'sin fecha';
export const dmy = d => d ? dm(d) + '/' + d.slice(2, 4) : 'sin fecha';
let tAviso;
export function aviso(t, malo) { const a = $('aviso'); a.textContent = t; a.className = malo ? 'malo' : ''; a.hidden = !t; clearTimeout(tAviso); if (t && !malo) tAviso = setTimeout(() => { a.hidden = true; }, 9000); }
export const opc = (lista, sel) => lista.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(sel ?? '') ? ' selected' : ''}>${esc(t)}</option>`).join('');
/* Diálogo con formulario. guardar(form) puede lanzar un error, que se muestra dentro */
export function dialogo({ titulo, sub, cuerpo, boton, guardar, extra = '' }) {
  const d = $('dlg');
  d.innerHTML = `<form method="dialog"><h2>${esc(titulo)}${sub ? ` <small>${esc(sub)}</small>` : ''}</h2>${cuerpo}<p class="err" aria-live="polite"></p><div class="fila"><button type="button" class="cerrar">${boton ? 'Cancelar' : 'Cerrar'}</button>${extra}${boton ? `<button class="p" value="ok">${esc(boton)}</button>` : ''}</div></form>`;
  const f = d.querySelector('form'), err = d.querySelector('.err');
  const cerrar = () => d.close();
  d.querySelector('.cerrar').onclick = cerrar;
  const correr = async fn => { err.textContent = ''; const b = [...d.querySelectorAll('button')]; b.forEach(x => x.disabled = true); try { const r = await fn(f); if (r !== false) cerrar(); } catch (e) { err.textContent = e.message; } finally { b.forEach(x => x.disabled = false); } };
  f.onsubmit = e => { e.preventDefault(); if (guardar) correr(guardar); };
  if (!d.open) d.showModal(); d.scrollTop = 0;
  return { d, f, correr, cerrar };
}
export const avatar = (u, t) => u.foto ? `<img class="avatar" src="${esc(u.foto)}" alt="" width="${t}" height="${t}">` : `<i class="avatar" style="width:${t}px;height:${t}px;font-size:${t * .4}px">${esc(((u.nombre || u.email || '?')[0] + (u.apellido || '').slice(0, 1)).toUpperCase())}</i>`;
export const TALLER = [['caldereria', 'Calderería'], ['pintura', 'Pintura'], ['electrico', 'Taller eléctrico'], ['fitting', 'Fitting'], ['final', 'Testing']];
export const ts3 = n => String(n).padStart(3, '0');
/* Días laborables */
let fest = new Set();
export const ponerFestivos = l => { fest = new Set(l.map(f => f.fecha)); };
export function dias(a, b) { if (!a || !b) return null; let n = 0; const x = new Date(a + 'T12:00Z'), y = new Date(b + 'T12:00Z'); while (x < y) { x.setUTCDate(x.getUTCDate() + 1); if (x.getUTCDay() % 6 && !fest.has(x.toISOString().slice(0, 10))) n++; } return n; }
export const guarda = (k, v) => { try { localStorage.setItem('aip3-' + k, v); } catch { } }, lee = k => { try { return localStorage.getItem('aip3-' + k); } catch { return null; } };
/* Números con punto de mil siempre */
export const n0 = n => n == null || n === '' ? '' : String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
export const num = n => n == null || n === '' ? '' : String(+n).replace('.', ',');
export const finde = f => !(new Date(f + 'T12:00Z').getUTCDay() % 6), laborable = f => !finde(f) && !fest.has(f);
export const sumar = (f, n) => { const d = new Date(f + 'T12:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const nMes = m => `${MESES[+m.slice(5) - 1]} ${m.slice(0, 4)}`;
