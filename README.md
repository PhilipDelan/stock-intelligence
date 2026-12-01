# Stock Intelligence

Deutschsprachige Plattform für internationale Aktiennachrichten, qualitative KI-Einschätzungen und die spätere Auswertung ihrer Prognosen. Python verarbeitet Nachrichten in GitHub Actions. GitHub Pages liefert HTML, CSS und JavaScript sowie einen konsistenten JSON-Datenstand aus.

Die Startkonfiguration umfasst **25 Unternehmen**, **fünf Behörden-Feeds** und einen automatisch abrufbaren, frei weiterverwendbaren TWSE-Tageskurs für TSMC. Die Marktgruppen sind eine ausdrücklich **partielle, manuell gepflegte Auswahl**. Die Website zeigt den Abdeckungsgrad je Markt. Weitere freigegebene Kursdaten können per CSV importiert werden. Quellen, Stand und Bedingungen stehen in [docs/quellen.md](docs/quellen.md). Geprüfte Dienstlimits stehen in [docs/betrieb.md](docs/betrieb.md).

KI-Scores sind qualitative Einschätzungen. Jede Analyse enthält Unsicherheiten, Gegenargumente und Originalquellen. Kursdaten, Analysen und Ergebnisse entstehen erst aus verfügbaren Quellen bzw. abgeschlossenen Verarbeitungsschritten.

## Funktionen

- Paralleler RSS-/Atom-Abruf mit drei Versuchen, Zeitlimits und exponentiellen Wartezeiten. Speicherung von Veröffentlichungs- und Abrufzeit, Sprachheuristik, Unternehmenszuordnung und Nachrichtenpriorisierung.
- Zusammenführung gleicher URLs und ähnlicher Titel. Öffentliche Daten enthalten Überschriften, Metadaten, eigene KI-Zusammenfassungen und Quellenlinks. RSS-Beschreibungen und Artikeltexte werden weder zur Zuordnung noch zur Analyse ausgewertet.
- Groq Chat Completions mit `openai/gpt-oss-120b`, striktem JSON-Schema, zusätzlicher serverseitiger Werteprüfung und fester Symbolzuordnung.
- Budgetreservierung vor jedem Analyselauf, persistente Warteschlange, tägliche Anfrage- und Tokenlimits, begrenzte Wiederholungen und Pausen bei API-Fehlern.
- Zeitgewichtetes Aktienranking mit acht Sortierungen. Historische Prognosen bleiben einschließlich ursprünglichem Erstellungszeitpunkt und Unternehmenszuordnung erhalten.
- Vorwärtsauswertung für 1, 5 und 20 Handelstage, Stichproben, Mittelwert, Median, Treffer und Fehlprognosen, Wilson-Intervalle sowie optionaler Benchmarkvergleich.
- Dashboard, Aktienübersicht, Detailansichten, Nachrichten, Ranking, Backtesting, lokale Watchlist, Einstellungen und Datenstatus. Kombinierbare Filter einschließlich ISIN, Markt, Branche, Quelle, Kategorie, Datum, Score, Richtung und Prognosezeitraum.
- Dark/Light Mode, responsive Ansichten, Tastaturbedienung, interaktive Kursdiagramme, Watchlist-Import/-Export und lokale Speicherung persönlicher Einstellungen.
- Geplante Analyse viermal pro Stunde und Pages-Deployment mit persistentem Datenbranch.

## Veröffentlichung einrichten

1. Die Projektdateien in das Repository `PhilipDelan/stock-intelligence` übernehmen und auf den Standardbranch pushen. Für den kostenlosen Betrieb ein **öffentliches Repository** verwenden.
2. Bei [Groq](https://console.groq.com/keys) einen Schlüssel im Free-Tarif erstellen. Die persönlichen Limits unter den Organisationseinstellungen prüfen.
3. Im GitHub-Repository **Settings → Secrets and variables → Actions → New repository secret** öffnen. Als Namen `GROQ_API_KEY` und als Wert den Groq-Schlüssel eintragen.
4. Unter **Settings → Actions → General** GitHub Actions und die verwendeten offiziellen GitHub-Actions zulassen. Repository-Regeln müssen dem Workflow das Schreiben des Datenbranches `analysis-data` ermöglichen. Die erforderliche Schreibberechtigung steht im Analysejob.
5. Unter **Settings → Pages → Build and deployment → Source** die Option **GitHub Actions** wählen. Eine gegebenenfalls vorhandene Freigaberegel für die Umgebung `github-pages` beachten.
6. Unter **Actions → Aktienanalyse und Pages → Run workflow** den Standardbranch auswählen und den Lauf starten.
7. Nach erfolgreicher Veröffentlichung erscheint die URL im Publish-Job und unter Settings → Pages. Bei diesem Repository ist die übliche Adresse `https://philipdelan.github.io/stock-intelligence/`.
8. Der Zeitplan startet anschließend zu Minute 7, 22, 37 und 52 jeder UTC-Stunde. Unter Actions sind letzte Läufe, Fehler und ein manueller Neustart erreichbar.

Ohne Groq-Schlüssel funktioniert der Nachrichtenabruf einschließlich Kursaktualisierung. Der Datenstatus zeigt den fehlenden Schlüssel und die Warteschlange. Andere Secrets sind für die Startkonfiguration nicht erforderlich. `GITHUB_TOKEN` stellt GitHub dem Workflow automatisch bereit.

Geplante GitHub-Läufe können verzögert werden oder ausfallen. Nach längerer Inaktivität kann GitHub den Zeitplan abschalten. Datum und Alter des Datenstands sind auf der Website sichtbar. Die aktuellen Plattformbedingungen sind in [docs/betrieb.md](docs/betrieb.md) verlinkt.

## Lokale Entwicklung

Voraussetzungen sind Python 3.13, Git und Node.js ab Version 22.7 für die JavaScript-Tests. Terminal im Projektordner öffnen und ausführen.

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m scripts.main validate
python -m http.server 8000 --directory site
```

Dann `http://localhost:8000` öffnen. Der eingecheckte Datenstand enthält echte abgerufene Quellenmetadaten und einen als Tageskurs gekennzeichneten TWSE-Kurs. Die Erstanalyse benötigt das eingerichtete Actions-Secret.

Für einen lokalen Nachrichtenlauf können `python -m scripts.main prepare` und danach `python -m scripts.main finish` ausgeführt werden. Das lokale Checkpoint liegt unter `.runtime/`. KI-Anfragen werden regulär ausschließlich im Actions-Backend freigeschaltet. Eine `.env`-Datei wird nicht automatisch geladen.

`python -m scripts.main seed` erzeugt einen leeren öffentlichen Startstand mit Unternehmensstammdaten. Dieser Befehl überschreibt die öffentliche JSON-Datei und eignet sich zum Prüfen der leeren Oberfläche.

## Konfiguration

### Aktien

`config/stocks.json` ist eine Liste von Objekten mit `symbol`, `name`, `isin`, `aliases`, `sector`, `exchange`, `country`, `markets`, `timezone` und `benchmark`. Beispiel für ein zusätzliches Instrument mit realen, selbst geprüften Stammdaten nach demselben Schema ergänzen.

- `symbol` identifiziert eine konkrete Notierung und muss eindeutig bleiben. Ein Symbol darf später keiner anderen ISIN zugewiesen werden.
- `aliases` enthält eindeutige Unternehmensnamen. Freistehende kurze Börsenkürzel werden nur mit Kennzeichnungen wie `$AAPL` oder `NASDAQ: AAPL` erkannt.
- `markets` ordnet die manuell ausgewählten Marktgruppen zu. Zusammensetzungen und Quellen regelmäßig prüfen.
- `timezone` verwendet IANA-Namen, beispielsweise `Europe/Berlin`.
- `benchmark` ist ein optionales Symbol einer zusätzlich importierten Kursreihe. Initial ist der Wert `null`.

Entfernte Unternehmen verbleiben im historischen Archiv. Ihre Prognosen behalten Branche, ISIN und Benchmark vom Analysezeitpunkt. Die laufende Warteschlange berücksichtigt nur das aktive Universum.

### RSS-Feeds

`config/feeds.json` enthält `name`, `url`, `language` und `terms`. Neue Quellen nur mit geprüften Weiterverwendungsrechten für die veröffentlichten Metadaten hinzufügen. HTTPS ist erforderlich. Weiterleitungen zu anderen Hosts werden beim Abruf abgewiesen. Die Quellenansicht nennt die jeweils aktiven Feeds.

Die aktive Auswahl liefert Unternehmens-, Wettbewerbs-, Finanzaufsichts-, Geldpolitik-, Arzneimittel- und NASA-Meldungen. Die 114 vom Betreiber vorgeschlagenen Feeds stehen separat in `config/feed_candidates.json`. Nur Einträge in `config/feeds.json` werden abgerufen. Ein öffentlicher RSS-Link allein bestätigt keine Freigabe zur KI-Auswertung und Weiterveröffentlichung. NASA ist aus der Vorschlagsliste aktiviert; die übrigen Quellen sind noch nicht freigegeben. Siehe [Quellenprüfung](docs/quellen.md).

### Budget und Betrieb

`config/settings.json` definiert unter anderem die täglichen Anfragen (32), täglichen Tokens (120.000), maximalen Analysen je Lauf (2), Feedparallelität (3), Warteschlangenalter (7 Tage), Rankingfenster (14 Tage), Halbwertszeit (48 Stunden) und Mindeststichprobe (30).

Vor dem KI-Schritt werden je reserviertem Auftrag konservativ 7.900 Tokens im Datenbranch gesichert. Nach erfolgreichem Abschluss wird auf die gemeldete tatsächliche Nutzung korrigiert. Bei einem Prozessabbruch bleibt die Reservierung für diesen UTC-Tag verbraucht. Dadurch kann ein Neustart das Budget nicht nochmals ausgeben. Zwischen KI-Aufrufen liegt eine Minute Abstand. Die Anfrage wird zusätzlich anhand ihrer UTF-8-Größe begrenzt.

Ein HTTP-429-Fehler setzt eine persistente Pause unter Berücksichtigung von `Retry-After`. Netzwerk- und API-Fehler pausieren ebenfalls. Ungültige Modellantworten werden nach drei Versuchen in Quarantäne genommen. Die Anzahl steht im öffentlichen Status. Nach Diagnose können die zugehörigen Einträge im Feld `failures` des Datenarchivs gezielt entfernt werden.

Nutzungszähler gelten für diese Anwendung. Andere Anwendungen derselben Groq-Organisation können das persönliche Kontingent verbrauchen. Der Betreiber muss den Free-Tarif und seine tatsächlichen Limits prüfen. Die Anwendung schaltet kein Ersatzmodell ein. [Groq-Limits](https://console.groq.com/docs/rate-limits)

### Kurse und CSV-Import

Für den TWSE-Titel `2330` wird der kostenlose Open-Data-Endpunkt einmal je täglichem Veröffentlichungsfenster abgerufen und dauerhaft zwischengespeichert. Die Historie wächst ab Inbetriebnahme. Die Daten sind unbereinigte Tageswerte. Datum und Quelle werden angezeigt. Die Schnittstelle bietet keine gesicherte Veröffentlichungsuhrzeit. Für andere internationale Börsen konnte für dieses Projekt keine allgemein passende kostenlose Weitergabeberechtigung bestätigt werden. [TWSE-Datensatz](https://data.gov.tw/en/datasets/11549)

Weitere Reihen als CSV unter `market/` ablegen und in `market/providers.json` registrieren. Diese Datei enthält initial eine leere Liste. Ein Eintrag sieht so aus.

```json
{
  "type": "csv",
  "file": "aapl.csv",
  "symbol": "AAPL",
  "currency": "USD",
  "timezone": "America/New_York",
  "source": "Name der berechtigten Quelle",
  "license_url": "https://example.org/license",
  "public_redistribution": true
}
```

Dateinamen und Lizenz müssen durch die tatsächlich berechtigte Quelle ersetzt werden. Mit `public_redistribution: true` bestätigt der Betreiber die Weitergabeberechtigung. CSVs werden öffentlich Teil des Repositorys.

Pflichtspalten sind `date,close,closed_at`. Datum verwendet `YYYY-MM-DD`, Zahlen einen Dezimalpunkt und Uhrzeiten ISO 8601 mit Zeitzone. `closed_at` ist der tatsächliche Börsenschluss. Optionale Spalten sind `high,low,volume,market_cap`. Neue Zeilen fortlaufend ergänzen, historische Zeilen erhalten. Doppelte Tage, ungültige Zahlen, Zukunftsdaten und widersprüchliche Kursspannen werden abgewiesen.

Für Backtests werden zusätzlich **alle vier** Spalten `session,opened_at,adj_open,adj_close` benötigt. `session` ist eine fortlaufende Sitzungsnummer aus dem tatsächlichen Börsenkalender. Feiertage überspringen die Nummerierung nicht. Eine fehlende Kurszeile hinterlässt eine Lücke. `opened_at` enthält die wirkliche Eröffnungszeit einschließlich Zeitzonenwechsel und Sonderhandelstagen. Bereinigte Eröffnungs- und Schlusskurse müssen dieselbe Kapitalmaßnahmenbasis verwenden. Bei unvollständigen Angaben wird die Reihe nur als Kursanzeige verwendet.

Das Provider-Protokoll in `scripts/market_data.py` kann um weitere lizenzierte Anbieter erweitert werden. Bestehende CSV-Konfiguration für ein Symbol hat Vorrang vor TWSE.

## Titelprüfung und neue Einzelanalyse

1. Zunächst wird ausschließlich der RSS-Titel normalisiert und geprüft. Beschreibungen, Content-Felder und verlinkte Artikel werden nicht gelesen. Titel ohne erkennbaren Bezug zum konfigurierten Universum werden sofort verworfen und weder archiviert noch an Groq gesendet.
2. Unternehmensnamen und explizite Ticker liefern direkte Kandidaten. Regeln für Zinsen, Halbleiter, Energiepreise, Banken, Pharma, Automobile und Cloud liefern mögliche Branchenbezüge. Allgemeine Geldpolitik wird Banken und breiten ETFs zugeordnet; einzelne Fondsbestände werden nicht angenommen. Die Heuristik kann relevante Titel übersehen und Fehlzuordnungen liefern.
3. Die KI prüft jeden Kandidaten separat. `impact=keiner` erzeugt kein Signal, keinen Rankingbeitrag und keinen erneuten Auftrag. Die Entscheidung bleibt über die Auftrags-ID nachvollziehbar. Ausstehende und von der KI bestätigte Zuordnungen sind in der Oberfläche unterscheidbar.
4. Jede neue Analyse enthält unter `assessment` Betroffenheit, subjektive Wahrscheinlichkeit der Betroffenheit und für Anstieg/Seitwärts/Rückgang, ein mögliches Zeitfenster ab Analysezeit, eine allgemeine Prüfungsidee (Kauf prüfen, Verkauf prüfen, Abwarten) und eine Begründung aus ein bis zwei Sätzen. Es gibt keine automatische Order und keine Berücksichtigung eines persönlichen Depots.

Die Richtungsprozentwerte ergeben gemeinsam 100 oder bleiben gemeinsam `null`. Unbekanntes Zeitfenster erfordert unbekannte Richtungsprozente. Werte müssen zur Signalrichtung und Handlung passen; Scores und Konfidenz werden niemals in Prozentwerte umgerechnet. **Diese Zahlen sind subjektive, nicht statistisch kalibrierte KI-Schätzungen.** Bei fehlender Grundlage wird „Nicht einschätzbar“ angezeigt.

Gewinn-/Verlusthöhe bleibt ohne prüfbaren Ausgangskurs und explizites Kursziel in derselben Währung unbekannt. Das Backend akzeptiert nur den nachgerechneten Abstand zum genannten Ziel, bei höchstens vier Tage altem Kurs und genau einem Kandidaten im Titel. Diese Zahl ist weder erwarteter Gewinn noch maximale Verlusthöhe; der Zielzeitpunkt ist nicht belegt. Externe TradingView-Anzeigen werden nicht ausgelesen. Historische Prognosen erhalten keine nachträglich erfundenen neuen Felder und bleiben unverändert.

## Bewertungs- und Rankingmethode

Wichtigkeit wird als 0–20 unbedeutend, 21–40 gering, 41–60 relevant, 61–80 wichtig und 81–100 sehr wichtig eingestuft. Der Anstiegsscore wird als 0–20 stark negativ, 21–40 negativ, 41–59 neutral, 60–79 positiv und 80–100 stark positiv angezeigt.

Das Modell erhält Metadaten, Unternehmensbezug, Quellenbestätigungen, gegebenenfalls den letzten verfügbaren Kurs und bis zu zwei weitere aktuelle Meldungen. Es soll wirtschaftliche Bedeutung, Überraschung, Informationsqualität, Widersprüche, Umfeld und Einpreisung begründen. Die Einschätzung mit Begründung bleibt gespeichert. Fehlende Informationen werden explizit gekennzeichnet. Die knappe Metadatengrundlage begrenzt die Analysequalität.

Für jede Aktie wird pro eindeutig zusammengeführter Meldung ein Beitrag berücksichtigt. Mit Alter `t` in Stunden und Halbwertszeit `H` gilt das Gewicht `w = 2^(-t/H)`. Alter basiert auf der Veröffentlichungszeit, ersatzweise dem ersten Abruf. Beiträge außerhalb des Rankingfensters entfallen. Der Rangscore ist

```text
50 + Summe((Score - 50) × w) / max(1, Summe(w))
```

Positive und negative Beiträge wirken damit in beide Richtungen. Einzelne alte Signale bewegen sich zur neutralen 50. Andere Scorefelder werden analog mit Basis null gewichtet. Die Tabellen nennen Score, Konfidenz, Wichtigkeit, Meldungsanzahl und letzte Analyse. Das Modell liefert keine statistische Eintrittswahrscheinlichkeit.

Ein numerisches Kurspotenzial wird nur übernommen, wenn eine passende Kurszielangabe in derselben Währung in den Quellenmetadaten überprüfbar ist und die Berechnung mit einem frischen Kurs übereinstimmt. Andernfalls bleibt es unbekannt.

## Backtesting und Grenzen der Statistik

Jede Prognose entsteht mit dem tatsächlichen Abschlusszeitpunkt der KI-Verarbeitung. Der Einstieg erfolgt zur ersten **nachfolgenden** Börseneröffnung. Auch bei Nachrichten während des Handelstages wird der nächste Eröffnungskurs verwendet. Ein Horizont von einem Tag endet am Schluss dieser Einstiegssitzung, fünf bzw. zwanzig Tage am entsprechenden Sitzungsschluss.

Nur abgeschlossene Sitzungen mit lückenloser Nummerierung und konsistent bereinigten Kursen sind auswertbar. Die Richtung gilt bei mehr als +0,5 % als positiv, unter −0,5 % als negativ und dazwischen als neutral. Die Trefferprüfung nutzt die für den jeweiligen Horizont gespeicherte Richtung. Ausgewertete Ergebnisse werden anschließend eingefroren.

Die Tabellen gruppieren nach Kategorie, Branche, Scoreband, Symbol und Horizont. Trefferquoten und 95-%-Wilson-Intervalle erscheinen ab 30 Ergebnissen je Gruppe. Das ist eine Mindestanzeigegrenze. Überlappende Prognosen und gemeinsame Nachrichten können Ergebnisse korrelieren, wodurch das Intervall die Unsicherheit unterschätzen kann. Mittelwert und Median beziehen sich auf die tatsächliche Aktienrendite. Gebühren und Ausführungsslippage werden nicht modelliert.

Benchmarkwerte werden nur bei übereinstimmender Währung sowie exakt gleichen Ein- und Ausstiegszeiten verwendet. Eine fehlende Benchmark wird als fehlend ausgewiesen. Brier Scores und kalibrierte Wahrscheinlichkeiten benötigen eine separat entwickelte und zeitlich getrennt validierte Kalibrierung. Die Anwendung veröffentlicht qualitative Scores sowie ausdrücklich unkalibrierte, subjektive KI-Prozentangaben in den neuen Einzelanalysen; diese werden nicht als empirisch nachgewiesene Wahrscheinlichkeiten oder im Brier Score verwendet.

Das Archiv erhält ausgeschiedene Unternehmen und historische Prognosen, wodurch eine rückwirkende Beschränkung auf heutige Gewinner vermieden wird. Die manuelle Startauswahl enthält trotzdem Auswahlverzerrungen. Fehlende oder fehlerhafte Kalender, Delisting-Erlöse und Kapitalmaßnahmen begrenzen belastbare Auswertungen. TWSE-Tageswerte bleiben deshalb für Backtests gesperrt. Eine universelle Bias-Freiheit kann aus unvollständigen Ausgangsdaten nicht abgeleitet werden.

## Speicherung, Sicherheit und Wiederanlauf

Der Branch `analysis-data` enthält `state.json` mit Nachrichten, unveränderlichen Prognosen, abgeschlossenen Backtests, Kurscache und Nutzungsstatistik. Der Workflow sichert vor dem Groq-Schritt die Reservierung und nach Tests die Ergebnisse. Die Website erhält erst anschließend den neuen Datenstand als ein einzelnes `site/data/dashboard.json`. Ein Abbruch zwischen Reservierung und Abschluss verbraucht konservativ das reservierte Budget, ein fehlgeschlagenes Deployment kann beim nächsten Lauf erneut veröffentlicht werden.

Die Produktion nutzt eine gemeinsame Concurrency-Gruppe ohne Abbruch laufender Jobs. Git-Pushes überschreiben konkurrierende Archivänderungen nicht. Automatische Datencommits erzeugen keine rekursiven Analyseläufe. Die Produktionsanalyse startet nur im öffentlichen Repository auf dessen Standardbranch. PR-Tests haben Leseberechtigung und erhalten keinen Groq-Schlüssel.

API-Schlüssel werden ausschließlich im Groq-Schritt aus GitHub Secrets gelesen. Logs nennen Fehlerklassen und HTTP-Statuscodes. Externe URLs und JSON werden geprüft. XML-Entitäten sind gesperrt. Externe Texte kommen als Daten in eine feste Systemanweisung. Das Modell erhält keine Werkzeuge und löst keine Aktionen aus. Eine zuverlässige inhaltliche Erkennung sämtlicher Prompt-Injection-Varianten bleibt eine Modellgrenze. Die Ausgabe wird erneut auf Schema, Werte und Unternehmensbezug geprüft.

Das Frontend verwendet Textknoten für externe Inhalte, eine Content Security Policy und HTTPS-Links. Watchlist und persönliche Filter bleiben im Browser. Nachrichtenmetadaten werden für die Analyse an Groq übermittelt. Das Archiv und veröffentlichte Kursdateien sind öffentlich und dürfen nur dafür geeignete Daten enthalten.

## Tests

```sh
python -m unittest discover -s tests -v
node --test tests/*.test.mjs
python -m scripts.main validate
```

Die Tests verwenden synthetische Modell- und Kurswerte ohne kostenpflichtige API-Aufrufe. Getestet werden RSS/Atom, Duplikate, Unternehmenszuordnung, Schema- und URL-Validierung, Promptgrenzen, Ranking, Budgetreservierung, HTTP 429, Netzwerkfehler, Archivkorruption, CSV, TWSE und zeitlich korrekte Backtests. JavaScript-Tests prüfen Suche, kombinierte Filter, Rankings und Datenvalidierung.

Der echte Abruf aller fünf konfigurierten Feeds und des TWSE-Endpunkts wurde am 30. November 2026 erfolgreich durchgeführt. Ein authentifizierter Groq-Aufruf steht bis zur Einrichtung des Secrets aus. Die Browser-Testanbindung war in der Entwicklungsumgebung nicht erreichbar. Desktop-/Mobil-Layout und tatsächliche Browserinteraktionen sind deshalb noch visuell zu prüfen.

## Fehlerbehebung

| Beobachtung | Prüfung und Maßnahme |
| --- | --- |
| KI ohne Schlüssel | Secret exakt als `GROQ_API_KEY` anlegen und Workflow starten |
| KI pausiert / HTTP 429 | Persönliche Organisationslimits und andere Anwendungen prüfen, Pause abwarten |
| Warteschlange wächst | Tages-/Lauflimits, Meldungsalter und verfügbare Tokens im Datenstatus prüfen |
| Ungültige Modellantwort | Quarantäne und fachliches Schema prüfen, keine Ausgabe ungeprüft übernehmen |
| Quelle eingeschränkt | Feed-URL, Nutzungsrechte und HTTP-Erreichbarkeit prüfen |
| Kurs fehlt | Freigegebenen CSV-Anbieter konfigurieren oder TWSE-Datenstand prüfen |
| Keine Backtests | Bereinigte Kurse, vollständige Sitzungsspalten und abgelaufenen Horizont prüfen |
| Archivprüfung schlägt fehl | Fehlerhafte Datei im Datenbranch anhand der Git-Historie korrigieren |
| Push abgelehnt | Branch-Regeln, Workflow-Schreibrechte und konkurrierende Änderungen prüfen |
| Pages schlägt fehl | Pages-Quelle auf GitHub Actions setzen, Umgebung und Deploymentberechtigungen prüfen |
| Datenstand veraltet | Actions-Zeitplan aktivieren und manuell starten |
| Browser meldet Ladefehler | HTTP-Server verwenden und `site/data/dashboard.json` prüfen |

Git-Historie und öffentliche JSON-Dateien wachsen mit der Betriebszeit. Größe, Laufzeit und Ladezeit überwachen. Große Installationen können Archive nach Zeitraum aufteilen und die ausgelieferte Ansicht begrenzen. Vor einer solchen Umstellung die historischen Prognosen und Referenzen erhalten.

## Dateien und Erweiterung

- `.github/workflows/` enthält Produktion, Deployment und CI.
- `scripts/` enthält Abruf, KI, Speicherung, Marktadapter, Ranking und Backtesting.
- `config/` enthält Feeds, Unternehmen und Budgeteinstellungen.
- `market/` enthält die Providerkonfiguration und gegebenenfalls freigegebene CSVs.
- `site/` enthält die gesamte statische Anwendung und den öffentlichen Datenstand.
- `tests/` enthält Python- und JavaScript-Regressionstests.
- `docs/` enthält geprüfte Quellenbedingungen, Dienstlimits und den Abschlussbericht.

Weitere Feeds, Stammdaten und berechtigte Kursanbieter lassen sich über Konfiguration und Provider-Protokoll ergänzen. Eine künftige Kalibrierung benötigt unabhängige zeitliche Trainings-/Testfenster, ausreichende Stichproben und gesonderte Qualitätsprüfung.

### Ergänzte Kursanzeige im Browser

Bei fehlenden importierten Preisen zeigt die Aktienübersicht nun TradingView-Kurswidgets. Dazu ist kein weiterer API-Schlüssel erforderlich. Verzögerungen, Handelsplatz und Währung sind sichtbar. Für einige internationale Titel erscheint eine alternative gettex-Notierung derselben ISIN in EUR. Die Watchlist lädt keine externen Widgets automatisch, einzelne Kurse sind über die Detailansicht erreichbar. Die externen Anzeigewerte werden nicht im Backend gespeichert. Quellenbedingungen und Datenschutz sind in [docs/quellen.md](docs/quellen.md) dokumentiert.

### Weltweite Suche, ETFs und laufende Charts

Die Konfiguration enthält jetzt 25 Aktien und acht ETFs. In „Aktien & ETFs“ lassen sie sich nach Wertpapierart filtern und über die bestehende Watchlist speichern. „Märkte entdecken“ öffnet die weltweite Symbolsuche des Datenanbieters. Im Chart oben links auf den Wertpapiernamen klicken, einen Namen oder ein Kürzel suchen und dort Aktien oder ETFs auswählen. Ein bekanntes Börsenkürzel wie `NASDAQ:TSLA` lässt sich auch direkt auf eine Detailseite öffnen.

Jede konfigurierte Detailseite enthält einen großen interaktiven Chart mit automatischer Datenaktualisierung und Intervallauswahl. Je nach Handelsplatz sind Echtzeitwerte, indikative Daten, verzögerte Kurse oder Tagesendwerte verfügbar. Für die deutschen Aktien und Xetra-ETFs werden in Detailcharts geprüfte gettex-Notierungen derselben ISIN in EUR verwendet. Für zusätzliche Wertpapiere außerhalb der Konfiguration stehen Chart und Suche bereit. Serverseitige Nachrichtenanalysen entstehen für das konfigurierte Universum. Weitere Instrumente lassen sich in `config/stocks.json` ergänzen. Das optionale Feld `instrument_type` unterscheidet `Aktie` und `ETF`. Alte Datensätze bleiben kompatibel.

## Aktualisierung einer geöffneten Seite

Die Webseite prüft jede Minute sowie beim erneuten Aktivieren des Tabs auf ein neues `data/dashboard.json`. Unveränderte Daten bauen die Ansicht nicht neu auf. Gleichzeitige Prüfungen teilen einen laufenden Abruf; nach 15 Sekunden wird eine hängende Anfrage abgebrochen. Bei einem Netzwerk-, HTTP- oder Validierungsfehler bleibt der letzte gültige Datenstand sichtbar. Eine spätere erfolgreiche Prüfung entfernt den Fehlerhinweis. Unter Datenstatus ist auch ein manueller Abruf möglich.

Seitenleiste und Datenstatus bewerten das Alter des letzten Quellenabrufs zur aktuellen Browserzeit. Nach mehr als einer Stunde zeigen beide „Datenstand veraltet“, auch wenn im gespeicherten Snapshot noch „Aktuell“ steht. Der letzte Quellenabruf und die letzte KI-Analyse werden getrennt angezeigt. Dieses Nachladen startet keine Groq-Anfrage und keinen GitHub-Workflow. Der geplante Serverlauf bleibt von GitHub Actions abhängig.

## Unabhängiger 15-Minuten-Zeitgeber

Ein unabhängiger Auslöser ist in `ops/scheduler/` vorbereitet. Er startet denselben GitHub-Workflow über die offizielle API. Die GitHub-Zeitplanung bleibt als Rückfallebene bestehen. Die Cloudflare-Variante überspringt frische Abrufe und bereits laufende oder wartende Produktionsläufe. Die cron-job.org-Vorlage ist ausdrücklich deaktiviert und enthält nur einen Platzhalter statt eines Tokens.

**Vorbereitet bedeutet noch nicht aktiviert:** Für den externen Betrieb ist ein Konto beim gewählten Zeitgeber und eine auf dieses Repository beschränkte GitHub-Actions-Berechtigung erforderlich. Es wurden kein externer Dienst eingerichtet und keine Zugangsdaten an einen solchen Dienst übertragen. Einrichtung und Grenzen stehen in [ops/scheduler/README.md](ops/scheduler/README.md).

Bei einer ungültigen Modellantwort wird der folgende Versuch vorsichtiger angefragt: Das Ausgabeschema erzwingt unbekannte Richtungswahrscheinlichkeiten und „Abwarten“. Die KI erstellt dabei eine neue Einschätzung; widersprüchliche Prozentwerte werden weder passend gerechnet noch veröffentlicht. Das konkrete angefragte Schema wird zusätzlich zur allgemeinen fachlichen Prüfung serverseitig validiert. Börsenkürzel sind im Modell-Ausgabeschema auf das angefragte Wertpapier beschränkt.
