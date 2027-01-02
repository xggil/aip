import { sb, leer, rpc } from './datos.js';
import { $, aviso, esc, ponerFestivos, dialogo, avatar, guarda, lee } from './ui.js';
import * as actual from './actual.js';
import * as maestro from './maestro.js';
import * as usuarios from './usuarios.js';
import * as simulacion from './simulacion.js';

const VISTAS = { actual, simulacion, maestro, usuarios };
let rol, vista = 'actual', correo, yo, turno = 0;

/* Deshacer: los últimos cambios de la pantalla en la que estás, del más nuevo al más antiguo. Se deshacen en orden */
async function deshacer() {
  const V = VISTAS[vista], b = $('deshacer'); b.disabled = true;
  try {
    if (!V.ultimas) return dialogo({ titulo: 'Nada que deshacer', cuerpo: '<p>La simulación solo calcula: no guarda ningún cambio.</p>' });
    const us = await V.ultimas(); if (!us.length) return dialogo({ titulo: 'Nada que deshacer', cuerpo: vista === 'actual' && $('hoy') ? '<p>Vuelve a hoy para deshacer movimientos.</p>' : '<p>No hay cambios registrados en esta pantalla.</p>' });
    const { d } = dialogo({ titulo: 'Deshacer', cuerpo: `<p class="soft">Últimos cambios, el más reciente arriba. Al marcar uno se marcan también los posteriores.</p><ol class="ultimos">${us.map((u, i) => `<li><label><input type="checkbox" data-n="${i}" ${i ? '' : 'checked'}><span>${u.lineas.map(esc).join('<br>')}<small>${esc(u.quien)}, ${new Date(u.creada).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })}</small></span></label></li>`).join('')}</ol>`, boton: 'Deshacer 1 cambio',
      guardar: async () => { const n = d.querySelectorAll('[data-n]:checked').length; let r, k = 0; try { for (; k < n; k++) r = await V.deshacer(us[k].id); } finally { if (k) await V.recargar(); } aviso(n === 1 ? r : `${n} cambios deshechos.`); } });
    const cs = [...d.querySelectorAll('[data-n]')], bot = d.querySelector('.p'); cs.forEach((c, i) => { c.onchange = () => { const n = c.checked ? i + 1 : i; cs.forEach((x, j) => { x.checked = j < n; }); bot.textContent = `Deshacer ${n} ${n === 1 ? 'cambio' : 'cambios'}`; bot.disabled = !n; }; });
  } catch (e) { aviso(e.message, true); } finally { b.disabled = false; }
}
async function mostrar(atras) {
  if (!atras) history.pushState({ v: vista, o: VISTAS[vista].opcion?.v }, '');
  aviso(''); guarda('vista', vista); const V = VISTAS[vista], t = ++turno;
  for (const v in VISTAS) { $(v).hidden = v !== vista; document.querySelector(`[data-v=${v}]`).toggleAttribute('aria-current', v === vista); }
  const op = V.OPCIONES || []; $('sub').hidden = false; if (op.length) { V.opcion.v ||= op.some(o => o[0] === lee('op-' + vista)) ? lee('op-' + vista) : op[0][0]; } $('sub').innerHTML = `<div>${op.map(([k, n]) => `<button data-op="${k}" ${k === V.opcion.v ? 'aria-current="page"' : ''}>${n}</button>`).join('')}</div>${rol === 'lector' ? '' : '<button id="deshacer" title="Deshacer el último cambio"><svg viewBox="0 0 20 20" width="19" height="19" aria-hidden="true"><path d="M7.500 4L3.500 8l4 4M4 8h8a4.500 4.500 0 0 1 0 9H8" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Deshacer</span></button>'}`;
  $('sub').querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); document.body.classList.add('cargando');
  try { if (vista === 'actual' || vista === 'maestro') ponerFestivos(await leer('festivos', {}, 'fecha')); if (t === turno) await V.abrir(rol, yo); } catch (e) { if (t === turno) aviso(e.message, true); } finally { if (t === turno) document.body.classList.remove('cargando'); }
}
const pintarYo = () => { $('yo').innerHTML = avatar(yo, 34) + `<span>${esc(`${yo.nombre} ${yo.apellido}`.trim() || 'Completa tu perfil')}</span>`; };
async function entrar(s) {
  correo = s.user.email.toLowerCase(); $('login').hidden = true;
  try { yo = (await leer('usuarios', { email: correo }, 'email'))[0]; } catch (e) { return aviso(e.message, true); }
  if (!yo) { $('sinacceso').hidden = false; return; }
  rol = yo.rol; $('menu').hidden = $('yo').hidden = false; document.querySelector('[data-v=usuarios]').hidden = rol !== 'admin'; pintarYo();
  const v = lee('vista'); vista = VISTAS[v] && (v !== 'usuarios' || rol === 'admin') ? v : 'actual'; await mostrar(); if (!yo.nombre) perfil();
}
function perfil() {
  let foto = yo.foto;
  const { d } = dialogo({ titulo: 'Mis datos', cuerpo: `<div class="perfil"><span id="pfoto">${avatar(yo, 96)}</span><div><label class="boton">Elegir foto<input type="file" id="pfile" accept="image/*" hidden></label><button type="button" id="pquita" ${foto ? '' : 'hidden'}>Quitar foto</button></div></div><div class="dos"><label>Nombre<input name="nombre" value="${esc(yo.nombre)}" maxlength="60" required></label><label>Apellido<input name="apellido" value="${esc(yo.apellido)}" maxlength="80" required></label></div><label>Correo<input value="${esc(correo)}" disabled></label>`,
    boton: 'Guardar', extra: '<button type="button" data-salir>Cerrar sesión</button>', guardar: async f => { await rpc('guardar_perfil', { p_nombre: f.nombre.value, p_apellido: f.apellido.value, p_foto: foto }); yo = { ...yo, nombre: f.nombre.value.trim(), apellido: f.apellido.value.trim(), foto }; pintarYo(); if (vista === 'usuarios') mostrar(); } });
  const ver = () => { d.querySelector('#pfoto').innerHTML = avatar({ ...yo, foto }, 96); d.querySelector('#pquita').hidden = !foto; };
  d.querySelector('#pquita').onclick = () => { foto = ''; ver(); };
  d.querySelector('#pfile').onchange = async e => { const a = e.target.files[0]; if (!a) return; try { const b = await createImageBitmap(a), l = Math.min(b.width, b.height), c = document.createElement('canvas'); c.width = c.height = 200; c.getContext('2d').drawImage(b, (b.width - l) / 2, (b.height - l) / 2, l, l, 0, 0, 200, 200); foto = c.toDataURL('image/jpeg', .85); ver(); } catch { d.querySelector('.err').textContent = 'No puedo abrir esa imagen. Prueba con un JPG o un PNG.'; } };
}
/* Instalar en el móvil */
let instalar; addEventListener('beforeinstallprompt', e => { e.preventDefault(); instalar = e; });
$('marca').onclick = async () => {
  if (matchMedia('(display-mode:standalone)').matches || navigator.standalone) { if (rol) { vista = 'actual'; mostrar(); } return; }
  if (instalar) { instalar.prompt(); instalar = null; return; }
  const ios = /iPhone|iPad/.test(navigator.userAgent) || navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent), and = /Android/.test(navigator.userAgent);
  dialogo({ titulo: 'Instalar AIP', cuerpo: `<div class="perfil"><img src="icono.svg" alt="" width="72" height="72"><div>${ios ? '<p>1. Pulsa <b>Compartir</b> en el navegador.</p><p>2. Elige <b>Añadir a pantalla de inicio</b>.</p>' : and ? '<p>Abre el menú del navegador (⋮) y pulsa <b>Instalar aplicación</b> o <b>Añadir a pantalla de inicio</b>.</p>' : `<p>Abre esta dirección en el móvil y pulsa allí el logo:</p><p><b>${esc(location.origin + location.pathname)}</b></p>`}</div></div>` });
};
const ERR = [[/Invalid login/, 'El correo o la contraseña no son correctos.'], [/already registered/, 'Ese correo ya tiene cuenta. Pulsa Entrar.'], [/not confirmed/, 'Falta confirmar el correo. Abre el enlace que te hemos enviado.'], [/at least|weak/i, 'La contraseña debe tener al menos 10 caracteres.'], [/rate|seconds/i, 'Demasiados intentos. Espera un minuto.'], [/not authorized|invalid/i, 'No se puede enviar correo a esa dirección. Avisa al administrador.'], [/different from the old/, 'La contraseña nueva tiene que ser distinta de la anterior.'], [/fetch|Load failed/i, 'Sin conexión. Comprueba tu red.']];
const errL = e => { $('lerr').textContent = (ERR.find(([r]) => r.test(e.message)) || [0, e.message])[1]; };
const vuelta = location.origin + location.pathname; let modo = 'entrar';
function modoLogin(m) {
  modo = m; const t = { entrar: ['Entrar', 'Entrar'], crear: ['Crear cuenta', 'Crear cuenta'], olvido: ['Recuperar contraseña', 'Enviar enlace'], nueva: ['Elige tu contraseña', 'Guardar contraseña'] }[m];
  $('ltit').textContent = t[0]; $('lbot').textContent = t[1]; $('lerr').textContent = $('lok').textContent = '';
  $('cmail').hidden = m === 'nueva'; $('mail').required = m !== 'nueva'; $('cpass').hidden = m === 'olvido'; $('pass').required = m !== 'olvido'; $('pass').autocomplete = m === 'entrar' ? 'current-password' : 'new-password'; $('pass').minLength = m === 'entrar' ? 1 : 10;
  $('lnota').textContent = m === 'crear' ? 'Mínimo 10 caracteres. Solo entran los correos invitados a AIP.' : m === 'nueva' ? 'Mínimo 10 caracteres.' : ''; $('lotros').hidden = m === 'nueva';
  document.querySelectorAll('[data-m]').forEach(b => { b.hidden = b.dataset.m === m; });
}
document.querySelectorAll('[data-m]').forEach(b => { b.onclick = () => modoLogin(b.dataset.m); });
$('lf').onsubmit = async e => {
  e.preventDefault(); $('lerr').textContent = $('lok').textContent = ''; $('lbot').disabled = true;
  const email = $('mail').value.trim().toLowerCase(), password = $('pass').value;
  try {
    const r = await (modo === 'crear' ? sb.auth.signUp({ email, password, options: { emailRedirectTo: vuelta } }) : modo === 'olvido' ? sb.auth.resetPasswordForEmail(email, { redirectTo: vuelta }) : modo === 'nueva' ? sb.auth.updateUser({ password }) : sb.auth.signInWithPassword({ email, password }));
    if (r.error) return errL(r.error);
    if (modo === 'olvido') $('lok').textContent = 'Si el correo tiene cuenta, recibirás un enlace para poner una contraseña nueva.';
    else if (modo === 'crear' && !r.data.session) $('lok').textContent = 'Te hemos enviado un correo. Abre el enlace para confirmar la cuenta y entrar.';
    else if (modo === 'nueva') await entrar({ user: r.data.user }); else await entrar(r.data.session);
  } catch (er) { errL(er); } finally { $('lbot').disabled = false; }
};
document.addEventListener('click', async e => { if (e.target.closest('[data-salir]')) { await sb.auth.signOut({ scope: 'local' }); location.reload(); } });
$('yo').onclick = perfil;
$('menu').onclick = e => { const b = e.target.closest('[data-v]'); if (b) { vista = b.dataset.v; mostrar(); } };
$('sub').onclick = e => { const b = e.target.closest('[data-op]'); if (e.target.closest('#deshacer')) return deshacer(); if (b) { VISTAS[vista].opcion.v = b.dataset.op; guarda('op-' + vista, b.dataset.op); mostrar(); } };
actual.preparar(); maestro.preparar(); simulacion.preparar();
/* Ir atrás se queda dentro de AIP. En Safari, deslizar de lado sobre algo que ya no se mueve más no cambia de página */
addEventListener('popstate', e => { if (!rol) return; if (!e.state?.v) { history.pushState({ v: vista, o: VISTAS[vista].opcion?.v }, ''); return; } if ($('dlg').open) $('dlg').close(); vista = e.state.v; if (e.state.o) VISTAS[vista].opcion.v = e.state.o; mostrar(true); });
document.addEventListener('wheel', e => { if (e.defaultPrevented || e.ctrlKey || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; for (let n = e.target; n instanceof Element; n = n.parentElement) { if (n.scrollWidth > n.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(n).overflowX) && (e.deltaX > 0 ? n.scrollLeft + n.clientWidth < n.scrollWidth - 1 : n.scrollLeft > 0)) return; } e.preventDefault(); }, { passive: false });

let recupera = /type=(recovery|invite)/.test(location.hash);
sb.auth.onAuthStateChange(ev => { if (ev === 'PASSWORD_RECOVERY') { recupera = true; $('login').hidden = false; modoLogin('nueva'); } });
const hash = new URLSearchParams(location.hash.slice(1)), { data: { session } } = await sb.auth.getSession();
modoLogin('entrar');
if (recupera && session) { $('login').hidden = false; modoLogin('nueva'); }
else if (session) await entrar(session);
else { $('login').hidden = false; if (hash.get('error_code')) $('lerr').textContent = 'El enlace ha caducado o ya se ha usado. Pide otro.'; }
