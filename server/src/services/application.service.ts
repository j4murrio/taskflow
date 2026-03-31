import db from '../db/index';
import * as documentService from './document.service';

export async function getAll({ page = 1, limit = 20, search = null, folder_id = null } = {}) {
  let query = db('applications')
    .join('users', 'applications.responsible_id', 'users.id')
    .join('boards', 'applications.board_id', 'boards.id')
    .join('machines', 'applications.machine_id', 'machines.id')
    .join('companies', 'applications.company_id', 'companies.id');

  if (folder_id) {
    if (folder_id === '__none__') {
      query = query.whereNull('applications.folder_id');
    } else {
      query = query.where('applications.folder_id', folder_id);
    }
  }

  if (search) {
    const s = `%${search}%`;
    query = query.where(function () {
      this.where('applications.name', 'ilike', s)
        .orWhere('users.name', 'ilike', s)
        .orWhere('boards.name', 'ilike', s)
        .orWhere('machines.name', 'ilike', s)
        .orWhere('companies.name', 'ilike', s);
    });
  }

  const countResult = await query.clone().clear('select').count('* as total').first();
  const total = parseInt(countResult.total, 10);

  const apps = await query
    .select(
      'applications.*',
      'users.name as responsible_name',
      'boards.name as board_name',
      'machines.name as machine_name',
      'companies.name as company_name',
    )
    .orderBy('applications.name', 'asc')
    .limit(limit)
    .offset((page - 1) * limit);

  const data = apps.map((app) => ({
    ...app,
    machine: { id: app.machine_id, name: app.machine_name },
    company: { id: app.company_id, name: app.company_name },
  }));

  return { data, total, page, limit };
}

export async function getByBoard(boardId) {
  return db('applications')
    .join('users', 'applications.responsible_id', 'users.id')
    .join('machines', 'applications.machine_id', 'machines.id')
    .join('companies', 'applications.company_id', 'companies.id')
    .where('applications.board_id', boardId)
    .select(
      'applications.*',
      'users.name as responsible_name',
      'users.email as responsible_email',
      'machines.name as machine_name',
      'companies.name as company_name',
    );
}

export async function getById(id) {
  const app = await db('applications')
    .join('users', 'applications.responsible_id', 'users.id')
    .join('boards', 'applications.board_id', 'boards.id')
    .join('machines', 'applications.machine_id', 'machines.id')
    .join('companies', 'applications.company_id', 'companies.id')
    .where('applications.id', id)
    .select(
      'applications.*',
      'users.name as responsible_name',
      'boards.name as board_name',
      'machines.name as machine_name',
      'companies.name as company_name',
    )
    .first();
  if (!app) throw Object.assign(new Error('Application not found'), { status: 404 });

  return app;
}

export async function getByResponsible(userId) {
  return db('applications')
    .join('boards', 'applications.board_id', 'boards.id')
    .where('applications.responsible_id', userId)
    .select('applications.*', 'boards.name as board_name');
}

export async function create(data) {
  const [app] = await db('applications')
    .insert({
      board_id: data.board_id,
      name: data.name,
      responsible_id: data.responsible_id,
      machine_id: data.machine_id,
      company_id: data.company_id,
    })
    .returning('*');

  return app;
}

export async function update(id, data) {
  const updates = {};
  if (data.name) updates.name = data.name;
  if (data.responsible_id) updates.responsible_id = data.responsible_id;
  if (data.machine_id) updates.machine_id = data.machine_id;
  if (data.company_id) updates.company_id = data.company_id;

  const [app] = await db('applications').where({ id }).update(updates).returning('*');
  if (!app) throw Object.assign(new Error('Application not found'), { status: 404 });

  return app;
}

export async function remove(id) {
  const tasks = await db('tasks').where({ application_id: id }).count('* as count').first();
  if (parseInt(tasks.count, 10) > 0) {
    throw Object.assign(new Error('Cannot delete application with tasks'), { status: 400 });
  }
  await documentService.removeByEntity('application', id);
  await db('applications').where({ id }).del();
}

export async function getStats(applicationId) {
  const total = await db('tasks')
    .where({ application_id: applicationId })
    .count('* as count')
    .first();
  const byPriority = await db('tasks')
    .where({ application_id: applicationId })
    .select('priority')
    .count('* as count')
    .groupBy('priority');

  const closed = await db('tasks')
    .join('columns', 'tasks.column_id', 'columns.id')
    .where({ 'tasks.application_id': applicationId, 'columns.is_closed_state': true })
    .count('* as count')
    .first();

  return {
    total: parseInt(total.count, 10),
    closed: parseInt(closed.count, 10),
    open: parseInt(total.count, 10) - parseInt(closed.count, 10),
    byPriority: byPriority.map((p) => ({ priority: p.priority, count: parseInt(p.count, 10) })),
  };
}
