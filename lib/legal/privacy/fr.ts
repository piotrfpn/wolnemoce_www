import {
  LEGAL_CONTROLLER,
  type PrivacyPolicyDocument,
} from "../governance";

export const privacyPolicyFr: PrivacyPolicyDocument = {
  locale: "fr",
  sections: [
    {
      id: "controller-and-contact",
      title: "Responsable du traitement et contact",
      paragraphs: [
        `Le responsable du traitement des données personnelles traitées sur le portail ${LEGAL_CONTROLLER.brand} (${LEGAL_CONTROLLER.domain}) est ${LEGAL_CONTROLLER.legalName}, ${LEGAL_CONTROLLER.address}, NIP : ${LEGAL_CONTROLLER.nip}.`,
        `Pour toute question relative à la protection des données personnelles et à l’exercice des droits prévus par le RGPD, vous pouvez contacter directement le Responsable du traitement par e-mail à ${LEGAL_CONTROLLER.email} ou par téléphone au ${LEGAL_CONTROLLER.phone}.`,
        "Le Responsable du traitement n’a pas désigné de Délégué à la protection des données (DPO) ; toutes les demandes relatives à la vie privée sont traitées directement via le canal de contact indiqué ci-dessus.",
      ],
    },
    {
      id: "scope-and-b2b-model",
      title: "Champ d’application et nature B2B du portail",
      paragraphs: [
        `La présente Politique de confidentialité décrit les règles de traitement des données personnelles sur le site ${LEGAL_CONTROLLER.domain}, qui met en relation les entreprises recherchant des partenaires industriels et sous-traitants avec des sites disposant de capacités de production disponibles.`,
        "WolneMoce fonctionne selon un modèle B2B (business-to-business). Bien que les données relatives aux personnes morales en tant que telles ne constituent pas en principe des données personnelles, l’utilisation du portail implique en pratique le traitement de données de personnes physiques — notamment d’entrepreneurs individuels, dirigeants, propriétaires, mandataires, salariés et interlocuteurs représentant les entreprises.",
        "Les règles relatives aux cookies et aux technologies de stockage local dans le navigateur sont détaillées dans une Politique de cookies distincte.",
      ],
    },
    {
      id: "data-subjects",
      title: "Catégories de personnes concernées",
      paragraphs: [
        "Le traitement des données sur le portail peut concerner notamment les catégories de personnes suivantes :",
      ],
      bullets: [
        "dirigeants d’entreprises et entrepreneurs individuels,",
        "salariés, représentants d’entreprises et opérateurs de comptes professionnels,",
        "personnes de contact mentionnées dans les profils d’entreprise, offres et demandes de devis (RFQ),",
        "utilisateurs publiant des demandes de production et entreprises manifestant leur intérêt pour ces demandes,",
        "personnes contactant le Responsable via le formulaire de contact, par e-mail ou par téléphone, y compris les personnes signalant des abus ou violations.",
      ],
    },
    {
      id: "data-categories",
      title: "Catégories de données traitées",
      paragraphs: [
        "L’étendue des données traitées dépend des fonctionnalités du portail utilisées par l’utilisateur :",
      ],
      bullets: [
        "données d’identification et de contact : nom et prénom, adresse e-mail professionnelle ou fournie, numéro de téléphone, fonction et coordonnées de la personne de contact,",
        "données de l’entreprise : raison sociale, NIP, REGON, KRS, siège social, secteur, périmètre de services, description d’activité, site web et données issues du registre public polonais GUS (REGON) récupérées à la demande de l’utilisateur via le numéro NIP,",
        "contenus professionnels : offres de capacités de production disponibles, descriptions et photos de réalisations exemples, demandes de devis (RFQ), demandes de production (titre, secteur, type de prestation, description du besoin, paramètres, délai, localisation générale, région souhaitée et budget optionnel) et manifestations d’intérêt,",
        "pièces jointes RFQ et métadonnées des fichiers transmis dans le cadre des demandes,",
        "réponse volontaire à l’enquête sur la source de découverte (« Comment nous avez-vous connus ? » — champ referral_source) ou mention de son ignorance, fournies indépendamment du consentement marketing,",
        "données optionnelles d’attribution de campagnes UTM (utm_source, utm_medium, utm_campaign, utm_content) — cette fonctionnalité est actuellement temporairement désactivée en mode de protection (le portail n’enregistre pas de nouvelles données UTM dans les parcours d’inscription gérés) ; toutefois, des enregistrements UTM historiques antérieurs peuvent subsister en base de données,",
        "données techniques et d’authentification : identifiants de compte Supabase (p. ex. user_id, company_id), données de session, journaux serveur, adresse IP, informations sur le navigateur ainsi que statuts de modération et notes administratives.",
      ],
      afterBulletsParagraphs: [
        "Le portail ne traite actuellement aucun paiement en ligne ni aucune carte bancaire (l’intégration Stripe est inactive). Si des paiements ou une facturation sont mis en place à l’avenir, la présente Politique de confidentialité sera mise à jour avant leur activation.",
      ],
    },
    {
      id: "purposes-and-legal-bases",
      title: "Finalités et bases juridiques du traitement",
      paragraphs: [
        "Le Responsable attribue une base juridique distincte à chaque finalité de traitement. L’acceptation des Conditions d’utilisation ne constitue pas un consentement global à l’ensemble des traitements de données, et la personne représentant une entreprise n’est pas automatiquement assimilée à la partie contractante de chaque contrat conclu par cette entreprise.",
      ],
      bullets: [
        "Gestion du compte utilisateur et fourniture des services électroniques du portail : art. 6, par. 1, point b) RGPD (pour un entrepreneur personne physique concluant le contrat de service) ou art. 6, par. 1, point f) RGPD (pour les salariés et représentants de personnes morales — intérêt légitime lié à l’exécution du contrat B2B avec l’entité représentée et à la gestion du compte).",
        "Gestion du profil d’entreprise, publication d’offres et de demandes de production, traitement des RFQ, manifestations d’intérêt et consultation optionnelle du registre GUS à la demande de l’utilisateur : art. 6, par. 1, point b) RGPD ou art. 6, par. 1, point f) RGPD (fourniture des fonctionnalités du portail B2B et communication entre entreprises).",
        "Gestion des pièces jointes RFQ et accès temporaire aux fichiers privés (Signed URLs) : art. 6, par. 1, point b) RGPD ou art. 6, par. 1, point f) RGPD (échange sécurisé de documentation professionnelle).",
        "Sécurité informatique, journaux techniques, modération des contenus, prévention des abus et notifications opérationnelles destinées aux administrateurs du portail : art. 6, par. 1, point f) RGPD (intérêt légitime du Responsable à protéger le service, les comptes et les utilisateurs).",
        "Traitement du formulaire de contact, signalements d’abus, réclamations et demandes portant sur des services partenaires (p. ex. Credos ou LogiMarket — uniquement sur demande explicite de l’utilisateur) : art. 6, par. 1, point b) RGPD (mesures précontractuelles) ou art. 6, par. 1, point f) RGPD (gestion de la correspondance commerciale).",
        "Enquête volontaire « Comment nous avez-vous connus ? » (referral_source) : art. 6, par. 1, point f) RGPD (intérêt légitime consistant en une évaluation basique et agrégée des canaux d’acquisition sur la base d’informations fournies volontairement par l’utilisateur).",
        "Attribution marketing UTM optionnelle (actuellement temporairement désactivée) : en cas de réactivation future, uniquement sur la base d’un consentement préalable et libre de l’utilisateur (art. 6, par. 1, point a) RGPD) en lien avec l’art. 399 PKE ; pour tout enregistrement historique en base de données, l’utilisateur peut en demander l’effacement à tout moment.",
        "Constatation, exercice ou défense de droits en justice : art. 6, par. 1, point f) RGPD.",
        "Obligations légales, comptables et fiscales (uniquement dans la mesure où des règlements payants ou obligations légales de conservation s’appliquent) : art. 6, par. 1, point c) RGPD.",
      ],
    },
    {
      id: "production-requests-and-visibility",
      title: "Demandes de production, manifestations d’intérêt et visibilité des données",
      paragraphs: [
        "Les vues publiques des demandes de production affichent uniquement les informations nécessaires à l’évaluation du besoin, telles que le titre, le secteur, le type de prestation, la description du besoin, les paramètres, le délai, la localisation générale, le budget optionnel et le statut public de la demande.",
        "La vue publique ne divulgue ni les coordonnées du demandeur, ni les identifiants techniques internes (user_id, company_id, capacity_request_id), ni les notes administratives, ni les motifs de refus en modération.",
        "Lorsqu’une entreprise manifeste son intérêt pour une demande de production, des informations limitées la concernant (nom de l’entreprise, localisation générale, secteur, statut de vérification et date de manifestation) sont mises à disposition de l’auteur de la demande dans l’espace utilisateur afin d’évaluer une coopération B2B potentielle. Les coordonnées détaillées ne sont pas publiées automatiquement en accès public.",
        "Portée de la vérification des entreprises : le traitement des données d’immatriculation aux fins de vérification d’une entreprise et la mention éventuelle « Vérifiée » signifient exclusivement que l’Opérateur a procédé à une vérification de ses données d’immatriculation. Cette vérification ne constitue ni une recommandation de l’entreprise, ni une confirmation de sa fiabilité commerciale, de sa solvabilité, de ses capacités de production, de ses compétences techniques ou de ses certificats et autorisations, ni une garantie de qualité des produits ou services ou d’exécution des engagements commerciaux.",
      ],
    },
    {
      id: "company-projects",
      title: "Descriptions et photos de réalisations exemples",
      paragraphs: [
        "Un utilisateur ou une entreprise peut ajouter sur son profil des descriptions et photos de réalisations qui, après modération, peuvent être visibles publiquement sur la page du profil de l’entreprise.",
      ],
      bullets: [
        "Les photos de réalisations sont stockées dans un espace public de fichiers (bucket public Supabase Storage company-project-images) destiné à l’affichage public sur la page du profil de l’entreprise — elles ne constituent pas des fichiers privés et n’utilisent pas de liens d’accès temporaires.",
        "L’utilisateur ne doit pas publier de données personnelles de tiers, de données clients ou de documents soumis à NDA sans base juridique ou consentement requis.",
        "Le contenu publié doit être limité aux informations que l’entreprise est autorisée à divulguer publiquement.",
      ],
    },
    {
      id: "utm-attribution-and-no-ad-profiling",
      title: "Attribution UTM temporairement désactivée et absence de profilage publicitaire",
      paragraphs: [
        "Le portail n’active actuellement aucun outil externe d’analyse ou de publicité : Google Analytics 4 (GA4) et Meta Pixel sont inactifs et ne collectent aucune donnée. Le service ne pratique ni profilage publicitaire, ni remarketing, ni vente de données à des acteurs publicitaires.",
        "L’attribution automatique de campagnes UTM (utm_source, utm_medium, utm_campaign, utm_content) est une fonctionnalité préparée actuellement temporairement désactivée. Le portail ne capture aucun nouveau paramètre UTM depuis les adresses de pages, n’écrit aucune nouvelle entrée wm_utm sur l’appareil et n’enregistre aucune nouvelle donnée UTM dans les parcours gérés d’inscription par e-mail ou via Google OAuth — quels que soient les choix de consentement antérieurs. Les anciens enregistrements wm_utm présents dans le navigateur sont supprimés sélectivement lorsque le navigateur l’autorise.",
        "L’utilisateur peut indiquer volontairement comment il a connu le service lors de l’inscription ou une seule fois après sa connexion dans le tableau de bord (enquête « Comment nous avez-vous connus ? » — referral_source). Répondre n’est pas obligatoire et l’enquête peut être ignorée. L’enregistrement de la réponse ou de son ignorance sert également à éviter un nouvel affichage de l’enquête.",
        "Données historiques en base de données : la désactivation temporaire des UTM ne signifie pas que le portail n’a jamais traité d’UTM auparavant ni que les enregistrements historiques ont été supprimés automatiquement de Supabase. Les comptes créés antérieurement peuvent encore conserver des données d’attribution historiques dans les métadonnées de compte et la table des profils. Pour demander l’effacement des données UTM historiques de votre compte, écrivez à kontakt@wolnemoce.com. Toute réactivation ultérieure exigera une décision distincte, des règles de responsabilité et de conservation, ainsi qu’une information actualisée.",
      ],
    },
    {
      id: "operational-logs-notifications-and-security",
      title: "Données opérationnelles, journaux et notifications administratives",
      paragraphs: [
        "Pour garantir la stabilité et la sécurité, le service traite des données techniques et opérationnelles issues du fonctionnement courant de l’application, notamment les journaux serveur, les événements techniques de base, les statuts de modération et les mécanismes anti-abus.",
        "Des notifications push opérationnelles dans le navigateur (Web Push) peuvent fonctionner pour les administrateurs connectés et autorisés du portail afin de signaler de nouvelles demandes de contact, inscriptions ou activités nécessitant une modération. Ce mécanisme n’installe ni notifications push ni traceurs sur les appareils des utilisateurs finaux.",
        "Le traitement opérationnel sert exclusivement à la maintenance, à la sécurité et à la modération du portail B2B, et non au suivi publicitaire des utilisateurs.",
      ],
    },
    {
      id: "recipients-and-providers",
      title: "Destinataires des données et prestataires",
      paragraphs: [
        "Les données personnelles peuvent être transmises uniquement dans la mesure nécessaire aux finalités décrites aux catégories suivantes de destinataires et de prestataires effectivement utilisés par le portail :",
      ],
      bullets: [
        "Supabase — hébergement de base de données PostgreSQL, authentification des utilisateurs (Supabase Auth) et stockage de fichiers (à la fois photos publiques de réalisations et pièces jointes privées RFQ),",
        "Vercel — hébergement de l’application web, routage périphérique et journaux serveur techniques (Vercel Web Analytics n’est pas intégré dans le code de l’application),",
        "Google (Google OAuth) — uniquement lorsque l’utilisateur choisit la connexion ou l’inscription optionnelle via un compte Google (mécanisme d’authentification uniquement, sans transfert d’attribution UTM),",
        "fournisseur de messagerie SMTP — envoi d’e-mails transactionnels, notifications de demandes et réponses au formulaire de contact,",
        "Office central de statistique de Pologne — GUS (API publique du registre REGON) — récupération de données publiques d’immatriculation par numéro NIP uniquement à la demande de l’utilisateur,",
        "LanguageTool (api.languagetool.org) — vérification orthographique optionnelle en polonais uniquement lorsque l’utilisateur déclenche la fonction de correction dans le formulaire de profil d’entreprise ou d’offre,",
        "services d’acheminement des notifications push des navigateurs — uniquement pour les notifications opérationnelles adressées aux administrateurs autorisés du portail,",
        "partenaires commerciaux (p. ex. Credos ou LogiMarket) — uniquement lorsque l’utilisateur envoie volontairement une demande relative à un service partenaire via le formulaire de contact, dans la limite nécessaire au traitement de cette demande,",
        "conseils juridiques, cabinet comptable et autorités publiques — uniquement lorsque la loi l’exige ou pour la défense de droits en justice.",
      ],
      afterBulletsParagraphs: [
        "Prestataires actuellement inactifs : Google Analytics 4 (GA4), Meta Pixel, Stripe et Resend ne sont actuellement pas utilisés activement pour traiter les données des utilisateurs du portail. Toute activation ultérieure de l’un de ces outils interviendra uniquement après mise à jour distincte des informations et, lorsque requis, recueil d’un consentement distinct.",
      ],
    },
    {
      id: "international-transfers",
      title: "Transferts de données hors de l’Espace économique européen (EEE)",
      paragraphs: [
        "En raison du recours à des prestataires internationaux d’infrastructure technique et d’authentification (en particulier Vercel, Supabase ou Google en cas de connexion OAuth), certaines données peuvent être traitées en dehors de l’Espace économique européen (EEE).",
        "En cas de transfert hors EEE, le Responsable veille à ce que celui-ci s’appuie sur des garanties juridiques appropriées prévues au chapitre V du RGPD (art. 44 à 49 RGPD), telles que les décisions d’adéquation de la Commission européenne ou les Clauses Contractuelles Types (CCT/SCC), conformément aux conditions du prestataire concerné.",
        "Des informations détaillées sur les garanties de transfert appliquées par les prestataires peuvent être obtenues sur demande à kontakt@wolnemoce.com.",
      ],
    },
    {
      id: "data-retention",
      title: "Durée de conservation des données",
      paragraphs: [
        "Le Responsable applique le principe de limitation de la conservation en distinguant les données locales du navigateur et les données enregistrées dans l’infrastructure serveur :",
      ],
      bullets: [
        "données de compte, profil d’entreprise, offres, demandes de production, manifestations d’intérêt et RFQ : pendant toute la durée d’utilisation du service et d’existence du compte, puis après suppression ou fin de collaboration pendant la durée nécessaire au respect des obligations légales ainsi qu’à la constatation, l’exercice ou la défense de droits en justice,",
        "données stockées dans le navigateur : préférence de langue (wm_locale) — cookie d’une durée native de 365 jours ; choix du bandeau cookies (wm_cookie_consent) — validité de 180 jours pour le cookie et copie dans localStorage (localStorage n’expire pas automatiquement dans le navigateur ; passé 180 jours, l’application rejette le consentement expiré et ne l’utilise plus, mais la simple lecture ne supprime pas physiquement l’entrée dans localStorage — la suppression physique ou le remplacement intervient lors de l’enregistrement d’un nouveau choix, d’une invalidation après erreur d’écriture ou d’un effacement manuel des données du site par l’utilisateur) ; brouillon temporaire RFQ dans le stockage de session de l’onglet — jusqu’à l’envoi ou la fermeture de l’onglet ; ancienne entrée wm_utm — temporairement désactivée (aucun nouvel enregistrement, tandis que les anciennes entrées wm_utm sont supprimées sélectivement par l’application des cookies et de localStorage dans les limites du navigateur ; en cas de réactivation future, validité maximale de 30 jours dans la limite des 180 jours du consentement),",
        "données historiques d’attribution UTM enregistrées antérieurement dans Supabase : en mode de protection, le portail n’enregistre pas de nouvelles valeurs UTM dans les parcours d’inscription gérés ; les enregistrements antérieurs ne sont pas encore supprimés automatiquement et restent liés au compte jusqu’à la suppression du compte, le traitement d’une demande d’effacement ou la mise en place d’une procédure de rétention et d’anonymisation,",
        "correspondances de contact et signalements : pendant la durée nécessaire au traitement du dossier et à la sauvegarde d’éventuels droits,",
        "journaux techniques et de sécurité : pendant la durée nécessaire au maintien de la sécurité, au diagnostic d’erreurs et à la prévention des abus,",
        "documents comptables et fiscaux (en cas de services payants ultérieurs) : pendant la durée légale imposée par la réglementation fiscale et comptable.",
      ],
    },
    {
      id: "user-rights",
      title: "Droits des personnes concernées",
      paragraphs: [
        "Dans les conditions prévues par le RGPD, toute personne concernée dispose des droits suivants :",
      ],
      bullets: [
        "droit d’accès aux données personnelles et d’en obtenir une copie (art. 15 RGPD),",
        "droit de rectification des données inexactes ou de complétion des données incomplètes (art. 16 RGPD),",
        "droit à l’effacement — « droit à l’oubli » (art. 17 RGPD),",
        "droit à la limitation du traitement (art. 18 RGPD),",
        "droit à la portabilité des données — lorsque le traitement est automatisé et fondé sur le consentement ou un contrat (art. 20 RGPD),",
        "droit d’opposition au traitement fondé sur l’intérêt légitime du Responsable (art. 21 RGPD),",
        "droit de retirer son consentement à tout moment, sans porter atteinte à la licéité du traitement effectué avant ce retrait (art. 7, par. 3 RGPD),",
        "droit d’introduire une réclamation auprès d’une autorité de contrôle — en Pologne auprès du Président de l’Office de protection des données personnelles (UODO) et, pour les personnes résidant dans un autre État membre de l’UE, également auprès de l’autorité nationale compétente.",
      ],
      afterBulletsParagraphs: [
        `Le portail ne propose pas actuellement d’interface libre-service entièrement automatisée pour exercer l’ensemble des droits RGPD. Les demandes d’exercice de droits peuvent être adressées directement par e-mail à ${LEGAL_CONTROLLER.email} (ou par téléphone au ${LEGAL_CONTROLLER.phone}). Les préférences relatives aux cookies et à l’attribution UTM sur l’appareil peuvent en outre être modifiées à tout moment via le bouton « Paramètres cookies » en pied de page.`,
      ],
    },
    {
      id: "voluntariness-and-automated-decisions",
      title: "Caractère facultatif des données et absence de décision automatisée",
      paragraphs: [
        "La fourniture des données indiquées comme obligatoires dans les formulaires d’inscription, de profil d’entreprise, d’offre, de demande de production, de RFQ et de contact est facultative mais nécessaire pour utiliser ces fonctionnalités. La réponse à l’enquête « Comment nous avez-vous connus ? » ainsi que les consentements optionnels du bandeau cookies sont entièrement facultatifs et ne conditionnent ni la création de compte ni l’utilisation du portail.",
        "Le Responsable ne prend à l’égard des utilisateurs aucune décision fondée exclusivement sur un traitement automatisé, y compris le profilage, produisant des effets juridiques ou les affectant de manière significative de façon similaire (art. 22 RGPD).",
      ],
    },
    {
      id: "security-and-rfq-attachments",
      title: "Sécurité des données et pièces jointes RFQ",
      paragraphs: [
        "Le Responsable met en œuvre des mesures techniques et organisationnelles adaptées au risque, notamment la transmission chiffrée des données, l’authentification des utilisateurs et les contrôles d’accès en base de données. Les photos publiques de réalisations d’entreprises sont stockées dans un espace public distinct, tandis que les pièces jointes privées RFQ sont conservées dans un stockage privé accessible uniquement via des liens temporaires (Signed URLs).",
        "L’utilisateur doit protéger ses identifiants de connexion et ne pas partager les liens temporaires vers des pièces jointes avec des personnes non autorisées.",
        "Dans le cadre des demandes de devis (RFQ), l’utilisateur ne doit pas transmettre de données personnelles excessives ni de documents qu’il n’est pas autorisé à divulguer. L’utilisateur est responsable de la licéité de la transmission des plans techniques, spécifications et autres pièces jointes.",
      ],
    },
    {
      id: "changes-and-versioning",
      title: "Modifications de la Politique de confidentialité et gestion des versions",
      paragraphs: [
        "La présente Politique de confidentialité comporte un numéro de version et une date d’entrée en vigueur indiqués dans l’en-tête du document. Elle peut être mise à jour en cas d’évolution des fonctionnalités du portail, de changement de prestataires, d’activation de nouveaux outils (tels que paiements ou analytique externe) ou d’évolution législative.",
        "Le Responsable informe des modifications substantielles des règles de traitement sur le portail et, lorsque cela est justifié, par voie électronique. Les versions antérieures sont conservées dans l’historique du dépôt du projet à des fins de responsabilité.",
      ],
    },
  ],
};
