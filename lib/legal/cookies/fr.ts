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
      purpose: "Enregistrement du choix de l’utilisateur dans le bandeau cookies, vérification de validité du consentement (schéma V3) et synchronisation entre onglets.",
      category: "Strictement nécessaires (traçabilité du choix de consentement)",
      storage: "Cookie du navigateur (source obligatoire) + miroir dans localStorage",
      dataScope: "Version du schéma (3), indicateurs de consentement (necessary, analytics, marketing), indicateurs d’activité des prestataires, horodatages updatedAt et expiresAt.",
      retention: "180 jours (paramètre technique de l’application, et non délai légal obligatoire).",
      triggerCondition: "Enregistrement d’un choix dans le bandeau ou dans le panneau « Paramètres cookies ».",
      removalCondition: "Expiration après 180 jours, modification du choix, effacement des données du site dans le navigateur ou invalidation en cas d’erreur d’écriture.",
      provider: "WolneMoce (interne / first-party)",
    },
    {
      name: "rfq_draft_<offerId>",
      purpose: "Conservation temporaire du brouillon d’une demande de devis (RFQ) lors du passage de la vue offre au formulaire RFQ complet.",
      category: "Strictement nécessaires / fonctionnels (formulaire demandé par l’utilisateur)",
      storage: "sessionStorage du navigateur",
      dataScope: "Champs brouillon du formulaire RFQ associés à l’offerId sélectionné (jamais enregistrés dans des cookies marketing).",
      retention: "Uniquement pendant la session en cours de l’onglet du navigateur.",
      triggerCondition: "Saisie par l’utilisateur dans le formulaire RFQ initial.",
      removalCondition: "Envoi du formulaire RFQ, effacement du brouillon ou fermeture de l’onglet du navigateur.",
      provider: "WolneMoce (interne / first-party)",
    },
    {
      name: "wm_utm",
      purpose: "Attribution interne optionnelle de source de campagne marketing pour l’inscription par e-mail.",
      category: "Optionnels — marketing",
      storage: "Cookie du navigateur + miroir dans localStorage (enveloppe UTM V2)",
      dataScope: "Strictement 4 champs : utm_source, utm_medium, utm_campaign, utm_content ainsi que métadonnées de version (2), lien au consentement V3 et expiration.",
      retention: "30 jours maximum, sans jamais dépasser la date d’expiration du consentement marketing en cours (180 jours).",
      triggerCondition: "Uniquement après consentement marketing V3 valide préalable et présence de paramètres UTM dans l’URL courante.",
      removalCondition: "Refus, retrait ou expiration du consentement marketing, suppression du consentement dans un autre onglet ou expiration après 30 jours.",
      provider: "WolneMoce (interne / first-party)",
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
        "Le tableau ci-dessous présente l’inventaire complet des cookies et mécanismes localStorage et sessionStorage effectivement implémentés et actifs dans le code actuel du portail. Les outils inactifs ne sont pas présentés comme actifs.",
      ],
    },
    {
      id: "consent-mechanism",
      title: "Mécanisme de consentement cookies (schéma V3) et règles de validité",
      paragraphs: [
        "Le portail applique un mécanisme de consentement strict opt-in selon le schéma versionné V3 (CONSENT_SCHEMA_VERSION = 3). Toutes les catégories optionnelles (analytique et marketing) sont décochées par défaut jusqu’au choix explicite de l’utilisateur.",
      ],
      bullets: [
        "L’enregistrement du consentement est valable 180 jours. Il s’agit d’un paramètre technique retenu par l’application et non d’une durée imposée par la loi.",
        "La source obligatoire d’un consentement valide et persistant est le cookie wm_cookie_consent, complété par une copie dans localStorage pour la synchronisation entre onglets. En cas d’absence du cookie, de données corrompues, d’expiration ou d’incohérence entre stockages, l’application applique un comportement sécurisé (fail-closed) et n’active aucun mécanisme optionnel.",
        "L’utilisateur peut accepter certaines catégories, refuser toutes les catégories optionnelles, ainsi que modifier ou retirer son consentement à tout moment.",
        "En cas de changement substantiel de finalité ou de périmètre (par exemple l’ajout d’une nouvelle finalité dans une catégorie), la version du schéma est incrémentée, invalidant les consentements antérieurs et sollicitant un nouveau choix.",
        "Limites des navigateurs : si les réglages ou extensions du navigateur bloquent simultanément l’écriture et la suppression des cookies et de localStorage, l’application bloque les mécanismes optionnels dans la session en cours (runtime denial lock) et affiche un message d’erreur, sans pouvoir garantir après rechargement manuel l’effacement permanent de données verrouillées par le navigateur lui-même.",
      ],
    },
    {
      id: "utm-attribution-contract",
      title: "Attribution optionnelle des campagnes UTM (enveloppe V2)",
      paragraphs: [
        "L’attribution interne UTM sert uniquement à mesurer de quelle campagne marketing provient un utilisateur qui crée un compte sur le portail. Le mécanisme UTM est classé comme technologie marketing optionnelle selon le contrat technique suivant :",
      ],
      bullets: [
        "Consentement requis : aucun paramètre UTM n’est écrit dans les cookies ou dans localStorage avant un consentement marketing V3 valide. L’absence de consentement ou un consentement uniquement analytique empêchent tout enregistrement et toute lecture UTM.",
        "Format et minimisation : les données sont stockées exclusivement dans une enveloppe versionnée UTM V2 liée à l’horodatage du consentement V3 en cours, avec au maximum quatre champs : utm_source, utm_medium, utm_campaign et utm_content (sans copie de l’URL complète ni de jetons OAuth).",
        "Conservation : 30 jours maximum à compter de la capture, sans jamais dépasser l’expiration du consentement marketing en cours (180 jours). Une simple lecture ne prolonge pas la durée.",
        "Aucune récupération d’anciens enregistrements : les enregistrements historiques sans version V2 ou antérieurs au consentement actuel sont rejetés et ne sont jamais restaurés.",
        "Validation lors de l’inscription par e-mail : avant l’envoi du formulaire d’inscription, le navigateur et le serveur revérifient la validité du consentement V3 et la cohérence de l’enveloppe UTM V2. L’absence d’attribution ne bloque jamais l’inscription ni la connexion.",
        "Aucune attribution automatique avec Google OAuth : l’inscription et la connexion via Google OAuth ne transmettent ni n’enregistrent aucun paramètre utm_* dans la base de données.",
        "Enquête volontaire indépendante : le menu déroulant « Comment nous avez-vous connus ? » (referral_source) du formulaire d’inscription constitue une déclaration volontaire, et non un cookie, et fonctionne indépendamment du consentement marketing.",
      ],
      afterBulletsParagraphs: [
        "Distinction entre appareil et base de données : le refus, le retrait ou l’expiration du consentement marketing supprime l’entrée locale wm_utm des cookies et de localStorage du navigateur et stoppe toute attribution ultérieure. Cela ne supprime toutefois pas automatiquement les paramètres UTM éventuellement enregistrés auparavant dans la base Supabase lors d’une inscription par e-mail déjà finalisée. Toute demande d’effacement des données enregistrées en base peut être adressée à kontakt@wolnemoce.com (voir la Politique de confidentialité).",
      ],
    },
    {
      id: "external-tools-status",
      title: "Statut des outils externes (analytique, publicité, authentification)",
      paragraphs: [
        "Afin d’éviter toute ambiguïté sur l’étendue réelle du suivi, les mécanismes internes et les outils externes sont clairement distingués ci-dessous :",
      ],
      bullets: [
        "Attribution interne UTM (WolneMoce first-party) — implémentée comme fonctionnalité marketing optionnelle, activée uniquement après consentement marketing V3 valide.",
        "Google Analytics 4 (GA4) — actuellement INACTIF. Aucun identifiant de mesure n’est configuré en production ; le code prépare uniquement le Basic Consent Mode (strict opt-in, aucun chargement de script avant consentement analytique et refus permanent des signaux publicitaires ad_storage, ad_user_data et ad_personalization).",
        "Meta Pixel — actuellement INACTIF. Aucun identifiant Pixel n’est configuré en production ; le code prépare un chargement strict opt-in et la gestion du retrait de consentement.",
        "Google OAuth — mécanisme optionnel d’authentification (connexion et inscription), et non outil d’analytique ou de marketing ; n’effectue aucune attribution UTM automatique.",
        "Vercel Web Analytics — le paquet n’est ni installé ni intégré dans le code de l’application (aucun script de mesure chargé dans le navigateur) ; le statut du réglage côté plateforme Vercel fait l’objet d’une confirmation distincte et d’une désactivation sur décision du propriétaire.",
      ],
      afterBulletsParagraphs: [
        "Le consentement marketing donné dans le bandeau cookies porte exclusivement sur la catégorie décrite ci-dessus (actuellement l’attribution interne UTM) et ne vaut pas consentement à Google Ads, à une newsletter, au marketing direct e-mail/SMS ni au transfert vers des prestataires inactifs. Toute activation future de GA4, Meta Pixel ou d’autres outils externes nécessitera une décision distincte, une mise à jour de l’information et un renouvellement du consentement.",
      ],
    },
    {
      id: "supabase-auth-and-infrastructure",
      title: "Supabase Auth, infrastructure et liens Signed URLs",
      paragraphs: [
        "Les mécanismes de session Supabase Auth (@supabase/ssr) sont strictement nécessaires au maintien de la connexion, à la protection de l’espace utilisateur et à la sécurisation des formulaires contre tout accès non autorisé.",
        "Les prestataires d’infrastructure (Vercel et Supabase) peuvent traiter des paramètres réseau techniques et des journaux serveur indispensables au routage, à la disponibilité et à la protection contre les attaques et abus.",
        "Les liens d’accès temporaires (Signed URLs) utilisés pour télécharger en sécurité des pièces jointes privées RFQ et des images ne sont ni des cookies ni des traceurs.",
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
