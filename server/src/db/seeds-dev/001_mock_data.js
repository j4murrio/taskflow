import bcrypt from 'bcrypt';

/**
 * Seed de desarrollo: carga datos de prueba completos.
 * Ejecutar DESPUES de db:seed.
 *
 * Usuarios (password: Test1234!):
 *   admin@taskflow.com   → ADMIN
 *   maria@taskflow.com   → MODULE_RESPONSIBLE
 *   carlos@taskflow.com  → MODULE_RESPONSIBLE
 *   ana@taskflow.com     → MEMBER
 *   pedro@taskflow.com   → MEMBER
 *   laura@taskflow.com   → VIEWER
 *
 * @param {import('knex').Knex} knex
 */
export async function seed(knex) {
  const defaultPassword = await bcrypt.hash('Test1234!', 12);

  // --- Recuperar empresa y admin existentes del seed base ---
  const adminCompany = await knex('companies').where('name', 'Administradores').first();
  const admin = await knex('users').where('email', 'admin@taskflow.com').first();

  if (!adminCompany || !admin) {
    throw new Error('Ejecuta primero "npm run db:seed" para crear los datos base.');
  }

  // Limpiar datos de desarrollo previos (sin tocar el seed base)
  await knex('task_history').del();
  await knex('task_comments').del();
  await knex('task_images').del();
  await knex('task_tags').del();
  await knex('tasks').del();
  await knex('documents').del();
  await knex('applications').del();
  await knex('columns').del();
  await knex('board_companies').del();
  await knex('board_members').del();
  await knex('boards').del();
  await knex('machine_companies').del();
  await knex('machines').del();
  await knex('notifications').del();
  await knex('audit_logs').del();
  await knex('users').whereNot('email', 'admin@taskflow.com').del();
  await knex('companies').whereNot('name', 'Administradores').del();

  // ===================
  // === EMPRESAS (5) ===
  // ===================
  const [digitalWave] = await knex('companies')
    .insert({ name: 'DigitalWave', description: 'Agencia de desarrollo web y marketing digital' })
    .returning('*');
  const [cloudNine] = await knex('companies')
    .insert({
      name: 'CloudNine Solutions',
      description: 'Proveedor de soluciones cloud e infraestructura',
    })
    .returning('*');
  const [techVault] = await knex('companies')
    .insert({
      name: 'TechVault Systems',
      description: 'Seguridad informatica y gestion de identidades',
    })
    .returning('*');
  const [dataStream] = await knex('companies')
    .insert({
      name: 'DataStream Analytics',
      description: 'Consultora de Big Data y Business Intelligence',
    })
    .returning('*');
  const [netPulse] = await knex('companies')
    .insert({ name: 'NetPulse Networks', description: 'Telecomunicaciones y redes corporativas' })
    .returning('*');

  // ==========================================
  // === USUARIOS (1 por rol + 2 miembros) ===
  // ==========================================
  const [responsable1] = await knex('users')
    .insert({
      name: 'Maria Garcia',
      email: 'maria@taskflow.com',
      password_hash: defaultPassword,
      role: 'MODULE_RESPONSIBLE',
      lang_preference: 'es',
      active: true,
      company_id: digitalWave.id,
    })
    .returning('*');

  const [responsable2] = await knex('users')
    .insert({
      name: 'Carlos Lopez',
      email: 'carlos@taskflow.com',
      password_hash: defaultPassword,
      role: 'MODULE_RESPONSIBLE',
      lang_preference: 'es',
      active: true,
      company_id: cloudNine.id,
    })
    .returning('*');

  const [miembro1] = await knex('users')
    .insert({
      name: 'Ana Martinez',
      email: 'ana@taskflow.com',
      password_hash: defaultPassword,
      role: 'MEMBER',
      lang_preference: 'es',
      active: true,
      company_id: digitalWave.id,
    })
    .returning('*');

  const [miembro2] = await knex('users')
    .insert({
      name: 'Pedro Sanchez',
      email: 'pedro@taskflow.com',
      password_hash: defaultPassword,
      role: 'MEMBER',
      lang_preference: 'en',
      active: true,
      company_id: cloudNine.id,
    })
    .returning('*');

  const [viewer] = await knex('users')
    .insert({
      name: 'Laura Fernandez',
      email: 'laura@taskflow.com',
      password_hash: defaultPassword,
      role: 'VIEWER',
      lang_preference: 'es',
      active: true,
      company_id: techVault.id,
    })
    .returning('*');

  const allUsers = [admin, responsable1, responsable2, miembro1, miembro2];

  // ====================
  // === MAQUINAS (8) ===
  // ====================
  const machinesData = [
    {
      name: 'PRD-WEB-01',
      description: 'Servidor web produccion principal — Nginx + Node.js, 16 vCPU / 64 GB',
      location: 'AWS eu-west-1a',
      status: 'ACTIVE',
      responsible_company_id: cloudNine.id,
    },
    {
      name: 'PRD-WEB-02',
      description: 'Servidor web produccion secundario — Nginx + Node.js, 8 vCPU / 32 GB',
      location: 'AWS eu-west-1b',
      status: 'ACTIVE',
      responsible_company_id: cloudNine.id,
    },
    {
      name: 'PRD-DB-01',
      description: 'PostgreSQL primario — RDS db.r6g.2xlarge, Multi-AZ',
      location: 'AWS eu-west-1a',
      status: 'ACTIVE',
      responsible_company_id: dataStream.id,
    },
    {
      name: 'PRD-CACHE-01',
      description: 'Redis cluster — ElastiCache r6g.large, 3 nodos',
      location: 'AWS eu-west-1a',
      status: 'ACTIVE',
      responsible_company_id: cloudNine.id,
    },
    {
      name: 'PRD-API-01',
      description: 'API Gateway — Kong + rate limiting, 8 vCPU / 16 GB',
      location: 'AWS eu-west-1a',
      status: 'ACTIVE',
      responsible_company_id: techVault.id,
    },
    {
      name: 'STG-WEB-01',
      description: 'Servidor staging — entorno preproduccion, 4 vCPU / 16 GB',
      location: 'AWS eu-west-1a',
      status: 'MAINTENANCE',
      responsible_company_id: cloudNine.id,
    },
    {
      name: 'STG-DB-01',
      description: 'PostgreSQL staging — RDS db.t3.medium',
      location: 'AWS eu-west-1a',
      status: 'ACTIVE',
      responsible_company_id: dataStream.id,
    },
    {
      name: 'DEV-ALL-01',
      description: 'Servidor desarrollo — Docker Compose, 4 vCPU / 8 GB',
      location: 'On-premise',
      status: 'INACTIVE',
      responsible_company_id: adminCompany.id,
    },
  ];
  const machines = [];
  for (const m of machinesData) {
    const [machine] = await knex('machines').insert(m).returning('*');
    machines.push(machine);
  }
  const [srv1, srv2, srvDb, srvCache, srvApi, srvStg, srvStgDb, srvDev] = machines;

  // Relaciones maquina <-> empresa
  await knex('machine_companies').insert([
    { machine_id: srv1.id, company_id: digitalWave.id },
    { machine_id: srv1.id, company_id: cloudNine.id },
    { machine_id: srv2.id, company_id: digitalWave.id },
    { machine_id: srvDb.id, company_id: cloudNine.id },
    { machine_id: srvDb.id, company_id: dataStream.id },
    { machine_id: srvCache.id, company_id: cloudNine.id },
    { machine_id: srvApi.id, company_id: techVault.id },
    { machine_id: srvApi.id, company_id: netPulse.id },
    { machine_id: srvStg.id, company_id: cloudNine.id },
    { machine_id: srvStg.id, company_id: adminCompany.id },
    { machine_id: srvStgDb.id, company_id: dataStream.id },
    { machine_id: srvDev.id, company_id: adminCompany.id },
    { machine_id: srvDev.id, company_id: digitalWave.id },
  ]);

  // ====================
  // === TABLONES (3) ===
  // ====================
  const today = new Date();
  const d = (offset) => {
    const date = new Date(today);
    date.setDate(today.getDate() + offset);
    return date.toISOString().split('T')[0];
  };
  const dt = (offset, hour = 10) => {
    const date = new Date(today);
    date.setDate(today.getDate() + offset);
    date.setHours(hour, Math.floor(Math.random() * 60), 0, 0);
    return date;
  };

  const [board1] = await knex('boards')
    .insert({
      name: 'Portal Web Corporativo',
      description: 'Desarrollo y mantenimiento del portal web corporativo y sus microservicios',
      created_by: admin.id,
      start_date: d(-7),
      end_date: d(30),
    })
    .returning('*');

  const [board2] = await knex('boards')
    .insert({
      name: 'App Movil v2.0',
      description: 'Desarrollo de la nueva version de la aplicacion movil multiplataforma',
      created_by: admin.id,
      start_date: d(-14),
      end_date: d(60),
    })
    .returning('*');

  const [board3] = await knex('boards')
    .insert({
      name: 'Migracion Sistema Legacy',
      description: 'Migracion del sistema monolitico legacy a arquitectura de microservicios',
      created_by: admin.id,
      start_date: d(-90),
      end_date: d(-10),
      status: 'CLOSED',
    })
    .returning('*');

  // Miembros de tablones
  await knex('board_members').insert([
    // Board 1: todos los usuarios
    { board_id: board1.id, user_id: admin.id, role_in_board: 'ADMIN' },
    { board_id: board1.id, user_id: responsable1.id, role_in_board: 'MODULE_RESPONSIBLE' },
    { board_id: board1.id, user_id: responsable2.id, role_in_board: 'MODULE_RESPONSIBLE' },
    { board_id: board1.id, user_id: miembro1.id, role_in_board: 'MEMBER' },
    { board_id: board1.id, user_id: miembro2.id, role_in_board: 'MEMBER' },
    { board_id: board1.id, user_id: viewer.id, role_in_board: 'VIEWER' },
    // Board 2: subconjunto
    { board_id: board2.id, user_id: admin.id, role_in_board: 'ADMIN' },
    { board_id: board2.id, user_id: responsable1.id, role_in_board: 'MODULE_RESPONSIBLE' },
    { board_id: board2.id, user_id: responsable2.id, role_in_board: 'MODULE_RESPONSIBLE' },
    { board_id: board2.id, user_id: miembro1.id, role_in_board: 'MEMBER' },
    { board_id: board2.id, user_id: miembro2.id, role_in_board: 'MEMBER' },
    { board_id: board2.id, user_id: viewer.id, role_in_board: 'VIEWER' },
    // Board 3: cerrado
    { board_id: board3.id, user_id: admin.id, role_in_board: 'ADMIN' },
    { board_id: board3.id, user_id: responsable2.id, role_in_board: 'MODULE_RESPONSIBLE' },
    { board_id: board3.id, user_id: miembro2.id, role_in_board: 'MEMBER' },
  ]);

  // Empresas de tablones
  await knex('board_companies').insert([
    { board_id: board1.id, company_id: digitalWave.id },
    { board_id: board1.id, company_id: cloudNine.id },
    { board_id: board2.id, company_id: digitalWave.id },
    { board_id: board2.id, company_id: techVault.id },
    { board_id: board3.id, company_id: cloudNine.id },
    { board_id: board3.id, company_id: dataStream.id },
  ]);

  // ========================
  // === COLUMNAS KANBAN ===
  // ========================

  // Board 1
  const [b1ColPendiente] = await knex('columns')
    .insert({
      board_id: board1.id,
      name: 'Pendiente',
      position: 0,
      color: '#6b7280',
      is_initial_state: true,
    })
    .returning('*');
  const [b1ColProgreso] = await knex('columns')
    .insert({ board_id: board1.id, name: 'En Progreso', position: 1, color: '#3b82f6' })
    .returning('*');
  const [b1ColRevision] = await knex('columns')
    .insert({ board_id: board1.id, name: 'En Revision', position: 2, color: '#f59e0b' })
    .returning('*');
  const [b1ColHecho] = await knex('columns')
    .insert({
      board_id: board1.id,
      name: 'Terminadas',
      position: 3,
      color: '#22c55e',
      is_closed_state: true,
    })
    .returning('*');

  // Board 2
  const [b2ColBacklog] = await knex('columns')
    .insert({
      board_id: board2.id,
      name: 'Backlog',
      position: 0,
      color: '#6b7280',
      is_initial_state: true,
    })
    .returning('*');
  const [b2ColDesarrollo] = await knex('columns')
    .insert({ board_id: board2.id, name: 'En Desarrollo', position: 1, color: '#3b82f6' })
    .returning('*');
  const [b2ColQA] = await knex('columns')
    .insert({ board_id: board2.id, name: 'QA', position: 2, color: '#8b5cf6' })
    .returning('*');
  const [b2ColHecho] = await knex('columns')
    .insert({
      board_id: board2.id,
      name: 'Completado',
      position: 3,
      color: '#22c55e',
      is_closed_state: true,
    })
    .returning('*');

  // Board 3 (cerrado)
  const [b3ColPendiente] = await knex('columns')
    .insert({
      board_id: board3.id,
      name: 'Por Migrar',
      position: 0,
      color: '#6b7280',
      is_initial_state: true,
    })
    .returning('*');
  const [b3ColMigrando] = await knex('columns')
    .insert({ board_id: board3.id, name: 'Migrando', position: 1, color: '#3b82f6' })
    .returning('*');
  const [b3ColHecho] = await knex('columns')
    .insert({
      board_id: board3.id,
      name: 'Migrado',
      position: 2,
      color: '#22c55e',
      is_closed_state: true,
    })
    .returning('*');

  // ==========================
  // === APLICACIONES (12) ===
  // ==========================

  // Board 1 (5 apps) — board1 companies: digitalWave, cloudNine
  const [appFrontend] = await knex('applications')
    .insert({
      board_id: board1.id,
      name: 'Frontend (React)',
      responsible_id: responsable1.id,
      machine_id: srv1.id,
      company_id: digitalWave.id,
    })
    .returning('*');
  const [appBackend] = await knex('applications')
    .insert({
      board_id: board1.id,
      name: 'API Backend (Node.js)',
      responsible_id: responsable2.id,
      machine_id: srv1.id,
      company_id: cloudNine.id,
    })
    .returning('*');
  const [appAuth] = await knex('applications')
    .insert({
      board_id: board1.id,
      name: 'Auth Service',
      responsible_id: responsable2.id,
      machine_id: srv2.id,
      company_id: digitalWave.id,
    })
    .returning('*');
  const [appCMS] = await knex('applications')
    .insert({
      board_id: board1.id,
      name: 'CMS Admin Panel',
      responsible_id: responsable1.id,
      machine_id: srv2.id,
      company_id: digitalWave.id,
    })
    .returning('*');
  const [appLanding] = await knex('applications')
    .insert({
      board_id: board1.id,
      name: 'Landing Pages',
      responsible_id: responsable1.id,
      machine_id: srvStg.id,
      company_id: cloudNine.id,
    })
    .returning('*');

  // Board 2 (4 apps) — board2 companies: digitalWave, techVault
  const [appIOS] = await knex('applications')
    .insert({
      board_id: board2.id,
      name: 'iOS App',
      responsible_id: responsable1.id,
      machine_id: srvDev.id,
      company_id: digitalWave.id,
    })
    .returning('*');
  const [appAndroid] = await knex('applications')
    .insert({
      board_id: board2.id,
      name: 'Android App',
      responsible_id: responsable1.id,
      machine_id: srvDev.id,
      company_id: digitalWave.id,
    })
    .returning('*');
  const [appMobileAPI] = await knex('applications')
    .insert({
      board_id: board2.id,
      name: 'API Mobile',
      responsible_id: responsable2.id,
      machine_id: srvApi.id,
      company_id: techVault.id,
    })
    .returning('*');
  const [appPush] = await knex('applications')
    .insert({
      board_id: board2.id,
      name: 'Push Notifications',
      responsible_id: responsable1.id,
      machine_id: srvApi.id,
      company_id: techVault.id,
    })
    .returning('*');

  // Board 3 (3 apps) — board3 companies: cloudNine, dataStream
  const [appETL] = await knex('applications')
    .insert({
      board_id: board3.id,
      name: 'ETL Pipeline',
      responsible_id: responsable2.id,
      machine_id: srvDb.id,
      company_id: dataStream.id,
    })
    .returning('*');
  const [appValidation] = await knex('applications')
    .insert({
      board_id: board3.id,
      name: 'Data Validation',
      responsible_id: responsable2.id,
      machine_id: srvStgDb.id,
      company_id: dataStream.id,
    })
    .returning('*');
  const [appDBScripts] = await knex('applications')
    .insert({
      board_id: board3.id,
      name: 'DB Migration Scripts',
      responsible_id: responsable2.id,
      machine_id: srvDb.id,
      company_id: cloudNine.id,
    })
    .returning('*');

  // ==============================
  // === TAREAS (37 total) ===
  // ==============================
  await knex.raw("SELECT setval('task_number_seq', 1, false)");
  let taskNum = 0;
  const tn = () => ++taskNum;

  // ---- Board 1: Portal Web Corporativo (22 tareas) ----
  const board1TasksData = [
    // — Pendiente (6) —
    {
      board_id: board1.id,
      column_id: b1ColPendiente.id,
      application_id: appFrontend.id,
      title: 'Migrar componentes a React 19',
      description:
        'Actualizar componentes legacy a la nueva API de React 19 y eliminar dependencias deprecadas',
      priority: 'HIGH',
      status: 'OPEN',
      assignee_id: miembro1.id,
      responsible_id: responsable1.id,
      created_by: responsable1.id,
      due_date: d(3),
      position: 0,
      task_number: tn(),
    },
    {
      board_id: board1.id,
      column_id: b1ColPendiente.id,
      application_id: appLanding.id,
      title: 'Optimizar Core Web Vitals en landing pages',
      description: 'Mejorar LCP, FID y CLS para alcanzar puntuacion >90 en Lighthouse',
      priority: 'MEDIUM',
      status: 'OPEN',
      assignee_id: responsable1.id,
      responsible_id: responsable1.id,
      created_by: admin.id,
      due_date: d(14),
      position: 1,
      task_number: tn(),
    },
    {
      board_id: board1.id,
      column_id: b1ColPendiente.id,
      application_id: appFrontend.id,
      title: 'Diseñar sistema de notificaciones in-app',
      description:
        'Crear componentes toast y centro de notificaciones con soporte para diferentes tipos y prioridades',
      priority: 'MEDIUM',
      status: 'OPEN',
      assignee_id: miembro1.id,
      responsible_id: responsable1.id,
      created_by: admin.id,
      due_date: d(10),
      position: 2,
      task_number: tn(),
    },
    {
      board_id: board1.id,
      column_id: b1ColPendiente.id,
      application_id: appBackend.id,
      title: 'Crear API de reportes exportables',
      description:
        'Endpoint para generar reportes en PDF y Excel con filtros por fecha, usuario y proyecto',
      priority: 'HIGH',
      status: 'OPEN',
      assignee_id: responsable2.id,
      responsible_id: responsable2.id,
      created_by: admin.id,
      due_date: d(7),
      position: 3,
      task_number: tn(),
    },
    {
      board_id: board1.id,
      column_id: b1ColPendiente.id,
      application_id: appFrontend.id,
      title: 'Migrar estilos a CSS Modules',
      description:
        'Refactorizar estilos globales a CSS Modules para evitar colisiones de nombres en componentes',
      priority: 'LOW',
      status: 'OPEN',
      assignee_id: miembro1.id,
      responsible_id: responsable1.id,
      created_by: responsable1.id,
      due_date: d(21),
      position: 4,
      task_number: tn(),
    },
    {
      board_id: board1.id,
      column_id: b1ColPendiente.id,
      application_id: appAuth.id,
      title: 'Actualizar dependencias de seguridad',
      description: 'Revisar y actualizar paquetes con vulnerabilidades conocidas (npm audit fix)',
      priority: 'CRITICAL',
      status: 'OPEN',
      assignee_id: miembro2.id,
      responsible_id: responsable2.id,
      created_by: admin.id,
      due_date: d(2),
      position: 5,
      task_number: tn(),
    },

    // — En Progreso (6) —
    {
      board_id: board1.id,
      column_id: b1ColProgreso.id,
      application_id: appBackend.id,
      title: 'Implementar rate limiting en API REST',
      description: 'Anadir rate limiting por IP y por token JWT en los endpoints publicos',
      priority: 'CRITICAL',
      status: 'IN_PROGRESS',
      assignee_id: miembro2.id,
      responsible_id: responsable2.id,
      created_by: responsable2.id,
      due_date: d(3),
      position: 0,
      task_number: tn(),
    },
    {
      board_id: board1.id,
      column_id: b1ColProgreso.id,
      application_id: appAuth.id,
      title: 'Integrar SSO con Azure AD',
      description: 'Configurar flujo OAuth2/OIDC con Azure Active Directory para login corporativo',
      priority: 'HIGH',
      status: 'IN_PROGRESS',
      assignee_id: miembro2.id,
      responsible_id: responsable2.id,
      created_by: responsable2.id,
      due_date: d(-2),
      position: 1,
      task_number: tn(),
    },
    {
      board_id: board1.id,
      column_id: b1ColProgreso.id,
      application_id: appBackend.id,
      title: 'Implementar cache con Redis',
      description:
        'Cachear respuestas de endpoints mas consultados usando ioredis con TTL configurable',
      priority: 'HIGH',
      status: 'IN_PROGRESS',
      assignee_id: responsable2.id,
      responsible_id: responsable2.id,
      created_by: admin.id,
      due_date: d(5),
      position: 2,
      task_number: tn(),
    },
    {
      board_id: board1.id,
      column_id: b1ColProgreso.id,
      application_id: appLanding.id,
      title: 'Configurar CDN para assets estaticos',
      description:
        'Configurar CloudFront para servir imagenes, CSS y JS desde edge locations cercanas',
      priority: 'LOW',
      status: 'IN_PROGRESS',
      assignee_id: responsable1.id,
      responsible_id: responsable1.id,
      created_by: responsable1.id,
      due_date: d(10),
      position: 3,
      task_number: tn(),
    },
    {
      board_id: board1.id,
      column_id: b1ColProgreso.id,
      application_id: appBackend.id,
      title: 'Implementar WebSockets para chat en tiempo real',
      description:
        'Crear servicio de chat con Socket.io para comunicacion entre usuarios del sistema',
      priority: 'HIGH',
      status: 'IN_PROGRESS',
      assignee_id: responsable2.id,
      responsible_id: responsable2.id,
      created_by: admin.id,
      due_date: d(8),
      position: 4,
      task_number: tn(),
    },
    {
      board_id: board1.id,
      column_id: b1ColProgreso.id,
      application_id: appFrontend.id,
      title: 'Anadir tests e2e con Playwright',
      description:
        'Crear suite de tests end-to-end para los flujos criticos: login, CRUD tareas, tableros',
      priority: 'MEDIUM',
      status: 'IN_PROGRESS',
      assignee_id: miembro1.id,
      responsible_id: responsable1.id,
      created_by: responsable1.id,
      due_date: d(6),
      position: 5,
      task_number: tn(),
    },

    // — En Revision (5) —
    {
      board_id: board1.id,
      column_id: b1ColRevision.id,
      application_id: appCMS.id,
      title: 'Anadir editor WYSIWYG al panel CMS',
      description: 'Integrar TipTap como editor de contenido enriquecido para las paginas del CMS',
      priority: 'MEDIUM',
      status: 'IN_REVIEW',
      assignee_id: responsable1.id,
      responsible_id: responsable1.id,
      created_by: miembro1.id,
      due_date: d(14),
      position: 0,
      task_number: tn(),
    },
    {
      board_id: board1.id,
      column_id: b1ColRevision.id,
      application_id: appBackend.id,
      title: 'Configurar CI/CD con GitHub Actions',
      description: 'Pipeline de deploy automatico: lint, tests, build Docker y push a ECR',
      priority: 'HIGH',
      status: 'IN_REVIEW',
      assignee_id: miembro2.id,
      responsible_id: responsable2.id,
      created_by: admin.id,
      due_date: d(3),
      position: 1,
      task_number: tn(),
    },
    {
      board_id: board1.id,
      column_id: b1ColRevision.id,
      application_id: appCMS.id,
      title: 'Redisenar dashboard de metricas',
      description:
        'Nuevo diseno del dashboard con graficos interactivos (Recharts) y filtros avanzados',
      priority: 'MEDIUM',
      status: 'IN_REVIEW',
      assignee_id: miembro1.id,
      responsible_id: responsable1.id,
      created_by: responsable1.id,
      due_date: d(12),
      position: 2,
      task_number: tn(),
    },
    {
      board_id: board1.id,
      column_id: b1ColRevision.id,
      application_id: appBackend.id,
      title: 'Optimizar consultas SQL del listado de tareas',
      description:
        'Analizar queries lentas con EXPLAIN ANALYZE y anadir indices compuestos necesarios',
      priority: 'HIGH',
      status: 'IN_REVIEW',
      assignee_id: responsable2.id,
      responsible_id: responsable2.id,
      created_by: admin.id,
      due_date: d(4),
      position: 3,
      task_number: tn(),
    },
    {
      board_id: board1.id,
      column_id: b1ColRevision.id,
      application_id: appFrontend.id,
      title: 'Implementar modo oscuro completo',
      description:
        'Anadir soporte dark mode con toggle, persistencia en localStorage y deteccion de preferencia del sistema',
      priority: 'LOW',
      status: 'IN_REVIEW',
      assignee_id: miembro1.id,
      responsible_id: responsable1.id,
      created_by: miembro1.id,
      due_date: d(15),
      position: 4,
      task_number: tn(),
    },

    // — Terminadas (5) —
    {
      board_id: board1.id,
      column_id: b1ColHecho.id,
      application_id: appFrontend.id,
      title: 'Configurar Tailwind CSS v4',
      description:
        'Migrar de Tailwind v3 a v4 y actualizar la configuracion del tema personalizado',
      priority: 'LOW',
      status: 'DONE',
      assignee_id: miembro1.id,
      responsible_id: responsable1.id,
      created_by: admin.id,
      position: 0,
      task_number: tn(),
    },
    {
      board_id: board1.id,
      column_id: b1ColHecho.id,
      application_id: appAuth.id,
      title: 'Implementar refresh token rotation',
      description:
        'Rotar refresh tokens en cada uso para prevenir reutilizacion y mejorar seguridad',
      priority: 'CRITICAL',
      status: 'DONE',
      assignee_id: responsable2.id,
      responsible_id: responsable2.id,
      created_by: admin.id,
      position: 1,
      task_number: tn(),
    },
    {
      board_id: board1.id,
      column_id: b1ColHecho.id,
      application_id: appBackend.id,
      title: 'Crear documentacion OpenAPI de la API',
      description:
        'Generar documentacion Swagger/OpenAPI para todos los endpoints REST del sistema',
      priority: 'LOW',
      status: 'DONE',
      assignee_id: responsable2.id,
      responsible_id: responsable2.id,
      created_by: admin.id,
      position: 2,
      task_number: tn(),
    },
    {
      board_id: board1.id,
      column_id: b1ColHecho.id,
      application_id: appFrontend.id,
      title: 'Implementar lazy loading de imagenes',
      description:
        'Carga bajo demanda con IntersectionObserver y placeholders blur-up para mejor UX',
      priority: 'MEDIUM',
      status: 'DONE',
      assignee_id: miembro1.id,
      responsible_id: responsable1.id,
      created_by: responsable1.id,
      position: 3,
      task_number: tn(),
    },
    {
      board_id: board1.id,
      column_id: b1ColHecho.id,
      application_id: appLanding.id,
      title: 'Configurar analytics con GA4',
      description: 'Integrar Google Analytics 4 con eventos personalizados y conversion tracking',
      priority: 'MEDIUM',
      status: 'DONE',
      assignee_id: responsable1.id,
      responsible_id: responsable1.id,
      created_by: admin.id,
      position: 4,
      task_number: tn(),
    },
  ].map((t) => ({
    ...t,
    estimated_hours: (Math.random() * 20 + 1).toFixed(1) * 1,
    dedicated_hours: (Math.random() * 15).toFixed(2) * 1,
  }));

  const board1Tasks = await knex('tasks').insert(board1TasksData).returning('*');

  // ---- Board 2: App Movil v2.0 (15 tareas) ----
  const board2TasksData = [
    // — Backlog (5) —
    {
      board_id: board2.id,
      column_id: b2ColBacklog.id,
      application_id: appIOS.id,
      title: 'Disenar pantalla de onboarding',
      description:
        'Crear flujo de bienvenida con 3 slides explicativos, animaciones Lottie y boton de skip',
      priority: 'HIGH',
      status: 'OPEN',
      assignee_id: miembro1.id,
      responsible_id: responsable1.id,
      created_by: admin.id,
      due_date: d(5),
      position: 0,
      task_number: tn(),
    },
    {
      board_id: board2.id,
      column_id: b2ColBacklog.id,
      application_id: appPush.id,
      title: 'Configurar Firebase Cloud Messaging',
      description:
        'Integrar FCM para notificaciones push en iOS (APNs) y Android con topics y segmentacion',
      priority: 'MEDIUM',
      status: 'OPEN',
      assignee_id: responsable1.id,
      responsible_id: responsable1.id,
      created_by: admin.id,
      due_date: d(12),
      position: 1,
      task_number: tn(),
    },
    {
      board_id: board2.id,
      column_id: b2ColBacklog.id,
      application_id: appIOS.id,
      title: 'Disenar modo oscuro para movil',
      description:
        'Adaptar la paleta de colores y componentes UI para dark mode nativo en iOS y Android',
      priority: 'LOW',
      status: 'OPEN',
      assignee_id: miembro1.id,
      responsible_id: responsable1.id,
      created_by: responsable1.id,
      due_date: d(20),
      position: 2,
      task_number: tn(),
    },
    {
      board_id: board2.id,
      column_id: b2ColBacklog.id,
      application_id: appAndroid.id,
      title: 'Optimizar consumo de bateria',
      description:
        'Reducir uso de bateria optimizando background jobs, sincronizacion y geolocalizacion',
      priority: 'HIGH',
      status: 'OPEN',
      assignee_id: miembro2.id,
      responsible_id: responsable1.id,
      created_by: admin.id,
      due_date: d(8),
      position: 3,
      task_number: tn(),
    },
    {
      board_id: board2.id,
      column_id: b2ColBacklog.id,
      application_id: appPush.id,
      title: 'Disenar sistema de badges y contadores',
      description:
        'Implementar badges numericos para notificaciones no leidas en icono de app y tab bar',
      priority: 'LOW',
      status: 'OPEN',
      assignee_id: responsable1.id,
      responsible_id: responsable1.id,
      created_by: responsable1.id,
      due_date: d(25),
      position: 4,
      task_number: tn(),
    },

    // — En Desarrollo (4) —
    {
      board_id: board2.id,
      column_id: b2ColDesarrollo.id,
      application_id: appAndroid.id,
      title: 'Implementar autenticacion biometrica',
      description:
        'Login con huella dactilar (Android BiometricPrompt) y Face ID (iOS LocalAuthentication)',
      priority: 'CRITICAL',
      status: 'IN_PROGRESS',
      assignee_id: miembro2.id,
      responsible_id: responsable1.id,
      created_by: admin.id,
      due_date: d(4),
      position: 0,
      task_number: tn(),
    },
    {
      board_id: board2.id,
      column_id: b2ColDesarrollo.id,
      application_id: appMobileAPI.id,
      title: 'Crear endpoint de sincronizacion offline',
      description:
        'API de sincronizacion incremental con soporte para conflictos, merge y delta sync',
      priority: 'HIGH',
      status: 'IN_PROGRESS',
      assignee_id: responsable2.id,
      responsible_id: responsable2.id,
      created_by: admin.id,
      due_date: d(6),
      position: 1,
      task_number: tn(),
    },
    {
      board_id: board2.id,
      column_id: b2ColDesarrollo.id,
      application_id: appAndroid.id,
      title: 'Implementar modo offline completo',
      description:
        'Almacenamiento local con Room/SQLite y cola de sincronizacion para modo sin conexion',
      priority: 'HIGH',
      status: 'IN_PROGRESS',
      assignee_id: miembro2.id,
      responsible_id: responsable1.id,
      created_by: responsable1.id,
      due_date: d(10),
      position: 2,
      task_number: tn(),
    },
    {
      board_id: board2.id,
      column_id: b2ColDesarrollo.id,
      application_id: appIOS.id,
      title: 'Configurar distribucion TestFlight',
      description: 'Automatizar builds y distribucion via TestFlight con Fastlane y GitHub Actions',
      priority: 'LOW',
      status: 'IN_PROGRESS',
      assignee_id: responsable1.id,
      responsible_id: responsable1.id,
      created_by: admin.id,
      due_date: d(7),
      position: 3,
      task_number: tn(),
    },

    // — QA (3) —
    {
      board_id: board2.id,
      column_id: b2ColQA.id,
      application_id: appIOS.id,
      title: 'Crear tests de integracion mobile',
      description: 'Suite de tests automatizados con Detox/XCUITest para flujos criticos de la app',
      priority: 'MEDIUM',
      status: 'IN_REVIEW',
      assignee_id: miembro1.id,
      responsible_id: responsable1.id,
      created_by: responsable1.id,
      due_date: d(3),
      position: 0,
      task_number: tn(),
    },
    {
      board_id: board2.id,
      column_id: b2ColQA.id,
      application_id: appMobileAPI.id,
      title: 'Implementar deep linking universal',
      description:
        'Soporte para Universal Links (iOS) y App Links (Android) con rutas parametrizadas',
      priority: 'MEDIUM',
      status: 'IN_REVIEW',
      assignee_id: responsable2.id,
      responsible_id: responsable2.id,
      created_by: admin.id,
      due_date: d(5),
      position: 1,
      task_number: tn(),
    },
    {
      board_id: board2.id,
      column_id: b2ColQA.id,
      application_id: appAndroid.id,
      title: 'Evaluar migracion a Kotlin Multiplatform',
      description:
        'POC para migrar logica de negocio compartida (networking, modelos, cache) a KMP',
      priority: 'HIGH',
      status: 'IN_REVIEW',
      assignee_id: miembro2.id,
      responsible_id: responsable1.id,
      created_by: admin.id,
      due_date: d(9),
      position: 2,
      task_number: tn(),
    },

    // — Completado (3) —
    {
      board_id: board2.id,
      column_id: b2ColHecho.id,
      application_id: appIOS.id,
      title: 'Crear widget de dashboard iOS',
      description:
        'Widget de iOS 17 con WidgetKit mostrando resumen de tareas pendientes y notificaciones',
      priority: 'MEDIUM',
      status: 'DONE',
      assignee_id: miembro1.id,
      responsible_id: responsable1.id,
      created_by: responsable1.id,
      position: 0,
      task_number: tn(),
    },
    {
      board_id: board2.id,
      column_id: b2ColHecho.id,
      application_id: appPush.id,
      title: 'Implementar analytics con Firebase',
      description:
        'Configurar Firebase Analytics con eventos personalizados, funnels y user properties',
      priority: 'LOW',
      status: 'DONE',
      assignee_id: responsable1.id,
      responsible_id: responsable1.id,
      created_by: admin.id,
      position: 1,
      task_number: tn(),
    },
    {
      board_id: board2.id,
      column_id: b2ColHecho.id,
      application_id: appIOS.id,
      title: 'Anadir soporte para tablets iPad',
      description: 'Adaptar layouts para iPad con Split View, Slide Over y multitarea nativa',
      priority: 'MEDIUM',
      status: 'DONE',
      assignee_id: miembro1.id,
      responsible_id: responsable1.id,
      created_by: admin.id,
      position: 2,
      task_number: tn(),
    },
  ].map((t) => ({
    ...t,
    estimated_hours: Math.floor(Math.random() * 20) + 1,
    dedicated_hours: Math.floor(Math.random() * 15),
  }));

  const board2Tasks = await knex('tasks').insert(board2TasksData).returning('*');

  // Avanzar la secuencia
  await knex.raw(`SELECT setval('task_number_seq', ${taskNum}, true)`);

  // Helpers
  const allTasks = [...board1Tasks, ...board2Tasks];
  const taskByTitle = (search) => allTasks.find((t) => t.title.includes(search));

  // ====================
  // === TASK TAGS ===
  // ====================
  await knex('task_tags').insert([
    { task_id: taskByTitle('React 19').id, label: 'refactor', color: '#8b5cf6' },
    { task_id: taskByTitle('React 19').id, label: 'frontend', color: '#3b82f6' },
    { task_id: taskByTitle('rate limiting').id, label: 'security', color: '#ef4444' },
    { task_id: taskByTitle('rate limiting').id, label: 'backend', color: '#f97316' },
    { task_id: taskByTitle('SSO').id, label: 'security', color: '#ef4444' },
    { task_id: taskByTitle('SSO').id, label: 'auth', color: '#a855f7' },
    { task_id: taskByTitle('WYSIWYG').id, label: 'feature', color: '#22c55e' },
    { task_id: taskByTitle('CI/CD').id, label: 'devops', color: '#06b6d4' },
    { task_id: taskByTitle('Core Web Vitals').id, label: 'performance', color: '#eab308' },
    { task_id: taskByTitle('Redis').id, label: 'performance', color: '#eab308' },
    { task_id: taskByTitle('Redis').id, label: 'backend', color: '#f97316' },
    { task_id: taskByTitle('dependencias de seguridad').id, label: 'security', color: '#ef4444' },
    { task_id: taskByTitle('dependencias de seguridad').id, label: 'urgente', color: '#dc2626' },
    { task_id: taskByTitle('biometrica').id, label: 'security', color: '#ef4444' },
    { task_id: taskByTitle('biometrica').id, label: 'mobile', color: '#8b5cf6' },
    { task_id: taskByTitle('offline completo').id, label: 'feature', color: '#22c55e' },
    { task_id: taskByTitle('Kotlin').id, label: 'refactor', color: '#8b5cf6' },
    { task_id: taskByTitle('WebSockets').id, label: 'feature', color: '#22c55e' },
    { task_id: taskByTitle('modo oscuro completo').id, label: 'ui', color: '#ec4899' },
    { task_id: taskByTitle('lazy loading').id, label: 'performance', color: '#eab308' },
    { task_id: taskByTitle('Tailwind').id, label: 'frontend', color: '#3b82f6' },
    { task_id: taskByTitle('CSS Modules').id, label: 'refactor', color: '#8b5cf6' },
    { task_id: taskByTitle('Playwright').id, label: 'testing', color: '#14b8a6' },
    { task_id: taskByTitle('deep linking').id, label: 'mobile', color: '#8b5cf6' },
  ]);

  // =========================
  // === TASK COMMENTS ===
  // =========================
  await knex('task_comments').insert([
    {
      task_id: taskByTitle('rate limiting').id,
      user_id: responsable2.id,
      content:
        'He implementado el middleware base con express-rate-limit. Falta configurar los limites por endpoint y el store en Redis.',
      created_at: dt(-2, 10),
    },
    {
      task_id: taskByTitle('rate limiting').id,
      user_id: admin.id,
      content:
        'Para los endpoints publicos, usemos 100 req/min por IP. Para los autenticados, 1000 req/min por token. Importante: excluir health checks.',
      created_at: dt(-1, 11),
    },
    {
      task_id: taskByTitle('rate limiting').id,
      user_id: miembro2.id,
      content:
        'Hecho. He anadido tambien un header X-RateLimit-Remaining para que el frontend pueda mostrar alertas antes de llegar al limite.',
      created_at: dt(0, 9),
    },
    {
      task_id: taskByTitle('SSO').id,
      user_id: responsable2.id,
      content:
        'El tenant de Azure AD ya esta configurado. Necesito los redirect URIs de produccion para completar el registro de la app.',
      created_at: dt(-3, 14),
    },
    {
      task_id: taskByTitle('SSO').id,
      user_id: admin.id,
      content:
        'Los redirect URIs son: https://app.empresa.com/auth/callback y https://app.empresa.com/auth/silent-callback. Tambien necesitamos el de logout.',
      created_at: dt(-2, 15),
    },
    {
      task_id: taskByTitle('WYSIWYG').id,
      user_id: responsable1.id,
      content:
        'Estoy evaluando TipTap vs Lexical. TipTap tiene mejor documentacion, mas extensiones y comunidad mas activa.',
      created_at: dt(-4, 10),
    },
    {
      task_id: taskByTitle('WYSIWYG').id,
      user_id: miembro1.id,
      content:
        '@maria Me parece bien TipTap. He usado la extension de tablas y funciona muy bien. Tambien tiene soporte para collaborative editing.',
      created_at: dt(-3, 11),
    },
    {
      task_id: taskByTitle('React 19').id,
      user_id: miembro1.id,
      content:
        'He identificado 15 componentes que usan componentDidMount y 8 con legacy context. Empiezo por los mas criticos del flujo principal.',
      created_at: dt(-1, 10),
    },
    {
      task_id: taskByTitle('biometrica').id,
      user_id: miembro2.id,
      content:
        'La implementacion de Face ID funciona en iOS 16+. Para Android, estoy usando BiometricPrompt API con soporte para nivel Strong y Weak.',
      created_at: dt(-1, 14),
    },
    {
      task_id: taskByTitle('biometrica').id,
      user_id: responsable1.id,
      content:
        'Asegurate de que hay fallback a PIN/patron si la biometria no esta disponible o falla 3 veces seguidas. Tambien hay que manejar el caso de dispositivos sin biometria.',
      created_at: dt(0, 9),
    },
    {
      task_id: taskByTitle('Redis').id,
      user_id: responsable2.id,
      content:
        'He configurado ioredis con sentinel para alta disponibilidad. TTL por defecto: 5 minutos. Los endpoints de listado tendran TTL de 30s por la paginacion.',
      created_at: dt(-1, 16),
    },
    {
      task_id: taskByTitle('CI/CD').id,
      user_id: miembro2.id,
      content:
        'El workflow ya incluye: lint (ESLint+Prettier), tests unitarios (Jest), build Docker multi-stage y push a ECR. Falta el step de deploy a ECS con rolling update.',
      created_at: dt(-2, 11),
    },
    {
      task_id: taskByTitle('offline completo').id,
      user_id: miembro2.id,
      content:
        'He implementado el storage con Room y la cola de operaciones pendientes. El conflicto de merge lo resuelvo con estrategia last-write-wins por ahora.',
      created_at: dt(-1, 15),
    },
    {
      task_id: taskByTitle('sincronizacion').id,
      user_id: responsable2.id,
      content:
        'El endpoint de delta sync ya devuelve solo los cambios desde el ultimo timestamp. Estoy trabajando en la resolucion de conflictos con vector clocks.',
      created_at: dt(-1, 12),
    },
    {
      task_id: taskByTitle('Playwright').id,
      user_id: miembro1.id,
      content:
        'Tengo 12 tests pasando: login, crear tarea, mover entre columnas, filtros y paginacion. Faltan los de permisos por rol.',
      created_at: dt(0, 10),
    },
  ]);

  // ========================
  // === TASK HISTORY ===
  // ========================
  await knex('task_history').insert([
    // Cambios de estado
    {
      task_id: taskByTitle('rate limiting').id,
      user_id: miembro2.id,
      action: 'STATUS_CHANGED',
      old_value: 'Pendiente',
      new_value: 'En Progreso',
      created_at: dt(-3, 9),
    },
    {
      task_id: taskByTitle('SSO').id,
      user_id: miembro2.id,
      action: 'STATUS_CHANGED',
      old_value: 'Pendiente',
      new_value: 'En Progreso',
      created_at: dt(-3, 10),
    },
    {
      task_id: taskByTitle('Redis').id,
      user_id: responsable2.id,
      action: 'STATUS_CHANGED',
      old_value: 'Pendiente',
      new_value: 'En Progreso',
      created_at: dt(-2, 9),
    },
    {
      task_id: taskByTitle('CDN').id,
      user_id: responsable1.id,
      action: 'STATUS_CHANGED',
      old_value: 'Pendiente',
      new_value: 'En Progreso',
      created_at: dt(-2, 11),
    },
    {
      task_id: taskByTitle('WebSockets').id,
      user_id: responsable2.id,
      action: 'STATUS_CHANGED',
      old_value: 'Pendiente',
      new_value: 'En Progreso',
      created_at: dt(-2, 14),
    },
    {
      task_id: taskByTitle('Playwright').id,
      user_id: miembro1.id,
      action: 'STATUS_CHANGED',
      old_value: 'Pendiente',
      new_value: 'En Progreso',
      created_at: dt(-1, 9),
    },
    {
      task_id: taskByTitle('WYSIWYG').id,
      user_id: responsable1.id,
      action: 'STATUS_CHANGED',
      old_value: 'En Progreso',
      new_value: 'En Revision',
      created_at: dt(-1, 14),
    },
    {
      task_id: taskByTitle('CI/CD').id,
      user_id: miembro2.id,
      action: 'STATUS_CHANGED',
      old_value: 'En Progreso',
      new_value: 'En Revision',
      created_at: dt(-1, 15),
    },
    {
      task_id: taskByTitle('dashboard de metricas').id,
      user_id: miembro1.id,
      action: 'STATUS_CHANGED',
      old_value: 'En Progreso',
      new_value: 'En Revision',
      created_at: dt(-1, 16),
    },
    {
      task_id: taskByTitle('consultas SQL').id,
      user_id: responsable2.id,
      action: 'STATUS_CHANGED',
      old_value: 'En Progreso',
      new_value: 'En Revision',
      created_at: dt(-1, 17),
    },
    {
      task_id: taskByTitle('modo oscuro completo').id,
      user_id: miembro1.id,
      action: 'STATUS_CHANGED',
      old_value: 'En Progreso',
      new_value: 'En Revision',
      created_at: dt(0, 9),
    },
    {
      task_id: taskByTitle('Tailwind').id,
      user_id: miembro1.id,
      action: 'STATUS_CHANGED',
      old_value: 'En Revision',
      new_value: 'Terminadas',
      created_at: dt(-2, 10),
    },
    {
      task_id: taskByTitle('refresh token').id,
      user_id: responsable2.id,
      action: 'STATUS_CHANGED',
      old_value: 'En Revision',
      new_value: 'Terminadas',
      created_at: dt(-1, 10),
    },
    {
      task_id: taskByTitle('documentacion OpenAPI').id,
      user_id: responsable2.id,
      action: 'STATUS_CHANGED',
      old_value: 'En Revision',
      new_value: 'Terminadas',
      created_at: dt(-3, 16),
    },
    {
      task_id: taskByTitle('lazy loading').id,
      user_id: miembro1.id,
      action: 'STATUS_CHANGED',
      old_value: 'En Revision',
      new_value: 'Terminadas',
      created_at: dt(-2, 14),
    },
    {
      task_id: taskByTitle('analytics con GA4').id,
      user_id: responsable1.id,
      action: 'STATUS_CHANGED',
      old_value: 'En Revision',
      new_value: 'Terminadas',
      created_at: dt(-1, 11),
    },
    // Board 2 history
    {
      task_id: taskByTitle('biometrica').id,
      user_id: miembro2.id,
      action: 'STATUS_CHANGED',
      old_value: 'Backlog',
      new_value: 'En Desarrollo',
      created_at: dt(-4, 9),
    },
    {
      task_id: taskByTitle('sincronizacion').id,
      user_id: responsable2.id,
      action: 'STATUS_CHANGED',
      old_value: 'Backlog',
      new_value: 'En Desarrollo',
      created_at: dt(-3, 10),
    },
    {
      task_id: taskByTitle('offline completo').id,
      user_id: miembro2.id,
      action: 'STATUS_CHANGED',
      old_value: 'Backlog',
      new_value: 'En Desarrollo',
      created_at: dt(-3, 14),
    },
    {
      task_id: taskByTitle('TestFlight').id,
      user_id: responsable1.id,
      action: 'STATUS_CHANGED',
      old_value: 'Backlog',
      new_value: 'En Desarrollo',
      created_at: dt(-2, 9),
    },
    {
      task_id: taskByTitle('tests de integracion').id,
      user_id: miembro1.id,
      action: 'STATUS_CHANGED',
      old_value: 'En Desarrollo',
      new_value: 'QA',
      created_at: dt(-1, 10),
    },
    {
      task_id: taskByTitle('deep linking').id,
      user_id: responsable2.id,
      action: 'STATUS_CHANGED',
      old_value: 'En Desarrollo',
      new_value: 'QA',
      created_at: dt(-1, 14),
    },
    {
      task_id: taskByTitle('Kotlin').id,
      user_id: miembro2.id,
      action: 'STATUS_CHANGED',
      old_value: 'En Desarrollo',
      new_value: 'QA',
      created_at: dt(0, 10),
    },
    {
      task_id: taskByTitle('widget').id,
      user_id: miembro1.id,
      action: 'STATUS_CHANGED',
      old_value: 'QA',
      new_value: 'Completado',
      created_at: dt(-3, 15),
    },
    {
      task_id: taskByTitle('analytics con Firebase').id,
      user_id: responsable1.id,
      action: 'STATUS_CHANGED',
      old_value: 'QA',
      new_value: 'Completado',
      created_at: dt(-2, 16),
    },
    {
      task_id: taskByTitle('soporte para tablets').id,
      user_id: miembro1.id,
      action: 'STATUS_CHANGED',
      old_value: 'QA',
      new_value: 'Completado',
      created_at: dt(-1, 15),
    },
    // Cambios de prioridad
    {
      task_id: taskByTitle('dependencias de seguridad').id,
      user_id: admin.id,
      action: 'PRIORITY_CHANGED',
      old_value: 'HIGH',
      new_value: 'CRITICAL',
      created_at: dt(-1, 12),
    },
    {
      task_id: taskByTitle('biometrica').id,
      user_id: admin.id,
      action: 'PRIORITY_CHANGED',
      old_value: 'HIGH',
      new_value: 'CRITICAL',
      created_at: dt(-2, 10),
    },
    // Cambios de asignado
    {
      task_id: taskByTitle('Playwright').id,
      user_id: responsable1.id,
      action: 'ASSIGNEE_CHANGED',
      old_value: null,
      new_value: 'Ana Martinez',
      created_at: dt(-2, 9),
    },
    {
      task_id: taskByTitle('CDN').id,
      user_id: admin.id,
      action: 'ASSIGNEE_CHANGED',
      old_value: null,
      new_value: 'Maria Garcia',
      created_at: dt(-3, 10),
    },
    {
      task_id: taskByTitle('reportes exportables').id,
      user_id: admin.id,
      action: 'ASSIGNEE_CHANGED',
      old_value: null,
      new_value: 'Carlos Lopez',
      created_at: dt(-1, 9),
    },
  ]);

  // ========================
  // === NOTIFICACIONES ===
  // ========================
  const notifTypes = [
    'task_assigned',
    'task_status_changed',
    'mention',
    'task_created',
    'task_due_reminder',
  ];
  const notifs = [];

  // 30 notificaciones para admin (pagina y media)
  for (let i = 0; i < 30; i++) {
    const task = allTasks[i % allTasks.length];
    const actor = allUsers[(i + 1) % allUsers.length];
    const notifDate = new Date(today);
    notifDate.setDate(today.getDate() - Math.floor(i / 4));
    notifDate.setHours(8 + (i % 12), (i * 7) % 60, 0, 0);

    notifs.push({
      user_id: admin.id,
      type: notifTypes[i % notifTypes.length],
      data: JSON.stringify({
        task_id: task.id,
        task_title: task.title,
        board_id: task.board_id,
        actor_name: actor.name,
      }),
      read: i >= 20,
      created_at: notifDate,
    });
  }

  // 15 notificaciones para Maria
  for (let i = 0; i < 15; i++) {
    const task = allTasks[(i + 3) % allTasks.length];
    const actor = allUsers[(i + 2) % allUsers.length];
    const notifDate = new Date(today);
    notifDate.setDate(today.getDate() - Math.floor(i / 3));
    notifDate.setHours(9 + (i % 10), (i * 11) % 60, 0, 0);

    notifs.push({
      user_id: responsable1.id,
      type: notifTypes[i % notifTypes.length],
      data: JSON.stringify({
        task_id: task.id,
        task_title: task.title,
        board_id: task.board_id,
        actor_name: actor.name,
      }),
      read: i >= 10,
      created_at: notifDate,
    });
  }

  // 12 notificaciones para cada miembro
  for (const member of [miembro1, miembro2, responsable2]) {
    for (let i = 0; i < 12; i++) {
      const task = allTasks[(i + 5) % allTasks.length];
      const actor = allUsers[(i + 3) % allUsers.length];
      const notifDate = new Date(today);
      notifDate.setDate(today.getDate() - Math.floor(i / 3));
      notifDate.setHours(10 + (i % 8), (i * 13) % 60, 0, 0);

      notifs.push({
        user_id: member.id,
        type: notifTypes[i % notifTypes.length],
        data: JSON.stringify({
          task_id: task.id,
          task_title: task.title,
          board_id: task.board_id,
          actor_name: actor.name,
        }),
        read: i >= 8,
        created_at: notifDate,
      });
    }
  }

  // 5 notificaciones para viewer
  for (let i = 0; i < 5; i++) {
    const task = allTasks[i % allTasks.length];
    const notifDate = new Date(today);
    notifDate.setDate(today.getDate() - i);
    notifDate.setHours(11, 0, 0, 0);

    notifs.push({
      user_id: viewer.id,
      type: 'task_status_changed',
      data: JSON.stringify({
        task_id: task.id,
        task_title: task.title,
        board_id: task.board_id,
        actor_name: admin.name,
      }),
      read: i >= 3,
      created_at: notifDate,
    });
  }

  await knex('notifications').insert(notifs);

  // =======================
  // === AUDIT LOGS ===
  // =======================
  const auditActions = [
    {
      action: 'BOARD_CREATED',
      entity_type: 'board',
      entity_id: board1.id,
      user_id: admin.id,
      details: { name: board1.name },
    },
    {
      action: 'BOARD_CREATED',
      entity_type: 'board',
      entity_id: board2.id,
      user_id: admin.id,
      details: { name: board2.name },
    },
    {
      action: 'BOARD_CLOSED',
      entity_type: 'board',
      entity_id: board3.id,
      user_id: admin.id,
      details: { name: board3.name },
    },
    {
      action: 'USER_CREATED',
      entity_type: 'user',
      entity_id: responsable1.id,
      user_id: admin.id,
      details: { email: 'maria@taskflow.com', role: 'MODULE_RESPONSIBLE' },
    },
    {
      action: 'USER_CREATED',
      entity_type: 'user',
      entity_id: responsable2.id,
      user_id: admin.id,
      details: { email: 'carlos@taskflow.com', role: 'MODULE_RESPONSIBLE' },
    },
    {
      action: 'USER_CREATED',
      entity_type: 'user',
      entity_id: miembro1.id,
      user_id: admin.id,
      details: { email: 'ana@taskflow.com', role: 'MEMBER' },
    },
    {
      action: 'USER_CREATED',
      entity_type: 'user',
      entity_id: miembro2.id,
      user_id: admin.id,
      details: { email: 'pedro@taskflow.com', role: 'MEMBER' },
    },
    {
      action: 'USER_CREATED',
      entity_type: 'user',
      entity_id: viewer.id,
      user_id: admin.id,
      details: { email: 'laura@taskflow.com', role: 'VIEWER' },
    },
    {
      action: 'MACHINE_CREATED',
      entity_type: 'machine',
      entity_id: srv1.id,
      user_id: admin.id,
      details: { name: 'PRD-WEB-01' },
    },
    {
      action: 'MACHINE_CREATED',
      entity_type: 'machine',
      entity_id: srv2.id,
      user_id: admin.id,
      details: { name: 'PRD-WEB-02' },
    },
    {
      action: 'MACHINE_CREATED',
      entity_type: 'machine',
      entity_id: srvDb.id,
      user_id: admin.id,
      details: { name: 'PRD-DB-01' },
    },
    {
      action: 'TASK_CREATED',
      entity_type: 'task',
      entity_id: allTasks[0].id,
      user_id: responsable1.id,
      details: { title: allTasks[0].title },
    },
    {
      action: 'TASK_CREATED',
      entity_type: 'task',
      entity_id: allTasks[6].id,
      user_id: responsable2.id,
      details: { title: allTasks[6].title },
    },
    {
      action: 'TASK_UPDATED',
      entity_type: 'task',
      entity_id: allTasks[5].id,
      user_id: admin.id,
      details: { field: 'priority', old: 'HIGH', new: 'CRITICAL' },
    },
    {
      action: 'LOGIN',
      entity_type: 'user',
      entity_id: admin.id,
      user_id: admin.id,
      details: { ip: '192.168.1.100' },
    },
    {
      action: 'LOGIN',
      entity_type: 'user',
      entity_id: responsable1.id,
      user_id: responsable1.id,
      details: { ip: '192.168.1.101' },
    },
    {
      action: 'LOGIN',
      entity_type: 'user',
      entity_id: miembro1.id,
      user_id: miembro1.id,
      details: { ip: '192.168.1.102' },
    },
    {
      action: 'LOGIN',
      entity_type: 'user',
      entity_id: miembro2.id,
      user_id: miembro2.id,
      details: { ip: '10.0.0.50' },
    },
    {
      action: 'SETTINGS_UPDATED',
      entity_type: 'settings',
      entity_id: null,
      user_id: admin.id,
      details: { key: 'task_prefix', value: 'TF' },
    },
    {
      action: 'COMPANY_CREATED',
      entity_type: 'company',
      entity_id: digitalWave.id,
      user_id: admin.id,
      details: { name: 'DigitalWave' },
    },
  ];

  const auditLogs = auditActions.map((a, i) => ({
    user_id: a.user_id,
    action: a.action,
    entity_type: a.entity_type,
    entity_id: a.entity_id,
    details: JSON.stringify(a.details),
    ip_address: '192.168.1.' + (100 + (i % 10)),
    created_at: dt(-Math.floor(i / 3), 8 + (i % 10)),
  }));

  await knex('audit_logs').insert(auditLogs);

  // ================================
  // === FICHAJES / TIME ENTRIES ===
  // ================================
  await knex('time_entries').del();

  // Helper: create a clock-in / clock-out pair for a given day offset and hours
  const clockEntry = (userId, dayOffset, startHour, startMin, endHour, endMin) => {
    const clockIn = new Date(today);
    clockIn.setDate(today.getDate() + dayOffset);
    clockIn.setHours(startHour, startMin, 0, 0);
    const clockOut = new Date(today);
    clockOut.setDate(today.getDate() + dayOffset);
    clockOut.setHours(endHour, endMin, 0, 0);
    return { user_id: userId, clock_in: clockIn, clock_out: clockOut };
  };

  const timeEntries = [
    // === Hoy (0) - jornadas parciales para que el timer en vivo tenga sentido ===
    clockEntry(admin.id,        0, 8, 0, 10, 30),
    clockEntry(admin.id,        0, 11, 0, 14, 0),
    clockEntry(responsable1.id, 0, 7, 45, 12, 15),
    clockEntry(responsable2.id, 0, 9, 0, 13, 30),
    clockEntry(miembro1.id,     0, 8, 30, 13, 0),
    clockEntry(miembro2.id,     0, 8, 0, 12, 0),
    clockEntry(viewer.id,       0, 9, 0, 11, 30),

    // === Ayer (-1) - jornadas completas ===
    clockEntry(admin.id,        -1, 8, 0, 13, 0),
    clockEntry(admin.id,        -1, 14, 0, 17, 30),
    clockEntry(responsable1.id, -1, 7, 30, 12, 0),
    clockEntry(responsable1.id, -1, 13, 0, 17, 0),
    clockEntry(responsable2.id, -1, 9, 0, 14, 0),
    clockEntry(responsable2.id, -1, 15, 0, 18, 0),
    clockEntry(miembro1.id,     -1, 8, 0, 13, 30),
    clockEntry(miembro1.id,     -1, 14, 30, 17, 0),
    clockEntry(miembro2.id,     -1, 8, 30, 13, 0),
    clockEntry(miembro2.id,     -1, 14, 0, 18, 30),
    clockEntry(viewer.id,       -1, 9, 0, 14, 0),

    // === Hace 2 dias (-2) ===
    clockEntry(admin.id,        -2, 8, 15, 12, 45),
    clockEntry(admin.id,        -2, 13, 45, 17, 0),
    clockEntry(responsable1.id, -2, 8, 0, 13, 0),
    clockEntry(responsable1.id, -2, 14, 0, 16, 30),
    clockEntry(responsable2.id, -2, 8, 30, 12, 30),
    clockEntry(responsable2.id, -2, 13, 30, 17, 30),
    clockEntry(miembro1.id,     -2, 9, 0, 14, 0),
    clockEntry(miembro1.id,     -2, 15, 0, 18, 0),
    clockEntry(miembro2.id,     -2, 7, 45, 12, 0),
    clockEntry(miembro2.id,     -2, 13, 0, 16, 45),

    // === Hace 3 dias (-3) ===
    clockEntry(admin.id,        -3, 8, 0, 12, 0),
    clockEntry(admin.id,        -3, 13, 0, 17, 15),
    clockEntry(responsable1.id, -3, 7, 45, 13, 15),
    clockEntry(responsable1.id, -3, 14, 15, 17, 45),
    clockEntry(responsable2.id, -3, 9, 15, 13, 45),
    clockEntry(responsable2.id, -3, 14, 45, 18, 15),
    clockEntry(miembro1.id,     -3, 8, 30, 12, 30),
    clockEntry(miembro1.id,     -3, 13, 30, 17, 30),
    clockEntry(miembro2.id,     -3, 8, 0, 12, 15),
    clockEntry(miembro2.id,     -3, 13, 15, 17, 0),

    // === Hace 4 dias (-4) ===
    clockEntry(admin.id,        -4, 8, 30, 13, 0),
    clockEntry(admin.id,        -4, 14, 0, 18, 0),
    clockEntry(responsable1.id, -4, 8, 0, 12, 30),
    clockEntry(responsable1.id, -4, 13, 30, 16, 0),
    clockEntry(miembro1.id,     -4, 7, 45, 12, 45),
    clockEntry(miembro1.id,     -4, 13, 45, 17, 15),
    clockEntry(miembro2.id,     -4, 9, 0, 13, 30),
    clockEntry(miembro2.id,     -4, 14, 30, 17, 30),

    // === Semana pasada (-7, -8, -9) ===
    clockEntry(admin.id,        -7, 8, 0, 12, 30),
    clockEntry(admin.id,        -7, 13, 30, 17, 0),
    clockEntry(responsable1.id, -7, 8, 15, 13, 0),
    clockEntry(responsable1.id, -7, 14, 0, 18, 0),
    clockEntry(responsable2.id, -7, 9, 0, 13, 0),
    clockEntry(responsable2.id, -7, 14, 0, 17, 0),
    clockEntry(miembro1.id,     -7, 8, 0, 12, 0),
    clockEntry(miembro1.id,     -7, 13, 0, 17, 0),
    clockEntry(miembro2.id,     -7, 8, 30, 12, 30),
    clockEntry(miembro2.id,     -7, 13, 30, 17, 30),

    clockEntry(admin.id,        -8, 7, 45, 12, 15),
    clockEntry(admin.id,        -8, 13, 15, 17, 30),
    clockEntry(responsable1.id, -8, 8, 0, 12, 0),
    clockEntry(responsable1.id, -8, 13, 0, 16, 30),
    clockEntry(responsable2.id, -8, 8, 30, 13, 0),
    clockEntry(responsable2.id, -8, 14, 0, 18, 15),
    clockEntry(miembro1.id,     -8, 9, 0, 13, 30),
    clockEntry(miembro1.id,     -8, 14, 30, 18, 0),

    clockEntry(admin.id,        -9, 8, 0, 12, 0),
    clockEntry(admin.id,        -9, 13, 0, 16, 0),
    clockEntry(responsable1.id, -9, 8, 30, 13, 30),
    clockEntry(responsable2.id, -9, 9, 0, 14, 0),
    clockEntry(responsable2.id, -9, 15, 0, 18, 0),
    clockEntry(miembro2.id,     -9, 8, 0, 12, 30),
    clockEntry(miembro2.id,     -9, 13, 30, 17, 0),
  ];

  await knex('time_entries').insert(timeEntries);

  // ========================
  // === RESUMEN FINAL ===
  // ========================
  console.log('');
  console.log('=== Datos de prueba cargados ===');
  console.log('');
  console.log(
    '  Empresas (6): Administradores, DigitalWave, CloudNine Solutions, TechVault, DataStream, NetPulse',
  );
  console.log(
    '  Maquinas (8): PRD-WEB-01/02, PRD-DB-01, PRD-CACHE-01, PRD-API-01, STG-WEB/DB-01, DEV-ALL-01',
  );
  console.log('  Tablones (3): Portal Web (OPEN), App Movil (OPEN), Migracion Legacy (CLOSED)');
  console.log('  Aplicaciones (12): 5 web + 4 mobile + 3 legacy');
  console.log(`  Tareas (${taskNum}): 22 en Portal Web + 15 en App Movil`);
  console.log(`  Fichajes (${timeEntries.length}): entradas de hoy, ultimos 4 dias y semana pasada`);
  console.log('  Tags, comentarios, historial, notificaciones y audit logs incluidos');
  console.log('');
  console.log('  Usuarios (password: Test1234!):');
  console.log('    admin@taskflow.com   → ADMIN');
  console.log('    maria@taskflow.com   → MODULE_RESPONSIBLE (DigitalWave)');
  console.log('    carlos@taskflow.com  → MODULE_RESPONSIBLE (CloudNine Solutions)');
  console.log('    ana@taskflow.com     → MEMBER (DigitalWave)');
  console.log('    pedro@taskflow.com   → MEMBER (CloudNine Solutions)');
  console.log('    laura@taskflow.com   → VIEWER (TechVault Systems)');
  console.log('');
}
