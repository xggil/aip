import { $, esc, opc, TALLER, sumar, laborable, nMes, n0 } from './ui.js';
import { S } from './actual.js';
import { PCX, estado, lugar, corregir, registrar, nomTS } from './ficha.js';
/* Tablas de fechas de Actual y de Simulación. «ef»: una fila por efectividad. «fe»: una fila por día del calendario. Solo dibuja las filas visibles */
const corta = f => f ? `${f.slice(8)}/${f.slice(5, 7)}/${f.slice(2, 4)}` : '', DS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const nuevoF = () => ({ taller: '', linea: '', estado: '', mes: '', busca: '' });
let viva = null;
export function columnas(D) {
  const out = [];
  for (const [s] of TALLER) {
    /* Une las líneas del taller: la más larga marca el orden y las demás intercalan sus estaciones propias */
    const seq = []; for (const l of [...D.pl.values()].filter(l => l[0].sector === s).sort((a, b) => b.length - a.length || a[0].linea_id - b[0].linea_id)) { let i = -1; for (const p of l) { const k = s === 'fitting' ? p.nombre : p.codigo_mps || p.nombre; let j = seq.findIndex(c => c.k === k); if (j < 0) { j = i + 1; seq.splice(j, 0, { k, s, t: p.nombre, cod: new Set(), ids: new Map() }); } i = j; if (p.codigo_mps) seq[j].cod.add(p.codigo_mps); seq[j].ids.set(p.linea_id, p); } }
    out.push(...seq); const k = { caldereria: ['PC2'], pintura: ['PC3'], fitting: ['PC9'], final: ['PC11', 'EXW', 'PAC'] }[s] || []; out.push(...k.map(h => ({ s, h, t: h === 'EXW' ? 'Salida de fábrica' : h, cod: new Set(h === 'EXW' ? ['EXW'] : []) })));
  } return out;
}
/* o: {caja, mandos, D, modo, id, sim: Map(coche → {p, h}), puede, nueva} */
export function tablaFechas(o) {
  const { D, modo, sim } = o, F = tablaFechas.F[o.id] ||= nuevoF(), todas = columnas(D), hoy = D.hoy, otra = n => tablaFechas({ ...o, nueva: n });
  for (const f of D.filas) f.m ||= new Map(f.h.map(h => [h[0], h]));
  const lineas = [...D.pl.values()].map(l => l[0]).sort((a, b) => a.pos - b.pos || a.linea.localeCompare(b.linea)).filter(p => !F.taller || F.taller === 'PCX' || p.sector === F.taller); if (F.linea && !lineas.some(p => p.linea_id === +F.linea)) F.linea = '';
  /* Fecha de una celda: [fecha, simulada, destino] */
  const punto = (f, c) => { for (const x of c.ids.values()) { const h = f.m.get(x.id); if (h) return [h[1], 0, 'p' + h[0]]; } const s = sim?.get(f.id); if (s) for (const x of c.ids.values()) if (s.p.has(x.id)) return [s.p.get(x.id), 1, '']; return null; };
  const dato = (f, c) => c.h ? f.c[c.h] ? [f.c[c.h][0], 0, 'h' + c.h] : sim?.get(f.id)?.h[c.h] ? [sim.get(f.id).h[c.h], 1, ''] : null : punto(f, c);
  let cs = todas.filter(c => (F.taller === 'PCX' ? PCX.includes(c.h) : !F.taller || c.s === F.taller) && (!F.linea || c.h || c.ids.has(+F.linea))); if (F.linea) { const s = lineas.find(p => p.linea_id === +F.linea).sector; cs = cs.filter(c => c.s === s); }
  const lin = F.linea && D.pl.get(+F.linea), q = F.busca.trim().toUpperCase();
  let fs = D.filas.filter(f => (!q || f.e.includes(q)) && (!lin || f.r?.[lin[0].sector] === +F.linea || lin.some(p => f.m.has(p.id))) && (!F.estado || (F.estado === 'sin' ? !f.h.length && !estado(f) : F.estado === 'EXW' ? f.c.EXW : estado(f) === F.estado)));
  const meses = new Set(); for (const f of fs) for (const c of cs) { const d = dato(f, c); if (d?.[0]) meses.add(d[0].slice(0, 7)); } for (const m of [hoy.slice(0, 7), sumar(hoy.slice(0, 8) + '01', -1).slice(0, 7)]) meses.add(m); if (F.mes) meses.add(F.mes);
  if (F.mes) { const en = (f, c) => dato(f, c)?.[0]?.startsWith(F.mes); fs = fs.filter(f => cs.some(c => en(f, c))); cs = cs.filter(c => fs.some(f => en(f, c))); }
  const act = hoy.slice(0, 7), ant = sumar(act + '-01', -1).slice(0, 7), hayF = Object.values(F).some(Boolean), foco = document.activeElement?.dataset?.tf === 'busca';
  o.mandos.innerHTML = `<label>Taller<select data-tf="taller">${opc([['', 'Todos'], ...TALLER.filter(([s]) => D.puntos.some(p => p.sector === s)), ['PCX', 'Solo PCx']], F.taller)}</select></label><label>Línea<select data-tf="linea">${opc([['', 'Todas'], ...lineas.map(p => [p.linea_id, p.linea])], F.linea)}</select></label><label>Estado<select data-tf="estado">${opc([['', 'Todos'], ['sin', 'Sin empezar'], ...PCX.map(k => [k, k]), ['EXW', 'Fuera de fábrica']], F.estado)}</select></label><label>Mes<select data-tf="mes">${opc([['', 'Todos'], ...[...meses].sort().reverse().map(m => [m, nMes(m) + (m === act ? ' (actual)' : m === ant ? ' (pasado)' : '')])], F.mes)}</select></label><label>Buscar<input data-tf="busca" value="${esc(F.busca)}" placeholder="RGC155" style="width:11ch" autocomplete="off"></label>${hayF ? '<button class="mini" data-tf-quita>Quitar filtros</button>' : ''}<span class="soft">${n0(fs.length)} ${fs.length === 1 ? 'efectividad' : 'efectividades'}</span>${sim ? '<span class="leyenda"><i class="ac"></i>Real<i class="si"></i>Simulado</span>' : ''}`;
  o.mandos.onchange = e => { const k = e.target.dataset.tf; if (!k || k === 'busca') return; F[k] = e.target.value; if (k === 'taller') F.linea = ''; otra(true); };
  o.mandos.oninput = e => { if (e.target.dataset.tf !== 'busca') return; F.busca = e.target.value; clearTimeout(tablaFechas.t); tablaFechas.t = setTimeout(() => otra(true), 250); };
  o.mandos.onclick = e => { if (e.target.dataset.tfQuita != null) { tablaFechas.F[o.id] = nuevoF(); otra(true); } };
  if (foco) { const i = o.mandos.querySelector('[data-tf=busca]'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
  const ef = modo === 'ef', an = c => ef ? c.h === 'EXW' ? 84 : c.h ? 78 : 92 : 98, fijas = ef ? [['f1', 'Efectividad', 104], ['f2', 'Estado', 62], ['f3', 'Ubicación', 160]] : [['f1', 'Fecha', 122]], tot = fijas.reduce((s, x) => s + x[2], 0) + cs.reduce((s, c) => s + an(c), 0), g = TALLER.map(([s, t]) => [cs.filter(c => c.s === s).length, t]).filter(x => x[0]);
  const v = o.caja, viejo = v.querySelector('.fechas-c'), sx = !o.nueva && viejo ? viejo.scrollLeft : 0, sy = !o.nueva && viejo ? viejo.scrollTop : 0, fila = (h, t) => `<tr>${fijas.map(([k, n]) => `<th class="${k}">${h ? n : ''}</th>`).join('')}${t}</tr>`;
  /* Un solo punto de referencia por columna: el del primer proyecto. Los demás, al pasar el ratón */
  v.innerHTML = `<div class="fechas-c rueda" tabindex="0"><table class="fechas ${ef ? '' : 'porfecha'} ${sim ? 'consim' : ''}" style="width:${tot}px;--fijo:${fijas.reduce((s, x) => s + x[2], 0) + 8}px"><colgroup>${fijas.map(x => `<col style="width:${x[2]}px">`).join('')}${cs.map(c => `<col style="width:${an(c)}px">`).join('')}</colgroup><thead>${fila(1, F.taller === 'PCX' ? `<th colspan="${cs.length}" class="g"><span>PCx</span></th>` : g.map(([n, t]) => `<th colspan="${n}" class="g"><span>${t}</span></th>`).join(''))}${fila(0, cs.map(c => `<th class="${c.h ? 'pcx' : ''}" title="${esc([c.t, ...c.cod].join(' · '))}"><span>${esc(c.t)}</span></th>`).join(''))}${fila(0, cs.map(c => `<th class="${c.h ? 'pcx' : ''}" title="${esc([...c.cod].join(' · '))}">${esc([...c.cod][0] || '')}</th>`).join(''))}</thead><tbody></tbody></table></div>`;
  const caja = v.firstChild, tb = caja.querySelector('tbody'); let filas, alto, html, ini = 0;
  if (!fs.length || !cs.length) { v.innerHTML = '<p class="vacio">Ninguna efectividad cumple estos filtros.</p>'; viva = null; return; }
  if (ef) {
    filas = fs; alto = () => 28; if (sim) ini = Math.max(0, fs.findIndex(f => sim.get(f.id)?.p.size) - 3); const celda = (f, c) => { const d = dato(f, c), m = F.mes && d?.[0]?.startsWith(F.mes) ? ' mes' : ''; if (c.h) return `<td class="pcx${m}${d?.[1] ? ' sim' : ''}" data-q="h${c.h}">${d ? corta(d[0]) : ''}</td>`; if (d) return `<td class="${m}${d[1] ? ' sim' : ''}" ${d[2] ? `data-q="${d[2]}"` : ''}>${corta(d[0])}</td>`;
      const l = f.r?.[c.s]; if (l === undefined) return '<td></td>'; const p = l && c.ids.get(l); return p && D.pasa(f, p) ? `<td data-q="p${p.id}"></td>` : '<td class="no">—</td>'; };
    html = f => `<tr data-i="${f.id}" class="${f.c.PAC ? 'term' : ''}"><th class="f1">${esc(f.e)}</th><td class="f2">${estado(f) || '—'}</td><td class="f3" title="${esc(lugar(f, D))}">${esc(lugar(f, D))}</td>${cs.map(c => celda(f, c)).join('')}</tr>`;
  } else {
    const dias = new Map(); let a = '9', b = '0'; cs.forEach((c, i) => { for (const f of fs) { const d = dato(f, c); if (!d?.[0] || F.mes && !d[0].startsWith(F.mes)) continue; if (d[0] < a) a = d[0]; if (d[0] > b) b = d[0]; if (!dias.has(d[0])) dias.set(d[0], new Map()); const x = dias.get(d[0]); if (!x.has(i)) x.set(i, []); x.get(i).push([f, d]); } });
    if (F.mes) { a = F.mes + '-01'; b = sumar(sumar(a, 31).slice(0, 8) + '01', -1); } else if (hoy > b) b = hoy; const total = new Map(); for (const f of D.filas) total.set(f.tren, (total.get(f.tren) || 0) + 1);
    /* Un tren entero en la misma celda se escribe una vez */
    for (const x of dias.values()) for (const [i, l] of x) { const t = new Map(); for (const q of l) { if (!t.has(q[0].tren)) t.set(q[0].tren, []); t.get(q[0].tren).push(q); } x.set(i, [...t.values()].flatMap(k => k.length > 1 && k.length === total.get(k[0][0].tren) ? [[...k[0], nomTS(k[0][0])]] : k)); }
    filas = []; for (let d = a; d <= b; d = sumar(d, 1)) filas.push([d, dias.get(d)]); alto = ([, x]) => Math.max(28, x ? Math.max(...[...x.values()].map(l => l.length)) * 20 + 8 : 0); ini = filas.findIndex(x => x[0] === hoy);
    html = ([d, x]) => `<tr class="${d === hoy ? 'hoy' : laborable(d) ? '' : 'nolab'}" style="height:${alto([d, x])}px"><th class="f1">${DS[new Date(d + 'T12:00Z').getUTCDay()]} ${corta(d)}</th>${cs.map((c, i) => { const l = x?.get(i); return `<td class="${c.h ? 'pcx' : ''}">${l ? l.map(([f, y, t]) => `<span class="ef ${y[1] ? 'sim' : ''}" data-i="${f.id}" ${y[2] ? `data-q="${y[2]}"` : ''}>${esc(t || f.e)}</span>`).join('') : ''}</td>`; }).join('')}</tr>`;
  }
  const pos = [0]; for (const f of filas) pos.push(pos.at(-1) + alto(f)); const busca = y => { let a = 0, b = filas.length - 1; while (a < b) { const m = (a + b + 1) >> 1; pos[m] <= y ? a = m : b = m - 1; } return a; }; let a0 = -1, b0 = -1;
  const pinta = forzar => { const a = Math.max(0, Math.floor((busca(caja.scrollTop) - 8) / 8) * 8), b = Math.min(filas.length, busca(caja.scrollTop + caja.clientHeight) + 14); if (!forzar && a === a0 && b <= b0) return; a0 = a; b0 = Math.min(filas.length, b + 8); tb.innerHTML = `<tr style="height:${pos[a]}px"></tr>${filas.slice(a0, b0).map(html).join('')}<tr style="height:${pos.at(-1) - pos[b0]}px"></tr>`; };
  if (o.nueva && ini > 0) caja.scrollTop = 0; pinta(true); caja.scrollTo(sx, o.nueva && ini > 0 ? Math.max(0, pos[ini] - (ef ? 0 : caja.clientHeight / 2)) : sy); pinta(true); caja.onscroll = () => pinta(); if (o.nueva && !foco) caja.focus({ preventScroll: true }); viva = { caja, pinta };
  caja.onclick = e => { caja.querySelector('.elegida')?.classList.remove('elegida'); (ef ? e.target.closest('td[data-q]') : e.target.closest('.ef'))?.classList.add('elegida'); };
  caja.ondblclick = e => { const td = e.target.closest('[data-q]'); if (!td || !o.puede) return; const f = D.filas.find(f => f.id === +(td.dataset.i || td.parentElement.dataset.i)), q = td.dataset.q, h = q[0] === 'h' ? f.c[q.slice(1)] : f.m.get(+q.slice(1)), p = q[0] === 'p' && D.pt.get(+q.slice(1));
    if (!h) return registrar(f, q); q[0] === 'h' ? corregir(f, 'hito', h[1], q.slice(1), h[0], ['PC11', 'PAC', 'EXW'].includes(q.slice(1))) : corregir(f, 'paso', h[2], p.nombre, h[1], p.unidad_capacidad === 'TS'); };
}
tablaFechas.F = {};
const vista = (modo, id) => ({ pintar: nueva => tablaFechas({ caja: $('vista'), mandos: $('mandos'), D: S.D, modo, id, puede: S.puede, nueva }) });
export const efectividad = vista('ef', 'actual'), fechas = vista('fe', 'actual');
export function preparar() {
  addEventListener('resize', () => { if (viva?.caja.isConnected) viva.pinta(true); });
  /* Las flechas mueven la tabla y las líneas aunque el foco esté fuera */
  document.addEventListener('keydown', e => { const c = document.querySelector('main > section:not([hidden]) .rueda'); if (!c || $('dlg').open || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
    const p = { ArrowRight: [184, 0], ArrowLeft: [-184, 0], ArrowDown: [0, 84], ArrowUp: [0, -84], PageDown: [0, c.clientHeight * .8], PageUp: [0, -c.clientHeight * .8], Home: [-1e6, 0], End: [1e6, 0] }[e.key]; if (p) { e.preventDefault(); c.scrollBy({ left: p[0], top: p[1], behavior: 'auto' }); } });
}
