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

// ─── Audit Actions ──────────────────────────────────────────────────
export const AuditAction = {
  LOGIN: 'LOGIN',
  REGISTER: 'REGISTER',
  BOARD_CREATED: 'BOARD_CREATED',
  BOARD_UPDATED: 'BOARD_UPDATED',
  BOARD_CLOSED: 'BOARD_CLOSED',
  BOARD_REOPENED: 'BOARD_REOPENED',
  BOARD_DELETED: 'BOARD_DELETED',
  MEMBER_ADDED: 'MEMBER_ADDED',
  MEMBER_REMOVED: 'MEMBER_REMOVED',
  COLUMN_CREATED_OR_UPDATED: 'COLUMN_CREATED_OR_UPDATED',
  COLUMN_DELETED: 'COLUMN_DELETED',
  TASK_CREATED: 'TASK_CREATED',
  TASK_UPDATED: 'TASK_UPDATED',
  TASK_DELETED: 'TASK_DELETED',
  DOCUMENT_UPLOADED: 'DOCUMENT_UPLOADED',
  DOCUMENT_UPDATED: 'DOCUMENT_UPDATED',
  DOCUMENT_REPLACED: 'DOCUMENT_REPLACED',
  DOCUMENT_DELETED: 'DOCUMENT_DELETED',
  TASK_DOCUMENT_UPLOADED: 'TASK_DOCUMENT_UPLOADED',
  TASK_DOCUMENT_DELETED: 'TASK_DOCUMENT_DELETED',
  APP_DOCUMENT_UPLOADED: 'APP_DOCUMENT_UPLOADED',
  APP_DOCUMENT_DELETED: 'APP_DOCUMENT_DELETED',
  COMPANY_DOCUMENT_UPLOADED: 'COMPANY_DOCUMENT_UPLOADED',
  COMPANY_DOCUMENT_DELETED: 'COMPANY_DOCUMENT_DELETED',
  COMPANY_CREATED: 'COMPANY_CREATED',
  COMPANY_UPDATED: 'COMPANY_UPDATED',
  COMPANY_DELETED: 'COMPANY_DELETED',
  MACHINE_CREATED: 'MACHINE_CREATED',
  MACHINE_UPDATED: 'MACHINE_UPDATED',
  MACHINE_DELETED: 'MACHINE_DELETED',
  MACHINE_DOCUMENT_UPLOADED: 'MACHINE_DOCUMENT_UPLOADED',
  MACHINE_MONITORING_UPDATED: 'MACHINE_MONITORING_UPDATED',
  MACHINE_CHECK_RUN: 'MACHINE_CHECK_RUN',
  APPLICATION_CREATED: 'APPLICATION_CREATED',
  APPLICATION_UPDATED: 'APPLICATION_UPDATED',
  APPLICATION_DELETED: 'APPLICATION_DELETED',
  USER_UPDATED: 'USER_UPDATED',
  USER_PASSWORD_RESET: 'USER_PASSWORD_RESET',
  USER_DEACTIVATED: 'USER_DEACTIVATED',
  USER_INVITED: 'USER_INVITED',
  AUDIT_CREATED: 'AUDIT_CREATED',
  AUDIT_DELETED: 'AUDIT_DELETED',
  MOCK_DATA_SEEDED: 'MOCK_DATA_SEEDED',
  TIME_CLOCK_IN: 'TIME_CLOCK_IN',
  TIME_CLOCK_OUT: 'TIME_CLOCK_OUT',
  TIME_ENTRY_CREATED: 'TIME_ENTRY_CREATED',
  TIME_ENTRY_UPDATED: 'TIME_ENTRY_UPDATED',
  TIME_ENTRY_DELETED: 'TIME_ENTRY_DELETED',
  MODULES_UPDATED: 'MODULES_UPDATED',
} as const;

// ─── Audit Entity Types ────────────────────────────────────────────
export const AuditEntity = {
  USER: 'user',
  BOARD: 'board',
  TASK: 'task',
  COLUMN: 'column',
  DOCUMENT: 'document',
  COMPANY: 'company',
  MACHINE: 'machine',
  APPLICATION: 'application',
  AUDIT: 'audit',
  SYSTEM: 'system',
  TIME_ENTRY: 'time_entry',
} as const;

// ─── Notification Types ────────────────────────────────────────────
export const NotificationType = {
  TASK_CREATED: 'task_created',
  TASK_ASSIGNED: 'task_assigned',
  TASK_STATUS_CHANGED: 'task_status_changed',
  TASK_DUE_REMINDER: 'task_due_reminder',
  MENTION: 'mention',
} as const;

// ─── Languages ─────────────────────────────────────────────────────
export const Languages = {
  ES: 'es',
  EN: 'en',
} as const;

export const ALL_LANGUAGES = [Languages.ES, Languages.EN] as const;
