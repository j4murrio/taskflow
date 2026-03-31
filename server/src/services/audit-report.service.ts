import archiver from 'archiver';
import ExcelJS from 'exceljs';
import { BoardStatus, Roles } from '../constants';
import db from '../db/index';

function styleHeaderRow(sheet) {
  sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
  sheet.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF3B82F6' },
  };
}

// ---------- Data fetchers (shared between individual & global Excel) ----------

async function fetchBoardsData(startDate, endDate, filters) {
  let query = db('tasks')
    .leftJoin('boards', 'tasks.board_id', 'boards.id')
    .leftJoin('columns', 'tasks.column_id', 'columns.id')
    .leftJoin('applications', 'tasks.application_id', 'applications.id')
    .leftJoin('users as assignee', 'tasks.assignee_id', 'assignee.id')
    .leftJoin('users as responsible', 'tasks.responsible_id', 'responsible.id')
    .leftJoin('users as creator', 'tasks.created_by', 'creator.id')
    .whereBetween('tasks.created_at', [startDate, endDate + ' 23:59:59'])
    .select(
      'boards.name as board_name',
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
      'responsible.name as responsible_name',
      'creator.name as creator_name',
    )
    .orderBy([{ column: 'boards.name' }, { column: 'tasks.created_at', order: 'desc' }]);

  if (filters.board_ids?.length) {
    query = query.whereIn('tasks.board_id', filters.board_ids);
  }
  if (filters.application_ids?.length) {
    query = query.whereIn('tasks.application_id', filters.application_ids);
  } else if (filters.machine_ids?.length) {
    query = query.whereIn('applications.machine_id', filters.machine_ids);
  } else if (filters.company_ids?.length) {
    query = query.whereIn('applications.company_id', filters.company_ids);
  }

  return query;
}

async function fetchCompaniesData(filters) {
  let query = db('companies').select('companies.*').orderBy('companies.name', 'asc');
  if (filters.company_ids?.length) {
    query = query.whereIn('companies.id', filters.company_ids);
  }
  const companies = await query;
  const companyIds = companies.map((c) => c.id);

  const userCounts = companyIds.length
    ? await db('users')
        .whereIn('company_id', companyIds)
        .select('company_id')
        .count('* as count')
        .groupBy('company_id')
    : [];
  const machineCounts = companyIds.length
    ? await db('machine_companies')
        .whereIn('company_id', companyIds)
        .select('company_id')
        .count('* as count')
        .groupBy('company_id')
    : [];

  const userMap = {};
  for (const r of userCounts) userMap[r.company_id] = parseInt(r.count, 10);
  const machineMap = {};
  for (const r of machineCounts) machineMap[r.company_id] = parseInt(r.count, 10);

  return { companies, userMap, machineMap };
}

async function fetchMachinesData(filters) {
  let query = db('machines')
    .leftJoin('companies as resp_company', 'machines.responsible_company_id', 'resp_company.id')
    .select('machines.*', 'resp_company.name as responsible_company_name')
    .orderBy('machines.name', 'asc');
  if (filters.machine_ids?.length) {
    query = query.whereIn('machines.id', filters.machine_ids);
  } else if (filters.company_ids?.length) {
    const machineIdsFromUsage = await db('machine_companies')
      .whereIn('company_id', filters.company_ids)
      .pluck('machine_id');
    query = query.where(function () {
      this.whereIn('machines.id', machineIdsFromUsage).orWhereIn(
        'machines.responsible_company_id',
        filters.company_ids,
      );
    });
  }

  const machines = await query;
  const machineIds = machines.map((m) => m.id);
  const relations = machineIds.length
    ? await db('machine_companies')
        .join('companies', 'machine_companies.company_id', 'companies.id')
        .whereIn('machine_companies.machine_id', machineIds)
        .select('machine_companies.machine_id', 'companies.name as company_name')
    : [];
  const companiesByMachine = {};
  for (const r of relations) {
    if (!companiesByMachine[r.machine_id]) companiesByMachine[r.machine_id] = [];
    companiesByMachine[r.machine_id].push(r.company_name);
  }

  return { machines, companiesByMachine };
}

async function fetchApplicationsData(filters) {
  let query = db('applications')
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

  if (filters.application_ids?.length) {
    query = query.whereIn('applications.id', filters.application_ids);
  } else if (filters.machine_ids?.length) {
    query = query.whereIn('applications.machine_id', filters.machine_ids);
  } else if (filters.company_ids?.length) {
    query = query.whereIn('applications.company_id', filters.company_ids);
  }

  const apps = await query;
  const appIds = apps.map((a) => a.id);
  const taskStats = appIds.length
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
  for (const r of taskStats)
    statsByApp[r.application_id] = { total: parseInt(r.total, 10), closed: parseInt(r.closed, 10) };

  return { apps, statsByApp };
}

// ---------- Sheet builders (add sheet to existing workbook) ----------

function addBoardsSheet(workbook, tasks, lang) {
  if (!tasks.length) return;
  const h =
    lang === 'en'
      ? {
          board: 'Board',
          title: 'Title',
          description: 'Description',
          status: 'Status',
          priority: 'Priority',
          application: 'Application',
          estimatedHours: 'Estimated Hours',
          dedicatedHours: 'Dedicated Hours',
          assignee: 'Assignee',
          responsible: 'Responsible',
          createdBy: 'Created by',
          dueDate: 'Due date',
          createdAt: 'Created',
        }
      : {
          board: 'Tablón',
          title: 'Título',
          description: 'Descripción',
          status: 'Estado',
          priority: 'Prioridad',
          application: 'Aplicación',
          estimatedHours: 'Horas estimadas',
          dedicatedHours: 'Horas dedicadas',
          assignee: 'Asignado a',
          responsible: 'Responsable',
          createdBy: 'Creado por',
          dueDate: 'Vencimiento',
          createdAt: 'Creado',
        };

  const sheetName = lang === 'en' ? 'Boards & Tasks' : 'Tablones y Tareas';
  const sheet = workbook.addWorksheet(sheetName);
  sheet.columns = [
    { header: h.board, key: 'board_name', width: 25 },
    { header: h.title, key: 'title', width: 40 },
    { header: h.description, key: 'description', width: 50 },
    { header: h.status, key: 'column_name', width: 18 },
    { header: h.priority, key: 'priority', width: 12 },
    { header: h.application, key: 'application_name', width: 20 },
    { header: h.estimatedHours, key: 'estimated_hours', width: 12 },
    { header: h.dedicatedHours, key: 'dedicated_hours', width: 12 },
    { header: h.assignee, key: 'assignee_name', width: 22 },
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
}

function addCompaniesSheet(workbook, { companies, userMap, machineMap }, lang) {
  if (!companies.length) return;
  const h =
    lang === 'en'
      ? {
          name: 'Name',
          description: 'Description',
          users: 'Users',
          machines: 'Machines',
          createdAt: 'Created',
        }
      : {
          name: 'Nombre',
          description: 'Descripción',
          users: 'Usuarios',
          machines: 'Máquinas',
          createdAt: 'Creado',
        };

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
  for (const c of companies) {
    sheet.addRow({
      name: c.name,
      description: c.description || '',
      users_count: userMap[c.id] || 0,
      machines_count: machineMap[c.id] || 0,
      created_at: new Date(c.created_at).toLocaleString(locale),
    });
  }
}

function addMachinesSheet(workbook, { machines, companiesByMachine }, lang) {
  if (!machines.length) return;
  const h =
    lang === 'en'
      ? {
          name: 'Name',
          responsibleCompany: 'Responsible company',
          usageCompanies: 'Usage companies',
          location: 'Location',
          status: 'Status',
          description: 'Description',
          createdAt: 'Created',
        }
      : {
          name: 'Nombre',
          responsibleCompany: 'Empresa responsable',
          usageCompanies: 'Empresas usuarias',
          location: 'Ubicación',
          status: 'Estado',
          description: 'Descripción',
          createdAt: 'Creado',
        };

  const sheetName = lang === 'en' ? 'Machines' : 'Máquinas';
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
  for (const m of machines) {
    sheet.addRow({
      ...m,
      responsible_company_name: m.responsible_company_name || '',
      usage_companies: (companiesByMachine[m.id] || []).join(', '),
      created_at: new Date(m.created_at).toLocaleString(locale),
    });
  }
}

function addApplicationsSheet(workbook, { apps, statsByApp }, lang) {
  if (!apps.length) return;
  const h =
    lang === 'en'
      ? {
          name: 'Name',
          board: 'Board',
          responsible: 'Responsible',
          machine: 'Machine',
          company: 'Company',
          openTasks: 'Open tasks',
          closedTasks: 'Closed tasks',
          createdAt: 'Created',
        }
      : {
          name: 'Nombre',
          board: 'Tablón',
          responsible: 'Responsable',
          machine: 'Máquina',
          company: 'Empresa',
          openTasks: 'Tareas abiertas',
          closedTasks: 'Tareas cerradas',
          createdAt: 'Creado',
        };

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
}

// ---------- Excel generators (individual files) ----------

async function generateBoardsExcel(startDate, endDate, filters, lang) {
  const tasks = await fetchBoardsData(startDate, endDate, filters);
  if (!tasks.length) return null;
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'TaskFlow';
  addBoardsSheet(workbook, tasks, lang);
  const buffer = await workbook.xlsx.writeBuffer();
  const filename = lang === 'en' ? 'boards_tasks_audit.xlsx' : 'tablones_tareas_auditoria.xlsx';
  return { buffer: Buffer.from(buffer), filename };
}

async function generateCompaniesExcel(filters, lang) {
  const data = await fetchCompaniesData(filters);
  if (!data.companies.length) return null;
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'TaskFlow';
  addCompaniesSheet(workbook, data, lang);
  const buffer = await workbook.xlsx.writeBuffer();
  const filename = lang === 'en' ? 'companies_audit.xlsx' : 'empresas_auditoria.xlsx';
  return { buffer: Buffer.from(buffer), filename };
}

async function generateMachinesExcel(filters, lang) {
  const data = await fetchMachinesData(filters);
  if (!data.machines.length) return null;
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'TaskFlow';
  addMachinesSheet(workbook, data, lang);
  const buffer = await workbook.xlsx.writeBuffer();
  const filename = lang === 'en' ? 'machines_audit.xlsx' : 'maquinas_auditoria.xlsx';
  return { buffer: Buffer.from(buffer), filename };
}

async function generateApplicationsExcel(filters, lang) {
  const data = await fetchApplicationsData(filters);
  if (!data.apps.length) return null;
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'TaskFlow';
  addApplicationsSheet(workbook, data, lang);
  const buffer = await workbook.xlsx.writeBuffer();
  const filename = lang === 'en' ? 'applications_audit.xlsx' : 'aplicaciones_auditoria.xlsx';
  return { buffer: Buffer.from(buffer), filename };
}

// ---------- Global Excel (all sections as sheets in one workbook) ----------

async function generateGlobalExcel(startDate, endDate, filters, lang) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'TaskFlow';
  let hasSheets = false;

  if (filters.board_ids?.length) {
    const tasks = await fetchBoardsData(startDate, endDate, filters);
    if (tasks.length) {
      addBoardsSheet(workbook, tasks, lang);
      hasSheets = true;
    }
  }
  if (filters.company_ids?.length) {
    const data = await fetchCompaniesData(filters);
    if (data.companies.length) {
      addCompaniesSheet(workbook, data, lang);
      hasSheets = true;
    }
  }
  if (filters.machine_ids?.length) {
    const data = await fetchMachinesData(filters);
    if (data.machines.length) {
      addMachinesSheet(workbook, data, lang);
      hasSheets = true;
    }
  }
  if (filters.application_ids?.length) {
    const data = await fetchApplicationsData(filters);
    if (data.apps.length) {
      addApplicationsSheet(workbook, data, lang);
      hasSheets = true;
    }
  }

  if (!hasSheets) return null;

  const buffer = await workbook.xlsx.writeBuffer();
  const filename = lang === 'en' ? 'global_audit.xlsx' : 'auditoria_global.xlsx';
  return { buffer: Buffer.from(buffer), filename };
}

// ---------- Boards with tasks in date range ----------

export async function getBoardsInRange(startDate, endDate) {
  const boards = await db('boards')
    .whereExists(function () {
      this.select(db.raw(1))
        .from('tasks')
        .whereRaw('tasks.board_id = boards.id')
        .whereBetween('tasks.created_at', [startDate, endDate + ' 23:59:59']);
    })
    .where('boards.status', BoardStatus.OPEN)
    .select('id', 'name')
    .orderBy('name', 'asc');

  if (boards.length > 0) {
    const boardIds = boards.map((b) => b.id);
    const relations = await db('board_companies')
      .join('companies', 'board_companies.company_id', 'companies.id')
      .whereIn('board_companies.board_id', boardIds)
      .select('board_companies.board_id', 'companies.id as company_id');
    const companyIdsByBoard = {};
    for (const rel of relations) {
      if (!companyIdsByBoard[rel.board_id]) companyIdsByBoard[rel.board_id] = [];
      companyIdsByBoard[rel.board_id].push(rel.company_id);
    }
    for (const board of boards) {
      board.company_ids = companyIdsByBoard[board.id] || [];
    }
  }

  return boards;
}

// ---------- Main CRUD ----------

export async function createAudit({ name, startDate, endDate, filters, lang, userId }) {
  const trx = await db.transaction();

  try {
    // 1. Create audit record
    const [audit] = await trx('audits')
      .insert({
        name,
        start_date: startDate,
        end_date: endDate,
        filters: JSON.stringify(filters),
        created_by: userId,
      })
      .returning('*');

    // 2. Generate Excel reports only for selected sections
    const typeLabels =
      lang === 'en'
        ? {
            boards: 'Boards & Tasks',
            companies: 'Companies',
            machines: 'Machines',
            applications: 'Applications',
            global: 'Global',
          }
        : {
            boards: 'Tablones y Tareas',
            companies: 'Empresas',
            machines: 'Máquinas',
            applications: 'Aplicaciones',
            global: 'Global',
          };

    const generators = [];
    if (filters.board_ids?.length)
      generators.push({
        fn: generateBoardsExcel,
        type: 'boards',
        args: [startDate, endDate, filters, lang],
      });
    if (filters.company_ids?.length)
      generators.push({ fn: generateCompaniesExcel, type: 'companies', args: [filters, lang] });
    if (filters.machine_ids?.length)
      generators.push({ fn: generateMachinesExcel, type: 'machines', args: [filters, lang] });
    if (filters.application_ids?.length)
      generators.push({
        fn: generateApplicationsExcel,
        type: 'applications',
        args: [filters, lang],
      });

    for (const gen of generators) {
      const result = await gen.fn(...gen.args);
      if (!result) continue;

      const { buffer, filename } = result;
      const [doc] = await trx('documents')
        .insert({
          entity_type: 'audit',
          entity_id: audit.id,
          filename,
          mimetype: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          data: buffer,
          comment: `${name} - ${typeLabels[gen.type] || gen.type}`,
          uploaded_by: userId,
        })
        .returning(['id', 'filename', 'mimetype', 'comment', 'created_at']);

      await trx('audit_documents').insert({
        audit_id: audit.id,
        document_id: doc.id,
        doc_type: gen.type,
      });
    }

    // 3. Generate global Excel (all sections as sheets in one workbook)
    const globalResult = await generateGlobalExcel(startDate, endDate, filters, lang);
    if (globalResult) {
      const [globalDoc] = await trx('documents')
        .insert({
          entity_type: 'audit',
          entity_id: audit.id,
          filename: globalResult.filename,
          mimetype: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          data: globalResult.buffer,
          comment: `${name} - ${typeLabels.global}`,
          uploaded_by: userId,
        })
        .returning(['id', 'filename', 'mimetype', 'comment', 'created_at']);

      await trx('audit_documents').insert({
        audit_id: audit.id,
        document_id: globalDoc.id,
        doc_type: 'global',
      });
    }

    await trx.commit();
    return audit;
  } catch (error) {
    await trx.rollback();
    throw error;
  }
}

export async function getAll({
  page = 1,
  limit = 10,
  userId = null,
  role = null,
  search = null,
  created_by = null,
  date_from = null,
  date_to = null,
}) {
  let baseQuery = db('audits').leftJoin('users', 'audits.created_by', 'users.id');

  if (role !== Roles.ADMIN && userId) {
    baseQuery = baseQuery.where('audits.created_by', userId);
  }
  if (search) {
    const s = `%${search}%`;
    baseQuery = baseQuery.where(function () {
      this.where('audits.name', 'ilike', s).orWhere('users.name', 'ilike', s).orWhere('users.email', 'ilike', s);
    });
  }
  if (created_by) {
    baseQuery = baseQuery.where('audits.created_by', created_by);
  }
  if (date_from) {
    baseQuery = baseQuery.where('audits.start_date', '>=', date_from);
  }
  if (date_to) {
    baseQuery = baseQuery.where('audits.end_date', '<=', date_to);
  }

  const countResult = await baseQuery.clone().clear('select').count('* as total').first();
  const total = parseInt(countResult.total, 10);

  const audits = await baseQuery
    .clone()
    .select('audits.*', 'users.name as creator_name')
    .orderBy('audits.created_at', 'desc')
    .limit(limit)
    .offset((page - 1) * limit);

  return { audits, total, page, limit };
}

export async function getById(id, userId = null, role = null) {
  const audit = await db('audits')
    .leftJoin('users', 'audits.created_by', 'users.id')
    .where('audits.id', id)
    .select('audits.*', 'users.name as creator_name')
    .first();

  if (!audit) throw Object.assign(new Error('Audit not found'), { status: 404 });
  if (role !== Roles.ADMIN && userId && audit.created_by !== userId) {
    throw Object.assign(new Error('Forbidden'), { status: 403 });
  }

  const documents = await db('audit_documents')
    .join('documents', 'audit_documents.document_id', 'documents.id')
    .where('audit_documents.audit_id', id)
    .select(
      'documents.id',
      'documents.filename',
      'documents.mimetype',
      'documents.comment',
      'documents.created_at',
      'audit_documents.doc_type',
    );

  return { ...audit, documents };
}

export async function downloadAllAsZip(id, userId = null, role = null) {
  const audit = await db('audits').where({ id }).first();
  if (!audit) throw Object.assign(new Error('Audit not found'), { status: 404 });
  if (role !== Roles.ADMIN && userId && audit.created_by !== userId) {
    throw Object.assign(new Error('Forbidden'), { status: 403 });
  }

  const docs = await db('audit_documents')
    .join('documents', 'audit_documents.document_id', 'documents.id')
    .where('audit_documents.audit_id', id)
    .select('documents.filename', 'documents.data', 'documents.mimetype');

  const archive = archiver('zip', { zlib: { level: 9 } });
  for (const doc of docs) {
    archive.append(doc.data, { name: doc.filename });
  }
  archive.finalize();

  return { archive, auditName: audit.name };
}

export async function remove(id, userId = null, role = null) {
  const audit = await db('audits').where({ id }).first();
  if (!audit) throw Object.assign(new Error('Audit not found'), { status: 404 });
  if (role !== Roles.ADMIN && userId && audit.created_by !== userId) {
    throw Object.assign(new Error('Forbidden'), { status: 403 });
  }
  // Documents cascade via audit_documents + manual cleanup
  const docIds = await db('audit_documents').where({ audit_id: id }).pluck('document_id');
  if (docIds.length) {
    await db('documents').whereIn('id', docIds).del();
  }
  await db('audits').where({ id }).del();
}
