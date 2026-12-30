import { $, esc, opc, TALLER } from './ui.js';
import { S } from './actual.js';
import { PCX, estado, lugar, corregir, registrar } from './ficha.js';
/* Vista de tabla: todas las efectividades, una columna por estación y los PCx. Solo dibuja las filas visibles */
const ALTO = 28, F = { ver: '', mes: '' }; let cs = [], fs = [], pinta = () => {};
const corta = f => f ? `${f.slice(8)}/${f.slice(5, 7)}/${f.slice(2, 4)}` : '';
const mesDe = n => { const d = new Date(S.D.hoy + 'T12:00Z'); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 7); };
export function columnas(D) {
  const out = [];
  for (const [s] of TALLER) {
    /* Une las líneas del taller: la más larga marca el orden y las demás intercalan sus estaciones propias */
    const seq = []; for (const l of [...D.pl.values()].filter(l => l[0].sector === s).sort((a, b) => b.length - a.length || a[0].linea_id - b[0].linea_id)) { let i = -1; for (const p of l) { const k = s === 'fitting' ? p.nombre : p.codigo_mps || p.nombre; let j = seq.findIndex(c => c.k === k); if (j < 0) { j = i + 1; seq.splice(j, 0, { k, s, t: p.nombre, cod: new Set(), ids: new Map() }); } i = j; if (p.codigo_mps) seq[j].cod.add(p.codigo_mps); seq[j].ids.set(p.linea_id, p); } }
    out.push(...seq); const k = { caldereria: ['PC2'], pintura: ['PC3'], fitting: ['PC9'], final: ['PC11', 'EXW', 'PAC'] }[s] || []; out.push(...k.map(h => ({ s, h, t: h === 'EXW' ? 'Salida de fábrica' : h, cod: new Set(h === 'EXW' ? ['EXW'] : []) })));
  } return out;
}
export function pintar(nueva) {
  const D = S.D; $('mandos').innerHTML = `<label>Visualización<select id="tver">${opc([['', 'Todo'], ...TALLER.filter(([s]) => D.puntos.some(p => p.sector === s)), ['PCX', 'PCX']], F.ver)}</select></label><button id="tpcx" aria-pressed="${F.ver === 'PCX'}">Solo PCx</button><span class="par" role="group" aria-label="Movimientos del mes"><button data-mes="" aria-pressed="${!F.mes}">Todas las fechas</button><button data-mes="${mesDe(0)}" aria-pressed="${F.mes === mesDe(0)}">Mes actual</button><button data-mes="${mesDe(-1)}" aria-pressed="${F.mes === mesDe(-1)}">Mes pasado</button></span><label>Otro mes<input type="month" id="tmes" value="${F.mes}" max="${mesDe(0)}"></label>${F.mes ? '<span class="soft" id="tn"></span>' : ''}`;
  cs = columnas(D).filter(c => F.ver === 'PCX' ? PCX.includes(c.h) : !F.ver || c.s === F.ver);
  for (const f of D.filas) f.m ||= new Map(f.h.map(h => [h[0], h]));
  const ids = new Set(cs.flatMap(c => c.ids ? [...c.ids.values()].map(p => p.id) : [])), hs = new Set(cs.map(c => c.h).filter(Boolean)), mm = h => h && !h[h.length - 1] && h[h.length === 4 ? 1 : 0]?.startsWith(F.mes);
  fs = F.mes ? D.filas.filter(f => f.h.some(h => ids.has(h[0]) && mm(h)) || Object.entries(f.c).some(([k, h]) => hs.has(k) && mm(h))) : D.filas; if (F.mes) $('tn').textContent = `${fs.length} ${fs.length === 1 ? 'efectividad' : 'efectividades'} con movimiento`;
  /* Con un mes elegido, solo las columnas que se movieron en él */
  if (F.mes && !F.ver) { const u = new Set(); for (const f of fs) { for (const h of f.h) if (mm(h)) u.add(h[0]); for (const k in f.c) if (mm(f.c[k])) u.add(k); } cs = cs.filter(c => c.h ? u.has(c.h) : [...c.ids.values()].some(p => u.has(p.id))); }
  const an = c => c.h ? c.h === 'EXW' ? 84 : 78 : 92, tot = 104 + 62 + 142 + cs.reduce((s, c) => s + an(c), 0), g = TALLER.map(([s, t]) => [cs.filter(c => c.s === s).length, t]).filter(x => x[0]);
  const v = $('vista'), viejo = v.querySelector('.fechas-c'), sx = !nueva && viejo ? viejo.scrollLeft : 0, sy = !nueva && viejo ? viejo.scrollTop : 0;
  v.innerHTML = `<div class="fechas-c rueda" tabindex="0" aria-label="Fechas por efectividad"><table class="fechas" style="width:${tot}px"><colgroup><col style="width:104px"><col style="width:62px"><col style="width:142px">${cs.map(c => `<col style="width:${an(c)}px">`).join('')}</colgroup><thead><tr><th class="f1">Efectividad</th><th class="f2">Estado</th><th class="f3">Ubicación</th>${F.ver === 'PCX' ? `<th colspan="${cs.length}" class="g"><span>PCx</span></th>` : g.map(([n, t]) => `<th colspan="${n}" class="g"><span>${t}</span></th>`).join('')}</tr><tr><th class="f1"></th><th class="f2"></th><th class="f3"></th>${cs.map(c => `<th class="${c.h ? 'pcx' : ''}" title="${esc(c.t)}"><span>${esc(c.t)}</span></th>`).join('')}</tr><tr><th class="f1"></th><th class="f2"></th><th class="f3"></th>${cs.map(c => `<th class="${c.h ? 'pcx' : ''}">${esc([...c.cod].join(' / '))}</th>`).join('')}</tr></thead><tbody></tbody></table></div>${fs.length ? '' : '<p class="vacio">Ninguna efectividad se ha movido en ese mes.</p>'}`;
  const caja = v.firstChild, tb = caja.querySelector('tbody'); let a0 = -1;
  const celda = (f, c) => {
    if (c.h) { const h = f.c[c.h]; return `<td class="pcx${F.mes && mm(h) ? ' mes' : ''}" data-q="h${c.h}">${h ? corta(h[0]) : ''}</td>`; }
    let h, p; for (const x of c.ids.values()) if (f.m.has(x.id)) { h = f.m.get(x.id); break; } if (h) return `<td data-q="p${h[0]}"${F.mes && mm(h) ? ' class="mes"' : ''}>${corta(h[1])}</td>`;
    const l = f.r?.[c.s]; if (l === undefined) return '<td></td>'; p = l && c.ids.get(l); return p && D.pasa(f, p) ? `<td data-q="p${p.id}"></td>` : '<td class="no">—</td>';
  };
  pinta = forzar => { const n = Math.ceil(caja.clientHeight / ALTO) + 24, a = Math.max(0, Math.floor((caja.scrollTop / ALTO - 10) / 8) * 8); if (a === a0 && !forzar) return; a0 = a; const b = Math.min(fs.length, a + n);
    tb.innerHTML = `<tr style="height:${a * ALTO}px"></tr>` + fs.slice(a, b).map(f => `<tr data-i="${f.id}" class="${f.c.PAC ? 'term' : ''}"><th class="f1">${esc(f.e)}</th><td class="f2"><b>${estado(f) || '—'}</b></td><td class="f3" title="${esc(lugar(f, D))}">${esc(lugar(f, D))}</td>${cs.map(c => celda(f, c)).join('')}</tr>`).join('') + `<tr style="height:${(fs.length - b) * ALTO}px"></tr>`; };
  caja.scrollTo(sx, sy); pinta(true); caja.onscroll = () => pinta(); if (nueva) caja.focus({ preventScroll: true });
  caja.onclick = e => { caja.querySelector('.elegida')?.classList.remove('elegida'); e.target.closest('td[data-q]')?.classList.add('elegida'); };
  caja.ondblclick = e => { const td = e.target.closest('td[data-q]'); if (!td || !S.puede) return; const f = D.filas.find(f => f.id === +td.parentElement.dataset.i), q = td.dataset.q, h = q[0] === 'h' ? f.c[q.slice(1)] : f.m.get(+q.slice(1)), p = q[0] === 'p' && D.pt.get(+q.slice(1));
    if (!h) return registrar(f, q); q[0] === 'h' ? corregir(f, 'hito', h[1], q.slice(1), h[0], ['PC11', 'PAC', 'EXW'].includes(q.slice(1))) : corregir(f, 'paso', h[2], p.nombre, h[1], p.unidad_capacidad === 'TS'); };
}
export function preparar() {
  const poner = (k, v) => { F[k] = v; pintar(); };
  $('barra').addEventListener('change', e => { if (e.target.id === 'tver') poner('ver', e.target.value); if (e.target.id === 'tmes') poner('mes', e.target.value); });
  $('barra').addEventListener('click', e => { if (e.target.id === 'tpcx') poner('ver', F.ver === 'PCX' ? '' : 'PCX'); if (e.target.dataset.mes != null) poner('mes', e.target.dataset.mes); });
  addEventListener('resize', () => { if ($('vista').querySelector('.fechas-c')) pinta(true); });
  /* Las flechas mueven la tabla y las líneas aunque el foco esté fuera */
  document.addEventListener('keydown', e => { const c = $('vista').querySelector('.rueda'); if (!c || $('actual').hidden || $('dlg').open || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
    const p = { ArrowRight: [184, 0], ArrowLeft: [-184, 0], ArrowDown: [0, 84], ArrowUp: [0, -84], PageDown: [0, c.clientHeight * .8], PageUp: [0, -c.clientHeight * .8], Home: [-1e6, 0], End: [1e6, 0] }[e.key]; if (p) { e.preventDefault(); c.scrollBy({ left: p[0], top: p[1], behavior: 'auto' }); } });
}
