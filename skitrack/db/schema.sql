-- SkiTrack group: people sign in with a name only, inside a group that needs its code.
-- Tables are closed to the public. The page can only use the functions below, and each one checks the code.
create table ski_groups(id uuid primary key default gen_random_uuid(), code text unique not null check(length(code)>=10), name text not null, created_at timestamptz not null default now());
create table ski_people(id uuid primary key default gen_random_uuid(), group_id uuid not null references ski_groups on delete cascade, name text not null check(length(name) between 1 and 30), key text not null,
 color int not null default 0, zone text, share boolean not null default false, lat double precision, lon double precision, alt real, speed real, acc real, at int, created_at timestamptz not null default now(), unique(group_id,key));
create table ski_points(person_id uuid not null references ski_people on delete cascade, t int not null, lat double precision not null, lon double precision not null, alt real, speed real, acc real, primary key(person_id,t));
alter table ski_groups enable row level security; alter table ski_people enable row level security; alter table ski_points enable row level security;
revoke all on ski_groups, ski_people, ski_points from anon, authenticated;

create function ski_gid(p_code text) returns uuid language plpgsql stable security definer set search_path=public, pg_temp as $$
declare g uuid; begin select id into g from ski_groups where code=upper(trim(p_code)); if g is null then raise exception 'wrong group code' using errcode='P0001'; end if; return g; end $$;

create function ski_state(p_code text) returns jsonb language plpgsql stable security definer set search_path=public, pg_temp as $$
declare g uuid:=ski_gid(p_code); begin return jsonb_build_object('group',(select name from ski_groups where id=g),'now',extract(epoch from now())::int,
 'people',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'color',color,'zone',zone,'share',share,'lat',lat,'lon',lon,'alt',alt,'speed',speed,'acc',acc,'at',at) order by created_at),'[]') from ski_people where group_id=g)); end $$;

create function ski_join(p_code text, p_name text) returns uuid language plpgsql security definer set search_path=public, pg_temp as $$
declare g uuid:=ski_gid(p_code); n text:=regexp_replace(trim(coalesce(p_name,'')),'\s+',' ','g'); r uuid; begin
 if length(n) not between 1 and 30 then raise exception 'name must be 1 to 30 letters'; end if;
 select id into r from ski_people where group_id=g and key=lower(n); if r is not null then return r; end if;
 if (select count(*) from ski_people where group_id=g)>=40 then raise exception 'group is full'; end if;
 insert into ski_people(group_id,name,key,color) values(g,n,lower(n),(select count(*) from ski_people where group_id=g)::int) on conflict(group_id,key) do update set key=excluded.key returning id into r; return r; end $$;

create function ski_sync(p_code text, p_me uuid, p_points jsonb default '[]', p_zone text default null, p_share boolean default null) returns jsonb language plpgsql security definer set search_path=public, pg_temp as $$
declare g uuid:=ski_gid(p_code); lim int:=extract(epoch from now())::int; begin
 if not exists(select 1 from ski_people where id=p_me and group_id=g) then raise exception 'unknown person'; end if;
 if jsonb_typeof(p_points)<>'array' or jsonb_array_length(p_points)>1000 then raise exception 'too many points'; end if;
 insert into ski_points select p_me,(e->>0)::int,(e->>1)::float8,(e->>2)::float8,(e->>3)::real,(e->>4)::real,(e->>5)::real from jsonb_array_elements(p_points) e
  where (e->>0)::int between lim-34560000 and lim+300 and (e->>1)::float8 between -90 and 90 and (e->>2)::float8 between -180 and 180 on conflict do nothing;
 update ski_people s set zone=coalesce(left(p_zone,40),s.zone), share=coalesce(p_share,s.share) where id=p_me;
 if jsonb_array_length(p_points)>0 then update ski_people s set lat=q.lat,lon=q.lon,alt=q.alt,speed=q.speed,acc=q.acc,at=q.t from (select * from ski_points where person_id=p_me order by t desc limit 1) q where s.id=p_me and (s.at is null or q.t>=s.at); end if;
 return ski_state(p_code); end $$;

create function ski_days(p_code text, p_person uuid, p_tz text default 'Europe/Vienna') returns jsonb language plpgsql stable security definer set search_path=public, pg_temp as $$
declare g uuid:=ski_gid(p_code); begin return (select coalesce(jsonb_agg(jsonb_build_object('day',d,'a',a,'b',b,'n',n) order by d desc),'[]') from (select (to_timestamp(t) at time zone p_tz)::date d,min(t) a,max(t) b,count(*) n from ski_points p join ski_people s on s.id=p.person_id where s.group_id=g and p.person_id=p_person group by 1) q); end $$;

create function ski_track(p_code text, p_person uuid, p_from int, p_to int) returns jsonb language plpgsql stable security definer set search_path=public, pg_temp as $$
declare g uuid:=ski_gid(p_code); begin return (select coalesce(jsonb_agg(jsonb_build_array(t,round(lat::numeric,6),round(lon::numeric,6),round(alt::numeric,1),round(speed::numeric,1)) order by t),'[]') from (select p.* from ski_points p join ski_people s on s.id=p.person_id where s.group_id=g and p.person_id=p_person and t between p_from and p_to order by t limit 40000) q); end $$;

revoke all on function ski_gid(text),ski_state(text),ski_join(text,text),ski_sync(text,uuid,jsonb,text,boolean),ski_days(text,uuid,text),ski_track(text,uuid,int,int) from public, anon, authenticated;
grant execute on function ski_state(text),ski_join(text,text),ski_sync(text,uuid,jsonb,text,boolean),ski_days(text,uuid,text),ski_track(text,uuid,int,int) to anon, authenticated;
