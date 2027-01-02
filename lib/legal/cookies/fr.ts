import {
  LEGAL_CONTROLLER,
  type CookiePolicyDocument,
} from "../governance";

export const cookiePolicyFr: CookiePolicyDocument = {
  locale: "fr",
  inventory: [
    {
      name: "sb-* (cookies de session Supabase Auth)",
      purpose: "Maintien de la session connectée, gestion du flux d’authentification PKCE, autorisation d’accès à l’espace utilisateur et protection du compte.",
      category: "Strictement nécessaires / sécurité",
      storage: "Cookie HTTP (géré par @supabase/ssr)",
      dataScope: "Jeton d’accès, jeton de rafraîchissement et données d’état de session d’authentification.",
      retention: "Selon la configuration de session Supabase Auth (jusqu’à déconnexion ou expiration).",
      triggerCondition: "Connexion, inscription ou accès aux zones protégées du portail.",
      removalCondition: "Déconnexion de l’utilisateur, expiration de la session ou suppression manuelle dans le navigateur.",
      provider: "Supabase (domaine propre de l’application)",
    },
    {
      name: "wm_locale",
      purpose: "Mémorisation de la langue choisie pour l’interface du portail et cohérence linguistique dans l’espace utilisateur.",
      category: "Strictement nécessaires / fonctionnels (préférence de langue)",
      storage: "Cookie du navigateur",
      dataScope: "Code langue : pl, en, de, uk, es, fr ou zh.",
      retention: "365 jours (31 536 000 s).",
      triggerCondition: "Sélection d’une version linguistique par l’utilisateur ou accès à l’espace utilisateur depuis une langue choisie.",
      removalCondition: "Expiration après 365 jours ou suppression des cookies dans les paramètres du navigateur.",
      provider: "WolneMoce (interne / first-party)",
    },
    {
      name: "wm_cookie_consent",
      purpose: "Enregistrement du choix de l’utilisateur dans le bandeau cookies, vérification de validité de la décision (schéma V3) et synchronisation entre onglets.",
      category: "Strictement nécessaires (traçabilité du choix de consentement)",
      storage: "Cookie du navigateur (source obligatoire) + copie dans localStorage",
      dataScope: "Version du schéma (3), choix des catégories (nécessaires, analytiques, marketing), statut d’activité des outils et dates d’enregistrement et d’expiration.",
      retention: "La validité du consentement est de 180 jours (paramètre technique de l’application, non imposé par la loi). Le cookie dispose d’une durée native de 180 jours dans le navigateur, tandis que localStorage n’expire pas automatiquement — après expiration, l’application rejette le consentement invalide et ne l’utilise plus, mais la simple lecture ne supprime pas physiquement l’entrée dans localStorage.",
      triggerCondition: "Enregistrement d’un choix dans le bandeau ou dans le panneau « Paramètres cookies ».",
      removalCondition: "Expiration de la validité après 180 jours (aucune utilisation ultérieure), remplacement physique lors d’un nouveau choix, invalidation après erreur d’écriture ou suppression manuelle des données du site par l’utilisateur.",
      provider: "WolneMoce (interne)",
    },
    {
      name: "rfq_draft_<offerId>",
      purpose: "Conservation temporaire du brouillon d’une demande de devis (RFQ) lors du passage de la vue offre au formulaire RFQ complet.",
      category: "Strictement nécessaires / fonctionnels (formulaire demandé par l’utilisateur)",
      storage: "sessionStorage du navigateur",
      dataScope: "Champs brouillon du formulaire RFQ liés à l’offre sélectionnée (jamais enregistrés dans des cookies marketing).",
      retention: "Uniquement pendant la session en cours de l’onglet du navigateur.",
      triggerCondition: "Saisie par l’utilisateur dans le formulaire RFQ initial.",
      removalCondition: "Envoi du formulaire RFQ, effacement du brouillon ou fermeture de l’onglet du navigateur.",
      provider: "WolneMoce (interne)",
    },
    {
      name: "wm_utm",
      purpose: "Mécanisme historique — l’attribution automatique de campagnes UTM est actuellement temporairement désactivée ; cette entrée fait uniquement l’objet d’un nettoyage sélectif des anciens enregistrements.",
      category: "Optionnels — marketing (ACTUELLEMENT INACTIF / nettoyage historique)",
      storage: "Cookie du navigateur + copie dans localStorage (enveloppe UTM V2 en cas de réactivation future)",
      dataScope: "Aucune nouvelle donnée n’est actuellement écrite. En cas de réactivation future, au maximum 4 champs : utm_source, utm_medium, utm_campaign, utm_content ainsi que les métadonnées de validité.",
      retention: "Aucun nouvel enregistrement actuellement — les anciennes entrées sont supprimées sélectivement au chargement par l’application (localStorage n’a pas d’expiration native dans le navigateur). En cas de réactivation future : 30 jours maximum (durée native du cookie), sans dépasser les 180 jours du consentement.",
      triggerCondition: "Actuellement NON DÉCLENCHÉ (mode de protection OFF — aucune nouvelle écriture quel que soit le consentement).",
      removalCondition: "Nettoyage sélectif automatique par l’application en mode de protection (dans les limites du navigateur) ou suppression manuelle des données du site.",
      provider: "WolneMoce (interne)",
    },
  ],
  sections: [
    {
      id: "operator-and-contact",
      title: "Opérateur du service et contact",
      paragraphs: [
        `L’opérateur du portail ${LEGAL_CONTROLLER.brand} (${LEGAL_CONTROLLER.domain}) et responsable des données associées est ${LEGAL_CONTROLLER.legalName}, ${LEGAL_CONTROLLER.address}, NIP : ${LEGAL_CONTROLLER.nip}.`,
        `Pour toute question concernant les cookies, les technologies de stockage du navigateur et la confidentialité, vous pouvez écrire à ${LEGAL_CONTROLLER.email} ou téléphoner au ${LEGAL_CONTROLLER.phone}.`,
      ],
    },
    {
      id: "definition-and-legal-framework",
      title: "Définition des cookies et cadre juridique",
      paragraphs: [
        "Les cookies sont de petits fichiers texte enregistrés sur l’équipement terminal de l’utilisateur par son navigateur web. Des fonctions similaires sont assurées par des mécanismes de stockage du navigateur tels que localStorage et sessionStorage.",
        "Le stockage d’informations ou l’accès à des informations déjà stockées sur l’équipement terminal de l’utilisateur relève notamment des articles 399 et 400 de la loi polonaise du 12 juillet 2024 sur les communications électroniques (PKE) et, dans la mesure où des données personnelles sont traitées, du Règlement (UE) 2016/679 (RGPD).",
        "Les technologies strictement nécessaires à la fourniture d’un service expressément demandé par l’utilisateur (maintien de session, choix de langue, mémorisation de la décision de consentement ou brouillon temporaire RFQ) sont utilisées sans consentement marketing distinct. Les technologies optionnelles nécessitent un consentement préalable, éclairé et libre (modèle strict opt-in).",
      ],
    },
    {
      id: "technology-inventory",
      title: "Inventaire des technologies effectivement utilisées sur le portail",
      paragraphs: [
        "Le tableau ci-dessous présente l’inventaire complet des cookies et mécanismes de stockage navigateur employés sur le portail, en indiquant clairement les technologies actuellement inactives (y compris le mécanisme wm_utm temporairement désactivé, faisant uniquement l’objet d’un nettoyage sélectif).",
      ],
    },
    {
      id: "consent-mechanism",
      title: "Mécanisme de consentement cookies (schéma V3) et règles de validité",
      paragraphs: [
        "Le portail applique un mécanisme de consentement strict opt-in selon le schéma versionné V3. Tous les outils optionnels (analytique GA4, Meta Pixel et attribution automatique UTM) étant actuellement inactifs, le portail n’utilise que des technologies nécessaires et ne recueille pas de consentement pour des finalités futures indéterminées.",
      ],
      bullets: [
        "La décision enregistrée est valable 180 jours (paramètre technique retenu par l’application et non durée imposée par la loi). Le cookie wm_cookie_consent dispose d’une durée native de 180 jours dans le navigateur, tandis que la copie dans localStorage n’expire pas automatiquement — après expiration, l’application rejette le consentement invalide et ne l’utilise plus (en sollicitant un nouveau choix), mais la simple lecture ne supprime pas physiquement l’entrée dans localStorage ; la suppression physique ou le remplacement intervient lors de l’enregistrement d’un nouveau choix, d’une invalidation après erreur d’écriture ou d’un effacement manuel des données du site par l’utilisateur. Séparément, l’application effectue un nettoyage physique sélectif des anciennes entrées wm_utm dans les cookies et localStorage dans les limites du navigateur.",
        "La source principale du choix enregistré est le cookie wm_cookie_consent, complété par une copie dans localStorage pour synchroniser les onglets. En cas d’absence, de corruption, d’expiration ou d’incohérence, l’application n’active aucun outil optionnel.",
        "Toutes les catégories optionnelles sont décochées par défaut et restent inactives tant qu’aucun outil n’est actif dans la catégorie concernée. L’utilisateur peut ouvrir les paramètres cookies à tout moment pour confirmer l’usage des seules technologies nécessaires.",
        "Toute activation future d’un outil analytique ou marketing, ou tout changement de finalité, nécessitera une information préalable actualisée et un nouveau consentement explicite — les choix antérieurs ne valent pas autorisation automatique.",
        "Limites des navigateurs : si les réglages ou extensions bloquent l’écriture ou la suppression des cookies et de localStorage, l’application bloque les outils optionnels dans la session en cours et affiche un message d’erreur, sans pouvoir garantir la suppression physique permanente de données verrouillées par le navigateur lui-même.",
      ],
    },
    {
      id: "utm-attribution-contract",
      title: "Attribution de campagnes UTM temporairement désactivée (enveloppe V2)",
      paragraphs: [
        "L’attribution automatique de campagnes UTM est une fonctionnalité marketing préparée actuellement temporairement désactivée en mode de protection. Le portail ne l’exécute ni dans le navigateur ni dans les parcours d’inscription gérés côté serveur :",
      ],
      bullets: [
        "Aucune nouvelle écriture : le portail ne capture aucun nouveau paramètre UTM depuis les adresses de pages et n’enregistre aucune nouvelle entrée wm_utm dans les cookies ou dans localStorage — même si un consentement marketing avait été donné précédemment.",
        "Nettoyage sélectif des anciens enregistrements : au chargement de l’application, les éventuelles anciennes entrées wm_utm dans les cookies et localStorage sont supprimées sélectivement (dans les limites techniques du navigateur), sans toucher aux sessions de connexion, à la langue wm_locale, à wm_cookie_consent ni aux brouillons RFQ, et sans altérer les paramètres d’URL.",
        "Protection de l’inscription par e-mail et via Google OAuth : en mode de protection, le serveur ignore les paramètres UTM lors de l’inscription par e-mail et Google OAuth n’effectue aucune attribution UTM automatique. L’absence d’attribution n’empêche jamais l’inscription ni la connexion.",
        "Enquête volontaire indépendante : l’utilisateur peut indiquer volontairement comment il a connu le service lors de l’inscription ou une seule fois après sa connexion dans le tableau de bord (« Comment nous avez-vous connus ? » / referral_source). Répondre n’est pas obligatoire et l’enquête peut être ignorée. L’enregistrement de la réponse ou de son ignorance ne constitue pas un cookie, fonctionne de manière indépendante et sert également à éviter un nouvel affichage de l’enquête.",
        "Règles conservées en cas de réactivation future : le code sécurisé (consentement marketing V3, enveloppe UTM V2 limitée à 4 champs utm_source, utm_medium, utm_campaign, utm_content, validité maximale de 30 jours dans la limite des 180 jours du consentement, rejet des anciens enregistrements) reste inactif et ne peut être activé par paramètre URL, cookie ni variable d’environnement.",
      ],
      afterBulletsParagraphs: [
        "Distinction entre appareil et base de données Supabase : la désactivation temporaire des UTM et le nettoyage local de wm_utm dans le navigateur ne signifient pas que le portail n’a jamais traité d’UTM auparavant ni que les enregistrements historiques ont été supprimés automatiquement de Supabase. Des comptes créés antérieurement peuvent encore comporter des champs UTM historiques ; toute demande d’effacement peut être adressée à kontakt@wolnemoce.com (voir la Politique de confidentialité).",
      ],
    },
    {
      id: "external-tools-status",
      title: "Statut des outils externes (analytique, publicité, authentification)",
      paragraphs: [
        "Afin d’éviter toute ambiguïté sur l’étendue réelle du suivi, les mécanismes internes et les outils externes sont clairement distingués ci-dessous :",
      ],
      bullets: [
        "Attribution interne UTM (WolneMoce) — actuellement TEMPORAIREMENT INACTIVE (mode de protection OFF ; aucune nouvelle écriture, uniquement nettoyage sélectif des anciennes entrées navigateur).",
        "Google Analytics 4 (GA4) — actuellement INACTIF. Aucun identifiant de mesure n’est configuré en production ; le code prépare uniquement le Basic Consent Mode (strict opt-in, aucun chargement de script avant consentement analytique et refus permanent des signaux publicitaires ad_storage, ad_user_data et ad_personalization).",
        "Meta Pixel — actuellement INACTIF. Aucun identifiant Pixel n’est configuré en production ; le code prépare un chargement strict opt-in et la gestion du retrait de consentement.",
        "Google OAuth — mécanisme optionnel d’authentification (connexion et inscription), et non outil d’analytique ou de marketing ; n’effectue aucune attribution UTM automatique.",
        "Vercel Web Analytics — le paquet n’est ni installé ni intégré dans le code de l’application (aucun script de mesure chargé dans le navigateur) ; le statut du réglage côté plateforme Vercel fait l’objet d’une confirmation distincte et d’une désactivation sur décision du propriétaire.",
      ],
      afterBulletsParagraphs: [
        "Les réglages du bandeau cookies ne valent jamais consentement à Google Ads, à une newsletter, au marketing direct e-mail/SMS ni au transfert vers des prestataires inactifs. Toute activation future d’UTM, GA4, Meta Pixel ou d’autres outils nécessitera une décision distincte, une information actualisée et un nouveau consentement.",
      ],
    },
    {
      id: "supabase-auth-and-infrastructure",
      title: "Supabase Auth, infrastructure et liens Signed URLs",
      paragraphs: [
        "Les mécanismes de session Supabase Auth sont strictement nécessaires au maintien de la connexion, à la protection de l’espace utilisateur et à la sécurisation des formulaires contre tout accès non autorisé.",
        "Les prestataires d’infrastructure (Vercel et Supabase) peuvent traiter des paramètres réseau techniques et des journaux serveur indispensables au routage, à la disponibilité et à la protection contre les attaques et abus.",
        "Les photos publiques de réalisations d’entreprises sont stockées dans un bucket public Supabase Storage (company-project-images) sans liens temporaires. Les liens d’accès temporaires (Signed URLs) servent uniquement aux pièces jointes privées RFQ et ne sont ni des cookies ni des traceurs.",
      ],
    },
    {
      id: "managing-and-withdrawing-consent",
      title: "Gestion des consentements et suppression des cookies",
      paragraphs: [
        "L’utilisateur peut à tout moment ouvrir le panneau des paramètres, modifier les catégories sélectionnées ou retirer intégralement un consentement donné sans affecter l’accès aux fonctions essentielles du portail.",
        "En cas de retrait, l’application supprime de manière sélective les cookies optionnels accessibles et les entrées locales liés à la catégorie retirée (dont wm_utm en cas de retrait marketing et, si des outils externes étaient activés à l’avenir, les cookies analytiques et marketing accessibles tels que _ga, _ga_*, _gid, _gat, _fbp, _fbc), sans toucher aux cookies de session Supabase, à la préférence de langue wm_locale ni aux brouillons RFQ.",
        "L’application ne peut techniquement supprimer ni les cookies appartenant à des domaines tiers externes ni les cookies marqués HttpOnly — l’utilisateur peut les supprimer directement depuis les paramètres de son navigateur.",
      ],
    },
    {
      id: "effects-of-disabling-storage",
      title: "Effets de la désactivation des cookies et du stockage navigateur",
      paragraphs: [
        "Le refus ou le retrait des consentements optionnels n’empêche ni la consultation des offres, ni la publication de demandes, ni la création de compte, ni la connexion par e-mail ou via Google OAuth.",
        "En revanche, la désactivation dans le navigateur des cookies strictement nécessaires ou du stockage local peut empêcher la connexion, le maintien de session dans l’espace utilisateur, la mémorisation de la langue ou l’enregistrement persistant du choix effectué dans le bandeau cookies.",
      ],
    },
    {
      id: "changes-and-versioning",
      title: "Modifications de la Politique de cookies et gestion des versions",
      paragraphs: [
        "La présente Politique de cookies affiche un identifiant de document, un numéro de version et une date d’entrée en vigueur dans son en-tête. Elle est mise à jour avant l’introduction de nouvelles catégories de technologies, tout changement de prestataire ou toute activation d’outils soumis à consentement.",
        "L’historique des versions antérieures est conservé dans le dépôt du projet à des fins de responsabilité.",
      ],
    },
  ],
};
