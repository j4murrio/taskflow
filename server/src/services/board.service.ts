import { BoardStatus, Roles } from '../constants';
import db from '../db/index';

export async function getAll(userId, userRole, filters?) {
  let query = db('boards').select('boards.*');

  if (userRole !== Roles.ADMIN) {
    query = query
      .join('board_members', 'boards.id', 'board_members.board_id')
      .where('board_members.user_id', userId);
  }

  const page = parseInt(filters?.page, 10) || 1;
  const limit = parseInt(filters?.limit, 10) || 20;

  // Filter by status (default: show only OPEN)
  if (filters?.status) {
    query = query.where('boards.status', filters.status);
  } else if (!filters?.showAll) {
    query = query.where('boards.status', BoardStatus.OPEN);
  }

  // Filter by name (searches name, description, status, company names)
  if (filters?.name) {
    const s = `%${filters.name}%`;
    query = query.where(function () {
      this.where('boards.name', 'ilike', s)
        .orWhere('boards.description', 'ilike', s)
        .orWhere('boards.status', 'ilike', s)
        .orWhereIn('boards.id',
          db('board_companies')
            .join('companies', 'board_companies.company_id', 'companies.id')
            .where('companies.name', 'ilike', s)
            .select('board_companies.board_id'),
        );
    });
  }

  // Filter by date range
  if (filters?.date_from) {
    query = query.where('boards.created_at', '>=', filters.date_from);
  }
  if (filters?.date_to) {
    query = query.where('boards.created_at', '<=', filters.date_to + ' 23:59:59');
  }

  const countResult = await query.clone().clear('select').count('* as total').first();
  const total = parseInt(countResult.total, 10);

  const boards = await query.orderBy('boards.created_at', 'desc').limit(limit).offset((page - 1) * limit);

  // Attach companies
  if (boards.length > 0) {
    const boardIds = boards.map((b) => b.id);
    const relations = await db('board_companies')
      .join('companies', 'board_companies.company_id', 'companies.id')
      .whereIn('board_companies.board_id', boardIds)
      .select('board_companies.board_id', 'companies.id as company_id', 'companies.name as company_name');

    const companiesByBoard = {};
    for (const rel of relations) {
      if (!companiesByBoard[rel.board_id]) companiesByBoard[rel.board_id] = [];
      companiesByBoard[rel.board_id].push({ id: rel.company_id, name: rel.company_name });
    }
    for (const board of boards) {
      board.companies = companiesByBoard[board.id] || [];
    }
  }

  return { data: boards, total, page, limit };
}

export async function getById(id) {
  const board = await db('boards').where({ id }).first();
  if (!board) throw Object.assign(new Error('Board not found'), { status: 404 });

  // Attach companies
  board.companies = await db('board_companies')
    .join('companies', 'board_companies.company_id', 'companies.id')
    .where('board_companies.board_id', id)
    .select('companies.id', 'companies.name');

  return board;
}

export async function create(data, userId) {
  const [board] = await db('boards')
    .insert({
      name: data.name,
      description: data.description,
      start_date: data.start_date || null,
      end_date: data.end_date || null,
      created_by: userId,
    })
    .returning('*');

  // Add creator as admin member
  await db('board_members').insert({
    board_id: board.id,
    user_id: userId,
    role_in_board: Roles.ADMIN,
  });

  // Associate companies
  if (data.company_ids && data.company_ids.length > 0) {
    await db('board_companies').insert(
      data.company_ids.map((companyId) => ({ board_id: board.id, company_id: companyId })),
    );
  }

  // Create initial columns if provided
  if (data.columns && data.columns.length > 0) {
    // Ensure only one is_closed_state and one is_initial_state
    let hasInitial = false;
    let hasClosed = false;
    const columnRows = data.columns.map((col, i) => {
      const isInitial = col.is_initial_state && !hasInitial;
      const isClosed = col.is_closed_state && !hasClosed;
      if (isInitial) hasInitial = true;
      if (isClosed) hasClosed = true;
      return {
        board_id: board.id,
        name: col.name,
        color: col.color || '#6b7280',
        is_closed_state: isClosed,
        is_initial_state: isInitial,
        position: i,
      };
    });
    await db('columns').insert(columnRows);
  }

  return board;
}

export async function update(id, data) {
  const updates = {};
  if (data.name) updates.name = data.name;
  if (data.description !== undefined) updates.description = data.description;
  if (data.start_date !== undefined) updates.start_date = data.start_date || null;
  if (data.end_date !== undefined) updates.end_date = data.end_date || null;

  const [board] = await db('boards').where({ id }).update(updates).returning('*');
  if (!board) throw Object.assign(new Error('Board not found'), { status: 404 });

  // Sync companies if provided
  if (data.company_ids !== undefined) {
    await db('board_companies').where({ board_id: id }).del();
    if (data.company_ids.length > 0) {
      await db('board_companies').insert(
        data.company_ids.map((companyId) => ({ board_id: id, company_id: companyId })),
      );
    }
  }

  return board;
}

export async function archive(id) {
  await db('boards').where({ id }).update({ status: BoardStatus.CLOSED });
  // Clear default_board_id for all users who had this board as default
  await db('users').where({ default_board_id: id }).update({ default_board_id: null });
}

export async function remove(id) {
  const board = await db('boards').where({ id }).first();
  if (!board) throw Object.assign(new Error('Board not found'), { status: 404 });
  // Clear default_board_id before deleting (FK cascade handles the rest)
  await db('users').where({ default_board_id: id }).update({ default_board_id: null });
  await db('boards').where({ id }).del();
}

export async function closeBoard(id, { action, target_board_id, new_board_name }, userId) {
  const trx = await db.transaction();
  try {
    // Get columns that are NOT closed state (i.e. non-finished tasks)
    const closedColumns = await trx('columns')
      .where({ board_id: id, is_closed_state: true })
      .select('id');
    const closedColumnIds = closedColumns.map((c) => c.id);

    // Find non-finished tasks (tasks NOT in closed-state columns)
    let nonFinishedTasks;
    if (closedColumnIds.length > 0) {
      nonFinishedTasks = await trx('tasks')
        .where('board_id', id)
        .whereNotIn('column_id', closedColumnIds)
        .select('*');
    } else {
      nonFinishedTasks = await trx('tasks').where('board_id', id).select('*');
    }

    let targetBoardId = target_board_id;

    if (nonFinishedTasks.length > 0) {
      if (action === 'create' && new_board_name) {
        // Create a new board with the non-finished tasks
        const [newBoard] = await trx('boards')
          .insert({
            name: new_board_name,
            created_by: userId,
          })
          .returning('*');

        await trx('board_members').insert({
          board_id: newBoard.id,
          user_id: userId,
          role_in_board: Roles.ADMIN,
        });

        // Copy board_companies from source board
        const sourceBoardCompanies = await trx('board_companies').where({ board_id: id });
        if (sourceBoardCompanies.length > 0) {
          await trx('board_companies').insert(
            sourceBoardCompanies.map((bc) => ({ board_id: newBoard.id, company_id: bc.company_id })),
          );
        }

        // Copy columns from source board to new board
        const sourceColumns = await trx('columns')
          .where({ board_id: id })
          .orderBy('position', 'asc');

        const columnMapping = {};
        for (const col of sourceColumns) {
          const [newCol] = await trx('columns')
            .insert({
              board_id: newBoard.id,
              name: col.name,
              color: col.color,
              position: col.position,
              is_closed_state: col.is_closed_state,
              is_initial_state: col.is_initial_state,
            })
            .returning('*');
          columnMapping[col.id] = newCol.id;
        }

        // Copy applications from source board
        const sourceApps = await trx('applications').where({ board_id: id });
        const appMapping = {};
        for (const app of sourceApps) {
          const [newApp] = await trx('applications')
            .insert({
              board_id: newBoard.id,
              name: app.name,
              responsible_id: app.responsible_id,
              machine_id: app.machine_id,
              company_id: app.company_id,
              folder_id: app.folder_id,
            })
            .returning('*');
          appMapping[app.id] = newApp.id;
        }

        // Move tasks to new board
        for (const task of nonFinishedTasks) {
          await trx('tasks').where({ id: task.id }).update({
            board_id: newBoard.id,
            column_id: columnMapping[task.column_id] || task.column_id,
            application_id: appMapping[task.application_id] || task.application_id,
          });
        }

        targetBoardId = newBoard.id;
      } else if (action === 'move' && target_board_id) {
        // Move tasks to existing board — need to map columns
        const targetInitialColumn = await trx('columns')
          .where({ board_id: target_board_id, is_initial_state: true })
          .first();
        const targetFirstColumn = targetInitialColumn ||
          (await trx('columns').where({ board_id: target_board_id }).orderBy('position', 'asc').first());

        if (!targetFirstColumn) {
          throw Object.assign(new Error('Target board has no columns'), { status: 400 });
        }

        // Get target board applications to map or use first one
        const targetApps = await trx('applications').where({ board_id: target_board_id });
        const firstTargetApp = targetApps[0];

        if (!firstTargetApp) {
          throw Object.assign(new Error('Target board has no applications'), { status: 400 });
        }

        // Map source apps to target apps by name, fallback to first
        const sourceApps = await trx('applications').where({ board_id: id });
        const appMapping = {};
        for (const sApp of sourceApps) {
          const match = targetApps.find((t) => t.name === sApp.name);
          appMapping[sApp.id] = match ? match.id : firstTargetApp.id;
        }

        for (const task of nonFinishedTasks) {
          await trx('tasks').where({ id: task.id }).update({
            board_id: target_board_id,
            column_id: targetFirstColumn.id,
            application_id: appMapping[task.application_id] || firstTargetApp.id,
          });
        }
      }
      // action === 'none' → just close, leave tasks as-is
    }

    // Close the board
    await trx('boards').where({ id }).update({ status: BoardStatus.CLOSED, updated_at: db.fn.now() });

    // Clear default_board_id for all users who had this board as default
    await trx('users').where({ default_board_id: id }).update({ default_board_id: null });

    await trx.commit();
    return { movedTasks: nonFinishedTasks.length, targetBoardId };
  } catch (err) {
    await trx.rollback();
    throw err;
  }
}

export async function reopenBoard(id) {
  await db('boards').where({ id }).update({ status: BoardStatus.OPEN, updated_at: db.fn.now() });
}

export async function getMembers(boardId) {
  return db('board_members')
    .join('users', 'board_members.user_id', 'users.id')
    .where('board_members.board_id', boardId)
    .select('users.id', 'users.name', 'users.email', 'users.role', 'board_members.role_in_board');
}

export async function addMember(boardId, userId, roleInBoard = 'MEMBER') {
  await db('board_members')
    .insert({ board_id: boardId, user_id: userId, role_in_board: roleInBoard })
    .onConflict(['board_id', 'user_id'])
    .merge({ role_in_board: roleInBoard });
}

export async function removeMember(boardId, userId) {
  await db('board_members').where({ board_id: boardId, user_id: userId }).del();
}

export async function getCompanyIds(boardId) {
  const rows = await db('board_companies').where({ board_id: boardId }).select('company_id');
  return rows.map((r) => r.company_id);
}

export async function isMember(boardId, userId) {
  const member = await db('board_members').where({ board_id: boardId, user_id: userId }).first();
  return !!member;
}
