import type { LegalText } from '../legal-text';

const text: LegalText = {
  title: 'Utiliser BII LocalFinder dans Claude',
  intro: 'Demandez à Claude de trouver un plombier, de comparer des prix ou de vérifier votre réservation. Il utilise les vrais prestataires et prix de BII LocalFinder.',
  updated: 'Dernière mise à jour',
  date: '1er janvier 2027',
  contents: 'Sur cette page',
  language: 'Lire en',
  write: 'Nous écrire',
  sections: [
    {
      id: 'can',
      title: 'Ce que vous pouvez faire',
      items: [
        'Trouver et comparer des prestataires au Rwanda par service, lieu, prix, note et jours de travail. Sans compte.',
        'Avec votre compte BII : voir vos réservations, demander un prix, voir les réponses et annuler.',
        'Avoir le téléphone d’un prestataire tant que vous avez un travail en cours avec lui.',
      ],
      after: 'Vous écrivez à Claude avec vos mots. Claude fait la recherche.',
    },
    {
      id: 'connect',
      title: 'Connecter Claude',
      items: [
        'Ouvrez Claude sur un ordinateur ou sur claude.ai.',
        'Allez dans Paramètres, puis Connecteurs, puis Ajouter un connecteur personnalisé.',
        'Écrivez BII LocalFinder comme nom et cette adresse : {address}',
        'Dans une discussion, appuyez sur +, puis Connecteurs, et activez BII LocalFinder.',
        'Quand vous demandez vos réservations, Claude montre un bouton pour se connecter. Connectez-vous à BII LocalFinder et appuyez sur Connecter.',
      ],
      after: 'Claude peut changer ses menus. Si le vôtre est différent, cherchez « Connecteurs » dans les paramètres. Dans un compte d’entreprise, le propriétaire doit parfois l’ajouter d’abord.',
    },
    {
      id: 'ask',
      title: 'Exemples de questions',
      items: [
        '« Trouve-moi un plombier à Kigali. Le tuyau de ma cuisine fuit. »',
        '« Compare les deux premiers photographes pour un mariage. »',
        '« Demande un prix à cette femme de ménage pour samedi à 9 h. J’habite à Remera. »',
        '« Ont-ils répondu avec un prix ? »',
        '« Annule mon travail de peinture. Nous avons déménagé. »',
      ],
    },
    {
      id: 'book',
      title: 'Comment se passe une réservation',
      items: [
        'Claude vous montre le prestataire, le service, le jour et le lieu. Rien n’est envoyé avant votre oui.',
        'Le prestataire reçoit votre demande et répond avec un prix.',
        'Claude montre le prix et un lien. Vous l’acceptez sur notre site. C’est seulement alors une réservation.',
        'Vous payez le prestataire directement. Claude ne peut ni accepter un prix ni payer.',
      ],
      after: 'Nous vous envoyons aussi les messages habituels, pour que vous sachiez toujours ce qui est parti en votre nom.',
    },
    {
      id: 'data',
      title: 'Vos données',
      items: [
        'Claude ne reçoit jamais votre mot de passe. Il reçoit une clé qui ouvre seulement ces choses.',
        'Ce que Claude lit dans votre compte va à Anthropic, l’entreprise qui fait Claude, selon ses propres règles.',
        'Vous pouvez arrêter dans Compte, puis Assistants IA connectés. L’arrêt est immédiat.',
        'Un nouveau mot de passe arrête aussi toutes les connexions.',
      ],
      after: 'Plus d’informations dans notre politique de confidentialité, sous « L’assistant IA ».',
    },
    {
      id: 'problems',
      title: 'Quand cela ne marche pas',
      items: [
        'Claude ne trouve personne : essayez une plus grande ville proche ou un autre mot. À certains endroits, personne ne s’est encore inscrit.',
        'Claude demande de vous reconnecter : c’est normal après longtemps, après un nouveau mot de passe, ou s’il doit faire plus qu’avant.',
        '« Cet assistant n’est pas connu » : supprimez le connecteur dans Claude et ajoutez-le de nouveau.',
        'Trop d’appels (« Too many calls ») : attendez une heure ou utilisez le site.',
      ],
      after: 'L’IA peut se tromper. Vérifiez les détails avant de dire oui.',
    },
    {
      id: 'others',
      title: 'Autres assistants IA',
      text: 'La même adresse suit la norme ouverte MCP. Nous l’avons faite en pensant à Claude. D’autres assistants peuvent chercher avec elle, mais nous ne promettons pas que la connexion au compte y marche.',
    },
    {
      id: 'help',
      title: 'Aide',
      text: 'Écrivez à {email} ou appelez {phone}. Dites ce que vous avez demandé et ce que vous avez vu. N’envoyez jamais votre mot de passe.',
    },
  ],
};

export default text;
