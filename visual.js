import { $, esc, dm, dmy, dias, dialogo, opc, TALLER, aviso } from './ui.js';
import { S, hacer } from './actual.js';
import { columnas } from './tabla.js';
import { COLOR, STOCK, fichaCoche, fichaVendido, nomTS, campoFecha, destinos, entrantes } from './ficha.js';
import * as fil from './filtros.js';
/* Vista de las líneas, siempre de izquierda a derecha. Una fila por línea de Fitting y, delante de cada taller, una franja con sus líneas */
const AN = 162, BANDA = 104;
export function vehiculo(c, s) {
  const [f, t, b] = COLOR[s], e = esc(c.e), izq = c.cab && c.izq;
  const der = c.cab && !c.izq;
  if (c.cl === 'tranvia') { // caja baja, ventanales, faldones y morro inclinado; todos con pantógrafo
    const x0 = izq ? 'M22 9' : 'M3 9', x1 = der ? 'H134L153 35V44' : 'H153V44', x2 = izq ? 'H3V35Z' : 'H3Z', a = izq ? 26 : 8, z = der ? 130 : 149, n = 4, w = (z - a - 3 * (n - 1)) / n;
    return `<svg class="veh" viewBox="0 0 156 56" role="img" aria-label="${e}"><path d="M66 9l12-6 M90 9L78 3 M66 2.500h24" fill="none" stroke="${b}" stroke-width="1.800"/><path d="${x0}${x1}${x2}" fill="${f}" stroke="${b}" stroke-width="1.500" stroke-linejoin="round"/>${Array.from({ length: n }, (_, i) => `<rect x="${a + i * (w + 3)}" y="13" width="${w}" height="12" rx="1.500" fill="#deebf7"/>`).join('')}${izq ? '<path d="M20 13L9 28h11z" fill="#deebf7"/>' : ''}${der ? '<path d="M136 13l11 15h-11z" fill="#deebf7"/>' : ''}${[30, 42, 110, 122].map(x => `<circle cx="${x}" cy="46" r="3.500" fill="#262626"/>`).join('')}<path d="M0 50h156" stroke="#9aa3ae"/><text x="78" y="39" font-size="14.500" font-weight="700" text-anchor="middle" fill="${t}">${e}</text></svg>`; }
  const d = izq ? 'M3 42V26Q5 9 27 8H149q4 0 4 4V42Z' : der ? 'M153 42V26Q151 9 129 8H7q-4 0-4 4V42Z' : 'M3 12q0-4 4-4H149q4 0 4 4V42H3Z', a = izq ? 26 : 9, z = der ? 130 : 147, n = 5, w = (z - a - 4 * (n - 1)) / n;
  return `<svg class="veh" viewBox="0 0 156 56" role="img" aria-label="${e}"><path d="${d}" fill="${f}" stroke="${b}" stroke-width="1.500"/>${Array.from({ length: n }, (_, i) => `<rect x="${a + i * (w + 4)}" y="12" width="${w}" height="8" fill="#deebf7"/>`).join('')}${izq ? '<path d="M20 12.500Q9 14 7.500 24H18z" fill="#404040"/>' : ''}${der ? '<path d="M136 12.500Q147 14 148.500 24H138z" fill="#404040"/>' : ''}${[20, 33, 123, 136].map(x => `<circle cx="${x}" cy="45" r="4.500" fill="#262626"/>`).join('')}<path d="M0 50h156" stroke="#9aa3ae"/><text x="78" y="37" font-size="14.500" font-weight="700" text-anchor="middle" fill="${t}">${e}</text></svg>`;
}
const f2 = d => d.slice(0, 4) < S.D.fecha.slice(0, 4) ? dmy(d) : dm(d);
/* PC2, PC3 y las estaciones pisadas, con los días de cada tramo */
function datos(c) {
  const D = S.D, o = [], h = c.h.map(x => [D.pt.get(x[0]), x[1]]).filter(x => x[0]), de = s => h.filter(x => x[0].sector === s), d = (a, b, m = 0) => { const n = a && b ? dias(a, b) + m : null; return n != null && b >= a ? ` (${n} d)` : ''; }, k = q => c.c[q]?.[0], fit = de('fitting'), pin = de('pintura');
  if (!k('PC2') && c.t < 2) { const x = de('caldereria').at(-1); if (x) o.push([x[0].codigo_mps || x[0].nombre, x[1], '']); }
  if (k('PC2')) o.push(['PC2', k('PC2'), '']);
  if (!k('PC3')) { let a = k('PC2'); for (const [p, f] of pin) { o.push([p.codigo_mps || p.nombre, f, d(a, f)]); a = f; } }
  else o.push(['PC3', k('PC3'), d(pin[0]?.[1], k('PC3'), 1)]);
  if (!fit.length) for (const [p, f] of de('electrico')) o.push([p.nombre, f, '']);
  let a, nueve = k('PC9'); for (const [p, f] of fit) { if (nueve && p.nombre === 'E9') { o.push(['PC9', nueve, '']); nueve = 0; } o.push([p.nombre, f, d(a, f)]); a = f || a; } if (nueve) o.push(['PC9', nueve, '']);
  return `<dl>${o.filter(x => x[1]).map(([n, f, l]) => `<div${/^PC/.test(n) ? ' class="pc"' : ''}><dt>${esc(n)}</dt><dd>${f2(f)}<i>${l}</i></dd></div>`).join('')}</dl>`;
}
const caja = (c, s, fechas) => `<div class="caja ${fil.cumple(c, S.F, S.D) ? '' : 'apaga'}" data-coche="${c.id}" role="button" tabindex="0" draggable="${S.puede}">${vehiculo(c, s)}${fechas ? datos(c) : ''}</div>`;
const tren = (cs, s) => `<div class="acoplado">${[...cs].sort((a, b) => a.o - b.o).map(c => caja(c, s)).join('')}</div>`;
const porTrenes = l => { const g = new Map(); for (const c of l) { if (!g.has(c.tren)) g.set(c.tren, []); g.get(c.tren).push(c); } return [...g.values()]; };
let colsV = [], ventas = [];
export function pintar(nueva) {
  const D = S.D, F = S.F, v = $('vista'), viejo = v.querySelector('.lineas'), sx = viejo?.scrollLeft, sy = viejo?.scrollTop, hay = TALLER.filter(([s]) => D.puntos.some(p => p.sector === s)), todos = new Map();
  fil.limpia(F, D); fil.poner($('mandos'), `${fil.html(F, D)}<span class="sep"></span><span class="soft">Ir a</span>${hay.filter(([s]) => !F.taller || s === F.taller).map(([s, t]) => `<button class="mini" data-ir="${s}">${t}</button>`).join('')}`, F, () => pintar(true));
  const q0 = $('mandos').onclick; $('mandos').onclick = e => { const s = e.target.dataset.ir, L = v.querySelector('.lineas'); if (!s) return q0(e); if (L) L.scrollTo({ left: L.querySelector('.tal.' + s).offsetLeft, behavior: 'smooth' }); };
  /* Líneas de cada proyecto y grupos de filas: las líneas de Fitting que comparten proyecto van juntas */
  for (const [p, s, l] of D.rutas) { const k = p + s; if (!todos.has(k)) todos.set(k, new Set()); todos.get(k).add(l); }
  let ls = D.lineas.filter(l => l.sector === 'fitting'); if (F.linea && ls.some(l => l.id === +F.linea)) ls = ls.filter(l => l.id === +F.linea);
  if (!ls.length) { v.innerHTML = '<p class="vacio">Estos proyectos todavía no tienen línea de Fitting. Asígnala en Maestro, Rutas.</p>'; return; }
  const prs = new Map(ls.map(l => [l.id, new Set(D.rutas.filter(r => r[1] === 'fitting' && r[2] === l.id).map(r => r[0]))])), gr = []; for (const l of ls) { const j = gr.filter(g => [...prs.get(l.id)].some(p => g.p.has(p))), n = { l: [...j.flatMap(g => g.l), l], p: new Set([...j.flatMap(g => [...g.p]), ...prs.get(l.id)]) }; for (const g of j) gr.splice(gr.indexOf(g), 1); gr.push(n); }
  ls = gr.flatMap(g => g.l); const nf = ls.length, fila = new Map(ls.map((l, i) => [l.id, i])); { let f = 0; for (const g of gr) { g.f = f; f += g.l.length; } }
  const suyas = (l, s) => s === 'fitting' ? [l.id] : [...new Set([...prs.get(l.id)].flatMap(p => [...(todos.get(p + s) || [])]))].sort((a, b) => a - b);
  /* Columnas: franja, estaciones y stock de cada taller */
  const fuera = porTrenes(D.coches.filter(c => c.x)).map(t => ({ id: t[0].tren, ts: nomTS(t[0]), pr: t[0].pr, f: t[0].c.EXW[0], x: 1 })), est = columnas(D).filter(c => !c.h), cols = []; ventas = [...fuera, ...D.vendidos]; for (const [s, t] of hay) { if (F.taller && s !== F.taller) continue; const n = fil.SEC.indexOf(s) + 1; cols.push({ s, n, banda: 1 }); if (s === 'caldereria') cols.push({ s, b: 0, t: 'Siguientes', d: 'por empezar' }); cols.push(...est.filter(c => c.s === s), { s, b: n, t: 'Stock', d: STOCK[n].replace('Stock ', ''), tren: n === 5 }); if (n === 5) cols.push({ s, ven: fuera, t: 'Fuera', d: 'sin PAC' }, { s, ven: D.vendidos, t: 'Vendidos', d: 'con PAC' }); }
  const sitio = c => { const p = c.p && D.pt.get(c.p); return cols.findIndex(p ? x => x.ids?.get(p.linea_id)?.id === p.id : x => x.b === c.t); };
  const en = new Map(); for (const c of D.coches) { if (c.x) continue; const i = sitio(c); if (i < 0 || !fila.has(c.l)) continue; if (!en.has(i)) en.set(i, []); en.get(i).push(c); }
  cols.forEach((c, i) => { const l = en.get(i) || []; c.i = i; if (c.ids) c.tren = c.s === 'final' && [...c.ids.values()].some(p => p.unidad_capacidad === 'TS'); c.an = c.banda ? BANDA : AN; if (c.ids && c.s === 'fitting') { const k = Math.max(1, ...ls.map(f => c.ids.get(f.id)?.capacidad > 1 ? l.filter(z => z.l === f.id).length : 1)); c.an = Math.max(AN, k * 150 + 20); } });
  const x = i => i + 1, H = [...new Set(cols.map(c => c.s))]; let o = '';
  H.forEach((s, j) => { const mias = cols.filter(c => c.s === s), i0 = mias[0].i; o += `<div class="tal ${s}" style="grid-column:${x(i0)} / span ${mias.length};grid-row:1"><span>${TALLER.find(t => t[0] === s)[1]}</span></div><div class="esq" style="grid-column:${x(i0)};grid-row:2;z-index:${20 + j}">${mias.length ? 'Línea' : ''}</div>`;
    /* Franja: una sola por cada grupo de filas seguidas con las mismas líneas */
    for (let a = 0; a < nf;) { const k = suyas(ls[a], s).join(); let b = a + 1; while (b < nf && suyas(ls[b], s).join() === k) b++; o += `<div class="ban" style="grid-column:${x(i0)};grid-row:${a + 3} / span ${b - a};z-index:${6 + j}"><div>${suyas(ls[a], s).map(id => { const l = D.lineas.find(l => l.id === id), u = D.movs[id]; return `<section><b>${esc(l?.codigo || '')}</b>${s === 'fitting' ? `<span>TT ${u ? dias(u, D.fecha) : '–'}</span>` : ''}<small>${s === 'fitting' ? 'Último mov.' : 'Última salida'}<br><strong>${u ? f2(u) : '–'}</strong></small>${s === 'fitting' && S.puede ? `<button data-mover="${id}">Mover →</button>` : ''}</section>`; }).join('')}</div></div>`; for (let r = a; r < b; r++) ls[r]['ini' + s] = r === a; a = b; } });
  cols.forEach((c, i) => { if (c.banda) return; const l = en.get(i) || [], n = c.ven ? c.ven.length : c.tren ? porTrenes(l).length : l.length, cod = c.ids ? [...c.cod] : [];
    o += `<div class="est ${c.ids ? '' : 'esp'}" style="grid-column:${x(i)};grid-row:2"><div><b>${esc(c.t)}${!c.ids && n && c.b !== 0 ? ` (${n})` : ''}</b><small title="${esc(cod.join(' · '))}">${esc(c.ids ? cod[0] || ' ' : c.d)}</small></div></div>`;
    if (c.tren || c.ven) return gr.forEach(g => { const q = l.filter(z => g.l.some(f => f.id === z.l)), ps = [...g.p]; o += `<div class="cel final ini" data-col="${i}" style="grid-column:${x(i)};grid-row:${g.f + 3} / span ${g.l.length}">${c.ven ? `<div class="vend" hidden>${c.ven.filter(t => g.p.has(t.pr)).map(t => `<button class="chip ts ${t.x ? 'exw' : ''}" data-vendido="${t.id}" title="${t.x ? 'Salió' : 'Vendido'} el ${dmy(t.f)}">${esc(t.ts)}</button>`).join('')}</div>` : `<div class="trenes" hidden>${porTrenes(q).sort((a, b) => ps.indexOf(a[0].pr) - ps.indexOf(b[0].pr)).map(t => tren(t, 'final')).join('')}</div>`}</div>`; });
    ls.forEach((f, j) => { const q = l.filter(z => z.l === f.id), p = c.ids?.get(f.id), fit = c.s === 'fitting' && c.ids, fuera = fit && !p, cap = fit && p?.capacidad || 0, fe = S.conFechas && c.s !== 'final' && c.b !== 0, vac = fit && p && q.length < Math.max(1, cap);
      o += `<div class="cel ${c.ids ? c.s : 'esp'} ${fuera ? 'fuera' : ''} ${f['ini' + c.s] ? 'ini' : ''}" data-col="${i}" style="grid-column:${x(i)};grid-row:${j + 3}"><div class="pila ${cap > 1 && q.length > 1 ? 'juntos' : ''}">${q.map(z => caja(z, c.ids ? c.s : fil.SEC[Math.max(0, z.t - 1)], fe)).join('')}${vac ? `<div class="vacia">Hueco${cap > 1 ? ` para ${cap - q.length}` : ''}</div>` : ''}</div></div>`; }); });
  v.innerHTML = `<div class="lineas rueda" tabindex="0" aria-label="Líneas de la planta" data-n="${cols.length}" style="grid-template-columns:${cols.map(c => c.ven || c.tren ? 'max-content' : c.an + 'px').join(' ')};grid-template-rows:auto auto repeat(${nf},max-content)">${o}</div>`;
  /* Los trenes se reparten en las columnas que hagan falta para no dar más altura que el resto */
  const gs = [...v.querySelectorAll('.vend,.trenes')], al = gs.map(e => e.parentElement.clientHeight - 24); gs.forEach((e, i) => { const t = e.matches('.vend') ? 33 : 57, n = Math.max(1, Math.min(e.children.length, Math.floor((al[i] + t - 28) / t))); e.style.gridTemplateRows = `repeat(${n},max-content)`; e.hidden = false; });
  colsV = cols; const L = v.firstChild; if (nueva || sx == null) { const p = L.querySelector('.tal.fitting'); L.scrollLeft = p ? p.offsetLeft : 0; if (document.activeElement?.dataset?.tf !== 'busca') L.focus({ preventScroll: true }); } else L.scrollTo(sx, sy);
  const q = F.busca && nueva && L.querySelector('.caja:not(.apaga)'); if (q) q.scrollIntoView({ inline: 'center', block: 'nearest' });
}
/* Soltar un coche en una columna: abre su ficha con ese destino */
let llevo = null;
function soltar(e) {
  const cel = e.target.closest('[data-col]'), D = S.D; if (!cel || !llevo) return; e.preventDefault(); const c = D.coches.find(x => x.id === +llevo.dataset.coche), col = colsV[+cel.dataset.col], p = col.ids?.get(c.r?.[col.s]); llevo = null; aviso(''); if (p && c.p === p.id) return;
  const ds = destinos(c), d = p ? ds.find(x => x.v === 'p' + p.id) : col.b === c.t && c.p ? ds.find(x => x.v === 'stock') : null; if (d) return fichaCoche(c, { destino: d.v });
  aviso(ds.length ? `${c.e} no puede ir a ${col.t}. Ahora le toca: ${ds[0].t}.` : `${c.e} no se puede mover.`, true);
}
function mover(id) {
  const D = S.D, l = D.lineas.find(l => l.id === id), es = D.pl.get(id), en = entrantes(id), o = es.map(p => [p.orden, p.nombre]), u = D.movs[id], ult = D.coches.find(c => c.p === es.at(-1).id);
  dialogo({ titulo: `Mover la ${l.codigo}`, cuerpo: `<p>Cada coche avanza una estación.${ult ? ` ${esc(ult.e)} pasa al stock antes de Testing.` : ''}${u ? ` Último movimiento: ${dmy(u)}.` : ''}</p>${en.length ? '' : `<p class="avisa">No hay ningún coche listo para entrar: se generará un hueco en ${esc(es[0].nombre)}.</p>`}<div class="dos"><label>Entra en ${esc(es[0].nombre)}<select name="entra">${opc([...en.map(c => [c.id, c.e]), ['', 'Ninguno, queda hueco']], en[0]?.id)}</select></label>${campoFecha()}</div><details><summary>Mover solo una parte de la línea</summary><div class="dos"><label>Desde<select name="desde">${opc(o, o[0][0])}</select></label><label>Hasta<select name="hasta">${opc(o, o.at(-1)[0])}</select></label></div></details>`, boton: 'Mover',
    guardar: f => { const a = +f.desde.value, b = +f.hasta.value, parte = a !== o[0][0] || b !== o.at(-1)[0]; if (b < a) throw new Error('La estación final va antes que la inicial.'); return hacer('mover_linea', { p_linea: id, p_fecha: f.fecha.value, p_entra: f.entra.value && a === o[0][0] ? +f.entra.value : null, p_desde: parte ? a : null, p_hasta: parte ? b : null }); } });
}
function pulsar(e) {
  const c = e.target.closest('[data-coche]'), t = e.target.closest('[data-vendido]'), m = e.target.closest('[data-mover]');
  if (c) fichaCoche(S.D.coches.find(x => x.id === +c.dataset.coche)); else if (t) fichaVendido(ventas.find(x => x.id === +t.dataset.vendido)); else if (m) mover(+m.dataset.mover);
}
export function preparar() {
  const v = $('vista'); v.addEventListener('click', pulsar);
  v.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.caja')) { e.preventDefault(); pulsar(e); } });
  v.addEventListener('dragstart', e => { llevo = e.target.closest?.('[data-coche]'); if (llevo) { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', ''); } });
  v.addEventListener('dragover', e => { const c = e.target.closest('[data-col]'); if (!llevo || !c) return; e.preventDefault(); v.querySelectorAll('.destino').forEach(x => x !== c && x.classList.remove('destino')); c.classList.add('destino'); });
  v.addEventListener('dragend', () => { llevo = null; v.querySelectorAll('.destino').forEach(x => x.classList.remove('destino')); }); v.addEventListener('drop', soltar);
}
