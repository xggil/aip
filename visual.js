import { $, esc, dm, dmy, dias, dialogo, opc, TALLER, aviso, guarda, lee } from './ui.js';
import { S, hacer } from './actual.js';
import { columnas } from './tabla.js';
import { COLOR, fichaCoche, fichaTren, campoFecha, nomTS, avance, avanzar, registrar } from './ficha.js';
/* Vista de las líneas, siempre de izquierda a derecha. Una banda por línea de Fitting */
const AN = 162, BANDA = 100; let compacto = lee('compacto') === '1';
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
const caja = (c, s) => `<div class="caja" data-coche="${c.id}" role="button" tabindex="0" draggable="${S.puede}">${vehiculo(c, s)}${compacto ? '' : datos(c)}</div>`;
const chip = (c, s) => `<button class="chip" draggable="${S.puede}" data-coche="${c.id}" style="--c:${COLOR[s][2]}">${esc(c.e)}</button>`;
export function pintar(nueva) {
  const D = S.D, v = $('vista'), viejo = v.querySelector('.lineas'), sx = viejo?.scrollLeft, sy = viejo?.scrollTop, ls = D.lineas.filter(l => l.sector === 'fitting');
  const hay = TALLER.filter(([s]) => D.puntos.some(p => p.sector === s)); $('mandos').innerHTML = `<span class="par" role="group" aria-label="Detalle de los coches"><button data-det="0" aria-pressed="${!compacto}">Con fechas</button><button data-det="1" aria-pressed="${compacto}">Compacto</button></span><span class="soft">Ir a</span>${hay.map(([s, t]) => `<button class="mini" data-ir="${s}">${t}</button>`).join('')}<span class="sep"></span><span class="soft">${D.vendidos ? `${D.vendidos} ${D.vendidos === 1 ? 'tren vendido' : 'trenes vendidos'} (PAC), no se muestran` : ''}</span>`;
  if (!ls.length) { v.innerHTML = '<p class="vacio">Estos proyectos todavía no tienen línea de Fitting. Asígnala en Maestro, Rutas.</p>'; return; }
  /* Columnas: estaciones de cada taller y, detrás, los coches que esperan sin estación */
  const est = columnas(D).filter(c => !c.h), cols = [], esp = { caldereria: ['b1', 'Con PC2', 'a la espera de Pintura'], [est.some(c => c.s === 'electrico') ? 'electrico' : 'pintura']: ['b2', 'Con PC3', 'a la espera de Fitting'], fitting: ['b4', 'Fuera de línea', 'a la espera de Testing'], final: ['b5', 'Con PC11', 'sin PAC'] };
  if (est.some(c => c.s === 'caldereria')) cols.push({ s: 'caldereria', b: 'b0', t: 'Siguientes', n: 'por empezar' });
  for (const [s] of TALLER) { cols.push(...est.filter(c => c.s === s)); if (esp[s]) { const [b, t, n] = esp[s]; cols.push({ s, b, t, n }); } }
  const col = c => { const p = c.p && D.pt.get(c.p); if (p) return cols.findIndex(x => x.ids?.get(p.linea_id)?.id === p.id); return cols.findIndex(x => x.b === { 0: 'b0', 1: 'b1', 2: 'b2', 3: 'b2', 4: 'b4', 5: 'b5' }[c.t]); };
  const sit = new Map(), iT = cols.findIndex(c => c.b === 'b4'); for (const c of D.coches) { let i = col(c); if (i < 0) i = cols.findIndex(x => x.b === 'b2'); const k = i >= iT ? 'T' + i : c.l + '-' + i; if (!sit.has(k)) sit.set(k, []); sit.get(k).push(c); }
  const anc = (c, i) => i >= iT ? 128 : AN, x = i => i + 2, nf = ls.length;
  let o = `<div class="esq" style="grid-column:1;grid-row:1 / 3"></div>`, i0 = 0;
  for (const [s, t] of TALLER) { const n = cols.filter(c => c.s === s).length; if (n) o += `<div class="tal ${s}" data-tal="${s}" style="grid-column:${x(i0)} / span ${n};grid-row:1"><span>${t}</span></div>`; i0 += n; }
  cols.forEach((c, i) => { const n = c.b ? i >= iT ? new Set((sit.get('T' + i) || []).map(q => q.tren)).size : D.coches.filter(q => ls.some(l => l.id === q.l) && col(q) === i).length : 0; o += `<div class="est ${c.b ? 'esp' : ''}" style="grid-column:${x(i)};grid-row:2"><b>${esc(c.t)}${c.b && n ? ` (${n})` : ''}</b><small title="${c.b ? '' : esc([...c.cod].join(' · '))}">${esc(c.b ? c.n : [...c.cod][0] || ' ')}</small></div>`; });
  ls.forEach((l, j) => {
    const u = D.movs[l.id]; o += `<div class="ban" style="grid-column:1;grid-row:${j + 3}"><b>${esc(l.codigo)}</b><span>TT ${u ? dias(u, D.fecha) + 1 : '–'}</span><small>Último mov.<br><strong>${u ? dm(u) : '–'}</strong></small>${S.puede ? `<button data-mover="${l.id}">Mover →</button>` : ''}</div>`;
    cols.slice(0, iT).forEach((c, i) => { const k = l.id + '-' + i, q = sit.get(k) || [], fuera = c.s === 'fitting' && !c.b && !c.ids.has(l.id); let h;
      if (c.b === 'b0') h = `<div class="chips">${q.map(z => chip(z, c.s)).join('')}</div>`; else if (c.b) { const S0 = z => z.t === 1 ? 'caldereria' : z.t === 3 ? 'electrico' : 'pintura'; h = compacto ? `<div class="chips">${q.map(z => chip(z, S0(z))).join('')}</div>` : q.map(z => caja(z, S0(z))).join(''); } else h = q.map(z => caja(z, c.s)).join('');
      o += `<div class="cel ${c.b ? 'esp' : c.s} ${fuera ? 'fuera' : ''}" data-col="${i}" style="grid-column:${x(i)};grid-row:${j + 3}"><div class="pila">${h}</div></div>`; }); });
  cols.forEach((c, i) => { if (i < iT) return; const g = new Map(); for (const z of sit.get('T' + i) || []) { if (!g.has(z.tren)) g.set(z.tren, []); g.get(z.tren).push(z); }
    o += `<div class="cel final" data-col="${i}" style="grid-column:${x(i)};grid-row:3 / span ${nf}"><div class="chips">${[...g].map(([id, q]) => `<button class="chip ts ${q.every(z => z.x) ? 'exw' : ''}" draggable="${S.puede}" data-tren="${id}" title="${q.every(z => z.x) ? 'Fuera de fábrica' : ''}">${esc(nomTS(q[0]))}${q.length < D.trenes[id] ? ` <small>${q.length}/${D.trenes[id]}</small>` : ''}</button>`).join('')}</div></div>`; });
  v.innerHTML = `<div class="lineas rueda" tabindex="0" aria-label="Líneas de la planta" data-n="${cols.length}" style="grid-template-columns:${BANDA}px ${cols.map((c, i) => anc(c, i) + 'px').join(' ')};grid-template-rows:auto auto repeat(${nf},max-content)">${o}</div>`;
  colsV = cols; const L = v.firstChild; if (nueva || sx == null) { const p = L.querySelector('.tal.fitting'); L.scrollLeft = p.offsetLeft - BANDA - Math.max(0, Math.min(2 * AN, L.clientWidth - BANDA - 9 * AN)) - 4; L.focus({ preventScroll: true }); } else L.scrollTo(sx, sy);
}
let colsV = [];
/* Soltar un coche o un tren en una columna: abre el movimiento con la fecha */
function soltar(e) {
  const cel = e.target.closest('[data-col]'), D = S.D; if (!cel || !llevo) return; e.preventDefault(); const col = colsV[+cel.dataset.col], tren = llevo.dataset.tren, c = D.coches.find(x => tren ? x.tren === +tren : x.id === +llevo.dataset.coche), no = t => aviso(t, true); llevo = null; aviso('');
  if (col.b) { const h = { b1: 'PC2', b2: 'PC3', b5: 'PC11' }[col.b], a = col.b === 'b4' && avance(c); if (a && !a.d) return avanzar(c, a); if (!h || c.c[h]) return no(`${c.e} no puede pasar a «${col.t}».`); return registrar(c, 'h' + h); }
  const p = col.ids.get(c.r?.[col.s]); if (!p || !D.pasa(c, p)) return no(`${c.e} no pasa por ${col.t}, según sus rutas.`); if (c.p === p.id) return; if (c.h.some(h => h[0] === p.id)) return no(`${c.e} ya pasó por ${p.nombre}.`);
  if (col.s === 'fitting') { const a = avance(c); return a?.d === p.id ? avanzar(c, a) : no(a ? `${c.e} avanza de estación en estación: ahora toca ${a.t.replace(/^\S+ (a|en) /, '')}.` : `${c.e} todavía no puede entrar en Fitting.`); }
  registrar(c, 'p' + p.id);
}
let llevo = null;
function mover(id) {
  const D = S.D, l = D.lineas.find(l => l.id === id), es = D.pl.get(id), en = D.coches.filter(c => c.l === id && c.t < 4 && (c.c.PC3 || c.r?.pintura === 0)), o = es.map(p => [p.orden, p.nombre]), u = D.movs[id];
  dialogo({ titulo: `Mover la ${l.codigo}`, cuerpo: `<p>Cada coche avanza una estación.${u ? ` Último movimiento: ${dmy(u)}.` : ''}</p><div class="dos"><label>Entra en ${esc(es[0].nombre)}<select name="entra">${opc([...en.map(c => [c.id, c.e]), ['', 'Ninguno, queda hueco']], en[0]?.id)}</select></label>${campoFecha()}</div><details><summary>Mover solo una parte de la línea</summary><div class="dos"><label>Desde<select name="desde">${opc(o, o[0][0])}</select></label><label>Hasta<select name="hasta">${opc(o, o.at(-1)[0])}</select></label></div></details>`, boton: 'Mover',
    guardar: f => { const a = +f.desde.value, b = +f.hasta.value, parte = a !== o[0][0] || b !== o.at(-1)[0]; if (b < a) throw new Error('La estación final va antes que la inicial.'); return hacer('mover_linea', { p_linea: id, p_fecha: f.fecha.value, p_entra: f.entra.value && a === o[0][0] ? +f.entra.value : null, p_desde: parte ? a : null, p_hasta: parte ? b : null }); } });
}
function pulsar(e) {
  const c = e.target.closest('[data-coche]'), t = e.target.closest('[data-tren]'), m = e.target.closest('[data-mover]');
  if (c) fichaCoche(S.D.coches.find(x => x.id === +c.dataset.coche)); else if (t) fichaTren(+t.dataset.tren); else if (m) mover(+m.dataset.mover);
}
export function preparar() {
  $('vista').addEventListener('click', pulsar);
  $('vista').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.caja,[data-mapa]')) { e.preventDefault(); pulsar(e); } });
  const v = $('vista'); v.addEventListener('dragstart', e => { llevo = e.target.closest?.('[data-coche],[data-tren]'); if (llevo) { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', ''); } });
  v.addEventListener('dragover', e => { const c = e.target.closest('[data-col]'); if (!llevo || !c) return; e.preventDefault(); v.querySelectorAll('.destino').forEach(x => x !== c && x.classList.remove('destino')); c.classList.add('destino'); });
  v.addEventListener('dragend', () => { llevo = null; v.querySelectorAll('.destino').forEach(x => x.classList.remove('destino')); }); v.addEventListener('drop', soltar);
  $('barra').addEventListener('click', e => { if (e.target.dataset.det != null) { compacto = e.target.dataset.det === '1'; guarda('compacto', compacto ? '1' : '0'); return pintar(); } const s = e.target.dataset.ir, L = $('vista').querySelector('.lineas'); if (s && L) L.scrollTo({ left: L.querySelector('.tal.' + s).offsetLeft - BANDA, behavior: 'smooth' }); });
}
