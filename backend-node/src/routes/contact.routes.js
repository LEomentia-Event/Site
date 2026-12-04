const express = require('express');
const { randomUUID: uuidv4 } = require('crypto');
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

function adminEmailHtml({ name, email, phone, wedding_date, source, message }) {
  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <h2 style="color: #3d211a; border-bottom: 2px solid #99824d; padding-bottom: 10px;">
            Nouvelle demande de contact - Léomentia Event
        </h2>
        <div style="background: #FFFCF8; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <p><strong>Prénom:</strong> ${escapeHtml(name)}</p>
            <p><strong>Email:</strong> ${escapeHtml(email)}</p>
            <p><strong>Téléphone:</strong> ${escapeHtml(phone || 'Non renseigné')}</p>
            <p><strong>Date de l'événement:</strong> ${escapeHtml(wedding_date || 'Non renseignée')}</p>
            <p><strong>M'a connue par:</strong> ${escapeHtml(source || 'Non renseigné')}</p>
            <p><strong>Message:</strong></p>
            <p style="background: white; padding: 15px; border-left: 3px solid #99824d; white-space: pre-line;">
                ${escapeHtml(message)}
            </p>
        </div>
        <p style="color: #666; font-size: 12px;">Envoyé depuis le site Léomentia Event</p>
    </div>`;
}

// Email au client volontairement sobre, comme un email personnel : pas de bandeau,
// de fond coloré ni de gros bouton, qui font classer le message dans l'onglet
// « Promotions » de Gmail. Une version texte est ajoutée automatiquement (brevo.js).
function clientEmailHtml({ firstName }) {
  const q = config.questionnaireUrl;
  return `
    <div style="font-family: Arial, Helvetica, sans-serif; font-size: 15px; line-height: 1.6; color: #222222;">
        <p>Bonjour ${escapeHtml(firstName)},</p>
        <p>Je vous remercie chaleureusement pour votre message et pour l'intérêt que vous portez à mon travail.</p>
        <p>C'est toujours un immense plaisir de découvrir de nouveaux projets et d'imaginer les contours d'un événement unique, sur mesure et qui vous ressemble.</p>
        <p>Votre demande est bien arrivée entre mes mains. Je l'étudie avec la plus grande attention et je reviens vers vous sous 48 heures (jours ouvrés) pour que nous puissions échanger de vive voix sur vos envies, vos attentes et l'organisation de ce joli moment.</p>
        <p>Pour préparer au mieux notre échange, je vous invite à remplir ce court questionnaire : il me permettra de mieux connaître votre projet (date, lieu, nombre d'invités, envies…).<br>
        <a href="${q}">${q}</a></p>
        <p>En attendant, n'hésitez pas à faire un tour sur mon compte Instagram pour découvrir mon univers et mes dernières réalisations : <a href="${config.instagramUrl}">${config.instagramUrl}</a></p>
        <p>À très bientôt,<br>Virginie<br>Léomentia Event — Wedding Planner &amp; Designer</p>
    </div>`;
}

router.post('/contact', asyncHandler(async (req, res) => {
  const { name, email, phone, wedding_date, wedding_location, guest_count, message } = req.body || {};
  const source = String((req.body || {}).source || '').slice(0, 120) || null;
  // Champ piège invisible : rempli seulement par les robots. On répond « OK » sans rien envoyer.
  if ((req.body || {}).website) return res.json({ ok: true });
  if (!name || !email || !message) {
    return res.status(422).json({ detail: 'name, email et message sont requis' });
  }
  const id = uuidv4();
  const createdAt = nowIso();
  const reminderDueAt = addHoursIso(createdAt, config.reminderDelayHours);

  const insertWithSource = () => query(
    `INSERT INTO contacts
      (id, name, email, phone, wedding_date, wedding_location, guest_count, source, message, created_at, reminder_due_at, questionnaire_completed, reminder_sent)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0)`,
    [id, name, email, phone || null, wedding_date || null, wedding_location || null, guest_count || null, source, message, isoToMysql(createdAt), isoToMysql(reminderDueAt)]
  );
  // Repli si la migration (colonne « source ») n'est pas encore passée : la
  // demande est enregistrée quand même, la source figure dans l'email.
  const insertWithoutSource = () => query(
    `INSERT INTO contacts
      (id, name, email, phone, wedding_date, wedding_location, guest_count, message, created_at, reminder_due_at, questionnaire_completed, reminder_sent)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0)`,
    [id, name, email, phone || null, wedding_date || null, wedding_location || null, guest_count || null, message, isoToMysql(createdAt), isoToMysql(reminderDueAt)]
  );
  try {
    await insertWithSource();
  } catch (err) {
    if (err && err.code === 'ER_BAD_FIELD_ERROR') await insertWithoutSource();
    else throw err;
  }
  // Une demande de contact arrête la séquence d'emails du rétroplanning.
  query('UPDATE guide_leads SET converted = 1, next_send_at = NULL WHERE email = ?', [String(email).trim().toLowerCase()]).catch(() => {});

  const adminSent = await sendBrevoEmail({
    toEmail: config.recipientEmail,
    toName: 'Virginie Bocquelet',
    subject: `Nouvelle demande de ${name} - Léomentia Event`,
    htmlContent: adminEmailHtml({ name, email, phone, wedding_date, source, message }),
    replyTo: { email, name },
  });

  const firstName = (name || '').split(' ')[0];
  const clientSent = await sendBrevoEmail({
    toEmail: email,
    toName: name,
    subject: 'Parlons de votre joli projet – Léomentia Event',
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
