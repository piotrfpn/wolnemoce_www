import {
  LEGAL_CONTROLLER,
  type CookiePolicyDocument,
} from "../governance";

export const cookiePolicyEs: CookiePolicyDocument = {
  locale: "es",
  inventory: [
    {
      name: "sb-* (cookies de sesión de Supabase Auth)",
      purpose: "Mantener la sesión iniciada del usuario, gestionar el flujo PKCE de autenticación, autorizar el acceso al panel y proteger la cuenta.",
      category: "Estrictamente necesarias / seguridad",
      storage: "Cookie HTTP (gestionada por @supabase/ssr)",
      dataScope: "Token de acceso, token de actualización y datos de estado de sesión de autenticación.",
      retention: "Según la configuración de sesión de Supabase Auth (hasta cerrar sesión o expiración).",
      triggerCondition: "Inicio de sesión, registro o uso de áreas protegidas del portal.",
      removalCondition: "Cierre de sesión del usuario, expiración de la sesión o borrado manual en el navegador.",
      provider: "Supabase (dominio propio de la aplicación)",
    },
    {
      name: "wm_locale",
      purpose: "Recordar el idioma elegido de la interfaz del portal y mantener la coherencia lingüística en el panel de usuario.",
      category: "Estrictamente necesarias / funcionales (preferencia de idioma)",
      storage: "Cookie del navegador",
      dataScope: "Código de idioma: pl, en, de, uk, es, fr o zh.",
      retention: "365 días (31.536.000 s).",
      triggerCondition: "Selección de idioma por el usuario o acceso al panel desde un idioma elegido.",
      removalCondition: "Expiración tras 365 días o eliminación de cookies en la configuración del navegador.",
      provider: "WolneMoce (propias / first-party)",
    },
    {
      name: "wm_cookie_consent",
      purpose: "Guardar la elección del usuario en el banner de cookies, verificar la vigencia del consentimiento (esquema V3) y sincronizar el estado entre pestañas.",
      category: "Estrictamente necesarias (registro de decisión de consentimiento)",
      storage: "Cookie del navegador (fuente obligatoria) + copia espejo en localStorage",
      dataScope: "Versión del esquema (3), indicadores de consentimiento (necessary, analytics, marketing), estado activo de proveedores, marcas updatedAt y expiresAt.",
      retention: "180 días (parámetro técnico de la aplicación, no un plazo impuesto por ley).",
      triggerCondition: "Guardar una selección en el banner o en el panel «Configurar cookies».",
      removalCondition: "Expiración tras 180 días, cambio de elección, borrado de datos del sitio en el navegador o invalidación por fallo de escritura.",
      provider: "WolneMoce (propias / first-party)",
    },
    {
      name: "rfq_draft_<offerId>",
      purpose: "Conservar temporalmente el borrador de una solicitud de presupuesto (RFQ) al pasar de la vista de oferta al formulario completo de RFQ.",
      category: "Estrictamente necesarias / funcionales (formulario solicitado por el usuario)",
      storage: "sessionStorage del navegador",
      dataScope: "Campos de borrador del formulario RFQ vinculados al offerId seleccionado (nunca guardados en cookies de marketing).",
      retention: "Únicamente la duración de la sesión actual de la pestaña del navegador.",
      triggerCondition: "Introducción de datos por el usuario en el formulario RFQ inicial.",
      removalCondition: "Envío del formulario RFQ, borrado del borrador o cierre de la pestaña del navegador.",
      provider: "WolneMoce (propias / first-party)",
    },
    {
      name: "wm_utm",
      purpose: "Atribución opcional propia de origen de campaña de marketing para el registro por correo electrónico.",
      category: "Opcionales — marketing",
      storage: "Cookie del navegador + copia espejo en localStorage (sobre UTM V2)",
      dataScope: "Estrictamente 4 campos: utm_source, utm_medium, utm_campaign, utm_content y metadatos de versión (2), vinculación al consentimiento V3 y caducidad.",
      retention: "Máximo 30 días, y nunca más allá de la fecha de caducidad del consentimiento de marketing vigente (180 días).",
      triggerCondition: "Únicamente tras consentimiento de marketing V3 válido previo y presencia de parámetros UTM en la URL actual.",
      removalCondition: "Rechazo, retirada o caducidad del consentimiento de marketing, eliminación del consentimiento en otra pestaña o transcurso de 30 días.",
      provider: "WolneMoce (propias / first-party)",
    },
  ],
  sections: [
    {
      id: "operator-and-contact",
      title: "Operador del servicio y contacto",
      paragraphs: [
        `El operador del portal ${LEGAL_CONTROLLER.brand} (${LEGAL_CONTROLLER.domain}) y responsable de los datos asociados es ${LEGAL_CONTROLLER.legalName}, ${LEGAL_CONTROLLER.address}, NIP: ${LEGAL_CONTROLLER.nip}.`,
        `Para consultas relacionadas con cookies, tecnologías de almacenamiento del navegador y privacidad puede contactar por correo electrónico en ${LEGAL_CONTROLLER.email} o por teléfono en ${LEGAL_CONTROLLER.phone}.`,
      ],
    },
    {
      id: "definition-and-legal-framework",
      title: "Qué son las cookies y marco jurídico aplicable",
      paragraphs: [
        "Las cookies son pequeños archivos de texto almacenados en el dispositivo terminal del usuario por el navegador web. Funciones similares desempeñan mecanismos de almacenamiento del navegador como localStorage y sessionStorage.",
        "El almacenamiento de información o el acceso a información ya almacenada en el equipo terminal del usuario está regulado en particular por los artículos 399 y 400 de la Ley polaca de Comunicaciones Electrónicas de 12 de julio de 2024 (PKE) y, en cuanto al tratamiento de datos personales, por el Reglamento (UE) 2016/679 (RGPD).",
        "Las tecnologías estrictamente necesarias para prestar un servicio solicitado por el usuario (como mantener la sesión iniciada, recordar el idioma, guardar la decisión de consentimiento o conservar un borrador temporal de RFQ) se utilizan sin exigir un consentimiento de marketing separado. Las tecnologías opcionales requieren un consentimiento previo, informado y voluntario del usuario (modelo strict opt-in).",
      ],
    },
    {
      id: "technology-inventory",
      title: "Inventario de tecnologías efectivamente utilizadas en el portal",
      paragraphs: [
        "La siguiente tabla muestra el inventario completo de cookies y mecanismos de localStorage y sessionStorage efectivamente implementados y activos en el código actual del portal. Este documento no describe herramientas inactivas como operativas.",
      ],
    },
    {
      id: "consent-mechanism",
      title: "Mecanismo de consentimiento de cookies (esquema V3) y reglas de vigencia",
      paragraphs: [
        "El portal emplea un mecanismo de consentimiento basado en el principio strict opt-in bajo el esquema versionado V3 (CONSENT_SCHEMA_VERSION = 3). Todas las categorías opcionales (analítica y marketing) aparecen desmarcadas por defecto hasta que el usuario realiza una elección consciente.",
      ],
      bullets: [
        "El registro del consentimiento tiene una vigencia de 180 días. Se trata de un parámetro técnico de la aplicación y no de un plazo impuesto por ley.",
        "La fuente obligatoria de un consentimiento válido y persistente es la cookie wm_cookie_consent, respaldada por una copia en localStorage para la sincronización entre pestañas del navegador. Ante la ausencia de cookie, corrupción de datos, caducidad o discrepancia entre almacenamientos, la aplicación opera en modo seguro (fail-closed) y no activa mecanismos opcionales.",
        "El usuario puede aceptar categorías concretas, rechazar todas las opcionales y modificar o retirar su consentimiento en cualquier momento.",
        "Ante un cambio sustancial en el alcance o finalidad del tratamiento (p. ej., la introducción de una nueva finalidad dentro de una categoría), se incrementa la versión del esquema de consentimiento, invalidando consentimientos anteriores y solicitando una nueva decisión.",
        "Limitaciones de los navegadores: si la configuración o extensiones del navegador bloquean simultáneamente la escritura y la eliminación tanto de cookies como de localStorage, la aplicación bloquea los mecanismos opcionales en la sesión activa (runtime denial lock) y muestra un aviso de error, pero tras una recarga manual de la página no puede garantizar el borrado permanente de datos bloqueados por el propio navegador.",
      ],
    },
    {
      id: "utm-attribution-contract",
      title: "Atribución opcional de campañas UTM (sobre V2)",
      paragraphs: [
        "La atribución propia UTM sirve exclusivamente para medir desde qué campaña de marketing llegó un usuario al registro de cuenta en el portal. El mecanismo UTM se clasifica como tecnología opcional de marketing y opera bajo el siguiente contrato técnico:",
      ],
      bullets: [
        "Consentimiento requerido: los parámetros UTM no se escriben en cookies ni en localStorage antes de otorgar un consentimiento de marketing válido bajo el esquema V3. La falta de consentimiento o un consentimiento solo analítico implican la ausencia total de almacenamiento y lectura UTM.",
        "Formato y alcance mínimo de datos: los datos se almacenan exclusivamente en un sobre versionado UTM V2 vinculado a la marca temporal del consentimiento V3 vigente e incluyen como máximo cuatro campos: utm_source, utm_medium, utm_campaign y utm_content (sin copiar URLs completas ni tokens OAuth).",
        "Conservación: máximo 30 días desde la captura y nunca más allá de la fecha de caducidad del consentimiento de marketing vigente (180 días). La mera lectura no prorroga la vigencia.",
        "Sin recuperación de registros históricos: los registros antiguos sin versión V2 o capturados antes del consentimiento vigente se rechazan y nunca se restauran.",
        "Validación en el registro por correo electrónico: antes del envío del formulario de registro, el navegador y el servidor vuelven a verificar la vigencia del consentimiento V3 y la coherencia del sobre UTM V2. La ausencia de atribución nunca impide el registro ni el inicio de sesión.",
        "Sin atribución automática en Google OAuth: el registro y el inicio de sesión mediante Google OAuth no transmiten ni guardan parámetros utm_* en la base de datos.",
        "Encuesta voluntaria independiente: el desplegable «¿Cómo nos conociste?» (referral_source) del formulario de registro es una declaración voluntaria del usuario, no una cookie, y funciona con independencia del consentimiento de marketing.",
      ],
      afterBulletsParagraphs: [
        "Distinción entre dispositivo y base de datos: rechazar, retirar o dejar caducar el consentimiento de marketing elimina el registro local wm_utm de las cookies y de localStorage del navegador y detiene toda atribución futura. Sin embargo, no borra automáticamente los parámetros UTM que ya hubieran quedado guardados en la base de datos Supabase durante un registro por correo electrónico ya completado. Las solicitudes para suprimir datos de atribución almacenados en la base de datos pueden enviarse a kontakt@wolnemoce.com (véase la Política de privacidad).",
      ],
    },
    {
      id: "external-tools-status",
      title: "Estado de herramientas externas (analítica, publicidad, autenticación)",
      paragraphs: [
        "Para evitar cualquier ambigüedad sobre el alcance real de seguimiento, a continuación se distinguen claramente los mecanismos propios y las herramientas externas:",
      ],
      bullets: [
        "Atribución propia UTM (WolneMoce first-party) — implementada como función opcional de marketing, activada únicamente tras consentimiento de marketing V3 válido.",
        "Google Analytics 4 (GA4) — actualmente INACTIVO. No existe identificador de medición configurado en producción; el código prepara únicamente Basic Consent Mode (strict opt-in, sin carga de scripts antes del consentimiento analítico y con denegación permanente de las señales publicitarias ad_storage, ad_user_data y ad_personalization).",
        "Meta Pixel — actualmente INACTIVO. No existe identificador de Pixel configurado en producción; el código prepara carga strict opt-in y manejo de revocación del consentimiento.",
        "Google OAuth — mecanismo opcional de autenticación (inicio de sesión y registro), no una herramienta de analítica ni de marketing; no realiza atribución UTM automática.",
        "Vercel Web Analytics — el paquete no está instalado ni integrado en el código de la aplicación (no se carga ningún script de medición en el navegador); el estado del ajuste en la plataforma Vercel queda pendiente de confirmación separada y desactivación por decisión del titular.",
      ],
      afterBulletsParagraphs: [
        "Otorgar consentimiento de marketing en el banner de cookies abarca únicamente la categoría descrita (actualmente la atribución propia UTM) y no implica consentimiento para Google Ads, boletines, marketing directo por e-mail/SMS ni cesión de datos a proveedores inactivos. Cualquier activación futura de GA4, Meta Pixel u otras herramientas externas requerirá una decisión separada, revisión informativa y actualización del consentimiento.",
      ],
    },
    {
      id: "supabase-auth-and-infrastructure",
      title: "Supabase Auth, infraestructura y enlaces Signed URLs",
      paragraphs: [
        "Los mecanismos de sesión de Supabase Auth (@supabase/ssr) son estrictamente necesarios para mantener la sesión iniciada, proteger el acceso al panel de usuario y resguardar los formularios frente a accesos no autorizados.",
        "Los proveedores de infraestructura (Vercel y Supabase) pueden tratar parámetros técnicos de red y registros del servidor necesarios para el enrutamiento, la disponibilidad y la protección frente a ataques y abusos.",
        "Los enlaces de acceso temporal (Signed URLs) empleados para descargar de forma segura adjuntos privados de RFQ e imágenes no son cookies ni tecnologías de seguimiento.",
      ],
    },
    {
      id: "managing-and-withdrawing-consent",
      title: "Gestión de consentimientos y eliminación de cookies",
      paragraphs: [
        "El usuario puede abrir el panel de configuración en cualquier momento, ajustar las categorías seleccionadas o retirar completamente el consentimiento otorgado sin afectar al acceso a las funciones básicas del portal.",
        "Al retirar el consentimiento, la aplicación elimina selectivamente las cookies opcionales accesibles y los registros locales asociados a la categoría retirada (incluido wm_utm al retirar el marketing y, en caso de futura activación de herramientas externas, las cookies analíticas y de marketing accesibles como _ga, _ga_*, _gid, _gat, _fbp, _fbc), sin alterar las cookies de sesión de Supabase, la preferencia de idioma wm_locale ni los borradores de RFQ.",
        "La aplicación no puede eliminar técnicamente cookies pertenecientes a dominios externos de terceros ni cookies marcadas con el atributo HttpOnly; el usuario puede eliminarlas adicionalmente desde la configuración de su navegador web.",
      ],
    },
    {
      id: "effects-of-disabling-storage",
      title: "Consecuencias de desactivar cookies y almacenamiento del navegador",
      paragraphs: [
        "Rechazar o retirar consentimientos opcionales no restringe la consulta de ofertas, la publicación de solicitudes, el registro de cuentas, el inicio de sesión por correo electrónico ni el acceso mediante Google OAuth.",
        "Por el contrario, desactivar en el navegador las cookies estrictamente necesarias o el almacenamiento local puede impedir el inicio de sesión, el mantenimiento de sesión en el panel de usuario, la conservación del idioma seleccionado o el guardado persistente de la decisión del banner de cookies.",
      ],
    },
    {
      id: "changes-and-versioning",
      title: "Modificaciones de la Política de cookies y control de versiones",
      paragraphs: [
        "Esta Política de cookies incluye un identificador de documento, número de versión y fecha de entrada en vigor en su encabezado. Se actualiza antes de incorporar nuevas categorías de tecnologías, cambiar de proveedores o activar herramientas sujetas a consentimiento.",
        "El historial de versiones anteriores del documento se conserva en el repositorio del proyecto con fines de responsabilidad proactiva.",
      ],
    },
  ],
};
