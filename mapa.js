import { $, esc, dialogo, aviso } from './ui.js';
import { leer } from './datos.js';
import { S } from './actual.js';
import { COLOR, fichaCoche, lugar, libres, STOCK } from './ficha.js';
import { lienzo, leerPlano, zonaSvg, nombreZona, geometria, rotulo, lineaSvg, huecos, celda } from './plano.js';
import * as fil from './filtros.js';
let L, vista, turno = 0, elige = null;
export const eligiendo = () => !!elige;
/* La planta en la fecha elegida: cada coche en su estación o en el sitio del stock donde espera */
export async function pintar(nueva) {
  const t = ++turno, D = S.D, F = S.F, v = $('vista'), [p, zs, ls, lz, pt] = await Promise.all([leerPlano(), leer('zonas'), leer('lineas'), leer('linea_zonas'), leer('puntos')]); if (t !== turno) return; elige = null;
  if (!p) { $('mandos').innerHTML = ''; v.innerHTML = '<p class="vacio">Falta la foto de la planta.</p>'; return; }
  zs.sort((a, b) => a.codigo.localeCompare(b.codigo)); ls.sort((a, b) => a.sector.localeCompare(b.sector) || a.codigo.localeCompare(b.codigo));
  const usadas = new Set(D.puntos.map(q => q.linea_id)), porP = new Map(); for (const c of D.coches) if (c.p) { if (!porP.has(c.p)) porP.set(c.p, []); porP.get(c.p).push(c); } for (const l of porP.values()) l.sort((a, b) => a.tren - b.tren || a.o - b.o);
  if (L && !nueva && v.querySelector('.plano')) vista = L.vista(); v.innerHTML = '<div class="mapa"><div id="foto-m"></div><aside id="sinsitio"></aside></div>'; L = lienzo($('foto-m'), p, zs); const W = L.W, G = geometria(zs, ls, lz, pt, new Map([...porP].map(([k, l]) => [k, l.length])));
  const ve = c => fil.cumple(c, F, D) && (!F.taller || fil.enTaller(c, D) === F.taller), cod = id => ls.find(l => l.id === id)?.codigo || '', H = new Map(zs.filter(z => z.stock && z.rect).map(z => [z.id, huecos(z.rect)]));
  const vacio = (h, t = '', at = '') => `<g class="hueco" ${at}><rect x="${(h.x - h.w / 2) * W}" y="${(h.y - h.h / 2) * W}" width="${h.w * W}" height="${h.h * W}" rx="3"/>${t ? rotulo(h, W, esc(t)) : ''}</g>`;
  const coche = (c, h, s, t) => { const [f, tx, b] = COLOR[s]; return `<g class="veh-m ${ve(c) ? '' : 'apaga'}" data-mapa="coche" data-id="${c.id}" tabindex="0"><title>${esc(`${c.e} · ${t}`)}</title><rect x="${(h.x - h.w / 2) * W}" y="${(h.y - h.h / 2) * W}" width="${h.w * W}" height="${h.h * W}" rx="3" fill="${f}" stroke="${b}"/><g fill="${tx}">${rotulo(h, W, esc(c.e))}</g></g>`; };
  let o = zs.map(z => zonaSvg(z, W)).join('') + [...G.lineas.values()].filter(r => usadas.has(r.l)).map(r => lineaSvg(r, W, cod(r.l), 'tenue')).join('');
  const act = new Map(pt.map(q => [q.id, q])); 
  for (const [id, c] of G.est) { const q = act.get(id); if (!usadas.has(q.linea_id)) continue; const cs = porP.get(id) || [], N = c.cols * c.pisos, s = ls.find(l => l.id === q.linea_id).sector, cab = cs.length > N ? N - 1 : N;
    for (let i = 0; i < N; i++) { const h = celda(c, i); if (i < cs.length && i < cab) o += coche(cs[i], h, s, `${cod(q.linea_id)} ${q.nombre}`); else if (i < cs.length) o += `<g class="veh-m" data-mapa="mas" data-id="${id}"><rect x="${(h.x - h.w / 2) * W}" y="${(h.y - h.h / 2) * W}" width="${h.w * W}" height="${h.h * W}" rx="3" fill="#fff" stroke="#1c2430"/>${rotulo(h, W, `+${cs.length - cab}`)}</g>`; else if (i < q.capacidad * (q.unidad_capacidad === 'TS' ? 6 : 1) || !q.capacidad) o += vacio(h, i ? '' : q.nombre); } }
  const oc = new Map(D.sitios.map(([z, h, c]) => [z + '-' + h, c])), porId = new Map(D.coches.map(c => [c.id, c]));
  for (const [z, hs] of H) hs.forEach((h, i) => { const c = porId.get(oc.get(z + '-' + i)); o += c ? coche(c, h, fil.SEC[c.t - 1] || 'caldereria', lugar(c, D)) : vacio(h, '', oc.has(z + '-' + i) ? 'data-ocupado' : `data-sitio="${z}-${i}"`); });
  L.capa(o + zs.map(z => nombreZona(z, W)).join('')); if (vista) L.volver(vista);
  const ficha = (c, mas = {}) => fichaCoche(c, { mapa: true, elegir, ...mas });
  /* Elegir sitio del stock pulsando un hueco libre */
  const fin = () => { elige = null; v.querySelectorAll('.libre').forEach(g => { g.classList.remove('libre'); g.removeAttribute('data-mapa'); }); aviso(''); };
  function elegir(c, destino, n) { elige = { c, destino }; const mios = D.coches.filter(x => x.tren === c.tren).map(x => x.id); for (const z of zs) if (z.stock && z.rect) for (const i of libres(z, n, n > 1 ? mios : [c.id])) { const g = v.querySelector(`[data-sitio="${z.id}-${i}"]`); if (g) { g.classList.add('libre'); g.dataset.mapa = 'sitio'; } } aviso(`Pulsa en el plano el sitio libre para ${n > 1 ? 'el tren de ' : ''}${c.e}.`); L.todo(true); }
  const lista = q => { const x = D.pt.get(q), { d } = dialogo({ titulo: `${x.linea} ${x.nombre}`, cuerpo: `<div class="chips">${porP.get(q).map(c => `<button type="button" class="chip" data-x="${c.id}" style="--c:${COLOR[x.sector][2]}">${esc(c.e)}</button>`).join('')}</div>` }); d.querySelectorAll('[data-x]').forEach(b => { b.onclick = () => ficha(porId.get(+b.dataset.x)); }); };
  L.alPulsar = d => { if (d.mapa === 'sitio' && elige) { const e = elige; fin(); return ficha(e.c, { destino: e.destino, sitio: d.sitio.split('-').map(Number) }); } if (d.mapa === 'coche') { if (elige) fin(); return ficha(porId.get(+d.id)); } if (d.mapa === 'mas') return lista(+d.id); if (d.mapa === 'zona') L.ver(zs.find(z => z.id === +d.id).rect); };
  /* Coches en fábrica que no salen en el plano: esperan sin sitio anotado o su línea no tiene zona */
  const sin = D.coches.filter(c => !c.x && c.t > 0 && ve(c) && (c.p ? !G.est.has(c.p) : !c.z)), g = new Map(); for (const c of sin) { const k = c.p ? `${D.pt.get(c.p).linea}, línea sin zona` : STOCK[c.t]; if (!g.has(k)) g.set(k, []); g.get(k).push(c); }
  $('sinsitio').innerHTML = `<h3>Sin sitio en el plano (${sin.length})</h3>${sin.length ? '<p class="soft">Pulsa un coche para darle sitio.</p>' : '<p class="soft">Todos los coches están situados.</p>'}${[...g].map(([k, l]) => `<details ${l.length < 25 ? 'open' : ''}><summary>${esc(k)} (${l.length})</summary><div class="chips">${l.map(c => `<button class="chip" data-s="${c.id}" style="--c:${COLOR[fil.SEC[c.t - 1]][2]}">${esc(c.e)}</button>`).join('')}</div></details>`).join('')}`;
  $('sinsitio').onclick = e => { const b = e.target.closest('[data-s]'); if (b) { if (elige) fin(); ficha(porId.get(+b.dataset.s)); } };
  fil.poner($('mandos'), `${fil.html(F, D)}<span class="sep"></span><span class="soft">Ir a</span>${zs.filter(z => z.rect).map(z => `<button class="mini" data-zona="${z.id}" title="${esc(z.nombre)}">${esc(z.codigo)}</button>`).join('')}<span class="soft">Foto: ICGC</span>`, F, () => pintar());
  const q0 = $('mandos').onclick; $('mandos').onclick = e => { const b = e.target.closest('[data-zona]'); b ? L.ver(zs.find(z => z.id === +b.dataset.zona).rect) : q0(e); };
}
