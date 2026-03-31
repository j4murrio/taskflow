import db from '../db/index';
import * as documentService from './document.service';

export async function getAll(filters = {}) {
  const page = parseInt(filters.page, 10) || 1;
  const limit = parseInt(filters.limit, 10) || 20;

  let query = db('machines').select('machines.*');

  if (filters.company_id) {
    query = query
      .join('machine_companies', 'machines.id', 'machine_companies.machine_id')
      .where('machine_companies.company_id', filters.company_id);
  }
  if (filters.status) {
    query = query.where('machines.status', filters.status);
  }
  if (filters.folder_id) {
    if (filters.folder_id === '__none__') {
      query = query.whereNull('machines.folder_id');
    } else {
      query = query.where('machines.folder_id', filters.folder_id);
    }
  }
  if (filters.search) {
    const s = `%${filters.search}%`;
    query = query.where(function () {
      this.where('machines.name', 'ilike', s)
        .orWhere('machines.location', 'ilike', s)
        .orWhere('machines.description', 'ilike', s)
        .orWhere('machines.status', 'ilike', s)
        .orWhereIn('machines.id',
          db('machine_companies')
            .join('companies', 'machine_companies.company_id', 'companies.id')
            .where('companies.name', 'ilike', s)
            .select('machine_companies.machine_id'),
        )
        .orWhereIn('machines.id',
          db('machines as m2')
            .join('companies as rc', 'm2.responsible_company_id', 'rc.id')
            .where('rc.name', 'ilike', s)
            .select('m2.id'),
        )
        .orWhereIn('machines.id',
          db('applications')
            .where('applications.name', 'ilike', s)
            .select('applications.machine_id'),
        );
    });
  }

  const countResult = await query.clone().clear('select').count('* as total').first();
  const total = parseInt(countResult.total, 10);

  const machines = await query
    .leftJoin('companies as resp_company', 'machines.responsible_company_id', 'resp_company.id')
    .select('machines.*', 'resp_company.name as responsible_company_name')
    .orderBy('machines.name', 'asc')
    .limit(limit)
    .offset((page - 1) * limit);

  // Load companies for each machine
  const machineIds = machines.map((m) => m.id);
  if (machineIds.length > 0) {
    const relations = await db('machine_companies')
      .join('companies', 'machine_companies.company_id', 'companies.id')
      .whereIn('machine_companies.machine_id', machineIds)
      .select('machine_companies.machine_id', 'companies.id as company_id', 'companies.name as company_name');

    const companiesByMachine = {};
    for (const rel of relations) {
      if (!companiesByMachine[rel.machine_id]) companiesByMachine[rel.machine_id] = [];
      companiesByMachine[rel.machine_id].push({ id: rel.company_id, name: rel.company_name });
    }

    for (const machine of machines) {
      machine.companies = companiesByMachine[machine.id] || [];
      machine.company_name = machine.companies.map((c) => c.name).join(', ');
    }
  }

  // Load applications for each machine (via FK on applications)
  if (machineIds.length > 0) {
    const appRelations = await db('applications')
      .whereIn('machine_id', machineIds)
      .select('id as app_id', 'name as app_name', 'machine_id');

    const appsByMachine = {};
    for (const rel of appRelations) {
      if (!appsByMachine[rel.machine_id]) appsByMachine[rel.machine_id] = [];
      appsByMachine[rel.machine_id].push({ id: rel.app_id, name: rel.app_name });
    }

    for (const machine of machines) {
      machine.applications = appsByMachine[machine.id] || [];
    }
  }

  return { data: machines, total, page, limit };
}

export async function getById(id) {
  const machine = await db('machines')
    .leftJoin('companies as resp_company', 'machines.responsible_company_id', 'resp_company.id')
    .where('machines.id', id)
    .select('machines.*', 'resp_company.name as responsible_company_name')
    .first();
  if (!machine) throw Object.assign(new Error('Machine not found'), { status: 404 });

  const companies = await db('machine_companies')
    .join('companies', 'machine_companies.company_id', 'companies.id')
    .where('machine_companies.machine_id', id)
    .select('companies.id', 'companies.name');

  machine.companies = companies;
  machine.company_name = companies.map((c) => c.name).join(', ');

  // Applications via FK
  const applications = await db('applications')
    .where('machine_id', id)
    .select('id', 'name');

  machine.applications = applications;
  return machine;
}

export async function create(data) {
  const [machine] = await db('machines')
    .insert({
      name: data.name,
      description: data.description || null,
      location: data.location || null,
      status: data.status || 'ACTIVE',
      responsible_company_id: data.responsible_company_id,
    })
    .returning('*');

  // Insert company relations
  const companyIds = data.company_ids || [];
  if (companyIds.length > 0) {
    await db('machine_companies').insert(
      companyIds.map((companyId) => ({ machine_id: machine.id, company_id: companyId })),
    );
  }

  return machine;
}

export async function update(id, data) {
  const updates = {};
  if (data.name) updates.name = data.name;
  if (data.description !== undefined) updates.description = data.description;
  if (data.location !== undefined) updates.location = data.location;
  if (data.status) updates.status = data.status;
  if (data.responsible_company_id) updates.responsible_company_id = data.responsible_company_id;
  updates.updated_at = new Date();

  const [machine] = await db('machines').where({ id }).update(updates).returning('*');
  if (!machine) throw Object.assign(new Error('Machine not found'), { status: 404 });

  // Update company relations if provided
  if (data.company_ids) {
    await db('machine_companies').where({ machine_id: id }).del();
    if (data.company_ids.length > 0) {
      await db('machine_companies').insert(
        data.company_ids.map((companyId) => ({ machine_id: id, company_id: companyId })),
      );
    }
  }

  return machine;
}

export async function remove(id) {
  await documentService.removeByEntity('machine', id);
  await db('machines').where({ id }).del();
}

// --- Documents (now in unified documents table) ---

export async function getDocuments(machineId) {
  return db('documents')
    .leftJoin('users', 'documents.uploaded_by', 'users.id')
    .where({ entity_type: 'machine', entity_id: machineId })
    .select(
      'documents.id',
      'documents.filename',
      'documents.mimetype',
      'documents.comment',
      'documents.uploaded_by',
      'documents.created_at',
      'users.name as uploader_name',
    )
    .orderBy('documents.created_at', 'desc');
}

export async function getDocument(documentId) {
  const doc = await db('documents').where({ id: documentId }).first();
  if (!doc) throw Object.assign(new Error('Document not found'), { status: 404 });
  return doc;
}

export async function uploadDocument(machineId, file, userId) {
  const [doc] = await db('documents')
    .insert({
      entity_type: 'machine',
      entity_id: machineId,
      filename: file.originalname,
      mimetype: file.mimetype,
      data: file.buffer,
      uploaded_by: userId,
    })
    .returning(['id', 'filename', 'mimetype', 'uploaded_by', 'created_at']);
  return doc;
}

export async function deleteDocument(documentId) {
  await db('documents').where({ id: documentId }).del();
}
