/* About, Services and Privacy pages. Keep the text true to what the software does. */
const SITE = {
  en: {
    nav: { home: 'Home', refund: 'How refunds work', about: 'About', services: 'Services', privacy: 'Privacy policy', back: 'Back to my space', menu: 'Main pages' },
    refund: {
      title: 'How a refund works',
      intro: 'A refund follows a few simple steps. Knowing them helps you follow your claim and recognise fraud attempts.',
      listTitle: 'The 4 stages of a claim',
      list: [
        ['1. Pending', 'Your claim has been received. It is waiting to be picked up by the claims team.'],
        ['2. In progress', 'A team member is examining your claim and the payment it concerns.'],
        ['3. Verification', 'The claim has been checked and the refund amount is fixed. It can never be more than what you paid.'],
        ['4. Refunded', 'A second person confirms that the company has sent the refund to your original payment method: card, bank account or mobile money.']
      ],
      sections: [
        ['Who does what', 'You report the problem. The company that took your payment examines the claim and decides. The refund is sent by the company’s payment system to the same card, account or mobile money number you paid with. Monetra only records the claim and its progress: it never holds or moves money.'],
        ['How long it takes', 'It depends on the company and the payment method. Once the refund is sent, banks and mobile money operators usually need a few working days before it appears on your account.'],
        ['How to check that you were refunded', 'Look at your own bank statement, card account or mobile money history. That is the only proof that the money arrived. No website or message can replace it.'],
        ['What a real company or bank never does', 'It never asks you to pay a fee, a tax or an “unlock” amount to receive a refund. It never asks for your PIN, password or SMS code. It never shows you “recovered” money on another website and asks you to pay to release it. If this happens, stop all contact: it is a scam.'],
        ['If you are a victim of fraud', 'Contact your bank or mobile money operator directly, using the number on your card or in their official app, and report it to the police or gendarmerie. In France you can also use the official site masecurite.interieur.gouv.fr.']
      ],
      cta: 'Track my claim'
    },
    about: {
      title: 'About Monetra',
      intro: 'Monetra is software that helps customer service teams handle refund claims in an orderly way, and helps customers see where their claim stands.',
      sections: [
        ['Why we built it', 'Refund claims are often spread across emails, calls and spreadsheets. Customers wait without news, and teams struggle to see who decided what. Monetra brings the claim, the decision and the history together in one place.'],
        ['What it is not', 'Monetra is not a bank, a payment service or a wallet. It holds no money and makes no transfers. A refund is paid by the company concerned, to the original payment method.'],
        ['Who runs this service', 'Each company runs its own copy of Monetra for its own customers. The company named at the bottom of this page decides the claims and pays the refunds.']
      ],
      listTitle: 'Our principles',
      list: [['Clarity', 'Each claim shows its current step and its history.'], ['Control', 'Amounts are capped at the original payment, and a second person approves.'], ['Honesty', 'No fee is ever required to receive a refund.']]
    },
    services: {
      title: 'Services',
      intro: 'The tools a customer service team needs to receive, review and close a refund claim.',
      listTitle: 'Features',
      list: [
        ['Claim filing', 'The customer selects a transaction, a reason and an amount, then explains what happened.'],
        ['Progress tracking', 'Five clear steps, from received to refunded, with a dated history.'],
        ['Team dashboard', 'Totals, search and status filters to find the right claim.'],
        ['Two-person approval', 'The person who verifies a claim cannot approve it.'],
        ['Audit log', 'Each decision shows its date, its author and any comment.'],
        ['Secure accounts', 'Personal sign-in for customers, the claims team and administrators, each seeing only what their role allows.'],
        ['Two languages, two currencies', 'French and English, with amounts in CFA francs (XAF) or euros (EUR), as chosen by the administrator.']
      ],
      sections: [['Payments and refunds', 'Transactions are imported from the company’s payment records. Monetra records the decision; the refund itself is sent by the company’s payment system, to the original payment method.']],
      cta: 'Sign in'
    },
    privacy: {
      title: 'Privacy policy', updated: 'Template: the operating company must complete it and have it reviewed before use.',
      intro: 'This page explains what Monetra stores when you use it. The company named at the bottom of this page operates this service and is responsible for your data.',
      sections: [
        ['1. Information stored', 'Your name, email address and a scrambled (hashed) form of your password; the transactions the company imported for you; the claims you file, with their details and amounts; and every decision taken, with its date and author.'],
        ['2. Why', 'To let you file and follow refund claims, to let the company decide them, and to keep a record of who decided what.'],
        ['3. What we never ask for', 'Monetra never asks for a card number, PIN, SMS code or a fee. Company staff will never ask for your password.'],
        ['4. Cookies', 'One cookie keeps you signed in. It is deleted when you sign out or after 12 hours. Your language choice is kept in your browser. There is no advertising or tracking.'],
        ['5. Who can see it', 'You see your own claims. The company’s claims team and administrators see all claims. The data is not sold.'],
        ['6. Your rights', 'To see, correct or delete your data, contact the company using the contact shown at the bottom of this page.'],
        ['7. For the operating company', 'Before real use, replace this template with your own policy reviewed by a qualified lawyer: your identity and contact details, legal basis, retention period, recipients, and the rights that apply in your country.']
      ]
    }
  },
  fr: {
    nav: { home: 'Accueil', refund: 'Comment ça marche', about: 'À propos', services: 'Services', privacy: 'Politique de confidentialité', back: 'Retour à mon espace', menu: 'Pages principales' },
    refund: {
      title: 'Comment fonctionne un remboursement',
      intro: 'Un remboursement suit quelques étapes simples. Les connaître vous aide à suivre votre demande et à reconnaître les tentatives de fraude.',
      listTitle: 'Les 4 étapes d’une demande',
      list: [
        ['1. En attente', 'Votre demande a été reçue. Elle attend d’être prise en charge par l’équipe réclamations.'],
        ['2. En cours', 'Un membre de l’équipe examine votre demande et le paiement concerné.'],
        ['3. Vérification', 'La demande a été vérifiée et le montant du remboursement est fixé. Il ne peut jamais dépasser ce que vous avez payé.'],
        ['4. Remboursée', 'Une deuxième personne confirme que l’entreprise a envoyé le remboursement sur votre moyen de paiement d’origine : carte, compte bancaire ou mobile money.']
      ],
      sections: [
        ['Qui fait quoi', 'Vous signalez le problème. L’entreprise qui a reçu votre paiement examine la demande et décide. Le remboursement est envoyé par le système de paiement de l’entreprise sur la carte, le compte ou le numéro mobile money utilisé pour payer. Monetra enregistre seulement la demande et son avancement : il ne détient et ne déplace jamais d’argent.'],
        ['Combien de temps', 'Cela dépend de l’entreprise et du moyen de paiement. Une fois le remboursement envoyé, les banques et opérateurs mobile money ont généralement besoin de quelques jours ouvrés avant qu’il apparaisse sur votre compte.'],
        ['Comment vérifier que vous avez été remboursé', 'Regardez votre propre relevé bancaire, votre compte carte ou l’historique de votre mobile money. C’est la seule preuve que l’argent est arrivé. Aucun site ni message ne peut la remplacer.'],
        ['Ce qu’une vraie entreprise ou banque ne fait jamais', 'Elle ne vous demande jamais de payer des frais, une taxe ou un montant de « déblocage » pour recevoir un remboursement. Elle ne demande jamais votre code PIN, votre mot de passe ou un code SMS. Elle ne vous montre jamais de l’argent « récupéré » sur un autre site en vous demandant de payer pour le libérer. Si cela arrive, coupez tout contact : c’est une arnaque.'],
        ['Si vous êtes victime de fraude', 'Contactez directement votre banque ou votre opérateur mobile money, avec le numéro inscrit sur votre carte ou dans leur application officielle, et portez plainte auprès de la police ou de la gendarmerie. En France, vous pouvez aussi utiliser le site officiel masecurite.interieur.gouv.fr.']
      ],
      cta: 'Suivre ma demande'
    },
    about: {
      title: 'À propos de Monetra',
      intro: 'Monetra est un logiciel qui aide les équipes service client à traiter les demandes de remboursement avec méthode, et permet aux clients de savoir où en est leur demande.',
      sections: [
        ['Pourquoi ce projet', 'Les demandes de remboursement sont souvent dispersées entre e-mails, appels et tableurs. Les clients attendent sans nouvelles, et les équipes peinent à savoir qui a décidé quoi. Monetra réunit la demande, la décision et l’historique au même endroit.'],
        ['Ce que Monetra n’est pas', 'Monetra n’est ni une banque, ni un service de paiement, ni un portefeuille. Il ne détient aucun argent et n’effectue aucun virement. Le remboursement est versé par l’entreprise concernée, sur le moyen de paiement d’origine.'],
        ['Qui exploite ce service', 'Chaque entreprise exploite sa propre copie de Monetra pour ses propres clients. L’entreprise indiquée en bas de cette page décide des demandes et verse les remboursements.']
      ],
      listTitle: 'Nos principes',
      list: [['Clarté', 'Chaque demande affiche son étape actuelle et son historique.'], ['Contrôle', 'Les montants sont plafonnés au paiement d’origine, et une deuxième personne approuve.'], ['Honnêteté', 'Aucuns frais ne sont jamais exigés pour recevoir un remboursement.']]
    },
    services: {
      title: 'Services',
      intro: 'Les outils nécessaires à une équipe service client pour recevoir, examiner et clôturer une demande de remboursement.',
      listTitle: 'Fonctionnalités',
      list: [
        ['Dépôt de demande', 'Le client choisit une transaction, un motif et un montant, puis explique ce qui s’est passé.'],
        ['Suivi de l’avancement', 'Cinq étapes claires, de la réception au remboursement, avec un historique daté.'],
        ['Tableau de bord', 'Totaux, recherche et filtres par statut pour trouver la bonne demande.'],
        ['Double validation', 'La personne qui vérifie une demande ne peut pas l’approuver.'],
        ['Journal d’audit', 'Chaque décision affiche sa date, son auteur et son éventuel commentaire.'],
        ['Comptes sécurisés', 'Connexion personnelle pour les clients, l’équipe et les administrateurs, chacun ne voyant que ce que son rôle permet.'],
        ['Deux langues, deux devises', 'Français et anglais, avec des montants en francs CFA (XAF) ou en euros (EUR), selon le choix de l’administrateur.']
      ],
      sections: [['Paiements et remboursements', 'Les transactions sont importées depuis les registres de paiement de l’entreprise. Monetra enregistre la décision ; le remboursement lui-même est envoyé par le système de paiement de l’entreprise, sur le moyen de paiement d’origine.']],
      cta: 'Se connecter'
    },
    privacy: {
      title: 'Politique de confidentialité', updated: 'Modèle : l’entreprise exploitante doit le compléter et le faire relire avant utilisation.',
      intro: 'Cette page explique ce que Monetra enregistre lorsque vous l’utilisez. L’entreprise indiquée en bas de cette page exploite ce service et est responsable de vos données.',
      sections: [
        ['1. Informations enregistrées', 'Votre nom, votre adresse e-mail et une forme brouillée (hachée) de votre mot de passe ; les transactions importées pour vous par l’entreprise ; vos demandes, avec leurs détails et montants ; et chaque décision prise, avec sa date et son auteur.'],
        ['2. Pourquoi', 'Pour vous permettre de déposer et suivre vos demandes de remboursement, permettre à l’entreprise de les décider, et garder une trace de qui a décidé quoi.'],
        ['3. Ce que nous ne demandons jamais', 'Monetra ne demande jamais de numéro de carte, de code PIN, de code SMS ni de frais. Le personnel ne vous demandera jamais votre mot de passe.'],
        ['4. Cookies', 'Un cookie vous garde connecté. Il est supprimé à la déconnexion ou après 12 heures. Votre choix de langue reste dans votre navigateur. Aucune publicité ni aucun suivi.'],
        ['5. Qui peut les voir', 'Vous voyez vos propres demandes. L’équipe réclamations et les administrateurs de l’entreprise voient toutes les demandes. Les données ne sont pas vendues.'],
        ['6. Vos droits', 'Pour consulter, corriger ou supprimer vos données, contactez l’entreprise via le contact indiqué en bas de cette page.'],
        ['7. Pour l’entreprise exploitante', 'Avant toute utilisation réelle, remplacez ce modèle par votre propre politique relue par un juriste qualifié : identité et coordonnées, base légale, durée de conservation, destinataires et droits applicables dans votre pays.']
      ]
    }
  }
};
const PAGE_NAMES = ['refund', 'about', 'services', 'privacy'];
const pageFromHash = h => PAGE_NAMES.find(p => h === '#/' + p);

function sitePage(name) {
  const p = SITE[lang][name], n = SITE[lang].nav;
  const list = p.list ? `<h2 class="sec">${p.listTitle}</h2><ul class="cards">${p.list.map(([k, v]) => `<li class="panel"><h3>${k}</h3><p>${v}</p></li>`).join('')}</ul>` : '';
  const text = p.sections.map(([k, v]) => `<section><h2>${k}</h2><p>${v}</p></section>`).join('');
  return `${me ? `<a href="#/home">&larr; ${n.back}</a>` : ''}
    <header class="page-head"><h1>${p.title}</h1>${p.updated ? `<p class="empty">${p.updated}</p>` : ''}<p class="lead">${p.intro}</p></header>
    ${name === 'services' || name === 'refund' ? list : ''}<div class="prose">${text}</div>${name === 'about' ? list : ''}
    ${p.cta && !me ? `<p><a class="btn" href="${name === 'refund' ? '#/" data-tab-link="track' : '#/login'}">${p.cta}</a></p>` : ''}<p class="notice">${t('noFee')}</p>`;
}
function siteNav() {
  const n = SITE[lang].nav;
  const link = (to, k) => `<a href="${to}"${location.hash === to ? ' aria-current="page"' : ''}>${n[k]}</a>`;
  const pages = PAGE_NAMES.map(k => link('#/' + k, k));
  const top = document.getElementById('site-nav'), foot = document.getElementById('foot-nav');
  top.setAttribute('aria-label', n.menu);
  foot.setAttribute('aria-label', n.menu);
  /* Signed out: a "Sign in" button at the end of the menu opens the sign-in page. */
  const cta = me ? '' : `<a class="nav-cta" href="#/login"${location.hash === '#/login' ? ' aria-current="page"' : ''}>${t('signIn')}</a>`;
  top.innerHTML = (me ? link('#/home', 'back') : link('#/', 'home')) + pages.slice(0, 3).join('') + cta;
  foot.innerHTML = pages.join('');
  const name = pageFromHash(location.hash);
  const auth = location.hash === '#/login' ? t('signIn') : location.hash === '#/admin' ? t('adminTag') : '';
  document.title = 'Monetra' + (name ? ' - ' + SITE[lang][name].title : auth ? ' - ' + auth : '');
}
