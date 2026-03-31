import ExcelJS from 'exceljs';
import db from '../db/index';

function styleHeaderRow(sheet) {
  sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
  sheet.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF3B82F6' },
  };
}

export async function log(userId, action, entityType, entityId, details, ipAddress) {
  await db('audit_logs').insert({
    user_id: userId,
    action,
    entity_type: entityType,
    entity_id: entityId,
    details: details ? JSON.stringify(details) : null,
    ip_address: ipAddress,
  });
}

export async function getAll({ page = 1, limit = 10, action, entity_type, user_id, search = null }) {
  let query = db('audit_logs')
    .leftJoin('users', 'audit_logs.user_id', 'users.id')
    .select('audit_logs.*', 'users.name as user_name', 'users.email as user_email');

  if (action) query = query.where('audit_logs.action', action);
  if (entity_type) query = query.where('audit_logs.entity_type', entity_type);
  if (user_id) query = query.where('audit_logs.user_id', user_id);
  if (search) {
    const s = `%${search}%`;
    query = query.where(function () {
      this.where('users.name', 'ilike', s)
        .orWhere('users.email', 'ilike', s)
        .orWhere('audit_logs.action', 'ilike', s)
        .orWhere('audit_logs.entity_type', 'ilike', s)
        .orWhere(db.raw('CAST(audit_logs.details AS TEXT)'), 'ilike', s);
    });
  }

  const countResult = await query.clone().clear('select').count('* as total').first();
  const total = parseInt(countResult.total, 10);

  const logs = await query
    .orderBy('audit_logs.created_at', 'desc')
    .limit(limit)
    .offset((page - 1) * limit);

  return { logs, total, page, limit };
}

export async function exportLogsToExcel({ search = null, date_from = null, date_to = null, lang = 'es' }) {
  let query = db('audit_logs')
    .leftJoin('users', 'audit_logs.user_id', 'users.id')
    .select('audit_logs.*', 'users.name as user_name', 'users.email as user_email');

  if (search) {
    const s = `%${search}%`;
    query = query.where(function () {
      this.where('users.name', 'ilike', s)
        .orWhere('users.email', 'ilike', s)
        .orWhere('audit_logs.action', 'ilike', s)
        .orWhere('audit_logs.entity_type', 'ilike', s)
        .orWhere(db.raw('CAST(audit_logs.details AS TEXT)'), 'ilike', s);
    });
  }
  if (date_from) {
    query = query.where('audit_logs.created_at', '>=', `${date_from} 00:00:00`);
  }
  if (date_to) {
    query = query.where('audit_logs.created_at', '<=', `${date_to} 23:59:59`);
  }

  const logs = await query.orderBy('audit_logs.created_at', 'desc');

  const isEs = lang === 'es';
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(isEs ? 'Registro de actividad' : 'Activity Log');

  ws.columns = [
    { header: isEs ? 'Usuario' : 'User', key: 'user', width: 25 },
    { header: isEs ? 'Acción' : 'Action', key: 'action', width: 25 },
    { header: isEs ? 'Entidad' : 'Entity', key: 'entity', width: 20 },
    { header: isEs ? 'Detalles' : 'Details', key: 'details', width: 40 },
    { header: 'IP', key: 'ip', width: 16 },
    { header: isEs ? 'Fecha' : 'Date', key: 'date', width: 20 },
  ];
  styleHeaderRow(ws);

  for (const log of logs) {
    const details = typeof log.details === 'string' ? JSON.parse(log.details) : log.details;
    ws.addRow({
      user: log.user_name || log.user_email || '—',
      action: log.action,
      entity: log.entity_type,
      details: details?.name || details?.title || details?.filename || JSON.stringify(details || {}),
      ip: log.ip_address || '',
      date: new Date(log.created_at).toLocaleString(),
    });
  }

  return wb.xlsx.writeBuffer();
}
