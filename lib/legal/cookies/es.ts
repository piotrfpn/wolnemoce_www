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
      purpose: "Guardar la elección del usuario en el banner de cookies, verificar la vigencia de la decisión (esquema V3) y sincronizar el estado entre pestañas.",
      category: "Estrictamente necesarias (registro de decisión de consentimiento)",
      storage: "Cookie del navegador (fuente obligatoria) + copia en localStorage",
      dataScope: "Versión del esquema (3), elección de categorías (necesarias, analíticas, marketing), estado activo de herramientas y fechas de guardado y caducidad.",
      retention: "La vigencia del consentimiento es de 180 días (parámetro técnico de la aplicación, no un plazo legal). La cookie tiene una duración nativa de 180 días en el navegador, mientras que localStorage no caduca automáticamente — una vez vencido el plazo, la aplicación rechaza el consentimiento inválido y deja de utilizarlo, pero la mera lectura no borra físicamente la entrada de localStorage.",
      triggerCondition: "Guardar una selección en el banner o en el panel «Configurar cookies».",
      removalCondition: "Vencimiento de la vigencia tras 180 días (sin uso posterior), sustitución física al guardar una nueva elección, invalidación por error de escritura o borrado manual de datos del sitio por el usuario en el navegador.",
      provider: "WolneMoce (propias)",
    },
    {
      name: "rfq_draft_<offerId>",
      purpose: "Conservar temporalmente el borrador de una solicitud de presupuesto (RFQ) al pasar de la vista de oferta al formulario completo de RFQ.",
      category: "Estrictamente necesarias / funcionales (formulario solicitado por el usuario)",
      storage: "sessionStorage del navegador",
      dataScope: "Campos de borrador del formulario RFQ vinculados a la oferta seleccionada (nunca guardados en cookies de marketing).",
      retention: "Únicamente la duración de la sesión actual de la pestaña del navegador.",
      triggerCondition: "Introducción de datos por el usuario en el formulario RFQ inicial.",
      removalCondition: "Envío del formulario RFQ, borrado del borrador o cierre de la pestaña del navegador.",
      provider: "WolneMoce (propias)",
    },
    {
      name: "wm_utm",
      purpose: "Mecanismo histórico — la atribución automática de campañas UTM está temporalmente desactivada; esta entrada solo es objeto de limpieza selectiva de registros antiguos.",
      category: "Opcionales — marketing (ACTUALMENTE INACTIVO / limpieza histórica)",
      storage: "Cookie del navegador + copia en localStorage (sobre UTM V2 ante futura reactivación)",
      dataScope: "Actualmente no se escriben nuevos datos. En caso de reactivación futura, como máximo 4 campos: utm_source, utm_medium, utm_campaign, utm_content y metadatos de vigencia.",
      retention: "Sin nuevos registros actualmente — las entradas antiguas se eliminan selectivamente al cargar la aplicación (localStorage no tiene expiración nativa del navegador). Ante reactivación futura: máximo 30 días (duración nativa de cookie), nunca superior a los 180 días del consentimiento.",
      triggerCondition: "Actualmente NO SE ACTIVA (modo de protección OFF — no se crean nuevas entradas con independencia del consentimiento).",
      removalCondition: "Limpieza selectiva automática por la aplicación en modo de protección (dentro de las capacidades del navegador) o borrado manual de datos del sitio.",
      provider: "WolneMoce (propias)",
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
        "La siguiente tabla muestra el inventario completo de cookies y mecanismos de almacenamiento del navegador utilizados en el portal, señalando claramente las tecnologías actualmente inactivas (incluido el mecanismo wm_utm temporalmente desactivado, sujeto solo a limpieza selectiva).",
      ],
    },
    {
      id: "consent-mechanism",
      title: "Mecanismo de consentimiento de cookies (esquema V3) y reglas de vigencia",
      paragraphs: [
        "El portal emplea un mecanismo de consentimiento basado en el principio strict opt-in bajo el esquema versionado V3. Dado que actualmente todas las herramientas opcionales (analítica GA4, Meta Pixel y atribución automática UTM) están inactivas, el portal utiliza únicamente tecnologías necesarias y no solicita consentimiento para fines futuros indefinidos.",
      ],
      bullets: [
        "La decisión registrada tiene una vigencia de 180 días (parámetro técnico de la aplicación, no impuesto por ley). La cookie wm_cookie_consent tiene una duración nativa de 180 días en el navegador, mientras que la copia en localStorage no caduca automáticamente — transcurrida su vigencia, la aplicación rechaza el consentimiento inválido y deja de utilizarlo (solicitando una nueva elección), pero la mera lectura no elimina físicamente la entrada de localStorage; la eliminación física o sustitución ocurre al guardar una nueva elección, al invalidarse por error de escritura o al borrar el usuario los datos del sitio. Por separado, la aplicación realiza la limpieza física selectiva de entradas históricas de wm_utm en cookies y localStorage dentro de las capacidades del navegador.",
        "La fuente principal de la elección guardada es la cookie wm_cookie_consent, respaldada por una copia en localStorage para sincronizar pestañas. Ante ausencia, corrupción, caducidad o discrepancia entre almacenamientos, la aplicación no activa ninguna herramienta opcional.",
        "Todas las categorías opcionales aparecen desmarcadas por defecto y permanecen inactivas mientras no haya ninguna herramienta activa en ellas. El usuario puede abrir en cualquier momento la configuración de cookies y confirmar solo las tecnologías necesarias.",
        "La futura activación de cualquier herramienta analítica o de marketing, o un cambio de finalidad, exigirá información previa actualizada y un nuevo consentimiento expreso — elecciones previas no autorizan activaciones futuras.",
        "Limitaciones de los navegadores: si la configuración o extensiones bloquean la escritura o eliminación de cookies y localStorage, la aplicación bloquea las herramientas opcionales en la sesión activa y muestra un aviso de error, pero no puede garantizar el borrado físico permanente de datos bloqueados por el propio navegador.",
      ],
    },
    {
      id: "utm-attribution-contract",
      title: "Atribución de campañas UTM temporalmente desactivada (sobre V2)",
      paragraphs: [
        "La atribución automática de campañas UTM es una función de marketing preparada que permanece temporalmente desactivada en modo de protección. El portal no la ejecuta ni en el navegador ni en los flujos gestionados de registro en el servidor:",
      ],
      bullets: [
        "Sin nuevos registros: el portal no captura nuevos parámetros UTM de las direcciones de página ni guarda nuevas entradas wm_utm en cookies ni en localStorage — incluso si el usuario otorgó anteriormente consentimiento de marketing.",
        "Limpieza selectiva de registros antiguos: al cargar la aplicación, las posibles entradas antiguas wm_utm en cookies y localStorage se eliminan selectivamente (en la medida en que el navegador lo permita) sin afectar sesiones de acceso, la preferencia de idioma wm_locale, wm_cookie_consent ni borradores de RFQ, y sin modificar los parámetros de URL.",
        "Protección en registro por correo electrónico y Google OAuth: en modo de protección el servidor ignora los parámetros UTM durante el registro por correo electrónico y Google OAuth no realiza atribución UTM automática. La falta de atribución nunca impide registrarse ni iniciar sesión.",
        "Encuesta voluntaria independiente: el usuario puede indicar voluntariamente cómo conoció el servicio durante el registro o una sola vez tras iniciar sesión en el panel de usuario («¿Cómo nos conociste?» / referral_source). Responder no es obligatorio y la encuesta puede omitirse. El registro de la respuesta o de la omisión no es una cookie, funciona de manera independiente y también evita que la encuesta vuelva a mostrarse.",
        "Reglas conservadas para una eventual reactivación futura: el código protegido (consentimiento de marketing V3, sobre UTM V2 limitado a 4 campos utm_source, utm_medium, utm_campaign, utm_content, vigencia máxima de 30 días sin superar los 180 días del consentimiento y rechazo de registros antiguos) permanece inactivo y no puede habilitarse mediante parámetros URL, cookies ni variables de entorno.",
      ],
      afterBulletsParagraphs: [
        "Distinción entre dispositivo y base de datos Supabase: desactivar temporalmente UTM y limpiar wm_utm en el navegador no significa que el portal nunca haya tratado UTM anteriormente ni que los registros históricos hayan sido borrados automáticamente de Supabase. Las cuentas creadas antes pueden seguir conservando campos UTM históricos; las solicitudes de supresión pueden enviarse a kontakt@wolnemoce.com (véase la Política de privacidad).",
      ],
    },
    {
      id: "external-tools-status",
      title: "Estado de herramientas externas (analítica, publicidad, autenticación)",
      paragraphs: [
        "Para evitar cualquier ambigüedad sobre el alcance real de seguimiento, a continuación se distinguen claramente los mecanismos propios y las herramientas externas:",
      ],
      bullets: [
        "Atribución propia UTM (WolneMoce) — actualmente TEMPORALMENTE INACTIVA (modo de protección OFF; sin nuevos registros, solo limpieza selectiva de entradas antiguas en el navegador).",
        "Google Analytics 4 (GA4) — actualmente INACTIVO. No existe identificador de medición configurado en producción; el código prepara únicamente Basic Consent Mode (strict opt-in, sin carga de scripts antes del consentimiento analítico y con denegación permanente de las señales publicitarias ad_storage, ad_user_data y ad_personalization).",
        "Meta Pixel — actualmente INACTIVO. No existe identificador de Pixel configurado en producción; el código prepara carga strict opt-in y manejo de revocación del consentimiento.",
        "Google OAuth — mecanismo opcional de autenticación (inicio de sesión y registro), no una herramienta de analítica ni de marketing; no realiza atribución UTM automática.",
        "Vercel Web Analytics — el paquete no está instalado ni integrado en el código de la aplicación (no se carga ningún script de medición en el navegador); el estado del ajuste en la plataforma Vercel queda pendiente de confirmación separada y desactivación por decisión del titular.",
      ],
      afterBulletsParagraphs: [
        "Las preferencias del banner de cookies nunca constituyen consentimiento para Google Ads, boletines, marketing directo por e-mail/SMS ni cesión de datos a proveedores inactivos. Cualquier activación futura de UTM, GA4, Meta Pixel u otras herramientas requerirá una decisión separada, información actualizada y un nuevo consentimiento.",
      ],
    },
    {
      id: "supabase-auth-and-infrastructure",
      title: "Supabase Auth, infraestructura y enlaces Signed URLs",
      paragraphs: [
        "Los mecanismos de sesión de Supabase Auth son estrictamente necesarios para mantener la sesión iniciada, proteger el acceso al panel de usuario y resguardar los formularios frente a accesos no autorizados.",
        "Los proveedores de infraestructura (Vercel y Supabase) pueden tratar parámetros técnicos de red y registros del servidor necesarios para el enrutamiento, la disponibilidad y la protección frente a ataques y abusos.",
        "Las fotografías públicas de proyectos empresariales se almacenan en un espacio público de Supabase Storage (company-project-images) sin enlaces temporales. Los enlaces de acceso temporal (Signed URLs) se emplean únicamente para adjuntos privados de RFQ y no son cookies ni tecnologías de seguimiento.",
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
