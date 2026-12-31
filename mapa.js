import { $, esc, dialogo } from './ui.js';
import { leer } from './datos.js';
import { S } from './actual.js';
import { COLOR, fichaCoche, fichaTren, nomTS } from './ficha.js';
import { lienzo, leerPlano, zonaSvg, geometria, rotulo } from './plano.js';
let L, vista, turno = 0;
/* Los coches se dibujan dentro de su estación, en el sitio que marca Maestro, Estaciones */
export async function pintar(nueva) {
  const t = ++turno, D = S.D, v = $('vista'), [p, zs, ls, lz, pt] = await Promise.all([leerPlano(), leer('zonas'), leer('lineas'), leer('linea_zonas'), leer('puntos')]); if (t !== turno) return;
  if (!p) { $('mandos').innerHTML = ''; v.innerHTML = '<p class="vacio">Falta la foto de la planta.</p>'; return; }
  zs.sort((a, b) => a.codigo.localeCompare(b.codigo)); ls.sort((a, b) => a.sector.localeCompare(b.sector) || a.codigo.localeCompare(b.codigo));
  if (L && !nueva && v.querySelector('.plano')) vista = L.vista(); L = lienzo(v, p); const W = L.W, G = geometria(zs, ls, lz, pt);
  const en = D.coches.filter(c => c.p), porP = new Map(); let sin = 0; for (const c of en) { if (!G.est.has(c.p)) { sin++; continue; } if (!porP.has(c.p)) porP.set(c.p, []); porP.get(c.p).push(c); }
  let o = zs.map(z => zonaSvg(z, W, en.filter(c => D.pt.get(c.p).zona_id === z.id).length)).join('');
  for (const q of D.puntos) { const c = G.est.get(q.id); if (!c) continue; const cs = porP.get(q.id) || [], g = q.unidad_capacidad === 'TS' ? [...new Map(cs.map(c => [c.tren, c])).values()].map(c => ['tren', c.tren, nomTS(c)]) : cs.map(c => ['coche', c.id, c.e]), [f, tx, b] = COLOR[q.sector];
    if (!g.length) { o += `<g class="hueco"><title>${esc(q.linea + ' ' + q.nombre)}</title><rect x="${(c.x - c.w / 2) * W}" y="${(c.y - c.h / 2) * W}" width="${c.w * W}" height="${c.h * W}" rx="4"/>${rotulo(c, W, esc(/^E\d$/.test(q.nombre) ? q.nombre : q.nombre))}</g>`; continue; }
    const n = Math.max(q.capacidad || 1, Math.min(g.length, 2)), cabe = g.length > n ? [...g.slice(0, n - 1), ['mas', q.id, g.length === n ? '' : `+${g.length - n + 1}`]] : g;
    cabe.forEach(([a, id, e], i) => { const h = c.hor ? { ...c, x: c.x - c.w / 2 + c.w / n * (i + .5), w: c.w / n * .97 } : { ...c, y: c.y - c.h / 2 + c.h / n * (i + .5), h: c.h / n * .97 }; o += `<g class="veh-m" data-mapa="${a}" data-id="${id}" tabindex="0"><title>${esc(`${q.linea} ${q.nombre}`)}</title><rect x="${(h.x - h.w / 2) * W}" y="${(h.y - h.h / 2) * W}" width="${h.w * W}" height="${h.h * W}" rx="4" fill="${f}" stroke="${b}"/><g fill="${tx}">${rotulo(h, W, esc(e))}</g></g>`; }); }
  L.capa(o); if (vista) L.volver(vista);
  const lista = q => { const x = D.pt.get(q), cs = porP.get(q), tr = x.unidad_capacidad === 'TS', g = tr ? [...new Map(cs.map(c => [c.tren, c])).values()] : cs, { d } = dialogo({ titulo: `${x.linea} ${x.nombre}`, cuerpo: `<div class="chips">${g.map(c => `<button type="button" class="chip" data-x="${tr ? c.tren : c.id}" style="--c:${COLOR[x.sector][2]}">${esc(tr ? nomTS(c) : c.e)}</button>`).join('')}</div>` }); d.querySelectorAll('[data-x]').forEach(b => { b.onclick = () => tr ? fichaTren(+b.dataset.x) : fichaCoche(D.coches.find(c => c.id === +b.dataset.x)); }); };
  L.alPulsar = d => d.mapa === 'coche' ? fichaCoche(D.coches.find(c => c.id === +d.id)) : d.mapa === 'tren' ? fichaTren(+d.id) : d.mapa === 'mas' ? lista(+d.id) : L.ver(zs.find(z => z.id === +d.id).rect);
  $('mandos').innerHTML = `${zs.filter(z => z.rect).map(z => `<button class="mini" data-zona="${z.id}" title="${esc(z.nombre)}">${esc(z.codigo)}</button>`).join('')}<span class="soft">${en.length - sin} de ${en.length} coches situados${sin ? '. Al resto le falta la zona de su línea en Maestro, Líneas' : ''}</span><span class="sep"></span><span class="soft">Foto: ICGC</span>`;
  $('mandos').querySelectorAll('[data-zona]').forEach(b => { b.onclick = () => L.ver(zs.find(z => z.id === +b.dataset.zona).rect); });
}
