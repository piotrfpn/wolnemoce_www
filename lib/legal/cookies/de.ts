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
      purpose: "Speicherung der Auswahl im Cookie-Banner, Prüfung der Entscheidungsgültigkeit (Schema V3) und Synchronisierung zwischen Browser-Tabs.",
      category: "Unbedingt erforderlich (Nachweis der Einwilligungsentscheidung)",
      storage: "Browser-Cookie (verbindliche Quelle) + Kopie in localStorage",
      dataScope: "Schemaversion (3), Kategorieauswahl (notwendig, Analyse, Marketing), Aktivitätsstatus der Werkzeuge sowie Speicher- und Ablaufdatum.",
      retention: "Die Gültigkeitsdauer der Einwilligung beträgt 180 Tage (technischer Anwendungsparameter, keine gesetzliche Frist). Das Cookie hat eine native Browser-Laufzeit von 180 Tagen, während localStorage im Browser nicht automatisch abläuft — nach Ablauf lehnt die Anwendung die ungültige Einwilligung ab und nutzt sie nicht weiter, das bloße Auslesen löscht den Eintrag in localStorage jedoch nicht physisch.",
      triggerCondition: "Speichern einer Auswahl im Cookie-Banner oder im Bereich „Cookie-Einstellungen“.",
      removalCondition: "Ablauf der Gültigkeit nach 180 Tagen (keine weitere Nutzung), physische Ersetzung beim Speichern einer neuen Auswahl, Ungültigerklärung nach Schreibfehler oder manuelles Löschen der Websitedaten im Browser.",
      provider: "WolneMoce (Erstanbieter)",
    },
    {
      name: "rfq_draft_<offerId>",
      purpose: "Vorübergehende Sicherung eines Entwurfs einer Angebotsanfrage (RFQ) beim Wechsel von der Angebotsansicht zum vollständigen RFQ-Formular.",
      category: "Unbedingt erforderlich / funktional (vom Nutzer angefordertes Formular)",
      storage: "Browser-sessionStorage",
      dataScope: "Entwurfsfelder des RFQ-Formulars zum gewählten Angebot (keine Speicherung in Marketing-Cookies).",
      retention: "Ausschließlich Dauer der aktuellen Browser-Tab-Sitzung.",
      triggerCondition: "Eingabe von Daten in das vorläufige RFQ-Formular durch den Nutzer.",
      removalCondition: "Absenden des RFQ-Formulars, Löschen des Entwurfs oder Schließen des Browser-Tabs.",
      provider: "WolneMoce (Erstanbieter)",
    },
    {
      name: "wm_utm",
      purpose: "Historischer Mechanismus — die automatische UTM-Kampagnenattribution ist derzeit vorübergehend deaktiviert; dieser Eintrag dient ausschließlich der selektiven Bereinigung älterer Daten.",
      category: "Optional — Marketing (DERZEIT INAKTIV / Altbereinigung)",
      storage: "Browser-Cookie + Kopie in localStorage (UTM-Umschlag V2 bei künftiger Reaktivierung)",
      dataScope: "Derzeit werden keine neuen Daten geschrieben. Bei einer etwaigen künftigen Reaktivierung höchstens 4 Felder: utm_source, utm_medium, utm_campaign, utm_content samt Ablaufmetadaten.",
      retention: "Derzeit keine neuen Einträge — ältere Einträge werden beim Laden selektiv durch die Anwendung entfernt (localStorage besitzt keinen nativen Browser-Ablauf). Bei künftiger Reaktivierung: maximal 30 Tage (native Cookie-Laufzeit), nie länger als die 180-tägige Einwilligungsgültigkeit.",
      triggerCondition: "Derzeit NICHT AUSGELÖST (Schutzmodus OFF — keine neuen Einträge unabhängig von einer Einwilligung).",
      removalCondition: "Automatische selektive Bereinigung durch die Anwendung im Schutzmodus (im Rahmen der Browser-Möglichkeiten) oder manuelles Löschen der Websitedaten.",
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
        "Die nachstehende Tabelle enthält das vollständige Verzeichnis der im Portal eingesetzten Cookies und Browserspeichermechanismen und kennzeichnet ausdrücklich derzeit inaktive Technologien (einschließlich des vorübergehend deaktivierten Mechanismus wm_utm, der nur noch bereinigt wird).",
      ],
    },
    {
      id: "consent-mechanism",
      title: "Cookie-Einwilligungsmechanismus (Schema V3) und Gültigkeitsregeln",
      paragraphs: [
        "Das Portal nutzt einen Einwilligungsmechanismus nach dem Strict-Opt-in-Prinzip im versionierten Schema V3. Da derzeit alle optionalen Werkzeuge (GA4-Analyse, Meta Pixel und automatische UTM-Attribution) inaktiv sind, verwendet das Portal ausschließlich notwendige Technologien und holt keine Einwilligungen für unbestimmte künftige Zwecke ein.",
      ],
      bullets: [
        "Die Entscheidung bleibt 180 Tage gültig (technischer Anwendungsparameter, keine gesetzliche Frist). Das Cookie wm_cookie_consent besitzt eine native Browser-Laufzeit von 180 Tagen, während die Kopie in localStorage nicht automatisch abläuft — nach Ablauf der Gültigkeit lehnt die Anwendung die ungültige Einwilligung ab und nutzt sie nicht weiter (und bittet um eine neue Auswahl), das bloße Auslesen löscht den Eintrag in localStorage jedoch nicht physisch; eine physische Entfernung oder Ersetzung erfolgt beim Speichern einer neuen Auswahl, bei Ungültigerklärung nach Schreibfehler oder durch manuelles Löschen der Websitedaten durch den Nutzer. Davon getrennt führt die Anwendung im Rahmen der Browser-Möglichkeiten eine selektive physische Bereinigung historischer wm_utm-Einträge aus Cookie und localStorage durch.",
        "Hauptquelle der gespeicherten Auswahl ist das Cookie wm_cookie_consent, unterstützt durch eine Kopie in localStorage zur Synchronisierung zwischen Browser-Tabs. Bei fehlendem Cookie, Beschädigung, Ablauf oder Widerspruch aktiviert die Anwendung keine optionalen Werkzeuge.",
        "Alle optionalen Kategorien sind standardmäßig abgewählt und bleiben inaktiv, solange kein Werkzeug in der jeweiligen Kategorie aktiv ist. Nutzer können jederzeit die Cookie-Einstellungen öffnen und die Nutzung ausschließlich notwendiger Technologien bestätigen.",
        "Die künftige Aktivierung eines Analyse- oder Marketingwerkzeugs oder eine Zweckänderung erfordert vorab aktualisierte Informationen und eine neue ausdrückliche Einwilligung — frühere Einstellungen gelten nicht als automatische Freigabe.",
        "Technische Grenzen von Browsern: Wenn Browsereinstellungen oder Erweiterungen das Schreiben oder Löschen von Cookies und localStorage blockieren, sperrt die Anwendung optionale Werkzeuge in der laufenden Sitzung und zeigt einen Fehlerhinweis an, kann aber keine dauerhafte physische Löschung vom Browser gesperrter Daten garantieren.",
      ],
    },
    {
      id: "utm-attribution-contract",
      title: "Vorübergehend deaktivierte UTM-Kampagnenattribution (Umschlag V2)",
      paragraphs: [
        "Die automatische UTM-Kampagnenattribution ist eine vorbereitete Marketingfunktion, die derzeit im Schutzmodus vorübergehend deaktiviert ist. Das Portal führt sie weder im Browser noch in den unterstützten serverseitigen Registrierungsabläufen aus:",
      ],
      bullets: [
        "Keine neuen Einträge: Das Portal erfasst keine neuen UTM-Parameter aus Seitenadressen und schreibt keine neuen wm_utm-Einträge in Cookies oder localStorage — auch nicht bei früher erteilter Marketing-Einwilligung.",
        "Selektive Bereinigung älterer Einträge: Beim Laden der Anwendung werden etwaige ältere wm_utm-Einträge aus Cookies und localStorage selektiv entfernt (soweit der Browser dies zulässt), ohne Anmeldesitzungen, die Spracheinstellung wm_locale, wm_cookie_consent oder RFQ-Entwürfe anzutasten und ohne URL-Parameter zu verändern.",
        "Schutz bei E-Mail- und Google-OAuth-Registrierung: Im Schutzmodus ignoriert der Server UTM-Parameter bei der E-Mail-Registrierung, und Google OAuth führt keine automatische UTM-Attribution durch. Das Fehlen einer Attribution beeinträchtigt weder Registrierung noch Anmeldung.",
        "Unabhängige freiwillige Umfrage: Nutzer können bei der Registrierung oder einmalig nach der Anmeldung im Benutzerbereich freiwillig angeben, wie sie auf das Portal aufmerksam geworden sind („Wie haben Sie von uns erfahren?“ / referral_source). Die Beantwortung ist nicht verpflichtend und die Umfrage kann übersprungen werden. Die Speicherung der Antwort oder des Überspringens ist kein Cookie, funktioniert unabhängig und verhindert ein erneutes Anzeigen der Umfrage.",
        "Vorbereitete Regeln für eine etwaige künftige Reaktivierung: Der abgesicherte Code (V3-Marketing-Einwilligung, UTM-V2-Umschlag mit maximal 4 Feldern utm_source, utm_medium, utm_campaign, utm_content, maximal 30 Tage Laufzeit begrenzt durch die 180-tägige Einwilligungsgültigkeit, Ablehnung älterer Einträge) bleibt inaktiv und lässt sich weder über URL-Parameter noch über Cookies oder Umgebungsvariablen aktivieren.",
      ],
      afterBulletsParagraphs: [
        "Unterscheidung zwischen Endgerät und Supabase-Datenbank: Die vorübergehende Deaktivierung von UTM und das Löschen lokaler wm_utm-Einträge im Browser bedeuten nicht, dass das Portal zuvor niemals UTM verarbeitet hat oder dass historische Einträge automatisch aus Supabase gelöscht wurden. Bei früher angelegten Konten können noch historische UTM-Felder vorhanden sein; Löschanträge können an kontakt@wolnemoce.com gerichtet werden (Einzelheiten in der Datenschutzerklärung).",
      ],
    },
    {
      id: "external-tools-status",
      title: "Status externer Werkzeuge (Analyse, Werbung, Authentifizierung)",
      paragraphs: [
        "Um Unklarheiten über den tatsächlichen Umfang etwaiger Nachverfolgung auszuschließen, werden eigene Mechanismen und externe Werkzeuge wie folgt klar unterschieden:",
      ],
      bullets: [
        "Eigene UTM-Attribution (WolneMoce) — derzeit VORÜBERGEHEND INAKTIV (Schutzmodus OFF; keine neuen Einträge, ausschließlich selektive Bereinigung älterer Browsereinträge).",
        "Google Analytics 4 (GA4) — derzeit INAKTIV. In der Produktionsumgebung ist keine Mess-ID konfiguriert; im Code ist lediglich der Basic Consent Mode vorbereitet (Strict-Opt-in, kein Laden des Skripts vor analytischer Einwilligung sowie dauerhafte Ablehnung der Werbesignale ad_storage, ad_user_data und ad_personalization).",
        "Meta Pixel — derzeit INAKTIV. In der Produktionsumgebung ist keine Pixel-ID konfiguriert; im Code sind Strict-Opt-in-Laden und Widerrufslogik vorbereitet.",
        "Google OAuth — optionaler Authentifizierungsmechanismus (Anmeldung und Registrierung), kein Analyse- oder Marketingwerkzeug; führt keine automatische UTM-Attribution durch.",
        "Vercel Web Analytics — das Paket ist im Anwendungscode weder installiert noch eingebunden (kein Messskript im Browser); der Status einer Plattform-Einstellung bei Vercel bedarf einer gesonderten Bestätigung und Deaktivierung nach Eigentümerentscheidung.",
      ],
      afterBulletsParagraphs: [
        "Einstellungen im Cookie-Banner stellen niemals eine Einwilligung in Google Ads, Newsletter, Direktmarketing per E-Mail/SMS oder Datenweitergabe an inaktive Anbieter dar. Eine künftige Aktivierung von UTM, GA4, Meta Pixel oder anderen Werkzeugen erfordert eine gesonderte Entscheidung, Informationsaktualisierung und neue Einwilligung.",
      ],
    },
    {
      id: "supabase-auth-and-infrastructure",
      title: "Supabase Auth, Infrastruktur und Signed URLs",
      paragraphs: [
        "Die Sitzungsmechanismen von Supabase Auth sind zwingend erforderlich, um angemeldete Sitzungen aufrechtzuerhalten, den Zugriff auf das Nutzerpanel zu schützen und Formulare vor unbefugtem Zugriff abzusichern.",
        "Infrastrukturanbieter (Vercel und Supabase) können technische Netzwerkparameter und Serverprotokolle verarbeiten, die für Routing, Verfügbarkeit sowie Schutz vor Angriffen und Missbrauch erforderlich sind.",
        "Öffentliche Fotos von Unternehmensprojekten liegen in einem öffentlichen Supabase-Storage-Bucket (company-project-images) ohne zeitlich begrenzte Links. Zeitlich begrenzte Zugriffslinks (Signed URLs) werden ausschließlich für private RFQ-Anhänge eingesetzt und sind keine Cookies oder Tracking-Technologien.",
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
