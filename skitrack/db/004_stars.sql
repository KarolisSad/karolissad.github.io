-- Star ratings for food and bars. One per person and place, seen by the group. Only adds a table and two functions.
create table if not exists ski_ratings(person_id uuid not null references ski_people on delete cascade, place text not null check(length(place) between 3 and 90), stars int not null check(stars between 1 and 5), at timestamptz not null default now(), primary key(person_id,place));
alter table ski_ratings enable row level security; revoke all on ski_ratings from anon, authenticated;
create or replace function ski_rate(p_code text, p_me uuid, p_place text, p_stars int) returns void language plpgsql security definer set search_path=public, pg_temp as $$
begin if not exists(select 1 from ski_people where id=p_me and group_id=ski_gid(p_code)) then raise exception 'unknown person'; end if;
 if p_stars is null or p_stars not between 0 and 5 or p_place is null or length(p_place) not between 3 and 90 then raise exception 'wrong rating'; end if;
 if p_stars=0 then delete from ski_ratings where person_id=p_me and place=p_place; return; end if;
 if (select count(*) from ski_ratings where person_id=p_me)>=1500 then raise exception 'too many ratings'; end if;
 insert into ski_ratings(person_id,place,stars) values(p_me,p_place,p_stars) on conflict(person_id,place) do update set stars=excluded.stars, at=now(); end $$;
create or replace function ski_ratings_of(p_code text) returns jsonb language plpgsql stable security definer set search_path=public, pg_temp as $$
declare g uuid:=ski_gid(p_code); begin return (select coalesce(jsonb_agg(jsonb_build_array(r.place,r.person_id,r.stars) order by r.at),'[]') from ski_ratings r join ski_people s on s.id=r.person_id where s.group_id=g); end $$;
revoke all on function ski_rate(text,uuid,text,int),ski_ratings_of(text) from public, anon, authenticated;
grant execute on function ski_rate(text,uuid,text,int),ski_ratings_of(text) to anon, authenticated;
