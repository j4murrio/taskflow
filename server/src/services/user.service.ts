import bcrypt from 'bcrypt';
import db from '../db/index';

const SALT_ROUNDS = 12;

export async function getAll({ page = 1, limit = 20, search = '' }) {
  const query = db('users').select(
    'id',
    'name',
    'email',
    'role',
    'lang_preference',
    'active',
    'created_at',
  );

  if (search) {
    const s = `%${search}%`;
    query.where(function () {
      this.where('name', 'ilike', s)
        .orWhere('email', 'ilike', s)
        .orWhere('role', 'ilike', s);
    });
  }

  const countQuery = query.clone().clearSelect().count('* as total').first();
  const [{ total }] = await Promise.all([countQuery]);

  const users = await query
    .orderBy('created_at', 'desc')
    .limit(limit)
    .offset((page - 1) * limit);

  return { users, total: parseInt(total, 10), page, limit };
}

export async function getById(id) {
  const user = await db('users')
    .select('id', 'name', 'email', 'role', 'lang_preference', 'active', 'default_board_id', 'created_at')
    .where({ id })
    .first();
  if (!user) throw Object.assign(new Error('User not found'), { status: 404 });
  return user;
}

export async function update(id, data) {
  const updates = {};
  if (data.name) updates.name = data.name;
  if (data.lang_preference) updates.lang_preference = data.lang_preference;
  if (data.role) updates.role = data.role;
  if (data.active !== undefined) updates.active = data.active;
  if (data.default_board_id !== undefined) updates.default_board_id = data.default_board_id || null;

  const [user] = await db('users')
    .where({ id })
    .update(updates)
    .returning(['id', 'name', 'email', 'role', 'lang_preference', 'active', 'default_board_id']);
  if (!user) throw Object.assign(new Error('User not found'), { status: 404 });
  return user;
}

export async function changePassword(id, oldPassword, newPassword) {
  const user = await db('users').where({ id }).first();
  if (!user) throw Object.assign(new Error('User not found'), { status: 404 });

  const valid = await bcrypt.compare(oldPassword, user.password_hash);
  if (!valid) throw Object.assign(new Error('Current password is incorrect'), { status: 400 });

  const hash = await bcrypt.hash(newPassword, SALT_ROUNDS);
  await db('users').where({ id }).update({ password_hash: hash });
}

export async function updateAvatar(id, buffer) {
  await db('users').where({ id }).update({ avatar: buffer });
}

export async function getAvatar(id) {
  const user = await db('users').select('avatar').where({ id }).first();
  if (!user || !user.avatar) throw Object.assign(new Error('No avatar'), { status: 404 });
  return user.avatar;
}

export async function resetPassword(id, newPassword) {
  const hash = await bcrypt.hash(newPassword, SALT_ROUNDS);
  await db('users').where({ id }).update({ password_hash: hash });
}

export async function deactivate(id) {
  await db('users').where({ id }).update({ active: false });
}
