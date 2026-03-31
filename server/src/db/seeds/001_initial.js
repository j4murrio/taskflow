import bcrypt from 'bcrypt';

/**
 * Seed base: datos indispensables para arrancar la aplicación.
 * - Empresa "Administradores"
 * - Usuario administrador con permisos totales
 * - Plantillas de email
 *
 * @param {import('knex').Knex} knex
 */
export async function seed(knex) {
  // Clean existing data in order
  await knex('time_entries').del();
  await knex('audit_logs').del();
  await knex('invitations').del();
  await knex('token_blacklist').del();
  await knex('email_templates').del();
  await knex('notifications').del();
  await knex('task_history').del();
  await knex('task_comments').del();
  await knex('task_images').del();
  await knex('task_tags').del();
  await knex('tasks').del();
  await knex('documents').del();
  await knex('applications').del();
  await knex('machine_companies').del();
  await knex('machines').del();
  await knex('columns').del();
  await knex('board_members').del();
  await knex('boards').del();
  await knex('users').del();
  await knex('companies').del();
  await knex('app_settings').del();

  const passwordHash = await bcrypt.hash('Admin1234!', 12);

  // Empresa principal
  const [company] = await knex('companies')
    .insert({
      name: 'Administradores',
      description: 'Empresa de administración de TaskFlow',
    })
    .returning('*');

  // Usuario administrador
  await knex('users').insert({
    name: 'Administrador',
    email: 'admin@taskflow.com',
    password_hash: passwordHash,
    role: 'ADMIN',
    lang_preference: 'es',
    active: true,
    company_id: company.id,
  });

  // Plantillas de email
  await knex('email_templates').insert([
    {
      type: 'task_created',
      subject_es: '[{{taskPrefix}}] Nueva tarea creada en tu aplicación: {{taskTitle}}',
      subject_en: '[{{taskPrefix}}] New task created in your application: {{taskTitle}}',
      body_es: `<h2>Nueva tarea en tu aplicación</h2>
<p>Se ha creado una nueva tarea <strong>[{{taskPrefix}}] {{taskTitle}}</strong> en la aplicación <strong>{{applicationName}}</strong> del tablón <strong>{{boardName}}</strong>.</p>
<p>Prioridad: <strong>{{priority}}</strong></p>
<p>Creada por: <strong>{{createdBy}}</strong></p>`,
      body_en: `<h2>New task in your application</h2>
<p>A new task <strong>[{{taskPrefix}}] {{taskTitle}}</strong> has been created in application <strong>{{applicationName}}</strong> of board <strong>{{boardName}}</strong>.</p>
<p>Priority: <strong>{{priority}}</strong></p>
<p>Created by: <strong>{{createdBy}}</strong></p>`,
    },
    {
      type: 'task_assigned',
      subject_es: '[{{taskPrefix}}] Se te ha asignado una tarea: {{taskTitle}}',
      subject_en: '[{{taskPrefix}}] You have been assigned a task: {{taskTitle}}',
      body_es: `<h2>Tarea asignada</h2>
<p>Se te ha asignado la tarea <strong>[{{taskPrefix}}] {{taskTitle}}</strong> en el tablón <strong>{{boardName}}</strong>.</p>
<p>Aplicación: <strong>{{applicationName}}</strong></p>
<p>Prioridad: <strong>{{priority}}</strong></p>`,
      body_en: `<h2>Task assigned</h2>
<p>You have been assigned the task <strong>[{{taskPrefix}}] {{taskTitle}}</strong> in board <strong>{{boardName}}</strong>.</p>
<p>Application: <strong>{{applicationName}}</strong></p>
<p>Priority: <strong>{{priority}}</strong></p>`,
    },
    {
      type: 'task_status_changed',
      subject_es: '[{{taskPrefix}}] Cambio de estado en tarea: {{taskTitle}}',
      subject_en: '[{{taskPrefix}}] Task status changed: {{taskTitle}}',
      body_es: `<h2>Cambio de estado</h2>
<p>La tarea <strong>[{{taskPrefix}}] {{taskTitle}}</strong> ha cambiado de <strong>{{oldStatus}}</strong> a <strong>{{newStatus}}</strong>.</p>
<p>Modificado por: <strong>{{changedBy}}</strong></p>`,
      body_en: `<h2>Status changed</h2>
<p>Task <strong>[{{taskPrefix}}] {{taskTitle}}</strong> has changed from <strong>{{oldStatus}}</strong> to <strong>{{newStatus}}</strong>.</p>
<p>Changed by: <strong>{{changedBy}}</strong></p>`,
    },
    {
      type: 'mention',
      subject_es: '[{{taskPrefix}}] Te han mencionado en un comentario: {{taskTitle}}',
      subject_en: '[{{taskPrefix}}] You were mentioned in a comment: {{taskTitle}}',
      body_es: `<h2>Mención en comentario</h2>
<p><strong>{{mentionedBy}}</strong> te ha mencionado en un comentario de la tarea <strong>[{{taskPrefix}}] {{taskTitle}}</strong>.</p>
<p>Comentario: {{commentContent}}</p>`,
      body_en: `<h2>Mentioned in comment</h2>
<p><strong>{{mentionedBy}}</strong> mentioned you in a comment on task <strong>[{{taskPrefix}}] {{taskTitle}}</strong>.</p>
<p>Comment: {{commentContent}}</p>`,
    },
    {
      type: 'task_due_reminder',
      subject_es: '[{{taskPrefix}}] Recordatorio: tarea próxima a vencer - {{taskTitle}}',
      subject_en: '[{{taskPrefix}}] Reminder: task due soon - {{taskTitle}}',
      body_es: `<h2>Tarea próxima a vencer</h2>
<p>La tarea <strong>[{{taskPrefix}}] {{taskTitle}}</strong> vence el <strong>{{dueDate}}</strong>.</p>
<p>Tablón: <strong>{{boardName}}</strong></p>
<p>Aplicación: <strong>{{applicationName}}</strong></p>`,
      body_en: `<h2>Task due soon</h2>
<p>Task <strong>[{{taskPrefix}}] {{taskTitle}}</strong> is due on <strong>{{dueDate}}</strong>.</p>
<p>Board: <strong>{{boardName}}</strong></p>
<p>Application: <strong>{{applicationName}}</strong></p>`,
    },
    {
      type: 'invitation',
      subject_es: 'Invitación a TaskFlow',
      subject_en: 'Invitation to TaskFlow',
      body_es: `<h2>Has sido invitado a TaskFlow</h2>
<p><strong>{{invitedBy}}</strong> te ha invitado a unirte a TaskFlow con el rol de <strong>{{role}}</strong>.</p>
<p>Haz clic en el siguiente enlace para registrarte:</p>
<p><a href="{{inviteLink}}">Registrarse en TaskFlow</a></p>
<p>Este enlace expira en 24 horas.</p>`,
      body_en: `<h2>You've been invited to TaskFlow</h2>
<p><strong>{{invitedBy}}</strong> has invited you to join TaskFlow with the role of <strong>{{role}}</strong>.</p>
<p>Click the following link to register:</p>
<p><a href="{{inviteLink}}">Register on TaskFlow</a></p>
<p>This link expires in 24 hours.</p>`,
    },
  ]);

  // Default module configuration (time_tracking disabled)
  await knex('app_settings')
    .insert({
      key: 'modules',
      value: JSON.stringify({
        dashboard: true,
        boards: true,
        my_tasks: true,
        companies: true,
        machines: true,
        applications: true,
        documents: true,
        audits: true,
        notifications: true,
        time_tracking: false,
      }),
    })
    .onConflict('key')
    .merge();

  console.log('Seed base completado:');
  console.log('   Admin: admin@taskflow.com / Admin1234!');
}
