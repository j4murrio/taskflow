import db from '../db/index';

export async function getByBoard(boardId) {
  return db('columns').where({ board_id: boardId }).orderBy('position', 'asc');
}

export async function create(data) {
  const maxPos = await db('columns')
    .where({ board_id: data.board_id })
    .max('position as max')
    .first();
  const position = (maxPos?.max ?? -1) + 1;

  // Ensure uniqueness of is_closed_state and is_initial_state per board
  if (data.is_closed_state) {
    await db('columns').where({ board_id: data.board_id, is_closed_state: true }).update({ is_closed_state: false });
  }
  if (data.is_initial_state) {
    await db('columns').where({ board_id: data.board_id, is_initial_state: true }).update({ is_initial_state: false });
  }

  const [column] = await db('columns')
    .insert({
      board_id: data.board_id,
      name: data.name,
      position,
      color: data.color || '#6b7280',
      is_closed_state: data.is_closed_state || false,
      is_initial_state: data.is_initial_state || false,
    })
    .returning('*');

  return column;
}

export async function update(id, data) {
  const column = await db('columns').where({ id }).first();
  if (!column) throw Object.assign(new Error('Column not found'), { status: 404 });

  const updates = {};
  if (data.name) updates.name = data.name;
  if (data.color) updates.color = data.color;
  if (data.is_closed_state !== undefined) updates.is_closed_state = data.is_closed_state;
  if (data.is_initial_state !== undefined) updates.is_initial_state = data.is_initial_state;

  // Ensure uniqueness per board
  if (data.is_closed_state === true) {
    await db('columns').where({ board_id: column.board_id, is_closed_state: true }).whereNot({ id }).update({ is_closed_state: false });
  }
  if (data.is_initial_state === true) {
    await db('columns').where({ board_id: column.board_id, is_initial_state: true }).whereNot({ id }).update({ is_initial_state: false });
  }

  const [updated] = await db('columns').where({ id }).update(updates).returning('*');
  return updated;
}

export async function reorder(boardId, orderedIds) {
  const trx = await db.transaction();
  try {
    for (let i = 0; i < orderedIds.length; i++) {
      await trx('columns').where({ id: orderedIds[i], board_id: boardId }).update({ position: i });
    }
    await trx.commit();
  } catch (err) {
    await trx.rollback();
    throw err;
  }
}

export async function remove(id) {
  const tasks = await db('tasks').where({ column_id: id }).count('* as count').first();
  if (parseInt(tasks.count, 10) > 0) {
    throw Object.assign(new Error('Cannot delete column with tasks'), { status: 400 });
  }
  await db('columns').where({ id }).del();
}
