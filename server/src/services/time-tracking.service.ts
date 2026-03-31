import ExcelJS from 'exceljs';
import db from '../db/index';

export async function getActiveEntry(userId: string) {
  return db('time_entries').where({ user_id: userId }).whereNull('clock_out').first();
}

export async function getTodaySeconds(userId: string) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const result = await db('time_entries')
    .where({ user_id: userId })
    .whereNotNull('clock_out')
    .where('clock_in', '>=', today)
    .select(db.raw('COALESCE(SUM(EXTRACT(EPOCH FROM (clock_out - clock_in))), 0) as total'))
    .first();
  return parseFloat(result.total);
}

export async function clockIn(userId: string) {
  const active = await getActiveEntry(userId);
  if (active) {
    throw Object.assign(new Error('Already clocked in'), { status: 400 });
  }
  const [entry] = await db('time_entries')
    .insert({ user_id: userId, clock_in: new Date() })
    .returning('*');
  return entry;
}

export async function clockOut(userId: string) {
  const active = await getActiveEntry(userId);
  if (!active) {
    throw Object.assign(new Error('No active clock-in found'), { status: 400 });
  }
  const [entry] = await db('time_entries')
    .where({ id: active.id })
    .update({ clock_out: new Date(), updated_at: new Date() })
    .returning('*');
  return entry;
}

function toDateStr(value: string): string {
  return value.length > 10 ? value.substring(0, 10) : value;
}

export async function getEntries({
  page = 1,
  limit = 20,
  user_id = null as string | null,
  date_from = null as string | null,
  date_to = null as string | null,
  search = null as string | null,
}) {
  let query = db('time_entries')
    .join('users', 'time_entries.user_id', 'users.id')
    .select(
      'time_entries.*',
      'users.name as user_name',
      'users.email as user_email',
    );

  if (user_id) {
    query = query.where('time_entries.user_id', user_id);
  }
  if (date_from) {
    query = query.where('time_entries.clock_in', '>=', `${toDateStr(date_from)} 00:00:00`);
  }
  if (date_to) {
    query = query.where('time_entries.clock_in', '<=', `${toDateStr(date_to)} 23:59:59`);
  }
  if (search) {
    const s = `%${search}%`;
    query = query.where(function () {
      this.where('users.name', 'ilike', s)
        .orWhere('users.email', 'ilike', s);
    });
  }

  const countResult = await query.clone().clear('select').count('* as total').first();
  const total = parseInt(countResult.total, 10);

  const data = await query
    .orderBy('time_entries.clock_in', 'desc')
    .limit(limit)
    .offset((page - 1) * limit);

  return { data, total, page, limit };
}

export async function getSummary({
  user_id = null as string | null,
  date_from = null as string | null,
  date_to = null as string | null,
}) {
  let query = db('time_entries')
    .join('users', 'time_entries.user_id', 'users.id')
    .whereNotNull('time_entries.clock_out');

  if (user_id) {
    query = query.where('time_entries.user_id', user_id);
  }
  if (date_from) {
    query = query.where('time_entries.clock_in', '>=', `${toDateStr(date_from)} 00:00:00`);
  }
  if (date_to) {
    query = query.where('time_entries.clock_in', '<=', `${toDateStr(date_to)} 23:59:59`);
  }

  const rows = await query.select(
    'time_entries.user_id',
    'users.name as user_name',
    db.raw("TO_CHAR(DATE(time_entries.clock_in), 'YYYY-MM-DD') as date"),
    db.raw('SUM(EXTRACT(EPOCH FROM (time_entries.clock_out - time_entries.clock_in))) as total_seconds'),
    db.raw('COUNT(*) as entry_count'),
  ).groupBy('time_entries.user_id', 'users.name', db.raw('DATE(time_entries.clock_in)'))
   .orderBy('date', 'desc');

  return rows.map((r) => ({
    user_id: r.user_id,
    user_name: r.user_name,
    date: r.date,
    total_seconds: Math.round(parseFloat(r.total_seconds)),
    total_hours: Math.round((parseFloat(r.total_seconds) / 3600) * 100) / 100,
    entry_count: parseInt(r.entry_count, 10),
  }));
}

function validateClockTimes(clockIn: Date, clockOut: Date | null) {
  if (clockOut && clockOut <= clockIn) {
    throw Object.assign(new Error('Clock out must be after clock in'), { status: 400 });
  }
}

export async function createEntry(userId: string, clockIn: string, clockOut: string | null) {
  const ciDate = new Date(clockIn);
  const coDate = clockOut ? new Date(clockOut) : null;
  validateClockTimes(ciDate, coDate);
  const [entry] = await db('time_entries')
    .insert({ user_id: userId, clock_in: ciDate, clock_out: coDate })
    .returning('*');
  return entry;
}

export async function updateEntry(entryId: string, userId: string, clockIn: string, clockOut: string | null) {
  const entry = await db('time_entries').where({ id: entryId }).first();
  if (!entry) throw Object.assign(new Error('Entry not found'), { status: 404 });
  if (entry.user_id !== userId) throw Object.assign(new Error('Forbidden'), { status: 403 });
  const ciDate = new Date(clockIn);
  const coDate = clockOut ? new Date(clockOut) : null;
  validateClockTimes(ciDate, coDate);
  const [updated] = await db('time_entries')
    .where({ id: entryId })
    .update({ clock_in: ciDate, clock_out: coDate, updated_at: new Date() })
    .returning('*');
  return updated;
}

export async function deleteEntry(entryId: string, userId: string) {
  const entry = await db('time_entries').where({ id: entryId }).first();
  if (!entry) throw Object.assign(new Error('Entry not found'), { status: 404 });
  if (entry.user_id !== userId) throw Object.assign(new Error('Forbidden'), { status: 403 });
  await db('time_entries').where({ id: entryId }).del();
  return entry;
}

export async function getReport({
  user_ids = null as string[] | null,
  application_id = null as string | null,
  date_from = null as string | null,
  date_to = null as string | null,
}) {
  // 1. Dedicated hours by user + application (from tasks)
  let taskQuery = db('tasks')
    .join('users', 'tasks.assignee_id', 'users.id')
    .join('applications', 'tasks.application_id', 'applications.id')
    .whereNotNull('tasks.assignee_id')
    .whereNotNull('tasks.dedicated_hours')
    .where('tasks.dedicated_hours', '>', 0);

  if (user_ids && user_ids.length > 0) taskQuery = taskQuery.whereIn('tasks.assignee_id', user_ids);
  if (application_id) taskQuery = taskQuery.where('tasks.application_id', application_id);
  if (date_from) taskQuery = taskQuery.where('tasks.updated_at', '>=', `${toDateStr(date_from)} 00:00:00`);
  if (date_to) taskQuery = taskQuery.where('tasks.updated_at', '<=', `${toDateStr(date_to)} 23:59:59`);

  const appRows = await taskQuery.select(
    'tasks.assignee_id as user_id',
    'users.name as user_name',
    'tasks.application_id',
    'applications.name as application_name',
    db.raw('SUM(tasks.dedicated_hours) as total_hours'),
  ).groupBy('tasks.assignee_id', 'users.name', 'tasks.application_id', 'applications.name')
   .orderBy('users.name');

  // 2. Time tracking totals by user
  let ttQuery = db('time_entries')
    .join('users', 'time_entries.user_id', 'users.id')
    .whereNotNull('time_entries.clock_out');

  if (user_ids && user_ids.length > 0) ttQuery = ttQuery.whereIn('time_entries.user_id', user_ids);
  if (date_from) ttQuery = ttQuery.where('time_entries.clock_in', '>=', `${toDateStr(date_from)} 00:00:00`);
  if (date_to) ttQuery = ttQuery.where('time_entries.clock_in', '<=', `${toDateStr(date_to)} 23:59:59`);

  const ttRows = await ttQuery.select(
    'time_entries.user_id',
    'users.name as user_name',
    db.raw('SUM(EXTRACT(EPOCH FROM (time_entries.clock_out - time_entries.clock_in))) as total_seconds'),
  ).groupBy('time_entries.user_id', 'users.name')
   .orderBy('users.name');

  return {
    applications: appRows.map((r) => ({
      user_id: r.user_id,
      user_name: r.user_name,
      application_id: r.application_id,
      application_name: r.application_name,
      total_seconds: Math.round(parseFloat(r.total_hours) * 3600),
    })),
    time_tracking: ttRows.map((r) => ({
      user_id: r.user_id,
      user_name: r.user_name,
      total_seconds: Math.round(parseFloat(r.total_seconds)),
    })),
  };
}

function styleHeaderRow(sheet) {
  sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
  sheet.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF3B82F6' },
  };
}

function fmtTime(totalSeconds: number) {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = Math.floor(totalSeconds % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export async function exportReportToExcel(params: {
  user_ids?: string[] | null;
  application_id?: string | null;
  date_from?: string | null;
  date_to?: string | null;
  lang?: string;
}) {
  const report = await getReport({
    user_ids: params.user_ids || null,
    application_id: params.application_id || null,
    date_from: params.date_from || null,
    date_to: params.date_to || null,
  });

  const isEs = params.lang === 'es';
  const wb = new ExcelJS.Workbook();

  // Sheet 1: Hours by application
  const ws1 = wb.addWorksheet(isEs ? 'Horas por aplicación' : 'Hours by application');
  ws1.columns = [
    { header: isEs ? 'Usuario' : 'User', key: 'user', width: 25 },
    { header: isEs ? 'Aplicación' : 'Application', key: 'app', width: 30 },
    { header: isEs ? 'Horas dedicadas' : 'Dedicated hours', key: 'hours', width: 18 },
  ];
  styleHeaderRow(ws1);

  let totalAppSeconds = 0;
  for (const row of report.applications) {
    totalAppSeconds += row.total_seconds;
    ws1.addRow({ user: row.user_name, app: row.application_name, hours: fmtTime(row.total_seconds) });
  }
  const totalRow1 = ws1.addRow({ user: isEs ? 'TOTAL' : 'TOTAL', app: '', hours: fmtTime(totalAppSeconds) });
  totalRow1.font = { bold: true };

  // Sheet 2: Clock hours
  const ws2 = wb.addWorksheet(isEs ? 'Horas de fichaje' : 'Clock hours');
  ws2.columns = [
    { header: isEs ? 'Usuario' : 'User', key: 'user', width: 25 },
    { header: isEs ? 'Tiempo total' : 'Total time', key: 'time', width: 18 },
  ];
  styleHeaderRow(ws2);

  let totalTTSeconds = 0;
  for (const row of report.time_tracking) {
    totalTTSeconds += row.total_seconds;
    ws2.addRow({ user: row.user_name, time: fmtTime(row.total_seconds) });
  }
  const totalRow2 = ws2.addRow({ user: isEs ? 'TOTAL' : 'TOTAL', time: fmtTime(totalTTSeconds) });
  totalRow2.font = { bold: true };

  return wb.xlsx.writeBuffer();
}
