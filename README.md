# AIP

App web de planificación industrial. Módulos: Actual y Datos maestros.

Web estática sin compilación, publicada con GitHub Pages. Los datos están en Supabase y solo los ven los usuarios autorizados.

**En este repositorio solo hay código. No subir nunca datos, Excel ni capturas.** `config.js` lleva la clave pública, que por sí sola no da acceso a nada.

- `app.js`: entrada y menú
- `actual.js`: vista de las líneas y registro de movimientos
- `maestros.js`, `rejilla.js`: datos maestros y tabla editable común a todos ellos
- `datos.js`, `ui.js`: acceso a la base de datos y piezas comunes
- `supabase/`: esquema, funciones y permisos de la base de datos, sin datos
- `supabase-js.js`: biblioteca de Supabase, licencia MIT en `LICENSE-supabase.txt`
