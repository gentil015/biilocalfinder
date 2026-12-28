import type { LegalText } from '../legal-text';

const text: LegalText = {
  title: 'Conditions générales',
  intro: 'Voici les règles pour utiliser BII LocalFinder, sur le site et dans l’application. Elles sont écrites avec des mots simples. Lisez-les avant de créer un compte.',
  version: 'Version',
  updated: 'Dernière mise à jour',
  date: '28 décembre 2026',
  contents: 'Sur cette page',
  language: 'Lire en',
  write: 'Nous écrire',
  sections: [
    { id: 'who', title: 'Qui nous sommes', text: 'BII LocalFinder est géré par BII Technologies à Kigali, au Rwanda. Il aide à trouver quelqu’un pour un travail, à demander des prix, à réserver et à donner un avis. Vous pouvez nous joindre à {email} ou au {phone}.' },
    { id: 'agree', title: 'Accepter ces règles', text: 'Tout le monde peut regarder, et nous demander de trouver quelqu’un, sans compte. Pour demander un prix à un prestataire, réserver ou proposer des services, il faut un compte. Vous acceptez ces règles en le créant. Si vous n’êtes pas d’accord, ne créez pas de compte.' },
    {
      id: 'account',
      title: 'Votre compte',
      items: [
        'Vous devez avoir 18 ans ou plus.',
        'Donnez votre vrai nom et un numéro de téléphone ou un e-mail qui est à vous. Gardez-les à jour.',
        'Gardez votre mot de passe et vos codes secrets. Notre équipe ne les demande jamais.',
        'Si quelqu’un a utilisé votre compte, changez votre mot de passe et prévenez-nous à {email} ou au {phone}.',
        'Ne vous faites pas passer pour quelqu’un d’autre et ne créez pas un nouveau compte pour contourner un blocage.',
        'Vous êtes responsable de ce qui est fait avec votre compte, sauf si la loi dit autre chose.',
      ],
    },
    { id: 'independent', title: 'Les prestataires sont indépendants', text: 'Les prestataires sont des personnes et des entreprises indépendantes. Ils ne sont ni nos employés, ni nos agents, ni nos associés. L’accord sur un travail est entre le client et le prestataire. Nous n’en faisons pas partie.' },
    {
      id: 'clients',
      title: 'Si vous êtes client',
      items: [
        'Ne demandez que des travaux dont vous avez vraiment besoin, et décrivez bien le travail, le lieu et le moment.',
        'Avant d’accepter un prix, vérifiez ce qui est compris, ce qui ne l’est pas, et le jour.',
        'Donnez au prestataire un accès sûr au lieu et payez ce qui a été convenu.',
        'Si vous ne pouvez pas être là, prévenez le prestataire le plus tôt possible.',
      ],
    },
    {
      id: 'providers',
      title: 'Si vous êtes prestataire',
      items: [
        'Ne proposez que des travaux que vous savez vraiment faire, avec de vrais prix, photos et lieux.',
        'Dites clairement dans votre prix ce qui est compris et ce qui coûte en plus.',
        'Venez à l’heure convenue et travaillez bien et en sécurité.',
        'Vous devez avoir les permis, l’assurance et les papiers fiscaux que la loi demande pour votre travail. Pour certains travaux, comme l’électricité, nous vous demandons de nous envoyer le permis.',
        'Certaines pages de prestataires ne sont visibles qu’après l’accord de notre équipe.',
      ],
    },
    { id: 'checks', title: 'Ce que veut dire « Vérifié »', text: 'Notre équipe peut contrôler les documents envoyés par un prestataire, comme une pièce d’identité, un document d’entreprise ou un permis. « Vérifié » veut dire que nous avons contrôlé un tel document à un moment donné. Ce n’est pas une promesse que le travail sera bon ou sûr. Nous pouvons retirer cette marque, et elle peut expirer. Gardez toujours votre propre jugement.' },
    {
      id: 'booking',
      title: 'Comment marche une réservation',
      items: [
        'Demander un prix est gratuit, et ce n’est pas une réservation.',
        'Le prestataire envoie un prix. Quand le client l’accepte, il y a une réservation.',
        'Chacun peut annuler dans l’application ou sur le site avant le début du travail.',
        'Pour changer le jour, le travail ou le prix, mettez-vous d’accord dans la messagerie, pour que vous l’ayez tous les deux par écrit.',
      ],
    },
    {
      id: 'money',
      title: 'L’argent',
      items: [
        'Les clients paient directement les prestataires. Nous ne prenons pas, ne gardons pas et ne transmettons pas cet argent, et nous n’en prenons aucune part.',
        'Avant le début du travail, convenez du prix, de quand et comment payer, et de ce que devient un acompte si quelqu’un annule.',
        'Comme cet argent ne passe pas par nous, nous ne pouvons pas le rembourser. Nous pouvons vous aider à vous parler (voir « Quand quelque chose ne va pas »).',
        'Les prestataires peuvent utiliser BII LocalFinder gratuitement et choisir une formule payante. Vous voyez le prix et ce que vous obtenez avant de choisir. Si vous payez en ligne, une société de paiement encaisse le paiement.',
        'Vous pouvez annuler une formule à tout moment dans ses réglages. Si vous pensez qu’un paiement de formule est faux, écrivez à {email} et nous le vérifions.',
      ],
    },
    {
      id: 'not-allowed',
      title: 'Ce qui est interdit',
      items: [
        'La triche, les faux papiers, les faux comptes, les fausses photos de travaux ou les fausses demandes.',
        'Les menaces, les insultes, la haine, le harcèlement sexuel ou la violence.',
        'Demander ou proposer quelque chose de contraire à la loi.',
        'Acheter des avis, en écrire de faux ou faire pression pour en avoir un bon.',
        'Envoyer de la publicité à des personnes qui ne l’ont pas demandée, ou utiliser le numéro ou l’adresse de quelqu’un pour autre chose.',
        'Pirater la plateforme, la perturber ou copier ses données avec des robots.',
      ],
    },
    { id: 'reviews', title: 'Les avis', text: 'Seul un client dont la réservation est terminée peut écrire un avis, une fois par réservation et dans les 60 jours. Écrivez ce qui s’est vraiment passé. Ne mettez ni détails privés ni insultes. Tout le monde peut signaler un avis. Nous pouvons cacher un avis contraire à ces règles. Un avis est l’opinion de la personne qui l’a écrit, pas la nôtre.' },
    { id: 'content', title: 'Vos photos et vos textes', text: 'Ce que vous mettez ici reste à vous. Vous nous permettez, gratuitement, de le conserver, de le montrer et d’en changer la taille ou la langue pour faire marcher la plateforme, et de montrer les pages publiques et les photos de travaux quand nous présentons BII LocalFinder. Quand vous supprimez quelque chose, nous arrêtons de le montrer. Ne mettez que des photos et des textes que vous avez le droit d’utiliser. Notre nom, notre logo, notre design et nos logiciels sont à nous. Ne les copiez pas.' },
    { id: 'ai', title: 'L’assistant IA', text: 'L’assistant IA peut se tromper. Vérifiez les prix, les dates et les noms avant d’accepter quelque chose. Il ne peut pas réserver sans votre accord. La politique de confidentialité dit où vont vos mots.' },
    {
      id: 'problems',
      title: 'Quand quelque chose ne va pas',
      items: [
        'Parlez d’abord à l’autre personne, si possible dans la messagerie.',
        'Si cela ne suffit pas, ouvrez un litige sur la réservation. Notre équipe lit les deux côtés et regarde les preuves. Nous pouvons proposer une solution et agir sur les comptes, mais nous ne sommes pas un tribunal.',
        'Vous pouvez signaler une personne ou une page à tout moment. Si quelqu’un est en danger, appelez d’abord la police.',
        'Vous pouvez toujours aller devant un tribunal ou une autre autorité.',
      ],
    },
    { id: 'blocking', title: 'Quand nous limitons ou fermons un compte', text: 'Si quelqu’un ne respecte pas ces règles, triche ou met des personnes en danger, nous pouvons cacher une page, arrêter les réservations ou fermer le compte, pour un temps ou pour toujours. Nous regardons la gravité et les preuves. Si vous pensez que nous nous sommes trompés, écrivez à {email} ou appelez le {phone}, et une personne regardera de nouveau. Vous pouvez supprimer votre compte à tout moment dans « Confidentialité et données ».' },
    { id: 'responsibility', title: 'Ce dont nous sommes responsables', text: 'Nous travaillons pour que la plateforme marche et soit sûre, mais nous ne pouvons pas promettre qu’elle marche toujours ni qu’elle est sans erreur. Nous ne faisons pas les travaux : dans la mesure où la loi le permet, nous ne sommes donc pas responsables du travail, des actes ou des promesses des clients et des prestataires. Rien ici ne retire les droits que la loi vous donne, ni une responsabilité que la loi ne nous laisse pas refuser.' },
    { id: 'privacy', title: 'Vos données', text: 'La politique de confidentialité dit ce que nous savons de vous, pourquoi, qui peut le voir et comment l’effacer.' },
    { id: 'law', title: 'La loi', text: 'La loi du Rwanda s’applique à ces règles, et les tribunaux du Rwanda décident. Si vous vivez dans un autre pays, vous gardez les droits que sa loi vous donne toujours. Si deux langues de cette page disent des choses différentes, le texte anglais compte.' },
    { id: 'changes', title: 'Changements', text: 'Si nous changeons ces règles, nous changeons la version et la date en haut. Si le changement est important, nous vous le disons dans votre compte avant qu’il commence. Si vous n’êtes pas d’accord, vous pouvez arrêter d’utiliser la plateforme et supprimer votre compte.' },
  ],
};

export default text;
