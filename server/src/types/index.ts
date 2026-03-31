import type { Request } from 'express';
import type { Knex } from 'knex';

// ─── Database Row Types ─────────────────────────────────────────────

export interface Role {
  name: string;
  description: string | null;
}

export interface Company {
  id: string;
  name: string;
  description: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface User {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  avatar: Buffer | null;
  lang_preference: 'es' | 'en';
  active: boolean;
  company_id: string | null;
  default_board_id: string | null;
  created_at: Date;
  updated_at: Date;
}

export type UserRole = 'ADMIN' | 'MODULE_RESPONSIBLE' | 'MEMBER' | 'VIEWER';

export type BoardStatus = 'OPEN' | 'CLOSED';

export interface Board {
  id: string;
  name: string;
  description: string | null;
  status: BoardStatus;
  start_date: string | null;
  end_date: string | null;
  created_by: string;
  created_at: Date;
  updated_at: Date;
}

export interface BoardMember {
  id: string;
  board_id: string;
  user_id: string;
  role_in_board: UserRole;
  added_at: Date;
}

export interface Column {
  id: string;
  board_id: string;
  name: string;
  position: number;
  color: string;
  is_closed_state: boolean;
  created_at: Date;
}

export interface Application {
  id: string;
  board_id: string;
  name: string;
  responsible_id: string;
  machine_id: string | null;
  created_at: Date;
}

export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type TaskStatus = 'OPEN' | 'IN_PROGRESS' | 'IN_REVIEW' | 'DONE' | 'CANCELLED';

export interface Task {
  id: string;
  board_id: string;
  column_id: string;
  application_id: string;
  title: string;
  description: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  assignee_id: string | null;
  responsible_id: string | null;
  created_by: string;
  due_date: string | null;
  estimated_hours: number | null;
  dedicated_hours: number | null;
  position: number;
  created_at: Date;
  updated_at: Date;
}

export interface TaskTag {
  id: string;
  task_id: string;
  label: string;
  color: string;
}

export interface TaskImage {
  id: string;
  task_id: string;
  filename: string;
  mimetype: string;
  data: Buffer;
  uploaded_by: string | null;
  created_at: Date;
}

export interface TaskComment {
  id: string;
  task_id: string;
  user_id: string;
  content: string;
  created_at: Date;
  updated_at: Date;
}

export interface TaskHistory {
  id: string;
  task_id: string;
  user_id: string;
  action: string;
  old_value: string | null;
  new_value: string | null;
  created_at: Date;
}

export type MachineStatus = 'ACTIVE' | 'INACTIVE' | 'MAINTENANCE';
export type MachineCheckStatus = 'ONLINE' | 'OFFLINE' | 'ERROR' | 'UNKNOWN';

export interface Machine {
  id: string;
  name: string;
  description: string | null;
  location: string | null;
  status: MachineStatus;
  check_command: string | null;
  check_interval: number;
  check_enabled: boolean;
  check_status: MachineCheckStatus;
  last_check_at: Date | null;
  last_check_output: string | null;
  created_at: Date;
  updated_at: Date;
  companies?: { id: string; name: string }[];
}

export type DocumentEntityType = 'general' | 'machine' | 'application' | 'company';

export interface Document {
  id: string;
  entity_type: DocumentEntityType;
  entity_id: string | null;
  filename: string;
  mimetype: string;
  data: Buffer;
  comment: string | null;
  uploaded_by: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface Notification {
  id: string;
  user_id: string;
  type: string;
  data: Record<string, unknown> | null;
  read: boolean;
  created_at: Date;
}

export interface EmailTemplate {
  id: string;
  type: string;
  subject_es: string | null;
  subject_en: string | null;
  body_es: string | null;
  body_en: string | null;
  updated_at: Date;
}

export interface Invitation {
  id: string;
  email: string;
  token: string;
  role: UserRole;
  invited_by: string;
  expires_at: Date;
  used: boolean;
  created_at: Date;
}

export interface AuditLog {
  id: string;
  user_id: string | null;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  details: Record<string, unknown> | null;
  ip_address: string | null;
  created_at: Date;
}

export interface TimeEntry {
  id: string;
  user_id: string;
  clock_in: Date;
  clock_out: Date | null;
  created_at: Date;
  updated_at: Date;
}

// ─── Express Extensions ─────────────────────────────────────────────

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
}

export interface AuthRequest extends Request {
  user: AuthUser;
}

// ─── Knex Augmentation ──────────────────────────────────────────────

declare module 'knex/types/tables' {
  interface Tables {
    roles: Knex.CompositeTableType<Role, Partial<Role>, Partial<Role>>;
    companies: Knex.CompositeTableType<Company, Partial<Company>, Partial<Company>>;
    users: Knex.CompositeTableType<User, Partial<User>, Partial<User>>;
    boards: Knex.CompositeTableType<Board, Partial<Board>, Partial<Board>>;
    board_members: Knex.CompositeTableType<BoardMember, Partial<BoardMember>, Partial<BoardMember>>;
    columns: Knex.CompositeTableType<Column, Partial<Column>, Partial<Column>>;
    applications: Knex.CompositeTableType<Application, Partial<Application>, Partial<Application>>;
    tasks: Knex.CompositeTableType<Task, Partial<Task>, Partial<Task>>;
    task_tags: Knex.CompositeTableType<TaskTag, Partial<TaskTag>, Partial<TaskTag>>;
    task_images: Knex.CompositeTableType<TaskImage, Partial<TaskImage>, Partial<TaskImage>>;
    task_comments: Knex.CompositeTableType<TaskComment, Partial<TaskComment>, Partial<TaskComment>>;
    task_history: Knex.CompositeTableType<TaskHistory, Partial<TaskHistory>, Partial<TaskHistory>>;
    machines: Knex.CompositeTableType<Machine, Partial<Machine>, Partial<Machine>>;
    documents: Knex.CompositeTableType<Document, Partial<Document>, Partial<Document>>;
    notifications: Knex.CompositeTableType<
      Notification,
      Partial<Notification>,
      Partial<Notification>
    >;
    email_templates: Knex.CompositeTableType<
      EmailTemplate,
      Partial<EmailTemplate>,
      Partial<EmailTemplate>
    >;
    token_blacklist: Knex.CompositeTableType<
      { id: string; token: string; created_at: Date },
      Partial<{ id: string; token: string; created_at: Date }>,
      Partial<{ id: string; token: string; created_at: Date }>
    >;
    invitations: Knex.CompositeTableType<Invitation, Partial<Invitation>, Partial<Invitation>>;
    audit_logs: Knex.CompositeTableType<AuditLog, Partial<AuditLog>, Partial<AuditLog>>;
    time_entries: Knex.CompositeTableType<TimeEntry, Partial<TimeEntry>, Partial<TimeEntry>>;
  }
}
