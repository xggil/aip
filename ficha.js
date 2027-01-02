import { esc, dmy, dias, dialogo, opc, TALLER, ts3, aviso } from './ui.js';
import { rpc } from './datos.js';
import { S, hacer } from './actual.js';
import { huecos } from './plano.js';
export const PCX = ['PC2', 'PC3', 'PC9', 'PC11', 'PAC'], COLOR = { caldereria: ['#c9c9c9', '#262626', '#767171'], pintura: ['#ed7d31', '#fff', '#c55a11'], electrico: ['#7f5fb5', '#fff', '#5a3f8c'], fitting: ['#2e75b6', '#fff', '#1f4e79'], final: ['#548235', '#fff', '#385723'] };
const SEC = TALLER.map(t => t[0]), NOM = Object.fromEntries(TALLER);
/* Nombre del stock que hay detrás de cada taller */
export const STOCK = ['', 'Stock antes de Pintura', 'Stock pintado', 'Stock antes de Fitting', 'Stock antes de Testing', 'Stock terminado'];
/* Añade a los datos lo necesario para saber qué estaciones pisa cada coche */
export function contexto(D) {
  D.pt = new Map(D.puntos.map(p => [p.id, p])); D.nop = new Set(D.no.map(n => n.join('-'))); D.pl = new Map(); D.zc = new Map((D.zonas || []).map(z => [z.id, z.codigo]));
  for (const p of D.puntos) { if (!D.pl.has(p.linea_id)) D.pl.set(p.linea_id, []); D.pl.get(p.linea_id).push(p); }
  D.pasa = (c, p) => !D.nop.has(p.id + '-' + c.k);
  D.suyas = (c, s) => { const l = c.r?.[s]; return l ? (D.pl.get(l) || []).filter(p => D.pasa(c, p)) : []; };
  return D;
}
export const estado = c => [...PCX].reverse().find(k => c.c[k]) || '';
export const lugar = (c, D) => { const p = c.p && D.pt.get(c.p); if (p) return [p.zona_cod, p.linea, p.nombre].filter(Boolean).join('-'); if (c.c.PAC) return 'Entregado'; if (c.c.EXW) return 'Fuera de fábrica';
  return (c.t ? STOCK[c.t] : c.h.length ? 'Entre estaciones' : 'Sin empezar') + (c.z ? `, zona ${D.zc.get(c.z[0])}` : ''); };
export const nomTS = c => (c.pre ? c.pre + ts3(c.n) : c.e.slice(0, 6));
export const campoFecha = v => `<label>Fecha<input type="date" name="fecha" value="${v || S.D.hoy}" max="${S.D.hoy}" required></label>`;
export function registrar(c, que) { const p = que[0] === 'p' && S.D.pt.get(+que.slice(1)), h = que.slice(1); dialogo({ titulo: `${c.e} · ${p ? `${p.linea} ${p.nombre}` : h}`, cuerpo: (p?.unidad_capacidad === 'TS' || /^h(PC11|PAC|EXW)$/.test(que) ? '<p class="soft">Se registra para todo el tren.</p>' : '') + campoFecha(), boton: p ? 'Registrar' : 'Declarar', guardar: f => p ? hacer('registrar_paso', { p_coche: c.id, p_punto: p.id, p_fecha: f.fecha.value }) : hacer('registrar_hito', { p_coche: c.id, p_hito: h, p_fecha: f.fecha.value }) }); }
export function corregir(c, tipo, id, nom, fecha, tren) { dialogo({ titulo: `Corregir ${nom} de ${c.e}`, cuerpo: (tren ? '<p class="soft">Cambia en todos los coches del tren.</p>' : '') + campoFecha(fecha), boton: 'Guardar fecha', guardar: f => hacer('corregir_fecha', { p_tipo: tipo, p_id: id, p_fecha: f.fecha.value }) }); }

/* ¿Ha terminado todos los talleres de su ruta anteriores a este? */
export function listo(c, hasta) {
  const D = S.D; for (let t = hasta - 1; t > 0; t--) { const es = D.suyas(c, SEC[t - 1]); if (!es.length) continue; return c.t > t || c.t === t && (!c.p || c.p === es.at(-1).id); } return true;
}
/* Coches pintados que pueden entrar en una línea de Fitting, en su orden */
export const entrantes = l => S.D.coches.filter(c => c.l === l && c.t < 4 && !c.x && listo(c, 4));
/* A dónde puede ir un coche ahora, respetando el flujo y su ruta. El primero es el que toca */
export function destinos(c) {
  const D = S.D, p = c.p && D.pt.get(c.p), ya = new Set(c.h.map(h => h[0])), o = [], faltan = s => D.suyas(c, s).filter(q => !ya.has(q.id)), pon = q => o.push({ v: 'p' + q.id, t: `${q.linea} ${q.nombre}`, p: q });
  if (c.c.PAC || c.c.EXW) return o;
  const sigue = () => { for (let t = c.t + 1; t <= 5; t++) { const es = faltan(SEC[t - 1]); if (!es.length) continue; (t === 4 ? es.slice(0, 1) : es).forEach(pon); return; } };
  if (p) {
    const es = faltan(p.sector), det = es.filter(q => q.pos > p.pos); if (p.sector === 'fitting' && det.length) { pon(det[0]); return o; }
    det.forEach(pon); if (!det.length || p.sector === 'final') { o.push({ v: 'stock', t: STOCK[c.t] }); if (!det.length) sigue(); } if (p.sector === 'caldereria') es.filter(q => q.pos < p.pos).forEach(pon);
  } else { sigue(); if (c.t) o.push({ v: 'zona', t: c.z ? 'Otro sitio del stock' : 'Un sitio del stock' }); }
  if (c.t >= 4) o.push({ v: 'fuera', t: 'Fuera de fábrica' }); return o;
}
const porTren = (c, v) => v === 'fuera' || v[0] === 'p' && S.D.pt.get(+v.slice(1))?.unidad_capacidad === 'TS' || v === 'stock' && c.p && S.D.pt.get(c.p).sector === 'final' && S.D.pt.get(c.p).unidad_capacidad === 'TS';
/* Sitios libres de una zona para n coches seguidos */
export function libres(z, n, menos = []) { const D = S.D, oc = new Set(D.sitios.filter(s => s[0] === z.id && !menos.includes(s[2])).map(s => s[1])), N = huecos(z.rect).length, o = []; for (let i = 0; i + n <= N; i++) { let ok = true; for (let j = i; j < i + n; j++) if (oc.has(j)) ok = false; if (ok) o.push(i); } return o; }

/* Recorrido con su lead time. Los días de talleres y esperas suman siempre el total */
function recorrido(c) {
  const D = S.D, fin = c.c.EXW?.[0] || c.c.PAC?.[0] || D.fecha || D.hoy, gs = [];
  for (const [s, n] of TALLER) { const l = c.h.map(h => [D.pt.get(h[0]), h]).filter(([p, h]) => p?.sector === s && h[1]).sort((a, b) => a[1][1].localeCompare(b[1][1]) || a[0].pos - b[0].pos); if (l.length) gs.push({ s, n, l, sal: l.map(x => x[1][4]).filter(Boolean).sort().at(-1) || (c.p && D.pt.get(c.p).sector === s ? fin : l.at(-1)[1][1]) }); }
  if (!gs.length) return null; const ini = gs.map(g => g.l[0][1][1]).sort()[0], o = []; let cur = ini; const hasta = f => { if (f <= cur) return 0; const d = dias(cur, f); cur = f; return d; };
  gs.forEach((g, i) => { const e = hasta(g.l[0][1][1]); if (i) o.push({ espera: `Espera antes de ${g.n}`, d: e }); const es = g.l.map(([p, h], j) => ({ p, h, d: hasta(g.l[j + 1]?.[1][1] || g.sal) })); o.push({ ...g, es, d: es.reduce((a, x) => a + x.d, i ? 0 : e) }); });
  const ult = hasta(fin); if (ult || !c.p && !c.c.EXW) o.push({ espera: c.c.EXW ? 'Espera antes de salir de fábrica' : STOCK[c.t] || 'Espera', d: ult }); return { ini, fin: cur, o, total: dias(ini, cur) };
}
const d_ = n => `${n} d`;
export function fichaCoche(c, op = {}) {
  const D = S.D, ds = S.puede ? destinos(c) : [], p = c.p && D.pt.get(c.p), fit = p?.sector === 'fitting', corr = (t, id, n, f, tren) => S.puede ? `<button type="button" class="mini" data-c="${t}|${id}|${esc(n)}|${f || ''}|${tren ? 1 : ''}">Corregir</button>` : '<span></span>', HT = ['PC2', 'PC3', 'PC9', 'PC11', 'EXW', 'PAC'].filter(k => c.c[k]);
  const R = op.mapa ? null : recorrido(c), pcs = `<details class="lt"><summary><b>PCx</b><span></span><span>${HT.length ? estado(c) || 'EXW' : '—'}</span></summary>${HT.map(k => `<div><span>${k === 'EXW' ? 'Salida de fábrica' : k}</span><span>${dmy(c.c[k][0])}</span><span></span>${corr('hito', c.c[k][1], k, c.c[k][0], /PC11|EXW|PAC/.test(k))}</div>`).join('') || '<p class="soft">Sin PCx declarados.</p>'}</details>`;
  const camino = R ? `<div class="lt ltt"><div><b>Lead time total</b><span>${dmy(R.ini)}</span><span>${d_(R.total)}</span><span></span></div></div>${R.o.map(g => g.espera ? `<div class="lt esp"><div><span>${g.espera}</span><span></span><span>${d_(g.d)}</span><span></span></div></div>` : `<details class="lt ${g.s}"><summary><b>${g.n}</b><span>${dmy(g.l[0][1][1])}</span><span>${d_(g.d)}</span></summary>${g.es.map(({ p, h, d }) => `<div><span>${esc(p.nombre)}</span><span>${dmy(h[1])}</span><span>${d_(d)}</span>${corr('paso', h[2], p.nombre, h[1], p.unidad_capacidad === 'TS')}</div>`).join('')}</details>`).join('')}` : op.mapa ? '' : '<p class="soft">Todavía no tiene fechas en estaciones.</p>';
  const def = ds.find(x => x.v === op.destino)?.v || ds[0]?.v, en = fit ? entrantes(p.linea_id) : [], L = fit ? D.pl.get(p.linea_id) : null, E0 = L?.[0].nombre;
  const mueve = ds.length ? `<fieldset class="mover"><legend>Mover</legend><div class="tres"><label>Origen<input value="${esc(p ? `${p.linea} ${p.nombre}` : lugar(c, D))}" disabled></label><label>Destino<select name="a">${opc(ds.map(x => [x.v, x.t]), def)}</select></label>${campoFecha()}</div><div class="dos" data-zona></div>${fit ? `<label class="check"><input type="checkbox" name="linea" ${op.linea ? 'checked' : ''}>Mover toda la línea ${esc(p.linea)}</label><div data-linea></div>` : ''}<p class="avisa" hidden></p></fieldset>` : '';
  let avisado = false;
  const { d, f } = dialogo({ titulo: c.e, sub: [estado(c) || 'Sin PCx', lugar(c, D)].join(' · '), cuerpo: `${mueve}${pcs}${camino}`, boton: ds.length && 'Mover', guardar: ds.length && (async f => {
    if (f.linea?.checked) return hacer('mover_linea', { p_linea: p.linea_id, p_fecha: f.fecha.value, p_entra: +f.entra?.value || null });
    const v = f.a.value, z = +f.zona?.value || null; if (v === 'zona' && !z) throw new Error('Elige la zona.');
    if (fit && !avisado && D.coches.some(x => x !== c && x.p && D.pt.get(x.p).linea_id === p.linea_id)) { avisado = true; const q = f.querySelector('.avisa'); q.hidden = false; q.textContent = `Solo se moverá ${c.e} y quedará un hueco en ${p.nombre}. Si es lo que quieres, pulsa «Mover» otra vez. Si no, marca «Mover toda la línea ${p.linea}».`; return false; }
    return hacer('mover', { p_coche: c.id, p_fecha: f.fecha.value, p_punto: v[0] === 'p' ? +v.slice(1) : null, p_stock: v === 'stock', p_zona: z, p_hueco: z ? +f.hueco.value : null, p_fuera: v === 'fuera' });
  }) });
  d.querySelectorAll('[data-c]').forEach(b => { b.onclick = () => { const [t, id, n, x, tr] = b.dataset.c.split('|'); corregir(c, t, +id, n, x, tr); }; });
  if (!ds.length) return;
  const cj = d.querySelector('[data-zona]'), zs = (D.zonas || []).filter(z => z.stock && z.rect), n = () => porTren(c, f.a.value) ? D.trenes[c.tren] || 1 : 1, mios = D.coches.filter(x => x.tren === c.tren).map(x => x.id);
  const zona = z0 => { const v = f.a.value, ver = (v === 'stock' || v === 'zona') && zs.length && !f.linea?.checked; cj.hidden = !ver; if (!ver) { cj.innerHTML = ''; return; } const k = n(), l = zs.map(z => [z, libres(z, k, k > 1 ? mios : [c.id])]), z = l.find(([z]) => z.id === z0), si = op.sitio?.[0] === z0 ? op.sitio[1] : z?.[1][0];
    cj.innerHTML = `<label>Zona<select name="zona">${opc([['', 'Sin indicar'], ...l.filter(x => x[1].length).map(([z, h]) => [z.id, `${z.codigo} ${z.nombre} (${h.length} ${h.length === 1 ? 'libre' : 'libres'})`])], z0)}</select></label>${z ? `<label>Sitio<select name="hueco">${opc(z[1].map(i => [i, i + 1]), si)}</select></label>` : '<span></span>'}${op.elegir ? '<button type="button" data-plano>Elegir en el plano</button>' : ''}`; f.zona.onchange = () => zona(+f.zona.value); const b = cj.querySelector('[data-plano]'); if (b) b.onclick = () => { d.close(); op.elegir(c, v, k); }; };
  const linea = () => { if (!fit) return; const si = f.linea.checked, q = d.querySelector('[data-linea]'), ult = D.coches.find(x => x.p === L.at(-1).id); f.a.disabled = si; d.querySelector('.avisa').hidden = true; avisado = false;
    q.innerHTML = si ? `${en.length ? `<label>Entra en ${esc(E0)}<select name="entra">${opc([...en.map(x => [x.id, x.e]), ['', 'Ninguno, queda hueco']], en[0].id)}</select></label>` : `<p class="avisa">No hay ningún coche listo para entrar en ${esc(p.linea)}: se generará un hueco en ${esc(E0)}.</p>`}<p class="soft">Cada coche avanza una estación.${ult ? ` ${esc(ult.e)} pasa al stock antes de Testing.` : ''}</p>` : ''; zona(); };
  f.a.onchange = () => { d.querySelector('.avisa').hidden = true; avisado = false; zona(+f.zona?.value); }; if (fit) f.linea.onchange = linea; zona(op.sitio?.[0]); linea(); if (op.sitio) zona(op.sitio[0]);
}
/* Tren vendido: sus coches, cada uno con su ficha */
export async function fichaVendido(t) {
  try { const D = await rpc('datos_tabla', { p_proyectos: [t.pr], p_fecha: S.fecha || null }), cs = D.filas.filter(c => c.tren === t.id), { d } = dialogo({ titulo: t.ts, sub: `${t.x ? 'Fuera de fábrica desde' : 'Vendido'} el ${dmy(t.f)}`, cuerpo: `<div class="chips">${cs.map(c => `<button type="button" class="chip" data-x="${c.id}">${esc(c.e)}</button>`).join('')}</div><p class="soft">Pulsa un coche para ver sus fechas y su lead time.</p>` }); d.querySelectorAll('[data-x]').forEach(b => { b.onclick = () => fichaCoche(cs.find(c => c.id === +b.dataset.x)); }); } catch (e) { aviso(e.message, true); }
}
