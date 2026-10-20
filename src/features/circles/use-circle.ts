'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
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
    [loading, setLoading] = useState(true);
  const mutationInFlight = useRef(false);
  const load = useCallback(async () => {
    try {
      setError('');
      if (demo) {
        const saved = localStorage.getItem('carecircle-demo-v1');
        let d: CircleData;
        try {
          d = saved ? JSON.parse(saved) : demoData();
        } catch {
          d = demoData();
        }
        setData(d);
        setCircles([d.circle]);
      } else {
        const cs = await api<Circle[]>('circles');
        setCircles(cs);
        const cid = circleId || cs[0]?.id;
        if (cid) setData(await api<CircleData>(`circles/${cid}`));
        else setData(null);
      }
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load your circle.');
      return false;
    } finally {
      setLoading(false);
    }
  }, [demo, circleId]);
  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    return () => clearTimeout(timer);
  }, [load]);
  const mutate = async (path: string, method: string, body?: unknown) => {
    if (!data) throw new Error('Open a care circle before making changes.');
    if (mutationInFlight.current) throw new Error('Please wait for the current change to finish.');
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
          if (id) taskPatchSchema.parse(values);
          else Object.assign(values, taskSchema.parse(values));
        }
        if (resource === 'appointments' && !action && method !== 'DELETE') {
          if (id) {
            appointmentPatchSchema.parse(values);
            const old = d.appointments.find((a) => a.id === id);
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
          } else if (method === 'DELETE') d.tasks = d.tasks.filter((t) => t.id !== id);
          else {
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
                    task_id: t.id,
                    completed_by: DEMO_USER,
                    completed_at: stamp,
                    occurrence_due_at: t.due_at,
                  });
                  event = 'task_completed';
                }
                Object.assign(t, values, { updated_at: stamp });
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
  return { data, circles, error, feedback, setFeedback, setError, loading, load, mutate, pending };
}
