import db from '../db/index';

/**
 * Expected schema definition. Maps table names to their expected columns.
 */
const EXPECTED_SCHEMA = {
  roles: {
    name: { type: 'character varying', nullable: false },
    description: { type: 'text', nullable: true },
  },
  companies: {
    id: { type: 'uuid', nullable: false },
    name: { type: 'character varying', nullable: false },
    description: { type: 'text', nullable: true },
    created_at: { type: 'timestamp with time zone', nullable: true },
    updated_at: { type: 'timestamp with time zone', nullable: true },
  },
  machines: {
    id: { type: 'uuid', nullable: false },
    name: { type: 'character varying', nullable: false },
    description: { type: 'text', nullable: true },
    location: { type: 'character varying', nullable: true },
    status: { type: 'USER-DEFINED', nullable: false },
    check_command: { type: 'character varying', nullable: true },
    check_interval: { type: 'integer', nullable: true },
    check_enabled: { type: 'boolean', nullable: true },
    check_status: { type: 'character varying', nullable: true },
    last_check_at: { type: 'timestamp with time zone', nullable: true },
    last_check_output: { type: 'text', nullable: true },
    created_at: { type: 'timestamp with time zone', nullable: true },
    updated_at: { type: 'timestamp with time zone', nullable: true },
  },
  machine_companies: {
    id: { type: 'uuid', nullable: false },
    machine_id: { type: 'uuid', nullable: false },
    company_id: { type: 'uuid', nullable: false },
  },
  users: {
    id: { type: 'uuid', nullable: false },
    name: { type: 'character varying', nullable: false },
    email: { type: 'character varying', nullable: false },
    password_hash: { type: 'character varying', nullable: false },
    role: { type: 'USER-DEFINED', nullable: false },
    avatar: { type: 'bytea', nullable: true },
    lang_preference: { type: 'USER-DEFINED', nullable: true },
    active: { type: 'boolean', nullable: true },
    company_id: { type: 'uuid', nullable: true },
    default_board_id: { type: 'uuid', nullable: true },
    notification_preferences: { type: 'jsonb', nullable: true },
    email_unsubscribe_token: { type: 'uuid', nullable: true },
    created_at: { type: 'timestamp with time zone', nullable: true },
    updated_at: { type: 'timestamp with time zone', nullable: true },
  },
  boards: {
    id: { type: 'uuid', nullable: false },
    name: { type: 'character varying', nullable: false },
    description: { type: 'text', nullable: true },
    status: { type: 'USER-DEFINED', nullable: false },
    start_date: { type: 'date', nullable: true },
    end_date: { type: 'date', nullable: true },
    created_by: { type: 'uuid', nullable: false },
    created_at: { type: 'timestamp with time zone', nullable: true },
    updated_at: { type: 'timestamp with time zone', nullable: true },
  },
  board_members: {
    id: { type: 'uuid', nullable: false },
    board_id: { type: 'uuid', nullable: false },
    user_id: { type: 'uuid', nullable: false },
    role_in_board: { type: 'USER-DEFINED', nullable: true },
    added_at: { type: 'timestamp with time zone', nullable: true },
  },
  board_companies: {
    board_id: { type: 'uuid', nullable: false },
    company_id: { type: 'uuid', nullable: false },
  },
  columns: {
    id: { type: 'uuid', nullable: false },
    board_id: { type: 'uuid', nullable: false },
    name: { type: 'character varying', nullable: false },
    position: { type: 'integer', nullable: false },
    color: { type: 'character varying', nullable: true },
    is_closed_state: { type: 'boolean', nullable: true },
    created_at: { type: 'timestamp with time zone', nullable: true },
  },
  applications: {
    id: { type: 'uuid', nullable: false },
    board_id: { type: 'uuid', nullable: false },
    name: { type: 'character varying', nullable: false },
    responsible_id: { type: 'uuid', nullable: false },
    machine_id: { type: 'uuid', nullable: true },
    created_at: { type: 'timestamp with time zone', nullable: true },
  },
  tasks: {
    id: { type: 'uuid', nullable: false },
    board_id: { type: 'uuid', nullable: false },
    column_id: { type: 'uuid', nullable: false },
    application_id: { type: 'uuid', nullable: false },
    title: { type: 'character varying', nullable: false },
    description: { type: 'text', nullable: true },
    priority: { type: 'USER-DEFINED', nullable: false },
    status: { type: 'USER-DEFINED', nullable: false },
    assignee_id: { type: 'uuid', nullable: true },
    responsible_id: { type: 'uuid', nullable: true },
    created_by: { type: 'uuid', nullable: false },
    due_date: { type: 'date', nullable: true },
    position: { type: 'integer', nullable: false },
    task_number: { type: 'integer', nullable: false },
    created_at: { type: 'timestamp with time zone', nullable: true },
    updated_at: { type: 'timestamp with time zone', nullable: true },
  },
  task_tags: {
    id: { type: 'uuid', nullable: false },
    task_id: { type: 'uuid', nullable: false },
    label: { type: 'character varying', nullable: false },
    color: { type: 'character varying', nullable: true },
  },
  task_images: {
    id: { type: 'uuid', nullable: false },
    task_id: { type: 'uuid', nullable: false },
    filename: { type: 'character varying', nullable: false },
    mimetype: { type: 'character varying', nullable: false },
    data: { type: 'bytea', nullable: false },
    uploaded_by: { type: 'uuid', nullable: true },
    created_at: { type: 'timestamp with time zone', nullable: true },
  },
  task_comments: {
    id: { type: 'uuid', nullable: false },
    task_id: { type: 'uuid', nullable: false },
    user_id: { type: 'uuid', nullable: false },
    content: { type: 'text', nullable: false },
    created_at: { type: 'timestamp with time zone', nullable: true },
    updated_at: { type: 'timestamp with time zone', nullable: true },
  },
  documents: {
    id: { type: 'uuid', nullable: false },
    entity_type: { type: 'character varying', nullable: false },
    entity_id: { type: 'uuid', nullable: true },
    filename: { type: 'character varying', nullable: false },
    mimetype: { type: 'character varying', nullable: false },
    data: { type: 'bytea', nullable: false },
    comment: { type: 'text', nullable: true },
    uploaded_by: { type: 'uuid', nullable: true },
    created_at: { type: 'timestamp with time zone', nullable: true },
    updated_at: { type: 'timestamp with time zone', nullable: true },
  },
  email_templates: {
    id: { type: 'uuid', nullable: false },
    type: { type: 'character varying', nullable: false },
    subject_es: { type: 'character varying', nullable: true },
    subject_en: { type: 'character varying', nullable: true },
    body_es: { type: 'text', nullable: true },
    body_en: { type: 'text', nullable: true },
    updated_at: { type: 'timestamp with time zone', nullable: true },
  },
  invitations: {
    id: { type: 'uuid', nullable: false },
    email: { type: 'character varying', nullable: false },
    token: { type: 'character varying', nullable: false },
    role: { type: 'USER-DEFINED', nullable: false },
    invited_by: { type: 'uuid', nullable: false },
    expires_at: { type: 'timestamp with time zone', nullable: false },
    used: { type: 'boolean', nullable: true },
    created_at: { type: 'timestamp with time zone', nullable: true },
  },
  audit_logs: {
    id: { type: 'uuid', nullable: false },
    user_id: { type: 'uuid', nullable: true },
    action: { type: 'character varying', nullable: false },
    entity_type: { type: 'character varying', nullable: true },
    entity_id: { type: 'uuid', nullable: true },
    details: { type: 'jsonb', nullable: true },
    ip_address: { type: 'character varying', nullable: true },
    created_at: { type: 'timestamp without time zone', nullable: false },
  },
  task_history: {
    id: { type: 'uuid', nullable: false },
    task_id: { type: 'uuid', nullable: false },
    user_id: { type: 'uuid', nullable: false },
    action: { type: 'character varying', nullable: false },
    old_value: { type: 'text', nullable: true },
    new_value: { type: 'text', nullable: true },
    created_at: { type: 'timestamp without time zone', nullable: false },
  },
  notifications: {
    id: { type: 'uuid', nullable: false },
    user_id: { type: 'uuid', nullable: false },
    type: { type: 'character varying', nullable: false },
    data: { type: 'jsonb', nullable: true },
    read: { type: 'boolean', nullable: true },
    created_at: { type: 'timestamp without time zone', nullable: false },
  },
  token_blacklist: {
    id: { type: 'uuid', nullable: false },
    token: { type: 'text', nullable: false },
    created_at: { type: 'timestamp without time zone', nullable: false },
  },
};

/**
 * Column type mapping for ALTER TABLE ADD COLUMN statements.
 */
const TYPE_MAP = {
  uuid: 'UUID DEFAULT uuid_generate_v4()',
  'character varying': 'VARCHAR(255)',
  text: 'TEXT',
  boolean: 'BOOLEAN DEFAULT false',
  integer: 'INTEGER DEFAULT 0',
  date: 'DATE',
  bytea: 'BYTEA',
  jsonb: 'JSONB',
  'timestamp with time zone': 'TIMESTAMPTZ DEFAULT NOW()',
  'timestamp without time zone': 'TIMESTAMP DEFAULT NOW()',
  'USER-DEFINED': 'VARCHAR(50)',
};

/**
 * Verifies the database schema integrity at startup.
 */
export async function verifySchemaIntegrity() {
  console.log('[Schema] Verifying database schema integrity...');
  const fixes = [];

  try {
    await db.raw('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"');

    for (const [tableName, expectedColumns] of Object.entries(EXPECTED_SCHEMA)) {
      const tableExists = await db.schema.hasTable(tableName);

      if (!tableExists) {
        console.warn(`[Schema] Missing table: ${tableName} — running DB initialization to create it`);
        fixes.push(`Table "${tableName}" was missing`);
        await db.migrate.latest();
        console.log('[Schema] Database initialized successfully');
        return { ok: true, fixes: ['Database initialized — all tables created'] };
      }

      const actualColumns = await db.raw(
        `SELECT column_name, data_type, is_nullable
         FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = ?`,
        [tableName],
      );

      const actualColMap = new Map();
      for (const col of actualColumns.rows) {
        actualColMap.set(col.column_name, {
          type: col.data_type,
          nullable: col.is_nullable === 'YES',
        });
      }

      for (const [colName, expected] of Object.entries(expectedColumns)) {
        if (!actualColMap.has(colName)) {
          console.warn(`[Schema] Missing column: ${tableName}.${colName} — adding it`);
          const sqlType = TYPE_MAP[expected.type] || 'TEXT';
          const nullClause = expected.nullable ? '' : " NOT NULL DEFAULT ''";
          await db.raw(
            `ALTER TABLE "${tableName}" ADD COLUMN "${colName}" ${sqlType}${nullClause}`,
          );
          fixes.push(`Added column "${colName}" to table "${tableName}"`);
        }
      }
    }

    if (fixes.length === 0) {
      console.log('[Schema] Database schema is intact');
    } else {
      console.log(`[Schema] Applied ${fixes.length} fix(es):`);
      fixes.forEach((f) => console.log(`  - ${f}`));
    }

    return { ok: true, fixes };
  } catch (error) {
    console.error('[Schema] Schema verification failed:', error.message);
    return { ok: false, error: error.message, fixes };
  }
}

/**
 * Runs one-time maintenance tasks at server startup:
 * - Ensures monthly partitions exist for the next 6 months
 * - Cleans expired tokens from blacklist
 */
export async function runStartupMaintenance() {
  try {
    await db.raw('SELECT maintain_partitions()');
    console.log('[Maintenance] Monthly partitions verified');
  } catch (error) {
    console.error('[Maintenance] Partition maintenance failed:', error.message);
  }

  try {
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const deleted = await db('token_blacklist').where('created_at', '<', sevenDaysAgo).del();
    if (deleted > 0) console.log(`[Maintenance] Cleaned ${deleted} expired blacklisted tokens`);
  } catch (error) {
    console.error('[Maintenance] Token cleanup failed:', error.message);
  }
}
