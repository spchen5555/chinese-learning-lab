begin;
create table private.teacher_emails(email text primary key check(email=lower(email)));
alter table private.teacher_emails enable row level security;
revoke all on private.teacher_emails from public,anon,authenticated;
create function private.assign_verified_teacher() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if TG_OP='UPDATE' then
  if (new.email is distinct from old.email or new.email_confirmed_at is null)
     and exists(select 1 from private.teacher_emails t where t.email=lower(old.email)) then
   delete from public.teacher_classes where teacher_id=new.id;
  end if;
 end if;
 if new.email_confirmed_at is not null and exists(select 1 from private.teacher_emails t where t.email=lower(new.email)) then
  insert into public.teacher_classes(teacher_id,class_id) select new.id,c.id from public.classes c on conflict do nothing;
 end if;
 return new;
end $$;
revoke all on function private.assign_verified_teacher() from public,anon,authenticated;
create trigger on_auth_user_verified_teacher after insert or update of email,email_confirmed_at on auth.users for each row execute function private.assign_verified_teacher();
commit;
