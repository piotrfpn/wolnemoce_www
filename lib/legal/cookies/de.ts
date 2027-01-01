import {
  LEGAL_CONTROLLER,
  type CookiePolicyDocument,
} from "../governance";

export const cookiePolicyDe: CookiePolicyDocument = {
  locale: "de",
  inventory: [
    {
      name: "sb-* (Supabase-Auth-Sitzungscookies)",
      purpose: "Aufrechterhaltung der angemeldeten Nutzersitzung, Abwicklung des PKCE-Authentifizierungsablaufs, Autorisierung des Panel-Zugriffs und Kontoschutz.",
      category: "Unbedingt erforderlich / Sicherheit",
      storage: "HTTP-Cookie (verwaltet durch @supabase/ssr)",
      dataScope: "Zugriffstoken, Aktualisierungstoken sowie Sitzungsstatusdaten der Authentifizierung.",
      retention: "Gemäß Konfiguration der Supabase-Auth-Sitzung (bis zur Abmeldung oder zum Sitzungsablauf).",
      triggerCondition: "Anmeldung, Registrierung oder Nutzung geschützter Portalbereiche.",
      removalCondition: "Abmeldung durch den Nutzer, Ablauf der Sitzung oder manuelles Löschen von Cookies im Browser.",
      provider: "Supabase (eigene Anwendungsdomain)",
    },
    {
      name: "wm_locale",
      purpose: "Speicherung der gewählten Portalsprache sowie konsistenter Sprachdarstellung im Nutzerpanel.",
      category: "Unbedingt erforderlich / funktional (Spracheinstellung)",
      storage: "Browser-Cookie",
      dataScope: "Sprachcode: pl, en, de, uk, es, fr oder zh.",
      retention: "365 Tage (31.536.000 s).",
      triggerCondition: "Auswahl einer Sprachversion durch den Nutzer oder Wechsel in das Panel aus einem gewählten Locale.",
      removalCondition: "Ablauf nach 365 Tagen oder Löschen von Cookies in den Browsereinstellungen.",
      provider: "WolneMoce (Erstanbieter)",
    },
    {
      name: "wm_cookie_consent",
      purpose: "Speicherung der Auswahl im Cookie-Banner, Prüfung der Einwilligungsgültigkeit (Schema V3) und Synchronisierung zwischen Browser-Tabs.",
      category: "Unbedingt erforderlich (Nachweis der Einwilligungsentscheidung)",
      storage: "Browser-Cookie (verbindliche Quelle) + Spiegelung in localStorage",
      dataScope: "Schemaversion (3), Einwilligungsflags (necessary, analytics, marketing), Anbieter-Aktivitätsflags, Zeitstempel updatedAt und expiresAt.",
      retention: "180 Tage (technischer Anwendungsparameter, keine gesetzlich vorgeschriebene Frist).",
      triggerCondition: "Speichern einer Auswahl im Cookie-Banner oder im Bereich „Cookie-Einstellungen“.",
      removalCondition: "Ablauf nach 180 Tagen, Änderung der Auswahl, Löschen der Websitedaten im Browser oder Ungültigerklärung bei Speicherfehler.",
      provider: "WolneMoce (Erstanbieter)",
    },
    {
      name: "rfq_draft_<offerId>",
      purpose: "Vorübergehende Sicherung eines Entwurfs einer Angebotsanfrage (RFQ) beim Wechsel von der Angebotsansicht zum vollständigen RFQ-Formular.",
      category: "Unbedingt erforderlich / funktional (vom Nutzer angefordertes Formular)",
      storage: "Browser-sessionStorage",
      dataScope: "Entwurfsfelder des RFQ-Formulars zur gewählten offerId (keine Speicherung in Marketing-Cookies).",
      retention: "Ausschließlich Dauer der aktuellen Browser-Tab-Sitzung.",
      triggerCondition: "Eingabe von Daten in das vorläufige RFQ-Formular durch den Nutzer.",
      removalCondition: "Absenden des RFQ-Formulars, Löschen des Entwurfs oder Schließen des Browser-Tabs.",
      provider: "WolneMoce (Erstanbieter)",
    },
    {
      name: "wm_utm",
      purpose: "Optionale eigene Zuordnung (Attribution) von Marketingkampagnen bei der Registrierung per E-Mail.",
      category: "Optional — Marketing",
      storage: "Browser-Cookie + Spiegelung in localStorage (UTM-Umschlag V2)",
      dataScope: "Ausschließlich 4 Felder: utm_source, utm_medium, utm_campaign, utm_content sowie Metadaten zu Version (2), V3-Einwilligungsbindung und Ablaufdatum.",
      retention: "Maximal 30 Tage, jedoch nie länger als das Ablaufdatum der aktuellen Marketing-Einwilligung (180 Tage).",
      triggerCondition: "Ausschließlich nach vorheriger gültiger V3-Marketing-Einwilligung und Vorhandensein von UTM-Parametern in der aktuellen URL.",
      removalCondition: "Ablehnung, Widerruf oder Ablauf der Marketing-Einwilligung, Löschung der Einwilligung in einem anderen Tab oder Ablauf nach 30 Tagen.",
      provider: "WolneMoce (Erstanbieter)",
    },
  ],
  sections: [
    {
      id: "operator-and-contact",
      title: "Betreiber und Kontakt",
      paragraphs: [
        `Betreiber des Portals ${LEGAL_CONTROLLER.brand} (${LEGAL_CONTROLLER.domain}) und Verantwortlicher für die zugehörigen Daten ist ${LEGAL_CONTROLLER.legalName}, ${LEGAL_CONTROLLER.address}, NIP: ${LEGAL_CONTROLLER.nip}.`,
        `Bei Fragen zu Cookies, Browserspeichertechnologien und Datenschutz erreichen Sie uns per E-Mail unter ${LEGAL_CONTROLLER.email} oder telefonisch unter ${LEGAL_CONTROLLER.phone}.`,
      ],
    },
    {
      id: "definition-and-legal-framework",
      title: "Was Cookies sind und welche Rechtsgrundlagen gelten",
      paragraphs: [
        "Cookies sind kleine Textdateien, die vom Webbrowser auf dem Endgerät des Nutzers gespeichert werden. Ähnliche Funktionen erfüllen Browserspeichermechanismen wie localStorage und sessionStorage.",
        "Das Speichern von Informationen oder der Zugriff auf bereits auf dem Endgerät gespeicherte Informationen unterliegt insbesondere Art. 399 und Art. 400 des polnischen Gesetzes über elektronische Kommunikation vom 12. Juli 2024 (PKE) sowie — soweit personenbezogene Daten verarbeitet werden — der Verordnung (EU) 2016/679 (DSGVO).",
        "Technologien, die zur Bereitstellung eines vom Nutzer ausdrücklich gewünschten Dienstes unbedingt erforderlich sind (z. B. Aufrechterhaltung der Anmeldesitzung, Spracheinstellung, Speicherung der Einwilligungsentscheidung oder vorübergehender RFQ-Entwurf), werden ohne gesonderte Marketing-Einwilligung eingesetzt. Optionale Technologien erfordern eine vorherige, informierte und freiwillige Einwilligung des Nutzers (Strict-Opt-in-Modell).",
      ],
    },
    {
      id: "technology-inventory",
      title: "Verzeichnis der tatsächlich im Portal eingesetzten Technologien",
      paragraphs: [
        "Die nachstehende Tabelle enthält das vollständige Verzeichnis aller Cookies sowie localStorage- und sessionStorage-Mechanismen, die im aktuellen Code des Portals tatsächlich implementiert und aktiv sind. Nicht aktive Werkzeuge werden nicht als aktiv dargestellt.",
      ],
    },
    {
      id: "consent-mechanism",
      title: "Cookie-Einwilligungsmechanismus (Schema V3) und Gültigkeitsregeln",
      paragraphs: [
        "Das Portal nutzt einen Einwilligungsmechanismus nach dem Strict-Opt-in-Prinzip im versionierten Schema V3 (CONSENT_SCHEMA_VERSION = 3). Alle optionalen Kategorien (Analyse und Marketing) sind bis zur bewussten Auswahl durch den Nutzer standardmäßig abgewählt.",
      ],
      bullets: [
        "Die Speicherung der Einwilligungsentscheidung gilt für 180 Tage. Hierbei handelt es sich um einen technischen Parameter der Anwendung und nicht um eine gesetzlich vorgeschriebene Frist.",
        "Verbindliche Quelle einer gültigen gespeicherten Einwilligung ist das Cookie wm_cookie_consent, unterstützt durch eine Kopie in localStorage zur Synchronisierung zwischen Browser-Tabs. Bei fehlendem Cookie, beschädigten Daten, Ablauf oder Widerspruch zwischen beiden Speichern arbeitet die Anwendung sicherheitsorientiert (fail-closed) und startet keine optionalen Mechanismen.",
        "Nutzer können einzelne Kategorien akzeptieren, alle optionalen Kategorien ablehnen sowie ihre Einwilligung jederzeit ändern oder widerrufen.",
        "Bei einer wesentlichen Änderung des Zwecks oder Umfangs der Verarbeitung (z. B. Einführung eines neuen Zwecks innerhalb einer Kategorie) wird die Schemaversion erhöht, wodurch ältere Einwilligungen ungültig werden und eine neue Auswahl angefordert wird.",
        "Technische Grenzen von Browsern: Wenn Browsereinstellungen oder Erweiterungen gleichzeitig sowohl das Schreiben als auch das Löschen von Cookies und localStorage blockieren, sperrt die Anwendung optionale Mechanismen in der laufenden Sitzung (Runtime Denial Lock) und zeigt eine Fehlermeldung an, kann jedoch nach einem manuellen Neuladen der Seite kein dauerhaftes Löschen vom Browser blockierter Daten garantieren.",
      ],
    },
    {
      id: "utm-attribution-contract",
      title: "Optionale UTM-Kampagnenattribution (Umschlag V2)",
      paragraphs: [
        "Die eigene UTM-Attribution dient ausschließlich der Messung, über welche Marketingkampagne ein Nutzer zur Kontoregistrierung gelangt ist. Der UTM-Mechanismus wird als optionale Marketingtechnologie eingestuft und arbeitet nach folgendem technischen Vertrag:",
      ],
      bullets: [
        "Erforderliche Einwilligung: UTM-Parameter werden vor einer gültigen V3-Marketing-Einwilligung weder in Cookies noch in localStorage gespeichert. Ohne Einwilligung oder bei rein analytischer Einwilligung erfolgen weder Speicherung noch Auslesung von UTM.",
        "Format und minimaler Datenumfang: Daten werden ausschließlich in einem versionierten UTM-V2-Umschlag gespeichert, der an den Zeitstempel der aktuellen V3-Einwilligung gebunden ist, und umfassen höchstens vier Felder: utm_source, utm_medium, utm_campaign und utm_content (ohne vollständige URLs oder OAuth-Tokens).",
        "Speicherdauer: maximal 30 Tage ab Erfassung, jedoch niemals länger als die Gültigkeitsdauer der aktuellen Marketing-Einwilligung (180 Tage). Ein reines Auslesen verlängert die Laufzeit nicht.",
        "Keine Wiederherstellung historischer Daten: Frühere Einträge ohne Version V2 oder aus der Zeit vor der aktuellen Einwilligung werden verworfen und nicht wiederhergestellt.",
        "Prüfung bei E-Mail-Registrierung: Vor dem Absenden des Registrierungsformulars prüfen Browser und Server erneut die Gültigkeit der V3-Einwilligung sowie die Konsistenz des UTM-V2-Umschlags. Das Fehlen einer Attribution blockiert niemals Registrierung oder Anmeldung.",
        "Keine automatische Attribution bei Google OAuth: Bei der Registrierung oder Anmeldung über Google OAuth werden keine utm_*-Parameter an die Datenbank übermittelt oder gespeichert.",
        "Unabhängige freiwillige Umfrage: Das Auswahlfeld „Wie haben Sie von uns erfahren?“ (referral_source) im Registrierungsformular ist eine freiwillige Angabe des Nutzers, kein Cookie, und funktioniert unabhängig von der Marketing-Einwilligung.",
      ],
      afterBulletsParagraphs: [
        "Unterscheidung zwischen Endgerät und Datenbank: Ablehnung, Widerruf oder Ablauf der Marketing-Einwilligung löscht den lokalen Eintrag wm_utm aus Cookies und localStorage des Browsers und stoppt jede weitere Attribution. Bereits zuvor bei einer abgeschlossenen E-Mail-Registrierung in der Supabase-Datenbank gespeicherte UTM-Werte werden dadurch jedoch nicht automatisch gelöscht. Ein Antrag auf Löschung der in der Datenbank gespeicherten Attributionsdaten kann an kontakt@wolnemoce.com gerichtet werden (Einzelheiten in der Datenschutzerklärung).",
      ],
    },
    {
      id: "external-tools-status",
      title: "Status externer Werkzeuge (Analyse, Werbung, Authentifizierung)",
      paragraphs: [
        "Um Unklarheiten über den tatsächlichen Umfang etwaiger Nachverfolgung auszuschließen, werden eigene Mechanismen und externe Werkzeuge wie folgt klar unterschieden:",
      ],
      bullets: [
        "Eigene UTM-Attribution (WolneMoce Erstanbieter) — als optionale Marketingfunktion implementiert, ausschließlich nach gültiger V3-Marketing-Einwilligung aktiv.",
        "Google Analytics 4 (GA4) — derzeit INAKTIV. In der Produktionsumgebung ist keine Mess-ID konfiguriert; im Code ist lediglich der Basic Consent Mode vorbereitet (Strict-Opt-in, kein Laden des Skripts vor analytischer Einwilligung sowie dauerhafte Ablehnung der Werbesignale ad_storage, ad_user_data und ad_personalization).",
        "Meta Pixel — derzeit INAKTIV. In der Produktionsumgebung ist keine Pixel-ID konfiguriert; im Code sind Strict-Opt-in-Laden und Widerrufslogik vorbereitet.",
        "Google OAuth — optionaler Authentifizierungsmechanismus (Anmeldung und Registrierung), kein Analyse- oder Marketingwerkzeug; führt keine automatische UTM-Attribution durch.",
        "Vercel Web Analytics — das Paket ist im Anwendungscode weder installiert noch eingebunden (kein Messskript im Browser); der Status einer Plattform-Einstellung bei Vercel bedarf einer gesonderten Bestätigung und Deaktivierung nach Eigentümerentscheidung.",
      ],
      afterBulletsParagraphs: [
        "Eine Marketing-Einwilligung im Cookie-Banner gilt ausschließlich für die oben beschriebene Kategorie (derzeit eigene UTM-Attribution) und stellt keine Einwilligung in Google Ads, Newsletter, Direktmarketing per E-Mail/SMS oder Datenweitergabe an inaktive Anbieter dar. Eine künftige Aktivierung von GA4, Meta Pixel oder anderen externen Werkzeugen erfordert eine gesonderte Entscheidung, Informationsprüfung und Einwilligungsaktualisierung.",
      ],
    },
    {
      id: "supabase-auth-and-infrastructure",
      title: "Supabase Auth, Infrastruktur und Signed URLs",
      paragraphs: [
        "Die Sitzungsmechanismen von Supabase Auth (@supabase/ssr) sind zwingend erforderlich, um angemeldete Sitzungen aufrechtzuerhalten, den Zugriff auf das Nutzerpanel zu schützen und Formulare vor unbefugtem Zugriff abzusichern.",
        "Infrastrukturanbieter (Vercel und Supabase) können technische Netzwerkparameter und Serverprotokolle verarbeiten, die für Routing, Verfügbarkeit sowie Schutz vor Angriffen und Missbrauch erforderlich sind.",
        "Zeitlich begrenzte Zugriffslinks (Signed URLs) zum sicheren Herunterladen privater RFQ-Anhänge und Bilder sind keine Cookies und keine Tracking-Technologien.",
      ],
    },
    {
      id: "managing-and-withdrawing-consent",
      title: "Verwaltung von Einwilligungen und Löschen von Cookies",
      paragraphs: [
        "Nutzer können jederzeit den Einstellungsbereich öffnen, ausgewählte Kategorien anpassen oder eine zuvor erteilte Einwilligung vollständig widerrufen, ohne die Nutzung der Grundfunktionen des Portals zu beeinträchtigen.",
        "Bei einem Widerruf löscht die Anwendung gezielt die für sie zugänglichen optionalen Cookies und lokalen Einträge der widerrufenen Kategorie (insbesondere wm_utm bei Widerruf der Marketing-Einwilligung sowie im Falle einer künftigen Aktivierung externer Werkzeuge auch zugängliche Analyse- und Marketing-Cookies wie _ga, _ga_*, _gid, _gat, _fbp, _fbc), ohne Supabase-Sitzungscookies, die Spracheinstellung wm_locale oder RFQ-Formular-Entwürfe anzutasten.",
        "Cookies fremder Drittanbieter-Domains sowie Cookies mit dem Flag HttpOnly kann die Anwendung technisch nicht direkt entfernen — Nutzer können diese zusätzlich direkt in den Einstellungen ihres Webbrowsers löschen.",
      ],
    },
    {
      id: "effects-of-disabling-storage",
      title: "Folgen der Deaktivierung von Cookies und Browserspeicher",
      paragraphs: [
        "Die Ablehnung oder der Widerruf optionaler Einwilligungen schränkt weder die Angebotssuche noch das Veröffentlichen von Anfragen, die Kontoregistrierung, die E-Mail-Anmeldung noch die Anmeldung per Google OAuth ein.",
        "Das Deaktivieren unbedingt erforderlicher Cookies oder des lokalen Speichers in den Browsereinstellungen kann hingegen die Anmeldung, die Aufrechterhaltung einer Sitzung im Nutzerpanel, das Speichern der Sprachauswahl oder das dauerhafte Speichern der Cookie-Banner-Entscheidung beeinträchtigen.",
      ],
    },
    {
      id: "changes-and-versioning",
      title: "Änderungen der Cookie-Richtlinie und Versionierung",
      paragraphs: [
        "Diese Cookie-Richtlinie trägt eine Dokument-ID, eine Versionsnummer und ein Gültigkeitsdatum im Dokumentkopf. Sie wird vor Einführung neuer Technologiekategorien, Anbieterwechseln oder Aktivierung einwilligungspflichtiger Werkzeuge aktualisiert.",
        "Die Historie früherer Dokumentfassungen wird zu Rechenschaftszwecken im Projekt-Repository aufbewahrt.",
      ],
    },
  ],
};
