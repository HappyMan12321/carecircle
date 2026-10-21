'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { autoRefresh } from '@/lib/auto-refresh';
import { api } from '@/lib/api';
import type { Circle, CircleData, Task, Appointment } from '@/types/domain';
import { demoData, DEMO_USER } from './demo';
import {
  taskSchema,
  taskPatchSchema,
  appointmentSchema,
  appointmentPatchSchema,
} from '@/lib/validation/schemas';
export function useCircle(demo: boolean, circleId?: string) {
  const [data, setData] = useState<CircleData | null>(null),
    [circles, setCircles] = useState<Circle[]>([]),
    [error, setError] = useState(''),
    [feedback, setFeedback] = useState(''),
    [pending, setPending] = useState(false),
    [loading, setLoading] = useState(true),
    [updatedAt, setUpdatedAt] = useState<string | null>(null),
    [refreshError, setRefreshError] = useState('');
  const loadVersion = useRef(0);
  const readsInFlight = useRef(0);
  const mutationInFlight = useRef(false);
  const load = useCallback(
    async (background = false) => {
      if (background && (readsInFlight.current > 0 || mutationInFlight.current)) return false;
      readsInFlight.current++;
      const version = ++loadVersion.current;
      try {
        if (!background) setError('');
        if (demo) {
          const saved = localStorage.getItem('carecircle-demo-v1');
          let d: CircleData;
          try {
            d = saved ? JSON.parse(saved) : demoData();
          } catch {
            d = demoData();
          }
          d.completions = d.completions.map((c) => ({
            ...c,
            id: c.id || `demo-${c.task_id}-${c.completed_at}`,
          }));
          if (version !== loadVersion.current) return false;
          setData(d);
          setCircles([d.circle]);
        } else {
          const cs = await api<Circle[]>('circles');
          const cid = circleId || cs[0]?.id;
          const snapshot = cid ? await api<CircleData>(`circles/${cid}`) : null;
          if (version !== loadVersion.current) return false;
          setCircles(cs);
          setData(snapshot);
        }
        setUpdatedAt(new Date().toISOString());
        setRefreshError('');
        return true;
      } catch (e) {
        if (version !== loadVersion.current) return false;
        const message = e instanceof Error ? e.message : 'Unable to load your circle.';
        if (background)
          setRefreshError('Updates could not be checked. You may be viewing older information.');
        else setError(message);
        return false;
      } finally {
        readsInFlight.current--;
        if (version === loadVersion.current) setLoading(false);
      }
    },
    [demo, circleId],
  );
  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    return () => {
      clearTimeout(timer);
      // Invalidate responses from the previous workspace.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      loadVersion.current++;
    };
  }, [load]);
  useEffect(
    () =>
      autoRefresh(() => {
        if (!mutationInFlight.current) void load(true);
      }),
    [load],
  );
  const mutate = async (path: string, method: string, body?: unknown) => {
    if (!data) throw new Error('Open a care circle before making changes.');
    if (mutationInFlight.current) throw new Error('Please wait for the current change to finish.');
    loadVersion.current++; // Discard any snapshot started before this change.
    mutationInFlight.current = true;
    setPending(true);
    try {
      setError('');
      setFeedback('');
      if (demo) {
        const d = structuredClone(data),
          stamp = new Date().toISOString(),
          [resource, id, action] = path.split('/'),
          values = (body || {}) as Record<string, unknown>;
        let event = resource === 'tasks' ? 'task_updated' : 'appointment_updated';
        if (resource === 'tasks' && !action && method !== 'DELETE') {
          if (id) {
            taskPatchSchema.parse(values);
            const old = d.tasks.find((t) => t.id === id);
            if (values.expected_updated_at && values.expected_updated_at !== old?.updated_at)
              throw new Error(
                'This task changed while you were editing. Reopen it to review the latest details.',
              );
            delete values.expected_updated_at;
          } else Object.assign(values, taskSchema.parse(values));
        }
        if (resource === 'appointments' && !action && method !== 'DELETE') {
          if (id) {
            appointmentPatchSchema.parse(values);
            const old = d.appointments.find((a) => a.id === id);
            if (values.expected_updated_at && values.expected_updated_at !== old?.updated_at)
              throw new Error(
                'This appointment changed while you were editing. Reopen it to review the latest details.',
              );
            delete values.expected_updated_at;
            const merged: Record<string, unknown> = { ...old, ...values };
            appointmentSchema.parse(
              Object.fromEntries(Object.keys(appointmentSchema.shape).map((k) => [k, merged[k]])),
            );
          } else Object.assign(values, appointmentSchema.parse(values));
        }
        if (resource === 'members' && method === 'DELETE') {
          if (id === DEMO_USER) throw new Error('The only owner cannot leave the circle.');
          for (const task of d.tasks) {
            if (task.assigned_to === id) {
              task.assigned_to = null;
              if (!['completed', 'cancelled'].includes(task.status)) task.status = 'unassigned';
            }
          }
          for (const a of d.appointments) {
            if (a.transportation_provider === id) {
              a.transportation_provider = null;
              a.transportation_status = 'needed_unassigned';
            }
            if (a.responsible_member === id) a.responsible_member = null;
          }
        }

        if (resource === 'tasks') {
          if (method === 'POST' && !id) {
            d.tasks.push({
              id: crypto.randomUUID(),
              circle_id: d.circle.id,
              created_by: DEMO_USER,
              created_at: stamp,
              updated_at: stamp,
              acknowledged_at: values.assigned_to === DEMO_USER ? stamp : null,
              completed_at: null,
              help_requested: false,
              status: values.assigned_to ? 'open' : 'unassigned',
              ...values,
            } as Task);
            event = 'task_created';
          } else if (method === 'DELETE') {
            if (d.role !== 'owner') throw new Error('Only a circle owner can delete tasks.');
            for (const completion of d.completions.filter((c) => c.task_id === id))
              localStorage.removeItem(`carecircle-files-${completion.id}`);
            d.completions = d.completions.filter((c) => c.task_id !== id);
            d.tasks = d.tasks.filter((t) => t.id !== id);
          } else {
            const t = d.tasks.find((t) => t.id === id);
            if (t) {
              if (action === 'claim') {
                t.assigned_to = DEMO_USER;
                t.status = 'open';
                t.acknowledged_at = stamp;
                event = 'task_claimed';
              } else {
                if (values.status === 'completed' && t.status !== 'completed') {
                  d.completions.push({
                    id: crypto.randomUUID(),
                    notes: '',
                    task_id: t.id,
                    completed_by: DEMO_USER,
                    completed_at: stamp,
                    occurrence_due_at: t.due_at,
                  });
                  event = 'task_completed';
                }
                if (t.status === 'completed' && values.status && values.status !== 'completed')
                  d.completions
                    .filter((c) => c.task_id === t.id && !c.undone_at)
                    .forEach((c) => {
                      c.undone_at = stamp;
                    });
                Object.assign(t, values, { updated_at: stamp });
                if (values.status && values.status !== 'completed') t.completed_at = null;
                if (values.acknowledged) t.acknowledged_at = stamp;
                if (values.status === 'needs_help') t.help_requested = true;
                if (values.status === 'completed') {
                  t.completed_at = stamp;
                  t.help_requested = false;
                  if (t.recurrence !== 'none' && t.due_at) {
                    t.due_at = new Date(
                      new Date(t.due_at).getTime() + (t.recurrence === 'daily' ? 1 : 7) * 86400000,
                    ).toISOString();
                    t.status = t.assigned_to ? 'open' : 'unassigned';
                    t.completed_at = null;
                    t.acknowledged_at = null;
                  }
                }
                if (!t.assigned_to && !['completed', 'cancelled'].includes(t.status))
                  t.status = 'unassigned';
              }
            }
          }
        }
        if (resource === 'completions') {
          const c = d.completions.find((c) => c.id === id);
          if (!c) throw new Error('Completion unavailable.');
          if (action === 'undo') {
            const t = d.tasks.find((t) => t.id === c.task_id)!;
            const latest = d.completions
              .filter((v) => v.task_id === t.id && !v.undone_at)
              .sort((a, b) => b.completed_at.localeCompare(a.completed_at))[0];
            if (latest.id !== c.id) throw new Error('Only the latest completion can be undone.');
            if (
              t.recurrence !== 'none' &&
              (t.updated_at > c.completed_at || !['open', 'unassigned'].includes(t.status))
            )
              throw new Error(
                'This recurring task has changed. Review it before changing its schedule.',
              );
            t.status = t.assigned_to ? 'open' : 'unassigned';
            t.completed_at = null;
            if (t.recurrence !== 'none') t.due_at = c.occurrence_due_at;
            t.updated_at = stamp;
            c.undone_at = stamp;
            event = 'task_reopened';
          } else {
            const notes = String(values.notes || '').trim();
            if (notes.length > 4000) throw new Error('Notes are too long.');
            c.notes = notes;
            event = 'completion_notes_updated';
          }
        }
        if (resource === 'appointments') {
          if (method === 'POST' && !id) {
            d.appointments.push({
              id: crypto.randomUUID(),
              circle_id: d.circle.id,
              created_at: stamp,
              updated_at: stamp,
              acknowledged_at: stamp,
              ...values,
            } as Appointment);
            event = 'appointment_created';
          } else if (method === 'DELETE')
            d.appointments = d.appointments.filter((a) => a.id !== id);
          else {
            const a = d.appointments.find((a) => a.id === id);
            if (a) {
              if (action === 'transportation') {
                a.transportation_provider = DEMO_USER;
                a.transportation_status = 'arranged';
                event = 'transportation_assigned';
              } else if (action === 'acknowledge') a.acknowledged_at = stamp;
              else Object.assign(a, values, { updated_at: stamp });
            }
          }
        }
        if (resource === 'activity') event = 'coordination_update';
        if (resource === 'members' && method === 'DELETE')
          d.members = d.members.filter((m) => m.user_id !== id);
        d.activity.unshift({
          id: crypto.randomUUID(),
          actor_id: DEMO_USER,
          action: event,
          resource_id: id || null,
          created_at: stamp,
          detail: resource === 'activity' ? String(values.message) : null,
        });
        localStorage.setItem('carecircle-demo-v1', JSON.stringify(d));
        setData(d);
        setUpdatedAt(stamp);
      } else {
        await api(`circles/${data.circle.id}/${path}`, method, body);
        if (!(await load())) {
          setFeedback('Your change was saved. Refresh to see the latest data.');
          return;
        }
      }
      setFeedback('Saved. Your circle is up to date.');
    } catch (e) {
      const message = e instanceof Error ? e.message : 'The change could not be saved.';
      setError(message);
      throw e;
    } finally {
      mutationInFlight.current = false;
      setPending(false);
    }
  };
  return {
    data,
    circles,
    error,
    feedback,
    setFeedback,
    setError,
    loading,
    load,
    mutate,
    pending,
    updatedAt,
    refreshError,
  };
}
