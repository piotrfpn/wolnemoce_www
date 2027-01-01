import {
  LEGAL_CONTROLLER,
  type PrivacyPolicyDocument,
} from "../governance";

export const privacyPolicyEs: PrivacyPolicyDocument = {
  locale: "es",
  sections: [
    {
      id: "controller-and-contact",
      title: "Responsable del tratamiento y contacto",
      paragraphs: [
        `El responsable del tratamiento de los datos personales tratados en el portal ${LEGAL_CONTROLLER.brand} (${LEGAL_CONTROLLER.domain}) es ${LEGAL_CONTROLLER.legalName}, ${LEGAL_CONTROLLER.address}, NIP: ${LEGAL_CONTROLLER.nip}.`,
        `Para cuestiones relacionadas con la protección de datos personales y el ejercicio de los derechos reconocidos en el RGPD, puede ponerse en contacto directamente con el Responsable por correo electrónico en ${LEGAL_CONTROLLER.email} o por teléfono en ${LEGAL_CONTROLLER.phone}.`,
        "El Responsable no ha designado un Delegado de Protección de Datos (DPO); todas las consultas sobre privacidad se atienden directamente a través del canal de contacto indicado.",
      ],
    },
    {
      id: "scope-and-b2b-model",
      title: "Alcance del documento y carácter B2B del portal",
      paragraphs: [
        `La presente Política de privacidad describe las normas aplicables al tratamiento de datos personales en el sitio ${LEGAL_CONTROLLER.domain}, que conecta empresas que buscan socios industriales y subcontratistas con plantas que disponen de capacidad productiva libre.`,
        "WolneMoce opera en un modelo B2B (business-to-business). Aunque los datos de personas jurídicas por sí mismos no constituyen generalmente datos personales, en la práctica del uso del portal se tratan datos de personas físicas — en particular empresarios individuales, administradores, propietarios, apoderados, empleados y personas de contacto que representan a empresas.",
        "Las normas relativas a las cookies y tecnologías de almacenamiento local en el navegador se detallan en una Política de cookies independiente.",
      ],
    },
    {
      id: "data-subjects",
      title: "Categorías de interesados",
      paragraphs: [
        "El tratamiento de datos en el portal puede afectar en particular a las siguientes categorías de personas:",
      ],
      bullets: [
        "propietarios de empresas y empresarios individuales,",
        "empleados, representantes empresariales y operadores de cuentas de empresa,",
        "personas de contacto indicadas en perfiles de empresa, ofertas y solicitudes de presupuesto (RFQ),",
        "usuarios que publican solicitudes de producción y empresas que manifiestan interés en dichas solicitudes,",
        "personas que se ponen en contacto con el Responsable mediante el formulario de contacto, correo electrónico o teléfono, incluidas las personas que notifican infracciones.",
      ],
    },
    {
      id: "data-categories",
      title: "Categorías de datos tratados",
      paragraphs: [
        "El alcance de los datos tratados depende de las funcionalidades del portal utilizadas por el usuario:",
      ],
      bullets: [
        "datos identificativos y de contacto: nombre y apellidos, correo electrónico profesional o facilitado, número de teléfono, cargo y datos de la persona de contacto,",
        "datos empresariales: denominación social, NIP, REGON, KRS, domicilio social, sector, alcance de servicios, descripción de la actividad, sitio web y datos registrales públicos consultados a petición del usuario en el registro polaco GUS (REGON) mediante el número NIP,",
        "contenidos comerciales: ofertas de capacidad productiva libre, descripciones y fotografías de proyectos de ejemplo, solicitudes de presupuesto (RFQ), solicitudes de producción (título, sector, tipo de servicio, descripción de la necesidad, parámetros, plazo, ubicación general, región preferida y presupuesto opcional) y manifestaciones de interés,",
        "archivos adjuntos de RFQ y metadatos de los archivos cargados en las consultas,",
        "respuesta voluntaria a la encuesta sobre el origen de captación («¿Cómo nos conociste?» — campo referral_source), facilitada con independencia del consentimiento de marketing,",
        "datos opcionales de atribución de campañas UTM (utm_source, utm_medium, utm_campaign, utm_content) — únicamente en el registro por correo electrónico y solo cuando el usuario haya otorgado previamente un consentimiento de marketing válido bajo el esquema V3,",
        "datos técnicos y de autenticación: identificadores de cuenta Supabase (p. ej., user_id, company_id), datos de sesión, registros del servidor, dirección IP, información del navegador, así como estados de moderación y notas administrativas.",
      ],
      afterBulletsParagraphs: [
        "El portal no procesa actualmente pagos en línea ni tarjetas bancarias (la integración con Stripe está inactiva). Si en el futuro se activan pagos o facturación, esta Política de privacidad se actualizará antes de su puesta en marcha.",
      ],
    },
    {
      id: "purposes-and-legal-bases",
      title: "Finalidades y bases jurídicas del tratamiento",
      paragraphs: [
        "El Responsable asigna una base jurídica diferenciada a cada finalidad de tratamiento. La aceptación de los Términos del servicio no constituye un consentimiento global para todas las operaciones de tratamiento de datos, y la persona que representa a una empresa no se equipara automáticamente a la parte contratante de cada contrato celebrado por dicha empresa.",
      ],
      bullets: [
        "Gestión de cuentas de usuario y prestación de servicios electrónicos del portal: art. 6.1.b) RGPD (para empresarios personas físicas que celebran el contrato de servicios) o art. 6.1.f) RGPD (para empleados y representantes de personas jurídicas — interés legítimo en la ejecución del contrato B2B con la entidad representada y la gestión de la cuenta).",
        "Gestión del perfil de empresa, publicación de ofertas y solicitudes de producción, tramitación de RFQ, manifestaciones de interés y consulta opcional de datos registrales en GUS a petición del usuario: art. 6.1.b) RGPD o art. 6.1.f) RGPD (prestación de funcionalidades del portal B2B y comunicación entre empresas).",
        "Gestión de archivos adjuntos de RFQ y acceso temporal a archivos privados (Signed URLs): art. 6.1.b) RGPD o art. 6.1.f) RGPD (intercambio seguro de documentación empresarial).",
        "Seguridad informática, registros técnicos, moderación de contenidos, prevención de abusos y notificaciones operativas para administradores del portal: art. 6.1.f) RGPD (interés legítimo del Responsable en proteger el servicio, las cuentas y los usuarios).",
        "Atención de consultas del formulario de contacto, denuncias de infracciones, reclamaciones y consultas sobre servicios de socios (p. ej., Credos o LogiMarket — únicamente a solicitud expresa del usuario): art. 6.1.b) RGPD (medidas precontractuales) o art. 6.1.f) RGPD (gestión de correspondencia comercial).",
        "Encuesta voluntaria «¿Cómo nos conociste?» (referral_source): art. 6.1.f) RGPD (interés legítimo en una evaluación básica y agregada de los canales de captación a partir de información facilitada voluntariamente por el usuario).",
        "Atribución de marketing UTM opcional durante el registro por correo electrónico: art. 6.1.a) RGPD (consentimiento de marketing previo y voluntario del usuario bajo el esquema V3) en relación con el art. 399 de la Ley polaca de Comunicaciones Electrónicas (PKE) respecto al almacenamiento en el equipo terminal.",
        "Formulación, ejercicio o defensa de reclamaciones legales: art. 6.1.f) RGPD.",
        "Obligaciones legales, contables y fiscales (únicamente en la medida en que surjan liquidaciones de pago u obligaciones legales de conservación documental): art. 6.1.c) RGPD.",
      ],
    },
    {
      id: "production-requests-and-visibility",
      title: "Solicitudes de producción, manifestaciones de interés y visibilidad de datos",
      paragraphs: [
        "Las vistas públicas de solicitudes de producción muestran únicamente la información necesaria para valorar el alcance del encargo, como título, sector, tipo de servicio, descripción de la necesidad, parámetros, plazo, ubicación general, presupuesto opcional y estado público de la solicitud.",
        "La vista pública no revela datos de contacto del solicitante, identificadores técnicos internos (user_id, company_id, capacity_request_id), notas administrativas ni motivos de rechazo en moderación.",
        "Cuando una empresa manifiesta interés en una solicitud de producción, se ponen a disposición del autor de la solicitud en el panel de usuario datos limitados de la empresa interesada (nombre de la empresa, ubicación general, sector, estado de verificación y fecha de manifestación) para evaluar una posible cooperación B2B. Los datos de contacto detallados no se publican automáticamente de forma pública.",
        "Alcance de la verificación de empresas: el tratamiento de datos registrales para la verificación empresarial y la eventual indicación de una empresa como «Verificada» significan exclusivamente que el Operador ha verificado sus datos registrales. Dicha verificación no constituye una recomendación de la empresa, ni una confirmación de su fiabilidad comercial, solvencia, capacidad productiva, competencia técnica, certificados o autorizaciones, ni tampoco una garantía de calidad de los productos o servicios o del cumplimiento de obligaciones comerciales.",
      ],
    },
    {
      id: "company-projects",
      title: "Descripciones y fotografías de proyectos de ejemplo",
      paragraphs: [
        "El usuario o la empresa puede añadir en su perfil descripciones y fotografías de proyectos realizados que, tras superar la moderación, podrán ser visibles públicamente en la página del perfil empresarial.",
      ],
      bullets: [
        "Las fotografías de proyectos se almacenan en la infraestructura de Supabase Storage.",
        "El usuario no debe incluir datos personales de terceros, datos de clientes ni materiales sujetos a acuerdos de confidencialidad (NDA) sin la base jurídica o el consentimiento requeridos.",
        "El contenido publicado debe limitarse a la información que la empresa tiene derecho a divulgar públicamente.",
      ],
    },
    {
      id: "utm-attribution-and-no-ad-profiling",
      title: "Atribución UTM opcional y ausencia de elaboración de perfiles publicitarios",
      paragraphs: [
        "El portal no ejecuta actualmente herramientas externas de analítica ni publicidad: Google Analytics 4 (GA4) y Meta Pixel permanecen inactivos. El servicio no realiza elaboración de perfiles publicitarios, remarketing ni venta de datos a entidades publicitarias.",
        "WolneMoce dispone de un mecanismo opcional propio de atribución de campañas UTM (limitado estrictamente a cuatro parámetros: utm_source, utm_medium, utm_campaign, utm_content). Los parámetros UTM no se almacenan en el dispositivo ni se utilizan sin el consentimiento de marketing previo y válido bajo el esquema V3 (desmarcado por defecto).",
        "Durante el registro por correo electrónico, únicamente cuando exista consentimiento V3 válido y un sobre UTM V2 válido (máximo 30 días y nunca superior a la vigencia de 180 días del consentimiento), los parámetros UTM verificados pueden guardarse en la base de datos Supabase asociados a la cuenta (en los metadatos de cuenta Auth y en la tabla profiles). El registro y el inicio de sesión mediante Google OAuth no utilizan actualmente atribución UTM automática.",
        "Debe distinguirse claramente entre los datos almacenados en el dispositivo del usuario y los datos guardados previamente en la base de datos Supabase: retirar el consentimiento de marketing en la configuración de cookies elimina el registro local wm_utm del dispositivo y detiene cualquier atribución futura, pero no borra automáticamente los valores guardados previamente en la cuenta en Supabase. Para solicitar la supresión de datos de atribución ya registrados en su cuenta, puede escribir a kontakt@wolnemoce.com.",
      ],
    },
    {
      id: "operational-logs-notifications-and-security",
      title: "Datos operativos, registros y notificaciones administrativas",
      paragraphs: [
        "Para garantizar la estabilidad y seguridad, el servicio trata datos técnicos y operativos derivados del funcionamiento habitual de la aplicación, incluidos registros del servidor, eventos técnicos básicos, estados de moderación y controles frente a abusos.",
        "Para administradores autorizados que hayan iniciado sesión en el portal pueden funcionar notificaciones push operativas en el navegador (Web Push) que avisan sobre nuevas consultas de contacto, registros o actividad sujeta a moderación. Este mecanismo no instala notificaciones push ni archivos de seguimiento en los dispositivos de los usuarios finales.",
        "El tratamiento operativo tiene como única finalidad el mantenimiento, la seguridad y la moderación del portal B2B, y no el seguimiento publicitario de los usuarios.",
      ],
    },
    {
      id: "recipients-and-providers",
      title: "Destinatarios de datos y proveedores de servicios",
      paragraphs: [
        "Los datos personales podrán comunicarse únicamente en la medida necesaria para las finalidades descritas a las siguientes categorías de destinatarios y proveedores efectivamente utilizados en el portal:",
      ],
      bullets: [
        "Supabase — alojamiento de base de datos PostgreSQL, autenticación de usuarios (Supabase Auth) y almacenamiento privado de archivos (Supabase Storage),",
        "Vercel — alojamiento de la aplicación web, enrutamiento en el borde y registros técnicos del servidor (Vercel Web Analytics no está integrado en el código de la aplicación),",
        "Google (Google OAuth) — únicamente cuando el usuario opta por iniciar sesión o registrarse mediante una cuenta de Google (mecanismo de autenticación exclusivamente, sin transferencia de atribución UTM),",
        "proveedor de correo electrónico SMTP — envío de mensajes transaccionales, notificaciones de consultas y respuestas al formulario de contacto,",
        "Oficina Central de Estadística de Polonia — GUS (API pública del registro REGON) — consulta de datos registrales públicos empresariales por número NIP exclusivamente a petición del usuario,",
        "LanguageTool (api.languagetool.org) — corrección ortográfica opcional en polaco únicamente cuando el usuario activa la función de revisión en el formulario de perfil de empresa o de oferta,",
        "servicios de entrega de notificaciones push de navegadores — exclusivamente para notificaciones operativas dirigidas a administradores autorizados del portal,",
        "socios comerciales (p. ej., Credos o LogiMarket) — únicamente cuando el usuario envía conscientemente una consulta sobre un servicio de socios mediante el formulario de contacto, en la medida necesaria para atender dicha consulta,",
        "asesores jurídicos, asesoría contable y autoridades públicas — únicamente cuando lo exija la ley o resulte necesario para la defensa de reclamaciones.",
      ],
      afterBulletsParagraphs: [
        "Proveedores actualmente inactivos: Google Analytics 4 (GA4), Meta Pixel, Stripe y Resend no se utilizan actualmente de forma activa para tratar datos de los usuarios del portal. Cualquier activación futura de alguna de estas herramientas requerirá una actualización previa de la documentación y, cuando proceda, un consentimiento separado del usuario.",
      ],
    },
    {
      id: "international-transfers",
      title: "Transferencias de datos fuera del Espacio Económico Europeo (EEE)",
      paragraphs: [
        "Debido al uso de proveedores internacionales de infraestructura técnica y autenticación (en particular Vercel, Supabase o Google en el acceso mediante OAuth), determinados datos pueden tratarse fuera del Espacio Económico Europeo (EEE).",
        "En caso de transferencias fuera del EEE, el Responsable procura garantizar la aplicación de las garantías legales adecuadas previstas en el capítulo V del RGPD (arts. 44–49 RGPD), tales como decisiones de adecuación de la Comisión Europea o Cláusulas Contractuales Tipo (SCC), conforme a las condiciones del proveedor correspondiente.",
        "Puede obtener información detallada sobre las garantías de transferencia aplicadas actualmente por los proveedores escribiendo a kontakt@wolnemoce.com.",
      ],
    },
    {
      id: "data-retention",
      title: "Plazo de conservación de los datos",
      paragraphs: [
        "El Responsable aplica el principio de limitación del plazo de conservación, distinguiendo entre datos locales en el navegador y datos almacenados en la infraestructura de servidor:",
      ],
      bullets: [
        "datos de cuenta, perfil de empresa, ofertas, solicitudes de producción, manifestaciones de interés y RFQ: durante el tiempo de uso del servicio y vigencia de la cuenta y, tras su supresión o cese de la colaboración, durante el plazo necesario para cumplir obligaciones legales y formular, ejercer o defender reclamaciones,",
        "datos opcionales de atribución UTM almacenados en el dispositivo (wm_utm): máximo 30 días, y nunca más allá de la vigencia del consentimiento (180 días) o hasta su retirada; registro de consentimiento (wm_cookie_consent): 180 días; preferencia de idioma (wm_locale): 365 días; borrador temporal de RFQ en sessionStorage: hasta el envío del formulario o el cierre de la pestaña del navegador,",
        "datos opcionales de atribución UTM guardados en la base de datos Supabase durante el registro por correo electrónico: el portal no ejecuta actualmente un borrado periódico automático de estos campos en la base de datos, por lo que permanecen vinculados al registro de la cuenta hasta la supresión de la cuenta, la atención de una solicitud de supresión del usuario o la implantación de una política de retención automatizada,",
        "correspondencia de contacto e incidencias: durante el tiempo necesario para atender el asunto y salvaguardar posibles reclamaciones,",
        "registros técnicos y de seguridad: durante el tiempo necesario para mantener la seguridad, diagnosticar errores y prevenir abusos,",
        "documentación contable y fiscal (si en el futuro existieran servicios de pago): durante el plazo exigido por la normativa fiscal y contable aplicable.",
      ],
    },
    {
      id: "user-rights",
      title: "Derechos de los interesados",
      paragraphs: [
        "En los términos previstos por el RGPD, toda persona interesada tiene los siguientes derechos:",
      ],
      bullets: [
        "derecho de acceso a los datos personales y a obtener una copia de los mismos (art. 15 RGPD),",
        "derecho de rectificación de datos inexactos o de completar datos incompletos (art. 16 RGPD),",
        "derecho de supresión — «derecho al olvido» (art. 17 RGPD),",
        "derecho a la limitación del tratamiento (art. 18 RGPD),",
        "derecho a la portabilidad de los datos — cuando el tratamiento sea automatizado y se base en el consentimiento o en un contrato (art. 20 RGPD),",
        "derecho de oposición al tratamiento basado en el interés legítimo del Responsable (art. 21 RGPD),",
        "derecho a retirar el consentimiento en cualquier momento, sin que ello afecte a la licitud del tratamiento previo a su retirada (art. 7.3 RGPD),",
        "derecho a presentar una reclamación ante una autoridad de control — en Polonia ante el Presidente de la Oficina de Protección de Datos Personales (UODO) y, para residentes en otros Estados miembros de la UE, también ante la autoridad nacional de control competente.",
      ],
      afterBulletsParagraphs: [
        `El portal no ofrece actualmente un panel de autoservicio totalmente automatizado para ejercer todos los derechos RGPD. Las solicitudes para ejercer sus derechos pueden enviarse directamente por correo electrónico a ${LEGAL_CONTROLLER.email} (o por teléfono al ${LEGAL_CONTROLLER.phone}). Asimismo, las preferencias sobre cookies y atribución UTM en el dispositivo pueden gestionarse en cualquier momento mediante el botón «Configurar cookies» situado en el pie de página del portal.`,
      ],
    },
    {
      id: "voluntariness-and-automated-decisions",
      title: "Carácter voluntario de los datos y ausencia de decisiones automatizadas",
      paragraphs: [
        "Facilitar los datos marcados como obligatorios en los formularios de registro, perfil de empresa, ofertas, solicitudes de producción, RFQ y contacto es voluntario, pero necesario para utilizar dichas funciones. Responder a la encuesta «¿Cómo nos conociste?» y otorgar consentimientos opcionales en el banner de cookies es completamente voluntario y no condiciona la creación de una cuenta ni el uso del portal.",
        "El Responsable no adopta frente a los usuarios decisiones basadas únicamente en el tratamiento automatizado, incluida la elaboración de perfiles, que produzcan efectos jurídicos o les afecten significativamente de modo similar (art. 22 RGPD).",
      ],
    },
    {
      id: "security-and-rfq-attachments",
      title: "Seguridad de los datos y archivos adjuntos de RFQ",
      paragraphs: [
        "El Responsable aplica medidas técnicas y organizativas adecuadas al riesgo, entre ellas transmisión cifrada de datos, autenticación de usuarios, control de acceso a nivel de fila en base de datos (Row Level Security — RLS), almacenamiento privado de archivos y enlaces de acceso temporales (Signed URLs).",
        "El usuario debe proteger sus credenciales de acceso y no compartir enlaces temporales de archivos adjuntos con personas no autorizadas.",
        "En las solicitudes de presupuesto (RFQ), el usuario no debe enviar datos personales excesivos ni documentación para cuya divulgación no cuente con autorización. El usuario es responsable de la licitud de la entrega de planos técnicos, especificaciones y otros adjuntos.",
      ],
    },
    {
      id: "changes-and-versioning",
      title: "Modificaciones de la Política de privacidad y control de versiones",
      paragraphs: [
        "Esta Política de privacidad incluye un número de versión y una fecha de entrada en vigor visibles en el encabezado del documento. El documento podrá actualizarse ante el desarrollo de funcionalidades del portal, cambios de proveedores, activación de nuevas herramientas (como pagos o analítica externa) o modificaciones normativas.",
        "El Responsable informará sobre cambios sustanciales en las normas de tratamiento de datos en el sitio web y, cuando proceda, por vía electrónica. Las versiones anteriores del documento se conservan en el historial del repositorio del proyecto con fines de responsabilidad proactiva.",
      ],
    },
  ],
};
