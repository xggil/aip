import { sb, leer } from './datos.js';
import { $, aviso, opc, ponerFestivos } from './ui.js';
import * as actual from './actual.js';
import * as maestros from './maestros.js';

let proyectos = [], rol, vista = 'actual', correo;
const guarda = (k, v) => { try { localStorage.setItem('aip-' + k, v); } catch { } }, lee = k => { try { return localStorage.getItem('aip-' + k); } catch { return null; } };
const P = () => proyectos.find(p => p.id === +$('proyecto').value) || proyectos[0];

async function cargarProyectos(sel) {
  proyectos = await leer('proyectos'); const a = sel || $('proyecto').value || lee('proyecto') || proyectos[0]?.id;
  $('proyecto').innerHTML = opc(proyectos.map(p => [p.id, `${p.codigo} · ${p.nombre}`]), a);
}
async function mostrar() {
  aviso(''); guarda('proyecto', P()?.id); guarda('vista', vista);
  for (const v of ['actual', 'maestros']) { $(v).hidden = v !== vista; document.querySelector(`[data-v=${v}]`).toggleAttribute('aria-current', v === vista); }
  if (!P()) return; document.body.classList.add('cargando');
  try { if (vista === 'actual') { ponerFestivos((await leer('festivos', {}, 'fecha')).map(f => f.fecha)); await actual.abrir(P(), rol); } else await maestros.abrir(P(), rol, cargarProyectos); }
  catch (e) { aviso(e.message, true); } finally { document.body.classList.remove('cargando'); }
}
async function entrar(s) {
  correo = s.user.email.toLowerCase(); $('login').hidden = true; $('quien').textContent = correo;
  let u; try { u = (await leer('usuarios', { email: correo }, 'email'))[0]; } catch (e) { aviso(e.message, true); }
  $('salir').hidden = $('quien').hidden = false;
  if (!u) { $('sinacceso').hidden = false; return; }
  rol = u.rol; $('menu').hidden = false; vista = lee('vista') === 'maestros' ? 'maestros' : 'actual';
  try { await cargarProyectos(); } catch (e) { return aviso(e.message, true); }
  await mostrar();
}
const ERR = [[/Invalid login/, 'El correo o la contraseña no son correctos.'], [/already registered/, 'Ese correo ya tiene cuenta. Pulsa Entrar.'], [/not confirmed/, 'Falta confirmar el correo. Abre el enlace que te hemos enviado.'], [/at least|weak/i, 'La contraseña debe tener al menos 10 caracteres.'], [/rate|seconds/i, 'Demasiados intentos. Espera un minuto.'], [/not authorized|invalid/i, 'No se puede enviar correo a esa dirección. Avisa al administrador.'], [/different from the old/, 'La contraseña nueva tiene que ser distinta de la anterior.'], [/fetch|Load failed/i, 'Sin conexión. Comprueba tu red.']];
const errL = e => { $('lerr').textContent = (ERR.find(([r]) => r.test(e.message)) || [0, e.message])[1]; };
const vuelta = location.origin + location.pathname; let modo = 'entrar';
function modoLogin(m) {
  modo = m; const t = { entrar: ['Entrar', 'Entrar'], crear: ['Crear cuenta', 'Crear cuenta'], olvido: ['Recuperar contraseña', 'Enviar enlace'], nueva: ['Nueva contraseña', 'Guardar contraseña'] }[m];
  $('ltit').textContent = t[0]; $('lbot').textContent = t[1]; $('lerr').textContent = $('lok').textContent = '';
  $('cmail').hidden = m === 'nueva'; $('mail').required = m !== 'nueva'; $('cpass').hidden = m === 'olvido'; $('pass').required = m !== 'olvido'; $('pass').autocomplete = m === 'entrar' ? 'current-password' : 'new-password'; $('pass').minLength = m === 'entrar' ? 1 : 10;
  $('lnota').textContent = m === 'crear' ? 'Mínimo 10 caracteres. Solo entran los correos autorizados en AIP.' : m === 'nueva' ? 'Mínimo 10 caracteres.' : ''; $('lotros').hidden = m === 'nueva';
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
$('salir').onclick = async () => { await sb.auth.signOut({ scope: 'local' }); location.reload(); };
$('proyecto').onchange = mostrar;
document.querySelectorAll('[data-v]').forEach(b => { b.onclick = () => { vista = b.dataset.v; mostrar(); }; });
actual.preparar(); maestros.preparar();

let recupera = /type=recovery/.test(location.hash);
sb.auth.onAuthStateChange(ev => { if (ev === 'PASSWORD_RECOVERY') { recupera = true; $('login').hidden = false; modoLogin('nueva'); } });
const hash = new URLSearchParams(location.hash.slice(1)), { data: { session } } = await sb.auth.getSession();
modoLogin('entrar');
if (recupera && session) { $('login').hidden = false; modoLogin('nueva'); }
else if (session) await entrar(session);
else { $('login').hidden = false; if (hash.get('error_code')) $('lerr').textContent = 'El enlace ha caducado o ya se ha usado. Pide otro.'; }
