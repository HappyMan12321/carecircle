import 'server-only';
import { requireUser } from '@/lib/database/server';
import { AppError, databaseError } from '@/lib/errors';
import {
  circleSchema,
  circlePatchSchema,
  taskSchema,
  taskPatchSchema,
  appointmentSchema,
  appointmentPatchSchema,
  inviteSchema,
  profileSchema,
  uuidSchema,
  updateSchema,
} from '@/lib/validation/schemas';
import { z } from 'zod';
import { detectGaps, workload, fallbackSummary } from '@/features/summaries/rules';
import type { CircleData, Role } from '@/types/domain';
export async function service(
  method: string,
  path: string[],
  body: unknown,
  query = new URLSearchParams(),
) {
  const { db, user } = await requireUser();
  async function membership(cid: string, owner = false) {
    uuidSchema.parse(cid);
    const { data, error } = await db
      .from('circle_members')
      .select('role')
      .eq('circle_id', cid)
      .eq('user_id', user.id)
      .maybeSingle();
    databaseError(error);
    if (!data) throw new AppError('NOT_FOUND', 'This care circle is unavailable.', 404);
    if (owner && data.role !== 'owner')
      throw new AppError('FORBIDDEN', 'Only a circle owner can do this.', 403);
    return data.role as Role;
  }
  async function snapshot(cid: string): Promise<CircleData> {
    const role = await membership(cid);
    const queries = await Promise.all([
      db.from('care_circles').select('*,care_recipients(preferred_name)').eq('id', cid).single(),
      db
        .from('circle_members')
        .select('user_id,role,profiles!circle_members_user_id_fkey(display_name)')
        .eq('circle_id', cid),
      db
        .from('tasks')
        .select('*')
        .eq('circle_id', cid)
        .order('due_at', { ascending: true, nullsFirst: false }),
      db.from('appointments').select('*').eq('circle_id', cid).order('starts_at'),
      db
        .from('activity_events')
        .select('*')
        .eq('circle_id', cid)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .limit(100),
      db.from('task_completion_records').select('*').eq('circle_id', cid),
    ]);
    queries.forEach((q) => databaseError(q.error));
    return {
      circle: queries[0].data,
      role,
      members: queries[1].data,
      tasks: queries[2].data,
      appointments: queries[3].data,
      activity: queries[4].data,
      completions: queries[5].data,
    } as unknown as CircleData;
  }
  const [resource, cid, child, rid, action] = path;
  if (resource === 'profile' && path.length === 1) {
    if (method === 'GET') {
      const { data, error } = await db.from('profiles').select('*').eq('id', user.id).single();
      databaseError(error);
      return { ...data, email: user.email };
    }
    if (method === 'PATCH') {
      const input = profileSchema.parse(body);
      const { data, error } = await db
        .from('profiles')
        .update(input)
        .eq('id', user.id)
        .select()
        .single();
      databaseError(error);
      return data;
    }
  }
  if (resource === 'preferences' && path.length === 1) {
    if (method === 'GET') {
      const { data, error } = await db
        .from('user_notification_preferences')
        .select('in_app_reminders')
        .eq('user_id', user.id)
        .single();
      databaseError(error);
      return data;
    }
    if (method === 'PATCH') {
      const input = z.object({ in_app_reminders: z.boolean() }).strict().parse(body);
      const { data, error } = await db
        .from('user_notification_preferences')
        .update(input)
        .eq('user_id', user.id)
        .select('in_app_reminders')
        .single();
      databaseError(error);
      return data;
    }
  }
  if (resource === 'notifications') {
    if (method === 'GET' && path.length === 1) {
      const { error: refreshError } = await db.rpc('refresh_notifications');
      databaseError(refreshError);
      const { data, error } = await db
        .from('notifications')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);
      databaseError(error);
      return data;
    }
    if (method === 'PATCH' && cid) {
      uuidSchema.parse(cid);
      z.object({ read: z.literal(true) })
        .strict()
        .parse(body);
      const { data, error } = await db
        .from('notifications')
        .update({ read_at: new Date().toISOString() })
        .eq('id', cid)
        .eq('user_id', user.id)
        .select()
        .maybeSingle();
      databaseError(error);
      if (!data) throw new AppError('NOT_FOUND', 'Notification unavailable.', 404);
      return data;
    }
  }
  if (resource === 'invitations' && cid) {
    const token = z
      .string()
      .regex(/^[a-f0-9]{64}$/)
      .parse(cid);
    if (method === 'GET') {
      const { data, error } = await db.rpc('inspect_invitation', { p_token: token });
      databaseError(error);
      return data;
    }
    if (method === 'POST') {
      const { accept } = z.object({ accept: z.boolean() }).strict().parse(body);
      const { data, error } = await db.rpc('respond_invitation', {
        p_token: token,
        p_accept: accept,
      });
      databaseError(error);
      if (user.user_metadata?.pending_invitation === `/invitations/${token}`) {
        // Membership is already committed; clearing this navigation hint is best effort.
        try {
          await db.auth.updateUser({ data: { pending_invitation: null } });
        } catch {
          // A later sign-in can still safely revisit the now-used invitation.
        }
      }
      return { circle_id: data, accepted: accept };
    }
  }
  if (resource !== 'circles') throw new AppError('NOT_FOUND', 'Endpoint not found.', 404);
  if (!cid) {
    if (method === 'GET') {
      const { data, error } = await db
        .from('care_circles')
        .select('*,care_recipients(preferred_name)')
        .order('created_at');
      databaseError(error);
      return data;
    }
    if (method === 'POST') {
      const input = circleSchema.parse(body);
      const { data, error } = await db.rpc('create_circle', {
        p_name: input.name,
        p_description: input.description,
        p_preferred_name: input.preferred_name,
      });
      databaseError(error);
      return { id: data };
    }
  }
  if (!cid) throw new AppError('METHOD_NOT_ALLOWED', 'Method not allowed.', 405);
  const role = await membership(cid);
  if (!child) {
    if (method === 'GET') return snapshot(cid);
    if (method === 'PATCH') {
      await membership(cid, true);
      const input = circlePatchSchema.parse(body);
      const { preferred_name, ...circle } = input;
      if (Object.keys(circle).length) {
        const { error } = await db.from('care_circles').update(circle).eq('id', cid);
        databaseError(error);
      }
      if (preferred_name) {
        const { error } = await db
          .from('care_recipients')
          .update({ preferred_name })
          .eq('circle_id', cid);
        databaseError(error);
      }
      return snapshot(cid);
    }
  }
  if (child === 'members') {
    if (method === 'GET') return (await snapshot(cid)).members;
    if (method === 'DELETE' && rid) {
      uuidSchema.parse(rid);
      if (rid !== user.id) await membership(cid, true);
      const { data, error } = await db
        .from('circle_members')
        .delete()
        .eq('circle_id', cid)
        .eq('user_id', rid)
        .select('user_id');
      databaseError(error);
      if (!data?.length) throw new AppError('NOT_FOUND', 'Member unavailable.', 404);
      return { removed: true };
    }
  }
  if (child === 'invitations') {
    await membership(cid, true);
    if (method === 'GET') {
      const { data, error } = await db
        .from('circle_invitations')
        .select('id,email,status,expires_at,created_at')
        .eq('circle_id', cid)
        .order('created_at', { ascending: false });
      databaseError(error);
      return data;
    }
    if (method === 'POST') {
      const input = inviteSchema.parse(body);
      const { data, error } = await db.rpc('invite_member', {
        p_circle: cid,
        p_email: input.email,
      });
      databaseError(error);
      return {
        url: `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/invitations/${data}`,
        expires_in_days: 7,
      };
    }
    if (method === 'DELETE' && rid) {
      uuidSchema.parse(rid);
      const { error } = await db
        .from('circle_invitations')
        .delete()
        .eq('circle_id', cid)
        .eq('id', rid);
      databaseError(error);
      return { revoked: true };
    }
  }
  if (child === 'completions' && rid) {
    uuidSchema.parse(rid);
    const { data: completion, error } = await db
      .from('task_completion_records')
      .select('id')
      .eq('circle_id', cid)
      .eq('id', rid)
      .maybeSingle();
    databaseError(error);
    if (!completion) throw new AppError('NOT_FOUND', 'Completion unavailable.', 404);
    if (method === 'PATCH' && !action) {
      const { notes } = z
        .object({ notes: z.string().trim().max(4000) })
        .strict()
        .parse(body);
      const result = await db.rpc('set_completion_notes', { p_completion: rid, p_notes: notes });
      databaseError(result.error);
      return { saved: true };
    }
    if (method === 'POST' && action === 'undo') {
      z.object({}).strict().parse(body);
      const result = await db.rpc('undo_task_completion', { p_completion: rid });
      databaseError(result.error);
      return { reopened: true };
    }
  }
  if (child === 'activity') {
    if (method === 'GET') {
      let page = db
        .from('activity_events')
        .select('*')
        .eq('circle_id', cid)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false });
      const before = query.get('before'),
        beforeId = query.get('before_id');
      if (before || beforeId) {
        const stamp = z.iso.datetime({ offset: true }).parse(before);
        const id = uuidSchema.parse(beforeId);
        page = page.or(`created_at.lt.${stamp},and(created_at.eq.${stamp},id.lt.${id})`);
      }
      const { data, error } = await page.limit(101);
      databaseError(error);
      return { items: (data || []).slice(0, 100), hasMore: (data || []).length > 100 };
    }
    if (method === 'POST') {
      const input = updateSchema.parse(body);
      const { error } = await db.rpc('post_update', { p_circle: cid, p_message: input.message });
      databaseError(error);
      return { posted: true };
    }
  }
  if (['gaps', 'workload', 'summary'].includes(child || '')) {
    const s = await snapshot(cid);
    if (child === 'gaps' && method === 'GET')
      return detectGaps(s.tasks, s.appointments, s.completions);
    if (child === 'workload' && method === 'GET')
      return workload(s.tasks, s.appointments, s.members, s.completions);
    if (child === 'summary' && method === 'POST') {
      const { dailySummary } = await import('@/services/summary-service');
      const input = z
        .object({
          time_zone: z
            .string()
            .max(100)
            .refine((value) => {
              try {
                new Intl.DateTimeFormat('en-US', { timeZone: value });
                return true;
              } catch {
                return false;
              }
            }, 'Choose a valid time zone.')
            .optional(),
        })
        .strict()
        .parse(body);
      return dailySummary(
        fallbackSummary(s.tasks, s.appointments, s.completions, new Date(), input.time_zone),
      );
    }
  }
  if (child === 'tasks' || child === 'appointments') {
    const table = child;
    let item: Record<string, unknown> | null = null;
    if (rid) {
      uuidSchema.parse(rid);
      const { data, error } = await db
        .from(table)
        .select('*')
        .eq('circle_id', cid)
        .eq('id', rid)
        .maybeSingle();
      databaseError(error);
      if (!data) throw new AppError('NOT_FOUND', 'This item is unavailable.', 404);
      item = data;
    }
    if (method === 'GET') {
      const { data, error } = rid
        ? await db.from(table).select('*').eq('id', rid).eq('circle_id', cid).single()
        : await db.from(table).select('*').eq('circle_id', cid);
      databaseError(error);
      return data;
    }
    if (method === 'POST' && !rid) {
      if (table === 'appointments') await membership(cid, true);
      const input = table === 'tasks' ? taskSchema.parse(body) : appointmentSchema.parse(body);
      const { data, error } = await db
        .from(table)
        .insert({
          ...input,
          circle_id: cid,
          ...(table === 'tasks' ? { created_by: user.id, status: 'unassigned' } : {}),
        })
        .select()
        .single();
      databaseError(error);
      return data;
    }
    if (method === 'POST' && rid && action) {
      z.object({}).strict().parse(body);
      const fn =
        table === 'tasks' && action === 'claim'
          ? 'claim_task'
          : table === 'appointments' && action === 'transportation'
            ? 'accept_transportation'
            : table === 'appointments' && action === 'acknowledge'
              ? 'acknowledge_appointment'
              : null;
      if (!fn) throw new AppError('NOT_FOUND', 'Action unavailable.', 404);
      const { error } = await db.rpc(fn, { [table === 'tasks' ? 'p_task' : 'p_appointment']: rid });
      databaseError(error);
      return { updated: true };
    }
    if (method === 'PATCH' && rid) {
      if (table === 'appointments' || (role !== 'owner' && item?.assigned_to !== user.id))
        await membership(cid, true);
      const input =
        table === 'tasks' ? taskPatchSchema.parse(body) : appointmentPatchSchema.parse(body);
      const { expected_updated_at: expected, ...changes } = input;
      if (expected && expected !== item?.updated_at)
        throw new AppError(
          'CONFLICT',
          'This item changed while you were editing. Reopen it to review the latest details.',
          409,
        );
      const values: Record<string, unknown> = { ...changes };
      if (table === 'appointments') {
        const merged = { ...item, ...input };
        appointmentSchema.parse(
          Object.fromEntries(
            Object.keys(appointmentSchema.shape).map((key) => [
              key,
              merged[key as keyof typeof merged],
            ]),
          ),
        );
      }
      if ('acknowledged' in values) {
        values.acknowledged_at = values.acknowledged ? new Date().toISOString() : null;
        delete values.acknowledged;
      }
      let update = db.from(table).update(values).eq('circle_id', cid).eq('id', rid);
      if (expected) update = update.eq('updated_at', expected);
      const { data, error } = await update.select().maybeSingle();
      databaseError(error);
      if (!data)
        throw new AppError(
          'CONFLICT',
          'This item changed while you were editing. Reopen it to review the latest details.',
          409,
        );
      return data;
    }
    if (method === 'DELETE' && rid) {
      await membership(cid, true);
      const { data, error } = await db
        .from(table)
        .delete()
        .eq('circle_id', cid)
        .eq('id', rid)
        .select('id')
        .maybeSingle();
      databaseError(error);
      if (!data) throw new AppError('NOT_FOUND', 'This item is unavailable.', 404);
      return { deleted: true };
    }
  }
  throw new AppError('METHOD_NOT_ALLOWED', 'Method not allowed.', 405);
}
