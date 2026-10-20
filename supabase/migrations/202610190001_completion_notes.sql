-- Completion annotations stay with the occurrence when a task is reopened.
alter table public.task_completion_records add column notes text not null default '' check(length(notes)<=4000), add column undone_at timestamptz;
create or replace function private.task_guard() returns trigger language plpgsql security definer set search_path='' as $$begin
 if tg_op='UPDATE' then
 if new.id<>old.id or new.circle_id<>old.circle_id or new.created_by is distinct from old.created_by or new.created_at<>old.created_at then raise insufficient_privilege;end if;
 if new.assigned_to is distinct from old.assigned_to then
 -- Unassigned claims are only allowed through the locked claim_task function.
 if pg_trigger_depth()<2 and not private.is_owner(old.circle_id) and not (old.assigned_to is null and new.assigned_to=auth.uid()) then raise insufficient_privilege;end if;
 new.acknowledged_at=case when new.assigned_to=auth.uid() then now() else null end;
 end if;
 end if;
 if new.assigned_to is null and new.status not in ('completed','cancelled') then new.status='unassigned';end if;
 if new.assigned_to is not null and new.status='unassigned' then new.status='open';end if;
 if new.status='needs_help' then new.help_requested=true;end if;
 if tg_op='INSERT' then new.created_by=auth.uid();new.completed_at=null;if new.assigned_to=auth.uid() then new.acknowledged_at=now();else new.acknowledged_at=null;end if;end if;
 if tg_op='UPDATE' and old.status='completed' and new.status<>'completed' then
 update public.task_completion_records set undone_at=now() where task_id=old.id and undone_at is null;
 end if;
 if new.status='completed' and (tg_op='INSERT' or old.status<>'completed') then
 insert into public.task_completion_records(task_id,circle_id,completed_by,occurrence_due_at) values(new.id,new.circle_id,auth.uid(),new.due_at) on conflict(task_id,occurrence_due_at) do update set completed_at=now(),completed_by=auth.uid(),undone_at=null;
 new.completed_at=now();new.help_requested=false;
 if new.recurrence<>'none' then new.due_at=new.due_at+case when new.recurrence='daily' then interval '1 day' else interval '7 days' end;new.status=case when new.assigned_to is null then 'unassigned' else 'open' end;new.acknowledged_at=null;new.completed_at=null;end if;
 elsif new.status<>'completed' then new.completed_at=null;end if;
 return new;end$$;

create function public.set_completion_notes(p_completion uuid,p_notes text) returns void language plpgsql security definer set search_path='' as $$declare c public.task_completion_records;begin
 select * into c from public.task_completion_records where id=p_completion for update;
 if c.id is null or not private.is_member(c.circle_id) or not exists(select 1 from public.tasks t where t.id=c.task_id and (private.is_owner(t.circle_id) or t.assigned_to=auth.uid())) then raise insufficient_privilege;end if;
 if length(p_notes)>4000 then raise exception 'Notes are too long' using errcode='22023';end if;
 update public.task_completion_records set notes=trim(p_notes) where id=c.id;
 insert into public.activity_events(circle_id,actor_id,action,resource_id) values(c.circle_id,auth.uid(),'completion_notes_updated',c.task_id);
end$$;
create function public.undo_task_completion(p_completion uuid) returns void language plpgsql security definer set search_path='' as $$declare c public.task_completion_records;t public.tasks;begin
 -- Lock the task first, matching the completion trigger lock order.
 select tasks.* into t from public.tasks join public.task_completion_records cr on cr.task_id=tasks.id where cr.id=p_completion for update of tasks;
 if t.id is null or not private.is_member(t.circle_id) or not (private.is_owner(t.circle_id) or t.assigned_to=auth.uid()) then raise insufficient_privilege;end if;
 select * into c from public.task_completion_records where id=p_completion for update;
 if c.undone_at is not null then raise exception 'This completion is already undone' using errcode='23514';end if;
 if exists(select 1 from public.task_completion_records where task_id=t.id and undone_at is null and completed_at>c.completed_at) then raise exception 'Only the latest completion can be undone' using errcode='23514';end if;
 if t.recurrence<>'none' and (t.status not in ('open','unassigned') or t.due_at is distinct from c.occurrence_due_at+case when t.recurrence='daily' then interval '1 day' else interval '7 days' end or t.updated_at>c.completed_at) then raise exception 'This recurring task has changed. Review it before changing its schedule.' using errcode='23514';end if;
 if t.recurrence='none' and t.status<>'completed' then raise exception 'This task is already incomplete' using errcode='23514';end if;
 update public.task_completion_records set undone_at=now() where id=c.id;
 update public.tasks set status=case when assigned_to is null then 'unassigned' else 'open' end,completed_at=null,due_at=case when recurrence='none' then due_at else c.occurrence_due_at end where id=t.id;
 insert into public.activity_events(circle_id,actor_id,action,resource_id) values(t.circle_id,auth.uid(),'task_reopened',t.id);
end$$;
revoke all on function public.set_completion_notes(uuid,text),public.undo_task_completion(uuid) from public;
grant execute on function public.set_completion_notes(uuid,text),public.undo_task_completion(uuid) to authenticated;
