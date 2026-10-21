-- Only a current owner of the attachment's actual circle may delete it.
-- The Storage API removes both the object and its metadata; never delete metadata in SQL.
create function private.can_remove_task_file(object_name text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(
  select 1 from public.tasks t
  join public.task_completion_records c on c.task_id=t.id and c.circle_id=t.circle_id
  where t.circle_id::text=split_part(object_name,'/',1)
    and t.id::text=split_part(object_name,'/',2)
    and c.id::text=split_part(object_name,'/',3)
    and private.is_owner(t.circle_id)
 )
$$;
revoke all on function private.can_remove_task_file(text) from public;
grant execute on function private.can_remove_task_file(text) to authenticated;
create policy task_files_owner_delete on storage.objects for delete to authenticated using(bucket_id='task-files' and private.can_remove_task_file(name));
