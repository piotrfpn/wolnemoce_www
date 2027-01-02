import {
  LEGAL_CONTROLLER,
  type PrivacyPolicyDocument,
} from "../governance";

export const privacyPolicyDe: PrivacyPolicyDocument = {
  locale: "de",
  sections: [
    {
      id: "controller-and-contact",
      title: "Verantwortlicher und Kontakt",
      paragraphs: [
        `Verantwortlicher für die im Rahmen des Portals ${LEGAL_CONTROLLER.brand} (${LEGAL_CONTROLLER.domain}) verarbeiteten personenbezogenen Daten ist ${LEGAL_CONTROLLER.legalName}, ${LEGAL_CONTROLLER.address}, NIP: ${LEGAL_CONTROLLER.nip}.`,
        `In Angelegenheiten des Datenschutzes und zur Ausübung von Rechten nach der DSGVO können Sie den Verantwortlichen direkt per E-Mail unter ${LEGAL_CONTROLLER.email} oder telefonisch unter ${LEGAL_CONTROLLER.phone} kontaktieren.`,
        "Der Verantwortliche hat keinen Datenschutzbeauftragten (DSB) benannt; sämtliche Datenschutzanfragen werden unmittelbar über den oben genannten Kontaktweg bearbeitet.",
      ],
    },
    {
      id: "scope-and-b2b-model",
      title: "Geltungsbereich und B2B-Charakter des Portals",
      paragraphs: [
        `Diese Datenschutzerklärung beschreibt die Grundsätze der Verarbeitung personenbezogener Daten auf ${LEGAL_CONTROLLER.domain}, das Unternehmen auf der Suche nach Kooperationspartnern und Subunternehmern mit Betrieben mit freien Produktionskapazitäten verbindet.`,
        "WolneMoce arbeitet im B2B-Modell (Business-to-Business). Obwohl Daten juristischer Personen als solche grundsätzlich keine personenbezogenen Daten darstellen, werden bei der Nutzung des Portals in der Praxis Daten natürlicher Personen verarbeitet — insbesondere von Einzelunternehmern, Vorstandsmitgliedern, Eigentümern, Bevollmächtigten, Mitarbeitenden und Ansprechpartnern von Unternehmen.",
        "Die Regeln für Cookies und lokale Speichertechnologien im Browser sind im Einzelnen in der gesonderten Cookie-Richtlinie beschrieben.",
      ],
    },
    {
      id: "data-subjects",
      title: "Kategorien betroffener Personen",
      paragraphs: [
        "Die Datenverarbeitung im Portal kann insbesondere folgende Personenkategorien betreffen:",
      ],
      bullets: [
        "Unternehmensinhaber und Einzelunternehmer,",
        "Mitarbeitende, Unternehmensvertreter und Bediener von Firmenkonten,",
        "Ansprechpartner, die in Firmenprofilen, Angeboten und Angebotsanfragen (RFQ) angegeben sind,",
        "Nutzer, die Produktionsanfragen veröffentlichen, sowie Unternehmen, die Interesse an solchen Anfragen bekunden,",
        "Personen, die über das Kontaktformular, per E-Mail oder telefonisch mit dem Verantwortlichen Kontakt aufnehmen, einschließlich Personen, die Verstöße melden.",
      ],
    },
    {
      id: "data-categories",
      title: "Kategorien verarbeiteter Daten",
      paragraphs: [
        "Der Umfang der verarbeiteten Daten hängt von den genutzten Funktionen des Portals ab:",
      ],
      bullets: [
        "Identifikations- und Kontaktdaten: Vor- und Nachname, geschäftliche oder angegebene E-Mail-Adresse, Telefonnummer, Position sowie Angaben zur Kontaktperson,",
        "Unternehmensdaten: Firmenname, NIP, REGON, KRS, Sitzanschrift, Branche, Leistungsumfang, Unternehmensbeschreibung, Website sowie auf Nutzerwunsch anhand der NIP-Nummer aus dem öffentlichen polnischen GUS-Register (REGON) abgerufene Registerdaten,",
        "Geschäftsinhalte: Angebote freier Produktionskapazitäten, Beschreibungen und Fotos von Referenzprojekten, Angebotsanfragen (RFQ), Produktionsanfragen (Titel, Branche, Leistungsart, Bedarfsbeschreibung, Parameter, Termin, allgemeine Region, bevorzugte Region und optionales Budget) sowie Interessenbekundungen,",
        "RFQ-Anhänge und Metadaten der im Rahmen von Anfragen hochgeladenen Dateien,",
        "freiwillige Angabe in der Umfrage zur Herkunft („Wie haben Sie von uns erfahren?“ — Feld referral_source) oder der Vermerk über deren Ablehnung, unabhängig von einer Marketing-Einwilligung,",
        "optionale UTM-Kampagnenattributionsdaten (utm_source, utm_medium, utm_campaign, utm_content) — diese Funktion ist derzeit im Schutzmodus vorübergehend deaktiviert (das Portal speichert keine neuen UTM-Daten in den unterstützten Registrierungsabläufen); in der Datenbank können jedoch noch historische UTM-Einträge aus früherer Nutzung vorhanden sein,",
        "technische Daten und Authentifizierungsdaten: Supabase-Konto-IDs (z. B. user_id, company_id), Sitzungsdaten, Serverprotokolle, IP-Adresse, Browserinformationen sowie Moderationsstatus und administrative Notizen.",
      ],
      afterBulletsParagraphs: [
        "Das Portal verarbeitet derzeit keine Online-Zahlungen oder Zahlungskarten (die Stripe-Integration ist inaktiv). Sollten künftig Zahlungen oder Abrechnungen eingeführt werden, wird diese Datenschutzerklärung vor der Aktivierung aktualisiert.",
      ],
    },
    {
      id: "purposes-and-legal-bases",
      title: "Zwecke und Rechtsgrundlagen der Verarbeitung",
      paragraphs: [
        "Der Verantwortliche ordnet jedem Verarbeitungszweck eine gesonderte Rechtsgrundlage zu. Die Annahme der Nutzungsbedingungen stellt keine pauschale Einwilligung in sämtliche Datenverarbeitungen dar, und eine Person, die ein Unternehmen vertritt, wird nicht automatisch mit der Vertragspartei jedes vom Unternehmen geschlossenen Vertrags gleichgesetzt.",
      ],
      bullets: [
        "Verwaltung des Nutzerkontos und Bereitstellung elektronischer Portaldienste: Art. 6 Abs. 1 lit. b DSGVO (gegenüber einem Unternehmer als natürlicher Person, die den Dienstleistungsvertrag abschließt) oder Art. 6 Abs. 1 lit. f DSGVO (gegenüber Mitarbeitenden und Vertretern juristischer Personen — berechtigtes Interesse an der Durchführung des B2B-Vertrags mit dem vertretenen Unternehmen und der Kontoverwaltung).",
        "Führung von Firmenprofilen, Veröffentlichung von Angeboten und Produktionsanfragen, Abwicklung von RFQs, Interessenbekundungen sowie optionaler Abruf von GUS-Registerdaten auf Nutzerwunsch: Art. 6 Abs. 1 lit. b DSGVO oder Art. 6 Abs. 1 lit. f DSGVO (Bereitstellung der B2B-Portalfunktionen und geschäftlichen Kommunikation).",
        "Verarbeitung von RFQ-Anhängen und zeitlich begrenztem Zugriff auf private Dateien (Signed URLs): Art. 6 Abs. 1 lit. b DSGVO oder Art. 6 Abs. 1 lit. f DSGVO (sicherer Austausch geschäftlicher Unterlagen).",
        "IT-Sicherheit, technische Protokolle, Inhaltsmoderation, Missbrauchsprävention sowie operative Benachrichtigungen für Portaladministratoren: Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse des Verantwortlichen am Schutz des Dienstes, der Konten und der Nutzer).",
        "Bearbeitung von Kontaktformularanfragen, Meldungen von Verstößen, Beschwerden sowie Anfragen zu Partnerdiensten (z. B. Credos oder LogiMarket — ausschließlich auf ausdrückliche Anfrage des Nutzers): Art. 6 Abs. 1 lit. b DSGVO (vorvertragliche Maßnahmen) oder Art. 6 Abs. 1 lit. f DSGVO (Bearbeitung geschäftlicher Korrespondenz).",
        "Freiwillige Umfrage „Wie haben Sie von uns erfahren?“ (referral_source): Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse an einer grundlegenden, aggregierten Auswertung von Akquisitionskanälen auf Basis freiwillig mitgeteilter Angaben).",
        "Optionale UTM-Marketingattribution (derzeit vorübergehend deaktiviert): bei einer etwaigen künftigen Reaktivierung ausschließlich auf Grundlage einer vorherigen, freiwilligen Einwilligung des Nutzers (Art. 6 Abs. 1 lit. a DSGVO) in Verbindung mit Art. 399 PKE; für etwaige historische Einträge in der Datenbank kann jederzeit deren Löschung beantragt werden.",
        "Geltendmachung, Ausübung oder Verteidigung von Rechtsansprüchen: Art. 6 Abs. 1 lit. f DSGVO.",
        "Gesetzliche, buchhalterische und steuerliche Pflichten (ausschließlich soweit künftig kostenpflichtige Abrechnungen oder gesetzliche Aufbewahrungspflichten entstehen): Art. 6 Abs. 1 lit. c DSGVO.",
      ],
    },
    {
      id: "production-requests-and-visibility",
      title: "Produktionsanfragen, Interessenbekundungen und Sichtbarkeit von Daten",
      paragraphs: [
        "In öffentlichen Ansichten von Produktionsanfragen werden ausschließlich die zur Einschätzung des Auftragsumfangs erforderlichen Angaben angezeigt, wie Titel, Branche, Leistungsart, Bedarfsbeschreibung, Parameter, Termin, allgemeine Region, optionales Budget sowie öffentlicher Status der Anfrage.",
        "Die öffentliche Ansicht legt keine Kontaktdaten des Auftraggebers, keine internen technischen Kennungen (user_id, company_id, capacity_request_id), keine administrativen Notizen und keine Ablehnungsgründe aus der Moderation offen.",
        "Nach einer Interessenbekundung an einer Produktionsanfrage werden begrenzte Angaben zum interessierten Unternehmen (Firmenname, allgemeine Region, Branche, Verifizierungsstatus und Datum der Meldung) dem Urheber der Anfrage im Nutzerpanel zur Einschätzung einer möglichen B2B-Kooperation zugänglich gemacht. Detaillierte Kontaktdaten werden nicht automatisch öffentlich angezeigt.",
        "Umfang der Unternehmensverifizierung: Die Verarbeitung von Registerdaten zur Unternehmensverifizierung sowie eine etwaige Kennzeichnung eines Unternehmens als „Verifiziert“ bedeuten ausschließlich, dass der Betreiber dessen Registerdaten geprüft hat. Diese Verifizierung stellt weder eine Empfehlung des Unternehmens noch eine Bestätigung seiner geschäftlichen Zuverlässigkeit, Zahlungsfähigkeit, Produktionskapazitäten, technischen Kompetenz oder Zertifikate und Berechtigungen dar und begründet keine Garantie für die Qualität von Produkten oder Dienstleistungen oder die Erfüllung geschäftlicher Verpflichtungen.",
      ],
    },
    {
      id: "company-projects",
      title: "Beschreibungen und Fotos von Referenzprojekten",
      paragraphs: [
        "Ein Nutzer oder Unternehmen kann im Profil Beschreibungen und Fotos beispielhafter Projekte hinzufügen, die nach erfolgreicher Moderation öffentlich auf der Firmenprofilseite sichtbar sein können.",
      ],
      bullets: [
        "Fotos von Referenzprojekten werden in einem öffentlichen Dateispeicher (öffentlicher Supabase-Storage-Bucket company-project-images) zur öffentlichen Darstellung auf der Firmenprofilseite gespeichert — sie sind keine privaten Dateien und nutzen keine zeitlich begrenzten Zugriffslinks.",
        "Nutzer dürfen ohne erforderliche Rechtsgrundlage oder Einwilligung keine personenbezogenen Daten Dritter, Kundendaten oder unter Geheimhaltungsvereinbarungen (NDA) stehende Materialien einstellen.",
        "Veröffentlichte Inhalte sollten sich auf Angaben beschränken, zu deren öffentlicher Bekanntgabe das Unternehmen berechtigt ist.",
      ],
    },
    {
      id: "utm-attribution-and-no-ad-profiling",
      title: "Vorübergehend deaktivierte UTM-Attribution und kein Werbe-Profiling",
      paragraphs: [
        "Das Portal betreibt derzeit keine externen Analyse- oder Werbewerkzeuge: Google Analytics 4 (GA4) und Meta Pixel sind inaktiv und erheben keine Daten. Der Dienst führt kein Werbe-Profiling, kein Remarketing und keinen Verkauf von Daten an Werbeunternehmen durch.",
        "Die automatische UTM-Kampagnenattribution (utm_source, utm_medium, utm_campaign, utm_content) ist eine vorbereitete Funktion, die derzeit vorübergehend deaktiviert ist. Das Portal erfasst keine neuen UTM-Parameter aus Seitenadressen, speichert keine neuen wm_utm-Einträge auf dem Endgerät und schreibt keine neuen UTM-Daten in den unterstützten Registrierungsabläufen per E-Mail oder Google OAuth — unabhängig von früheren Einwilligungseinstellungen. Ältere wm_utm-Einträge im Browser werden von der Anwendung selektiv entfernt, soweit die Browsereinstellungen dies zulassen.",
        "Nutzer können bei der Registrierung oder einmalig nach der Anmeldung im Benutzerbereich freiwillig angeben, wie sie auf das Portal aufmerksam geworden sind (Umfrage „Wie haben Sie von uns erfahren?“ — referral_source). Die Beantwortung ist nicht verpflichtend und die Umfrage kann übersprungen werden. Die Speicherung der Antwort oder des Überspringens dient auch dazu, ein erneutes Anzeigen der Umfrage zu verhindern.",
        "Historische Datenbankdaten: Die vorübergehende Deaktivierung von UTM bedeutet nicht, dass das Portal zuvor niemals UTM verarbeitet hat oder dass historische Einträge automatisch aus Supabase gelöscht wurden. Bei früher angelegten Konten können noch historische Attributionsdaten in den Kontometadaten und der Profiltabelle gespeichert sein. Zur Löschung historischer UTM-Daten aus Ihrem Konto wenden Sie sich bitte an kontakt@wolnemoce.com. Eine künftige Reaktivierung erfordert eine gesonderte Entscheidung, Regeln zu Rechenschaftspflicht und Aufbewahrung sowie aktualisierte Nutzerinformationen.",
      ],
    },
    {
      id: "operational-logs-notifications-and-security",
      title: "Betriebsdaten, Protokolle und administrative Benachrichtigungen",
      paragraphs: [
        "Zur Gewährleistung von Stabilität und Sicherheit verarbeitet der Dienst technische und betriebliche Daten aus dem laufenden Betrieb der Anwendung, einschließlich Serverprotokollen, grundlegender technischer Ereignisse, Moderationsstatus und Schutzmechanismen gegen Missbrauch.",
        "Für angemeldete und befugte Portaladministratoren können operative Browser-Push-Benachrichtigungen (Web Push) über neue Kontaktanfragen, Registrierungen oder moderationspflichtige Aktivitäten aktiv sein. Dieser Mechanismus installiert keine Push-Benachrichtigungen oder Tracking-Dateien auf den Endgeräten regulärer Portalnutzer.",
        "Die betriebliche Verarbeitung dient ausschließlich dem Betrieb, der Sicherheit und der Moderation des B2B-Portals und nicht der werblichen Nachverfolgung von Nutzern.",
      ],
    },
    {
      id: "recipients-and-providers",
      title: "Empfänger von Daten und Dienstleister",
      paragraphs: [
        "Personenbezogene Daten dürfen ausschließlich im für die beschriebenen Zwecke erforderlichen Umfang an die folgenden tatsächlich im Portal eingesetzten Kategorien von Empfängern und Dienstleistern weitergegeben werden:",
      ],
      bullets: [
        "Supabase — Hosting der PostgreSQL-Datenbank, Nutzerauthentifizierung (Supabase Auth) und Dateispeicherung (sowohl öffentlicher Referenzfotos als auch privater RFQ-Anhänge),",
        "Vercel — Webanwendungs-Hosting, Edge-Routing und technische Serverprotokolle (Vercel Web Analytics ist nicht im Anwendungscode integriert),",
        "Google (Google OAuth) — ausschließlich wenn der Nutzer die optionale Anmeldung oder Registrierung über ein Google-Konto wählt (reiner Authentifizierungsmechanismus ohne Übermittlung von UTM-Attribution),",
        "SMTP-E-Mail-Anbieter — Versand von Transaktionsnachrichten, Anfragebenachrichtigungen und Antworten auf Kontaktformularanfragen,",
        "Statistisches Zentralamt Polens — GUS (öffentliche REGON-Register-API) — Abruf öffentlicher Unternehmensregisterdaten anhand der NIP-Nummer ausschließlich auf Nutzerwunsch,",
        "LanguageTool (api.languagetool.org) — optionale polnische Rechtschreibprüfung ausschließlich dann, wenn der Nutzer die Prüffunktion im Firmenprofil- oder Angebotsformular auslöst,",
        "Browser-Push-Benachrichtigungsdienste — ausschließlich für operative Benachrichtigungen an befugte Portaladministratoren,",
        "Geschäftspartner (z. B. Credos oder LogiMarket) — ausschließlich dann, wenn der Nutzer über das Kontaktformular bewusst eine Anfrage zu einer Partnerleistung sendet, im zur Bearbeitung dieser Anfrage erforderlichen Umfang,",
        "Rechtsberater, Buchhaltungsbüro und öffentliche Stellen — ausschließlich soweit gesetzlich vorgeschrieben oder zur Wahrung von Rechtsansprüchen erforderlich.",
      ],
      afterBulletsParagraphs: [
        "Derzeit inaktive Anbieter: Google Analytics 4 (GA4), Meta Pixel, Stripe und Resend werden aktuell nicht aktiv zur Verarbeitung von Nutzerdaten eingesetzt. Eine etwaige künftige Aktivierung erfolgt erst nach gesonderter Aktualisierung der Datenschutzinformationen und — soweit erforderlich — nach gesonderter Einwilligung.",
      ],
    },
    {
      id: "international-transfers",
      title: "Datenübermittlung außerhalb des Europäischen Wirtschaftsraums (EWR)",
      paragraphs: [
        "Durch den Einsatz internationaler Infrastruktur- und Authentifizierungsanbieter (insbesondere Vercel, Supabase oder Google bei OAuth-Anmeldung) kann ein Teil der Daten außerhalb des Europäischen Wirtschaftsraums (EWR) verarbeitet werden.",
        "Bei Übermittlungen außerhalb des EWR achtet der Verantwortliche darauf, dass diese auf geeigneten Rechtsinstrumenten nach Kapitel V DSGVO (Art. 44–49 DSGVO) beruhen, wie etwa Angemessenheitsbeschlüssen der Europäischen Kommission oder Standardvertragsklauseln (SCC), entsprechend den Nutzungsbedingungen des jeweiligen Anbieters.",
        "Nähere Informationen zu den aktuellen Übermittlungsgarantien der Dienstleister erhalten Sie auf Anfrage unter kontakt@wolnemoce.com.",
      ],
    },
    {
      id: "data-retention",
      title: "Speicherdauer",
      paragraphs: [
        "Der Verantwortliche wendet den Grundsatz der Speicherbegrenzung an und unterscheidet zwischen lokalen Browserdaten und Daten in der Serverinfrastruktur:",
      ],
      bullets: [
        "Konto-, Firmenprofil-, Angebots-, Produktionsanfrage-, Interessenbekundungs- und RFQ-Daten: für die Dauer der Portalnutzung und des Bestehens des Kontos sowie nach dessen Löschung oder Beendigung der Zusammenarbeit für den Zeitraum, der zur Erfüllung gesetzlicher Pflichten und zur Geltendmachung, Ausübung oder Verteidigung von Ansprüchen erforderlich ist,",
        "im Browser gespeicherte Daten: Spracheinstellung (wm_locale) — Browser-Cookie mit 365 Tagen nativer Laufzeit; Cookie-Banner-Auswahl (wm_cookie_consent) — 180 Tage Gültigkeitsdauer für das Cookie sowie eine Kopie in localStorage (localStorage besitzt im Browser keinen automatischen Ablauf; nach Ablauf von 180 Tagen lehnt die Anwendung die ungültige Einwilligung ab und nutzt sie nicht weiter, das bloße Auslesen löscht den Eintrag in localStorage jedoch nicht physisch — eine physische Entfernung oder Ersetzung erfolgt erst beim Speichern einer neuen Auswahl, bei Ungültigerklärung nach Schreibfehler oder durch manuelles Löschen der Websitedaten durch den Nutzer); temporärer RFQ-Entwurf im Sitzungsspeicher des Tabs — bis zum Absenden oder Schließen des Tabs; historischer Eintrag wm_utm — vorübergehend deaktiviert (keine neuen Einträge, ältere wm_utm-Einträge werden hingegen im Rahmen der Browser-Möglichkeiten selektiv aus Cookie und localStorage gelöscht; bei künftiger Reaktivierung maximal 30 Tage und nicht länger als die 180-tägige Gültigkeit der Einwilligung),",
        "historische UTM-Attributionsdaten aus früherer Nutzung in der Supabase-Datenbank: Im Schutzmodus speichert das Portal keine neuen UTM-Werte in den unterstützten Registrierungsabläufen; frühere Einträge werden derzeit nicht automatisch gelöscht und verbleiben bis zur Kontolöschung, Umsetzung eines Löschantrags oder Einführung eines Aufbewahrungs- und Anonymisierungsverfahrens,",
        "Kontaktkorrespondenz und Meldungen: für den zur Bearbeitung des Anliegens und zur Absicherung etwaiger Ansprüche erforderlichen Zeitraum,",
        "technische Protokolle und Sicherheitslogs: für den zur Gewährleistung der Sicherheit, Fehlerdiagnose und Missbrauchsprävention erforderlichen Zeitraum,",
        "Buchhaltungs- und Steuerunterlagen (sofern künftig kostenpflichtige Leistungen entstehen): für die gesetzlich vorgeschriebene Aufbewahrungsfrist.",
      ],
    },
    {
      id: "user-rights",
      title: "Rechte betroffener Personen",
      paragraphs: [
        "Nach Maßgabe der DSGVO stehen jeder betroffenen Person folgende Rechte zu:",
      ],
      bullets: [
        "Recht auf Auskunft über personenbezogene Daten und Erhalt einer Kopie (Art. 15 DSGVO),",
        "Recht auf Berichtigung unrichtiger oder Vervollständigung unvollständiger Daten (Art. 16 DSGVO),",
        "Recht auf Löschung — „Recht auf Vergessenwerden“ (Art. 17 DSGVO),",
        "Recht auf Einschränkung der Verarbeitung (Art. 18 DSGVO),",
        "Recht auf Datenübertragbarkeit — soweit die Verarbeitung automatisiert auf Grundlage einer Einwilligung oder eines Vertrags erfolgt (Art. 20 DSGVO),",
        "Recht auf Widerspruch gegen eine Verarbeitung auf Grundlage berechtigter Interessen des Verantwortlichen (Art. 21 DSGVO),",
        "Recht auf jederzeitigen Widerruf einer Einwilligung, ohne dass die Rechtmäßigkeit der bis zum Widerruf erfolgten Verarbeitung berührt wird (Art. 7 Abs. 3 DSGVO),",
        "Recht auf Beschwerde bei einer Aufsichtsbehörde — in Polen beim Präsidenten des Amtes für den Schutz personenbezogener Daten (UODO) sowie für Personen in anderen EU-Mitgliedstaaten auch bei der zuständigen nationalen Aufsichtsbehörde.",
      ],
      afterBulletsParagraphs: [
        `Das Portal bietet derzeit kein vollständig automatisiertes Selbstbedienungsmodul zur Ausübung sämtlicher DSGVO-Rechte. Anträge zur Wahrnehmung Ihrer Rechte können direkt per E-Mail an ${LEGAL_CONTROLLER.email} (oder telefonisch unter ${LEGAL_CONTROLLER.phone}) gerichtet werden. Einwilligungen zu Cookies und geräteseitiger UTM-Attribution können zudem jederzeit über die Schaltfläche „Cookie-Einstellungen“ in der Fußzeile des Portals verwaltet werden.`,
      ],
    },
    {
      id: "voluntariness-and-automated-decisions",
      title: "Freiwilligkeit der Datenangabe und keine automatisierte Entscheidungsfindung",
      paragraphs: [
        "Die Angabe von als Pflichtfelder gekennzeichneten Daten in Registrierungs-, Firmenprofil-, Angebots-, Produktionsanfrage-, RFQ- und Kontaktformularen ist freiwillig, jedoch für die Nutzung dieser Funktionen erforderlich. Die Beantwortung der Umfrage „Wie haben Sie von uns erfahren?“ sowie optionale Cookie-Einwilligungen sind vollständig freiwillig und keine Voraussetzung für die Kontoerstellung oder Nutzung des Portals.",
        "Der Verantwortliche trifft gegenüber Nutzern keine ausschließlich auf einer automatisierten Verarbeitung — einschließlich Profiling — beruhenden Entscheidungen, die rechtliche Wirkung entfalten oder sie in ähnlicher Weise erheblich beeinträchtigen (Art. 22 DSGVO).",
      ],
    },
    {
      id: "security-and-rfq-attachments",
      title: "Datensicherheit und RFQ-Anhänge",
      paragraphs: [
        "Der Verantwortliche setzt dem Risiko angemessene technische und organisatorische Maßnahmen ein, darunter verschlüsselte Datenübertragung, Benutzerauthentifizierung und datenbankseitige Zugriffskontrollen. Öffentliche Fotos von Unternehmensprojekten werden in einem gesonderten öffentlichen Speicher abgelegt, während private RFQ-Anhänge in privaten Speichern liegen und ausschließlich über zeitlich begrenzte Zugriffslinks (Signed URLs) geteilt werden.",
        "Nutzer sollten ihre Kontozugangsdaten schützen und temporäre Dateilinks nicht an unbefugte Dritte weitergeben.",
        "Im Rahmen von Angebotsanfragen (RFQ) sollten Nutzer keine übermäßigen personenbezogenen Daten oder Unterlagen übermitteln, zu deren Weitergabe sie nicht berechtigt sind. Der Nutzer trägt die Verantwortung für die Rechtmäßigkeit der Übermittlung technischer Zeichnungen, Spezifikationen und sonstiger Anhänge.",
      ],
    },
    {
      id: "changes-and-versioning",
      title: "Änderungen der Datenschutzerklärung und Versionierung",
      paragraphs: [
        "Diese Datenschutzerklärung trägt eine Versionsnummer und ein Gültigkeitsdatum im Dokumentkopf. Das Dokument kann bei Weiterentwicklung der Portalfunktionen, Anbieterwechseln, Aktivierung neuer Werkzeuge (z. B. Zahlungen oder externer Analytik) oder Rechtsänderungen aktualisiert werden.",
        "Über wesentliche Änderungen der Datenverarbeitungsgrundsätze informiert der Verantwortliche im Portal sowie — in begründeten Fällen — elektronisch. Frühere Fassungen werden zu Rechenschaftszwecken in der Änderungshistorie des Projekt-Repositorys aufbewahrt.",
      ],
    },
  ],
};
