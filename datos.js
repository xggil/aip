import { URL_BD, CLAVE_PUBLICA } from './config.js';
export const sb = window.supabase.createClient(URL_BD, CLAVE_PUBLICA);
const TXT = [[/duplicate key.*proyectos_codigo/, 'Ya existe un proyecto con ese código.'], [/duplicate key.*tipos_coche/, 'Ese tipo de coche ya existe en el proyecto.'], [/duplicate key.*puntos_linea/, 'Ya hay un punto con ese orden en la línea.'], [/duplicate key/, 'Ese dato ya existe.'],
  [/violates foreign key/, 'No se puede borrar: hay datos que dependen de él.'], [/violates check/, 'Algún valor no es válido. Revisa códigos y números.'], [/row-level security|permission denied/, 'No tienes permiso para hacer este cambio.'], [/Failed to fetch|NetworkError|Load failed/, 'Sin conexión con la base de datos. Comprueba tu red.'], [/JWT/, 'La sesión ha caducado. Vuelve a entrar.']];
const ok = ({ data, error }) => { if (error) throw new Error((TXT.find(([r]) => r.test(error.message)) || [0, error.message])[1]); return data; };
export const rpc = async (f, args) => ok(await sb.rpc(f, args));
/* Lee todas las filas, de mil en mil */
export async function leer(tabla, filtro = {}, orden = 'id') {
  const out = [];
  for (let i = 0; ; i += 1000) {
    let q = sb.from(tabla).select('*').match(filtro).order(orden).range(i, i + 999);
    const d = ok(await q); out.push(...d); if (d.length < 1000) return out;
  }
}
export async function urlPlano(ruta) { const { data, error } = await sb.storage.from('plano').createSignedUrl(ruta, 86400); if (error) throw new Error('No se puede abrir la foto de la planta.'); return data.signedUrl; }
export async function subirPlano(ruta, f) { const { error } = await sb.storage.from('plano').upload(ruta, f, { contentType: f.type }); if (error) throw new Error('No se ha podido subir la foto: ' + error.message); }
const uno = d => { if (!d?.length) throw new Error('No se ha guardado: no tienes permiso para hacer este cambio.'); return d; };
export const crear = async (t, fila) => uno(ok(await sb.from(t).insert(fila).select()));
export const cambiar = async (t, donde, v) => uno(ok(await sb.from(t).update(v).match(donde).select()));
export const borrar = async (t, donde) => uno(ok(await sb.from(t).delete().match(donde).select()));
