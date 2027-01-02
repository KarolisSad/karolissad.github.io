-- A member can start another group. Existing groups, people and days are not touched.
alter table ski_groups add column if not exists created_by uuid references ski_people on delete set null;
create or replace function ski_new_group(p_code text, p_me uuid, p_name text) returns jsonb language plpgsql security definer set search_path=public, pg_temp as $$
declare w ski_people; n text:=regexp_replace(trim(coalesce(p_name,'')),'\s+',' ','g'); c text; g uuid; i uuid; begin
 select * into w from ski_people where id=p_me and group_id=ski_gid(p_code); if w.id is null then raise exception 'unknown person'; end if;
 if length(n) not between 2 and 40 then raise exception 'The group name needs 2 to 40 letters.'; end if;
 if (select count(*) from ski_groups where created_by=p_me)>=10 or (select count(*) from ski_groups)>=300 then raise exception 'You cannot make more groups.'; end if;
 c:='SKI-'||upper(left(replace(gen_random_uuid()::text,'-',''),12));
 insert into ski_groups(code,name,created_by) values(c,n,p_me) returning id into g;
 insert into ski_people(group_id,name,key,color,zone) values(g,w.name,w.key,w.color,w.zone) returning id into i;
 return jsonb_build_object('code',c,'group',n,'id',i,'name',w.name); end $$;
revoke all on function ski_new_group(text,uuid,text) from public, anon, authenticated;
grant execute on function ski_new_group(text,uuid,text) to anon, authenticated;
