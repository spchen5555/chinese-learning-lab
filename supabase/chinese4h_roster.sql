begin;
create schema if not exists private;
create extension if not exists pgcrypto with schema extensions;
create table private.chinese4h_roster (
 student_code text primary key,
 roster_label text,
 enabled boolean not null default false,
 pin_hash text,
 failures integer not null default 0,
 locked_until timestamptz,
 last_sign_in timestamptz,
 sign_in_count integer not null default 0
);
alter table private.chinese4h_roster enable row level security;
revoke all on private.chinese4h_roster from public, anon, authenticated;
insert into private.chinese4h_roster(student_code)
select '4H-' || lpad(n::text,2,'0') from generate_series(1,20) n;
create function private.issue_chinese4h_pin(p_code text) returns text
language plpgsql set search_path='' as $$
declare pin text := lpad(floor(random()*1000000)::int::text,6,'0');
begin
 update private.chinese4h_roster set pin_hash=extensions.crypt(pin,extensions.gen_salt('bf',10)),
 enabled=true, failures=0, locked_until=null where student_code=upper(trim(p_code));
 if not found then raise exception 'Unknown roster code'; end if;
 return pin;
end $$;
revoke all on function private.issue_chinese4h_pin(text) from public,anon,authenticated;
create function public.chinese4h_check_pin(p_code text,p_pin text) returns boolean
language plpgsql security definer set search_path='' as $$
declare entry private.chinese4h_roster%rowtype;
begin
 if p_code is null or p_pin is null or p_code !~ '^4H-[0-9]{2}$' or p_pin !~ '^[0-9]{6}$' then return false; end if;
 select * into entry from private.chinese4h_roster where student_code=p_code for update;
 if not found or not entry.enabled or entry.pin_hash is null or entry.locked_until>now() then return false; end if;
 if extensions.crypt(p_pin,entry.pin_hash)=entry.pin_hash then
  update private.chinese4h_roster set failures=0,locked_until=null,last_sign_in=now(),sign_in_count=sign_in_count+1 where student_code=p_code;
  return true;
 end if;
 update private.chinese4h_roster set failures=case when failures>=4 then 0 else failures+1 end,
 locked_until=case when failures>=4 then now()+interval '15 minutes' else null end where student_code=p_code;
 return false;
end $$;
revoke all on function public.chinese4h_check_pin(text,text) from public,anon,authenticated;
grant execute on function public.chinese4h_check_pin(text,text) to anon, authenticated;
commit;