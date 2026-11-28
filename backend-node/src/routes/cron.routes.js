const express = require('express');
const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');
const { query } = require('../db');
const { requireAdmin, bearerOk } = require('../middleware/auth');
const { sendBrevoEmail } = require('../services/brevo');
const config = require('../config');
const { nowIso, mysqlToIso } = require('../utils/dates');
const { asyncHandler } = require('../utils/asyncHandler');

const router = express.Router();

function escapeHtml(s) {
  return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function reminderHtml(firstName) {
  return `
    <div style="font-family: 'Georgia', 'Times New Roman', serif; max-width: 600px; margin: 0 auto; background: #FFFCF8; padding: 40px 32px; color: #3d211a;">
        <p style="text-align: center; letter-spacing: 4px; text-transform: uppercase; font-size: 12px; color: #99824d; font-family: Arial, sans-serif; margin-bottom: 24px;">
            Léomentia Event
        </p>
        <p style="font-size: 16px; line-height: 1.7;">Bonjour ${escapeHtml(firstName)},</p>
        <p style="font-size: 16px; line-height: 1.7;">
            Je reviens vers vous avec un petit rappel en douceur : pour que notre échange soit le plus riche possible, pensez à remplir mon court questionnaire. Il ne vous prendra que quelques minutes et me permettra de découvrir votre projet (date, lieu, nombre d'invités, envies…) avant notre appel.
        </p>
        <div style="text-align: center; margin: 32px 0;">
            <a href="${config.questionnaireUrl}" target="_blank" style="display: inline-block; background: #99824d; color: #ffffff; font-family: Arial, sans-serif; font-size: 14px; letter-spacing: 1px; text-transform: uppercase; text-decoration: none; padding: 14px 28px; border-radius: 4px;">
                Remplir le questionnaire
            </a>
            <p style="font-family: Arial, sans-serif; font-size: 12px; color: #99824d; margin: 16px 0 0;">
                Si le bouton ne fonctionne pas : <a href="${config.questionnaireUrl}" style="color: #99824d;">${config.questionnaireUrl}</a>
            </p>
        </div>
        <p style="font-size: 16px; line-height: 1.7;">
            Si vous l'avez rempli entre-temps, merci beaucoup ! Vous pouvez ignorer ce message.
        </p>
        <p style="font-size: 16px; line-height: 1.7; margin-top: 28px;">À très bientôt,</p>
        <p style="font-family: 'Georgia', serif; font-size: 22px; color: #99824d; margin-top: 4px;">Virginie</p>
        <hr style="border: none; border-top: 1px solid #e6ddcf; margin: 32px 0 16px;" />
        <p style="text-align: center; font-size: 12px; color: #99824d; font-family: Arial, sans-serif;">
            Léomentia Event — Wedding Planner &amp; Designer
        </p>
    </div>`;
}

async function sendDueReminders() {
  const nowMysql = nowIso().slice(0, 19).replace('T', ' ');
  const due = await query(
    'SELECT * FROM contacts WHERE reminder_due_at <= ? AND reminder_sent = 0 AND questionnaire_completed = 0 LIMIT 200',
    [nowMysql]
  );
  let sent = 0;
  for (const c of due) {
    const email = c.email.toLowerCase();
    const already = await query('SELECT email FROM questionnaire_responses WHERE email = ? LIMIT 1', [email]);
    if (already.length) {
      await query('UPDATE contacts SET questionnaire_completed = 1 WHERE LOWER(email) = ?', [email]);
      continue;
    }
    // On "réclame" d'abord l'envoi pour qu'un run concurrent ne double-envoie jamais.
    const claim = await query('UPDATE contacts SET reminder_sent = 1 WHERE id = ? AND reminder_sent = 0', [c.id]);
    if (!claim.affectedRows) continue;

    const firstName = (c.name || '').split(' ')[0];
    const ok = await sendBrevoEmail({
      toEmail: c.email,
      toName: c.name || '',
      subject: 'Léomentia Event ✨ Un petit questionnaire pour préparer notre échange',
      htmlContent: reminderHtml(firstName),
      replyTo: { email: config.recipientEmail, name: 'Virginie - Léomentia Event' },
    });
    const attempts = (c.reminder_attempts || 0) + 1;
    if (ok) {
      await query('UPDATE contacts SET reminder_attempts = ?, reminder_sent_at = ? WHERE id = ?', [attempts, nowMysql, c.id]);
      sent += 1;
    } else if (attempts < 3) {
      await query('UPDATE contacts SET reminder_attempts = ?, reminder_sent = 0 WHERE id = ?', [attempts, c.id]);
    } else {
      await query('UPDATE contacts SET reminder_attempts = ? WHERE id = ?', [attempts, c.id]);
    }
  }
  if (due.length) {
    console.log(`Relances questionnaire : ${sent} envoyées / ${due.length} dues`);
  }
  return sent;
}

// Déclenché par un cron externe (hPanel > Cron Jobs, ou un service gratuit type cron-job.org)
// qui appelle cette URL toutes les heures avec un Bearer = WEBHOOK_CRON_SECRET.
router.post('/cron/questionnaire-reminders', asyncHandler(async (req, res) => {
  if (!bearerOk(req, config.webhookCronSecret)) {
    return res.status(401).json({ detail: 'Unauthorized' });
  }
  const runId = req.headers['x-webhook-id'] || req.body?.run_id || uuidv4();
  try {
    await query('INSERT INTO cron_runs (id, at) VALUES (?, ?)', [String(runId), nowIso().slice(0, 19).replace('T', ' ')]);
  } catch (e) {
    return res.json({ status: 'duplicate' });
  }
  // Répond 2xx immédiatement, traite en tâche de fond (même logique que l'original FastAPI).
  sendDueReminders().catch((e) => console.error('sendDueReminders a échoué', e));
  res.json({ status: 'accepted' });
}));

// Appelé par le Google Apps Script collé dans le Google Form (voir /api/admin/questionnaire-script).
router.post('/questionnaire/webhook', asyncHandler(async (req, res) => {
  const secret = req.headers['x-form-secret'] || '';
  const expected = config.formWebhookSecret;
  const given = Buffer.from(String(secret));
  const exp = Buffer.from(String(expected));
  const ok = given.length === exp.length && crypto.timingSafeEqual(given, exp);
  if (!ok) return res.status(401).json({ detail: 'Unauthorized' });

  const email = String(req.body?.email || '').toLowerCase();
  if (!email) return res.status(422).json({ detail: 'email requis' });

  await query(
    'INSERT INTO questionnaire_responses (email, at) VALUES (?, ?) ON DUPLICATE KEY UPDATE at = VALUES(at)',
    [email, nowIso().slice(0, 19).replace('T', ' ')]
  );
  const result = await query('UPDATE contacts SET questionnaire_completed = 1 WHERE LOWER(email) = ?', [email]);
  res.json({ ok: true, matched: result.affectedRows ?? 0 });
}));

router.get('/admin/questionnaire-script', requireAdmin, asyncHandler(async (req, res) => {
  const site = config.siteUrl;
  const secret = config.formWebhookSecret;
  const script = `const WEBHOOK_URL = '${site}/api/questionnaire/webhook';
const SECRET = '${secret}';

function onFormSubmit(e) {
  const response = e.response;
  let email = response.getRespondentEmail();
  if (!email) {
    const items = response.getItemResponses();
    for (let i = 0; i < items.length; i++) {
      const value = String(items[i].getResponse() || '').trim();
      if (/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(value)) { email = value; break; }
    }
  }
  if (!email) return;
  UrlFetchApp.fetch(WEBHOOK_URL, {
    method: 'post',
    contentType: 'application/json',
    headers: { 'X-Form-Secret': SECRET },
    payload: JSON.stringify({ email: email }),
    muteHttpExceptions: true,
  });
}
`;
  const [pending, completed, reminded, responses] = await Promise.all([
    query('SELECT COUNT(*) c FROM contacts WHERE reminder_sent = 0 AND questionnaire_completed = 0'),
    query('SELECT COUNT(*) c FROM contacts WHERE questionnaire_completed = 1'),
    query('SELECT COUNT(*) c FROM contacts WHERE reminder_sent_at IS NOT NULL'),
    query('SELECT COUNT(*) c FROM questionnaire_responses'),
  ]);
  res.json({
    script,
    stats: {
      pending: pending[0].c,
      completed: completed[0].c,
      reminded: reminded[0].c,
      responses: responses[0].c,
    },
  });
}));

module.exports = { router, sendDueReminders };
