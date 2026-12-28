import type { LegalText } from '../legal-text';

const text: LegalText = {
  title: 'Politique de confidentialité',
  intro: 'Cette page dit ce que BII LocalFinder sait de vous, pourquoi, qui peut le voir et comment le supprimer. Elle vaut pour le site et l’application.',
  updated: 'Dernière mise à jour',
  date: '28 décembre 2026',
  contents: 'Sur cette page',
  language: 'Lire en',
  write: 'Nous écrire',
  sections: [
    { id: 'who', title: 'Qui nous sommes', text: 'BII LocalFinder est géré par BII Technologies à Kigali, au Rwanda. Nous décidons de l’utilisation de vos données. Pour toute question sur vos données, écrivez à {email} ou appelez le {phone}.' },
    {
      id: 'collect',
      title: 'Ce que nous recueillons',
      items: [
        'Votre compte : nom, numéro de téléphone, e-mail si vous le donnez, photo, langue et mot de passe. Le mot de passe est gardé sous une forme que personne ne peut lire.',
        'Si vous vous connectez avec Google : votre nom, e-mail, photo et numéro de compte Google.',
        'Si vous êtes prestataire : nom de l’entreprise, services, prix, ville, horaires, photos de travaux et équipe. Pour les contrôles, vous pouvez envoyer une pièce d’identité, un document d’entreprise ou un permis.',
        'Vos travaux : demandes, lieux, photos, prix, réservations, messages, avis, signalements et litiges.',
        'Si vous nous demandez de trouver quelqu’un : votre besoin, le lieu et votre numéro. Il ne faut pas de compte pour cela.',
        'Votre position, seulement si vous l’autorisez ou si vous tapez un lieu.',
        'Ce que vous faites ici : recherches, pages ouvertes, éléments enregistrés, et la publicité ou le lien qui vous a amené.',
        'Si vous activez les alertes : une adresse de votre téléphone ou navigateur, pour que les alertes arrivent.',
        'Des données techniques, comme votre adresse internet et le type de téléphone ou de navigateur. Notre hébergeur les enregistre pour protéger le service.',
      ],
    },
    {
      id: 'why',
      title: 'Pourquoi nous les utilisons',
      items: [
        'Pour vous donner le service demandé : compte, demandes, réservations et messages.',
        'Pour contrôler les prestataires, empêcher la fraude et régler les problèmes. Cela vous protège, vous, les autres et nous.',
        'Pour montrer de meilleurs résultats et savoir quelles publicités marchent.',
        'Pour vous envoyer des alertes et des nouvelles. Vous les choisissez dans vos réglages.',
        'Pour respecter la loi.',
      ],
      after: 'Nous ne vendons pas vos données.',
    },
    {
      id: 'see',
      title: 'Qui peut les voir',
      items: [
        'Tout le monde, Google aussi : la page publique d’un prestataire, avec son nom, ses photos, services, prix, ville et avis. Ses photos de travaux peuvent aussi apparaître sur la page Idées. Un avis montre le prénom du client.',
        'Les prestataires : une demande que vous leur envoyez, ou un travail publié pour tous.',
        'La personne réservée : votre téléphone et votre e-mail, seulement après votre accord sur un travail.',
        'Les personnes qui travaillent pour nous : ce qu’il faut pour contrôler les prestataires, vous répondre et régler les litiges. Elles seules peuvent ouvrir les pièces d’identité.',
        'Si vous nous demandez de trouver quelqu’un : nous pouvons donner votre besoin, le lieu et votre numéro à une personne qui peut faire le travail.',
        'La police, un tribunal ou une autre autorité, seulement quand la loi nous y oblige.',
      ],
    },
    {
      id: 'companies',
      title: 'Les entreprises qui nous aident',
      text: 'Ces entreprises travaillent pour nous et reçoivent seulement ce qu’il leur faut :',
      items: [
        'Vercel fait fonctionner le site et compte les visites. D’autres entreprises gardent notre base de données et nos fichiers, envoient nos e-mails et nous signalent les pannes.',
        'Google sert à la connexion et aux alertes sur Android. Expo envoie les alertes de l’application. L’entreprise de votre navigateur envoie les alertes du navigateur.',
        'Mapbox trouve les lieux. Les images de carte viennent d’OpenStreetMap ou de la carte de votre téléphone. Les taux de change viennent d’un service de taux. Ces entreprises peuvent voir votre adresse internet.',
        'Si vous payez un abonnement en ligne, une entreprise de paiement prend le paiement. Nous ne voyons pas et ne gardons pas votre numéro de carte.',
      ],
    },
    {
      id: 'ai',
      title: 'L’assistant IA',
      text: 'Quand vous utilisez l’assistant IA ou une recherche IA, vos mots, et une photo si vous en ajoutez une, vont à une entreprise d’IA : Google, Anthropic ou Groq. Voyage AI nous aide à relier les recherches aux pages des prestataires. Nous enlevons les numéros, e-mails et liens que nous reconnaissons, mais pas les noms ni ce qui est sur une photo. N’y écrivez pas de secrets. L’IA peut se tromper. Si vous ne voulez pas cela, utilisez la recherche normale et le formulaire normal.',
    },
    { id: 'abroad', title: 'Données hors du Rwanda', text: 'Beaucoup de ces entreprises gardent les données sur des ordinateurs hors du Rwanda, par exemple en Europe ou aux États-Unis. Nous leur envoyons seulement ce qu’il faut pour le travail décrit plus haut.' },
    {
      id: 'time',
      title: 'Combien de temps nous les gardons',
      items: [
        'Votre compte et vos pages : jusqu’à ce que vous les supprimiez.',
        'Pièces d’identité et permis : jusqu’à 6 mois après le contrôle.',
        'Preuves d’un litige : jusqu’à 12 mois, et jusqu’à la fin du litige.',
        'Une demande de trouver quelqu’un : jusqu’à 12 mois.',
        'Visites, recherches et discussions avec l’IA : jusqu’à 12 mois.',
        'Alertes lues : jusqu’à 6 mois.',
        'Traces des travaux, prix et paiements : aussi longtemps qu’il le faut pour l’autre personne, la comptabilité et la loi.',
      ],
    },
    {
      id: 'rights',
      title: 'Vos droits',
      text: 'Vous pouvez :',
      items: [
        'voir vos données et en télécharger une copie (Compte, puis « Confidentialité et données ») ;',
        'les corriger dans votre compte ;',
        'les supprimer (voir la partie suivante) ;',
        'nous demander d’arrêter ou de limiter une utilisation, ou refuser les nouvelles ;',
        'retirer une autorisation, comme la position ou les alertes, dans votre téléphone ou navigateur.',
      ],
      after: 'Vous pouvez aussi écrire à {email}. Nous répondons en 30 jours au plus, et c’est gratuit. Si notre réponse ne vous convient pas, vous pouvez vous plaindre au bureau rwandais de protection des données et de la vie privée (dpo.gov.rw).',
    },
    {
      id: 'delete-account',
      title: 'Supprimer votre compte',
      items: [
        'Sur le site ou dans l’application : ouvrez Compte, puis « Confidentialité et données », puis supprimez le compte. Si vous n’avez pas de mot de passe, créez-en un d’abord avec « Mot de passe oublié ».',
        'Ou écrivez à {email} depuis l’e-mail de votre compte, ou appelez le {phone}. Nous vérifions d’abord que c’est bien vous.',
        'Si vous n’avez pas de compte mais nous avez demandé de trouver quelqu’un, écrivez ou appelez aussi : nous supprimons votre numéro.',
      ],
      after: 'Nous supprimons alors votre nom, téléphone, e-mail, photo, page de prestataire, photos de travaux, messages, discussions avec l’IA, éléments enregistrés et alertes. L’autre personne garde la trace d’un travail fait ensemble, sans votre nom : le service, le texte de la demande, ses photos, le prix et les dates. On ne peut pas revenir en arrière. Les copies de sécurité peuvent rester un peu plus longtemps.',
    },
    { id: 'browser', title: 'Ce que nous gardons dans votre navigateur', text: 'Nous utilisons des cookies seulement pour vous garder connecté et en sécurité. Votre navigateur retient aussi votre langue, vos couleurs, les formulaires non finis et un numéro au hasard pour votre visite. Ce numéro dure 30 jours et nous montre quelle publicité vous a amené. Il ne contient pas votre nom, mais si vous créez un compte, nous pouvons y relier la visite. Si votre navigateur envoie le signal « Global Privacy Control », nous ne créons pas ce numéro. Nous n’utilisons pas de cookies publicitaires d’autres entreprises.' },
    { id: 'safety', title: 'Comment nous les protégeons', text: 'Les données passent par une connexion fermée (chiffrée). Les pièces d’identité sont gardées dans un endroit privé. Aucun système n’est parfaitement sûr. Si vos données sont perdues ou volées, nous prévenons l’autorité comme la loi le demande, et vous aussi si cela peut vous nuire.' },
    { id: 'children', title: 'Enfants', text: 'BII LocalFinder est pour les personnes de 18 ans ou plus. Si vous pensez qu’un enfant a créé un compte, écrivez-nous et nous le supprimons.' },
    { id: 'changes', title: 'Changements', text: 'Si nous changeons cette page, nous changeons la date en haut. Si le changement est important, nous vous le disons aussi dans votre compte.' },
  ],
};

export default text;
