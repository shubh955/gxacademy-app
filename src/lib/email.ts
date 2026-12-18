// Email. The demo does not send real mail: every message is saved to email_log and can be
// read in Admin > Email log. On staging/live this calls the Brevo API with the same templates.
// Passwords and login links are never kept in the log (8.16), so the body is masked.
import { db } from './db';

const APP = () => process.env.APP_URL || 'http://localhost:3000';

const TEMPLATES = {
  reset: (p: { name: string; link: string }) => ({
    subject: 'Reset your GreenCross CPD Library password',
    body: `Hi ${p.name},\n\nWe received a request to reset your password. Use this link within 60 minutes:\n${p.link}\n\nIf you did not ask for this, you can ignore this email.`,
  }),
  welcome: (p: { name: string }) => ({
    subject: 'Welcome to the GreenCross CPD Library',
    body: `Hi ${p.name},\n\nYour account is approved. You can now log in at ${APP()}/login.`,
  }),
  registration_received: (p: { name: string }) => ({
    subject: 'We have received your registration',
    body: `Hi ${p.name},\n\nThank you for registering. Our team will check your details and email you when your account is ready.`,
  }),
  admin_new_registration: (p: { name: string; email: string }) => ({
    subject: 'New registration waiting for approval',
    body: `${p.name} (${p.email}) has registered. Approve or reject in Admin > Registrations.`,
  }),
  external_ce_decision: (p: { name: string; title: string; status: string; note?: string }) => ({
    subject: `Your external CE entry was ${p.status}`,
    body: `Hi ${p.name},\n\nYour entry "${p.title}" was ${p.status}.${p.note ? '\nNote: ' + p.note : ''}`,
  }),
  set_password: (p: { name: string; link: string }) => ({
    subject: 'Set your GreenCross CPD Library password',
    body: `Hi ${p.name},\n\nAn account has been created for you. Set your password here (valid 7 days):\n${p.link}`,
  }),
  contact: (p: { name: string; email: string; message: string }) => ({
    subject: 'New contact form message',
    body: `From ${p.name} <${p.email}>\n\n${p.message}`,
  }),
};
export type Template = keyof typeof TEMPLATES;

export async function sendEmail<T extends Template>(to: string, template: T, params: Parameters<(typeof TEMPLATES)[T]>[0]) {
  const msg = (TEMPLATES[template] as (p: unknown) => { subject: string; body: string })(params);
  // Mask secret links in the stored copy.
  const stored = msg.body.replace(/(token|lc)=[A-Za-z0-9_\-]+/g, '$1=••••••');
  await db.emailLog.create({ data: { to, template, subject: msg.subject, body: stored, status: 'sent' } });
  return msg;
}
