import { $, esc } from './ui.js';
import { leer } from './datos.js';
import { S } from './actual.js';
import { COLOR, fichaCoche, fichaTren, nomTS } from './ficha.js';
import { lienzo, leerPlano, zonaSvg } from './plano.js';
let L, vista, turno = 0;
export async function pintar(nueva) {
  const t = ++turno, D = S.D, v = $('vista'), [p, zs] = await Promise.all([leerPlano(), leer('zonas')]); if (t !== turno) return;
  if (!p) { $('mandos').innerHTML = ''; v.innerHTML = '<p class="vacio">Falta la foto de la planta. Súbela en Maestro, Zona, y marca allí las zonas y las estaciones.</p>'; return; }
  if (L && !nueva && v.querySelector('.plano')) vista = L.vista(); L = lienzo(v, p); const W = L.W;
  const en = D.coches.filter(c => c.p), sin = en.filter(c => !D.pt.get(c.p).mapa), porP = new Map(); for (const c of en) { const q = D.pt.get(c.p); if (q.mapa) { if (!porP.has(q)) porP.set(q, []); porP.get(q).push(c); } }
  let o = zs.map(z => zonaSvg(z, W, en.filter(c => D.pt.get(c.p).zona_id === z.id).length)).join('');
  for (const [q, cs] of porP) { const g = q.unidad_capacidad === 'TS' ? [...new Map(cs.map(c => [c.tren, c])).values()].map(c => ['tren', c.tren, nomTS(c)]) : cs.map(c => ['coche', c.id, c.e]), [f, tx, b] = COLOR[q.sector], X = q.mapa.x * W, Y = q.mapa.y * W;
    o += `<text class="punto" x="${X}" y="${Y - 24}">${esc(q.linea + ' ' + q.nombre)}</text>` + g.map(([a, id, e], i) => `<g class="veh-m" data-mapa="${a}" data-id="${id}" transform="translate(${X - 72} ${Y - 17 + i * 38})"><rect width="144" height="34" rx="7" fill="${f}" stroke="${b}" stroke-width="2.500"/><text x="72" y="24" fill="${tx}">${esc(e)}</text></g>`).join(''); }
  L.capa(o); if (vista) L.volver(vista);
  L.alPulsar = d => d.mapa === 'coche' ? fichaCoche(D.coches.find(c => c.id === +d.id)) : d.mapa === 'tren' ? fichaTren(+d.id) : L.ver(zs.find(z => z.id === +d.id).rect);
  $('mandos').innerHTML = `${zs.filter(z => z.rect).map(z => `<button class="mini" data-zona="${z.id}" title="${esc(z.nombre)}">${esc(z.codigo)}</button>`).join('')}<span class="soft">${en.length - sin.length} de ${en.length} coches situados${sin.length ? '. Al resto le falta situar su estación en Maestro, Zona' : ''}</span><span class="sep"></span><span class="soft">Foto: ICGC</span>`;
  $('mandos').querySelectorAll('[data-zona]').forEach(b => { b.onclick = () => L.ver(zs.find(z => z.id === +b.dataset.zona).rect); });
}
