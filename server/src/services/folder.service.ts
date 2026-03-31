import db from '../db/index';

export async function getAll(entityType) {
  return db('folders')
    .where({ entity_type: entityType })
    .orderBy('name', 'asc');
}

export async function create(data) {
  const [folder] = await db('folders')
    .insert({ name: data.name, entity_type: data.entity_type })
    .returning('*');
  return folder;
}

export async function update(id, data) {
  const [folder] = await db('folders')
    .where({ id })
    .update({ name: data.name })
    .returning('*');
  if (!folder) throw Object.assign(new Error('Folder not found'), { status: 404 });
  return folder;
}

export async function remove(id) {
  const folder = await db('folders').where({ id }).first();
  if (!folder) throw Object.assign(new Error('Folder not found'), { status: 404 });

  // Unlink items from this folder (set folder_id to null)
  const table = folder.entity_type === 'company' ? 'companies'
    : folder.entity_type === 'machine' ? 'machines'
    : 'applications';
  await db(table).where({ folder_id: id }).update({ folder_id: null });
  await db('folders').where({ id }).del();
}

export async function assignItem(entityType, entityId, folderId) {
  const table = entityType === 'company' ? 'companies'
    : entityType === 'machine' ? 'machines'
    : 'applications';
  await db(table).where({ id: entityId }).update({ folder_id: folderId });
}
