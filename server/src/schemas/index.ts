import { z } from 'zod';
import { ALL_LANGUAGES, ALL_MACHINE_STATUSES, ALL_PRIORITIES, ALL_ROLES, ALL_TASK_STATUSES } from '../constants';

export const loginSchema = z.object({
  body: z.object({
    email: z.string().email(),
    password: z.string().min(6),
  }),
});

export const registerSchema = z.object({
  body: z.object({
    name: z.string().min(2).max(255),
    email: z.string().email(),
    password: z
      .string()
      .min(8)
      .regex(
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
        'Password must include uppercase, lowercase and number',
      ),
    lang_preference: z.enum(ALL_LANGUAGES).optional(),
    invitation_token: z.string().min(1),
  }),
});

export const inviteSchema = z.object({
  body: z.object({
    email: z.string().email(),
    role: z.enum(ALL_ROLES),
  }),
});

export const updateProfileSchema = z.object({
  body: z.object({
    name: z.string().min(2).max(255).optional(),
    lang_preference: z.enum(ALL_LANGUAGES).optional(),
    default_board_id: z.string().uuid().nullable().optional(),
  }),
});

export const changePasswordSchema = z.object({
  body: z.object({
    old_password: z.string().min(1),
    new_password: z
      .string()
      .min(8)
      .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/),
  }),
});

export const updateUserSchema = z.object({
  body: z.object({
    name: z.string().min(2).max(255).optional(),
    role: z.enum(ALL_ROLES).optional(),
    lang_preference: z.enum(ALL_LANGUAGES).optional(),
    active: z.boolean().optional(),
  }),
  params: z.object({ id: z.string().uuid() }),
});

export const adminResetPasswordSchema = z.object({
  body: z.object({
    new_password: z
      .string()
      .min(8)
      .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/),
  }),
  params: z.object({ id: z.string().uuid() }),
});

export const boardSchema = z.object({
  body: z.object({
    name: z.string().min(1).max(255),
    description: z.string().optional(),
    start_date: z.string().optional().nullable(),
    end_date: z.string().optional().nullable(),
    company_ids: z.array(z.string().uuid()).min(1),
  }),
});

export const columnSchema = z.object({
  body: z.object({
    name: z.string().min(1).max(255),
    color: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/)
      .optional(),
    is_closed_state: z.boolean().optional(),
  }),
});

export const applicationSchema = z.object({
  body: z.object({
    name: z.string().min(1).max(255),
    responsible_id: z.string().uuid(),
    machine_id: z.string().uuid(),
    company_id: z.string().uuid(),
  }),
});

export const taskSchema = z.object({
  body: z.object({
    title: z.string().min(1).max(500),
    description: z.string().optional(),
    priority: z.enum(ALL_PRIORITIES).optional(),
    status: z.enum(ALL_TASK_STATUSES).optional(),
    column_id: z.string().uuid(),
    application_id: z.string().uuid(),
    assignee_id: z.string().uuid().nullable().optional(),
    due_date: z.string().optional().nullable(),
    tags: z
      .array(
        z.object({
          label: z.string().min(1).max(100),
          color: z
            .string()
            .regex(/^#[0-9a-fA-F]{6}$/)
            .optional(),
        }),
      )
      .optional(),
  }),
});

export const moveTaskSchema = z.object({
  body: z.object({
    column_id: z.string().uuid(),
    position: z.number().int().min(0),
  }),
});

export const commentSchema = z.object({
  body: z.object({
    content: z.string().min(1).max(10000),
  }),
});

export const boardMemberSchema = z.object({
  body: z.object({
    user_id: z.string().uuid(),
    role_in_board: z.enum(ALL_ROLES).optional(),
  }),
});

export const reorderColumnsSchema = z.object({
  body: z.object({
    ordered_ids: z.array(z.string().uuid()).min(1),
  }),
});

export const companySchema = z.object({
  body: z.object({
    name: z.string().min(1).max(255),
    description: z.string().optional(),
  }),
});

export const machineSchema = z.object({
  body: z.object({
    name: z.string().min(1).max(255),
    responsible_company_id: z.string().uuid(),
    company_ids: z.array(z.string().uuid()).optional(),
    description: z.string().optional(),
    location: z.string().max(255).optional().nullable(),
    status: z.enum(ALL_MACHINE_STATUSES).optional(),
  }),
});

export const machineMonitoringSchema = z.object({
  body: z.object({
    check_command: z.string().max(500).optional().nullable(),
    check_interval: z.number().int().min(30).max(86400).optional(),
    check_enabled: z.boolean().optional(),
  }),
});

export const modulesSchema = z.object({
  body: z.object({
    dashboard: z.boolean().optional(),
    boards: z.boolean().optional(),
    my_tasks: z.boolean().optional(),
    companies: z.boolean().optional(),
    machines: z.boolean().optional(),
    applications: z.boolean().optional(),
    documents: z.boolean().optional(),
    audits: z.boolean().optional(),
    notifications: z.boolean().optional(),
    time_tracking: z.boolean().optional(),
  }),
});
