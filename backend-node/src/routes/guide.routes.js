// Guide « Rétroplanning de mariage » offert en échange de l'email, puis une
// courte séquence de conseils (4 emails au total, sur 2 semaines) envoyée par
// Brevo. Les envois suivants partent avec la tâche cron horaire déjà en place
// (voir cron.routes.js → sendDueGuideEmails). La séquence s'arrête dès que la
// personne envoie une demande via le formulaire de contact, ou se désinscrit.
const express = require('express');
const { randomUUID: uuidv4 } = require('crypto');
const { query } = require('../db');
const { sendBrevoEmail } = require('../services/brevo');
const config = require('../config');
const { asyncHandler } = require('../utils/asyncHandler');

const router = express.Router();

const PDF_PATH = '/guides/retroplanning-mariage-leomentia-event.pdf';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Jours après l'inscription pour les emails 2, 3 et 4 (le 1er part tout de suite).
const SCHEDULE_DAYS = { 2: 3, 3: 7, 4: 14 };
const LAST_STEP = 4;

function escapeHtml(s) {
  return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const toMysql = (d) => d.toISOString().slice(0, 19).replace('T', ' ');

// Date d'envoi de l'email `step` : J+N à 9 h UTC (10 h ou 11 h en France),
// pour ne pas arriver au milieu de la nuit.
function sendDateFor(step, createdAt) {
  const days = SCHEDULE_DAYS[step];
  if (days === undefined) return null;
  const d = new Date(createdAt.getTime());
  d.setUTCDate(d.getUTCDate() + days);
  d.setUTCHours(9, 0, 0, 0);
  return d;
}

// ---------- contenu des emails (sobre, comme un email personnel) ----------
const wrap = (inner, lead) => {
  const unsub = `${config.apiPublicUrl}/api/guide/unsubscribe?token=${lead.token}`;
  return `
    <div style="font-family: Arial, Helvetica, sans-serif; font-size: 15px; line-height: 1.6; color: #222222;">
        ${inner}
        <p>À très bientôt,<br>Virginie<br>Léomentia Event — Wedding Planner &amp; Designer</p>
        <p style="font-size: 12px; color: #888888; margin-top: 28px;">
            Vous recevez cet email car vous avez demandé le rétroplanning de mariage sur leomentia-event.fr.
            Pour ne plus recevoir ces conseils : <a href="${unsub}" style="color: #888888;">se désinscrire</a>.
        </p>
    </div>`;
};

const EMAILS = {
  1: (lead) => ({
    subject: 'Votre rétroplanning de mariage – Léomentia Event',
    html: wrap(`
        <p>Bonjour ${escapeHtml(lead.first_name)},</p>
        <p>Comme promis, voici votre rétroplanning de mariage, des 2 ans avant jusqu'au jour J :<br>
        <a href="${config.siteUrl}${PDF_PATH}">${config.siteUrl}${PDF_PATH}</a></p>
        <p>Mon conseil pour bien l'utiliser : imprimez-le et cochez au fur et à mesure. Commencez toujours par la date et le lieu de réception, puis réservez les prestataires très demandés (photographe, traiteur, DJ) : ce sont eux qui partent le plus vite.</p>
        <p>Dans les prochains jours, je vous enverrai quelques conseils pour avancer sereinement dans votre organisation. Si vous avez une question d'ici là, il vous suffit de répondre à cet email.</p>`, lead),
  }),
  2: (lead) => ({
    subject: 'Par quoi commencer pour organiser votre mariage ?',
    html: wrap(`
        <p>Bonjour ${escapeHtml(lead.first_name)},</p>
        <p>Quand on vient de se fiancer, on a souvent envie de tout faire en même temps. Voici les trois étapes par lesquelles je vous conseille de commencer :</p>
        <p><strong>1. Fixer un budget global et une estimation du nombre d'invités.</strong> Ce sont les deux chiffres qui orientent tous les autres choix, à commencer par le lieu.</p>
        <p><strong>2. Choisir une saison, puis réserver le lieu.</strong> La date se décide souvent en fonction des disponibilités du lieu qui vous plaît : gardez un peu de souplesse.</p>
        <p><strong>3. Réserver les prestataires clés.</strong> Photographe, traiteur et animation se réservent idéalement 12 à 18 mois avant, surtout pour un samedi de juin à septembre.</p>
        <p>Le reste (décoration, papeterie, tenues…) viendra plus naturellement une fois ces bases posées. Votre rétroplanning est toujours disponible ici :<br>
        <a href="${config.siteUrl}${PDF_PATH}">${config.siteUrl}${PDF_PATH}</a></p>`, lead),
  }),
  3: (lead) => ({
    subject: 'Organiser seuls ou se faire accompagner ?',
    html: wrap(`
        <p>Bonjour ${escapeHtml(lead.first_name)},</p>
        <p>Beaucoup de couples hésitent entre tout organiser eux-mêmes et se faire accompagner. Il n'y a pas de bonne ou de mauvaise réponse : tout dépend du temps dont vous disposez et de la façon dont vous voulez vivre les mois qui viennent.</p>
        <p>C'est pour cela que je propose plusieurs formules :</p>
        <p>• <strong>Organisation complète</strong> : je m'occupe de tout, de la recherche des prestataires au jour J.<br>
        • <strong>Organisation partielle &amp; scénographie</strong> : vous gardez la main, je vous aide sur ce qui vous prend le plus de temps et sur la décoration.<br>
        • <strong>Coordination jour J</strong> : vous organisez, et le jour venu je prends le relais pour que vous n'ayez plus qu'à profiter.<br>
        • <strong>Accompagnement sur mesure</strong>, selon vos besoins et votre budget.</p>
        <p>Les accompagnements démarrent à partir de 1 200 € (coordination jour J). Tous les détails sont ici :<br>
        <a href="${config.siteUrl}/services">${config.siteUrl}/services</a></p>
        <p>Et pour savoir comment cela se passe en vrai, les mariés que j'ai accompagnés racontent leur expérience ici :<br>
        <a href="${config.siteUrl}/temoignages">${config.siteUrl}/temoignages</a></p>`, lead),
  }),
  4: (lead) => ({
    subject: 'Et si on en parlait 20 minutes ?',
    html: wrap(`
        <p>Bonjour ${escapeHtml(lead.first_name)},</p>
        <p>J'espère que votre rétroplanning vous aide à y voir plus clair.</p>
        <p>Si vous avez envie d'en parler, je vous propose un appel découverte offert de 20 minutes, par téléphone ou en visio, sans engagement. Vous me racontez votre projet, et je vous dis comment je peux vous aider, ou simplement quelles sont les prochaines étapes pour vous.</p>
        <p>Vous pouvez choisir directement votre créneau ici :<br>
        <a href="${config.siteUrl}/contact#rendez-vous">${config.siteUrl}/contact#rendez-vous</a></p>
        <p>C'est le dernier email de cette petite série. Je vous souhaite une très belle préparation, et n'hésitez pas à me répondre si vous avez la moindre question.</p>`, lead),
  }),
};

async function sendStep(lead, step) {
  const { subject, html } = EMAILS[step](lead);
  const unsub = `${config.apiPublicUrl}/api/guide/unsubscribe?token=${lead.token}`;
  return sendBrevoEmail({
    toEmail: lead.email,
    toName: lead.first_name,
    subject,
    htmlContent: html,
    replyTo: { email: config.recipientEmail, name: 'Virginie - Léomentia Event' },
    headers: {
      'List-Unsubscribe': `<${unsub}>, <mailto:${config.recipientEmail}?subject=D%C3%A9sinscription>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    },
  });
}

// ---------- inscription ----------
router.post('/guide', asyncHandler(async (req, res) => {
  const body = req.body || {};
  // Champ piège invisible : un robot le remplit, un humain non.
  if (body.website) return res.json({ ok: true, pdf_url: PDF_PATH });

  const firstName = String(body.first_name || '').trim().slice(0, 120);
  const email = String(body.email || '').trim().toLowerCase().slice(0, 190);
  const sourcePage = String(body.source_page || '').slice(0, 190) || null;
  if (!firstName || !EMAIL_RE.test(email)) {
    return res.status(422).json({ detail: 'Prénom et email valides requis' });
  }
  if (body.consent !== true) {
    return res.status(422).json({ detail: 'Consentement requis' });
  }

  const now = new Date();
  const existing = await query('SELECT * FROM guide_leads WHERE email = ? LIMIT 1', [email]);
  let lead;
  if (existing.length) {
    lead = existing[0];
    // Déjà inscrit : on renvoie seulement le guide (au plus toutes les 10 min),
    // sans recommencer la séquence. Une nouvelle demande vaut réinscription.
    const recent = now - new Date(`${String(lead.updated_at).replace(' ', 'T')}Z`) < 10 * 60 * 1000;
    await query('UPDATE guide_leads SET first_name = ?, unsubscribed = 0, updated_at = ? WHERE id = ?', [firstName, toMysql(now), lead.id]);
    lead.first_name = firstName;
    if (!recent) await sendStep(lead, 1);
    return res.json({ ok: true, pdf_url: PDF_PATH });
  }

  lead = { id: uuidv4(), first_name: firstName, email, token: uuidv4() };
  const next = sendDateFor(2, now);
  await query(
    `INSERT INTO guide_leads (id, first_name, email, source_page, token, step, next_send_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?)`,
    [lead.id, firstName, email, sourcePage, lead.token, toMysql(next), toMysql(now), toMysql(now)]
  );

  const sent = await sendStep(lead, 1);
  if (!sent) {
    // On réessaiera l'email 1 au prochain passage du cron.
    await query('UPDATE guide_leads SET step = 0, next_send_at = ? WHERE id = ?', [toMysql(now), lead.id]);
  }

  // Petite notification à Virginie : c'est un contact intéressé.
  sendBrevoEmail({
    toEmail: config.recipientEmail,
    toName: 'Virginie Bocquelet',
    subject: `Rétroplanning téléchargé par ${firstName}`,
    htmlContent: `
      <div style="font-family: Arial, sans-serif; font-size: 15px; line-height: 1.6; color: #222;">
        <p><strong>${escapeHtml(firstName)}</strong> (${escapeHtml(email)}) vient de demander le rétroplanning de mariage${sourcePage ? ` depuis la page ${escapeHtml(sourcePage)}` : ''}.</p>
        <p>Il ou elle recevra automatiquement 3 emails de conseils sur 2 semaines, le dernier proposant l'appel découverte. La série s'arrête dès qu'une demande arrive par le formulaire de contact.</p>
      </div>`,
    replyTo: { email, name: firstName },
  }).catch(() => {});

  res.json({ ok: true, pdf_url: PDF_PATH });
}));

// ---------- désinscription ----------
async function unsubscribe(token) {
  if (!token || !/^[0-9a-f-]{36}$/i.test(token)) return false;
  const r = await query('UPDATE guide_leads SET unsubscribed = 1, next_send_at = NULL, updated_at = ? WHERE token = ?', [toMysql(new Date()), token]);
  return r.affectedRows > 0;
}

const unsubscribePage = (ok) => `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>Désinscription – Léomentia Event</title></head>
<body style="margin:0;background:#eeeaea;font-family:Arial,Helvetica,sans-serif;color:#3d211a;">
<div style="max-width:520px;margin:12vh auto;padding:40px 28px;background:#fff;border-radius:10px;text-align:center;line-height:1.6;">
<h1 style="font-family:Georgia,serif;font-weight:normal;font-size:28px;margin:0 0 16px;">${ok ? 'Vous êtes désinscrit(e)' : 'Lien invalide'}</h1>
<p>${ok ? 'Vous ne recevrez plus les conseils de Léomentia Event. Merci, et très belle préparation de mariage !' : 'Ce lien de désinscription n\'est pas valide. Écrivez-moi à contact@leomentia-event.fr et je vous retire de la liste.'}</p>
<p style="margin-top:28px;"><a href="${config.siteUrl}" style="color:#99824d;">Retour au site</a></p>
</div></body></html>`;

router.get('/guide/unsubscribe', asyncHandler(async (req, res) => {
  const ok = await unsubscribe(String(req.query.token || ''));
  res.status(ok ? 200 : 404).type('html').send(unsubscribePage(ok));
}));

// Désinscription « en un clic » déclenchée par Gmail / Outlook (List-Unsubscribe-Post).
router.post('/guide/unsubscribe', asyncHandler(async (req, res) => {
  await unsubscribe(String(req.query.token || ''));
  res.json({ ok: true });
}));

// ---------- envois programmés (appelé par la tâche cron horaire) ----------
async function sendDueGuideEmails() {
  const now = new Date();
  const due = await query(
    'SELECT * FROM guide_leads WHERE next_send_at IS NOT NULL AND next_send_at <= ? AND unsubscribed = 0 AND converted = 0 LIMIT 200',
    [toMysql(now)]
  );
  let sent = 0;
  for (const lead of due) {
    // A-t-il/elle écrit via le formulaire entre-temps ? Alors on arrête la série.
    const asked = await query('SELECT id FROM contacts WHERE LOWER(email) = ? LIMIT 1', [lead.email]);
    if (asked.length) {
      await query('UPDATE guide_leads SET converted = 1, next_send_at = NULL WHERE id = ?', [lead.id]);
      continue;
    }
    const step = lead.step + 1;
    if (!EMAILS[step]) {
      await query('UPDATE guide_leads SET next_send_at = NULL WHERE id = ?', [lead.id]);
      continue;
    }
    // On « réclame » l'envoi pour qu'un passage concurrent n'envoie jamais deux fois.
    const claim = await query('UPDATE guide_leads SET step = ? WHERE id = ? AND step = ?', [step, lead.id, lead.step]);
    if (!claim.affectedRows) continue;

    const ok = await sendStep(lead, step);
    const createdAt = new Date(`${String(lead.created_at).replace(' ', 'T')}Z`);
    if (ok) {
      const next = step < LAST_STEP ? sendDateFor(step + 1, createdAt) : null;
      // Si l'email précédent a pris du retard, on garde au moins 2 jours d'écart.
      const minNext = new Date(now.getTime() + 2 * 24 * 3600 * 1000);
      const nextAt = next ? (next < minNext ? minNext : next) : null;
      await query('UPDATE guide_leads SET attempts = 0, next_send_at = ?, updated_at = ? WHERE id = ?', [nextAt ? toMysql(nextAt) : null, toMysql(now), lead.id]);
      sent += 1;
    } else {
      const attempts = (lead.attempts || 0) + 1;
      // Échec : on revient à l'étape précédente pour réessayer au prochain passage (3 essais max).
      await query('UPDATE guide_leads SET step = ?, attempts = ?, next_send_at = ? WHERE id = ?', [
        lead.step,
        attempts,
        attempts < 3 ? toMysql(new Date(now.getTime() + 3600 * 1000)) : null,
        lead.id,
      ]);
    }
  }
  if (due.length) console.log(`Séquence rétroplanning : ${sent} email(s) envoyé(s) / ${due.length} dû(s)`);
  return sent;
}

module.exports = { router, sendDueGuideEmails };
