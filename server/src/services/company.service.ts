import db from '../db/index';
import * as documentService from './document.service';

export async function getAll({ page = 1, limit = 20, search = null, folder_id = null } = {}) {
  let query = db('companies');

  if (folder_id) {
    if (folder_id === '__none__') {
      query = query.whereNull('companies.folder_id');
    } else {
      query = query.where('companies.folder_id', folder_id);
    }
  }

  if (search) {
    const s = `%${search}%`;
    query = query.where(function () {
      this.where('companies.name', 'ilike', s)
        .orWhere('companies.description', 'ilike', s)
        .orWhereIn('companies.id',
          db('machine_companies')
            .join('machines', 'machine_companies.machine_id', 'machines.id')
            .where('machines.name', 'ilike', s)
            .select('machine_companies.company_id'),
        )
        .orWhereIn('companies.id',
          db('applications')
            .where('applications.name', 'ilike', s)
            .select('applications.company_id'),
        );
    });
  }

  const countResult = await query.clone().count('* as total').first();
  const total = parseInt(countResult.total, 10);
  const data = await query
    .orderBy('name', 'asc')
    .limit(limit)
    .offset((page - 1) * limit);
  return { data, total, page, limit };
}

export async function getById(id) {
  const company = await db('companies').where({ id }).first();
  if (!company) throw Object.assign(new Error('Company not found'), { status: 404 });

  // Load associated machines
  const machines = await db('machine_companies')
    .join('machines', 'machine_companies.machine_id', 'machines.id')
    .where('machine_companies.company_id', id)
    .select('machines.id', 'machines.name', 'machines.status');
  company.machines = machines;

  // Load applications through machines
  const machineIds = machines.map((m) => m.id);
  if (machineIds.length > 0) {
    const applications = await db('applications')
      .whereIn('machine_id', machineIds)
      .select('id', 'name', 'machine_id');
    company.applications = applications;
  } else {
    company.applications = [];
  }

  return company;
}

export async function create(data) {
  const [company] = await db('companies')
    .insert({ name: data.name, description: data.description || null })
    .returning('*');
  return company;
}

export async function update(id, data) {
  const updates = {};
  if (data.name) updates.name = data.name;
  if (data.description !== undefined) updates.description = data.description;
  updates.updated_at = new Date();

  const [company] = await db('companies').where({ id }).update(updates).returning('*');
  if (!company) throw Object.assign(new Error('Company not found'), { status: 404 });
  return company;
}

export async function remove(id) {
  const users = await db('users').where({ company_id: id }).count('* as count').first();
  if (parseInt(users.count, 10) > 0) {
    throw Object.assign(new Error('Cannot delete company with assigned users'), { status: 400 });
  }
  await documentService.removeByEntity('company', id);
  await db('companies').where({ id }).del();
}

export async function getStats(companyId) {
  const userCount = await db('users')
    .where({ company_id: companyId, active: true })
    .count('* as count')
    .first();
  const machineCount = await db('machine_companies')
    .where({ company_id: companyId })
    .count('* as count')
    .first();

  return {
    users: parseInt(userCount.count, 10),
    machines: parseInt(machineCount.count, 10),
  };
}
