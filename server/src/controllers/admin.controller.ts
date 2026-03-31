import type { NextFunction, Request, Response } from 'express';
import { AuditAction, AuditEntity, BoardStatus, MachineStatus, Priorities, Roles, TaskStatus } from '../constants';
import * as auditService from '../services/audit.service';
import * as auditReportService from '../services/audit-report.service';
import * as dashboardService from '../services/dashboard.service';
import * as emailService from '../services/email.service';
import { getModulesConfig, invalidateModulesCache } from '../middleware/moduleAccess';
import db from '../db';

export async function getAuditLogs(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await auditService.getAll(req.query);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function exportAuditLogs(req: Request, res: Response, next: NextFunction) {
  try {
    const buffer = await auditService.exportLogsToExcel({
      search: req.query.search as string || null,
      date_from: req.query.date_from as string || null,
      date_to: req.query.date_to as string || null,
      lang: req.query.lang as string || 'es',
    });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=registro_actividad.xlsx');
    res.send(Buffer.from(buffer as ArrayBuffer));
  } catch (error) {
    next(error);
  }
}

export async function getEmailTemplates(req: Request, res: Response, next: NextFunction) {
  try {
    const templates = await emailService.getTemplates();
    res.json(templates);
  } catch (error) {
    next(error);
  }
}

export async function updateEmailTemplate(req: Request, res: Response, next: NextFunction) {
  try {
    const template = await emailService.updateTemplate(req.params.id, req.body);
    res.json(template);
  } catch (error) {
    next(error);
  }
}

export async function sendTestEmail(req: Request, res: Response, next: NextFunction) {
  try {
    await emailService.sendTestEmail(req.body.to);
    res.json({ message: 'Test email sent' });
  } catch (error) {
    next(error);
  }
}

export async function getAuditReports(req: Request, res: Response, next: NextFunction) {
  try {
    const { page, limit } = req.query;
    const result = await auditReportService.getAll({
      page: parseInt(page as string) || 1,
      limit: parseInt(limit as string) || 20,
      userId: req.user.id,
      role: Roles.ADMIN,
    });
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function getDashboard(req: Request, res: Response, next: NextFunction) {
  try {
    const boardId = req.query.board_id as string | undefined;
    const stats = await dashboardService.getDashboardStats(req.user.id, req.user.role, boardId || undefined);
    res.json(stats);
  } catch (error) {
    next(error);
  }
}

export async function getSettings(req: Request, res: Response, next: NextFunction) {
  try {
    const { key } = req.params;
    const row = await db('app_settings').where({ key }).first();
    res.json(row ? row.value : {});
  } catch (error) {
    next(error);
  }
}

export async function updateSettings(req: Request, res: Response, next: NextFunction) {
  try {
    const { key } = req.params;
    const value = req.body;
    await db('app_settings')
      .insert({ key, value: JSON.stringify(value) })
      .onConflict('key')
      .merge({ value: JSON.stringify(value), updated_at: new Date() });
    res.json(value);
  } catch (error) {
    next(error);
  }
}

export async function getModules(req: Request, res: Response, next: NextFunction) {
  try {
    const modules = await getModulesConfig();
    res.json(modules);
  } catch (error) {
    next(error);
  }
}

export async function updateModules(req: Request, res: Response, next: NextFunction) {
  try {
    const current = await getModulesConfig();
    const updated = { ...current, ...req.body };
    await db('app_settings')
      .insert({ key: 'modules', value: JSON.stringify(updated) })
      .onConflict('key')
      .merge({ value: JSON.stringify(updated), updated_at: new Date() });
    invalidateModulesCache();
    await auditService.log(req.user.id, AuditAction.MODULES_UPDATED, AuditEntity.SYSTEM, null, { modules: updated }, req.ip);
    res.json(updated);
  } catch (error) {
    next(error);
  }
}

export async function seedMockData(req: Request, res: Response, next: NextFunction) {
  try {
    const bcrypt = await import('bcrypt');
    const passwordHash = await bcrypt.hash('Admin123', 10);

    // Create companies
    const [companyA] = await db('companies')
      .insert({ name: 'Acme Corp', description: 'Technology solutions' })
      .returning('*');
    const [companyB] = await db('companies')
      .insert({ name: 'Globex Inc', description: 'Industrial automation' })
      .returning('*');

    // Create machines
    const [machine1] = await db('machines')
      .insert({
        name: 'Server Alpha',
        description: 'Main production server',
        location: 'Data Center A',
        status: MachineStatus.ACTIVE,
        check_command: 'ping -c 3 127.0.0.1',
        check_interval: 60,
        check_enabled: false,
      })
      .returning('*');
    const [machine2] = await db('machines')
      .insert({
        name: 'Server Beta',
        description: 'Staging server',
        location: 'Data Center B',
        status: MachineStatus.ACTIVE,
      })
      .returning('*');
    const [machine3] = await db('machines')
      .insert({
        name: 'PLC Controller #1',
        description: 'Factory floor controller',
        location: 'Plant 1',
        status: MachineStatus.MAINTENANCE,
      })
      .returning('*');

    // Machine-company relations
    await db('machine_companies').insert([
      { machine_id: machine1.id, company_id: companyA.id },
      { machine_id: machine2.id, company_id: companyA.id },
      { machine_id: machine2.id, company_id: companyB.id },
      { machine_id: machine3.id, company_id: companyB.id },
    ]);

    // Create a demo user (if none exist besides the admin)
    const existingUsers = await db('users').count('* as count').first() as { count: string } | undefined;
    let demoUserId: string;
    if (!existingUsers || parseInt(existingUsers.count, 10) < 2) {
      const [demoUser] = await db('users')
        .insert({
          name: 'Demo User',
          email: 'demo@taskflow.local',
          password_hash: passwordHash,
          role: Roles.MEMBER,
          company_id: companyA.id,
        })
        .returning('*');
      demoUserId = demoUser.id;
    } else {
      const user = await db('users').whereNot({ id: (req as any).user.id }).first();
      demoUserId = user!.id;
    }

    // Create a board
    const adminId = (req as any).user.id;
    const [board] = await db('boards')
      .insert({
        name: 'Demo Board',
        description: 'Auto-generated demo board with sample data',
        status: BoardStatus.OPEN,
        created_by: adminId,
      })
      .returning('*');

    // Board companies
    await db('board_companies').insert([
      { board_id: board.id, company_id: companyA.id },
      { board_id: board.id, company_id: companyB.id },
    ]);

    // Columns
    const [colTodo] = await db('columns')
      .insert({ board_id: board.id, name: 'To Do', position: 0, color: '#3b82f6', is_initial_state: true })
      .returning('*');
    const [colProgress] = await db('columns')
      .insert({ board_id: board.id, name: 'In Progress', position: 1, color: '#f59e0b' })
      .returning('*');
    const [colReview] = await db('columns')
      .insert({ board_id: board.id, name: 'In Review', position: 2, color: '#8b5cf6' })
      .returning('*');
    const [colDone] = await db('columns')
      .insert({ board_id: board.id, name: 'Done', position: 3, color: '#22c55e', is_closed_state: true })
      .returning('*');

    // Board members
    await db('board_members').insert([
      { board_id: board.id, user_id: adminId, role_in_board: Roles.ADMIN },
      { board_id: board.id, user_id: demoUserId, role_in_board: Roles.MEMBER },
    ]);

    // Applications
    const [app1] = await db('applications')
      .insert({
        board_id: board.id,
        name: 'Backend API',
        responsible_id: adminId,
        machine_id: machine1.id,
      })
      .returning('*');
    const [app2] = await db('applications')
      .insert({
        board_id: board.id,
        name: 'Frontend Web',
        responsible_id: demoUserId,
        machine_id: machine2.id,
      })
      .returning('*');

    // Tasks
    const tasks = [
      { title: 'Setup CI/CD pipeline', priority: Priorities.HIGH, column_id: colDone.id, application_id: app1.id, assignee_id: adminId },
      { title: 'Implement authentication', priority: Priorities.CRITICAL, column_id: colProgress.id, application_id: app1.id, assignee_id: adminId },
      { title: 'Design dashboard UI', priority: Priorities.MEDIUM, column_id: colReview.id, application_id: app2.id, assignee_id: demoUserId },
      { title: 'Write API documentation', priority: Priorities.LOW, column_id: colTodo.id, application_id: app1.id, assignee_id: null },
      { title: 'Add unit tests', priority: Priorities.HIGH, column_id: colProgress.id, application_id: app1.id, assignee_id: demoUserId },
      { title: 'Responsive design review', priority: Priorities.MEDIUM, column_id: colTodo.id, application_id: app2.id, assignee_id: null },
    ];

    for (let i = 0; i < tasks.length; i++) {
      await db('tasks').insert({
        board_id: board.id,
        column_id: tasks[i].column_id,
        application_id: tasks[i].application_id,
        title: tasks[i].title,
        priority: tasks[i].priority,
        status: TaskStatus.OPEN,
        assignee_id: tasks[i].assignee_id,
        created_by: adminId,
        position: i,
      });
    }

    await auditService.log(adminId, AuditAction.MOCK_DATA_SEEDED, AuditEntity.SYSTEM, null, null, req.ip);

    res.json({
      message: 'Mock data seeded successfully',
      created: {
        companies: 2,
        machines: 3,
        board: board.name,
        applications: 2,
        tasks: tasks.length,
      },
    });
  } catch (error) {
    next(error);
  }
}
