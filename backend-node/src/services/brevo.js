const config = require('../config');

/** Version texte d'un email HTML : un email HTML seul ressemble davantage à une newsletter. */
function htmlToText(html) {
  return String(html)
    .replace(/<a [^>]*href="([^"]*)"[^>]*>([^<]*)<\/a>/gi, (m, href, label) => (label.trim() === href ? href : `${label} (${href})`))
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|li)>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Envoie un email transactionnel via Brevo. Jusqu'à 3 tentatives (absorbe les
 * 401/5xx transitoires), comme le send_brevo_email() d'origine.
 * Retourne true en cas de succès.
 */
async function sendBrevoEmail({ toEmail, toName, subject, htmlContent, replyTo, headers }) {
  if (!(config.brevo.apiKey && config.brevo.senderEmail)) {
    console.warn('BREVO_API_KEY/BREVO_SENDER_EMAIL non configurés ; email ignoré');
    return false;
  }
  const payload = {
    sender: { email: config.brevo.senderEmail, name: config.brevo.senderName },
    to: [{ email: toEmail, name: toName }],
    subject,
    htmlContent,
    textContent: htmlToText(htmlContent),
  };
  if (replyTo) payload.replyTo = replyTo;
  if (headers) payload.headers = headers;

  let lastStatus = null;
  let lastText = '';
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const resp = await fetch(config.brevo.apiUrl, {
        method: 'POST',
        headers: {
          'api-key': config.brevo.apiKey,
          'content-type': 'application/json',
          accept: 'application/json',
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(15000),
      });
      if (resp.status === 200 || resp.status === 201) {
        console.log(`Brevo email envoyé à ${toEmail} (tentative ${attempt})`);
        return true;
      }
      lastStatus = resp.status;
      lastText = await resp.text().catch(() => '');
      console.warn(`Brevo tentative ${attempt} échouée (${resp.status}) vers ${toEmail}: ${lastText.slice(0, 160)}`);
    } catch (e) {
      lastText = String(e);
      console.warn(`Brevo tentative ${attempt} exception vers ${toEmail}: ${e}`);
    }
    if (attempt < 3) await sleep(1200);
  }
  console.error(`Échec envoi Brevo après 3 tentatives (dernier statut ${lastStatus}) vers ${toEmail}: ${lastText.slice(0, 200)}`);
  return false;
}

module.exports = { sendBrevoEmail };
