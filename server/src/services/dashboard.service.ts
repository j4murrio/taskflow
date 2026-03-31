import { BoardStatus } from '../constants';
import db from '../db/index';

export async function getDashboardStats(userId, userRole, boardId?) {
  const totalUsers = await db('users').where({ active: true }).count('* as count').first();
  const totalBoards = await db('boards').where({ status: BoardStatus.OPEN }).count('* as count').first();

  // Base task query scoped to board if provided
  const taskScope = () => {
    let q = db('tasks');
    if (boardId) q = q.where('tasks.board_id', boardId);
    return q;
  };

  const totalTasks = await taskScope().count('* as count').first();

  const tasksByPriority = await taskScope()
    .select('priority')
    .count('* as count')
    .groupBy('priority');

  const tasksByStatus = await taskScope()
    .join('columns', 'tasks.column_id', 'columns.id')
    .select('columns.name as status', 'columns.is_closed_state', 'columns.color')
    .count('* as count')
    .groupBy('columns.name', 'columns.is_closed_state', 'columns.color');

  const openTasks = await taskScope()
    .join('columns', 'tasks.column_id', 'columns.id')
    .where('columns.is_closed_state', false)
    .count('* as count')
    .first();

  const dueSoon = await taskScope()
    .join('columns', 'tasks.column_id', 'columns.id')
    .where('columns.is_closed_state', false)
    .whereNotNull('tasks.due_date')
    .where('tasks.due_date', '<=', new Date(Date.now() + 3 * 24 * 60 * 60 * 1000))
    .count('* as count')
    .first();

  let activityQuery = db('task_history')
    .join('tasks', 'task_history.task_id', 'tasks.id')
    .join('users', 'task_history.user_id', 'users.id')
    .join('boards', 'tasks.board_id', 'boards.id')
    .where('task_history.action', 'STATUS_CHANGED');

  if (boardId) activityQuery = activityQuery.where('tasks.board_id', boardId);

  const recentActivity = await activityQuery
    .select(
      'task_history.id',
      'task_history.old_value',
      'task_history.new_value',
      'task_history.created_at',
      'users.name as user_name',
      'tasks.title as task_title',
      'boards.name as board_name',
    )
    .orderBy('task_history.created_at', 'desc')
    .limit(10);

  return {
    totalUsers: parseInt(totalUsers.count, 10),
    totalBoards: parseInt(totalBoards.count, 10),
    totalTasks: parseInt(totalTasks.count, 10),
    openTasks: parseInt(openTasks.count, 10),
    dueSoon: parseInt(dueSoon.count, 10),
    tasksByPriority: tasksByPriority.map((p) => ({ ...p, count: parseInt(p.count, 10) })),
    tasksByStatus: tasksByStatus.map((s) => ({ ...s, count: parseInt(s.count, 10) })),
    recentActivity,
  };
}
