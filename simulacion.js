import { rpc, leer } from './datos.js';
import { $, esc, aviso, dialogo, guarda, lee, ponerFestivos, n0, nMes, dmy } from './ui.js';
import { S, cargarProyectos, chips, alternar } from './actual.js';
import { contexto, PCX } from './ficha.js';
import { tablaFechas } from './tabla.js';
import { simular } from './sim.js';
import { elegir } from './planta.js';
/* Módulo Simulación: parte de Actual y calcula las fechas futuras con las rutas, el takt, la capacidad y el orden del Maestro. No guarda nada */
export const OPCIONES = [['ef', 'Efectividad'], ['fe', 'Fechas'], ['resumen', 'Resumen']], opcion = {};
let D = null, R = null, sel = null, turno = 0, antes = '';
const firmes = () => S.ps.filter(p => p.situacion === 'firme').map(p => p.id);
async function calcular() {
  const ids = S.ps.filter(p => sel.has(p.id)).map(p => p.id); if (!ids.length) { D = R = null; return; }
  const [d, takt, reglas, fe] = await Promise.all([rpc('datos_tabla', { p_proyectos: ids }), leer('takt', {}, 'punto_id'), leer('reglas_hito'), leer('festivos', {}, 'fecha')]);
  ponerFestivos(fe); D = contexto(d); const o = new Map(ids.map((x, i) => [x, i])); D.filas.sort((a, b) => o.get(a.pr) - o.get(b.pr)); R = simular(D, { takt, reglas });
}
export async function abrir(rol, yo, repinta) {
  const t = ++turno, v = opcion.v; if (!repinta) { await cargarProyectos(); if (!sel) { const g = lee('simula'); sel = new Set(g == null ? firmes() : g.split(',').filter(Boolean).map(Number)); } await calcular(); if (t !== turno) return; }
  const ps = S.ps.filter(p => sel.has(p.id)), ver = ps.filter(p => S.sel.has(p.id)), vis = new Set((ver.length ? ver : ps).map(p => p.id)), nueva = antes !== v || !repinta || S.salta; antes = v;
  $('simulacion').innerHTML = `<div class="cab" id="sbarra"><div class="linea1"><b class="hoy">Desde ${dmy(D?.hoy)}</b>${chips(ps)}<span class="sep"></span><button id="sproy">Proyectos que se simulan (${ps.length})</button><button id="snota">Cómo se calcula</button></div><div class="linea2" id="smandos"></div></div><div id="svista"></div>`;
  $('sproy').onclick = () => elegir('Proyectos que se simulan', [['Firmes', 'firme'], ['Previstos', 'previsto'], ['Extra', 'extra'], ['Terminados', 'terminado']].map(([n, s]) => [n, S.ps.filter(p => p.situacion === s).map(p => [p.id, p.codigo])]).filter(g => g[1].length), sel, async x => { sel = new Set(x); guarda('simula', x.join()); await abrir(rol, yo); }, 'Compiten por las mismas líneas: añadir o quitar uno cambia las fechas de los demás.');
  if (!R) { $('svista').innerHTML = '<p class="vacio">Elige al menos un proyecto para simular.</p>'; $('snota').hidden = true; return; }
  $('snota').onclick = nota;
  if (v === 'resumen') return resumen(ps, vis);
  const filas = D.filas.filter(f => vis.has(f.pr)), usadas = new Set(filas.flatMap(f => Object.values(f.r || {})));
  tablaFechas({ caja: $('svista'), mandos: $('smandos'), D: { ...D, filas, pl: new Map([...D.pl].filter(([l]) => usadas.has(l))) }, modo: v, id: 'sim', sim: R.S, puede: false, nueva });
}
function nota() {
  const est = [...R.estimadas].map(([i, n]) => [D.pt.get(i), n]), sinN = [...R.sinTakt.values()].filter(x => x == null).length; dialogo({ titulo: 'Cómo se calcula', cuerpo: `<p>Cada coche sigue su ruta desde donde está hoy. Pasa a la estación siguiente cuando ha cumplido su takt y hay hueco libre. Solo cuentan los días laborables del Calendario.</p><ul><li><b>Prioridad:</b> dentro de un proyecto, la de Maestro, Orden. Entre proyectos, el que antes está listo.</li><li><b>Takt:</b> ${R.sinTakt.size ? `faltan ${n0(R.sinTakt.size)} valores en Maestro, Takt. Se usa el tiempo real del último año${sinN ? `, y 1 día en los ${n0(sinN)} que tampoco tienen historial` : ''}.` : 'todos los valores salen de Maestro, Takt.'}</li><li><b>Capacidad:</b> ${est.length ? `en ${est.length} estaciones no está escrita. Se usa el máximo de coches que ha habido a la vez en el último año.` : 'la de Maestro, Estaciones.'} En Testing sin capacidad escrita no hay límite.</li><li><b>Fabricación externa:</b> los coches se dan por disponibles desde hoy.</li><li><b>Estaciones por TS:</b> el tren entra cuando todos sus coches están listos.</li></ul>${est.length ? `<details><summary>Capacidades estimadas</summary><p class="soft">${est.sort((a, b) => a[0].pos - b[0].pos).map(([p, n]) => `${esc(p.linea)} ${esc(p.nombre)}: ${n}`).join(' · ')}</p></details>` : ''}${R.sinRuta.length ? `<p class="falta">${n0(R.sinRuta.length)} coches tienen alguna ruta sin definir: ${esc([...new Set(R.sinRuta.map(f => f.pre))].join(', '))}.</p>` : ''}${R.sinAcabar ? `<p class="soft">${n0(R.sinAcabar)} coches no acaban en los próximos 12 años con estos datos.</p>` : ''}` });
}
/* PCx por mes: reales y simulados */
function resumen(ps, vis) {
  const M = new Map(), hoy = D.hoy.slice(0, 7), por = new Map(), ks = PCX.slice(0, 4), max = {}; for (const f of D.filas) { if (!vis.has(f.pr)) continue; const s = R.S.get(f.id); if (!por.has(f.pr)) por.set(f.pr, { n: 0, h: {} }); const P = por.get(f.pr); P.n++; for (const h of ks) { const a = f.c[h]?.[0], b = !a && s?.h[h], d = a || b; if (!d) continue; const q = P.h[h] ||= { a: 0, s: 0, fin: '' }; a ? q.a++ : q.s++; if (d > q.fin) q.fin = d; const m = d.slice(0, 7); if (!M.has(m)) M.set(m, {}); const x = M.get(m)[h] ||= [0, 0]; x[a ? 0 : 1]++; max[h] = Math.max(max[h] || 1, x[0] + x[1]); } }
  const y = +lee('sim-anyo') || +hoy.slice(0, 4) + (hoy.slice(5) === '12' ? 1 : 0), anyos = [...new Set([...M.keys()].map(m => +m.slice(0, 4)))].sort(), Y = anyos.includes(y) ? y : +hoy.slice(0, 4), ms = Array.from({ length: 12 }, (_, i) => `${Y}-${String(i + 1).padStart(2, '0')}`), tot = h => ms.reduce((s, m) => s + (M.get(m)?.[h] || [0, 0]).reduce((a, b) => a + b), 0);
  $('smandos').innerHTML = `<label>Año<select id="sanyo">${anyos.map(a => `<option ${a === Y ? 'selected' : ''}>${a}</option>`).join('')}</select></label><span class="leyenda"><i class="ac"></i>Real<i class="si"></i>Simulado</span>`; $('sanyo').onchange = e => { guarda('sim-anyo', e.target.value); resumen(ps, vis); };
  $('svista').innerHTML = `<h3>Coches por mes en ${Y}</h3><div class="tabla"><table class="resumen"><thead><tr><th>Mes</th>${ks.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${ms.map(m => `<tr class="${m === hoy ? 'ahora' : ''}"><th>${nMes(m)}</th>${ks.map(h => { const [a, b] = M.get(m)?.[h] || [0, 0]; return `<td><span class="barra"><i class="ac" style="width:${a / max[h] * 100}%"></i><i class="si" style="width:${b / max[h] * 100}%"></i></span><b>${n0(a + b) || '0'}</b></td>`; }).join('')}</tr>`).join('')}<tr class="tot"><th>Total</th>${ks.map(h => `<td><b>${n0(tot(h))}</b></td>`).join('')}</tr></tbody></table></div>
  <h3>Fin de cada proyecto</h3><div class="tabla"><table class="resumen"><thead><tr><th>Proyecto</th><th>Coches</th>${ks.map(h => `<th>${h}: hechos</th><th>Último</th>`).join('')}</tr></thead><tbody>${ps.filter(p => por.has(p.id)).map(p => { const P = por.get(p.id); return `<tr><th>${esc(p.codigo)}</th><td>${n0(P.n)}</td>${ks.map(h => { const q = P.h[h], todo = q && q.a + q.s >= P.n; return `<td>${n0(q?.a || 0)}</td><td>${q ? todo ? dmy(q.fin) : `<span class="soft" title="No todos los coches tienen este PCx en la simulación">${dmy(q.fin)} (${n0(q.a + q.s)} coches)</span>` : '—'}</td>`; }).join('')}</tr>`; }).join('')}</tbody></table></div>`;
}
export function preparar() { $('simulacion').addEventListener('click', e => { const p = e.target.closest('[data-p]'); if (!p) return; alternar(+p.dataset.p); S.salta = true; abrir(null, null, true).catch(x => aviso(x.message, true)); S.salta = false; }); }
