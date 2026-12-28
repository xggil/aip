import { rpc } from './datos.js';
import { $, esc, dm, dmy, aviso, dialogo, dias, opc } from './ui.js';

/* Vista de las líneas: fiel a Vista_Lineas, siempre de izquierda a derecha */
const W = 112, COL = { caldereria: ['#bfbfbf', '#262626', '#767171'], blanco: ['#ffffff', '#262626', '#767171'], pintura: ['#ed7d31', '#fff', '#c55a11'], pintadas: ['#ffc000', '#404040', '#bf9000'], linea: ['#2e75b6', '#fff', '#1f4e79'], pc9: ['#548235', '#fff', '#385723'] };
let P, D, pt, vivos, modo = 'visual', TB, filtro = {}, multi = false, puede = false, detalle = false, abierto = false, turno = 0;
const T = (x, y, s, t, c = '#262626', a = 'middle', w = 700) => `<text x="${x}" y="${y}" font-size="${s}" font-weight="${w}" fill="${c}" text-anchor="${a}">${esc(t)}</text>`;
const paso = (c, f) => c.h.find(h => f(pt.get(h[0])));
const esHito = k => p => p.hito === k;

export async function abrir(proyecto, rol) {
  P = proyecto; puede = rol !== 'lector'; const t = ++turno;
  const [d, tb] = await Promise.all([rpc('datos_actual', { p_proyecto: P.id }), modo === 'tabla' ? rpc('datos_tabla', { p_proyecto: P.id }) : null]); if (t !== turno) return;
  D = d; TB = tb; D.lineas ||= []; pt = new Map(D.puntos.map(p => [p.id, p])); vivos = D.puntos.filter(p => p.activa && !p.por_asignar); multi = new Set(D.coches.map(c => c.pre)).size > 1; pintarModo();
}
const recargar = () => abrir(P, puede ? 'editor' : 'lector');
async function hacer(f, args) { const r = await rpc(f, args); await recargar(); aviso(r); }

function pintarModo() {
  const tb = modo === 'tabla'; document.querySelectorAll('[data-modo]').forEach(b => b.setAttribute('aria-pressed', b.dataset.modo === modo)); $('vista').hidden = tb; $('tabla').hidden = !tb; $('detalle').hidden = tb;
  if (tb) { cabecera(); tabla(); } else dibujar();
}
const nomTren = t => multi ? t.pre + String(t.n).padStart(3, '0') : 'TS' + String(t.n).padStart(3, '0');
function caja(c, x, y, k) {
  const [f, t, s] = COL[k];
  return `<g data-a="coche" data-id="${c.id}" role="button" tabindex="0" aria-label="${esc(c.e)}">` + (c.cab ? `<g ${c.izq ? `transform="matrix(-1 0 0 1 ${2 * x + 100} 0)"` : ''}><path class="b" d="M${x} ${y + 6}q0-6 6-6h78q16 2 16 18v16H${x}z" fill="${f}" stroke="${s}"/><rect x="${x + 87}" y="${y + 4}" width="8" height="8" fill="#404040"/></g>` : `<rect class="b" x="${x}" y="${y}" width="100" height="34" rx="6" fill="${f}" stroke="${s}"/>`)
    + [0, 1, 2, 3].map(i => `<rect x="${x + 6 + (c.cab && c.izq ? 14 : 0) + i * (c.cab ? 20 : 22.8)}" y="${y + 4}" width="${c.cab ? 16 : 19.8}" height="6" fill="#deebf7" stroke="${s}" stroke-width=".5"/>`).join('')
    + [10, 19, 81, 90].map(i => `<circle cx="${x + i}" cy="${y + 34.5}" r="3.5" fill="#262626"/>`).join('') + T(x + 50, y + 27, c.e.length > 8 ? 11.5 : 12.5, c.e, t) + '</g>';
}
const primerPintura = () => vivos.find(p => p.zona === 'pintura');
function info(c, x, y) {
  const pin = primerPintura(), e0 = c.h.find(h => vivos.includes(pt.get(h[0])) && pt.get(h[0]).zona === 'linea');
  const r = [['PC2', paso(c, esHito('PC2'))], ['PIN_ent', pin && c.h.find(h => h[0] === pin.id)], ['PC3', paso(c, esHito('PC3'))], [e0 ? pt.get(e0[0]).nombre : '', e0]].filter(a => a[1]?.[1]);
  return r.map(([n, h], i) => { const viejo = h[1].slice(0, 4) < D.hoy.slice(0, 4), v = i ? ` (${lead(r[i - 1][1], h)}${viejo ? '' : ' d'})` : ''; return T(x + 4, y + i * 12, 10, n, '#404040', 'start') + T(x + (viejo ? 44 : 46), y + i * 12, 10, (viejo ? dmy(h[1]) : dm(h[1])) + v, '#404040', 'start', 400); }).join('');
}
/* El tiempo de pintura cuenta el día de entrada, como en el Excel */
const lead = (a, b) => dias(a[1], b[1]) + (pt.get(b[0]).hito === 'PC3' ? 1 : 0);
const ultimoMov = l => D.coches.reduce((m, c) => { for (const h of c.h) if (!h[2] && !pt.get(h[0]).por_asignar && h[1] && pt.get(h[0]).linea_id === l && h[1] > m) m = h[1]; return m; }, '');

function trenes() {
  const m = new Map();
  for (const c of D.coches) { if (!m.has(c.tren)) m.set(c.tren, { id: c.tren, n: c.n, pre: c.pre, total: D.trenes[c.tren], c: [] }); m.get(c.tren).c.push(c); }
  const out = [...m.values()].map(t => ({ ...t, fuera: t.c.filter(c => c.z === 'tras_pc9' || c.z === 'pc11'), pc11: t.c.filter(c => c.z === 'pc11').length, exw: t.c.some(c => paso(c, p => p.zona === 'exw')) })).filter(t => t.fuera.length);
  return out.sort((a, b) => a.pre.localeCompare(b.pre) || a.n - b.n);
}

function cabecera() {
  $('deshacer').hidden = !puede; $('deshacer').disabled = !D.ultima; $('fecha').textContent = 'Situación a ' + new Date(D.hoy + 'T12:00Z').toLocaleDateString('es-ES', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });
  $('resumen').textContent = D.vendidos ? `${D.vendidos} ${D.vendidos === 1 ? 'tren vendido' : 'trenes vendidos'} (PAC), no se muestran.` : '';
}
function dibujar() {
  cabecera();
  if (!D.lineas.length) { $('vista').innerHTML = `<p class="vacio">${esc(P.codigo)} todavía no tiene línea de Fitting. Asígnala en Datos maestros, Rutas.</p>`; return; }
  const zp = vivos.filter(p => p.zona === 'pintura'), np = detalle ? zp.length : 1;
  const Z = [['caldereria', 'En calderería', '#e7e4de', 1], ['blanco', 'En blanco', '#f2f2f2', 1], ['pintura', 'En pintura', '#fce4d6', np], ['pintadas', 'Pintadas', '#fff2cc', 1]];
  let x = 106, o = ''; const zx = {}; Z.forEach(z => { zx[z[0]] = x; x += z[3] * W; });
  const est = [...new Map(vivos.filter(p => p.zona === 'linea' && D.lineas.some(l => l.id === p.linea_id)).map(p => [p.nombre, p])).values()].sort((a, b) => a.orden - b.orden);
  const cx = new Map(est.map((p, i) => [p.nombre, x + i * W])), sx = x, ex = sx + est.length * W, ax = ex + 6, TW = 172, t1 = ax + 46, t2 = t1 + TW + 4, fin = t2 + TW;
  const pc9 = l => vivos.find(p => p.linea_id === l && p.zona === 'linea' && p.hito === 'PC9')?.orden ?? 1e9;
  const h0 = detalle ? 46 : 28, bandas = []; let y = 2 + h0 + 8;
  const enZona = (q, z) => q.filter(c => c.z === z);
  for (const l of D.lineas) {
    const q = D.coches.filter(c => c.l === l.id); let m = 3;
    for (const z of ['blanco', 'pintadas']) { const n = enZona(q, z).length; m = Math.max(m, abierto ? n + (n > 4 ? .5 : 0) : n > 4 ? 4.5 : n); }
    if (detalle) zp.forEach(p => { m = Math.max(m, q.filter(c => c.p === p.id).length); }); else m = Math.max(m, enZona(q, 'pintura').length);
    const s = {}; q.filter(c => c.z === 'linea').forEach(c => { s[c.p] = (s[c.p] || 0) + 1; }); m = Math.max(m, ...Object.values(s).map(n => n * 1.15));
    bandas.push([l, y, m * 84 + 8, q]); y += m * 84 + 16;
  }
  const ts = trenes(), A = ts.filter(t => t.pc11 < t.total), B = ts.filter(t => t.pc11 >= t.total), top = bandas[0][1];
  let H = y - 8 - top; const nec = Math.ceil(Math.max(A.length, B.length) / 3) * 30 + 12; if (nec > H) { bandas.at(-1)[2] += nec - H; y += nec - H; H = nec; }
  const fondo = (yy, h, l) => { const k = est.filter(p => p.orden < pc9(l)).length; return Z.map(z => `<rect x="${zx[z[0]] + 2}" y="${yy}" width="${z[3] * W - 4}" height="${h}" fill="${z[2]}"/>`).join('') + `<rect x="${sx + 2}" y="${yy}" width="${k * W - 4}" height="${h}" fill="#ddebf7"/>` + (k < est.length ? `<rect x="${sx + k * W + 2}" y="${yy}" width="${(est.length - k) * W - 4}" height="${h}" fill="#e2efda"/>` : ''); };
  o += fondo(2, h0, D.lineas[0].id) + Z.map(z => T(zx[z[0]] + z[3] * W / 2, 21, 12, z[1] + (z[0] === 'caldereria' ? '' : ` (${enZona(D.coches, z[0]).length})`), '#404040')).join('');
  if (detalle) o += zp.map((p, i) => T(zx.pintura + i * W + W / 2, 40, 10.5, p.nombre, '#833c0b')).join('');
  est.forEach(p => { o += T(cx.get(p.nombre) + W / 2, 21, 13, p.nombre, p.orden >= pc9(D.lineas[0].id) ? '#385723' : '#1f4e79'); });
  [[t1, 'Tras PC9', '#c6e0b4', A], [t2, 'PC11 dado', '#a9d08e', B]].forEach(([tx, t, f, q]) => {
    o += `<rect x="${tx}" y="2" width="${TW}" height="${h0}" fill="${f}"/>` + T(tx + TW / 2, 21, 12, `${t} (${q.length} TS)`, '#385723') + `<rect x="${tx}" y="${top}" width="${TW}" height="${H}" fill="${f}" opacity=".55"/>`;
    q.forEach((t, i) => { const X = tx + 6 + (i % 3) * 54, Y = top + 8 + Math.floor(i / 3) * 30, lleno = t.fuera.length >= t.total, n = String(t.n).padStart(3, '0'), nt = nomTren(t);
      o += `<g data-a="tren" data-id="${t.id}" role="button" tabindex="0" aria-label="${esc(t.pre + n)}${t.exw ? ', fuera de fábrica' : ''}"><rect class="b" x="${X}" y="${Y}" width="51" height="25" rx="5" fill="${!lleno ? '#fff' : t.exw ? '#d0cece' : '#548235'}" stroke="${t.exw ? '#767171' : '#385723'}"/>` + T(X + 25.5, Y + 17, lleno ? nt.length > 5 ? 10.5 : 11.5 : 10.5, lleno ? nt : `${n} ${t.fuera.length}/${t.total}`, !lleno ? '#385723' : t.exw ? '#262626' : '#fff') + '</g>'; });
  });
  for (const [l, yy, h, q] of bandas) {
    o += fondo(yy, h, l.id); const corte = pc9(l.id);
    est.slice(1).forEach(p => { if (p.orden !== corte) o += `<line x1="${cx.get(p.nombre)}" y1="${yy + 4}" x2="${cx.get(p.nombre)}" y2="${yy + h - 4}" stroke="${p.orden > corte ? '#a9d08e' : '#bdd7ee'}" stroke-dasharray="4 3"/>`; });
    if (detalle) for (let i = 1; i < np; i++) o += `<line x1="${zx.pintura + i * W}" y1="${yy + 4}" x2="${zx.pintura + i * W}" y2="${yy + h - 4}" stroke="#f4b183" stroke-dasharray="4 3"/>`;
    const u = ultimoMov(l.id), m = yy + h / 2;
    o += `<rect x="4" y="${yy}" width="94" height="${h}" fill="#1f3864"/>` + T(51, m - 34, 22, l.codigo, '#fff') + T(51, m - 10, 16, 'TT = ' + (u ? dias(u, D.hoy) + 1 : '–'), '#ffd966') + T(51, m + 12, 10, 'Último mov.', '#ddebf7', 'middle', 400) + T(51, m + 31, 17, u ? dm(u) : '–', '#fff');
    o += `<line x1="${sx + 6}" y1="${yy + 45}" x2="${ex - 6}" y2="${yy + 45}" stroke="#7f7f7f" stroke-width="2"/>`;
    for (const z of ['caldereria', 'blanco', 'pintura', 'pintadas']) {
      let c = enZona(q, z); const total = c.length, cont = {}, corta = z === 'blanco' || z === 'pintadas'; if (corta && !abierto && total > 4) c = c.slice(0, 4);
      c.forEach((c, i) => { const k = z === 'pintura' && detalle ? Math.max(0, zp.findIndex(p => p.id === c.p)) : 0, j = z === 'pintura' && detalle ? (cont[k] = (cont[k] ?? -1) + 1) : i, X = zx[z] + k * W + 6, Y = yy + 6 + j * 84; o += caja(c, X, Y, z) + info(c, X, Y + 50); });
      if (corta && total > 4) { const Y = yy + 6 + (abierto ? total : 4) * 84; o += `<g data-a="mas" role="button" tabindex="0"><rect class="b" x="${zx[z] + 6}" y="${Y}" width="100" height="26" rx="5" fill="#fff" stroke="#bf9000"/>` + T(zx[z] + 56, Y + 17, 12, abierto ? 'Ver menos' : `+${total - 4} más`, '#7f6000') + '</g>'; }
    }
    const n = {};
    q.filter(c => c.z === 'linea').forEach(c => { const p = pt.get(c.p), j = n[c.p] = (n[c.p] ?? -1) + 1, X = cx.get(p.nombre) + 6, Y = yy + 6 + j * 96; o += caja(c, X, Y, p.orden >= corte ? 'pc9' : 'linea') + info(c, X, Y + 53); });
    if (puede) o += `<g data-a="mover" data-id="${l.id}" role="button" tabindex="0" aria-label="Mover ${esc(l.codigo)}"><path class="b" d="M${ax} ${yy + 15}h20v-9l18 17-18 17v-9h-20z" fill="#c00000"/></g>`;
  }
  $('vista').innerHTML = `<svg viewBox="0 0 ${fin + 4} ${y}" style="min-width:${Math.round((fin + 4) * .8)}px;max-width:${Math.round((fin + 4) * 1.25)}px" xmlns="http://www.w3.org/2000/svg" font-family="Arial,Helvetica,sans-serif">${o}</svg>`;
}

const campoFecha = () => `<label>Fecha<input type="date" name="fecha" value="${D.hoy}" max="${D.hoy}" required></label>`;
const historial = c => {
  let ant = null; const uno = (h, suelto) => { const p = pt.get(h[0]), n = !suelto && ant && h[1] ? lead(ant, h) : null; if (h[1] && !suelto) ant = h; return `<tr><th>${esc(p.hito && !p.nombre.includes(p.hito) ? `${p.nombre} · ${p.hito}` : p.nombre)}</th><td>${dmy(h[1])}${h[2] && h[1] ? ' *' : ''}</td><td>${n == null ? '' : `(${n} d)`}</td><td>${puede ? `<button type="button" class="mini" data-paso="${h[3]}">Corregir</button>` : ''}</td></tr>`; };
  const cal = c.h.filter(h => pt.get(h[0]).zona === 'caldereria' && !pt.get(h[0]).por_asignar).sort((a, b) => (a[1] || '').localeCompare(b[1] || '')), otros = c.h.filter(h => pt.get(h[0]).por_asignar).sort((a, b) => (a[1] || '').localeCompare(b[1] || '')), resto = c.h.filter(h => !cal.includes(h) && !otros.includes(h));
  const tb = (l, x) => `<table class="pasos">${l.map(h => uno(h, x)).join('')}</table>`;
  return (cal.length ? `<details><summary>Calderería: ${cal.length} pasos, del ${dmy(cal[0][1])} al ${dmy(cal.at(-1)[1])}</summary>${tb(cal, true)}</details>` : '') + tb(resto) + (otros.length ? `<details><summary>Puntos sin línea asignada: ${otros.length}</summary>${tb(otros, true)}</details>` : '') + (c.h.some(h => h[2]) ? '<p class="soft">* Fecha deducida de los movimientos de la línea. «Sin fecha»: no la tenemos.</p>' : '');
};
const dondeEsta = c => c.z === 'caldereria' && !c.p ? 'En calderería, entre los siguientes de su línea' : `${pt.get(c.p).nombre}${c.z === 'linea' ? ', línea ' + pt.get(c.p).linea : ''}`;

function fichaCoche(c) {
  const pos = c.p ? pt.get(c.p).pos : 0, op = vivos.filter(p => (p.sector === 'caldereria' || p.sector === 'pintura') && p.pos > pos && (c.h.some(h => pt.get(h[0]).zona === 'blanco') || p.sector === 'caldereria'));
  const sig = !puede || c.z === 'linea' || c.z === 'tras_pc9' || c.z === 'pc11' ? [] : op, natural = { caldereria: 'blanco', blanco: 'pintura', pintura: 'pintadas' }[c.z];
  const def = detalle && c.z === 'pintura' ? sig[0] : sig.find(p => p.zona === natural) || sig[0];
  const { d } = dialogo({ titulo: c.e, cuerpo: `<p class="soft">${esc(dondeEsta(c))}</p>${c.h.length ? historial(c) : '<p>Todavía no tiene fechas reales.</p>'}` + (def ? `<div class="dos"><label>Registrar<select name="punto">${opc(sig.map(p => [p.id, p.hito || p.nombre]), def.id)}</select></label>${campoFecha()}</div>` : c.z === 'linea' && puede ? '<p class="soft">Para avanzarlo, mueve la línea con la flecha roja.</p>' : ''),
    boton: def && 'Registrar', guardar: def && (f => hacer('registrar_paso', { p_coche: c.id, p_punto: +f.punto.value, p_fecha: f.fecha.value })) });
  d.querySelectorAll('[data-paso]').forEach(b => { b.onclick = () => corregir(c, +b.dataset.paso); });
}
/* Vista de tabla: una fila por coche y una columna por fase */
const SEC = [['caldereria', 'Calderería'], ['pintura', 'Pintura'], ['fitting', 'Fitting'], ['final', 'Testing'], ['otros', 'Por asignar']], ZONA = { caldereria: 'Calderería', blanco: 'En blanco', pintura: 'En pintura', pintadas: 'Pintada', tras_pc9: 'Tras PC9', pc11: 'PC11 dado' };
function tabla() {
  const cols = new Map(); for (const p of TB.puntos) { const s = p.por_asignar ? 'otros' : p.sector, k = s === 'fitting' ? 'f' + p.nombre : p.id; if (!cols.has(k)) cols.set(k, { s, t: p.hito && !p.nombre.includes(p.hito) ? p.nombre + ' · ' + p.hito : p.nombre, cod: p.codigo_mps, ids: new Set(), o: p.pos % 1000 }); cols.get(k).ids.add(p.id); }
  let cs = [...cols.values()]; cs = SEC.flatMap(([s]) => cs.filter(c => c.s === s).sort((a, b) => a.o - b.o)); const hay = new Set(cs.map(c => c.s)); if (filtro.s) cs = cs.filter(c => c.s === filtro.s);
  const ls = [...new Set(TB.filas.map(f => f.l).filter(Boolean))].sort(), pac = new Set(TB.puntos.filter(p => p.zona === 'pac').map(p => p.id));
  const fs = TB.filas.filter(f => (!filtro.l || f.l === filtro.l) && (!filtro.n || f.n === +filtro.n));
  $('tabla').innerHTML = `<div class="filtros"><label>Tren<input data-ft="n" type="number" min="1" value="${esc(filtro.n || '')}" placeholder="Todos"></label><label>Línea<select data-ft="l">${opc([['', 'Todas'], ...ls.map(l => [l, l])], filtro.l)}</select></label><label>Sección<select data-ft="s">${opc([['', 'Todas'], ...SEC.filter(x => hay.has(x[0]))], filtro.s)}</select></label><span class="soft">${fs.length} coches con alguna fecha${puede ? '. Clic en una fecha para corregirla.' : ''}</span></div>
  <div class="tabla alta"><table class="fechas"><thead><tr><th rowspan="2">Efectividad</th><th rowspan="2">Línea</th><th rowspan="2">Situación</th>${SEC.filter(([s]) => cs.some(c => c.s === s)).map(([s, t]) => `<th colspan="${cs.filter(c => c.s === s).length}" class="g">${t}</th>`).join('')}</tr><tr>${cs.map(c => `<th title="${esc(c.cod)}">${esc(c.t)}</th>`).join('')}</tr></thead><tbody>${fs.map(f => { const m = new Map(f.h.map(h => [h[0], h])), v = f.h.some(h => pac.has(h[0])); return `<tr${v ? ' class="term"' : ''}><th>${esc(f.e)}</th><td>${esc(f.l)}</td><td>${v ? 'Vendido' : f.z === 'linea' ? esc(f.d) : ZONA[f.z] || ''}</td>${cs.map(c => { let h; for (const i of c.ids) if (m.has(i)) { h = m.get(i); break; } return h ? `<td data-fp="${h[3]}">${h[1] ? dmy(h[1]) + (h[2] ? ' *' : '') : '<span class="soft">sin fecha</span>'}</td>` : '<td></td>'; }).join('')}</tr>`; }).join('')}</tbody></table></div><p class="soft">* Fecha deducida de los movimientos de la línea.</p>`;
}
function corregir(c, id) {
  const h = c.h.find(h => h[3] === id);
  dialogo({ titulo: `Corregir ${pt.get(h[0]).nombre} de ${c.e}`, cuerpo: `<label>Fecha real<input type="date" name="fecha" value="${h[1] || ''}" max="${D.hoy}" required></label>`, boton: 'Guardar fecha', guardar: f => hacer('corregir_fecha', { p_paso: id, p_fecha: f.fecha.value }) });
}
function fichaTren(id) {
  const t = trenes().find(t => t.id === id), nom = t.pre + String(t.n).padStart(3, '0'), completo = t.fuera.length >= t.total, hechos = new Set(t.c.flatMap(c => c.h.map(h => h[0]))), pos = Math.max(...t.c.map(c => pt.get(c.p)?.pos || 0));
  const op = completo && puede ? vivos.filter(p => p.sector === 'final' && !hechos.has(p.id) && (p.zona === 'exw' || p.zona === 'pac' ? p.zona === 'exw' || t.pc11 >= t.total : p.pos > pos)) : [];
  const f1 = (c, z) => paso(c, z)?.[1];
  const def = op.find(p => p.hito === 'PC11') || op.find(p => p.zona === 'pac') || op[0];
  const { d, correr } = dialogo({ titulo: nom, cuerpo: `<p class="soft">${t.fuera.length} de ${t.total} coches fuera de la línea${t.exw ? '. Ha salido de fábrica (EXW), sin vender' : ''}</p><table class="pasos"><tr><th>Coche</th><th>PC9</th><th>PC11</th><th>EXW</th></tr>${t.fuera.map(c => `<tr><td><button type="button" class="mini" data-coche="${c.id}">${esc(c.e)}</button></td><td>${dmy(f1(c, esHito('PC9')))}</td><td>${f1(c, esHito('PC11')) ? dmy(f1(c, esHito('PC11'))) : '–'}</td><td>${f1(c, p => p.zona === 'exw') ? dmy(f1(c, p => p.zona === 'exw')) : '–'}</td></tr>`).join('')}</table>`
    + (def ? `<div class="dos"><label>Registrar para el tren<select name="punto">${opc(op.map(p => [p.id, p.nombre]), def.id)}</select></label>${campoFecha()}</div>` : !completo ? '<p class="soft">El PC11 se podrá dar cuando todos los coches salgan de la línea.</p>' : ''),
    boton: def && 'Registrar', guardar: def && (f => hacer('registrar_tren', { p_tren: id, p_punto: +f.punto.value, p_fecha: f.fecha.value })) });
  d.querySelectorAll('[data-coche]').forEach(b => { b.onclick = () => fichaCoche(D.coches.find(c => c.id === +b.dataset.coche)); });
}
function mover(id) {
  const l = D.lineas.find(l => l.id === id), pin = D.coches.filter(c => c.l === id && c.z === 'pintadas'), est = vivos.filter(p => p.linea_id === id && p.zona === 'linea'), u = ultimoMov(id);
  dialogo({ titulo: `Mover ${l.nombre}`, cuerpo: `<p>Todos los coches avanzan una estación.${est.some(p => p.acopla) ? ` En ${esc(est.find(p => p.acopla).nombre)} esperan hasta acoplarse.` : ''}</p>${u ? `<p class="soft">Último movimiento: ${dmy(u)}</p>` : ''}<div class="dos"><label>Entra en ${esc(est[0]?.nombre || 'la línea')}<select name="entra">${opc([...pin.map(c => [c.id, c.e]), ['', 'Ninguno, queda hueco']], pin[0]?.id)}</select></label>${campoFecha()}</div>`,
    boton: 'Mover línea', guardar: f => hacer('mover_linea', { p_proyecto: P.id, p_linea: id, p_fecha: f.fecha.value, p_entra: f.entra.value ? +f.entra.value : null }) });
}
function pulsar(g) { const { a, id } = g.dataset; if (a === 'mas') { abierto = !abierto; dibujar(); } if (a === 'coche') fichaCoche(D.coches.find(c => c.id === +id)); if (a === 'tren') fichaTren(+id); if (a === 'mover') mover(+id); }

export function preparar() {
  document.querySelectorAll('[data-modo]').forEach(b => { b.onclick = () => { if (modo !== b.dataset.modo) { modo = b.dataset.modo; recargar().catch(e => aviso(e.message, true)); } }; });
  $('tabla').onchange = e => { const k = e.target.dataset.ft; if (k) { filtro[k] = e.target.value; tabla(); $('tabla').querySelector(`[data-ft=${k}]`).focus(); } };
  $('tabla').onclick = e => { const td = e.target.closest('[data-fp]'); if (!td || !puede) return; const id = +td.dataset.fp, f = TB.filas.find(f => f.h.some(h => h[3] === id)); corregir({ e: f.e, h: f.h }, id); };
  $('vista').onclick = e => { const g = e.target.closest('[data-a]'); if (g) pulsar(g); };
  $('vista').onkeydown = e => { const g = e.target.closest('[data-a]'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pulsar(g); } };
  $('detalle').onclick = () => { detalle = !detalle; $('detalle').setAttribute('aria-pressed', detalle); $('detalle').textContent = detalle ? 'Ver pintura en un bloque' : 'Ver detalle de pintura'; dibujar(); };
  $('deshacer').onclick = () => { const o = D.ultima; dialogo({ titulo: 'Deshacer el último cambio', cuerpo: `<p>${esc(o.descripcion)}</p><p class="soft">Lo hizo ${esc(o.usuario)} el ${new Date(o.creada).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })}.</p>`, boton: 'Deshacer', guardar: () => hacer('deshacer', { p_proyecto: P.id, p_operacion: o.id }) }); };
  document.addEventListener('visibilitychange', () => { if (!document.hidden && P && !$('actual').hidden && !$('dlg').open) recargar().catch(e => aviso(e.message, true)); });
}
