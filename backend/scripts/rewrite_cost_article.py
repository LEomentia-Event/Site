"""One-off: rewrites /blog/cout-wedding-planner (long-form, prices aligned with the Services page)."""
import os
import asyncio
from datetime import datetime, timezone
from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient

load_dotenv(os.path.join(os.path.dirname(__file__), '..', '.env'))

CONTENT = """
<div class="key-takeaways"><p><strong>En bref</strong></p>
<p>Chez Léomentia Event, wedding planner près de Valenciennes, les accompagnements démarrent à partir de 1 200 €, avec la formule coordination jour J. L'organisation partielle &amp; scénographie, l'organisation complète et l'accompagnement sur mesure font l'objet d'un devis personnalisé. Le tarif final dépend du périmètre de votre projet, et l'appel découverte est gratuit.</p></div>

<p>« Combien coûte un wedding planner ? » est souvent la toute première question que se posent les futurs mariés. Et c'est bien normal : le mariage représente un budget important, et chaque poste de dépense mérite d'être compris. Dans cet article, je vous explique concrètement ce que recouvrent mes trois formules principales, ce qui fait varier le prix et comment se déroulent les paiements, pour que vous puissiez décider en toute sérénité.</p>

<h2>Combien coûte un wedding planner dans les Hauts-de-France ?</h2>
<p>Le prix d'un wedding planner dépend avant tout du niveau d'accompagnement dont vous avez besoin. Confier l'intégralité de l'organisation n'a évidemment pas le même coût qu'une prise en main quelques mois avant le mariage pour coordonner la journée. Voici comment sont construits les tarifs de mes formules :</p>
<ul>
<li><strong>Coordination jour J :</strong> à partir de 1 200 €</li>
<li><strong>Organisation partielle &amp; scénographie :</strong> sur devis</li>
<li><strong>Organisation complète :</strong> sur devis</li>
<li><strong>Accompagnement sur mesure :</strong> sur devis</li>
</ul>
<p>Ces montants correspondent à mes honoraires de wedding planner. Ils ne comprennent pas le prix de vos prestataires (lieu, traiteur, photographe, fleuriste…), que vous réglez directement auprès d'eux.</p>

<h2>Tableau comparatif des 3 formules</h2>
<div class="table-scroll"><table>
<thead><tr><th>Formule</th><th>Prix</th><th>Ce qui est inclus</th><th>Pour qui ?</th></tr></thead>
<tbody>
<tr><td><strong>Organisation complète</strong></td><td>Sur devis</td><td>Recherche et sélection des prestataires, négociation des contrats, gestion du budget, rétroplanning détaillé, conception de la décoration et de la scénographie, suivi régulier, installation et coordination le jour J, présence de 8 h au dernier invité.</td><td>Les couples qui veulent confier toute l'organisation et se libérer de la charge mentale.</td></tr>
<tr><td><strong>Organisation partielle &amp; scénographie</strong></td><td>Sur devis</td><td>Organisation de la journée avec les prestataires que vous avez déjà choisis, co-construction de toute la décoration et de la scénographie, coordination avec vos prestataires, planning détaillé et coordination le jour J.</td><td>Les couples qui ont déjà réservé une partie de leurs prestataires et souhaitent un vrai projet déco.</td></tr>
<tr><td><strong>Coordination jour J</strong></td><td>À partir de 1 200 €</td><td>Prise en main idéalement 6 mois avant, rencontre avec vos prestataires, planning minute par minute, répétition si souhaitée, coordination complète et gestion des imprévus le jour J.</td><td>Les couples qui ont tout organisé et veulent profiter pleinement de leur journée.</td></tr>
</tbody>
</table></div>
<p><em>Faites glisser le tableau sur mobile pour voir toutes les colonnes.</em></p>

<h2>L'organisation complète : la tranquillité absolue</h2>
<p>C'est la formule la plus complète : je vous accompagne de la première idée jusqu'au départ du dernier invité. Je recherche et sélectionne les prestataires qui correspondent à votre vision et à votre budget, je négocie les contrats, je construis le rétroplanning et je conçois la décoration et la scénographie de votre mariage.</p>
<p>Un point important : en organisation complète, je ne limite pas le nombre de prestataires. Que je recherche pour vous 5, 10 ou 15 prestataires, mon prix reste le même. Vous n'avez donc pas à vous restreindre pour maîtriser mes honoraires.</p>

<h2>L'organisation partielle &amp; scénographie : un projet déjà lancé, sublimé</h2>
<p>Vous avez déjà réservé votre lieu, votre traiteur ou votre photographe ? L'organisation partielle est faite pour vous. J'organise votre journée de mariage avec les prestataires que vous avez sélectionnés, et je co-construis avec vous l'intégralité du projet de décoration et de scénographie. Je fais le point sur ce qui est déjà en place, je vous conseille pour les prestataires restants et je coordonne l'ensemble jusqu'au jour J.</p>

<h2>La coordination jour J : profiter pleinement de votre mariage</h2>
<p>Vous avez tout organisé vous-mêmes, mais vous ne voulez pas passer votre journée à gérer les horaires, les livraisons et les imprévus ? Je prends le relais idéalement 6 mois avant le mariage : je rencontre vos prestataires, je construis le planning minute par minute et je deviens leur point de contact unique. Le jour J, je coordonne tout pour que vous soyez, enfin, les invités d'honneur de votre propre mariage.</p>

<h2>Quels facteurs font varier le prix d'un wedding planner ?</h2>
<p>Le tarif de départ de 1 200 € est un point de départ, et les autres formules sont chiffrées sur mesure. Le devis final est construit à partir de votre projet réel. Plusieurs éléments entrent en compte :</p>
<h3>Le nombre d'invités</h3>
<p>Un mariage intime de quelques dizaines de personnes et une grande réception ne demandent pas le même travail de coordination : plan de table, gestion des arrivées, timing du service, installation de la décoration… Plus le nombre d'invités est important, plus la logistique s'étoffe le jour J.</p>
<h3>Le lieu et la distance</h3>
<p>Le lieu de réception influence l'installation, l'accès des prestataires et parfois le nombre d'heures sur place. Je me déplace sans frais dans un rayon de 50 km autour de Valenciennes. Au-delà, dans le Nord, le Pas-de-Calais ou l'Aisne, les frais de déplacement sont établis sur devis.</p>
<h3>Le périmètre de l'accompagnement</h3>
<p>Une scénographie très élaborée, plusieurs temps forts sur différents lieux (cérémonie laïque, vin d'honneur, soirée, brunch du lendemain) ou des options comme la papeterie sur mesure ou la désinstallation de la décoration font évoluer le devis. Tout est détaillé à l'avance : vous savez exactement ce que vous payez.</p>

<h2>Comment se passe le paiement ?</h2>
<p>Pour toutes les formules, le règlement se fait en trois échéances :</p>
<ul>
<li><strong>30 %</strong> à la signature du contrat ;</li>
<li><strong>30 %</strong> à mi-parcours ;</li>
<li><strong>le solde</strong> 7 jours avant le jour J.</li>
</ul>
<p>Cet étalement permet de lisser l'investissement sur toute la durée de la préparation.</p>

<h2>Un wedding planner, une dépense ou un investissement ?</h2>
<p>Au-delà du temps que vous gagnez, faire appel à une wedding planner, c'est bénéficier d'un regard professionnel sur votre budget, d'une connaissance des prestataires de la région et d'une organisation qui limite les oublis et les mauvaises surprises. C'est surtout la possibilité de vivre les mois de préparation, puis la journée elle-même, avec beaucoup plus de sérénité.</p>
<p>Le plus simple pour connaître le coût exact de votre projet reste d'en parler ensemble. L'appel découverte est gratuit et sans engagement : il dure 30 à 45 minutes et permet de cadrer votre besoin avant de recevoir un devis personnalisé. <a href="/contact">Contactez-moi</a> ou découvrez le détail de <a href="/services">mes accompagnements</a>.</p>
"""

FAQ = [
    {
        "question": "À quelle formule correspond le tarif « à partir de 1 200 € » ?",
        "answer": "Le tarif de 1 200 € correspond à la coordination jour J, ma formule d'entrée. L'organisation partielle & scénographie, l'organisation complète et l'accompagnement sur mesure font l'objet d'un devis personnalisé après l'appel découverte.",
    },
    {
        "question": "Le prix des prestataires est-il compris dans le tarif ?",
        "answer": "Non. Mes tarifs correspondent à mes honoraires de wedding planner. Le lieu, le traiteur, le photographe ou le fleuriste sont réglés directement auprès de chaque prestataire.",
    },
    {
        "question": "Comment se règlent les honoraires ?",
        "answer": "En trois échéances : 30 % à la signature, 30 % à mi-parcours et le solde 7 jours avant le jour J.",
    },
]


async def main():
    db = AsyncIOMotorClient(os.environ['MONGO_URL'])[os.environ['DB_NAME']]
    res = await db.blog_posts.update_one(
        {"slug": "cout-wedding-planner"},
        {"$set": {
            "title": "Combien coûte un wedding planner ? Tarifs et formules dans les Hauts-de-France",
            "excerpt": "Accompagnements à partir de 1 200 € (coordination jour J) : ce que comprend chaque formule, ce qui fait varier le prix et les échéances de paiement.",
            "meta_description": "Prix d'un wedding planner près de Valenciennes : accompagnements à partir de 1 200 € (coordination jour J), formules, facteurs de prix et échéances de paiement.",
            "focus_keyword": "combien coûte un wedding planner",
            "content": CONTENT.strip(),
            "faq": FAQ,
            "read_time": "7 min",
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }},
    )
    print("updated", res.modified_count, "words", len(CONTENT.split()))


asyncio.run(main())
