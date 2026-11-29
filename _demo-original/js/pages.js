/* About, Services and Privacy pages. Keep the text true to what the software does. */
const SITE = {
  en: {
    nav: { home: 'Home', about: 'About', services: 'Services', privacy: 'Privacy policy', back: 'Back to my space', menu: 'Main pages' },
    about: {
      title: 'About Clairsuivi',
      intro: 'Clairsuivi is a software prototype that helps customer service teams handle refund claims in an orderly way, and helps customers see where their claim stands.',
      sections: [
        ['Why we built it', 'Refund claims are often spread across emails, calls and spreadsheets. Customers wait without news, and teams struggle to see who decided what. Clairsuivi brings the claim, the decision and the history together in one place.'],
        ['What it is not', 'Clairsuivi is not a bank, a payment service or a wallet. It holds no money and makes no transfers. A refund is paid by the company concerned, to the original payment method.'],
        ['Where the project stands', 'This version is a demonstration. It runs entirely in your browser with fake data. It is not ready for real customers.']
      ],
      listTitle: 'Our principles',
      list: [['Clarity', 'Each claim shows its current step and its history.'], ['Control', 'Amounts are capped at the original payment, and a second person approves.'], ['Honesty', 'No fee is ever required to receive a refund.']]
    },
    services: {
      title: 'Services',
      intro: 'The tools a customer service team needs to receive, review and close a refund claim.',
      listTitle: 'Available in this demo',
      list: [
        ['Claim filing', 'The customer selects a transaction, a reason and an amount, then explains what happened.'],
        ['Progress tracking', 'Five clear steps, from received to refunded, with a dated history.'],
        ['Team dashboard', 'Totals, search and status filters to find the right claim.'],
        ['Two-person approval', 'The person who verifies a claim cannot approve it.'],
        ['Audit log', 'Each decision shows its date, its author and any comment.'],
        ['Two languages, three currencies', 'French and English, with amounts in XAF, EUR and USD.']
      ],
      sections: [['What a real deployment would add', 'A secure company login, a server and database, server-side checks, document upload, customer notifications, a security review and a connection to the company’s payment system.']],
      cta: 'Try the demo'
    },
    privacy: {
      title: 'Privacy policy', updated: 'Last updated: 25 November 2026',
      intro: 'This policy covers the Clairsuivi demonstration only. Please do not enter any real personal or financial information.',
      sections: [
        ['1. Information stored', 'The demo stores the claims and decisions you enter, along with your language choice. The customers and transactions shown are fictional.'],
        ['2. Where it is stored', 'This information stays in your browser’s local storage. The demo does not send it to a server.'],
        ['3. What we do not ask for', 'The demo has no user accounts and never asks for a card number, PIN, password, SMS code or identity document.'],
        ['4. Cookies and tracking', 'The demo uses no cookies, advertising or analytics tools. If it is placed on a web server, the hosting provider may keep technical logs such as IP addresses.'],
        ['5. Sharing', 'The demo does not share or sell the information you enter. Anyone using the same browser on your device may be able to see it.'],
        ['6. Retention and deletion', '“Reset demo data” on the home page replaces your entries with the sample data. To remove everything, including the language choice, clear this site’s data in your browser settings.'],
        ['7. Before any real use', 'The company operating the service must publish its own policy, reviewed by a qualified lawyer. It must state the company’s identity and contact details, why data is used and on what legal basis, how long it is kept, who receives it and what rights people have.']
      ]
    }
  },
  fr: {
    nav: { home: 'Accueil', about: 'À propos', services: 'Services', privacy: 'Politique de confidentialité', back: 'Retour à mon espace', menu: 'Pages principales' },
    about: {
      title: 'À propos de Clairsuivi',
      intro: 'Clairsuivi est un prototype de logiciel qui aide les équipes service client à traiter les demandes de remboursement avec méthode, et permet aux clients de savoir où en est leur demande.',
      sections: [
        ['Pourquoi ce projet', 'Les demandes de remboursement sont souvent dispersées entre e-mails, appels et tableurs. Les clients attendent sans nouvelles, et les équipes peinent à savoir qui a décidé quoi. Clairsuivi réunit la demande, la décision et l’historique au même endroit.'],
        ['Ce que Clairsuivi n’est pas', 'Clairsuivi n’est ni une banque, ni un service de paiement, ni un portefeuille. Il ne détient aucun argent et n’effectue aucun virement. Le remboursement est versé par l’entreprise concernée, sur le moyen de paiement d’origine.'],
        ['Où en est le projet', 'Cette version est une démonstration. Elle fonctionne entièrement dans votre navigateur, avec des données fictives. Elle n’est pas prête pour de vrais clients.']
      ],
      listTitle: 'Nos principes',
      list: [['Clarté', 'Chaque demande affiche son étape actuelle et son historique.'], ['Contrôle', 'Les montants sont plafonnés au paiement d’origine, et une deuxième personne approuve.'], ['Honnêteté', 'Aucuns frais ne sont jamais exigés pour recevoir un remboursement.']]
    },
    services: {
      title: 'Services',
      intro: 'Les outils nécessaires à une équipe service client pour recevoir, examiner et clôturer une demande de remboursement.',
      listTitle: 'Disponible dans cette démo',
      list: [
        ['Dépôt de demande', 'Le client choisit une transaction, un motif et un montant, puis explique ce qui s’est passé.'],
        ['Suivi de l’avancement', 'Cinq étapes claires, de la réception au remboursement, avec un historique daté.'],
        ['Tableau de bord', 'Totaux, recherche et filtres par statut pour trouver la bonne demande.'],
        ['Double validation', 'La personne qui vérifie une demande ne peut pas l’approuver.'],
        ['Journal d’audit', 'Chaque décision affiche sa date, son auteur et son éventuel commentaire.'],
        ['Deux langues, trois devises', 'Français et anglais, avec des montants en XAF, EUR et USD.']
      ],
      sections: [['Ce qu’ajouterait une version réelle', 'Une connexion sécurisée propre à l’entreprise, un serveur et une base de données, des contrôles côté serveur, l’envoi de documents, des notifications aux clients, un audit de sécurité et une liaison avec le système de paiement de l’entreprise.']],
      cta: 'Essayer la démo'
    },
    privacy: {
      title: 'Politique de confidentialité', updated: 'Dernière mise à jour : 25 novembre 2026',
      intro: 'Cette politique concerne uniquement la démonstration de Clairsuivi. Merci de ne saisir aucune information personnelle ou financière réelle.',
      sections: [
        ['1. Informations enregistrées', 'La démo enregistre les demandes et les décisions que vous saisissez, ainsi que votre choix de langue. Les clients et les transactions affichés sont fictifs.'],
        ['2. Lieu d’enregistrement', 'Ces informations restent dans le stockage local de votre navigateur. La démo ne les envoie à aucun serveur.'],
        ['3. Ce que nous ne demandons pas', 'La démo ne comporte aucun compte utilisateur et ne demande jamais de numéro de carte, code PIN, mot de passe, code SMS ou pièce d’identité.'],
        ['4. Cookies et suivi', 'La démo n’utilise ni cookies, ni publicité, ni outil d’analyse. Si elle est placée sur un serveur web, l’hébergeur peut conserver des journaux techniques, comme les adresses IP.'],
        ['5. Partage', 'La démo ne partage ni ne vend les informations saisies. Toute personne utilisant le même navigateur sur votre appareil peut éventuellement les voir.'],
        ['6. Conservation et suppression', '« Réinitialiser la démo », sur la page d’accueil, remplace vos saisies par les données d’exemple. Pour tout supprimer, y compris le choix de langue, effacez les données de ce site dans les réglages de votre navigateur.'],
        ['7. Avant toute utilisation réelle', 'L’entreprise qui exploite le service doit publier sa propre politique, relue par un juriste qualifié. Elle doit y indiquer son identité et ses coordonnées, les finalités et la base légale du traitement, la durée de conservation, les destinataires des données et les droits des personnes.']
      ]
    }
  }
};
const PAGE_NAMES = ['about', 'services', 'privacy'];
const pageFromHash = h => PAGE_NAMES.find(p => h === '#/' + p);

function sitePage(name) {
  const p = SITE[lang][name], n = SITE[lang].nav;
  const list = p.list ? `<h2 class="sec">${p.listTitle}</h2><ul class="cards">${p.list.map(([k, v]) => `<li class="panel"><h3>${k}</h3><p>${v}</p></li>`).join('')}</ul>` : '';
  const text = p.sections.map(([k, v]) => `<section><h2>${k}</h2><p>${v}</p></section>`).join('');
  return `${user ? `<a href="#/home">&larr; ${n.back}</a>` : ''}
    <header class="page-head"><h1>${p.title}</h1>${p.updated ? `<p class="empty">${p.updated}</p>` : ''}<p class="lead">${p.intro}</p></header>
    ${name === 'services' ? list : ''}<div class="prose">${text}</div>${name === 'about' ? list : ''}
    ${p.cta && !user ? `<p><a class="btn" href="#/">${p.cta}</a></p>` : ''}<p class="notice">${t('noFee')}</p>`;
}
function siteNav() {
  const n = SITE[lang].nav;
  const link = (to, k) => `<a href="${to}"${location.hash === to ? ' aria-current="page"' : ''}>${n[k]}</a>`;
  const pages = PAGE_NAMES.map(k => link('#/' + k, k));
  const top = document.getElementById('site-nav'), foot = document.getElementById('foot-nav');
  top.setAttribute('aria-label', n.menu);
  foot.setAttribute('aria-label', n.menu);
  top.innerHTML = (user ? link('#/home', 'back') : link('#/', 'home')) + pages.slice(0, 2).join('');
  foot.innerHTML = pages.join('');
  const name = pageFromHash(location.hash);
  document.title = t('demoTag') + ' - Clairsuivi' + (name ? ' - ' + SITE[lang][name].title : '');
}
