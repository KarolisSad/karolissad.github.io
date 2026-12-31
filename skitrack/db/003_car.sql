-- Where a person parked. Only adds a column and one function.
alter table ski_people add column if not exists car jsonb;
create or replace function ski_car(p_code text, p_me uuid, p_lat double precision, p_lon double precision, p_name text) returns void language plpgsql security definer set search_path=public, pg_temp as $$
begin if p_lat is not null and (p_lon is null or p_lat not between -90 and 90 or p_lon not between -180 and 180) then raise exception 'wrong place'; end if;
 update ski_people set car=case when p_lat is null then null else jsonb_build_object('lat',p_lat,'lon',p_lon,'n',left(coalesce(p_name,''),60),'t',extract(epoch from now())::int) end where id=p_me and group_id=ski_gid(p_code); end $$;
create or replace function ski_my_car(p_code text, p_me uuid) returns jsonb language plpgsql stable security definer set search_path=public, pg_temp as $$
begin return (select car from ski_people where id=p_me and group_id=ski_gid(p_code)); end $$;
revoke all on function ski_car(text,uuid,double precision,double precision,text),ski_my_car(text,uuid) from public, anon, authenticated;
grant execute on function ski_car(text,uuid,double precision,double precision,text),ski_my_car(text,uuid) to anon, authenticated;
