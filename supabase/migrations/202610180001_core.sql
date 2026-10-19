-- All mutable data is scoped to auth.uid(); SECURITY DEFINER functions have fixed paths.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;
create table public.profiles(id uuid primary key references auth.users(id) on delete cascade,display_name text not null check(length(display_name) between 1 and 80),created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create table public.care_circles(id uuid primary key default gen_random_uuid(),name text not null check(length(name) between 1 and 160),description text not null default '' check(length(description)<=2000),created_by uuid references public.profiles(id) on delete set null,created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create table public.care_recipients(id uuid primary key default gen_random_uuid(),circle_id uuid not null unique references public.care_circles(id) on delete cascade,preferred_name text not null check(length(preferred_name) between 1 and 80),created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create table public.circle_members(id uuid primary key default gen_random_uuid(),circle_id uuid not null references public.care_circles(id) on delete cascade,user_id uuid not null references public.profiles(id) on delete cascade,role text not null default 'member' check(role in ('owner','member')),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(circle_id,user_id));
create index members_user_idx on public.circle_members(user_id,circle_id);
create table public.circle_invitations(id uuid primary key default gen_random_uuid(),circle_id uuid not null references public.care_circles(id) on delete cascade,email text not null check(length(email)<=254),token_hash text not null unique,invited_by uuid references public.profiles(id) on delete set null,expires_at timestamptz not null default now()+interval '7 days',status text not null default 'pending' check(status in ('pending','accepted','declined','revoked')),created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create index invitations_token_expiry_idx on public.circle_invitations(token_hash,expires_at);
create table public.tasks(id uuid primary key default gen_random_uuid(),circle_id uuid not null references public.care_circles(id) on delete cascade,title text not null check(length(title) between 1 and 160),description text not null default '' check(length(description)<=2000),created_by uuid references public.profiles(id) on delete set null,assigned_to uuid,due_at timestamptz,priority text not null default 'normal' check(priority in ('low','normal','high')),status text not null default 'unassigned' check(status in ('unassigned','open','in_progress','needs_help','completed','cancelled')),category text not null default 'Everyday care' check(category in ('Everyday care','Errands','Home','Companionship','Other')),recurrence text not null default 'none' check(recurrence in ('none','daily','weekly')),help_requested boolean not null default false,acknowledged_at timestamptz,completed_at timestamptz,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),foreign key(circle_id,assigned_to) references public.circle_members(circle_id,user_id) on delete set null (assigned_to),check(recurrence='none' or due_at is not null));
create index tasks_circle_status_idx on public.tasks(circle_id,status);
create index tasks_assignee_idx on public.tasks(assigned_to);
create index tasks_due_idx on public.tasks(due_at) where status not in ('completed','cancelled');
create table public.task_completion_records(id uuid primary key default gen_random_uuid(),task_id uuid not null references public.tasks(id) on delete cascade,circle_id uuid not null references public.care_circles(id) on delete cascade,completed_by uuid references public.profiles(id) on delete set null,occurrence_due_at timestamptz,completed_at timestamptz not null default now(),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(task_id,occurrence_due_at));
create table public.appointments(id uuid primary key default gen_random_uuid(),circle_id uuid not null references public.care_circles(id) on delete cascade,title text not null check(length(title) between 1 and 160),description text not null default '' check(length(description)<=2000),starts_at timestamptz not null,location text not null default '' check(length(location)<=300),responsible_member uuid,transportation_status text not null default 'not_needed' check(transportation_status in ('not_needed','needed_unassigned','arranged','completed')),transportation_provider uuid,preparation_notes text not null default '' check(length(preparation_notes)<=2000),follow_up_notes text not null default '' check(length(follow_up_notes)<=2000),acknowledged_at timestamptz,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),foreign key(circle_id,responsible_member) references public.circle_members(circle_id,user_id) on delete set null (responsible_member),foreign key(circle_id,transportation_provider) references public.circle_members(circle_id,user_id) on delete set null (transportation_provider),check(transportation_status not in ('arranged','completed') or transportation_provider is not null));
create index appointments_circle_time_idx on public.appointments(circle_id,starts_at);
create table public.activity_events(id uuid primary key default gen_random_uuid(),circle_id uuid not null references public.care_circles(id) on delete cascade,actor_id uuid references public.profiles(id) on delete set null,action text not null,resource_id uuid,detail text check(length(detail)<=1000),created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create index activity_circle_idx on public.activity_events(circle_id,created_at desc);
create table public.notifications(id uuid primary key default gen_random_uuid(),user_id uuid not null references public.profiles(id) on delete cascade,circle_id uuid references public.care_circles(id) on delete cascade,kind text not null,message text not null,dedupe_key text not null unique,read_at timestamptz,created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create index notifications_user_read_idx on public.notifications(user_id,read_at);
create table public.user_notification_preferences(id uuid primary key default gen_random_uuid(),user_id uuid not null unique references public.profiles(id) on delete cascade,in_app_reminders boolean not null default true,created_at timestamptz not null default now(),updated_at timestamptz not null default now());

create function private.is_member(cid uuid) returns boolean language sql stable security definer set search_path='' as $$select exists(select 1 from public.circle_members where circle_id=cid and user_id=auth.uid())$$;
create function private.is_owner(cid uuid) returns boolean language sql stable security definer set search_path='' as $$select exists(select 1 from public.circle_members where circle_id=cid and user_id=auth.uid() and role='owner')$$;
create function private.shares_circle(uid uuid) returns boolean language sql stable security definer set search_path='' as $$select uid=auth.uid() or exists(select 1 from public.circle_members a join public.circle_members b on a.circle_id=b.circle_id where a.user_id=auth.uid() and b.user_id=uid)$$;
create function private.bootstrap_profile() returns trigger language plpgsql security definer set search_path='' as $$begin insert into public.profiles(id,display_name) values(new.id,left(coalesce(nullif(new.raw_user_meta_data->>'display_name',''),'Circle member'),80));insert into public.user_notification_preferences(user_id) values(new.id);return new;end$$;
create trigger auth_profile after insert on auth.users for each row execute function private.bootstrap_profile();
create function private.touch() returns trigger language plpgsql set search_path='' as $$begin new.updated_at=now();return new;end$$;
do $$declare t text;begin foreach t in array array['profiles','care_circles','care_recipients','circle_members','circle_invitations','tasks','appointments','notifications','user_notification_preferences'] loop execute format('create trigger touch before update on public.%I for each row execute function private.touch()',t);end loop;end$$;

-- Explicit allow/deny policies; mutation grants and triggers further narrow these policies.
do $$declare t text;begin foreach t in array array['profiles','care_circles','care_recipients','circle_members','circle_invitations','tasks','task_completion_records','appointments','activity_events','notifications','user_notification_preferences'] loop execute format('alter table public.%I enable row level security',t);execute format('grant select,insert,update,delete on public.%I to authenticated',t);end loop;end$$;
create policy profiles_select on public.profiles for select to authenticated using(private.shares_circle(id));
create policy profiles_insert on public.profiles for insert to authenticated with check(false);
create policy profiles_update on public.profiles for update to authenticated using(id=auth.uid()) with check(id=auth.uid());
create policy profiles_delete on public.profiles for delete to authenticated using(false);
create policy circle_select on public.care_circles for select to authenticated using(private.is_member(id));
create policy circle_insert on public.care_circles for insert to authenticated with check(false);
create policy circle_update on public.care_circles for update to authenticated using(private.is_owner(id)) with check(private.is_owner(id));
create policy circle_delete on public.care_circles for delete to authenticated using(false);
create policy recipient_select on public.care_recipients for select to authenticated using(private.is_member(circle_id));
create policy recipient_insert on public.care_recipients for insert to authenticated with check(private.is_owner(circle_id));
create policy recipient_update on public.care_recipients for update to authenticated using(private.is_owner(circle_id)) with check(private.is_owner(circle_id));
create policy recipient_delete on public.care_recipients for delete to authenticated using(private.is_owner(circle_id));
create policy member_select on public.circle_members for select to authenticated using(private.is_member(circle_id));
create policy member_insert on public.circle_members for insert to authenticated with check(false);
create policy member_update on public.circle_members for update to authenticated using(false) with check(false);
create policy member_delete on public.circle_members for delete to authenticated using(private.is_owner(circle_id) or user_id=auth.uid());
create policy invitation_select on public.circle_invitations for select to authenticated using(private.is_owner(circle_id));
create policy invitation_insert on public.circle_invitations for insert to authenticated with check(false);
create policy invitation_update on public.circle_invitations for update to authenticated using(false) with check(false);
create policy invitation_delete on public.circle_invitations for delete to authenticated using(private.is_owner(circle_id));
create policy task_select on public.tasks for select to authenticated using(private.is_member(circle_id));
create policy task_insert on public.tasks for insert to authenticated with check(private.is_member(circle_id) and created_by=auth.uid() and (private.is_owner(circle_id) or assigned_to is null or assigned_to=auth.uid()));
create policy task_update on public.tasks for update to authenticated using(private.is_owner(circle_id) or (private.is_member(circle_id) and assigned_to=auth.uid())) with check(private.is_member(circle_id));
create policy task_delete on public.tasks for delete to authenticated using(private.is_owner(circle_id));
create policy completion_select on public.task_completion_records for select to authenticated using(private.is_member(circle_id));
create policy completion_insert on public.task_completion_records for insert to authenticated with check(false);
create policy completion_update on public.task_completion_records for update to authenticated using(false) with check(false);
create policy completion_delete on public.task_completion_records for delete to authenticated using(false);
create policy appointment_select on public.appointments for select to authenticated using(private.is_member(circle_id));
create policy appointment_insert on public.appointments for insert to authenticated with check(private.is_owner(circle_id));
create policy appointment_update on public.appointments for update to authenticated using(private.is_owner(circle_id)) with check(private.is_owner(circle_id));
create policy appointment_delete on public.appointments for delete to authenticated using(private.is_owner(circle_id));
create policy activity_select on public.activity_events for select to authenticated using(private.is_member(circle_id));
create policy activity_insert on public.activity_events for insert to authenticated with check(false);
create policy activity_update on public.activity_events for update to authenticated using(false) with check(false);
create policy activity_delete on public.activity_events for delete to authenticated using(false);
create policy notification_select on public.notifications for select to authenticated using(user_id=auth.uid() and (circle_id is null or private.is_member(circle_id) or kind='invitation'));
create policy notification_insert on public.notifications for insert to authenticated with check(false);
create policy notification_update on public.notifications for update to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy notification_delete on public.notifications for delete to authenticated using(false);
create policy preferences_select on public.user_notification_preferences for select to authenticated using(user_id=auth.uid());
create policy preferences_insert on public.user_notification_preferences for insert to authenticated with check(false);
create policy preferences_update on public.user_notification_preferences for update to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy preferences_delete on public.user_notification_preferences for delete to authenticated using(false);
revoke update on public.profiles,public.care_circles,public.notifications,public.user_notification_preferences from authenticated;
grant update(display_name) on public.profiles to authenticated;
grant update(name,description) on public.care_circles to authenticated;
grant update(read_at) on public.notifications to authenticated;
grant update(in_app_reminders) on public.user_notification_preferences to authenticated;

create function private.member_leaving() returns trigger language plpgsql security definer set search_path='' as $$begin
 perform 1 from public.care_circles where id=old.circle_id for update;
 if not found then return old;end if;
 if old.role='owner' and exists(select 1 from public.care_circles where id=old.circle_id) and (select count(*) from public.circle_members where circle_id=old.circle_id and role='owner')<=1 then raise exception 'The only owner cannot leave' using errcode='23514';end if;
 update public.tasks set assigned_to=null,status=case when status in ('completed','cancelled') then status else 'unassigned' end,acknowledged_at=null where circle_id=old.circle_id and assigned_to=old.user_id;
 update public.appointments set transportation_provider=null,transportation_status='needed_unassigned' where circle_id=old.circle_id and transportation_provider=old.user_id;
 update public.appointments set responsible_member=null,acknowledged_at=null where circle_id=old.circle_id and responsible_member=old.user_id;
 delete from public.notifications where circle_id=old.circle_id and user_id=old.user_id;
 insert into public.activity_events(circle_id,actor_id,action,resource_id) values(old.circle_id,auth.uid(),'member_left',old.user_id);
 return old;end$$;
create trigger member_leaving before delete on public.circle_members for each row execute function private.member_leaving();
create function public.create_circle(p_name text,p_description text,p_preferred_name text) returns uuid language plpgsql security definer set search_path='' as $$declare cid uuid;begin
 if auth.uid() is null then raise insufficient_privilege;end if;
 insert into public.care_circles(name,description,created_by) values(p_name,p_description,auth.uid()) returning id into cid;
 insert into public.circle_members(circle_id,user_id,role) values(cid,auth.uid(),'owner');
 insert into public.care_recipients(circle_id,preferred_name) values(cid,p_preferred_name);
 insert into public.activity_events(circle_id,actor_id,action,resource_id) values(cid,auth.uid(),'circle_created',cid);return cid;end$$;

-- SHA-256 hashes only; the raw 256-bit token is returned exactly once to the owner.
create function public.invite_member(p_circle uuid,p_email text) returns text language plpgsql security definer set search_path='' as $$declare token text; iid uuid;begin
 if not private.is_owner(p_circle) then raise insufficient_privilege;end if;
 if p_email !~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' or length(p_email)>254 then raise exception 'Invalid email' using errcode='22023';end if;
 token=replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');
 insert into public.circle_invitations(circle_id,email,token_hash,invited_by) values(p_circle,lower(trim(p_email)),encode(sha256(convert_to(token,'UTF8')),'hex'),auth.uid()) returning id into iid;
 insert into public.activity_events(circle_id,actor_id,action,resource_id) values(p_circle,auth.uid(),'member_invited',iid);
 insert into public.notifications(user_id,kind,message,dedupe_key) select id,'invitation','You have a CareCircle invitation. Ask the sender for your secure link.','invite-'||iid from auth.users where lower(email)=lower(trim(p_email));return token;end$$;
create function public.inspect_invitation(p_token text) returns jsonb language plpgsql security definer set search_path='' as $$begin
 if auth.uid() is null then raise insufficient_privilege;end if;
 return jsonb_build_object('valid',exists(select 1 from public.circle_invitations i join auth.users u on u.id=auth.uid() and lower(u.email)=i.email where token_hash=encode(sha256(convert_to(p_token,'UTF8')),'hex') and status='pending' and expires_at>now()),'message','Invitations require the verified email address chosen by the sender.');end$$;
create function public.respond_invitation(p_token text,p_accept boolean) returns uuid language plpgsql security definer set search_path='' as $$declare inv public.circle_invitations;begin
 if auth.uid() is null then raise insufficient_privilege;end if;
 select i.* into inv from public.circle_invitations i join auth.users u on u.id=auth.uid() and lower(u.email)=i.email and u.email_confirmed_at is not null where token_hash=encode(sha256(convert_to(p_token,'UTF8')),'hex') and status='pending' and expires_at>now() for update of i;
 if inv.id is null then raise exception 'Invitation unavailable' using errcode='P0002';end if;
 if p_accept then
 insert into public.circle_members(circle_id,user_id) values(inv.circle_id,auth.uid()) on conflict(circle_id,user_id) do nothing;
 insert into public.activity_events(circle_id,actor_id,action,resource_id) values(inv.circle_id,auth.uid(),'member_joined',auth.uid());end if;
 update public.circle_invitations set status=case when p_accept then 'accepted' else 'declined' end where id=inv.id;
 return case when p_accept then inv.circle_id else null end;end$$;

create function private.task_guard() returns trigger language plpgsql security definer set search_path='' as $$begin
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
 if new.status='completed' and (tg_op='INSERT' or old.status<>'completed') then
 insert into public.task_completion_records(task_id,circle_id,completed_by,occurrence_due_at) values(new.id,new.circle_id,auth.uid(),new.due_at) on conflict(task_id,occurrence_due_at) do update set completed_at=now(),completed_by=auth.uid();
 new.completed_at=now();new.help_requested=false;
 if new.recurrence<>'none' then new.due_at=new.due_at+case when new.recurrence='daily' then interval '1 day' else interval '7 days' end;new.status=case when new.assigned_to is null then 'unassigned' else 'open' end;new.acknowledged_at=null;new.completed_at=null;end if;
 elsif new.status<>'completed' then new.completed_at=null;end if;
 return new;end$$;
-- Completion inserts need the task row to exist; this guard handles updates, initial rows are open.
create trigger task_guard before insert or update on public.tasks for each row execute function private.task_guard();
create function private.task_activity() returns trigger language plpgsql security definer set search_path='' as $$declare act text;begin
 if tg_op='INSERT' then act='task_created';
 elsif new.due_at is distinct from old.due_at and new.recurrence<>'none' and exists(select 1 from public.task_completion_records where task_id=new.id and completed_at>=now()-interval '1 second') then act='task_completed';
 elsif new.status='completed' and old.status<>'completed' then act='task_completed';
 elsif new.help_requested and not old.help_requested then act='help_requested';
 elsif new.assigned_to is distinct from old.assigned_to then act=case when old.assigned_to is null and new.assigned_to=auth.uid() then 'task_claimed' else 'task_assigned' end;
 else act='task_updated';end if;
 insert into public.activity_events(circle_id,actor_id,action,resource_id) values(new.circle_id,auth.uid(),act,new.id);
 if tg_op='INSERT' and new.assigned_to is not null then insert into public.activity_events(circle_id,actor_id,action,resource_id) values(new.circle_id,auth.uid(),'task_assigned',new.id);end if;
 if new.assigned_to is not null and (tg_op='INSERT' or new.assigned_to is distinct from old.assigned_to) then insert into public.notifications(user_id,circle_id,kind,message,dedupe_key) values(new.assigned_to,new.circle_id,'assignment','A responsibility has been assigned to you.',gen_random_uuid()::text);end if;
 if act='help_requested' then insert into public.notifications(user_id,circle_id,kind,message,dedupe_key) select user_id,new.circle_id,'help_request','A circle member has requested help.',gen_random_uuid()::text from public.circle_members where circle_id=new.circle_id and user_id<>auth.uid();end if;
 return new;end$$;
create trigger task_activity after insert or update on public.tasks for each row execute function private.task_activity();
create function public.claim_task(p_task uuid) returns void language plpgsql security definer set search_path='' as $$declare t public.tasks;begin
 select * into t from public.tasks where id=p_task for update;
 if t.id is null or not private.is_member(t.circle_id) then raise insufficient_privilege;end if;
 if t.assigned_to is not null or t.status in ('completed','cancelled') then raise exception 'Task unavailable' using errcode='23514';end if;
 update public.tasks set assigned_to=auth.uid(),status='open',acknowledged_at=now() where id=p_task;end$$;
create function private.appointment_guard() returns trigger language plpgsql security definer set search_path='' as $$begin
 if tg_op='UPDATE' then if new.circle_id<>old.circle_id or new.id<>old.id then raise insufficient_privilege;end if;if new.responsible_member is distinct from old.responsible_member then new.acknowledged_at=case when new.responsible_member=auth.uid() then now() else null end;end if;else new.acknowledged_at=case when new.responsible_member=auth.uid() then now() else null end;end if;
 return new;end$$;
create trigger appointment_guard before insert or update on public.appointments for each row execute function private.appointment_guard();
create function private.appointment_activity() returns trigger language plpgsql security definer set search_path='' as $$begin
 insert into public.activity_events(circle_id,actor_id,action,resource_id) values(new.circle_id,auth.uid(),case when tg_op='INSERT' then 'appointment_created' when new.transportation_provider is distinct from old.transportation_provider and new.transportation_provider is not null then 'transportation_assigned' else 'appointment_updated' end,new.id);return new;end$$;
create trigger appointment_activity after insert or update on public.appointments for each row execute function private.appointment_activity();
create function public.accept_transportation(p_appointment uuid) returns void language plpgsql security definer set search_path='' as $$declare a public.appointments;begin
 select * into a from public.appointments where id=p_appointment for update;
 if a.id is null or not private.is_member(a.circle_id) then raise insufficient_privilege;end if;
 if a.transportation_status<>'needed_unassigned' or a.transportation_provider is not null then raise exception 'Transportation unavailable' using errcode='23514';end if;
 update public.appointments set transportation_provider=auth.uid(),transportation_status='arranged' where id=a.id;end$$;
create function public.acknowledge_appointment(p_appointment uuid) returns void language plpgsql security definer set search_path='' as $$begin
 if not exists(select 1 from public.appointments where id=p_appointment and responsible_member=auth.uid() and private.is_member(circle_id)) then raise insufficient_privilege;end if;
 update public.appointments set acknowledged_at=now() where id=p_appointment;end$$;
create function public.post_update(p_circle uuid,p_message text) returns void language plpgsql security definer set search_path='' as $$begin
 if not private.is_member(p_circle) then raise insufficient_privilege;end if;if length(trim(p_message)) not between 1 and 1000 then raise exception 'Invalid update' using errcode='22023';end if;
 insert into public.activity_events(circle_id,actor_id,action,detail) values(p_circle,auth.uid(),'coordination_update',trim(p_message));end$$;
create function public.refresh_notifications() returns void language plpgsql security definer set search_path='' as $$begin
 if auth.uid() is null then raise insufficient_privilege;end if;
 if not coalesce((select in_app_reminders from public.user_notification_preferences where user_id=auth.uid()),true) then return;end if;
 insert into public.notifications(user_id,circle_id,kind,message,dedupe_key)
 select auth.uid(),circle_id,case when due_at<now() then 'overdue' else 'deadline' end,case when due_at<now() then 'One of your tasks is overdue.' else 'A task is due in the next 24 hours.' end,'task-reminder-'||id||'-'||current_date from public.tasks where assigned_to=auth.uid() and private.is_member(circle_id) and status not in ('completed','cancelled') and due_at<now()+interval '24 hours' on conflict(dedupe_key) do nothing;
 insert into public.notifications(user_id,circle_id,kind,message,dedupe_key)
 select auth.uid(),a.circle_id,case when transportation_status='needed_unassigned' then 'transportation_gap' else 'appointment_reminder' end,case when transportation_status='needed_unassigned' then 'An upcoming appointment still needs transportation.' else 'Your circle has an appointment in the next 24 hours.' end,'appointment-reminder-'||a.id||'-'||auth.uid()||'-'||current_date from public.appointments a where private.is_member(a.circle_id) and starts_at between now() and now()+interval '24 hours' on conflict(dedupe_key) do nothing;end$$;

-- PostgreSQL otherwise grants EXECUTE to PUBLIC by default.
revoke all on all functions in schema private from public;
grant execute on function private.is_member(uuid),private.is_owner(uuid),private.shares_circle(uuid) to authenticated;
revoke all on function public.create_circle(text,text,text),public.invite_member(uuid,text),public.inspect_invitation(text),public.respond_invitation(text,boolean),public.claim_task(uuid),public.accept_transportation(uuid),public.acknowledge_appointment(uuid),public.post_update(uuid,text),public.refresh_notifications() from public;
grant execute on function public.create_circle(text,text,text),public.invite_member(uuid,text),public.inspect_invitation(text),public.respond_invitation(text,boolean),public.claim_task(uuid),public.accept_transportation(uuid),public.acknowledge_appointment(uuid),public.post_update(uuid,text),public.refresh_notifications() to authenticated;
