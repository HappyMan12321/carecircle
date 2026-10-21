import { beforeAll, afterAll, describe, it, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
let db: PGlite, circle: string, other: string, task: string, appointment: string, token: string;
const owner = '10000000-0000-4000-8000-000000000001',
  member = '10000000-0000-4000-8000-000000000002',
  outsider = '10000000-0000-4000-8000-000000000003';
async function as<T = Record<string, unknown>>(
  user: string | null,
  sql: string,
  params: unknown[] = [],
) {
  await db.exec(
    `reset role; select set_config('request.jwt.claim.sub','${user || ''}',false); set role ${user ? 'authenticated' : 'anon'};`,
  );
  return db.query<T>(sql, params);
}
beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role authenticated;create role anon;create schema auth;create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb default '{}'::jsonb,email_confirmed_at timestamptz);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth,public to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;`,
  );
  await db.exec(readFileSync('supabase/migrations/202610180001_core.sql', 'utf8'));
  await db.exec(readFileSync('supabase/migrations/202610190001_completion_notes.sql', 'utf8'));
  await db.exec(
    `create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text);alter table storage.objects enable row level security;grant usage on schema storage to authenticated;grant select,insert,delete on storage.objects to authenticated;`,
  );
  await db.exec(readFileSync('supabase/migrations/202610190002_task_files.sql', 'utf8'));
  await db.exec(readFileSync('supabase/migrations/202610200001_completion_activity.sql', 'utf8'));
  await db.exec(
    readFileSync('supabase/migrations/202610200002_owner_attachment_removal.sql', 'utf8'),
  );
  await db.query(
    'insert into auth.users(id,email,email_confirmed_at) values ($1,$2,now()),($3,$4,now()),($5,$6,now())',
    [owner, 'owner@example.test', member, 'member@example.test', outsider, 'other@example.test'],
  );
  circle = (
    await as<{ id: string }>(
      owner,
      "select public.create_circle('Test circle','Fictional data','Test recipient') id",
    )
  ).rows[0].id;
  other = (
    await as<{ id: string }>(outsider, "select public.create_circle('Other circle','','Other') id")
  ).rows[0].id;
  token = (
    await as<{ token: string }>(owner, 'select public.invite_member($1,$2) token', [
      circle,
      'member@example.test',
    ])
  ).rows[0].token;
});
afterAll(async () => {
  await db.close();
});
describe('actual PostgreSQL migration and authorization', () => {
  it('creates all entities with RLS and four explicit policies', async () => {
    const result = await as(
      owner,
      "select tablename,count(*)::int policies from pg_policies where schemaname='public' group by tablename",
    );
    expect(result.rows).toHaveLength(11);
    expect(result.rows.every((r) => r.policies === 4)).toBe(true);
  });
  it('denies anonymous table access and privileged functions', async () => {
    await expect(as(null, 'select * from public.tasks')).rejects.toThrow();
    await expect(as(null, "select public.create_circle('bad','','bad')")).rejects.toThrow();
  });
  it('hides circle and profile data from outsiders', async () => {
    expect(
      (await as(outsider, 'select * from public.care_circles where id=$1', [circle])).rows,
    ).toHaveLength(0);
    expect(
      (await as(outsider, 'select * from public.profiles where id=$1', [owner])).rows,
    ).toHaveLength(0);
  });
  it('invitation inspection exposes no private data and checks the target email', async () => {
    const r = await as<{ info: { valid: boolean } }>(
      member,
      'select public.inspect_invitation($1) info',
      [token],
    );
    expect(r.rows[0].info.valid).toBe(true);
    expect(Object.keys(r.rows[0].info)).toEqual(['valid', 'message']);
    expect(
      (
        await as<{ info: { valid: boolean } }>(
          outsider,
          'select public.inspect_invitation($1) info',
          [token],
        )
      ).rows[0].info.valid,
    ).toBe(false);
    await expect(
      as(outsider, 'select public.respond_invitation($1,true)', [token]),
    ).rejects.toThrow();
  });
  it('accepts once and creates a regular membership', async () => {
    await as(member, 'select public.respond_invitation($1,true)', [token]);
    expect(
      (
        await as(
          member,
          'select role from public.circle_members where circle_id=$1 and user_id=$2',
          [circle, member],
        )
      ).rows[0].role,
    ).toBe('member');
    await expect(
      as(member, 'select public.respond_invitation($1,true)', [token]),
    ).rejects.toThrow();
  });
  it('denies expired tokens and supports declining', async () => {
    const old = (
      await as<{ token: string }>(owner, 'select public.invite_member($1,$2) token', [
        circle,
        'other@example.test',
      ])
    ).rows[0].token;
    await db.exec('reset role');
    await db.query(
      "update public.circle_invitations set expires_at=now()-interval '1 day' where email='other@example.test'",
    );
    await expect(
      as(outsider, 'select public.respond_invitation($1,true)', [old]),
    ).rejects.toThrow();
    const decline = (
      await as<{ token: string }>(owner, 'select public.invite_member($1,$2) token', [
        circle,
        'other@example.test',
      ])
    ).rows[0].token;
    await as(outsider, 'select public.respond_invitation($1,false)', [decline]);
    expect(
      (await as(outsider, 'select * from public.circle_members where circle_id=$1', [circle])).rows,
    ).toHaveLength(0);
  });
  it('prevents self-joining, role escalation and member invitations', async () => {
    await expect(
      as(
        outsider,
        "insert into public.circle_members(circle_id,user_id,role) values($1,$2,'owner')",
        [circle, outsider],
      ),
    ).rejects.toThrow();
    expect(
      (
        await as(
          member,
          "update public.circle_members set role='owner' where user_id=$1 returning *",
          [member],
        )
      ).rows,
    ).toHaveLength(0);
    await expect(
      as(member, 'select public.invite_member($1,$2)', [circle, 'any@example.test']),
    ).rejects.toThrow();
  });
  it('creates unassigned tasks and permits a member to claim and complete', async () => {
    task = (
      await as<{ id: string }>(
        owner,
        "insert into public.tasks(circle_id,title,created_by,due_at) values($1,'Fictional errand',$2,now()) returning id",
        [circle, owner],
      )
    ).rows[0].id;
    await as(member, 'select public.claim_task($1)', [task]);
    await expect(as(owner, 'select public.claim_task($1)', [task])).rejects.toThrow();
    await as(member, "update public.tasks set status='completed' where id=$1", [task]);
    expect(
      (await as(member, 'select * from public.task_completion_records where task_id=$1', [task]))
        .rows,
    ).toHaveLength(1);
  });
  it('rejects cross-circle reads, inserts, claims and assignments', async () => {
    expect(
      (await as(outsider, 'select * from public.tasks where id=$1', [task])).rows,
    ).toHaveLength(0);
    expect(
      (await as(outsider, "update public.tasks set title='bad' where id=$1 returning id", [task]))
        .rows,
    ).toHaveLength(0);
    await expect(as(outsider, 'select public.claim_task($1)', [task])).rejects.toThrow();
    await expect(
      as(owner, 'update public.tasks set assigned_to=$1 where id=$2', [outsider, task]),
    ).rejects.toThrow();
    await expect(
      as(outsider, "insert into public.tasks(circle_id,title,created_by) values($1,'bad',$2)", [
        circle,
        outsider,
      ]),
    ).rejects.toThrow();
    expect(
      (await as(member, 'select * from public.tasks where circle_id=$1', [other])).rows,
    ).toHaveLength(0);
  });
  it('prevents members editing another member’s task or moving their own to another circle', async () => {
    expect(
      (
        await as(
          owner,
          "update public.tasks set assigned_to=$1,status='open' where id=$2 returning id",
          [owner, task],
        )
      ).rows,
    ).toHaveLength(1);
    expect(
      (await as(member, "update public.tasks set title='bad' where id=$1 returning id", [task]))
        .rows,
    ).toHaveLength(0);
    await as(owner, 'update public.tasks set assigned_to=$1 where id=$2', [member, task]);
    await expect(
      as(member, 'update public.tasks set circle_id=$1 where id=$2', [other, task]),
    ).rejects.toThrow();
    await expect(
      as(member, 'update public.tasks set assigned_to=$1 where id=$2', [owner, task]),
    ).rejects.toThrow();
  });
  it('records recurring completion and advances exactly one occurrence', async () => {
    const t = (
      await as<{ id: string }>(
        member,
        "insert into public.tasks(circle_id,title,created_by,assigned_to,due_at,recurrence) values($1,'Recurring errand',$2,$2,'2026-10-10T12:00:00Z','daily') returning id",
        [circle, member],
      )
    ).rows[0].id;
    await as(member, "update public.tasks set status='completed' where id=$1", [t]);
    const row = (await as(member, 'select * from public.tasks where id=$1', [t])).rows[0];
    expect(row.status).toBe('open');
    expect(new Date(row.due_at as string).toISOString()).toBe('2026-10-11T12:00:00.000Z');
    expect(
      (await as(member, 'select * from public.task_completion_records where task_id=$1', [t])).rows,
    ).toHaveLength(1);
  });
  it('allows member ride acceptance, prevents taking an arranged ride', async () => {
    appointment = (
      await as<{ id: string }>(
        owner,
        "insert into public.appointments(circle_id,title,starts_at,transportation_status) values($1,'Fictional visit',now()+interval '1 day','needed_unassigned') returning id",
        [circle],
      )
    ).rows[0].id;
    await expect(
      as(outsider, 'select public.accept_transportation($1)', [appointment]),
    ).rejects.toThrow();
    await as(member, 'select public.accept_transportation($1)', [appointment]);
    expect(
      (
        await as(member, 'select transportation_status from public.appointments where id=$1', [
          appointment,
        ])
      ).rows[0].transportation_status,
    ).toBe('arranged');
    await expect(
      as(owner, 'select public.accept_transportation($1)', [appointment]),
    ).rejects.toThrow();
  });
  it('denies arbitrary appointment updates by members and cross-circle provider IDs', async () => {
    expect(
      (
        await as(member, "update public.appointments set location='bad' where id=$1 returning id", [
          appointment,
        ])
      ).rows,
    ).toHaveLength(0);
    await expect(
      as(owner, 'update public.appointments set transportation_provider=$1 where id=$2', [
        outsider,
        appointment,
      ]),
    ).rejects.toThrow();
  });
  it('saves completion notes for owner/assignee and hides private files from outsiders', async () => {
    const t = (
      await as<{ id: string }>(
        member,
        "insert into public.tasks(circle_id,title,created_by,assigned_to) values($1,'Receipt task',$2,$2) returning id",
        [circle, member],
      )
    ).rows[0].id;
    await as(member, "update public.tasks set status='completed' where id=$1", [t]);
    const c = (
      await as<{ id: string }>(
        member,
        'select id from public.task_completion_records where task_id=$1',
        [t],
      )
    ).rows[0].id;
    await as(member, "select public.set_completion_notes($1,'Bought groceries')", [c]);
    expect(
      (await as(owner, 'select notes from public.task_completion_records where id=$1', [c])).rows[0]
        .notes,
    ).toBe('Bought groceries');
    await expect(
      as(outsider, "select public.set_completion_notes($1,'intrusion')", [c]),
    ).rejects.toThrow();
    const object = `${circle}/${t}/${c}/test_receipt.pdf`;
    await as(member, "insert into storage.objects(bucket_id,name) values('task-files',$1)", [
      object,
    ]);
    expect((await as(owner, 'select * from storage.objects')).rows.length).toBe(1);
    expect((await as(outsider, 'select * from storage.objects')).rows.length).toBe(0);
    await expect(
      as(outsider, "insert into storage.objects(bucket_id,name) values('task-files',$1)", [object]),
    ).rejects.toThrow();
    // A member can upload/read, but cannot remove even their own uploaded file.
    expect(
      (await as(member, 'delete from storage.objects where name=$1 returning id', [object])).rows,
    ).toHaveLength(0);
    expect(
      (await as(outsider, 'delete from storage.objects where name=$1 returning id', [object])).rows,
    ).toHaveLength(0);
    expect(
      (await as(member, 'select * from storage.objects where name=$1', [object])).rows,
    ).toHaveLength(1);
    expect(
      (await as(owner, 'delete from storage.objects where name=$1 returning id', [object])).rows,
    ).toHaveLength(1);
    expect(
      (await as(owner, 'select * from storage.objects where name=$1', [object])).rows,
    ).toHaveLength(0);
    await as(member, 'select public.undo_task_completion($1)', [c]);
    expect(
      (await as(member, 'select status,completed_at from public.tasks where id=$1', [t])).rows[0],
    ).toMatchObject({ status: 'open', completed_at: null });
    expect(
      (
        await as(member, 'select notes,undone_at from public.task_completion_records where id=$1', [
          c,
        ])
      ).rows[0],
    ).toMatchObject({ notes: 'Bought groceries', undone_at: expect.anything() });
    await expect(as(member, 'select public.undo_task_completion($1)', [c])).rejects.toThrow();
    await as(member, "update public.tasks set status='completed' where id=$1", [t]);
    await as(member, "update public.tasks set status='open' where id=$1", [t]);
    expect(
      (
        await as(
          member,
          'select * from public.task_completion_records where task_id=$1 and undone_at is null',
          [t],
        )
      ).rows,
    ).toHaveLength(0);
  });
  it('undoes only the latest unchanged recurring completion and restores its original due date', async () => {
    const t = (
      await as<{ id: string }>(
        member,
        "insert into public.tasks(circle_id,title,created_by,assigned_to,due_at,recurrence) values($1,'Daily walk',$2,$2,'2026-10-19T12:00:00Z','daily') returning id",
        [circle, member],
      )
    ).rows[0].id;
    await as(member, "update public.tasks set status='completed' where id=$1", [t]);
    const c = (
      await as<{ id: string }>(
        member,
        'select id from public.task_completion_records where task_id=$1',
        [t],
      )
    ).rows[0].id;
    await expect(as(outsider, 'select public.undo_task_completion($1)', [c])).rejects.toThrow();
    await as(member, 'select public.undo_task_completion($1)', [c]);
    expect(
      (
        await as<{ count: number }>(
          member,
          "select count(*)::int count from public.activity_events where resource_id=$1 and action='task_completed'",
          [t],
        )
      ).rows[0].count,
    ).toBe(1);
    expect(
      new Date(
        (await as<{ due_at: string }>(member, 'select due_at from public.tasks where id=$1', [t]))
          .rows[0].due_at,
      ).toISOString(),
    ).toBe('2026-10-19T12:00:00.000Z');
    await as(member, "update public.tasks set status='completed' where id=$1", [t]);
    await as(member, "update public.tasks set due_at=due_at+interval '1 hour' where id=$1", [t]);
    await expect(as(member, 'select public.undo_task_completion($1)', [c])).rejects.toThrow();
  });
  it('keeps activity and completion history immutable', async () => {
    expect(
      (await as(member, "update public.activity_events set action='forged' returning id")).rows,
    ).toHaveLength(0);
    expect(
      (await as(owner, 'delete from public.task_completion_records returning id')).rows,
    ).toHaveLength(0);
    await expect(
      as(owner, "insert into public.activity_events(circle_id,action) values($1,'forged')", [
        circle,
      ]),
    ).rejects.toThrow();
  });
  it('only owners can delete a task, cascading its completion history', async () => {
    const id = (
      await as(
        owner,
        "insert into public.tasks(circle_id,title,assigned_to,created_by,due_at,recurrence) values($1,'Fictional task for deletion',$2,$3,now(),'weekly') returning id",
        [circle, member, owner],
      )
    ).rows[0].id;
    await as(member, "update public.tasks set status='completed' where id=$1", [id]);
    expect(
      (await as(owner, 'select id from public.task_completion_records where task_id=$1', [id]))
        .rows,
    ).toHaveLength(1);
    expect(
      (await as(member, 'delete from public.tasks where id=$1 returning id', [id])).rows,
    ).toHaveLength(0);
    expect(
      (await as(outsider, 'delete from public.tasks where id=$1 returning id', [id])).rows,
    ).toHaveLength(0);
    expect(
      (await as(owner, 'delete from public.tasks where id=$1 returning id', [id])).rows,
    ).toHaveLength(1);
    expect(
      (await as(owner, 'select id from public.task_completion_records where task_id=$1', [id]))
        .rows,
    ).toHaveLength(0);
  });
  it('keeps notifications private and allows only read_at updates', async () => {
    const own = (
      await as(member, 'select id from public.notifications where user_id=$1 limit 1', [member])
    ).rows[0];
    expect(own).toBeDefined();
    expect(
      (await as(outsider, 'select * from public.notifications where user_id=$1', [member])).rows,
    ).toHaveLength(0);
    await as(member, 'update public.notifications set read_at=now() where id=$1', [own.id]);
    await expect(
      as(member, "update public.notifications set message='forged' where id=$1", [own.id]),
    ).rejects.toThrow();
  });
  it('refreshes reminders idempotently', async () => {
    await as(member, 'select public.refresh_notifications()');
    const first = (await as(member, 'select * from public.notifications')).rows.length;
    await as(member, 'select public.refresh_notifications()');
    expect((await as(member, 'select * from public.notifications')).rows).toHaveLength(first);
  });
  it('cannot remove the sole owner', async () => {
    await expect(
      as(owner, 'delete from public.circle_members where circle_id=$1 and user_id=$2', [
        circle,
        owner,
      ]),
    ).rejects.toThrow();
  });
  it('removal clears assignments and reopens the transportation gap', async () => {
    await as(owner, 'delete from public.circle_members where circle_id=$1 and user_id=$2', [
      circle,
      member,
    ]);
    expect(
      (await as(member, 'select * from public.tasks where circle_id=$1', [circle])).rows,
    ).toHaveLength(0);
    const a = (await as(owner, 'select * from public.appointments where id=$1', [appointment]))
      .rows[0];
    expect(a.transportation_provider).toBeNull();
    expect(a.transportation_status).toBe('needed_unassigned');
  });
  it('members can leave while assigned work is safely unassigned', async () => {
    const fresh = (
      await as<{ token: string }>(owner, 'select public.invite_member($1,$2) token', [
        circle,
        'member@example.test',
      ])
    ).rows[0].token;
    await as(member, 'select public.respond_invitation($1,true)', [fresh]);
    await as(owner, 'update public.tasks set assigned_to=$1 where id=$2', [member, task]);
    await as(member, 'delete from public.circle_members where circle_id=$1 and user_id=$2', [
      circle,
      member,
    ]);
    expect(
      (await as(owner, 'select assigned_to from public.tasks where id=$1', [task])).rows[0]
        .assigned_to,
    ).toBeNull();
    expect(
      (await as(member, 'select * from public.care_circles where id=$1', [circle])).rows,
    ).toHaveLength(0);
  });
  it('privileged test cleanup cascades a circle without corrupting foreign keys', async () => {
    await db.exec('reset role');
    await db.query('delete from public.care_circles where id=$1', [circle]);
    expect(
      (await db.query('select * from public.circle_members where circle_id=$1', [circle])).rows,
    ).toHaveLength(0);
  });
});
