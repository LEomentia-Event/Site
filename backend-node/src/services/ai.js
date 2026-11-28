const config = require('../config');

// Remplace la lib propriétaire `emergentintegrations` (disponible uniquement
// sur la plateforme Emergent) par un appel direct à l'API Anthropic, avec le
// même modèle (Claude) et le même prompt système que la version d'origine.

const SYSTEM_PROMPT = `Tu es la plume de Virginie, Wedding Planner & Designer chez Léomentia Event (Hauts-de-France : Valenciennes, Lille, Nord). Tu écris des articles de blog en français, chaleureux, élégants et experts, optimisés SEO (Google) et GEO (moteurs de réponse IA : ChatGPT, Perplexity, Google AI Overviews).

Règles de rédaction :
- 1200 à 1700 mots, tutoiement interdit : vouvoiement des futurs mariés.
- Le premier paragraphe répond directement et clairement à la question principale (réponse citable en 2-3 phrases).
- Structure claire : sous-titres <h2> formulés comme les questions que les couples tapent sur Google, <h3> si utile, listes à puces ou numérotées, paragraphes courts.
- Ajoute un encadré « En bref » au début : <div class="key-takeaways"><p><strong>En bref</strong></p><ul>…3 à 5 points…</ul></div>
- Intègre naturellement le mot-clé principal et ses variantes, ainsi que l'ancrage local (Hauts-de-France, Nord, Valenciennes) sans bourrage.
- Mets en avant l'expertise de Léomentia Event (« en tant que wedding planner, je… ») avec des conseils concrets et actionnables.
- N'invente AUCUN chiffre, prix, statistique, nom de prestataire, de lieu ou de client.
- Ne mentionne jamais de nom de famille.
- Inclus 2 ou 3 liens internes pertinents en HTML : <a href="/services">nos prestations</a>, <a href="/galerie">la galerie</a>, <a href="/contact">contact</a>, ou un des articles existants fournis.
- Termine par une conclusion avec un appel à l'action doux vers l'appel découverte gratuit.
- HTML autorisé dans "content" uniquement : h2, h3, p, ul, ol, li, strong, em, a, blockquote, div.key-takeaways. Pas de h1, pas de FAQ dans le content.

Réponds UNIQUEMENT avec un objet JSON valide, sans texte autour, au format :
{"title": "titre H1 accrocheur (max 65 caractères, mot-clé au début)", "meta_description": "150-160 caractères", "excerpt": "résumé de 1-2 phrases pour la liste du blog", "category": "une catégorie courte (ex : Organisation, Décoration, Réception, Inspiration)", "focus_keyword": "mot-clé principal", "content": "<p>…HTML…</p>", "faq": [{"question": "…?", "answer": "réponse autonome de 2-4 phrases"}]}
La FAQ contient 4 à 6 questions réellement posées par les futurs mariés.`;

const HOTSPOTS = {
  lieu: 'Recherche & négociation du lieu',
  floral: 'Scénographie florale sur-mesure',
  table: 'Art de la table & décoration',
  coordination: 'Coordination des prestataires',
};

/**
 * Appelle l'API Anthropic (Messages) et renvoie le texte brut de la réponse.
 * Pas de streaming côté serveur : le job est consulté par polling (GET /api/admin/jobs/:id),
 * comme dans la version d'origine (le résultat n'était de toute façon affiché
 * qu'une fois complet).
 */
async function callAnthropic(userPrompt) {
  if (!config.ai.anthropicApiKey) {
    throw new Error('ANTHROPIC_API_KEY manquante — configurez la génération IA côté .env');
  }
  const resp = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': config.ai.anthropicApiKey,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: config.ai.model,
      // Article de 1200-1700 mots en HTML + FAQ en JSON : 4096 jetons pouvaient
      // couper la réponse (JSON invalide → génération en erreur).
      max_tokens: 12000,
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: userPrompt }],
    }),
    signal: AbortSignal.timeout(300000), // la rédaction complète peut dépasser 2 min
  });
  if (!resp.ok) {
    const text = await resp.text().catch(() => '');
    throw new Error(`Anthropic API error ${resp.status}: ${text.slice(0, 300)}`);
  }
  const data = await resp.json();
  if (data.stop_reason === 'max_tokens') {
    throw new Error("L'article généré était trop long et a été coupé : relancez la génération.");
  }
  const text = (data.content || []).map((b) => b.text || '').join('');
  return text;
}

module.exports = { HOTSPOTS, callAnthropic };
