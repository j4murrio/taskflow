import db from '../db/index';

export async function getByTask(taskId) {
  return db('task_comments')
    .join('users', 'task_comments.user_id', 'users.id')
    .where('task_comments.task_id', taskId)
    .select('task_comments.*', 'users.name as user_name')
    .orderBy('task_comments.created_at', 'asc');
}

export async function create(taskId, userId, content) {
  const [comment] = await db('task_comments')
    .insert({ task_id: taskId, user_id: userId, content })
    .returning('*');

  await db('task_history').insert({
    task_id: taskId,
    user_id: userId,
    action: 'COMMENT_ADDED',
    new_value: content.substring(0, 200),
  });

  return comment;
}

export async function update(id, userId, content) {
  const comment = await db('task_comments').where({ id }).first();
  if (!comment) throw Object.assign(new Error('Comment not found'), { status: 404 });

  // Only editable within 15 minutes
  const fifteenMinAgo = new Date(Date.now() - 15 * 60 * 1000);
  if (new Date(comment.created_at) < fifteenMinAgo) {
    throw Object.assign(new Error('Comment can only be edited within 15 minutes'), { status: 403 });
  }

  if (comment.user_id !== userId) {
    throw Object.assign(new Error('Only the author can edit this comment'), { status: 403 });
  }

  const [updated] = await db('task_comments')
    .where({ id })
    .update({ content, updated_at: new Date() })
    .returning('*');

  return updated;
}

export async function remove(id) {
  await db('task_comments').where({ id }).del();
}

export function extractMentions(content) {
  const mentionRegex = /@(\w+(?:\.\w+)*@\w+\.\w+|\w+)/g;
  const mentions = [];
  let match;
  while ((match = mentionRegex.exec(content)) !== null) {
    mentions.push(match[1]);
  }
  return mentions;
}
