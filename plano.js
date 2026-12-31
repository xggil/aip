/* Foto de la planta con zoom y desplazamiento. Las zonas y estaciones usan ejes girados plano.angulo, y miden en tanto por uno del ancho */
import { leer, urlPlano } from './datos.js';
let guardado;
export async function leerPlano(fresco) { const p = (await leer('plano'))[0]; if (!p) return null; if (fresco || guardado?.ruta !== p.ruta) guardado = { ruta: p.ruta, url: await urlPlano(p.ruta) }; return { ...p, angulo: +p.angulo, url: guardado.url }; }
export function lienzo(el, p) {
  const W = p.ancho, H = p.alto; let k = 1, x = 0, y = 0, modo = null, min = .1; const dedos = new Map(); let mov = 0, ini, pinza, lleva;
  el.innerHTML = `<div class="plano"><div class="hoja" style="width:${W}px;height:${H}px"><img src="${p.url}" alt="Foto aérea de la planta" draggable="false" width="${W}" height="${H}"><svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><g transform="rotate(${p.angulo} ${W / 2} ${H / 2})"><g class="capa"></g><rect class="nuevo" hidden/></g></svg></div><div class="zoom"><button data-z="1.6" aria-label="Acercar">+</button><button data-z="0.625" aria-label="Alejar">−</button><button data-z="0" aria-label="Ver toda la planta">Todo</button></div></div>`;
  const c = el.firstChild, h = c.firstChild, capa = c.querySelector('.capa'), nuevo = c.querySelector('.nuevo');
  const poner = suave => { h.style.transition = suave ? 'transform .25s' : ''; const w = c.clientWidth, a = c.clientHeight; x = W * k < w ? (w - W * k) / 2 : Math.min(0, Math.max(w - W * k, x)); y = H * k < a ? (a - H * k) / 2 : Math.min(0, Math.max(a - H * k, y)); h.style.transform = `translate(${x}px,${y}px) scale(${k})`; c.classList.toggle('lejos', k < .42); asas(); };
  const asas = () => capa.querySelectorAll('[data-asa]').forEach(a => a.setAttribute('r', 7 / k));
  const zoom = (f, px, py, s) => { const n = Math.min(3, Math.max(min, k * f)); x = px - (px - x) * n / k; y = py - (py - y) * n / k; k = n; poner(s); };
  const todo = s => { min = Math.min(c.clientWidth / W, c.clientHeight / H); k = Math.max(min, Math.min(c.clientWidth / W, 1)); x = (c.clientWidth - W * k) / 2; y = (c.clientHeight - H * k) / 2; poner(s); };
  const loc = e => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const aEje = (px, py) => { const a = -p.angulo * Math.PI / 180, dx = (px - x) / k - W / 2, dy = (py - y) / k - H / 2; return [dx * Math.cos(a) - dy * Math.sin(a) + W / 2, dx * Math.sin(a) + dy * Math.cos(a) + H / 2]; };
  const aFoto = (ux, uy) => { const a = p.angulo * Math.PI / 180, dx = ux - W / 2, dy = uy - H / 2; return [dx * Math.cos(a) - dy * Math.sin(a) + W / 2, dx * Math.sin(a) + dy * Math.cos(a) + H / 2]; };
  c.addEventListener('wheel', e => { e.preventDefault(); const [a, b] = loc(e); zoom(Math.exp(-e.deltaY * (e.ctrlKey ? .012 : .0022) * (e.deltaMode ? 16 : 1)), a, b); }, { passive: false });
  c.addEventListener('dblclick', e => { if (modo || e.target.closest('.zoom')) return; zoom(2, ...loc(e), true); });
  c.addEventListener('pointerdown', e => { if (e.target.closest('.zoom') || e.button) return; c.setPointerCapture(e.pointerId); dedos.set(e.pointerId, loc(e)); mov = 0; ini = { p: loc(e), t: e.target, u: aEje(...loc(e)) }; lleva = !modo && api.arrastra && dedos.size === 1 ? e.target.closest('[data-asa],[data-mueve]') : null; if (dedos.size === 2) { if (api.arrastra) api.arrastra.cancelar?.(); const [a, b] = [...dedos.values()]; pinza = Math.hypot(a[0] - b[0], a[1] - b[1]); nuevo.setAttribute('hidden', ''); } });
  c.addEventListener('pointermove', e => { if (!dedos.has(e.pointerId)) return; const a = dedos.get(e.pointerId), n = loc(e); dedos.set(e.pointerId, n); mov += Math.hypot(n[0] - a[0], n[1] - a[1]);
    if (dedos.size === 2) { const [p1, p2] = [...dedos.values()], d = Math.hypot(p1[0] - p2[0], p1[1] - p2[1]); zoom(d / pinza, (p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2); pinza = d; return; }
    if (modo?.rect) { const u = aEje(...n), v = ini.u; nuevo.removeAttribute('hidden'); for (const [q, w] of Object.entries({ x: Math.min(u[0], v[0]), y: Math.min(u[1], v[1]), width: Math.abs(u[0] - v[0]), height: Math.abs(u[1] - v[1]) })) nuevo.setAttribute(q, w); return; }
    if (lleva) { if (mov > 5) { const u = aEje(...n); api.arrastra.mover(lleva.dataset, (u[0] - ini.u[0]) / W, (u[1] - ini.u[1]) / W, 9 / k / W); } return; }
    x += n[0] - a[0]; y += n[1] - a[1]; poner(); });
  const fin = e => { if (!dedos.has(e.pointerId)) return; dedos.delete(e.pointerId); if (e.type === 'pointercancel') { lleva = null; api.arrastra?.cancelar?.(); return nuevo.setAttribute('hidden', ''); }
    if (lleva && mov > 5) { const d = lleva.dataset; lleva = null; return api.arrastra.soltar(d); } lleva = null;
    if (modo?.rect && mov > 8 && !nuevo.hasAttribute('hidden')) { const r = ['x', 'y', 'width', 'height'].map(q => +nuevo.getAttribute(q) / W), f = modo.rect; nuevo.setAttribute('hidden', ''); if (r[2] > .004 && r[3] > .004) { api.modo(null); f({ x: r[0], y: r[1], w: r[2], h: r[3] }); } return; }
    if (mov < 6 && ini) { if (modo?.punto) { const u = aEje(...loc(e)); modo.punto(u[0] / W, u[1] / W); } else { const g = ini.t.closest?.('[data-mapa]'); if (g) api.alPulsar?.(g.dataset); } } };
  c.addEventListener('pointerup', fin); c.addEventListener('pointercancel', fin);
  c.querySelector('.zoom').onclick = e => { const z = +e.target.dataset.z; if (e.target.dataset.z == null) return; z ? zoom(z, c.clientWidth / 2, c.clientHeight / 2, true) : todo(true); };
  const ro = new ResizeObserver(() => { if (!c.isConnected) return ro.disconnect(); min = Math.min(c.clientWidth / W, c.clientHeight / H); if (k < min) todo(); else poner(); }); 
  const api = { capa: s => { capa.innerHTML = s; asas(); }, modo: m => { modo = m; c.classList.toggle('marca', !!m); }, W, H, todo,
    ver: r => { const [cx, cy] = aFoto((r.x + (r.w || 0) / 2) * W, (r.y + (r.h || 0) / 2) * W), l = Math.max(r.w || .06, r.h || .06) * W; k = Math.min(1.2, Math.max(min, Math.min(c.clientWidth, c.clientHeight * 1.5) / l * .95)); x = c.clientWidth / 2 - cx * k; y = c.clientHeight / 2 - cy * k; poner(true); },
    vista: () => ({ k, x, y }), volver: v => { if (v) { ({ k, x, y } = v); poner(); } } };
  todo(); ro.observe(c); return api;
}
export const zonaSvg = (z, W, n) => z.rect ? `<g class="zona" data-mapa="zona" data-id="${z.id}"><rect x="${z.rect.x * W}" y="${z.rect.y * W}" width="${z.rect.w * W}" height="${z.rect.h * W}"/><text x="${z.rect.x * W + 8}" y="${z.rect.y * W - 10}">${z.codigo}${n ? ` · ${n}` : ''}</text></g>` : '';

/* Sitio de cada línea y de cada estación. Todo en tanto por uno del ancho, con los ejes del plano.
   Las líneas sin rectángulo propio se reparten el hueco libre de su zona; las estaciones sin situar se reparten a lo largo de la línea */
export function geometria(zs, ls, lz, pt) {
  const lineas = new Map(), est = new Map(), orden = new Map(ls.map((l, i) => [l.id, i])), clave = (l, z) => l + '-' + z;
  for (const z of zs) { if (!z.rect) continue; const q = lz.filter(x => x.zona_id === z.id && orden.has(x.linea_id)).sort((a, b) => orden.get(a.linea_id) - orden.get(b.linea_id)), R = z.rect, hor = R.w >= R.h, a0 = hor ? R.y : R.x, g = hor ? R.h : R.w;
    for (const x of q) if (x.rect) lineas.set(clave(x.linea_id, z.id), { ...x.rect, z: z.id, l: x.linea_id });
    const auto = q.filter(x => !x.rect); if (!auto.length) continue;
    let libre = [a0, a0 + g], ini = a0, mejor = 0; for (const [a, b] of [...q.filter(x => x.rect).map(x => hor ? [x.rect.y, x.rect.y + x.rect.h] : [x.rect.x, x.rect.x + x.rect.w]).sort((a, b) => a[0] - b[0]), [a0 + g, 0]]) { if (a - ini > mejor) { mejor = a - ini; libre = [ini, a]; } ini = Math.max(ini, b); }
    if (mejor < g * .12) libre = [a0, a0 + g]; const t = (libre[1] - libre[0]) / auto.length;
    auto.forEach((x, i) => { const p = libre[0] + t * (i + .06), n = t * .88; lineas.set(clave(x.linea_id, z.id), { ...(hor ? { x: R.x + R.w * .005, w: R.w * .99, y: p, h: n } : { y: R.y + R.h * .005, h: R.h * .99, x: p, w: n }), z: z.id, l: x.linea_id, auto: true }); }); }
  for (const l of ls) {
    const zonas = [...lineas.values()].filter(r => r.l === l.id).map(r => ({ r, es: pt.filter(p => p.linea_id === l.id && p.activa && p.zona_id === r.z).sort((a, b) => a.orden - b.orden) })).filter(q => q.es.length), cab = p => p.capacidad || 1; if (!zonas.length) continue;
    /* Todas las estaciones de la línea miden lo mismo por coche que cabe */
    const U = Math.min(.036, ...zonas.map(({ r, es }) => Math.max(r.w, r.h) / es.reduce((s, p) => s + cab(p), 0))), T = Math.min(U * .36, ...zonas.map(({ r }) => Math.min(r.w, r.h) * .92));
    for (const { r, es } of zonas) { const hor = r.w >= r.h, L = hor ? r.w : r.h, n = es.reduce((s, p) => s + cab(p), 0), paso = L / n, G = hor ? r.h : r.w, puestas = [], caja = (p, x, y) => ({ x, y, w: hor ? U * .95 * cab(p) : T, h: hor ? T : U * .95 * cab(p), hor }), choca = c => puestas.some(q => Math.abs(q.x - c.x) < (q.w + c.w) / 2 * .97 && Math.abs(q.y - c.y) < (q.h + c.h) / 2 * .97);
      for (const p of es) if (p.mapa) { const c = caja(p, p.mapa.x, p.mapa.y); puestas.push(c); est.set(p.id, c); }
      let ac = 0; for (const p of es) { const m = ac + cab(p) / 2; ac += cab(p); if (p.mapa) continue; const u = l.sentido < 0 ? n - m : m, base = (hor ? r.x : r.y) + u * paso, eje = (hor ? r.y : r.x) + G / 2, filas = [0]; for (let k = 1; k * T * 1.1 <= G / 2 - T / 2 + 1e-9; k++) filas.push(k, -k);
        let ok = null, d0 = 1e9; for (const k of filas) for (let i = -2 * n; i <= 2 * n; i++) { const a = base + i * paso / 2, lim = U * cab(p) / 2, o = hor ? r.x : r.y; if (a < o + lim * .9 || a > o + L - lim * .9) continue; const b = eje + k * T * 1.1, c = hor ? caja(p, a, b) : caja(p, b, a), d = Math.abs(i * paso / 2) + Math.abs(k) * T * 2; if (d < d0 && !choca(c)) { d0 = d; ok = c; } }
        const c = { ...(ok || (hor ? caja(p, base, eje) : caja(p, eje, base))), auto: true }; puestas.push(c); est.set(p.id, c); } } }
  return { lineas, est };
}
export const lineaSvg = (r, W, cod, clase = '') => `<g class="lin ${r.auto ? 'auto' : ''} ${clase}" data-mapa="linea" data-id="${r.l}" data-z="${r.z}"><rect x="${r.x * W}" y="${r.y * W}" width="${r.w * W}" height="${r.h * W}"/><text x="${(r.w >= r.h ? r.x : r.x + r.w / 2) * W + (r.w >= r.h ? -6 : 0)}" y="${(r.w >= r.h ? r.y + r.h / 2 : r.y) * W + (r.w >= r.h ? 10 : -6)}" text-anchor="${r.w >= r.h ? 'end' : 'middle'}">${cod}</text></g>`;
/* Texto que cabe en su caja; en vertical, girado */
export function rotulo(c, W, t) { const L = (c.hor ? c.w : c.h) * W, G = (c.hor ? c.h : c.w) * W, f = Math.min(G * .62, L * .92 / Math.max(2, t.length) / .66, 26); return `<text font-size="${f.toFixed(1)}" ${c.hor ? `x="${c.x * W}" y="${c.y * W + f * .35}"` : `transform="translate(${c.x * W + f * .35} ${c.y * W}) rotate(-90)"`}>${t}</text>`; }
