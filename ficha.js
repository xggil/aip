import { esc, dmy, dias, dialogo, opc, TALLER, ts3 } from './ui.js';
import { S, hacer } from './actual.js';
export const PCX = ['PC2', 'PC3', 'PC9', 'PC11', 'PAC'], COLOR = { caldereria: ['#c9c9c9', '#262626', '#767171'], pintura: ['#ed7d31', '#fff', '#c55a11'], electrico: ['#7f5fb5', '#fff', '#5a3f8c'], fitting: ['#2e75b6', '#fff', '#1f4e79'], final: ['#548235', '#fff', '#385723'] };
/* Añade a los datos lo necesario para saber qué estaciones pisa cada coche */
export function contexto(D) {
  D.pt = new Map(D.puntos.map(p => [p.id, p])); D.nop = new Set(D.no.map(n => n.join('-'))); D.pl = new Map();
  for (const p of D.puntos) { if (!D.pl.has(p.linea_id)) D.pl.set(p.linea_id, []); D.pl.get(p.linea_id).push(p); }
  D.pasa = (c, p) => !D.nop.has(p.id + '-' + c.k);
  D.suyas = (c, s) => { const l = c.r?.[s]; return l ? (D.pl.get(l) || []).filter(p => D.pasa(c, p)) : []; };
  return D;
}
export const estado = c => [...PCX].reverse().find(k => c.c[k]) || '';
export const lugar = (c, D) => { const p = c.p && D.pt.get(c.p); return p ? [p.zona_cod, p.linea, p.nombre].filter(Boolean).join('-') : '—'; };
export const nomTS = c => (c.pre ? c.pre + ts3(c.n) : c.e.slice(0, 6));
const TODOS = [...PCX.slice(0, 4), 'EXW', 'PAC'];
/* Lo que falta por registrar de un coche: estaciones de su ruta y PCx */
function opciones(c) {
  const D = S.D, ya = new Set(c.h.map(h => h[0])), pos = Math.max(0, ...c.h.map(h => D.pt.get(h[0])?.pos || 0)), o = [];
  for (const [s, n] of TALLER) for (const p of D.suyas(c, s)) if (!ya.has(p.id) && (s !== 'fitting' || p.pos < pos)) o.push(['p' + p.id, `${n}: ${p.nombre}`, p.pos]);
  for (const k of TODOS) if (!c.c[k]) o.push(['h' + k, k === 'EXW' ? 'Salida de fábrica (EXW)' : k, 0]);
  const pc = PCX.find(k => !c.c[k]), sig = o.find(x => x[2] > pos), def = sig && !(sig[2] > 2000 && !c.c.PC2 && c.r?.caldereria) && !(sig[2] > 3000 && !c.c.PC3 && c.r?.pintura) ? sig[0] : 'h' + pc;
  return { o, def };
}
const enviar = (c, v, f) => v[0] === 'h' ? hacer('registrar_hito', { p_coche: c.id, p_hito: v.slice(1), p_fecha: f }) : hacer('registrar_paso', { p_coche: c.id, p_punto: +v.slice(1), p_fecha: f });
export const campoFecha = v => `<label>Fecha<input type="date" name="fecha" value="${v || S.D.hoy}" max="${S.D.hoy}" required></label>`;
export function registrar(c, que) { const p = que[0] === 'p' && S.D.pt.get(+que.slice(1)); dialogo({ titulo: `${c.e} · ${p ? `${p.linea} ${p.nombre}` : que.slice(1)}`, cuerpo: (p?.unidad_capacidad === 'TS' || /^h(PC11|PAC|EXW)$/.test(que) ? '<p class="soft">Se registra para todo el tren.</p>' : '') + campoFecha(), boton: 'Registrar', guardar: f => enviar(c, que, f.fecha.value) }); }
export function corregir(c, tipo, id, nom, fecha, tren) { dialogo({ titulo: `Corregir ${nom} de ${c.e}`, cuerpo: (tren ? '<p class="soft">Cambia en todos los coches del tren.</p>' : '') + campoFecha(fecha), boton: 'Guardar fecha', guardar: f => hacer('corregir_fecha', { p_tipo: tipo, p_id: id, p_fecha: f.fecha.value }) }); }
export function fichaCoche(c) {
  const D = S.D, filas = (l, sec) => { let ant; return l.map(([n, f, t, id, tren]) => { const d = sec !== 'caldereria' && ant && f ? dias(ant, f) : null; if (f) ant = f; return `<tr><th>${esc(n)}</th><td>${dmy(f)}</td><td>${d == null || d < 0 ? '' : `(${d} d)`}</td><td>${S.puede ? `<button type="button" class="mini" data-c="${t}|${id}|${esc(n)}|${f || ''}|${tren ? 1 : ''}">Corregir</button>` : ''}</td></tr>`; }).join(''); };
  const pcx = TODOS.filter(k => c.c[k]).map(k => [k, c.c[k][0], 'hito', c.c[k][1], TODOS.indexOf(k) > 2]), { o, def } = S.puede ? opciones(c) : { o: [] };
  const grupos = TALLER.map(([s, n]) => { const l = c.h.map(h => [D.pt.get(h[0]), h]).filter(([p]) => p?.sector === s).map(([p, h]) => [p.nombre, h[1], 'paso', h[2], p.unidad_capacidad === 'TS']); return l.length ? `<details ${s === 'fitting' ? 'open' : ''}><summary>${n} <span class="soft">${l.length} ${l.length === 1 ? 'estación' : 'estaciones'}</span></summary><table class="pasos">${filas(l, s)}</table></details>` : ''; }).join('');
  const { d } = dialogo({ titulo: c.e, cuerpo: `<p class="soft">Estado: <b>${estado(c) || '—'}</b> · Ubicación: <b>${esc(lugar(c, D))}</b>${c.x ? ' · Fuera de fábrica' : ''}</p>${pcx.length ? `<table class="pasos">${filas(pcx, 'caldereria')}</table>` : ''}${grupos || '<p>Todavía no tiene fechas en estaciones.</p>'}` + (o.length ? `<div class="dos"><label>Registrar<select name="que">${opc(o, def)}</select></label>${campoFecha()}</div>` : ''),
    boton: o.length && 'Registrar', guardar: o.length && (f => enviar(c, f.que.value, f.fecha.value)) });
  d.querySelectorAll('[data-c]').forEach(b => { b.onclick = () => { const [t, id, n, f, tr] = b.dataset.c.split('|'); corregir(c, t, +id, n, f, tr); }; });
}
export function fichaTren(id) {
  const D = S.D, cs = D.coches.filter(c => c.tren === id), { d } = dialogo({ titulo: nomTS(cs[0]), cuerpo: `<table class="pasos"><tr><th>Coche</th><th>Estado</th><th>Ubicación</th></tr>${cs.map(c => `<tr><td><button type="button" class="mini" data-coche="${c.id}">${esc(c.e)}</button></td><td>${estado(c) || '—'}</td><td>${esc(lugar(c, D))}</td></tr>`).join('')}</table>${cs.length < D.trenes[id] ? `<p class="soft">${D.trenes[id] - cs.length} ${D.trenes[id] - cs.length === 1 ? 'coche' : 'coches'} todavía sin empezar.</p>` : ''}<p class="soft">Pulsa un coche para ver o registrar sus fechas.</p>` });
  d.querySelectorAll('[data-coche]').forEach(b => { b.onclick = () => fichaCoche(cs.find(c => c.id === +b.dataset.coche)); });
}
