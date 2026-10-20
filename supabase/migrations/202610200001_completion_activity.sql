-- Restoring a previous recurring due date must not emit another completion event.
create or replace function private.task_activity() returns trigger language plpgsql security definer set search_path='' as $$declare act text;begin
 if tg_op='INSERT' then act='task_created';
 elsif new.due_at > old.due_at and new.recurrence<>'none' and exists(select 1 from public.task_completion_records where task_id=new.id and occurrence_due_at=old.due_at and undone_at is null and completed_at>=now()-interval '1 second') then act='task_completed';
 elsif new.status='completed' and old.status<>'completed' then act='task_completed';
 elsif new.help_requested and not old.help_requested then act='help_requested';
 elsif new.assigned_to is distinct from old.assigned_to then act=case when old.assigned_to is null and new.assigned_to=auth.uid() then 'task_claimed' else 'task_assigned' end;
 else act='task_updated';end if;
 insert into public.activity_events(circle_id,actor_id,action,resource_id) values(new.circle_id,auth.uid(),act,new.id);
 if tg_op='INSERT' and new.assigned_to is not null then insert into public.activity_events(circle_id,actor_id,action,resource_id) values(new.circle_id,auth.uid(),'task_assigned',new.id);end if;
 if new.assigned_to is not null and (tg_op='INSERT' or new.assigned_to is distinct from old.assigned_to) then insert into public.notifications(user_id,circle_id,kind,message,dedupe_key) values(new.assigned_to,new.circle_id,'assignment','A responsibility has been assigned to you.',gen_random_uuid()::text);end if;
 if act='help_requested' then insert into public.notifications(user_id,circle_id,kind,message,dedupe_key) select user_id,new.circle_id,'help_request','A circle member has requested help.',gen_random_uuid()::text from public.circle_members where circle_id=new.circle_id and user_id<>auth.uid();end if;
 return new;end$$;
