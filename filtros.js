import { esc, opc, TALLER } from './ui.js';
import { PCX, estado } from './ficha.js';
/* Filtros comunes a todas las pantallas de fechas: Taller, Línea, Estado y Buscar */
export const nuevoF = () => ({ taller: '', linea: '', estado: '', mes: '', busca: '' });
export const SEC = TALLER.map(t => t[0]);
export const lineasDe = (F, D) => [...D.pl.values()].map(l => l[0]).sort((a, b) => a.pos - b.pos || a.linea.localeCompare(b.linea)).filter(p => !F.taller || F.taller === 'PCX' || p.sector === F.taller);
export function limpia(F, D) { if (F.linea && !lineasDe(F, D).some(p => p.linea_id === +F.linea)) F.linea = ''; }
/* ¿El coche cumple los filtros de línea, estado y búsqueda? */
export function cumple(c, F, D) {
  const q = F.busca.trim().toUpperCase(), l = F.linea && D.pl.get(+F.linea); if (q && !c.e.includes(q)) return false;
  if (l && c.r?.[l[0].sector] !== +F.linea && !c.h.some(h => D.pt.get(h[0])?.linea_id === +F.linea)) return false;
  return !F.estado || (F.estado === 'sin' ? !c.h.length && !estado(c) : F.estado === 'EXW' ? !!c.c.EXW : estado(c) === F.estado);
}
/* Taller en el que está o del que acaba de salir */
export const enTaller = (c, D) => c.p ? D.pt.get(c.p)?.sector : SEC[c.t - 1];
export const html = (F, D, { meses, pcx } = {}) => `<label>Taller<select data-tf="taller">${opc([['', 'Todos'], ...TALLER.filter(([s]) => D.puntos.some(p => p.sector === s)), ...(pcx ? [['PCX', 'Solo PCx']] : [])], F.taller)}</select></label><label>Línea<select data-tf="linea">${opc([['', 'Todas'], ...lineasDe(F, D).map(p => [p.linea_id, p.linea])], F.linea)}</select></label><label>Estado<select data-tf="estado">${opc([['', 'Todos'], ['sin', 'Sin empezar'], ...PCX.map(k => [k, k]), ['EXW', 'Fuera de fábrica']], F.estado)}</select></label>${meses ? `<label>Mes<select data-tf="mes">${opc([['', 'Todos'], ...meses], F.mes)}</select></label>` : ''}<label>Buscar<input data-tf="busca" value="${esc(F.busca)}" placeholder="RGC155" style="width:11ch" autocomplete="off"></label>${Object.values(F).some(Boolean) ? '<button class="mini" data-tf-quita>Quitar filtros</button>' : ''}`;
let t;
/* Escribe los filtros y lo que añada cada pantalla, sin perder el cursor del buscador */
export function poner(el, contenido, F, otra) {
  const foco = document.activeElement?.dataset?.tf === 'busca' && el.contains(document.activeElement); el.innerHTML = contenido;
  el.onchange = e => { const k = e.target.dataset.tf; if (!k || k === 'busca') return; F[k] = e.target.value; if (k === 'taller') F.linea = ''; otra(); };
  el.oninput = e => { if (e.target.dataset.tf !== 'busca') return; F.busca = e.target.value; clearTimeout(t); t = setTimeout(otra, 250); };
  el.onclick = e => { if (e.target.dataset.tfQuita != null) { Object.assign(F, nuevoF()); otra(); } };
  if (foco) { const i = el.querySelector('[data-tf=busca]'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); } return foco;
}
