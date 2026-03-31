/**
 * Unified idempotent schema — safe to re-run on an existing database.
 *
 * Every object is guarded by IF NOT EXISTS / hasTable / hasColumn so that
 * re-running the migration only adds missing objects and never touches data.
 *
 * Partitioned tables (RANGE on created_at):
 *   - audit_logs
 *   - task_history
 *   - notifications
 *   - token_blacklist
 *
 * Requires PostgreSQL 12+.
 *
 * @param {import('knex').Knex} knex
 */
export async function up(knex) {
  // ============================================================
  // Helper: create table only if it doesn't exist
  // ============================================================
  async function createIfNotExists(tableName, builder) {
    if (!(await knex.schema.hasTable(tableName))) {
      await knex.schema.createTable(tableName, builder);
    }
  }

  // Helper: add column only if it doesn't exist
  async function addColumnIfNotExists(tableName, columnName, alterFn) {
    if (!(await knex.schema.hasColumn(tableName, columnName))) {
      await knex.schema.alterTable(tableName, alterFn);
    }
  }

  // Helper: create index only if it doesn't exist
  async function createIndexIfNotExists(sql) {
    const ifNotExists = sql.replace(/CREATE INDEX /i, 'CREATE INDEX IF NOT EXISTS ');
    await knex.raw(ifNotExists);
  }

  // ============================================================
  // 0. Extensions & partition helper functions
  // ============================================================

  await knex.raw('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"');

  await knex.raw(`
    CREATE OR REPLACE FUNCTION create_monthly_partition(
      parent_table TEXT,
      partition_date TIMESTAMP
    ) RETURNS VOID AS $$
    DECLARE
      partition_name TEXT;
      start_date TEXT;
      end_date TEXT;
    BEGIN
      partition_name := parent_table || '_y' || to_char(partition_date, 'YYYY') || 'm' || to_char(partition_date, 'MM');
      start_date := to_char(date_trunc('month', partition_date), 'YYYY-MM-DD');
      end_date := to_char(date_trunc('month', partition_date) + interval '1 month', 'YYYY-MM-DD');

      IF NOT EXISTS (SELECT 1 FROM pg_class WHERE relname = partition_name) THEN
        EXECUTE format(
          'CREATE TABLE IF NOT EXISTS %I PARTITION OF %I FOR VALUES FROM (%L) TO (%L)',
          partition_name, parent_table, start_date, end_date
        );
      END IF;
    END;
    $$ LANGUAGE plpgsql
  `);

  await knex.raw(`
    CREATE OR REPLACE FUNCTION ensure_monthly_partitions(
      parent_table TEXT,
      months_back INTEGER DEFAULT 12,
      months_ahead INTEGER DEFAULT 3
    ) RETURNS VOID AS $$
    DECLARE
      d DATE;
    BEGIN
      FOR d IN
        SELECT generate_series(
          date_trunc('month', now()) - (months_back || ' months')::interval,
          date_trunc('month', now()) + (months_ahead || ' months')::interval,
          '1 month'::interval
        )::date
      LOOP
        PERFORM create_monthly_partition(parent_table, d);
      END LOOP;
    END;
    $$ LANGUAGE plpgsql
  `);

  await knex.raw(`
    CREATE OR REPLACE FUNCTION maintain_partitions() RETURNS VOID AS $$
    BEGIN
      PERFORM ensure_monthly_partitions('audit_logs', 0, 6);
      PERFORM ensure_monthly_partitions('task_history', 0, 6);
      PERFORM ensure_monthly_partitions('notifications', 0, 6);
      PERFORM ensure_monthly_partitions('token_blacklist', 0, 6);
    END;
    $$ LANGUAGE plpgsql
  `);

  // ============================================================
  // 1. Sequences
  // ============================================================

  await knex.raw('CREATE SEQUENCE IF NOT EXISTS task_number_seq START 1');

  // ============================================================
  // 2. Enums (create only if missing)
  // ============================================================

  await knex.raw(`
    DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'machine_status_enum') THEN
        CREATE TYPE machine_status_enum AS ENUM ('ACTIVE','INACTIVE','MAINTENANCE');
      END IF;
    END $$
  `);

  await knex.raw(`
    DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'board_status_enum') THEN
        CREATE TYPE board_status_enum AS ENUM ('OPEN','CLOSED');
      END IF;
    END $$
  `);

  // ============================================================
  // 3. Regular tables
  // ============================================================

  // --- Roles ---
  await createIfNotExists('roles', (table) => {
    table.string('name', 50).primary();
    table.text('description');
  });

  // Seed roles (ignore duplicates)
  for (const role of [
    { name: 'ADMIN', description: 'Full access to all features' },
    { name: 'MODULE_RESPONSIBLE', description: 'Can manage tasks for their applications' },
    { name: 'MEMBER', description: 'Can edit assignee, add comments and images' },
    { name: 'VIEWER', description: 'Read-only access' },
  ]) {
    const exists = await knex('roles').where({ name: role.name }).first();
    if (!exists) await knex('roles').insert(role);
  }

  // --- Folders ---
  await createIfNotExists('folders', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('uuid_generate_v4()'));
    table.string('name', 255).notNullable();
    table.string('entity_type', 50).notNullable();
    table.timestamp('created_at').defaultTo(knex.fn.now());
  });

  // --- Companies ---
  await createIfNotExists('companies', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('uuid_generate_v4()'));
    table.string('name', 255).notNullable();
    table.text('description');
    table.uuid('folder_id').references('id').inTable('folders').onDelete('SET NULL');
    table.timestamp('created_at').defaultTo(knex.fn.now());
    table.timestamp('updated_at').defaultTo(knex.fn.now());
  });

  // --- Machines ---
  await createIfNotExists('machines', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('uuid_generate_v4()'));
    table.string('name', 255).notNullable();
    table.text('description');
    table.string('location', 255);
    table
      .enum('status', ['ACTIVE', 'INACTIVE', 'MAINTENANCE'], {
        useNative: true,
        enumName: 'machine_status_enum',
        existingType: true,
      })
      .notNullable()
      .defaultTo('ACTIVE');
    table.string('check_command', 500);
    table.integer('check_interval').defaultTo(60);
    table.boolean('check_enabled').defaultTo(false);
    table.string('check_status', 20).defaultTo('UNKNOWN');
    table.timestamp('last_check_at');
    table.text('last_check_output');
    table
      .uuid('responsible_company_id')
      .notNullable()
      .references('id')
      .inTable('companies')
      .onDelete('SET NULL');
    table.uuid('folder_id').references('id').inTable('folders').onDelete('SET NULL');
    table.timestamp('created_at').defaultTo(knex.fn.now());
    table.timestamp('updated_at').defaultTo(knex.fn.now());
  });

  // Add responsible_company_id if table existed before this column was added
  await addColumnIfNotExists('machines', 'responsible_company_id', (table) => {
    table.uuid('responsible_company_id').references('id').inTable('companies').onDelete('SET NULL');
  });

  // --- Machine Companies (M:N) ---
  await createIfNotExists('machine_companies', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('uuid_generate_v4()'));
    table.uuid('machine_id').notNullable().references('id').inTable('machines').onDelete('CASCADE');
    table
      .uuid('company_id')
      .notNullable()
      .references('id')
      .inTable('companies')
      .onDelete('CASCADE');
    table.unique(['machine_id', 'company_id']);
  });

  // --- Users ---
  await createIfNotExists('users', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('uuid_generate_v4()'));
    table.string('name', 255).notNullable();
    table.string('email', 255).notNullable().unique();
    table.string('password_hash', 255).notNullable();
    table
      .enum('role', ['ADMIN', 'MODULE_RESPONSIBLE', 'MEMBER', 'VIEWER'])
      .notNullable()
      .defaultTo('MEMBER');
    table.binary('avatar');
    table.enum('lang_preference', ['es', 'en']).defaultTo('es');
    table.boolean('active').defaultTo(true);
    table.uuid('company_id').references('id').inTable('companies').onDelete('SET NULL');
    table.uuid('default_board_id');
    table.jsonb('notification_preferences').defaultTo(
      JSON.stringify({
        task_created: true,
        task_assigned: true,
        task_status_changed: true,
        task_due_reminder: true,
        mention: true,
      }),
    );
    table.uuid('email_unsubscribe_token').defaultTo(knex.raw('uuid_generate_v4()')).unique();
    table.timestamp('created_at').defaultTo(knex.fn.now());
    table.timestamp('updated_at').defaultTo(knex.fn.now());
  });

  // --- Boards ---
  await createIfNotExists('boards', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('uuid_generate_v4()'));
    table.string('name', 255).notNullable();
    table.text('description');
    table
      .enum('status', ['OPEN', 'CLOSED'], {
        useNative: true,
        enumName: 'board_status_enum',
        existingType: true,
      })
      .notNullable()
      .defaultTo('OPEN');
    table.date('start_date');
    table.date('end_date');
    table.uuid('created_by').notNullable().references('id').inTable('users').onDelete('CASCADE');
    table.timestamp('created_at').defaultTo(knex.fn.now());
    table.timestamp('updated_at').defaultTo(knex.fn.now());
  });

  // Add FK for default_board_id (safe: ignores if FK already exists)
  try {
    await knex.schema.alterTable('users', (table) => {
      table.foreign('default_board_id').references('id').inTable('boards').onDelete('SET NULL');
    });
  } catch {
    /* FK already exists */
  }

  // --- Board Members ---
  await createIfNotExists('board_members', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('uuid_generate_v4()'));
    table.uuid('board_id').notNullable().references('id').inTable('boards').onDelete('CASCADE');
    table.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
    table
      .enum('role_in_board', ['ADMIN', 'MODULE_RESPONSIBLE', 'MEMBER', 'VIEWER'])
      .defaultTo('MEMBER');
    table.timestamp('added_at').defaultTo(knex.fn.now());
    table.unique(['board_id', 'user_id']);
  });

  // --- Board Companies (M:N) ---
  await createIfNotExists('board_companies', (table) => {
    table.uuid('board_id').notNullable().references('id').inTable('boards').onDelete('CASCADE');
    table
      .uuid('company_id')
      .notNullable()
      .references('id')
      .inTable('companies')
      .onDelete('CASCADE');
    table.primary(['board_id', 'company_id']);
    table.timestamps(true, true);
  });

  // --- Columns ---
  await createIfNotExists('columns', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('uuid_generate_v4()'));
    table.uuid('board_id').notNullable().references('id').inTable('boards').onDelete('CASCADE');
    table.string('name', 255).notNullable();
    table.integer('position').notNullable().defaultTo(0);
    table.string('color', 7).defaultTo('#6b7280');
    table.boolean('is_closed_state').defaultTo(false);
    table.boolean('is_initial_state').defaultTo(false);
    table.timestamp('created_at').defaultTo(knex.fn.now());
  });

  // --- Applications ---
  await createIfNotExists('applications', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('uuid_generate_v4()'));
    table.uuid('board_id').notNullable().references('id').inTable('boards').onDelete('CASCADE');
    table.string('name', 255).notNullable();
    table
      .uuid('responsible_id')
      .notNullable()
      .references('id')
      .inTable('users')
      .onDelete('CASCADE');
    table
      .uuid('machine_id')
      .notNullable()
      .references('id')
      .inTable('machines')
      .onDelete('CASCADE');
    table
      .uuid('company_id')
      .notNullable()
      .references('id')
      .inTable('companies')
      .onDelete('SET NULL');
    table.uuid('folder_id').references('id').inTable('folders').onDelete('SET NULL');
    table.timestamp('created_at').defaultTo(knex.fn.now());
  });

  // Add company_id if table existed before this column was added
  await addColumnIfNotExists('applications', 'company_id', (table) => {
    table.uuid('company_id').references('id').inTable('companies').onDelete('SET NULL');
  });

  // --- Tasks ---
  await createIfNotExists('tasks', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('uuid_generate_v4()'));
    table.uuid('board_id').notNullable().references('id').inTable('boards').onDelete('CASCADE');
    table.uuid('column_id').notNullable().references('id').inTable('columns').onDelete('CASCADE');
    table
      .uuid('application_id')
      .notNullable()
      .references('id')
      .inTable('applications')
      .onDelete('CASCADE');
    table.string('title', 500).notNullable();
    table.text('description');
    table.enum('priority', ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).notNullable().defaultTo('MEDIUM');
    table
      .enum('status', ['OPEN', 'IN_PROGRESS', 'IN_REVIEW', 'DONE', 'CANCELLED'])
      .notNullable()
      .defaultTo('OPEN');
    table.uuid('assignee_id').references('id').inTable('users').onDelete('SET NULL');
    table.uuid('responsible_id').references('id').inTable('users').onDelete('SET NULL');
    table.uuid('created_by').notNullable().references('id').inTable('users').onDelete('CASCADE');
    table.date('due_date');
    table.integer('position').notNullable().defaultTo(0);
    table
      .integer('task_number')
      .unique()
      .notNullable()
      .defaultTo(knex.raw("nextval('task_number_seq')"));
    table.float('estimated_hours').defaultTo(0);
    table.float('dedicated_hours').defaultTo(0);
    table.timestamp('created_at').defaultTo(knex.fn.now());
    table.timestamp('updated_at').defaultTo(knex.fn.now());
  });

  // Add columns if table existed before
  await addColumnIfNotExists('tasks', 'estimated_hours', (table) => {
    table.float('estimated_hours').defaultTo(0);
  });
  await addColumnIfNotExists('tasks', 'dedicated_hours', (table) => {
    table.float('dedicated_hours').defaultTo(0);
  });

  // --- Task Tags ---
  await createIfNotExists('task_tags', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('uuid_generate_v4()'));
    table.uuid('task_id').notNullable().references('id').inTable('tasks').onDelete('CASCADE');
    table.string('label', 100).notNullable();
    table.string('color', 7).defaultTo('#3b82f6');
  });

  // --- Task Images ---
  await createIfNotExists('task_images', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('uuid_generate_v4()'));
    table.uuid('task_id').notNullable().references('id').inTable('tasks').onDelete('CASCADE');
    table.string('filename', 255).notNullable();
    table.string('mimetype', 100).notNullable();
    table.binary('data').notNullable();
    table.uuid('uploaded_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamp('created_at').defaultTo(knex.fn.now());
  });

  // --- Task Comments ---
  await createIfNotExists('task_comments', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('uuid_generate_v4()'));
    table.uuid('task_id').notNullable().references('id').inTable('tasks').onDelete('CASCADE');
    table.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
    table.text('content').notNullable();
    table.timestamp('created_at').defaultTo(knex.fn.now());
    table.timestamp('updated_at').defaultTo(knex.fn.now());
  });

  // --- Documents ---
  await createIfNotExists('documents', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('uuid_generate_v4()'));
    table.string('entity_type', 50).notNullable();
    table.uuid('entity_id');
    table.string('filename', 255).notNullable();
    table.string('mimetype', 100).notNullable();
    table.binary('data').notNullable();
    table.text('comment');
    table.uuid('uploaded_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamp('created_at').defaultTo(knex.fn.now());
    table.timestamp('updated_at').defaultTo(knex.fn.now());
  });

  // --- Email Templates ---
  await createIfNotExists('email_templates', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('uuid_generate_v4()'));
    table.string('type', 50).notNullable().unique();
    table.string('subject_es', 500);
    table.string('subject_en', 500);
    table.text('body_es');
    table.text('body_en');
    table.timestamp('updated_at').defaultTo(knex.fn.now());
  });

  // --- Invitations ---
  await createIfNotExists('invitations', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('uuid_generate_v4()'));
    table.string('email', 255).notNullable();
    table.string('token', 255).notNullable().unique();
    table.enum('role', ['ADMIN', 'MODULE_RESPONSIBLE', 'MEMBER', 'VIEWER']).notNullable();
    table.uuid('invited_by').notNullable().references('id').inTable('users').onDelete('CASCADE');
    table.timestamp('expires_at').notNullable();
    table.boolean('used').defaultTo(false);
    table.timestamp('created_at').defaultTo(knex.fn.now());
  });

  // --- Audits ---
  await createIfNotExists('audits', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('uuid_generate_v4()'));
    table.string('name', 255).notNullable();
    table.date('start_date').notNullable();
    table.date('end_date').notNullable();
    table.jsonb('filters');
    table.uuid('created_by').notNullable().references('id').inTable('users').onDelete('CASCADE');
    table.timestamp('created_at').defaultTo(knex.fn.now());
  });

  // --- Audit Documents ---
  await createIfNotExists('audit_documents', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('uuid_generate_v4()'));
    table.uuid('audit_id').notNullable().references('id').inTable('audits').onDelete('CASCADE');
    table
      .uuid('document_id')
      .notNullable()
      .references('id')
      .inTable('documents')
      .onDelete('CASCADE');
    table.string('doc_type', 50).notNullable();
  });

  // --- App Settings ---
  await createIfNotExists('app_settings', (table) => {
    table.string('key').primary();
    table.jsonb('value').notNullable().defaultTo('{}');
    table.timestamp('created_at').defaultTo(knex.fn.now());
    table.timestamp('updated_at').defaultTo(knex.fn.now());
  });

  // --- Time Entries (fichaje) ---
  await createIfNotExists('time_entries', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('uuid_generate_v4()'));
    table.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
    table.timestamp('clock_in').notNullable().defaultTo(knex.fn.now());
    table.timestamp('clock_out');
    table.timestamp('created_at').defaultTo(knex.fn.now());
    table.timestamp('updated_at').defaultTo(knex.fn.now());
  });

  // ============================================================
  // 4. Partitioned tables (RANGE on created_at)
  // ============================================================

  const partitionedTables = [
    {
      name: 'audit_logs',
      sql: `CREATE TABLE audit_logs (
        id UUID DEFAULT uuid_generate_v4(),
        user_id UUID,
        action VARCHAR(100) NOT NULL,
        entity_type VARCHAR(50),
        entity_id UUID,
        details JSONB,
        ip_address VARCHAR(45),
        created_at TIMESTAMP NOT NULL DEFAULT now(),
        PRIMARY KEY (id, created_at)
      ) PARTITION BY RANGE (created_at)`,
    },
    {
      name: 'task_history',
      sql: `CREATE TABLE task_history (
        id UUID DEFAULT uuid_generate_v4(),
        task_id UUID NOT NULL,
        user_id UUID NOT NULL,
        action VARCHAR(50) NOT NULL,
        old_value TEXT,
        new_value TEXT,
        created_at TIMESTAMP NOT NULL DEFAULT now(),
        PRIMARY KEY (id, created_at)
      ) PARTITION BY RANGE (created_at)`,
    },
    {
      name: 'notifications',
      sql: `CREATE TABLE notifications (
        id UUID DEFAULT uuid_generate_v4(),
        user_id UUID NOT NULL,
        type VARCHAR(50) NOT NULL,
        data JSONB,
        read BOOLEAN DEFAULT false,
        created_at TIMESTAMP NOT NULL DEFAULT now(),
        PRIMARY KEY (id, created_at)
      ) PARTITION BY RANGE (created_at)`,
    },
    {
      name: 'token_blacklist',
      sql: `CREATE TABLE token_blacklist (
        id UUID DEFAULT uuid_generate_v4(),
        token TEXT NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT now(),
        PRIMARY KEY (id, created_at)
      ) PARTITION BY RANGE (created_at)`,
    },
  ];

  for (const pt of partitionedTables) {
    if (!(await knex.schema.hasTable(pt.name))) {
      await knex.raw(pt.sql);
    }
  }

  // ============================================================
  // 5. Create / extend partitions (12 months back + 12 months ahead)
  // ============================================================

  await knex.raw(`SELECT ensure_monthly_partitions('audit_logs', 12, 12)`);
  await knex.raw(`SELECT ensure_monthly_partitions('task_history', 12, 12)`);
  await knex.raw(`SELECT ensure_monthly_partitions('notifications', 12, 12)`);
  await knex.raw(`SELECT ensure_monthly_partitions('token_blacklist', 12, 12)`);

  // ============================================================
  // 6. Indexes (all with IF NOT EXISTS)
  // ============================================================

  const indexes = [
    // audit_logs
    'CREATE INDEX idx_audit_logs_user_id ON audit_logs (user_id)',
    'CREATE INDEX idx_audit_logs_action ON audit_logs (action)',
    'CREATE INDEX idx_audit_logs_entity ON audit_logs (entity_type, entity_id)',
    'CREATE INDEX idx_audit_logs_created_at ON audit_logs (created_at)',
    // task_history
    'CREATE INDEX idx_task_history_task_id ON task_history (task_id)',
    'CREATE INDEX idx_task_history_user_id ON task_history (user_id)',
    'CREATE INDEX idx_task_history_created_at ON task_history (created_at)',
    // notifications
    'CREATE INDEX idx_notifications_user_id ON notifications (user_id)',
    'CREATE INDEX idx_notifications_user_read ON notifications (user_id, read)',
    'CREATE INDEX idx_notifications_created_at ON notifications (created_at)',
    // token_blacklist
    'CREATE INDEX idx_token_blacklist_token ON token_blacklist USING hash (token)',
    'CREATE INDEX idx_token_blacklist_created_at ON token_blacklist (created_at)',
    // folders
    'CREATE INDEX idx_folders_entity_type ON folders (entity_type)',
    // companies
    'CREATE INDEX idx_companies_name ON companies (name)',
    'CREATE INDEX idx_companies_folder_id ON companies (folder_id)',
    // machines
    'CREATE INDEX idx_machines_status ON machines (status)',
    'CREATE INDEX idx_machines_name ON machines (name)',
    'CREATE INDEX idx_machines_folder_id ON machines (folder_id)',
    'CREATE INDEX idx_machines_check_enabled ON machines (check_enabled) WHERE check_enabled = true',
    'CREATE INDEX idx_machines_responsible_company_id ON machines (responsible_company_id)',
    // users
    'CREATE INDEX idx_users_company_id ON users (company_id)',
    'CREATE INDEX idx_users_active ON users (active)',
    'CREATE INDEX idx_users_role ON users (role)',
    // boards
    'CREATE INDEX idx_boards_created_by ON boards (created_by)',
    'CREATE INDEX idx_boards_status ON boards (status)',
    // columns
    'CREATE INDEX idx_columns_board_id ON columns (board_id)',
    // applications
    'CREATE INDEX idx_applications_board_id ON applications (board_id)',
    'CREATE INDEX idx_applications_responsible_id ON applications (responsible_id)',
    'CREATE INDEX idx_applications_machine_id ON applications (machine_id)',
    'CREATE INDEX idx_applications_folder_id ON applications (folder_id)',
    'CREATE INDEX idx_applications_company_id ON applications (company_id)',
    // tasks
    'CREATE INDEX idx_tasks_board_id ON tasks (board_id)',
    'CREATE INDEX idx_tasks_column_id ON tasks (column_id)',
    'CREATE INDEX idx_tasks_application_id ON tasks (application_id)',
    'CREATE INDEX idx_tasks_assignee_id ON tasks (assignee_id)',
    'CREATE INDEX idx_tasks_responsible_id ON tasks (responsible_id)',
    'CREATE INDEX idx_tasks_status ON tasks (status)',
    'CREATE INDEX idx_tasks_priority ON tasks (priority)',
    'CREATE INDEX idx_tasks_due_date ON tasks (due_date)',
    'CREATE INDEX idx_tasks_created_at ON tasks (created_at)',
    'CREATE INDEX idx_tasks_board_column ON tasks (board_id, column_id)',
    'CREATE INDEX idx_tasks_task_number ON tasks (task_number)',
    // task_tags
    'CREATE INDEX idx_task_tags_task_id ON task_tags (task_id)',
    // task_images
    'CREATE INDEX idx_task_images_task_id ON task_images (task_id)',
    // task_comments
    'CREATE INDEX idx_task_comments_task_id ON task_comments (task_id)',
    'CREATE INDEX idx_task_comments_user_id ON task_comments (user_id)',
    // documents
    'CREATE INDEX idx_documents_entity ON documents (entity_type, entity_id)',
    'CREATE INDEX idx_documents_uploaded_by ON documents (uploaded_by)',
    'CREATE INDEX idx_documents_created_at ON documents (created_at)',
    'CREATE INDEX idx_documents_entity_type ON documents (entity_type)',
    // invitations
    'CREATE INDEX idx_invitations_email ON invitations (email)',
    'CREATE INDEX idx_invitations_expires_at ON invitations (expires_at)',
    // audits
    'CREATE INDEX idx_audits_created_by ON audits (created_by)',
    'CREATE INDEX idx_audits_created_at ON audits (created_at)',
    // audit_documents
    'CREATE INDEX idx_audit_documents_audit_id ON audit_documents (audit_id)',
    'CREATE INDEX idx_audit_documents_document_id ON audit_documents (document_id)',
    // time_entries
    'CREATE INDEX idx_time_entries_user_id ON time_entries (user_id)',
    'CREATE INDEX idx_time_entries_clock_in ON time_entries (clock_in)',
    'CREATE INDEX idx_time_entries_user_clock ON time_entries (user_id, clock_in)',
  ];

  for (const sql of indexes) {
    await createIndexIfNotExists(sql);
  }

  // ============================================================
  // 7. Default modules setting
  // ============================================================

  const modulesExists = await knex('app_settings').where({ key: 'modules' }).first();
  if (!modulesExists) {
    await knex('app_settings').insert({
      key: 'modules',
      value: JSON.stringify({
        dashboard: true,
        boards: true,
        my_tasks: true,
        companies: true,
        machines: true,
        applications: true,
        documents: true,
        audits: true,
        notifications: true,
        time_tracking: false,
      }),
    });
  }
}

/**
 * @param {import('knex').Knex} knex
 */
export async function down(knex) {
  // Drop regular tables (reverse dependency order)
  await knex.schema.dropTableIfExists('time_entries');
  await knex.schema.dropTableIfExists('app_settings');
  await knex.schema.dropTableIfExists('audit_documents');
  await knex.schema.dropTableIfExists('audits');
  await knex.schema.dropTableIfExists('invitations');
  await knex.schema.dropTableIfExists('email_templates');
  await knex.schema.dropTableIfExists('documents');
  await knex.schema.dropTableIfExists('task_comments');
  await knex.schema.dropTableIfExists('task_images');
  await knex.schema.dropTableIfExists('task_tags');
  await knex.schema.dropTableIfExists('tasks');
  await knex.schema.dropTableIfExists('applications');
  await knex.schema.dropTableIfExists('columns');
  await knex.schema.dropTableIfExists('board_companies');
  await knex.schema.dropTableIfExists('board_members');
  await knex.schema.dropTableIfExists('boards');
  await knex.schema.dropTableIfExists('users');
  await knex.schema.dropTableIfExists('machine_companies');
  await knex.schema.dropTableIfExists('machines');
  await knex.schema.dropTableIfExists('companies');
  await knex.schema.dropTableIfExists('folders');
  await knex.schema.dropTableIfExists('roles');

  // Drop partitioned tables (CASCADE drops all partitions)
  await knex.raw('DROP TABLE IF EXISTS audit_logs CASCADE');
  await knex.raw('DROP TABLE IF EXISTS task_history CASCADE');
  await knex.raw('DROP TABLE IF EXISTS notifications CASCADE');
  await knex.raw('DROP TABLE IF EXISTS token_blacklist CASCADE');

  // Drop sequence
  await knex.raw('DROP SEQUENCE IF EXISTS task_number_seq');

  // Drop helper functions
  await knex.raw('DROP FUNCTION IF EXISTS maintain_partitions()');
  await knex.raw('DROP FUNCTION IF EXISTS ensure_monthly_partitions(TEXT, INTEGER, INTEGER)');
  await knex.raw('DROP FUNCTION IF EXISTS create_monthly_partition(TEXT, TIMESTAMP)');

  // Drop custom enums
  await knex.raw('DROP TYPE IF EXISTS machine_status_enum');
  await knex.raw('DROP TYPE IF EXISTS board_status_enum');
}
