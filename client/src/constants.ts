// ─── User Roles ─────────────────────────────────────────────────────
export const Roles = {
  ADMIN: 'ADMIN',
  MODULE_RESPONSIBLE: 'MODULE_RESPONSIBLE',
  MEMBER: 'MEMBER',
  VIEWER: 'VIEWER',
} as const;

export const ALL_ROLES = [Roles.ADMIN, Roles.MODULE_RESPONSIBLE, Roles.MEMBER, Roles.VIEWER] as const;

// ─── Task Priorities ────────────────────────────────────────────────
export const Priorities = {
  LOW: 'LOW',
  MEDIUM: 'MEDIUM',
  HIGH: 'HIGH',
  CRITICAL: 'CRITICAL',
} as const;

export const ALL_PRIORITIES = [Priorities.LOW, Priorities.MEDIUM, Priorities.HIGH, Priorities.CRITICAL] as const;

// ─── Board Status ───────────────────────────────────────────────────
export const BoardStatus = {
  OPEN: 'OPEN',
  CLOSED: 'CLOSED',
} as const;

// ─── Task Status ────────────────────────────────────────────────────
export const TaskStatus = {
  OPEN: 'OPEN',
  IN_PROGRESS: 'IN_PROGRESS',
  IN_REVIEW: 'IN_REVIEW',
  DONE: 'DONE',
  CANCELLED: 'CANCELLED',
} as const;

export const ALL_TASK_STATUSES = [
  TaskStatus.OPEN,
  TaskStatus.IN_PROGRESS,
  TaskStatus.IN_REVIEW,
  TaskStatus.DONE,
  TaskStatus.CANCELLED,
] as const;

// ─── Machine Status ────────────────────────────────────────────────
export const MachineStatus = {
  ACTIVE: 'ACTIVE',
  INACTIVE: 'INACTIVE',
  MAINTENANCE: 'MAINTENANCE',
} as const;

export const ALL_MACHINE_STATUSES = [
  MachineStatus.ACTIVE,
  MachineStatus.INACTIVE,
  MachineStatus.MAINTENANCE,
] as const;

// ─── Document Entity Types ─────────────────────────────────────────
export const DocEntityType = {
  GENERAL: 'general',
  MACHINE: 'machine',
  APPLICATION: 'application',
  COMPANY: 'company',
} as const;
