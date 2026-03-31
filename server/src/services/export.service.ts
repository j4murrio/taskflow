import ExcelJS from 'exceljs';
import db from '../db/index';

const headers = {
  board: {
    es: {
      title: 'Titulo',
      description: 'Descripcion',
      status: 'Estado',
      priority: 'Prioridad',
      application: 'Aplicacion',
      estimatedHours: 'Horas estimadas',
      dedicatedHours: 'Horas dedicadas',
      assignee: 'Asignado a',
      assigneeEmail: 'Email asignado',
      responsible: 'Responsable',
      createdBy: 'Creado por',
      dueDate: 'Vencimiento',
      createdAt: 'Creado',
    },
    en: {
      title: 'Title',
      description: 'Description',
      status: 'Status',
      priority: 'Priority',
      application: 'Application',
      estimatedHours: 'Estimated hours',
      dedicatedHours: 'Dedicated hours',
      assignee: 'Assignee',
      assigneeEmail: 'Assignee email',
      responsible: 'Responsible',
      createdBy: 'Created by',
      dueDate: 'Due date',
      createdAt: 'Created',
    },
  },
  machines: {
    es: {
      name: 'Nombre',
      responsibleCompany: 'Empresa responsable',
      usageCompanies: 'Empresas usuarias',
      location: 'Ubicacion',
      status: 'Estado',
      description: 'Descripcion',
      createdAt: 'Creado',
    },
    en: {
      name: 'Name',
      responsibleCompany: 'Responsible company',
      usageCompanies: 'Usage companies',
      location: 'Location',
      status: 'Status',
      description: 'Description',
      createdAt: 'Created',
    },
  },
  companies: {
    es: {
      name: 'Nombre',
      description: 'Descripcion',
      users: 'Usuarios',
      machines: 'Maquinas',
      createdAt: 'Creado',
    },
    en: {
      name: 'Name',
      description: 'Description',
      users: 'Users',
      machines: 'Machines',
      createdAt: 'Created',
    },
  },
  applications: {
    es: {
      name: 'Nombre',
      board: 'Tablon',
      responsible: 'Responsable',
      machine: 'Maquina',
      company: 'Empresa',
      openTasks: 'Tareas abiertas',
      closedTasks: 'Tareas cerradas',
      createdAt: 'Creado',
    },
    en: {
      name: 'Name',
      board: 'Board',
      responsible: 'Responsible',
      machine: 'Machine',
      company: 'Company',
      openTasks: 'Open tasks',
      closedTasks: 'Closed tasks',
      createdAt: 'Created',
    },
  },
};

function styleHeaderRow(sheet) {
  sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
  sheet.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF3B82F6' },
  };
}

export async function exportBoardToExcel(boardId, lang = 'es') {
  const h = headers.board[lang] || headers.board.es;

  const board = await db('boards').where({ id: boardId }).first();
  if (!board) throw Object.assign(new Error('Board not found'), { status: 404 });

  const tasks = await db('tasks')
    .leftJoin('columns', 'tasks.column_id', 'columns.id')
    .leftJoin('applications', 'tasks.application_id', 'applications.id')
    .leftJoin('users as assignee', 'tasks.assignee_id', 'assignee.id')
    .leftJoin('users as responsible', 'tasks.responsible_id', 'responsible.id')
    .leftJoin('users as creator', 'tasks.created_by', 'creator.id')
    .where('tasks.board_id', boardId)
    .select(
      'tasks.title',
      'tasks.description',
      'tasks.priority',
      'tasks.estimated_hours',
      'tasks.dedicated_hours',
      'tasks.due_date',
      'tasks.created_at',
      'columns.name as column_name',
      'applications.name as application_name',
      'assignee.name as assignee_name',
      'assignee.email as assignee_email',
      'responsible.name as responsible_name',
      'creator.name as creator_name',
    )
    .orderBy('tasks.created_at', 'desc');

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'TaskFlow';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet(board.name);

  sheet.columns = [
    { header: h.title, key: 'title', width: 40 },
    { header: h.description, key: 'description', width: 50 },
    { header: h.status, key: 'column_name', width: 18 },
    { header: h.priority, key: 'priority', width: 12 },
    { header: h.application, key: 'application_name', width: 20 },
    { header: h.estimatedHours, key: 'estimated_hours', width: 12 },
    { header: h.dedicatedHours, key: 'dedicated_hours', width: 12 },
    { header: h.assignee, key: 'assignee_name', width: 22 },
    { header: h.assigneeEmail, key: 'assignee_email', width: 28 },
    { header: h.responsible, key: 'responsible_name', width: 22 },
    { header: h.createdBy, key: 'creator_name', width: 22 },
    { header: h.dueDate, key: 'due_date', width: 14 },
    { header: h.createdAt, key: 'created_at', width: 20 },
  ];

  styleHeaderRow(sheet);

  const locale = lang === 'en' ? 'en-GB' : 'es-ES';
  for (const task of tasks) {
    sheet.addRow({
      ...task,
      due_date: task.due_date ? new Date(task.due_date).toLocaleDateString(locale) : '',
      created_at: new Date(task.created_at).toLocaleString(locale),
    });
  }

  return { workbook, filename: `${board.name.replace(/[^a-zA-Z0-9_-]/g, '_')}_tasks.xlsx` };
}

export async function exportMachinesToExcel(companyId, lang = 'es') {
  const h = headers.machines[lang] || headers.machines.es;

  let query = db('machines')
    .leftJoin('companies as resp_company', 'machines.responsible_company_id', 'resp_company.id')
    .select(
      'machines.id',
      'machines.name',
      'machines.location',
      'machines.status',
      'machines.description',
      'machines.created_at',
      'resp_company.name as responsible_company_name',
    );

  if (companyId) {
    query = query
      .join('machine_companies', 'machines.id', 'machine_companies.machine_id')
      .where('machine_companies.company_id', companyId);
  }

  const machines = await query.orderBy('machines.name', 'asc');

  // Load companies for each machine
  const machineIds = machines.map((m) => m.id);
  const relations =
    machineIds.length > 0
      ? await db('machine_companies')
          .join('companies', 'machine_companies.company_id', 'companies.id')
          .whereIn('machine_companies.machine_id', machineIds)
          .select('machine_companies.machine_id', 'companies.name as company_name')
      : [];

  const companiesByMachine = {};
  for (const rel of relations) {
    if (!companiesByMachine[rel.machine_id]) companiesByMachine[rel.machine_id] = [];
    companiesByMachine[rel.machine_id].push(rel.company_name);
  }

  for (const machine of machines) {
    machine.company_name = (companiesByMachine[machine.id] || []).join(', ');
  }

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'TaskFlow';
  const sheetName = lang === 'en' ? 'Machines' : 'Maquinas';
  const sheet = workbook.addWorksheet(sheetName);

  sheet.columns = [
    { header: h.name, key: 'name', width: 30 },
    { header: h.responsibleCompany, key: 'responsible_company_name', width: 25 },
    { header: h.usageCompanies, key: 'usage_companies', width: 25 },
    { header: h.location, key: 'location', width: 25 },
    { header: h.status, key: 'status', width: 15 },
    { header: h.description, key: 'description', width: 40 },
    { header: h.createdAt, key: 'created_at', width: 20 },
  ];

  styleHeaderRow(sheet);

  const locale = lang === 'en' ? 'en-GB' : 'es-ES';
  for (const machine of machines) {
    sheet.addRow({
      ...machine,
      responsible_company_name: machine.responsible_company_name || '',
      usage_companies: (companiesByMachine[machine.id] || []).join(', '),
      created_at: new Date(machine.created_at).toLocaleString(locale),
    });
  }

  return { workbook, filename: `${sheetName.toLowerCase()}_export.xlsx` };
}

export async function exportCompaniesToExcel(lang = 'es') {
  const h = headers.companies[lang] || headers.companies.es;

  const companies = await db('companies').select('companies.*').orderBy('companies.name', 'asc');

  const companyIds = companies.map((c) => c.id);
  const userCounts =
    companyIds.length > 0
      ? await db('users')
          .whereIn('company_id', companyIds)
          .select('company_id')
          .count('* as count')
          .groupBy('company_id')
      : [];
  const machineCounts =
    companyIds.length > 0
      ? await db('machine_companies')
          .whereIn('company_id', companyIds)
          .select('company_id')
          .count('* as count')
          .groupBy('company_id')
      : [];

  const userMap = {};
  for (const row of userCounts) userMap[row.company_id] = parseInt(row.count, 10);
  const machineMap = {};
  for (const row of machineCounts) machineMap[row.company_id] = parseInt(row.count, 10);

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'TaskFlow';
  const sheetName = lang === 'en' ? 'Companies' : 'Empresas';
  const sheet = workbook.addWorksheet(sheetName);

  sheet.columns = [
    { header: h.name, key: 'name', width: 30 },
    { header: h.description, key: 'description', width: 40 },
    { header: h.users, key: 'users_count', width: 12 },
    { header: h.machines, key: 'machines_count', width: 12 },
    { header: h.createdAt, key: 'created_at', width: 20 },
  ];

  styleHeaderRow(sheet);

  const locale = lang === 'en' ? 'en-GB' : 'es-ES';
  for (const company of companies) {
    sheet.addRow({
      name: company.name,
      description: company.description || '',
      users_count: userMap[company.id] || 0,
      machines_count: machineMap[company.id] || 0,
      created_at: new Date(company.created_at).toLocaleString(locale),
    });
  }

  return { workbook, filename: `${sheetName.toLowerCase()}_export.xlsx` };
}

export async function exportApplicationsToExcel(lang = 'es') {
  const h = headers.applications[lang] || headers.applications.es;

  const apps = await db('applications')
    .join('users', 'applications.responsible_id', 'users.id')
    .join('boards', 'applications.board_id', 'boards.id')
    .join('machines', 'applications.machine_id', 'machines.id')
    .join('companies', 'applications.company_id', 'companies.id')
    .select(
      'applications.id',
      'applications.name',
      'applications.created_at',
      'users.name as responsible_name',
      'boards.name as board_name',
      'machines.name as machine_name',
      'companies.name as company_name',
    )
    .orderBy('applications.name', 'asc');

  const appIds = apps.map((a) => a.id);

  // Task stats per app
  const taskStats =
    appIds.length > 0
      ? await db('tasks')
          .leftJoin('columns', 'tasks.column_id', 'columns.id')
          .whereIn('tasks.application_id', appIds)
          .select(
            'tasks.application_id',
            db.raw('COUNT(*) as total'),
            db.raw('SUM(CASE WHEN columns.is_closed_state = true THEN 1 ELSE 0 END) as closed'),
          )
          .groupBy('tasks.application_id')
      : [];

  const statsByApp = {};
  for (const row of taskStats) {
    statsByApp[row.application_id] = {
      total: parseInt(row.total, 10),
      closed: parseInt(row.closed, 10),
    };
  }

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'TaskFlow';
  const sheetName = lang === 'en' ? 'Applications' : 'Aplicaciones';
  const sheet = workbook.addWorksheet(sheetName);

  sheet.columns = [
    { header: h.name, key: 'name', width: 30 },
    { header: h.board, key: 'board_name', width: 25 },
    { header: h.responsible, key: 'responsible_name', width: 22 },
    { header: h.machine, key: 'machine_name', width: 25 },
    { header: h.company, key: 'company_name', width: 25 },
    { header: h.openTasks, key: 'open_tasks', width: 15 },
    { header: h.closedTasks, key: 'closed_tasks', width: 15 },
    { header: h.createdAt, key: 'created_at', width: 20 },
  ];

  styleHeaderRow(sheet);

  const locale = lang === 'en' ? 'en-GB' : 'es-ES';
  for (const app of apps) {
    const stats = statsByApp[app.id] || { total: 0, closed: 0 };
    sheet.addRow({
      name: app.name,
      board_name: app.board_name,
      responsible_name: app.responsible_name,
      machine_name: app.machine_name || '',
      company_name: app.company_name || '',
      open_tasks: stats.total - stats.closed,
      closed_tasks: stats.closed,
      created_at: new Date(app.created_at).toLocaleString(locale),
    });
  }

  return { workbook, filename: `${sheetName.toLowerCase()}_export.xlsx` };
}
