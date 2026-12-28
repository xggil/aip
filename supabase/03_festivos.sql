create table public.festivos (fecha date primary key);
comment on table public.festivos is 'Días entre semana en que la planta no trabaja';
alter table public.festivos enable row level security;
revoke all on public.festivos from anon, authenticated;
grant select, insert, delete on public.festivos to authenticated;
create policy leer on public.festivos for select to authenticated using ((select priv.rol()) is not null);
create policy crear on public.festivos for insert to authenticated with check ((select priv.rol()) = 'admin');
create policy borrar on public.festivos for delete to authenticated using ((select priv.rol()) = 'admin');
