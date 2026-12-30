/* Foto de la planta con zoom y desplazamiento. Las zonas y estaciones usan ejes girados plano.angulo, y miden en tanto por uno del ancho */
import { leer, urlPlano } from './datos.js';
let guardado;
export async function leerPlano(fresco) { const p = (await leer('plano'))[0]; if (!p) return null; if (fresco || guardado?.ruta !== p.ruta) guardado = { ruta: p.ruta, url: await urlPlano(p.ruta) }; return { ...p, angulo: +p.angulo, url: guardado.url }; }
export function lienzo(el, p) {
  const W = p.ancho, H = p.alto; let k = 1, x = 0, y = 0, modo = null, min = .1; const dedos = new Map(); let mov = 0, ini, pinza;
  el.innerHTML = `<div class="plano"><div class="hoja" style="width:${W}px;height:${H}px"><img src="${p.url}" alt="Foto aérea de la planta" draggable="false" width="${W}" height="${H}"><svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><g transform="rotate(${p.angulo} ${W / 2} ${H / 2})"><g class="capa"></g><rect class="nuevo" hidden/></g></svg></div><div class="zoom"><button data-z="1.6" aria-label="Acercar">+</button><button data-z="0.625" aria-label="Alejar">−</button><button data-z="0" aria-label="Ver toda la planta">Todo</button></div></div>`;
  const c = el.firstChild, h = c.firstChild, capa = c.querySelector('.capa'), nuevo = c.querySelector('.nuevo');
  const poner = suave => { h.style.transition = suave ? 'transform .25s' : ''; const w = c.clientWidth, a = c.clientHeight; x = W * k < w ? (w - W * k) / 2 : Math.min(0, Math.max(w - W * k, x)); y = H * k < a ? (a - H * k) / 2 : Math.min(0, Math.max(a - H * k, y)); h.style.transform = `translate(${x}px,${y}px) scale(${k})`; c.classList.toggle('lejos', k < .42); };
  const zoom = (f, px, py, s) => { const n = Math.min(3, Math.max(min, k * f)); x = px - (px - x) * n / k; y = py - (py - y) * n / k; k = n; poner(s); };
  const todo = s => { min = Math.min(c.clientWidth / W, c.clientHeight / H); k = Math.max(min, Math.min(c.clientWidth / W, 1)); x = (c.clientWidth - W * k) / 2; y = (c.clientHeight - H * k) / 2; poner(s); };
  const loc = e => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const aEje = (px, py) => { const a = -p.angulo * Math.PI / 180, dx = (px - x) / k - W / 2, dy = (py - y) / k - H / 2; return [dx * Math.cos(a) - dy * Math.sin(a) + W / 2, dx * Math.sin(a) + dy * Math.cos(a) + H / 2]; };
  const aFoto = (ux, uy) => { const a = p.angulo * Math.PI / 180, dx = ux - W / 2, dy = uy - H / 2; return [dx * Math.cos(a) - dy * Math.sin(a) + W / 2, dx * Math.sin(a) + dy * Math.cos(a) + H / 2]; };
  c.addEventListener('wheel', e => { e.preventDefault(); const [a, b] = loc(e); zoom(Math.exp(-e.deltaY * (e.ctrlKey ? .012 : .0022) * (e.deltaMode ? 16 : 1)), a, b); }, { passive: false });
  c.addEventListener('dblclick', e => { if (modo || e.target.closest('.zoom')) return; zoom(2, ...loc(e), true); });
  c.addEventListener('pointerdown', e => { if (e.target.closest('.zoom') || e.button) return; c.setPointerCapture(e.pointerId); dedos.set(e.pointerId, loc(e)); mov = 0; ini = { p: loc(e), t: e.target, u: aEje(...loc(e)) }; if (dedos.size === 2) { const [a, b] = [...dedos.values()]; pinza = Math.hypot(a[0] - b[0], a[1] - b[1]); nuevo.setAttribute('hidden', ''); } });
  c.addEventListener('pointermove', e => { if (!dedos.has(e.pointerId)) return; const a = dedos.get(e.pointerId), n = loc(e); dedos.set(e.pointerId, n); mov += Math.hypot(n[0] - a[0], n[1] - a[1]);
    if (dedos.size === 2) { const [p1, p2] = [...dedos.values()], d = Math.hypot(p1[0] - p2[0], p1[1] - p2[1]); zoom(d / pinza, (p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2); pinza = d; return; }
    if (modo?.rect) { const u = aEje(...n), v = ini.u; nuevo.removeAttribute('hidden'); for (const [q, w] of Object.entries({ x: Math.min(u[0], v[0]), y: Math.min(u[1], v[1]), width: Math.abs(u[0] - v[0]), height: Math.abs(u[1] - v[1]) })) nuevo.setAttribute(q, w); return; }
    x += n[0] - a[0]; y += n[1] - a[1]; poner(); });
  const fin = e => { if (!dedos.has(e.pointerId)) return; dedos.delete(e.pointerId); if (e.type === 'pointercancel') return nuevo.setAttribute('hidden', '');
    if (modo?.rect && mov > 8 && !nuevo.hasAttribute('hidden')) { const r = ['x', 'y', 'width', 'height'].map(q => +nuevo.getAttribute(q) / W), f = modo.rect; nuevo.setAttribute('hidden', ''); if (r[2] > .004 && r[3] > .004) { api.modo(null); f({ x: r[0], y: r[1], w: r[2], h: r[3] }); } return; }
    if (mov < 6 && ini) { if (modo?.punto) { const u = aEje(...loc(e)); modo.punto(u[0] / W, u[1] / W); } else { const g = ini.t.closest?.('[data-mapa]'); if (g) api.alPulsar?.(g.dataset); } } };
  c.addEventListener('pointerup', fin); c.addEventListener('pointercancel', fin);
  c.querySelector('.zoom').onclick = e => { const z = +e.target.dataset.z; if (e.target.dataset.z == null) return; z ? zoom(z, c.clientWidth / 2, c.clientHeight / 2, true) : todo(true); };
  const ro = new ResizeObserver(() => { if (!c.isConnected) return ro.disconnect(); min = Math.min(c.clientWidth / W, c.clientHeight / H); if (k < min) todo(); else poner(); }); 
  const api = { capa: s => { capa.innerHTML = s; }, modo: m => { modo = m; c.classList.toggle('marca', !!m); }, W, H, todo,
    ver: r => { const [cx, cy] = aFoto((r.x + (r.w || 0) / 2) * W, (r.y + (r.h || 0) / 2) * W), l = Math.max(r.w || .06, r.h || .06) * W; k = Math.min(1.2, Math.max(min, Math.min(c.clientWidth, c.clientHeight * 1.5) / l * .95)); x = c.clientWidth / 2 - cx * k; y = c.clientHeight / 2 - cy * k; poner(true); },
    vista: () => ({ k, x, y }), volver: v => { if (v) { ({ k, x, y } = v); poner(); } } };
  todo(); ro.observe(c); return api;
}
export const zonaSvg = (z, W, n) => z.rect ? `<g class="zona" data-mapa="zona" data-id="${z.id}"><rect x="${z.rect.x * W}" y="${z.rect.y * W}" width="${z.rect.w * W}" height="${z.rect.h * W}"/><text x="${z.rect.x * W + 14}" y="${z.rect.y * W + 46}">${z.codigo}${n ? ` · ${n}` : ''}</text></g>` : '';
