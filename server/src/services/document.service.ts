import db from '../db/index';

export async function getAll(filters = {}) {
  const page = Math.max(1, parseInt(filters.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(filters.limit, 10) || 10));
  const offset = (page - 1) * limit;

  const unionSql = `(
    SELECT id, 'documents' AS _source, entity_type, entity_id, filename, mimetype, comment, uploaded_by, created_at, updated_at
    FROM documents
    UNION ALL
    SELECT id, 'task_images' AS _source, 'task' AS entity_type, task_id AS entity_id, filename, mimetype, NULL AS comment, uploaded_by, created_at, NULL AS updated_at
    FROM task_images
  ) AS all_docs`;

  function applyFilters(query) {
    if (filters.entity_type && filters.entity_type !== 'undefined') {
      query = query.where('all_docs.entity_type', filters.entity_type);
    }
    if (filters.entity_id && filters.entity_id !== 'undefined') {
      query = query.where('all_docs.entity_id', filters.entity_id);
    }
    if (filters.search && filters.search !== 'undefined') {
      const s = `%${filters.search}%`;
      query = query.where(function () {
        this.where('all_docs.filename', 'ilike', s)
          .orWhere('all_docs.comment', 'ilike', s)
          .orWhere('users.name', 'ilike', s)
          .orWhere('all_docs.entity_type', 'ilike', s);
      });
    }
    if (filters.date_from && filters.date_from !== 'undefined') {
      query = query.where('all_docs.created_at', '>=', filters.date_from);
    }
    if (filters.date_to && filters.date_to !== 'undefined') {
      query = query.where('all_docs.created_at', '<=', filters.date_to + ' 23:59:59');
    }
    return query;
  }

  let countQuery = db.from(db.raw(unionSql))
    .leftJoin('users', 'all_docs.uploaded_by', 'users.id');
  countQuery = applyFilters(countQuery);
  const { count } = await countQuery.count('* as count').first();

  let dataQuery = db.from(db.raw(unionSql))
    .leftJoin('users', 'all_docs.uploaded_by', 'users.id')
    .select(
      'all_docs.id',
      'all_docs._source',
      'all_docs.entity_type',
      'all_docs.entity_id',
      'all_docs.filename',
      'all_docs.mimetype',
      'all_docs.comment',
      'all_docs.uploaded_by',
      'all_docs.created_at',
      'all_docs.updated_at',
      'users.name as uploader_name',
    );
  dataQuery = applyFilters(dataQuery);

  const data = await dataQuery.orderBy('all_docs.created_at', 'desc').limit(limit).offset(offset);
  return { data, total: parseInt(count, 10), page, limit };
}

export async function getById(id) {
  let doc = await db('documents')
    .leftJoin('users', 'documents.uploaded_by', 'users.id')
    .where('documents.id', id)
    .select(
      'documents.*',
      'users.name as uploader_name',
    )
    .first();
  if (!doc) {
    doc = await db('task_images')
      .leftJoin('users', 'task_images.uploaded_by', 'users.id')
      .where('task_images.id', id)
      .select(
        'task_images.id',
        db.raw("'task' as entity_type"),
        'task_images.task_id as entity_id',
        'task_images.filename',
        'task_images.mimetype',
        db.raw('NULL as comment'),
        'task_images.uploaded_by',
        'task_images.created_at',
        db.raw('NULL as updated_at'),
        'users.name as uploader_name',
      )
      .first();
  }
  if (!doc) throw Object.assign(new Error('Document not found'), { status: 404 });
  return doc;
}

export async function getFile(id) {
  let doc = await db('documents').where({ id }).first();
  if (!doc) {
    doc = await db('task_images').where({ id }).first();
  }
  if (!doc) throw Object.assign(new Error('Document not found'), { status: 404 });
  return doc;
}

export async function upload(entityType, entityId, file, userId, comment = null) {
  const [doc] = await db('documents')
    .insert({
      entity_type: entityType,
      entity_id: entityId,
      filename: file.originalname,
      mimetype: file.mimetype,
      data: file.buffer,
      comment,
      uploaded_by: userId,
    })
    .returning(['id', 'entity_type', 'entity_id', 'filename', 'mimetype', 'comment', 'uploaded_by', 'created_at']);
  return doc;
}

export async function update(id, data) {
  const updates = {};
  if (data.comment !== undefined) updates.comment = data.comment;
  updates.updated_at = new Date();

  const [doc] = await db('documents').where({ id }).update(updates).returning('*');
  if (!doc) throw Object.assign(new Error('Document not found'), { status: 404 });
  return doc;
}

export async function replace(id, file, comment) {
  const updates = {
    filename: file.originalname,
    mimetype: file.mimetype,
    data: file.buffer,
    updated_at: new Date(),
  };
  if (comment !== undefined) updates.comment = comment;

  const [doc] = await db('documents').where({ id }).update(updates).returning(['id', 'filename', 'mimetype', 'comment', 'updated_at']);
  if (!doc) throw Object.assign(new Error('Document not found'), { status: 404 });
  return doc;
}

export async function remove(id) {
  const deleted = await db('documents').where({ id }).del();
  if (!deleted) {
    await db('task_images').where({ id }).del();
  }
}

export async function removeByEntity(entityType, entityId) {
  await db('documents').where({ entity_type: entityType, entity_id: entityId }).del();
}

export async function isEntityClosed(entityType, entityId) {
  if (entityType === 'task') {
    const task = await db('tasks')
      .join('columns', 'tasks.column_id', 'columns.id')
      .join('boards', 'tasks.board_id', 'boards.id')
      .where('tasks.id', entityId)
      .select('columns.is_closed_state', 'boards.status')
      .first();
    return task?.is_closed_state || task?.status === 'CLOSED';
  }
  if (entityType === 'application') {
    const app = await db('applications')
      .join('boards', 'applications.board_id', 'boards.id')
      .where('applications.id', entityId)
      .select('boards.status')
      .first();
    return app?.status === 'CLOSED';
  }
  if (entityType === 'audit') {
    return true; // Audit documents are always read-only
  }
  return false;
}

export async function getByEntity(entityType, entityId, options = {}) {
  const page = Math.max(1, parseInt(options.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(options.limit, 10) || 10));
  const offset = (page - 1) * limit;

  function applySearch(query) {
    if (options.search && options.search !== 'undefined') {
      const s = `%${options.search}%`;
      query = query.where(function () {
        this.where('documents.filename', 'ilike', s)
          .orWhere('users.name', 'ilike', s);
      });
    }
    return query;
  }

  const sortColumn = options.sort_by === 'filename' ? 'documents.filename' : 'documents.created_at';
  const sortOrder = options.sort_order === 'asc' ? 'asc' : 'desc';

  let countQuery = db('documents')
    .leftJoin('users', 'documents.uploaded_by', 'users.id')
    .where({ entity_type: entityType, entity_id: entityId });
  countQuery = applySearch(countQuery);
  const { count } = await countQuery.count('* as count').first();

  let dataQuery = db('documents')
    .leftJoin('users', 'documents.uploaded_by', 'users.id')
    .where({ entity_type: entityType, entity_id: entityId })
    .select(
      'documents.id',
      'documents.filename',
      'documents.mimetype',
      'documents.comment',
      'documents.uploaded_by',
      'documents.created_at',
      'users.name as uploader_name',
    );
  dataQuery = applySearch(dataQuery);

  const data = await dataQuery.orderBy(sortColumn, sortOrder).limit(limit).offset(offset);

  return { data, total: parseInt(count, 10), page, limit };
}
