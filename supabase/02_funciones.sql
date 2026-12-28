-- AIP · operaciones. Toda entrada de fechas reales pasa por aquí y se puede deshacer.
create function priv.hito(p_proyecto int, p_punto int) returns text language sql stable security definer set search_path = '' as
$$ select case when x.punto_id is not null then x.hito else p.hito end from public.puntos p
   left join public.puntos_proyecto x on x.punto_id = p.id and x.proyecto_id = p_proyecto where p.id = p_punto $$;
create function priv.validar_fecha(p_fecha date) returns void language plpgsql stable set search_path = '' as
$$ begin if p_fecha is null then raise exception 'Falta la fecha.'; end if;
  if p_fecha > (now() at time zone 'Europe/Madrid')::date then raise exception 'Solo se registran fechas reales: no puede ser futura.'; end if; end $$;
create function priv.operacion(p_proyecto int, p_tipo text, p_desc text, p_previos jsonb default null) returns bigint language sql security definer set search_path = '' as
$$ insert into public.operaciones(proyecto_id, tipo, descripcion, usuario, previos) values (p_proyecto, p_tipo, p_desc, lower(auth.jwt() ->> 'email'), p_previos) returning id $$;

create function public.datos_actual(p_proyecto int) returns jsonb language sql stable security invoker set search_path = '' as $$
with vend as (select s.coche_id from public.pasos s join public.puntos p on p.id = s.punto_id where p.zona = 'pac'),
 c as (select v.*, q.punto_id, q.zona from public.v_coches v left join public.v_posicion q on q.coche_id = v.id
       where v.proyecto_id = p_proyecto and not exists (select 1 from vend where coche_id = v.id)),
 sig as (select id, row_number() over (partition by linea_id order by orden) n from c where punto_id is null),
 ver as (select c.* from c left join sig on sig.id = c.id where c.punto_id is not null or sig.n <= 3)
select jsonb_build_object(
 'lineas', (select jsonb_agg(l order by l.orden) from public.lineas l where l.sector = 'fitting' and exists (select 1 from public.rutas r where r.linea_id = l.id and r.proyecto_id = p_proyecto)),
 'puntos', (select jsonb_agg(to_jsonb(v) || jsonb_build_object('hito', case when x.punto_id is not null then x.hito else v.hito end) order by v.pos)
            from public.v_puntos v left join public.puntos_proyecto x on x.punto_id = v.id and x.proyecto_id = p_proyecto),
 'coches', (select coalesce(jsonb_agg(jsonb_build_object('id', ver.id, 'e', ver.efectividad, 'tren', ver.tren_id, 'n', ver.numero, 't', ver.tipo, 'cab', ver.cabina, 'l', ver.linea_id, 'o', ver.orden, 'p', ver.punto_id, 'z', coalesce(ver.zona, 'caldereria'),
      'h', (select coalesce(jsonb_agg(jsonb_build_array(s.punto_id, s.fecha, s.calculada, s.id) order by w.pos), '[]') from public.pasos s join public.v_puntos w on w.id = s.punto_id where s.coche_id = ver.id)) order by ver.orden), '[]') from ver),
 'trenes', (select coalesce(jsonb_object_agg(tren_id, k), '{}') from (select tren_id, count(*) k from public.v_coches where proyecto_id = p_proyecto group by 1) z),
 'vendidos', (select count(distinct v.tren_id) from public.v_coches v join vend on vend.coche_id = v.id where v.proyecto_id = p_proyecto),
 'ultima', (select to_jsonb(o) from public.operaciones o where o.proyecto_id = p_proyecto and o.deshecha is null order by o.id desc limit 1),
 'hoy', (now() at time zone 'Europe/Madrid')::date)
$$;

create function public.registrar_paso(p_coche int, p_punto int, p_fecha date) returns text language plpgsql security definer set search_path = '' as $$
declare c record; a record; d record; op bigint; m date; h text; txt text; faltan int;
begin
  perform priv.exigir('admin','editor'); perform priv.validar_fecha(p_fecha);
  perform 1 from public.coches where id = p_coche for update;
  select * into c from public.v_coches where id = p_coche; if not found then raise exception 'No encuentro el coche.'; end if;
  select * into d from public.v_puntos where id = p_punto; if not found then raise exception 'No encuentro el punto de referencia.'; end if;
  if d.sector not in ('caldereria','pintura') then raise exception 'Este paso se registra moviendo la línea o por tren completo.'; end if;
  select * into a from public.v_posicion where coche_id = p_coche;
  if a.pos >= d.pos then raise exception '% ya ha pasado por ese punto.', c.efectividad; end if;
  if d.sector = 'pintura' and not exists (select 1 from public.pasos s join public.puntos p on p.id = s.punto_id where s.coche_id = p_coche and p.zona = 'blanco') then
    raise exception '% no tiene el PC2.', c.efectividad; end if;
  select max(fecha) into m from public.pasos where coche_id = p_coche;
  if p_fecha < m then raise exception 'No puede ser anterior al último paso (%).', to_char(m, 'DD/MM/YYYY'); end if;
  h := priv.hito(c.proyecto_id, p_punto);
  txt := c.efectividad || ': ' || coalesce(h, d.nombre) || ' el ' || to_char(p_fecha, 'DD/MM');
  op := priv.operacion(c.proyecto_id, 'paso', txt);
  insert into public.pasos(coche_id, punto_id, fecha, operacion_id) values (p_coche, p_punto, p_fecha, op);
  if h is not null and (select unidad_pcx from public.proyectos where id = c.proyecto_id) = 'tren' then
    select count(*) into faltan from public.coches k where k.tren_id = c.tren_id and not exists (select 1 from public.pasos s where s.coche_id = k.id and s.punto_id = p_punto);
    txt := txt || case when faltan = 0 then '. ' || h || ' del tren completo: cuenta 1' when faltan = 1 then '. Falta 1 coche para el ' || h || ' del tren' else '. Faltan ' || faltan || ' coches para el ' || h || ' del tren' end;
  end if;
  return txt || '.';
end $$;

create function public.mover_linea(p_proyecto int, p_linea int, p_fecha date, p_entra int default null) returns text language plpgsql security definer set search_path = '' as $$
declare op bigint; m date; lin text; primera record; e record; txt text; n int; pc9 text;
begin
  perform priv.exigir('admin','editor'); perform priv.validar_fecha(p_fecha);
  select codigo into lin from public.lineas where id = p_linea and sector = 'fitting' for update; if not found then raise exception 'No encuentro la línea.'; end if;
  select max(s.fecha) into m from public.pasos s join public.puntos p on p.id = s.punto_id where p.linea_id = p_linea and not s.calculada;
  if p_fecha < m then raise exception 'No puede ser anterior al último movimiento de % (%).', lin, to_char(m, 'DD/MM/YYYY'); end if;
  select null::text efectividad into e;
  select * into primera from public.puntos where linea_id = p_linea and zona = 'linea' order by orden limit 1;
  create temp table mv on commit drop as
    with q as (select v.coche_id, v.orden, v.punto_id, v.acopla, c.tren_id, c.proyecto_id, c.efectividad from public.v_posicion v join public.v_coches c on c.id = v.coche_id where v.linea_id = p_linea and v.zona = 'linea')
    select q.*, (select p.id from public.puntos p where p.linea_id = p_linea and p.orden > q.orden order by p.orden limit 1) destino from q
    where q.acopla is null or (select count(*) from q z where z.punto_id = q.punto_id) >= q.acopla
      or not exists (select 1 from public.coches k left join public.v_posicion w on w.coche_id = k.id left join public.puntos pq on pq.id = q.punto_id
                     where k.tren_id = q.tren_id and (w.pos is null or w.pos < 3000 + pq.orden));
  delete from mv where destino is null;
  if p_entra is not null then
    select c.efectividad, c.linea_id, v.zona, (select max(fecha) from public.pasos where coche_id = c.id) f into e from public.v_coches c left join public.v_posicion v on v.coche_id = c.id where c.id = p_entra;
    if e.zona is distinct from 'pintadas' then raise exception '% todavía no está pintada.', e.efectividad; end if;
    if e.linea_id is distinct from p_linea then raise exception '% no va por la línea %.', e.efectividad, lin; end if;
    if p_fecha < e.f then raise exception '% tiene el PC3 el %, posterior al movimiento.', e.efectividad, to_char(e.f, 'DD/MM/YYYY'); end if;
    if exists (select 1 from public.v_posicion v where v.punto_id = primera.id and v.coche_id not in (select coche_id from mv)) then raise exception 'La estación % sigue ocupada.', primera.nombre; end if;
  end if;
  select count(*) into n from mv; if n = 0 and p_entra is null then raise exception 'No hay ningún coche que mover en %.', lin; end if;
  txt := lin || ' movida el ' || to_char(p_fecha, 'DD/MM'); op := priv.operacion(p_proyecto, 'movimiento', txt);
  insert into public.pasos(coche_id, punto_id, fecha, operacion_id) select coche_id, destino, p_fecha, op from mv;
  if p_entra is not null then insert into public.pasos(coche_id, punto_id, fecha, operacion_id) values (p_entra, primera.id, p_fecha, op); end if;
  select string_agg(efectividad, ', ' order by efectividad) into pc9 from mv where priv.hito(proyecto_id, destino) = 'PC9';
  txt := txt || coalesce('. PC9 de ' || pc9, '') || case when p_entra is null then '. ' || primera.nombre || ' queda con hueco' else '. Entra ' || e.efectividad || ' en ' || primera.nombre end;
  update public.operaciones set descripcion = txt where id = op;
  drop table mv;
  return txt || '.';
end $$;

create function public.registrar_tren(p_tren int, p_punto int, p_fecha date) returns text language plpgsql security definer set search_path = '' as $$
declare d record; t record; op bigint; m date; txt text;
begin
  perform priv.exigir('admin','editor'); perform priv.validar_fecha(p_fecha);
  select t0.*, p.codigo || lpad(t0.numero::text, 3, '0') nom into t from public.trenes t0 join public.proyectos p on p.id = t0.proyecto_id where t0.id = p_tren for update of t0;
  select * into d from public.v_puntos where id = p_punto;
  if t.id is null or d.sector is distinct from 'final' then raise exception 'Paso no válido para un tren.'; end if;
  if exists (select 1 from public.coches k left join public.v_posicion v on v.coche_id = k.id where k.tren_id = p_tren and coalesce(v.zona, '') not in ('tras_pc9','pc11')) then
    raise exception '% todavía tiene coches sin salir de la línea.', t.nom; end if;
  if exists (select 1 from public.pasos s join public.coches k on k.id = s.coche_id where k.tren_id = p_tren and s.punto_id = p_punto) then raise exception '% ya tiene ese paso.', t.nom; end if;
  if d.zona = 'pac' and exists (select 1 from public.coches k left join public.v_posicion v on v.coche_id = k.id where k.tren_id = p_tren and v.zona is distinct from 'pc11') then
    raise exception '% no puede dar la PAC sin el PC11.', t.nom; end if;
  if d.zona not in ('exw','pac') and exists (select 1 from public.coches k join public.v_posicion v on v.coche_id = k.id where k.tren_id = p_tren and v.pos >= d.pos) then
    raise exception '% ya ha pasado por ese punto.', t.nom; end if;
  select max(s.fecha) into m from public.pasos s join public.coches k on k.id = s.coche_id join public.puntos p on p.id = s.punto_id where k.tren_id = p_tren and (p.zona <> 'exw' or d.zona = 'pac') and (d.zona <> 'exw' or p.zona = 'linea');
  if p_fecha < m then raise exception 'No puede ser anterior al último paso del tren (%).', to_char(m, 'DD/MM/YYYY'); end if;
  txt := t.nom || ': ' || d.nombre || ' el ' || to_char(p_fecha, 'DD/MM'); op := priv.operacion(t.proyecto_id, 'tren', txt);
  insert into public.pasos(coche_id, punto_id, fecha, operacion_id) select k.id, p_punto, p_fecha, op from public.coches k where k.tren_id = p_tren;
  return txt || '.';
end $$;

create function public.corregir_fecha(p_paso bigint, p_fecha date) returns text language plpgsql security definer set search_path = '' as $$
declare s record; a date; b date; op bigint; txt text;
begin
  perform priv.exigir('admin','editor'); perform priv.validar_fecha(p_fecha);
  select x.*, v.pos, v.nombre, v.zona, c.efectividad, c.proyecto_id into s from public.pasos x join public.v_puntos v on v.id = x.punto_id join public.v_coches c on c.id = x.coche_id where x.id = p_paso;
  if not found then raise exception 'No encuentro ese paso.'; end if;
  if s.zona <> 'exw' then
    select max(x.fecha) filter (where v.pos < s.pos), min(x.fecha) filter (where v.pos > s.pos) into a, b from public.pasos x join public.v_puntos v on v.id = x.punto_id where x.coche_id = s.coche_id and v.zona <> 'exw';
    if p_fecha < a or p_fecha > b then raise exception 'La fecha tiene que quedar entre el paso anterior (%) y el siguiente (%).', coalesce(to_char(a, 'DD/MM/YYYY'), 'sin fecha'), coalesce(to_char(b, 'DD/MM/YYYY'), 'sin fecha'); end if;
  end if;
  txt := s.efectividad || ': fecha de ' || s.nombre || ' corregida a ' || to_char(p_fecha, 'DD/MM/YYYY');
  op := priv.operacion(s.proyecto_id, 'correccion', txt, jsonb_build_object('paso', p_paso, 'fecha', s.fecha, 'calculada', s.calculada));
  update public.pasos set fecha = p_fecha, calculada = false where id = p_paso;
  return txt || '.';
end $$;

create function public.deshacer(p_proyecto int, p_operacion bigint) returns text language plpgsql security definer set search_path = '' as $$
declare o record;
begin
  perform priv.exigir('admin','editor');
  select * into o from public.operaciones where proyecto_id = p_proyecto and deshecha is null order by id desc limit 1 for update;
  if not found then raise exception 'No hay cambios para deshacer.'; end if;
  if o.id <> p_operacion then raise exception 'Otra persona ha hecho un cambio después. Revisa la vista y vuelve a pulsar Deshacer.'; end if;
  if o.previos is not null then update public.pasos set fecha = (o.previos ->> 'fecha')::date, calculada = (o.previos ->> 'calculada')::boolean where id = (o.previos ->> 'paso')::bigint;
  else delete from public.pasos where operacion_id = o.id; end if;
  update public.operaciones set deshecha = now(), deshecha_por = lower(auth.jwt() ->> 'email') where id = o.id;
  return 'Deshecho: ' || o.descripcion || '.';
end $$;

-- Maestros
create function public.definir_composicion(p_proyecto int, p_desde int, p_hasta int, p_tipos text[]) returns text language plpgsql security definer set search_path = '' as $$
declare t text; i int := 0; base double precision; mal text; n int;
begin
  perform priv.exigir('admin');
  if p_desde < 1 or p_hasta < p_desde or p_hasta > 999 then raise exception 'El rango de trenes no es válido.'; end if;
  if coalesce(cardinality(p_tipos), 0) = 0 then raise exception 'Indica al menos un tipo de coche.'; end if;
  if (select count(distinct x) from unnest(p_tipos) x) <> cardinality(p_tipos) then raise exception 'Hay tipos de coche repetidos.'; end if;
  select count(*) into i from public.tipos_coche where proyecto_id = p_proyecto;
  foreach t in array p_tipos loop i := i + 1;
    insert into public.tipos_coche(proyecto_id, codigo, orden) select p_proyecto, t, i where not exists (select 1 from public.tipos_coche where proyecto_id = p_proyecto and codigo = t);
  end loop;
  insert into public.trenes(proyecto_id, numero) select p_proyecto, g from generate_series(p_desde, p_hasta) g on conflict do nothing;
  select string_agg(distinct v.efectividad, ', ') into mal from public.v_coches v join public.pasos s on s.coche_id = v.id where v.proyecto_id = p_proyecto and v.numero between p_desde and p_hasta and v.tipo <> all (p_tipos);
  if mal is not null then raise exception 'No puedo quitar coches que ya tienen fechas reales: %', left(mal, 200); end if;
  delete from public.coches c using public.v_coches v where v.id = c.id and v.proyecto_id = p_proyecto and v.numero between p_desde and p_hasta and v.tipo <> all (p_tipos);
  select coalesce(max(orden), 0) into base from public.v_coches where proyecto_id = p_proyecto;
  insert into public.coches(tren_id, tipo_id, orden)
    select tr.id, k.id, base + row_number() over (order by tr.numero, array_position(p_tipos, k.codigo)) from public.trenes tr join public.tipos_coche k on k.proyecto_id = tr.proyecto_id and k.codigo = any (p_tipos)
    where tr.proyecto_id = p_proyecto and tr.numero between p_desde and p_hasta and not exists (select 1 from public.coches c where c.tren_id = tr.id and c.tipo_id = k.id);
  get diagnostics n = row_count;
  return n || ' efectividades creadas.';
end $$;

create function public.crear_proyecto(p_codigo text, p_nombre text, p_destino text, p_tipo text, p_unidad text, p_situacion text, p_trenes int, p_tipos text[]) returns int language plpgsql security definer set search_path = '' as $$
declare i int;
begin
  perform priv.exigir('admin');
  if exists (select 1 from public.proyectos where codigo = p_codigo) then raise exception 'Ya existe el proyecto %.', p_codigo; end if;
  insert into public.proyectos(codigo, nombre, destino, tipo, unidad_pcx, situacion) values (p_codigo, p_nombre, p_destino, p_tipo, p_unidad, p_situacion) returning id into i;
  if p_trenes > 0 then perform public.definir_composicion(i, 1, p_trenes, p_tipos); end if;
  return i;
end $$;

create function public.mover_orden(p_coche int, p_antes_de int) returns void language plpgsql security definer set search_path = '' as $$
declare c record; o double precision; prev double precision;
begin
  perform priv.exigir('admin');
  select * into c from public.v_coches where id = p_coche;
  if exists (select 1 from public.pasos where coche_id = p_coche) then raise exception '% ya está en producción: su orden no cambia.', c.efectividad; end if;
  if p_antes_de is null then select max(orden) + 1 into o from public.v_coches where proyecto_id = c.proyecto_id;
  else
    select orden into o from public.v_coches where id = p_antes_de and proyecto_id = c.proyecto_id; if not found then raise exception 'No encuentro el coche de referencia.'; end if;
    select max(orden) into prev from public.v_coches where proyecto_id = c.proyecto_id and orden < o and id <> p_coche;
    o := (coalesce(prev, o - 1) + o) / 2;
  end if;
  update public.coches set orden = o where id = p_coche;
end $$;

revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
revoke all on all functions in schema priv from public, anon, authenticated;
grant execute on function priv.rol() to authenticated;
