-- Meet in the middle. Only adds things: nothing about people, points or sign-in changes.
alter table ski_people add column if not exists level int not null default 2;
create table if not exists ski_meets(id uuid primary key default gen_random_uuid(), group_id uuid not null references ski_groups on delete cascade, a uuid not null references ski_people on delete cascade, b uuid not null references ski_people on delete cascade,
 lat double precision not null, lon double precision not null, place text not null check(length(place) between 1 and 80), status text not null default 'asked' check(status in('asked','yes','no','done')), by_id uuid, created_at timestamptz not null default now());
create index if not exists ski_meets_g on ski_meets(group_id,created_at);
alter table ski_meets enable row level security; revoke all on ski_meets from anon, authenticated;

create or replace function ski_state(p_code text) returns jsonb language plpgsql stable security definer set search_path=public, pg_temp as $$
declare g uuid:=ski_gid(p_code); begin return jsonb_build_object('group',(select name from ski_groups where id=g),'now',extract(epoch from now())::int,
 'people',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'color',color,'zone',zone,'share',share,'lat',lat,'lon',lon,'alt',alt,'speed',speed,'acc',acc,'at',at,'level',level) order by created_at),'[]') from ski_people where group_id=g),
 'meets',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'a',a,'b',b,'lat',lat,'lon',lon,'place',place,'status',status,'by',by_id,'t',extract(epoch from created_at)::int) order by created_at desc),'[]') from ski_meets where group_id=g and created_at>now()-interval '2 hours')); end $$;

create function ski_level(p_code text, p_me uuid, p_level int) returns void language plpgsql security definer set search_path=public, pg_temp as $$
begin update ski_people set level=greatest(1,least(3,p_level)) where id=p_me and group_id=ski_gid(p_code); end $$;

create function ski_meet(p_code text, p_me uuid, p_to uuid, p_lat double precision, p_lon double precision, p_place text) returns jsonb language plpgsql security definer set search_path=public, pg_temp as $$
declare g uuid:=ski_gid(p_code); begin
 if p_me=p_to or (select count(*) from ski_people where group_id=g and id in(p_me,p_to))<>2 then raise exception 'unknown person'; end if;
 if p_lat is null or p_lon is null or p_lat not between -90 and 90 or p_lon not between -180 and 180 then raise exception 'wrong place'; end if;
 if (select count(*) from ski_meets where a=p_me and created_at>now()-interval '1 hour')>=40 then raise exception 'too many requests, try again later'; end if;
 update ski_meets set status='done',by_id=p_me where group_id=g and status in('asked','yes') and ((a=p_me and b=p_to) or (a=p_to and b=p_me));
 insert into ski_meets(group_id,a,b,lat,lon,place,by_id) values(g,p_me,p_to,p_lat,p_lon,left(trim(p_place),80),p_me); return ski_state(p_code); end $$;

create function ski_meet_set(p_code text, p_me uuid, p_id uuid, p_status text) returns jsonb language plpgsql security definer set search_path=public, pg_temp as $$
declare g uuid:=ski_gid(p_code); begin
 if p_status not in('yes','no','done') then raise exception 'wrong status'; end if;
 update ski_meets set status=p_status,by_id=p_me where id=p_id and group_id=g and p_me in(a,b) and status in('asked','yes') and (p_status='done' or (b=p_me and status='asked')); return ski_state(p_code); end $$;

revoke all on function ski_level(text,uuid,int),ski_meet(text,uuid,uuid,double precision,double precision,text),ski_meet_set(text,uuid,uuid,text) from public, anon, authenticated;
grant execute on function ski_level(text,uuid,int),ski_meet(text,uuid,uuid,double precision,double precision,text),ski_meet_set(text,uuid,uuid,text) to anon, authenticated;
