import { sb, leer, rpc } from './datos.js';
import { $, esc, aviso, dialogo, avatar } from './ui.js';
import { describir } from './cambios.js';
export const opcion = {};
const ROL = { admin: 'Administrador', editor: 'Editor', lector: 'Solo consulta' };
let quien = [];
export const ultimas = async () => (await rpc('ultimas_acciones', { p_ambito: 'usuarios' })).map(a => ({ ...a, lineas: describir(a) }));
export const deshacer = async id => { await rpc('deshacer_accion', { p_id: id }); return 'Cambio deshecho.'; };
export const recargar = () => abrir(...quien);
export async function abrir(rol, yo) {
  quien = [rol, yo];
  const us = (await leer('usuarios', {}, 'email')).sort((a, b) => !a.nombre - !b.nombre || a.apellido.localeCompare(b.apellido));
  $('usuarios').innerHTML = `<div class="cab"><h1>Usuarios</h1><span class="sep"></span><button class="p" id="inv">Invitar</button></div><div class="tabla alta"><table class="rej"><thead><tr><th></th><th>Nombre</th><th>Apellido</th><th>Correo</th><th>Rol</th><th></th></tr></thead><tbody>${us.map(u => `<tr><td>${avatar(u, 32)}</td><td>${esc(u.nombre) || '<span class="soft">Perfil sin completar</span>'}</td><td>${esc(u.apellido)}</td><td>${esc(u.email)}</td><td>${ROL[u.rol]}</td><td>${u.email === yo.email ? '' : `<button class="mini" data-quita="${esc(u.email)}">Quitar acceso</button>`}</td></tr>`).join('')}</tbody></table></div>`;
  const otra = () => abrir(rol, yo);
  $('inv').onclick = () => dialogo({ titulo: 'Invitar a un usuario', cuerpo: '<label>Correo<input name="email" type="email" required></label><p class="soft">Recibirá un correo con un enlace para elegir su contraseña. De momento entra con acceso de solo consulta.</p>', boton: 'Enviar invitación', guardar: async f => {
    const email = f.email.value.trim().toLowerCase(), { data, error } = await sb.functions.invoke('invitar', { body: { email, vuelta: location.origin + location.pathname } });
    let m = data?.error; if (error) { try { m = (await error.context.json()).error; } catch { m = 'No se ha podido enviar la invitación. Inténtalo más tarde.'; } } if (m) throw new Error(m);
    await otra(); aviso(data.mensaje); } });
  $('usuarios').querySelectorAll('[data-quita]').forEach(b => { b.onclick = () => dialogo({ titulo: 'Quitar acceso', cuerpo: `<p>${esc(b.dataset.quita)} dejará de poder entrar en AIP. Los movimientos que haya registrado se conservan.</p>`, boton: 'Quitar acceso', guardar: async () => { await rpc('quitar_usuario', { p_email: b.dataset.quita }); await otra(); } }); });
}
