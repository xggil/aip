import { TALLER, dias, laborable, sumar } from './ui.js';
/* Motor de simulación: cada coche recorre las estaciones de su ruta. Pasa a la siguiente cuando ha cumplido su takt y hay hueco.
   Dentro de Calderería, Pintura, Taller eléctrico y Fitting, el coche ocupa su estación hasta que puede avanzar; entre talleres y en Testing espera fuera.
   El tiempo va en días laborables desde hoy, con decimales. */
const mediana = a => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length ? s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2 : null; };
const CIERRA = { caldereria: 'PC2', pintura: 'PC3', fitting: 'PC9', final: 'PC11' };
/* Días reales por estación y tipo de coche del último año */
export function historico(D) {
  const m = new Map(), usos = new Map(), pon = (k, d) => { if (!m.has(k)) m.set(k, []); m.get(k).push(d); }, desde = sumar(D.hoy, -365);
  for (const f of D.filas) { const h = f.h.map(x => [D.pt.get(x[0]), x[1], x[3]]).filter(x => x[0] && x[1]).sort((a, b) => a[0].pos - b[0].pos);
    h.forEach(([p, a, est], i) => {       const s = h[i + 1], b = s && s[0].sector === p.sector ? !s[2] && s[1] : f.c[CIERRA[p.sector]]?.[0]; if (a >= desde && b && b > a) { const k = p.sector + p.nombre; if (!usos.has(k)) usos.set(k, new Map()); const u = usos.get(k); if (!u.has(p.linea_id)) u.set(p.linea_id, []); u.get(p.linea_id).push([a, 1], [b, -1]); }
      if (est || !b || b < a) return; const d = dias(a, b), viejo = a < desde ? 'v' : ''; if (d > 250) return;
      for (const k of [p.id + '-' + f.k, 'p' + p.id, p.sector + p.nombre + '-' + f.k, p.sector + p.nombre]) pon(viejo + k, Math.max(d, .5)); }); }
  const dur = (p, k) => { for (const q of [p.id + '-' + k, 'p' + p.id, p.sector + p.nombre + '-' + k, p.sector + p.nombre]) for (const v of ['', 'v']) { const a = m.get(v + q); if (a?.length >= 2) return mediana(a); } return null; };
  /* Sin capacidad escrita en Estaciones: los coches que ha habido a la vez en el último año. En Testing, sin límite */
  const cap = p => { if (p.sector === 'final') return 999; const u = usos.get(p.sector + p.nombre), l = u?.get(p.linea_id) || (u && [...u.values()][0]); if (!l) return 1; let n = 0, mx = 1; for (const [, d] of l.sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1])) { n += d; mx = Math.max(mx, n); } return mx; };
  return { dur, cap };
}
export function simular(D, { takt, reglas, max = 3200 }) {
  const H = historico(D), cal = []; for (let f = D.hoy; cal.length <= max; f = sumar(f, 1)) if (laborable(f)) cal.push(f);
  const fecha = t => cal[Math.min(max, Math.max(0, Math.floor(t + 1e-6)))], tk = new Map(takt.map(x => [x.punto_id + '-' + x.tipo_id, +x.dias])), sinTakt = new Map(), estimadas = new Map(), sinRuta = [];
  const dur = (p, k) => { const v = tk.get(p.id + '-' + k); if (v) return v; const h = H.dur(p, k); sinTakt.set(p.id + '-' + k, h); return h ?? 1; };
  const regla = new Map(); for (const r of reglas) { const p = D.pt.get(r.punto_id); if (!p) continue; const k = r.proyecto_id + p.sector + p.nombre + r.momento; if (!regla.has(k)) regla.set(k, []); regla.get(k).push(r); }
  const porH = new Map(); for (const r of reglas) { const k = r.proyecto_id + r.hito; if (!porH.has(k)) porH.set(k, []); porH.get(k).push(r); }
  const vale = (r, n) => r.ts_desde <= n && !porH.get(r.proyecto_id + r.hito).some(q => q.ts_desde > r.ts_desde && q.ts_desde <= n);
  const E = new Map(), estacion = p => { if (!E.has(p.id)) { const cap = p.capacidad || H.cap(p); if (!p.capacidad && cap < 999) estimadas.set(p.id, cap); E.set(p.id, { p, cap, dentro: 0, libre: [], cola: [], ts: p.unidad_capacidad === 'TS' }); } return E.get(p.id); };
  const S = new Map(), coches = [], ocupan = new Map();
  D.filas.forEach((f, orden) => {
    if (f.c.PAC || f.c.PC11 || f.c.EXW) return; const ruta = []; let falta = false; for (const [s] of TALLER) { if (f.r?.[s] === undefined) falta = true; else ruta.push(...D.suyas(f, s)); } if (!ruta.length || falta) { sinRuta.push(f); if (!ruta.length) return; }
    const aqui = f.p && D.pt.get(f.p), hecho = f.c.PC9 && aqui?.sector !== 'fitting' ? 5000 : f.c.PC3 && (aqui?.pos || 0) < 3000 ? 3000 : f.c.PC2 && (aqui?.pos || 0) < 2000 ? 2000 : 0, c = { f, orden, ruta, s: { p: new Map(), h: {} } }; S.set(f.id, c.s); coches.push(c);
    let i = aqui ? ruta.findIndex(p => p.id === aqui.id) : -1;
    if (i >= 0) { const e = estacion(aqui), a = f.h.find(h => h[0] === aqui.id)?.[1]; c.i = i; c.t = Math.max(0, dur(aqui, f.k) - (a ? dias(a, D.hoy) : 0)); const u = e.ts ? 'T' + f.tren : f.id; if (!ocupan.has(e)) ocupan.set(e, new Map()); ocupan.get(e).set(u, Math.max(ocupan.get(e).get(u) || 0, c.t)); c.dentro = e; }
    else { const u = Math.max(f.u || 0, hecho - 1); i = ruta.findIndex(p => p.pos > u); if (i < 0) { c.i = ruta.length - 1; c.t = 0; } else { c.i = i - 1; c.t = 0; } } });
  for (const c of coches) c.ruta.forEach(estacion);
  const da = (c, p, mom, t) => { for (const r of regla.get(c.f.pr + p.sector + p.nombre + mom) || []) if (!c.f.c[r.hito] && !c.s.h[r.hito] && vale(r, c.f.n)) c.s.h[r.hito] = fecha(t); };
  const bloquea = (a, b) => b && a.sector === b.sector && a.sector !== 'final';
  /* Deja al coche en la cola de su estación siguiente. Si no bloquea, libera ya la suya cuando acabe */
  const seguir = (c, ini) => { const a = c.ruta[c.i], b = c.ruta[c.i + 1]; if (!bloquea(a || {}, b)) { if (a && c.dentro) { da(c, a, 'salida', c.t); if (!c.dentro.ts && !c.dentro.infinita && !ini) c.dentro.libre.push(c.t); } c.dentro = null; } if (b) estacion(b).cola.push(c); };
  for (const e of E.values()) { const o = ocupan.get(e); e.dentro = o?.size || 0; let huecos = e.cap - e.dentro; if (e.cap > 900) { e.infinita = true; e.libre.push(0); continue; } for (; huecos > 0; huecos--) e.libre.push(0); e.sobra = Math.max(0, -huecos); }
  /* Los que hoy no bloquean dejan su hueco al acabar; si hoy hay más coches que sitio, los primeros en salir no dejan hueco */
  for (const [e, o] of ocupan) { if (e.infinita) continue; const u = [...o].filter(([k]) => e.ts || coches.some(c => c.f.id === k && !bloquea(e.p, c.ruta[c.i + 1]))).sort((a, b) => a[1] - b[1]); for (const [, t] of u) if (e.sobra > 0) e.sobra--; else e.libre.push(t); }
  for (const c of coches) seguir(c, true);
  const antes = (a, b) => a.f.pr === b.f.pr ? a.orden - b.orden : a.t - b.t || a.orden - b.orden, lista = [...E.values()].sort((a, b) => b.p.pos - a.p.pos), porTren = new Map(); for (const c of coches) { if (!porTren.has(c.f.tren)) porTren.set(c.f.tren, []); porTren.get(c.f.tren).push(c); }
  const entra = (c, e, t, u) => { const a = c.ruta[c.i]; if (c.dentro) { da(c, a, 'salida', t); if (c.dentro.sobra > 0) c.dentro.sobra--; else if (!c.dentro.infinita) c.dentro.libre.push(t); } c.i++; c.dentro = e; c.s.p.set(e.p.id, fecha(t)); da(c, e.p, 'entrada', t); c.t = t + u; };
  let vivos = lista.some(e => e.cola.length);
  for (let d = 0; d < max && vivos; d++) {
    for (let cambia = true; cambia;) { cambia = false;
      for (const e of lista) while (e.cola.length && e.libre.length) {
        let k = 0; for (let i = 1; i < e.libre.length; i++) if (e.libre[i] < e.libre[k]) k = i; if (e.libre[k] >= d + 1) break; const hueco = e.libre[k];
        if (e.ts) { let mejor = null; const vistos = new Set(); for (const c of e.cola) { if (vistos.has(c.f.tren)) continue; vistos.add(c.f.tren); const q = porTren.get(c.f.tren).filter(x => x.i < x.ruta.findIndex(p => p.id === e.p.id)); if (q.some(x => x.ruta[x.i + 1]?.id !== e.p.id || x.t >= d + 1)) continue; if (!mejor || antes(q[0], mejor[0]) < 0) mejor = q; }
          if (!mejor) break; if (!e.infinita) e.libre.splice(k, 1); const t = Math.max(hueco, ...mejor.map(x => x.t)), u = Math.max(...mejor.map(x => dur(e.p, x.f.k))); e.cola = e.cola.filter(c => !mejor.includes(c)); for (const c of mejor) { entra(c, e, t, u); seguir(c); } if (!e.infinita) e.libre.push(t + u); }
        else { let m = -1; e.cola.forEach((c, i) => { if (c.t < d + 1 && (m < 0 || antes(c, e.cola[m]) < 0)) m = i; }); if (m < 0) break; const c = e.cola.splice(m, 1)[0]; if (!e.infinita) e.libre.splice(k, 1); entra(c, e, Math.max(hueco, c.t), dur(e.p, c.f.k)); seguir(c); }
        cambia = true; } }
    if (d % 20 === 0) vivos = lista.some(e => e.cola.length);
  }
  return { S, sinTakt, estimadas, sinRuta, sinAcabar: coches.filter(c => c.i < c.ruta.length - 1).length, n: coches.length };
}
