# AIP

App web de planificación industrial. Módulos: Actual, Maestro y Usuarios.

Web estática sin compilación, publicada con GitHub Pages. Los datos están en Supabase y solo los ven los usuarios autorizados.

**En este repositorio solo hay código. No subir nunca datos, Excel ni capturas.** `config.js` lleva la clave pública, que por sí sola no da acceso a nada.

- `index.html`: página única. Al publicar cambios, subir el número `?v=` de los estilos y módulos para que el navegador no mezcle versiones
- `app.js`: entrada, menú y perfil
- `actual.js`: módulo Actual, con `tabla.js`, `visual.js`, `mapa.js` y `ficha.js` (fichas y registro de fechas)
- `maestro.js`, `rejilla.js`: módulo Maestro y tabla editable común
- `plano.js`: foto de la planta con zoom, zonas y estaciones
- `usuarios.js`: usuarios e invitaciones
- `datos.js`, `ui.js`: acceso a la base de datos y piezas comunes
- `supabase/`: esquema, funciones y permisos de la base de datos, sin datos
- `supabase-js.js`: biblioteca de Supabase, licencia MIT en `LICENSE-supabase.txt`
