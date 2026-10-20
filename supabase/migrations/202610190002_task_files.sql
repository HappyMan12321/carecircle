-- Private files: circle/task/completion/random-id_filename. No public object URLs.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('task-files','task-files',false,4194304,array['application/pdf','image/jpeg','image/png','image/webp','text/plain']) on conflict(id) do nothing;
create function private.can_read_task_file(object_name text, editing boolean default false) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.tasks t join public.task_completion_records c on c.task_id=t.id where t.circle_id::text=split_part(object_name,'/',1) and t.id::text=split_part(object_name,'/',2) and c.id::text=split_part(object_name,'/',3) and private.is_member(t.circle_id) and (not editing or private.is_owner(t.circle_id) or t.assigned_to=auth.uid()))
$$;
revoke all on function private.can_read_task_file(text,boolean) from public;
grant execute on function private.can_read_task_file(text,boolean) to authenticated;
create policy task_files_read on storage.objects for select to authenticated using(bucket_id='task-files' and private.can_read_task_file(name));
create policy task_files_insert on storage.objects for insert to authenticated with check(bucket_id='task-files' and private.can_read_task_file(name,true));
-- Files are immutable; replacement creates a new object.
