import { z } from 'zod';
const id = z.uuid();
const text = z.string().trim().max(2000);
const short = z.string().trim().min(1).max(160);
export const circleSchema = z
  .object({
    name: short,
    description: text.default(''),
    preferred_name: z.string().trim().min(1).max(80),
  })
  .strict();
export const circlePatchSchema = circleSchema.partial().strict();
export const taskSchema = z
  .object({
    title: short,
    description: text.default(''),
    assigned_to: id.nullable().default(null),
    due_at: z.iso.datetime({ offset: true }).nullable().default(null),
    priority: z.enum(['low', 'normal', 'high']).default('normal'),
    category: z
      .enum(['Everyday care', 'Errands', 'Home', 'Companionship', 'Other'])
      .default('Everyday care'),
    recurrence: z.enum(['none', 'daily', 'weekly']).default('none'),
  })
  .strict()
  .refine((x) => x.recurrence === 'none' || !!x.due_at, {
    message: 'Recurring tasks need a due date.',
    path: ['due_at'],
  });
export const taskPatchSchema = z
  .object({
    title: short.optional(),
    description: text.optional(),
    assigned_to: id.nullable().optional(),
    due_at: z.iso.datetime({ offset: true }).nullable().optional(),
    priority: z.enum(['low', 'normal', 'high']).optional(),
    category: z.enum(['Everyday care', 'Errands', 'Home', 'Companionship', 'Other']).optional(),
    recurrence: z.enum(['none', 'daily', 'weekly']).optional(),
    status: z
      .enum(['unassigned', 'open', 'in_progress', 'needs_help', 'completed', 'cancelled'])
      .optional(),
    help_requested: z.boolean().optional(),
    acknowledged: z.boolean().optional(),
    expected_updated_at: z.iso.datetime({ offset: true }).optional(),
  })
  .strict();
export const appointmentSchema = z
  .object({
    title: short,
    description: text.default(''),
    starts_at: z.iso.datetime({ offset: true }),
    location: z.string().trim().max(300).default(''),
    responsible_member: id.nullable().default(null),
    transportation_status: z
      .enum(['not_needed', 'needed_unassigned', 'arranged', 'completed'])
      .default('not_needed'),
    transportation_provider: id.nullable().default(null),
    preparation_notes: text.default(''),
    follow_up_notes: text.default(''),
  })
  .strict()
  .refine(
    (x) =>
      !['arranged', 'completed'].includes(x.transportation_status) || !!x.transportation_provider,
    { message: 'Choose a transportation provider.', path: ['transportation_provider'] },
  );
export const appointmentPatchSchema = z
  .object(appointmentSchema.shape)
  .partial()
  .extend({ expected_updated_at: z.iso.datetime({ offset: true }).optional() })
  .strict();
export const inviteSchema = z.object({ email: z.email().max(254) }).strict();
export const authSchema = z
  .object({
    email: z.email().max(254),
    password: z.string().min(10).max(128),
    display_name: z.string().trim().min(1).max(80).optional(),
    next: z
      .string()
      .regex(/^\/invitations\/[a-f0-9]{64}$/)
      .optional(),
  })
  .strict();
export const profileSchema = z.object({ display_name: z.string().trim().min(1).max(80) }).strict();
export const updateSchema = z.object({ message: z.string().trim().min(1).max(1000) }).strict();
export const uuidSchema = id;
