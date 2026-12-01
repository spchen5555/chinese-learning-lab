begin;
create schema if not exists private;
create table public.classes(id text primary key, name text not null);
insert into public.classes values ('chinese1','Chinese 1'),('chinese2','Chinese 2 / 2H'),('chinese3h','Chinese 3H'),('chinese4h','Chinese 4H'),('ap','AP Chinese');
create table public.profiles(id uuid primary key references auth.users(id) on delete cascade,display_name text not null check(char_length(display_name) between 1 and 80));
create table public.teacher_classes(teacher_id uuid references public.profiles(id) on delete cascade,class_id text references public.classes(id),primary key(teacher_id,class_id));
create table public.enrollments(student_id uuid references public.profiles(id) on delete cascade,class_id text references public.classes(id),approved boolean not null default false,created_at timestamptz not null default now(),primary key(student_id,class_id));
create table public.activities(id text primary key,class_id text not null references public.classes(id),title text not null,path text not null,total integer not null check(total between 1 and 200));
insert into public.activities values ('chinese1-unit2-listening-01','chinese1','Chinese 1 Unit 2 — Listening Comprehension','chinese1/unit2/listening.html',15);
create table public.work(student_id uuid not null references public.profiles(id) on delete cascade,activity_id text not null references public.activities(id),answers jsonb not null,completed integer not null default 0,updated_at timestamptz not null default now(),primary key(student_id,activity_id));
create index enrollments_by_class on public.enrollments(class_id);
create index work_by_activity on public.work(activity_id);
create function private.is_class_teacher(p_class_id text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.teacher_classes t where t.teacher_id=(select auth.uid()) and t.class_id=p_class_id)
$$;
create function private.can_read_student(p_student_id uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.enrollments e join public.teacher_classes t on t.class_id=e.class_id where e.student_id=p_student_id and t.teacher_id=(select auth.uid()))
$$;
create function private.create_profile() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.profiles(id,display_name) values(new.id,coalesce(nullif(left(trim(new.raw_user_meta_data->>'display_name'),80),''),'Student'));
 return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function private.create_profile();
create function private.request_enrollment(p_class_id text) returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Please log in.'; end if;
 insert into public.enrollments(student_id,class_id) values(auth.uid(),p_class_id) on conflict do nothing;
end $$;
create function private.approve_enrollment(p_student_id uuid,p_class_id text) returns void language plpgsql security definer set search_path='' as $$
begin
 if not private.is_class_teacher(p_class_id) then raise exception 'Teacher access required.'; end if;
 update public.enrollments set approved=true where student_id=p_student_id and class_id=p_class_id;
end $$;
-- This function owns timestamps, totals, identity and completion counts. Clients cannot supply them.
create function private.save_work(p_activity_id text,p_answers jsonb) returns public.work language plpgsql security definer set search_path='' as $$
declare a public.activities; result public.work; done integer;
begin
 if auth.uid() is null then raise exception 'Please log in.'; end if;
 select * into a from public.activities where id=p_activity_id;
 if not found then raise exception 'Unknown activity.'; end if;
 if not exists(select 1 from public.enrollments e where e.student_id=auth.uid() and e.class_id=a.class_id and e.approved) then raise exception 'Teacher approval is required for this class.'; end if;
 if jsonb_typeof(p_answers) is distinct from 'array' then raise exception 'Answers must be an array.'; end if;
 if jsonb_array_length(p_answers)<>a.total then raise exception 'Wrong number of answers.'; end if;
 if exists(select 1 from jsonb_array_elements(p_answers) v where jsonb_typeof(v)<>'string' or char_length(v#>>'{}')>4000) then raise exception 'Answers must be text of at most 4000 characters each.'; end if;
 select count(*) into done from jsonb_array_elements_text(p_answers) v where length(trim(v))>0;
 insert into public.work(student_id,activity_id,answers,completed,updated_at) values(auth.uid(),p_activity_id,p_answers,done,now())
 on conflict(student_id,activity_id) do update set answers=excluded.answers,completed=excluded.completed,updated_at=excluded.updated_at returning * into result;
 return result;
end $$;
alter table public.classes enable row level security;
alter table public.profiles enable row level security;
alter table public.teacher_classes enable row level security;
alter table public.enrollments enable row level security;
alter table public.activities enable row level security;
alter table public.work enable row level security;
create policy classes_read on public.classes for select to authenticated using(true);
create policy profiles_read on public.profiles for select to authenticated using(id=(select auth.uid()) or private.can_read_student(id));
create policy teacher_classes_read on public.teacher_classes for select to authenticated using(teacher_id=(select auth.uid()));
create policy enrollments_read on public.enrollments for select to authenticated using(student_id=(select auth.uid()) or private.is_class_teacher(class_id));
create policy activities_read on public.activities for select to authenticated using(private.is_class_teacher(class_id) or exists(select 1 from public.enrollments e where e.student_id=(select auth.uid()) and e.class_id=activities.class_id and e.approved));
create policy work_read on public.work for select to authenticated using(student_id=(select auth.uid()) or exists(select 1 from public.activities a where a.id=work.activity_id and private.is_class_teacher(a.class_id)));
-- Remove Supabase's default table/function grants. Writes are allowed only through guarded RPCs.
revoke all on public.classes,public.profiles,public.teacher_classes,public.enrollments,public.activities,public.work from anon,authenticated;
grant select on public.classes,public.profiles,public.teacher_classes,public.enrollments,public.activities,public.work to authenticated;
revoke all on function private.is_class_teacher(text),private.can_read_student(uuid),private.create_profile(),private.request_enrollment(text),private.approve_enrollment(uuid,text),private.save_work(text,jsonb) from public,anon,authenticated;
grant execute on function private.is_class_teacher(text),private.can_read_student(uuid),private.request_enrollment(text),private.approve_enrollment(uuid,text),private.save_work(text,jsonb) to authenticated;
-- Expose only security-invoker wrappers; privileged implementations stay outside the Data API.
grant usage on schema private to authenticated;
create function public.request_enrollment(p_class_id text) returns void language sql security invoker set search_path='' as $$ select private.request_enrollment(p_class_id) $$;
create function public.approve_enrollment(p_student_id uuid,p_class_id text) returns void language sql security invoker set search_path='' as $$ select private.approve_enrollment(p_student_id,p_class_id) $$;
create function public.save_work(p_activity_id text,p_answers jsonb) returns public.work language sql security invoker set search_path='' as $$ select private.save_work(p_activity_id,p_answers) $$;
revoke all on function public.request_enrollment(text),public.approve_enrollment(uuid,text),public.save_work(text,jsonb) from public,anon,authenticated;
grant execute on function public.request_enrollment(text),public.approve_enrollment(uuid,text),public.save_work(text,jsonb) to authenticated;
commit;
