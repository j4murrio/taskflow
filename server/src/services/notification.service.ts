import db from '../db/index';

export async function createNotification(userId, type, payload) {
  const [notification] = await db('notifications')
    .insert({ user_id: userId, type, data: JSON.stringify(payload) })
    .returning('*');
  return notification;
}

export async function getByUser(userId, { page = 1, limit = 20, unreadOnly = false } = {}) {
  let query = db('notifications').where({ user_id: userId });

  if (unreadOnly) {
    query = query.where({ read: false });
  }

  const countResult = await query.clone().count('* as total').first();
  const total = parseInt(countResult.total, 10);

  const notifications = await query
    .orderBy('created_at', 'desc')
    .limit(limit)
    .offset((page - 1) * limit);

  const unread = await db('notifications')
    .where({ user_id: userId, read: false })
    .count('* as count')
    .first();

  return { notifications, total, unreadCount: parseInt(unread.count, 10), page, limit };
}

export async function markAsRead(id, userId) {
  await db('notifications').where({ id, user_id: userId }).update({ read: true });
}

export async function markAllAsRead(userId) {
  await db('notifications').where({ user_id: userId, read: false }).update({ read: true });
}

export async function clearAll(userId) {
  await db('notifications').where({ user_id: userId }).del();
}
