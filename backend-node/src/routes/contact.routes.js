const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { query } = require('../db');
const { requireAdmin } = require('../middleware/auth');
const { sendBrevoEmail } = require('../services/brevo');
const config = require('../config');
const { nowIso, isoToMysql, mysqlToIso, addHoursIso } = require('../utils/dates');
const { asyncHandler } = require('../utils/asyncHandler');

const router = express.Router();

function escapeHtml(s) {
  return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function adminEmailHtml({ name, email, phone, message }) {
  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <h2 style="color: #3d211a; border-bottom: 2px solid #99824d; padding-bottom: 10px;">
            Nouvelle demande de contact - Léomentia Event
        </h2>
        <div style="background: #FFFCF8; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <p><strong>Prénom:</strong> ${escapeHtml(name)}</p>
            <p><strong>Email:</strong> ${escapeHtml(email)}</p>
            <p><strong>Téléphone:</strong> ${escapeHtml(phone || 'Non renseigné')}</p>
            <p><strong>Message:</strong></p>
            <p style="background: white; padding: 15px; border-left: 3px solid #99824d; white-space: pre-line;">
                ${escapeHtml(message)}
            </p>
        </div>
        <p style="color: #666; font-size: 12px;">Envoyé depuis le site Léomentia Event</p>
    </div>`;
}

function clientEmailHtml({ firstName }) {
  return `
    <div style="font-family: 'Georgia', 'Times New Roman', serif; max-width: 600px; margin: 0 auto; background: #FFFCF8; padding: 40px 32px; color: #3d211a;">
        <p style="text-align: center; letter-spacing: 4px; text-transform: uppercase; font-size: 12px; color: #99824d; font-family: Arial, sans-serif; margin-bottom: 24px;">
            Léomentia Event
        </p>
        <p style="font-size: 16px; line-height: 1.7;">Bonjour ${escapeHtml(firstName)},</p>
        <p style="font-size: 16px; line-height: 1.7;">
            Je vous remercie chaleureusement pour votre message et pour l'intérêt que vous portez à mon travail.
        </p>
        <p style="font-size: 16px; line-height: 1.7;">
            C'est toujours un immense plaisir de découvrir de nouveaux projets et d'imaginer les contours d'un événement unique, sur mesure et qui vous ressemble.
        </p>
        <p style="font-size: 16px; line-height: 1.7;">
            Votre demande est bien arrivée entre mes mains. Je l'étudie avec la plus grande attention et je reviens vers vous sous <strong>48 heures (jours ouvrés)</strong> pour que nous puissions échanger de vive voix sur vos envies, vos attentes et l'organisation de ce joli moment.
        </p>
        <div style="background: #ffffff; border: 1px solid #e6ddcf; border-radius: 8px; padding: 24px; margin: 28px 0; text-align: center;">
            <p style="font-size: 16px; line-height: 1.7; margin: 0 0 18px;">
                Pour préparer au mieux notre échange, je vous invite à remplir ce court questionnaire : il me permettra de mieux connaître votre projet (date, lieu, nombre d'invités, envies…).
            </p>
            <a href="${config.questionnaireUrl}" target="_blank" style="display: inline-block; background: #99824d; color: #ffffff; font-family: Arial, sans-serif; font-size: 14px; letter-spacing: 1px; text-transform: uppercase; text-decoration: none; padding: 14px 28px; border-radius: 4px;">
                Remplir le questionnaire
            </a>
            <p style="font-family: Arial, sans-serif; font-size: 12px; color: #99824d; margin: 16px 0 0;">
                Si le bouton ne fonctionne pas : <a href="${config.questionnaireUrl}" style="color: #99824d;">${config.questionnaireUrl}</a>
            </p>
        </div>
        <p style="font-size: 16px; line-height: 1.7;">
            En attendant, n'hésitez pas à faire un tour sur <a href="${config.instagramUrl}" style="color: #99824d; font-weight: bold; text-decoration: none;">mon compte Instagram</a> pour découvrir mon univers et mes dernières réalisations.
        </p>
        <p style="font-size: 16px; line-height: 1.7; margin-top: 28px;">À très bientôt,</p>
        <p style="font-family: 'Georgia', serif; font-size: 22px; color: #99824d; margin-top: 4px;">Virginie</p>
        <hr style="border: none; border-top: 1px solid #e6ddcf; margin: 32px 0 16px;" />
        <p style="text-align: center; font-size: 12px; color: #99824d; font-family: Arial, sans-serif;">
            Léomentia Event — Wedding Planner &amp; Designer
        </p>
    </div>`;
}

router.post('/contact', asyncHandler(async (req, res) => {
  const { name, email, phone, wedding_date, wedding_location, guest_count, message } = req.body || {};
  if (!name || !email || !message) {
    return res.status(422).json({ detail: 'name, email et message sont requis' });
  }
  const id = uuidv4();
  const createdAt = nowIso();
  const reminderDueAt = addHoursIso(createdAt, config.reminderDelayHours);

  await query(
    `INSERT INTO contacts
      (id, name, email, phone, wedding_date, wedding_location, guest_count, message, created_at, reminder_due_at, questionnaire_completed, reminder_sent)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0)`,
    [id, name, email, phone || null, wedding_date || null, wedding_location || null, guest_count || null, message, isoToMysql(createdAt), isoToMysql(reminderDueAt)]
  );

  const adminSent = await sendBrevoEmail({
    toEmail: config.recipientEmail,
    toName: 'Virginie Bocquelet',
    subject: `Nouvelle demande de ${name} - Léomentia Event`,
    htmlContent: adminEmailHtml({ name, email, phone, message }),
    replyTo: { email, name },
  });

  const firstName = (name || '').split(' ')[0];
  const clientSent = await sendBrevoEmail({
    toEmail: email,
    toName: name,
    subject: 'Léomentia Event ✨ Parlons de votre joli projet',
    htmlContent: clientEmailHtml({ firstName }),
    replyTo: { email: config.recipientEmail, name: 'Virginie - Léomentia Event' },
  });

  await query('UPDATE contacts SET email_sent = ?, client_email_sent = ? WHERE id = ?', [adminSent ? 1 : 0, clientSent ? 1 : 0, id]);

  if (!adminSent) {
    console.error("LEAD ENREGISTRÉ mais email de notification NON envoyé (Brevo bloqué). Vérifiez la restriction 'Adresses IP autorisées' du compte Brevo.");
  }

  res.json({
    id,
    name,
    email,
    phone: phone || null,
    wedding_date: wedding_date || null,
    wedding_location: wedding_location || null,
    guest_count: guest_count || null,
    message,
    created_at: createdAt,
    email_sent: adminSent,
    client_email_sent: clientSent,
  });
}));

router.get('/contacts', requireAdmin, asyncHandler(async (req, res) => {
  const rows = await query('SELECT * FROM contacts ORDER BY created_at DESC LIMIT 1000');
  res.json(
    rows.map((c) => ({
      ...c,
      created_at: mysqlToIso(c.created_at),
      reminder_due_at: mysqlToIso(c.reminder_due_at),
      reminder_sent_at: c.reminder_sent_at ? mysqlToIso(c.reminder_sent_at) : null,
      questionnaire_completed: !!c.questionnaire_completed,
      reminder_sent: !!c.reminder_sent,
      email_sent: !!c.email_sent,
      client_email_sent: !!c.client_email_sent,
    }))
  );
}));

module.exports = { router, adminEmailHtml, clientEmailHtml, escapeHtml };
