/* Foto de la planta con zoom y desplazamiento. Las zonas y estaciones usan ejes girados plano.angulo, y miden en tanto por uno del ancho */
import { leer, urlPlano } from './datos.js';
let guardado;
export async function leerPlano(fresco) { const p = (await leer('plano'))[0]; if (!p) return null; if (fresco || guardado?.ruta !== p.ruta) guardado = { ruta: p.ruta, url: await urlPlano(p.ruta) }; return { ...p, angulo: +p.angulo, url: guardado.url }; }
/* La foto se gira para que las zonas queden horizontales. La hoja es el rectángulo que contiene la foto girada, y las coordenadas son las de los ejes de las zonas */
export function lienzo(el, p, zs = []) {
  const W = p.ancho, H = p.alto, ar = Math.abs(p.angulo) * Math.PI / 180, A = W * Math.cos(ar) + H * Math.sin(ar), B = H * Math.cos(ar) + W * Math.sin(ar), ox = (W - A) / 2, oy = (H - B) / 2;
  const rs = zs.filter(z => z.rect).map(z => z.rect), m0 = rs.length ? { x: Math.min(...rs.map(r => r.x)) * W - 60, y: Math.min(...rs.map(r => r.y)) * W - 60, x2: Math.max(...rs.map(r => r.x + r.w)) * W + 60, y2: Math.max(...rs.map(r => r.y + r.h)) * W + 60 } : { x: ox, y: oy, x2: ox + A, y2: oy + B };
  let k = 1, x = 0, y = 0, modo = null, min = .1; const dedos = new Map(); let mov = 0, ini, pinza, lleva;
  el.innerHTML = `<div class="plano"><div class="hoja" style="width:${A}px;height:${B}px"><img src="${p.url}" alt="Foto aérea de la planta" draggable="false" width="${W}" height="${H}" style="left:${-ox}px;top:${-oy}px;transform:rotate(${-p.angulo}deg)"><svg viewBox="${ox} ${oy} ${A} ${B}" width="${A}" height="${B}"><g class="capa"></g><rect class="nuevo" hidden/></svg></div><div class="zoom"><button data-z="1.6" aria-label="Acercar">+</button><button data-z="0.625" aria-label="Alejar">−</button><button data-z="0" aria-label="Ver toda la planta">Todo</button></div></div>`;
  const c = el.firstChild, h = c.firstChild, capa = c.querySelector('.capa'), nuevo = c.querySelector('.nuevo');
  const cabe = () => Math.min(c.clientWidth / (m0.x2 - m0.x), c.clientHeight / (m0.y2 - m0.y));
  const poner = suave => { h.style.transition = suave ? 'transform .25s' : ''; const w = c.clientWidth, a = c.clientHeight; x = A * k < w ? (w - A * k) / 2 : Math.min(0, Math.max(w - A * k, x)); y = B * k < a ? (a - B * k) / 2 : Math.min(0, Math.max(a - B * k, y)); h.style.transform = `translate(${x}px,${y}px) scale(${k})`; c.classList.toggle('lejos', k < cabe() * 1.6); asas(); };
  const asas = () => capa.querySelectorAll('[data-asa]').forEach(a => a.setAttribute('r', 7 / k));
  const zoom = (f, px, py, s) => { entera = false; const n = Math.min(3, Math.max(min, k * f)); x = px - (px - x) * n / k; y = py - (py - y) * n / k; k = n; poner(s); };
  let entera = true; const todo = s => { entera = true; k = cabe(); min = k * .7; x = c.clientWidth / 2 - ((m0.x + m0.x2) / 2 - ox) * k; y = c.clientHeight / 2 - ((m0.y + m0.y2) / 2 - oy) * k; poner(s); };
  const loc = e => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const aEje = (px, py) => [(px - x) / k + ox, (py - y) / k + oy];
  c.addEventListener('wheel', e => { e.preventDefault(); const [a, b] = loc(e); zoom(Math.exp(-e.deltaY * (e.ctrlKey ? .012 : .0022) * (e.deltaMode ? 16 : 1)), a, b); }, { passive: false });
  c.addEventListener('dblclick', e => { if (modo || e.target.closest('.zoom')) return; zoom(2, ...loc(e), true); });
  c.addEventListener('pointerdown', e => { if (e.target.closest('.zoom') || e.button) return; c.setPointerCapture(e.pointerId); dedos.set(e.pointerId, loc(e)); mov = 0; ini = { p: loc(e), t: e.target, u: aEje(...loc(e)) }; lleva = !modo && api.arrastra && dedos.size === 1 ? e.target.closest('[data-asa],[data-mueve]') : null; if (dedos.size === 2) { if (api.arrastra) api.arrastra.cancelar?.(); const [a, b] = [...dedos.values()]; pinza = Math.hypot(a[0] - b[0], a[1] - b[1]); nuevo.setAttribute('hidden', ''); } });
  c.addEventListener('pointermove', e => { if (!dedos.has(e.pointerId)) return; const a = dedos.get(e.pointerId), n = loc(e); dedos.set(e.pointerId, n); mov += Math.hypot(n[0] - a[0], n[1] - a[1]);
    if (dedos.size === 2) { const [p1, p2] = [...dedos.values()], d = Math.hypot(p1[0] - p2[0], p1[1] - p2[1]); zoom(d / pinza, (p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2); pinza = d; return; }
    if (modo?.rect) { const u = aEje(...n), v = ini.u; nuevo.removeAttribute('hidden'); for (const [q, w] of Object.entries({ x: Math.min(u[0], v[0]), y: Math.min(u[1], v[1]), width: Math.abs(u[0] - v[0]), height: Math.abs(u[1] - v[1]) })) nuevo.setAttribute(q, w); return; }
    if (lleva) { if (mov > 5) { const u = aEje(...n); api.arrastra.mover(lleva.dataset, (u[0] - ini.u[0]) / W, (u[1] - ini.u[1]) / W, 9 / k / W); } return; }
    if (mov > 5) entera = false; x += n[0] - a[0]; y += n[1] - a[1]; poner(); });
  const fin = e => { if (!dedos.has(e.pointerId)) return; dedos.delete(e.pointerId); if (e.type === 'pointercancel') { lleva = null; api.arrastra?.cancelar?.(); return nuevo.setAttribute('hidden', ''); }
    if (lleva && mov > 5) { const d = lleva.dataset; lleva = null; return api.arrastra.soltar(d); } lleva = null;
    if (modo?.rect && mov > 8 && !nuevo.hasAttribute('hidden')) { const r = ['x', 'y', 'width', 'height'].map(q => +nuevo.getAttribute(q) / W), f = modo.rect; nuevo.setAttribute('hidden', ''); if (r[2] > .004 && r[3] > .004) { api.modo(null); f({ x: r[0], y: r[1], w: r[2], h: r[3] }); } return; }
    if (mov < 6 && ini) { if (modo?.punto) { const u = aEje(...loc(e)); modo.punto(u[0] / W, u[1] / W); } else { const g = ini.t.closest?.('[data-mapa]'); if (g) api.alPulsar?.(g.dataset); } } };
  c.addEventListener('pointerup', fin); c.addEventListener('pointercancel', fin);
  c.querySelector('.zoom').onclick = e => { const z = +e.target.dataset.z; if (e.target.dataset.z == null) return; z ? zoom(z, c.clientWidth / 2, c.clientHeight / 2, true) : todo(true); };
  const ro = new ResizeObserver(() => { if (!c.isConnected) return ro.disconnect(); min = cabe() * .7; if (entera || k < min) todo(); else poner(); }); 
  const api = { capa: s => { capa.innerHTML = s; asas(); }, modo: m => { modo = m; c.classList.toggle('marca', !!m); }, W, H, todo,
    ver: r => { entera = false; const cx = (r.x + (r.w || 0) / 2) * W - ox, cy = (r.y + (r.h || 0) / 2) * W - oy; k = Math.min(1.8, Math.max(min, Math.min(c.clientWidth / (r.w || .06), c.clientHeight / (r.h || .06)) / W * .88)); x = c.clientWidth / 2 - cx * k; y = c.clientHeight / 2 - cy * k; poner(true); },
    vista: () => entera ? null : { k, x, y }, volver: v => { if (v) { entera = false; ({ k, x, y } = v); poner(); } } };
  todo(); ro.observe(c); return api;
}
/* Nombre de la zona: dentro del rectángulo cuando se ve la planta entera, encima cuando se ven las líneas */
export const zonaSvg = (z, W, cl = '') => { if (!z.rect) return ''; const { x, y, w, h } = z.rect; return `<g class="zona ${cl}" data-mapa="zona" data-id="${z.id}"><rect x="${x * W}" y="${y * W}" width="${w * W}" height="${h * W}"/><text class="zfuera" x="${x * W + 4}" y="${y * W - 7}">${z.codigo}</text></g>`; };
/* El de dentro se dibuja al final, por encima de los coches */
export const nombreZona = (z, W) => { if (!z.rect) return ''; const { x, y, w, h } = z.rect, f = Math.min(h * W * .8, w * W / z.codigo.length / .8, 105); return `<text class="zdentro" x="${(x + w / 2) * W}" y="${(y + h / 2) * W + f * .36}" font-size="${f.toFixed(1)}">${z.codigo}</text>`; };

/* Un coche ocupa lo mismo en todo el plano. Medidas en tanto por uno del ancho */
export const LARGO = .0274, ALTO = .0056, PASO = .0282, PISO = .0061;
/* Huecos de una zona de stock: [x, y] del centro de cada coche */
export function huecos(r) {
  if (!r) return []; const hor = r.w >= r.h, L = hor ? r.w : r.h, G = hor ? r.h : r.w, n = Math.max(1, Math.floor((L + .0008) / PASO)), m = Math.max(1, Math.floor((G + .0005) / PISO)), a0 = (L - n * PASO) / 2, b0 = (G - m * PISO) / 2, o = [];
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = a0 + (i + .5) * PASO, b = b0 + (j + .5) * PISO; o.push(hor ? { x: r.x + a, y: r.y + b, w: LARGO, h: ALTO, hor } : { x: r.x + b, y: r.y + a, w: ALTO, h: LARGO, hor }); } return o;
}
/* Sitio de cada coche dentro de la caja de su estación */
export const celda = (c, i) => { const a = i % c.cols, b = Math.floor(i / c.cols), u = (a + .5 - c.cols / 2) * PASO, v = (b + .5 - c.pisos / 2) * PISO; return c.hor ? { x: c.x + u, y: c.y + v, w: LARGO, h: ALTO, hor: true } : { x: c.x + v, y: c.y + u, w: ALTO, h: LARGO, hor: false }; };
/* Sitio de cada línea y de cada estación, con los ejes del plano. Las líneas sin rectángulo propio se reparten el hueco libre de su zona según los coches que les caben.
   Las estaciones sin situar se reparten a lo largo de la línea, en los pisos que hagan falta. dentro: Map(estación → coches), para las que no tienen capacidad */
export function geometria(zs, ls, lz, pt, dentro = new Map()) {
  const lineas = new Map(), est = new Map(), orden = new Map(ls.map((l, i) => [l.id, i])), clave = (l, z) => l + '-' + z;
  const plazas = p => p.capacidad ? p.capacidad * (p.unidad_capacidad === 'TS' ? 6 : 1) : Math.max(1, dentro.get(p.id) || 0), de = (l, z) => pt.filter(p => p.linea_id === l && p.activa && p.zona_id === z).sort((a, b) => a.orden - b.orden);
  const caja = (p, L) => { const n = plazas(p), cols = p.capacidad ? Math.max(1, Math.min(n, Math.floor((L + .001) / PASO))) : 1; return { n, cols, pisos: Math.ceil(n / cols) }; }, largo = (es, L) => es.reduce((s, p) => s + caja(p, L).cols, 0) * PASO;
  /* Pisos que ocupan las estaciones de una línea, sin partir ninguna */
  const pisosDe = (es, L) => { const N = Math.max(1, Math.floor((L + .002) / PASO)); let f = 1, a = 0; for (const p of es) { const k = caja(p, L).cols; if (a + k > N && a) { f++; a = 0; } a += k; } return f; };
  for (const z of zs) { if (!z.rect) continue; const q = lz.filter(x => x.zona_id === z.id && orden.has(x.linea_id)).sort((a, b) => orden.get(a.linea_id) - orden.get(b.linea_id)), R = z.rect, hor = R.w >= R.h, a0 = hor ? R.y : R.x, g = hor ? R.h : R.w, LZ = hor ? R.w : R.h;
    for (const x of q) if (x.rect) lineas.set(clave(x.linea_id, z.id), { ...x.rect, z: z.id, l: x.linea_id });
    const auto = q.filter(x => !x.rect); if (!auto.length) continue;
    let libre = [a0, a0 + g], ini = a0, mejor = 0; for (const [a, b] of [...q.filter(x => x.rect).map(x => hor ? [x.rect.y, x.rect.y + x.rect.h] : [x.rect.x, x.rect.x + x.rect.w]).sort((a, b) => a[0] - b[0]), [a0 + g, 0]]) { if (a - ini > mejor) { mejor = a - ini; libre = [ini, a]; } ini = Math.max(ini, b); }
    if (mejor < g * .12) libre = [a0, a0 + g];
    const peso = auto.map(x => { const es = de(x.linea_id, z.id); return pisosDe(es, LZ * .996) + Math.max(0, ...es.map(p => caja(p, LZ).pisos - 1)); }), t = (libre[1] - libre[0]) / peso.reduce((a, b) => a + b, 0); let p = libre[0];
    auto.forEach((x, i) => { const n = t * peso[i]; lineas.set(clave(x.linea_id, z.id), { ...(hor ? { x: R.x + R.w * .002, w: R.w * .996, y: p + n * .03, h: n * .94 } : { y: R.y + R.h * .002, h: R.h * .996, x: p + n * .03, w: n * .94 }), z: z.id, l: x.linea_id, auto: true }); p += n; }); }
  for (const l of ls) for (const r of [...lineas.values()].filter(r => r.l === l.id)) {
    const es = de(l.id, r.z); if (!es.length) continue;
    const hor = r.w >= r.h, L = hor ? r.w : r.h, G = hor ? r.h : r.w, o = hor ? r.x : r.y, puestas = [], haz = (p, a, b) => { const k = caja(p, L), w = k.cols * PASO - PASO + LARGO, h = k.pisos * PISO - PISO + ALTO; return { ...k, hor, ...(hor ? { x: a, y: b, w, h } : { x: b, y: a, w: h, h: w }) }; }, choca = (c, t = .985) => puestas.some(q => Math.abs(q.x - c.x) < (q.w + c.w) / 2 * t && Math.abs(q.y - c.y) < (q.h + c.h) / 2 * (t - .025));
    for (const p of es) if (p.mapa) { const c = hor ? haz(p, p.mapa.x, p.mapa.y) : haz(p, p.mapa.y, p.mapa.x); if (choca(c, .9)) continue; puestas.push(c); est.set(p.id, c); }
    const T = largo(es, L), filas = pisosDe(es, L), caben = Math.max(1, Math.floor((G + .0006) / PISO)), eje = (hor ? r.y : r.x) + G / 2, sep = Math.min(Math.max(PISO, Math.min(G / filas, PISO * 1.5)), G / filas); let fila = 0, ac = 0;
    for (const p of es) { const k = caja(p, L), lar = k.cols * PASO; if (filas > 1 && ac + lar > L + .002) { fila++; ac = 0; }
      const m = filas > 1 ? ac + lar / 2 + Math.max(0, L - Math.floor(L / PASO + .03) * PASO) / 2 : (ac + lar / 2) * L / T; ac += lar; if (est.has(p.id)) continue;
      const a0 = o + (l.sentido < 0 ? L - m : m), b0 = eje + (fila - (filas - 1) / 2) * sep; let ok = null, d0 = 1e9;
      for (let j = -caben; j <= caben; j++) for (let i = -60; i <= 60; i++) { const a = a0 + i * PASO / 4, b = b0 + j * PISO / 2; if (a < o + lar / 2 - .002 || a > o + L - lar / 2 + .002 || Math.abs(b - eje) > Math.max(0, G / 2 - (k.pisos * PISO) / 2) + .0012) continue; const c = haz(p, a, b), d = Math.abs(a - a0) + Math.abs(b - b0) * 3; if (d < d0 && !choca(c)) { d0 = d; ok = c; } }
      const c = { ...(ok || haz(p, a0, b0)), auto: true }; puestas.push(c); est.set(p.id, c); } }
  return { lineas, est };
}
export const lineaSvg = (r, W, cod, clase = '') => `<g class="lin ${r.auto ? 'auto' : ''} ${clase}" data-mapa="linea" data-id="${r.l}" data-z="${r.z}"><rect x="${r.x * W}" y="${r.y * W}" width="${r.w * W}" height="${r.h * W}"/><text x="${(r.w >= r.h ? r.x : r.x + r.w / 2) * W + (r.w >= r.h ? -6 : 0)}" y="${(r.w >= r.h ? r.y + r.h / 2 : r.y) * W + (r.w >= r.h ? 10 : -6)}" text-anchor="${r.w >= r.h ? 'end' : 'middle'}">${cod}</text></g>`;
/* Texto que cabe en su caja; en vertical, girado */
export function rotulo(c, W, t) { const L = (c.hor ? c.w : c.h) * W, G = (c.hor ? c.h : c.w) * W, f = Math.min(G * .62, L * .92 / Math.max(2, t.length) / .66, 26); return `<text font-size="${f.toFixed(1)}" ${c.hor ? `x="${c.x * W}" y="${c.y * W + f * .35}"` : `transform="translate(${c.x * W + f * .35} ${c.y * W}) rotate(-90)"`}>${t}</text>`; }
