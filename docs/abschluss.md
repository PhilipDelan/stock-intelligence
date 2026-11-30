# Abschlussbericht

Die Anwendung ist im lokalen Repository implementiert und für die Veröffentlichung mit GitHub Actions und Pages vorbereitet. Die ursprünglich vorhandene README wurde erweitert. Ein authentifizierter Groq-Lauf und ein Pages-Deployment stehen aus.

## Technische Entscheidungen

- Statische deutsche Oberfläche ohne Frontend-Build, mit sicherem DOM-Aufbau, lokaler Watchlist und Canvas-Diagrammen.
- Python-Backend mit strikter Groq-Schemaausgabe und serverseitiger fachlicher Validierung.
- Fünf Behörden-Feeds mit nachvollziehbaren Nutzungsbedingungen und einem manuell gepflegten Universum von 25 Unternehmen.
- Ein persistenter Datenbranch mit separater Reservierung des KI-Budgets vor API-Aufrufen und einer konsistenten öffentlichen Snapshot-Datei.
- Automatischer TWSE-Tageskurscache und austauschbares CSV-Providerprotokoll für zusätzliche freigegebene Daten.
- Vorwärtsauswertung auf bereinigten Kursen und tatsächlichen Handelssitzungen, eingefrorene Prognosen und Ergebnisse, nach Stichprobe begrenzte Statistik.
- SHA-fixierte GitHub-Actions und getrennte Berechtigungen für Datenänderungen und Deployment.

## Verifikation

| Prüfung | Ergebnis |
| --- | --- |
| Python-Regressionen | 28 bestanden |
| JavaScript-Regressionen | 12 bestanden |
| Konfiguration und lokaler Archivstand | gültig |
| Öffentlicher Snapshot im Frontend-Validator | gültig |
| JavaScript-Syntax | gültig |
| Shell-Syntax | gültig |
| Beide Workflow-Dateien als YAML | gültig |
| Datenarchiv mit lokalem Git-Remote | Erstanlage, Commit, unveränderter Wiederholungslauf und Wiederaufnahme bestanden |
| Echter Abruf der fünf Feeds | erfolgreich am 30.11.2026 |
| Echter TWSE-Abruf | erfolgreich, TSMC-Tageskurs mit Quellendatum 27.11.2026 |
| Groq-API | Schnittstelle mit Mock-Antworten und HTTP 429 geprüft, Live-Authentifizierung offen |
| Browserprüfung der ergänzten Kursanzeige | Desktop-Chrome zeigt echte Werte für zehn geprüfte Aktien, Mobilprüfung offen |
| GitHub-Workflow und Pages-Veröffentlichung | im Zielkonto ausstehend |

Der mitgelieferte öffentliche Stand enthält fünf echte Nachrichtenmetadatensätze und 25 Unternehmensstammsätze. Es sind keine KI-Analysen oder Backtestergebnisse vorgetäuscht. Bei der ursprünglichen Abfrage war eine Nachricht innerhalb des siebentägigen Analysefensters.

## Offene Einrichtung und Einschränkungen

1. Änderungen auf den GitHub-Standardbranch übernehmen.
2. Secret `GROQ_API_KEY` aus einer Groq-Free-Organisation setzen.
3. Pages-Quelle auf GitHub Actions stellen und Actions einschließlich Datenbranch-Schreibzugriff freigeben.
4. Workflow manuell starten und den ersten Live-Groq-Aufruf sowie das Pages-Deployment prüfen.
5. Desktop- und Mobilansichten visuell prüfen.

Die Marktabdeckung ist partiell. Internationale Kursdaten und belastbare Backtests benötigen zusätzliche berechtigte, bereinigte CSV-Reihen mit vollständigen Handelssitzungen. Die TWSE-Historie wächst erst ab Inbetriebnahme. Tatsächliche Wahrscheinlichkeiten und Brier Scores erfordern eine künftige unabhängige Kalibrierung. GitHub-Zeitpläne und kostenlose externe Dienste haben keine zugesicherte lückenlose Verfügbarkeit. Limits und Bedingungen wurden in den verlinkten offiziellen Quellen geprüft. Einzelheiten stehen in README.md, docs/betrieb.md und docs/quellen.md.

## Erstellte und geänderte Dateien

Geändert wurde README.md. Die übrigen nachstehenden Dateien wurden erstellt.

- `.env.example`
- `.github/workflows/analysis.yml`
- `.github/workflows/tests.yml`
- `.gitignore`
- `README.md`
- `config/feeds.json`
- `config/settings.json`
- `config/stocks.json`
- `docs/betrieb.md`
- `docs/quellen.md`
- `market/providers.json`
- `requirements.txt`
- `scripts/__init__.py`
- `scripts/ai_analyzer.py`
- `scripts/backtesting.py`
- `scripts/common.py`
- `scripts/main.py`
- `scripts/market_data.py`
- `scripts/open_archive.sh`
- `scripts/ranking.py`
- `scripts/rss_fetcher.py`
- `scripts/save_archive.sh`
- `scripts/storage.py`
- `site/css/style.css`
- `site/data/dashboard.json`
- `site/index.html`
- `site/js/app.js`
- `site/js/charts.js`
- `site/js/dom.js`
- `site/js/model.js`
- `tests/frontend.test.mjs`
- `tests/test_archive.py`
- `tests/test_pipeline.py`
- `docs/abschluss.md`

Ergänzt wurde `site/js/quotes.js` für externe Kursanzeigen. Die am 30. November im Browser geprüfte Ergänzung ist in docs/quellen.md dokumentiert.

## Erweiterung um ETFs und Charts

Die Auswahl umfasst jetzt 25 Aktien und acht ETFs. Die weltweite Suche im Chart ist unabhängig von dieser Konfiguration und kann zusätzliche Symbole öffnen. Das Analyseuniversum bleibt ausdrücklich partiell. Jede Detailseite erhält einen interaktiven Chart. Für deutsche Aktien und Xetra-ETFs wurden gettex-Notierungen gleicher ISIN geprüft. Der ETF-Chart wurde in Chrome mit Intradaykerzen und der Anbieteranzeige „One update per second“ beobachtet. Die Symbolsuche lieferte unter dem Filter Funds einen passenden MSCI-World-ETF. Mobilprüfung und eine Zusicherung von Echtzeitdaten für jeden Handelsplatz bleiben offen.

Geändert wurden config/stocks.json, scripts/storage.py, scripts/ai_analyzer.py, site/js/app.js, site/js/model.js, site/js/quotes.js, site/css/style.css, site/index.html, site/data/dashboard.json, tests/test_pipeline.py, tests/frontend.test.mjs, README.md sowie die Quellen- und Abschlussdokumentation.

Die Tabellenkurse wurden auf eine kompakte TradingView-Komponente umgestellt. Die doppelte Änderungsspalte entfällt. Kurs, Veränderung, Quellenkennzeichnung und alternative Handelsplätze wurden mit echten Werten im hellen und dunklen Design in Chrome geprüft.
