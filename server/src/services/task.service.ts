import { Priorities, TaskStatus } from '../constants';
import db from '../db/index';
import * as documentService from './document.service';

export async function getByBoard(boardId, filters = {}) {
  let query = db('tasks')
    .leftJoin('columns', 'tasks.column_id', 'columns.id')
    .leftJoin('applications', 'tasks.application_id', 'applications.id')
    .leftJoin('users as assignee', 'tasks.assignee_id', 'assignee.id')
    .leftJoin('users as responsible', 'tasks.responsible_id', 'responsible.id')
    .leftJoin('users as creator', 'tasks.created_by', 'creator.id')
    .where('tasks.board_id', boardId)
    .select(
      'tasks.*',
      'columns.name as column_name',
      'columns.color as column_color',
      'columns.is_closed_state',
      'applications.name as application_name',
      'applications.responsible_id as application_responsible_id',
      'assignee.name as assignee_name',
      'responsible.name as responsible_name',
      'creator.name as creator_name',
    );

  if (filters.hideClosed === true || filters.hideClosed === 'true') {
    query = query.where('columns.is_closed_state', false);
  }
  if (filters.assignee_id) {
    query = query.where('tasks.assignee_id', filters.assignee_id);
  }
  if (filters.application_id) {
    query = query.where('tasks.application_id', filters.application_id);
  }
  if (filters.priority) {
    query = query.where('tasks.priority', filters.priority);
  }
  if (filters.status) {
    query = query.where('tasks.status', filters.status);
  }
  if (filters.search) {
    const s = `%${filters.search}%`;
    query = query.where(function () {
      this.where('tasks.title', 'ilike', s)
        .orWhere('tasks.description', 'ilike', s)
        .orWhere('assignee.name', 'ilike', s)
        .orWhere('responsible.name', 'ilike', s)
        .orWhere('creator.name', 'ilike', s)
        .orWhere('applications.name', 'ilike', s)
        .orWhere('columns.name', 'ilike', s)
        .orWhere('tasks.priority', 'ilike', s)
        .orWhere(db.raw('CAST(tasks.task_number AS TEXT)'), 'ilike', s)
        .orWhere(db.raw(`(COALESCE((SELECT TRIM(BOTH '"' FROM value::text) FROM app_settings WHERE key = 'task_prefix'), 'TF') || '-' || CAST(tasks.task_number AS TEXT))`), 'ilike', s);
    });
  }
  if (filters.due_before) {
    query = query.where('tasks.due_date', '<=', filters.due_before);
  }

  return query.orderBy('tasks.position', 'asc');
}

export async function getByBoardPaginated(
  boardId,
  { page = 1, limit = 10, sort = 'created_at', order = 'desc', ...filters },
) {
  let query = db('tasks')
    .leftJoin('columns', 'tasks.column_id', 'columns.id')
    .leftJoin('applications', 'tasks.application_id', 'applications.id')
    .leftJoin('users as assignee', 'tasks.assignee_id', 'assignee.id')
    .leftJoin('users as task_responsible', 'tasks.responsible_id', 'task_responsible.id')
    .leftJoin('users as app_responsible', 'applications.responsible_id', 'app_responsible.id')
    .where('tasks.board_id', boardId)
    .select(
      'tasks.*',
      'columns.name as column_name',
      'columns.color as column_color',
      'applications.name as application_name',
      'assignee.name as assignee_name',
      'task_responsible.name as responsible_name',
      'app_responsible.name as app_responsible_name',
    );

  if (filters.hideClosed === true || filters.hideClosed === 'true') {
    query = query.where('columns.is_closed_state', false);
  }
  if (filters.application_id) query = query.where('tasks.application_id', filters.application_id);
  if (filters.priority) query = query.where('tasks.priority', filters.priority);
  if (filters.assignee_id) query = query.where('tasks.assignee_id', filters.assignee_id);
  if (filters.status) query = query.where('tasks.status', filters.status);
  if (filters.due_before) query = query.where('tasks.due_date', '<=', filters.due_before);
  if (filters.search) {
    const s = `%${filters.search}%`;
    query = query.where(function () {
      this.where('tasks.title', 'ilike', s)
        .orWhere('tasks.description', 'ilike', s)
        .orWhere('assignee.name', 'ilike', s)
        .orWhere('task_responsible.name', 'ilike', s)
        .orWhere('applications.name', 'ilike', s)
        .orWhere('columns.name', 'ilike', s)
        .orWhere('tasks.priority', 'ilike', s)
        .orWhere(db.raw('CAST(tasks.task_number AS TEXT)'), 'ilike', s)
        .orWhere(db.raw(`(COALESCE((SELECT TRIM(BOTH '"' FROM value::text) FROM app_settings WHERE key = 'task_prefix'), 'TF') || '-' || CAST(tasks.task_number AS TEXT))`), 'ilike', s);
    });
  }

  const countResult = await query.clone().clearSelect().count('* as total').first();
  const total = parseInt(countResult.total, 10);

  const sortMap = {
    title: 'tasks.title',
    priority: 'tasks.priority',
    created_at: 'tasks.created_at',
    due_date: 'tasks.due_date',
    position: 'tasks.position',
    application_name: 'applications.name',
    assignee_name: 'assignee.name',
    responsible_name: 'task_responsible.name',
    column_name: 'columns.name',
  };
  const sortColumn = sortMap[sort] || 'tasks.created_at';
  const tasks = await query
    .orderBy(sortColumn, order === 'asc' ? 'asc' : 'desc')
    .limit(limit)
    .offset((page - 1) * limit);

  return { tasks, total, page, limit };
}

export async function getById(id) {
  const task = await db('tasks')
    .leftJoin('columns', 'tasks.column_id', 'columns.id')
    .leftJoin('applications', 'tasks.application_id', 'applications.id')
    .leftJoin('users as assignee', 'tasks.assignee_id', 'assignee.id')
    .leftJoin('users as responsible', 'tasks.responsible_id', 'responsible.id')
    .leftJoin('users as creator', 'tasks.created_by', 'creator.id')
    .where('tasks.id', id)
    .select(
      'tasks.*',
      'columns.name as column_name',
      'columns.color as column_color',
      'columns.is_closed_state',
      'applications.name as application_name',
      'applications.responsible_id as application_responsible_id',
      'assignee.name as assignee_name',
      'responsible.name as responsible_name',
      'creator.name as creator_name',
    )
    .first();

  if (!task) throw Object.assign(new Error('Task not found'), { status: 404 });

  const tags = await db('task_tags').where({ task_id: id });
  const images = await db('task_images')
    .where({ task_id: id })
    .select('id', 'filename', 'mimetype', 'uploaded_by', 'created_at');
  const comments = await db('task_comments')
    .join('users', 'task_comments.user_id', 'users.id')
    .where('task_comments.task_id', id)
    .select('task_comments.*', 'users.name as user_name')
    .orderBy('task_comments.created_at', 'asc');
  const history = await db('task_history')
    .join('users', 'task_history.user_id', 'users.id')
    .where('task_history.task_id', id)
    .select('task_history.*', 'users.name as user_name')
    .orderBy('task_history.created_at', 'desc');

  return { ...task, tags, images, comments, history };
}

export async function create(data, userId) {
  const maxPos = await db('tasks')
    .where({ column_id: data.column_id })
    .max('position as max')
    .first();

  // Default responsible_id to the application's responsible if not provided
  let responsibleId = data.responsible_id || null;
  if (!responsibleId && data.application_id) {
    const app = await db('applications').where({ id: data.application_id }).first();
    if (app) responsibleId = app.responsible_id;
  }

  const [task] = await db('tasks')
    .insert({
      board_id: data.board_id,
      column_id: data.column_id,
      application_id: data.application_id,
      title: data.title,
      description: data.description,
      priority: data.priority || Priorities.MEDIUM,
      status: data.status || TaskStatus.OPEN,
      assignee_id: data.assignee_id || null,
      responsible_id: responsibleId,
      created_by: userId,
      due_date: data.due_date || null,
      position: (maxPos?.max ?? -1) + 1,
      estimated_hours: data.estimated_hours ?? 0,
      dedicated_hours: data.dedicated_hours ?? 0,
    })
    .returning('*');

  // Add tags
  if (data.tags && data.tags.length > 0) {
    await db('task_tags').insert(
      data.tags.map((t) => ({ task_id: task.id, label: t.label, color: t.color || '#3b82f6' })),
    );
  }

  // Log history
  await db('task_history').insert({
    task_id: task.id,
    user_id: userId,
    action: 'CREATED',
    new_value: task.title,
  });

  return task;
}

async function resolveUserName(userId) {
  if (!userId) return null;
  const user = await db('users').where({ id: userId }).select('name').first();
  return user?.name || null;
}

async function resolveApplicationName(appId) {
  if (!appId) return null;
  const app = await db('applications').where({ id: appId }).select('name').first();
  return app?.name || null;
}

async function resolveColumnName(columnId) {
  if (!columnId) return null;
  const col = await db('columns').where({ id: columnId }).select('name').first();
  return col?.name || null;
}

export async function update(id, data, userId) {
  const existing = await db('tasks').where({ id }).first();
  if (!existing) throw Object.assign(new Error('Task not found'), { status: 404 });
  const updates: Record<string, any> = {};
  const historyEntries = [];

  // ...existing code for other fields...

  if (data.estimated_hours !== undefined && data.estimated_hours !== existing.estimated_hours) {
    updates.estimated_hours = data.estimated_hours;
    historyEntries.push({
      task_id: id,
      user_id: userId,
      action: 'ESTIMATED_HOURS_CHANGED',
      old_value: existing.estimated_hours != null ? String(existing.estimated_hours) : null,
      new_value: data.estimated_hours != null ? String(data.estimated_hours) : null,
    });
  }
  if (data.dedicated_hours !== undefined && data.dedicated_hours !== existing.dedicated_hours) {
    updates.dedicated_hours = data.dedicated_hours;
    historyEntries.push({
      task_id: id,
      user_id: userId,
      action: 'DEDICATED_HOURS_CHANGED',
      old_value: existing.dedicated_hours != null ? String(existing.dedicated_hours) : null,
      new_value: data.dedicated_hours != null ? String(data.dedicated_hours) : null,
    });
  }

  if (data.title && data.title !== existing.title) {
    updates.title = data.title;
    historyEntries.push({
      task_id: id,
      user_id: userId,
      action: 'TITLE_CHANGED',
      old_value: existing.title,
      new_value: data.title,
    });
  }
  if (data.description !== undefined && data.description !== existing.description) {
    updates.description = data.description;
    historyEntries.push({
      task_id: id,
      user_id: userId,
      action: 'DESCRIPTION_CHANGED',
      old_value: existing.description || null,
      new_value: data.description || null,
    });
  }
  if (data.priority && data.priority !== existing.priority) {
    updates.priority = data.priority;
    historyEntries.push({
      task_id: id,
      user_id: userId,
      action: 'PRIORITY_CHANGED',
      old_value: existing.priority,
      new_value: data.priority,
    });
  }
  if (data.assignee_id !== undefined && data.assignee_id !== existing.assignee_id) {
    updates.assignee_id = data.assignee_id;
    const [oldName, newName] = await Promise.all([
      resolveUserName(existing.assignee_id),
      resolveUserName(data.assignee_id),
    ]);
    historyEntries.push({
      task_id: id,
      user_id: userId,
      action: 'ASSIGNEE_CHANGED',
      old_value: oldName,
      new_value: newName,
    });
  }
  if (data.due_date !== undefined) {
    if (data.due_date !== existing.due_date) {
      updates.due_date = data.due_date;
      historyEntries.push({
        task_id: id,
        user_id: userId,
        action: 'DUE_DATE_CHANGED',
        old_value: existing.due_date ? new Date(existing.due_date).toLocaleDateString() : null,
        new_value: data.due_date ? new Date(data.due_date).toLocaleDateString() : null,
      });
    } else {
      updates.due_date = data.due_date;
    }
  }
  if (data.application_id && data.application_id !== existing.application_id) {
    updates.application_id = data.application_id;
    const [oldName, newName] = await Promise.all([
      resolveApplicationName(existing.application_id),
      resolveApplicationName(data.application_id),
    ]);
    historyEntries.push({
      task_id: id,
      user_id: userId,
      action: 'APPLICATION_CHANGED',
      old_value: oldName,
      new_value: newName,
    });
  }
  if (data.responsible_id !== undefined && data.responsible_id !== existing.responsible_id) {
    updates.responsible_id = data.responsible_id;
    const [oldName, newName] = await Promise.all([
      resolveUserName(existing.responsible_id),
      resolveUserName(data.responsible_id),
    ]);
    historyEntries.push({
      task_id: id,
      user_id: userId,
      action: 'RESPONSIBLE_CHANGED',
      old_value: oldName,
      new_value: newName,
    });
  }
  if (data.status && data.status !== existing.status) {
    updates.status = data.status;
    historyEntries.push({
      task_id: id,
      user_id: userId,
      action: 'STATUS_FIELD_CHANGED',
      old_value: existing.status,
      new_value: data.status,
    });
  }
  if (data.column_id && data.column_id !== existing.column_id) {
    updates.column_id = data.column_id;
    const [oldName, newName] = await Promise.all([
      resolveColumnName(existing.column_id),
      resolveColumnName(data.column_id),
    ]);
    historyEntries.push({
      task_id: id,
      user_id: userId,
      action: 'COLUMN_CHANGED',
      old_value: oldName,
      new_value: newName,
    });
  }

  updates.updated_at = new Date();

  const [task] = await db('tasks').where({ id }).update(updates).returning('*');

  if (historyEntries.length > 0) {
    await db('task_history').insert(historyEntries);
  }

  // Update tags if provided
  if (data.tags) {
    await db('task_tags').where({ task_id: id }).del();
    if (data.tags.length > 0) {
      await db('task_tags').insert(
        data.tags.map((t) => ({ task_id: id, label: t.label, color: t.color || '#3b82f6' })),
      );
    }
  }

  return task;
}

export async function moveTask(id, columnId, position, userId) {
  const existing = await db('tasks').where({ id }).first();
  if (!existing) throw Object.assign(new Error('Task not found'), { status: 404 });

  const oldColumn = await db('columns').where({ id: existing.column_id }).first();
  const newColumn = await db('columns').where({ id: columnId }).first();

  const trx = await db.transaction();
  try {
    // Update positions in old column
    if (existing.column_id !== columnId) {
      await trx('tasks')
        .where({ column_id: existing.column_id })
        .where('position', '>', existing.position)
        .decrement('position', 1);
    }

    // Update positions in new column
    await trx('tasks')
      .where({ column_id: columnId })
      .where('position', '>=', position)
      .increment('position', 1);

    await trx('tasks')
      .where({ id })
      .update({ column_id: columnId, position, updated_at: new Date() });

    if (existing.column_id !== columnId) {
      await trx('task_history').insert({
        task_id: id,
        user_id: userId,
        action: 'STATUS_CHANGED',
        old_value: oldColumn?.name,
        new_value: newColumn?.name,
      });
    }

    await trx.commit();
  } catch (err) {
    await trx.rollback();
    throw err;
  }

  return { ...existing, column_id: columnId, position };
}

export async function remove(id) {
  await documentService.removeByEntity('task', id);
  await db('tasks').where({ id }).del();
}

export async function getMyTasks(userId, filters = {}) {
  const page = parseInt(filters.page, 10) || 1;
  const limit = parseInt(filters.limit, 10) || 20;

  let query = db('tasks')
    .leftJoin('columns', 'tasks.column_id', 'columns.id')
    .leftJoin('applications', 'tasks.application_id', 'applications.id')
    .leftJoin('boards', 'tasks.board_id', 'boards.id')
    .where('tasks.assignee_id', userId)
    .where('columns.is_closed_state', false)
    .select(
      'tasks.*',
      'columns.name as column_name',
      'applications.name as application_name',
      'boards.name as board_name',
      'boards.id as board_id',
    );

  if (filters.dueSoon) {
    const threeDaysFromNow = new Date();
    threeDaysFromNow.setDate(threeDaysFromNow.getDate() + 3);
    query = query.where('tasks.due_date', '<=', threeDaysFromNow).whereNotNull('tasks.due_date');
  }

  if (filters.board_id) {
    query = query.where('tasks.board_id', filters.board_id);
  }

  if (filters.search) {
    const s = `%${filters.search}%`;
    query = query.where(function () {
      this.where('tasks.title', 'ilike', s)
        .orWhere('tasks.description', 'ilike', s)
        .orWhere('applications.name', 'ilike', s)
        .orWhere('boards.name', 'ilike', s)
        .orWhere('columns.name', 'ilike', s)
        .orWhere('tasks.priority', 'ilike', s)
        .orWhere(db.raw('CAST(tasks.task_number AS TEXT)'), 'ilike', s)
        .orWhere(db.raw(`(COALESCE((SELECT TRIM(BOTH '"' FROM value::text) FROM app_settings WHERE key = 'task_prefix'), 'TF') || '-' || CAST(tasks.task_number AS TEXT))`), 'ilike', s);
    });
  }

  if (filters.date_from) {
    query = query.where('tasks.due_date', '>=', filters.date_from);
  }

  if (filters.date_to) {
    query = query.where('tasks.due_date', '<=', filters.date_to);
  }

  const countResult = await query.clone().clear('select').count('* as total').first();
  const total = parseInt(countResult.total, 10);

  const data = await query
    .orderBy('tasks.due_date', 'asc')
    .limit(limit)
    .offset((page - 1) * limit);

  return { data, total, page, limit };
}
