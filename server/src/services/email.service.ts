import nodemailer from 'nodemailer';
import db from '../db/index';

let transporter;

function isSmtpConfigured() {
  const host = process.env.SMTP_HOST;
  return host && host !== 'smtp.example.com' && host !== 'localhost';
}

function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || '587', 10),
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }
  return transporter;
}

const DEFAULT_PREFERENCES = {
  task_created: true,
  task_assigned: true,
  task_status_changed: true,
  task_due_reminder: true,
  mention: true,
};

function getBaseUrl() {
  return process.env.APP_URL || process.env.FRONTEND_URL || 'http://localhost:5173';
}

export async function sendTemplateEmail(templateType, recipientEmail, recipientLang, variables) {
  if (!isSmtpConfigured()) return;

  const template = await db('email_templates').where({ type: templateType }).first();
  if (!template) {
    console.error(`Email template '${templateType}' not found`);
    return;
  }

  // Check user notification preferences
  const user = await db('users').where({ email: recipientEmail }).first();
  if (user) {
    const prefs = user.notification_preferences || DEFAULT_PREFERENCES;
    if (prefs[templateType] === false) {
      return; // User has opted out of this email type
    }
  }

  const lang = recipientLang === 'en' ? 'en' : 'es';
  let subject = template[`subject_${lang}`];
  let body = template[`body_${lang}`];

  // Replace template variables
  for (const [key, value] of Object.entries(variables)) {
    const placeholder = `{{${key}}}`;
    subject = subject.replaceAll(placeholder, value || '');
    body = body.replaceAll(placeholder, value || '');
  }

  // Build unsubscribe links
  const unsubscribeFooter = user?.email_unsubscribe_token
    ? buildUnsubscribeFooter(user.email_unsubscribe_token, templateType, lang)
    : '';

  try {
    await getTransporter().sendMail({
      from: process.env.SMTP_FROM || '"TaskFlow" <noreply@taskflow.com>',
      to: recipientEmail,
      subject,
      html: wrapInLayout(body, unsubscribeFooter),
    });
  } catch (error) {
    console.error('Failed to send email:', error.message);
  }
}

function buildUnsubscribeFooter(token: string, templateType: string, lang: string) {
  const base = getBaseUrl();
  const unsubTypeUrl = `${base}/api/users/unsubscribe?token=${token}&type=${templateType}`;
  const unsubAllUrl = `${base}/api/users/unsubscribe?token=${token}&type=all`;

  if (lang === 'en') {
    return `<p style="margin:8px 0 0;">
      <a href="${unsubTypeUrl}" style="color:#71717a;text-decoration:underline;">Unsubscribe from this type of notification</a>
      &nbsp;|&nbsp;
      <a href="${unsubAllUrl}" style="color:#71717a;text-decoration:underline;">Unsubscribe from all emails</a>
    </p>`;
  }
  return `<p style="margin:8px 0 0;">
    <a href="${unsubTypeUrl}" style="color:#71717a;text-decoration:underline;">Cancelar suscripción a este tipo de notificación</a>
    &nbsp;|&nbsp;
    <a href="${unsubAllUrl}" style="color:#71717a;text-decoration:underline;">Cancelar todas las notificaciones por email</a>
  </p>`;
}

export async function sendTestEmail(to) {
  if (!isSmtpConfigured()) {
    throw Object.assign(new Error('SMTP is not configured. Update SMTP_HOST in .env'), { status: 400 });
  }
  try {
    await getTransporter().sendMail({
      from: process.env.SMTP_FROM || '"TaskFlow" <noreply@taskflow.com>',
      to,
      subject: 'TaskFlow - Test Email',
      html: wrapInLayout('<h2>Test Email</h2><p>SMTP configuration is working correctly.</p>'),
    });
    return true;
  } catch (error) {
    throw Object.assign(new Error(`SMTP test failed: ${error.message}`), { status: 500 });
  }
}

function wrapInLayout(content, unsubscribeFooter = '') {
  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f4f4f5;font-family:Arial,sans-serif;">
  <div style="max-width:600px;margin:40px auto;background:#fff;border-radius:8px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.1);">
    <div style="background:#2563eb;padding:20px 30px;color:#fff;">
      <h1 style="margin:0;font-size:24px;">TaskFlow</h1>
    </div>
    <div style="padding:30px;">
      ${content}
    </div>
    <div style="padding:20px 30px;background:#f4f4f5;text-align:center;font-size:12px;color:#71717a;">
      <p>TaskFlow &copy; ${new Date().getFullYear()}</p>
      ${unsubscribeFooter}
    </div>
  </div>
</body>
</html>`;
}

export async function getTaskPrefix(taskNumber: number) {
  const row = await db('app_settings').where({ key: 'task_prefix' }).first();
  const prefix = row?.value ? JSON.parse(row.value) : 'TF';
  return `${prefix}-${taskNumber}`;
}

export async function getTemplates() {
  return db('email_templates').orderBy('type');
}

export async function updateTemplate(id, data) {
  const [template] = await db('email_templates').where({ id }).update(data).returning('*');
  if (!template) throw Object.assign(new Error('Template not found'), { status: 404 });
  return template;
}

export async function handleUnsubscribe(token: string, type: string) {
  const user = await db('users').where({ email_unsubscribe_token: token }).first();
  if (!user) {
    throw Object.assign(new Error('Invalid unsubscribe token'), { status: 404 });
  }

  const prefs = user.notification_preferences || { ...DEFAULT_PREFERENCES };

  if (type === 'all') {
    for (const key of Object.keys(prefs)) {
      prefs[key] = false;
    }
  } else if (prefs.hasOwnProperty(type)) {
    prefs[type] = false;
  } else {
    throw Object.assign(new Error('Invalid notification type'), { status: 400 });
  }

  await db('users')
    .where({ id: user.id })
    .update({ notification_preferences: JSON.stringify(prefs), updated_at: new Date() });

  return { type, lang: user.lang_preference || 'es' };
}
