# Unabhängiger Zeitgeber

Dieser Ordner bereitet einen von GitHubs Cron-Auslösung unabhängigen Start vor.
Der bisherige Workflow bleibt unter GitHub Actions und veröffentlicht weiter auf
GitHub Pages. Ein externer Timer startet ihn über `workflow_dispatch`.

**Aktivierungsstand:** Nur vorbereitet, nicht extern eingerichtet. Die Vorlagen
enthalten keine echten Zugangsdaten. Ein Konto beim ausgewählten Dienst und ein
gezielt dafür erstellter GitHub-Zugang werden zur Aktivierung noch benötigt.

## GitHub-Berechtigung

Im eigenen GitHub-Konto unter **Settings → Developer settings → Personal access
tokens → Fine-grained tokens** ein Token ausschließlich für das Repository
`PhilipDelan/stock-intelligence` erstellen. Repository-Berechtigung: **Actions:
Read and write**. Ein Ablaufdatum wählen und den Zugang vor Ablauf erneuern.
Das Token beim Zeitgeber als geheime Zugangsinformation hinterlegen, nie in Git,
einem Kommandozeilenargument oder einer eingecheckten JSON-Datei speichern. Der
Groq-Schlüssel bleibt ausschließlich im bestehenden GitHub Actions Secret.

[GitHub-API und Berechtigungen](https://docs.github.com/en/rest/actions/workflows#create-a-workflow-dispatch-event)

## Einfache Variante: cron-job.org

1. Eigenes Konto unter [cron-job.org](https://cron-job.org/) anlegen und anmelden.
2. Einen zunächst deaktivierten Auftrag für folgende URL erstellen:
   `https://api.github.com/repos/PhilipDelan/stock-intelligence/actions/workflows/analysis.yml/dispatches`.
3. Methode **POST** wählen. Header `Accept: application/vnd.github+json`,
   `Content-Type: application/json`, `X-GitHub-Api-Version: 2026-03-10` setzen.
   Den Header `Authorization: Bearer …` ausschließlich im eigenen Dienstkonto
   mit dem vorbereiteten Token ergänzen.
4. Request-Body: `{"ref":"main"}`. Zeitplan UTC, jede Stunde zu Minute
   **7, 22, 37, 52**, täglich. Das entspricht einem Abstand von 15 Minuten.
5. Testlauf auslösen. HTTP 200 oder 204 und anschließend den erfolgreichen
   GitHub-Lauf sowie einen neuen `status.updated_at` im öffentlichen
   `data/dashboard.json` prüfen. Erst dann den Auftrag aktivieren.

`cron-job.template.json` entspricht dem dokumentierten API-Format. Die Vorlage
ist absichtlich deaktiviert und verwendet einen Platzhalter. Sie darf nicht mit
einem echten Token eingecheckt werden. Der direkte Auftrag besitzt keine
Vorabprüfung auf bereits laufende Jobs. Die vorhandene GitHub-Concurrency und
das dauerhaft gespeicherte Tagesbudget verhindern gleichzeitige Archivschreiber
und doppelte Analysen derselben Meldungszuordnung.

[cron-job.org-API](https://docs.cron-job.org/rest-api.html)

## Alternative: Cloudflare Worker

`worker.mjs` prüft zuerst den letzten öffentlichen Abrufstand. Ist er jünger als
zwölf Minuten, wird kein zusätzlicher Lauf gestartet. Andernfalls prüft der
Worker bestehende Produktionsläufe und startet nur, wenn keiner läuft oder
wartet. Der öffentliche `/health`-Endpunkt zeigt lediglich, ob ein Token
konfiguriert ist; er startet keine Analyse und prüft nicht die Gültigkeit des
Tokens. Die private Berechtigung wird nie an GitHub Pages übertragen.

Nach Anmeldung im eigenen Cloudflare-Konto aus diesem Verzeichnis:

```sh
npx wrangler login
npx wrangler deploy
npx wrangler secret put GITHUB_ACTIONS_TOKEN
```

Das letzte Kommando fragt den Wert verdeckt ab. Ohne das Secret schlägt ein
Cronlauf fehl, ohne einen GitHub-Lauf auszulösen. Die neue Cron-Konfiguration
kann bis zu 15 Minuten zur Verteilung benötigen. Nach der Einrichtung einen
Cron-Test im Cloudflare-Konto ausführen und den gestarteten GitHub-Lauf sowie
den anschließend veröffentlichten Abrufstand prüfen.

Die geplanten 96 Aufrufe täglich liegen unter dem veröffentlichten kostenlosen
Kontingent von 100.000 Worker-Aufrufen pro Tag. Den Free-Tarif verwenden; es wird
kein kostenpflichtiger Tarif benötigt. Laufzeit-, CPU- und Verfügbarkeitsgrenzen
gelten weiterhin. Weder der externe Trigger noch die GitHub-Runner versprechen
einen minutengenauen Ausführungsbeginn. Die Variante vermeidet die alleinige
Abhängigkeit von GitHubs Cron-Auslösung.

[Cloudflare Cron](https://developers.cloudflare.com/workers/configuration/cron-triggers/)
· [Cloudflare-Kontingente](https://developers.cloudflare.com/workers/platform/pricing/)

## Lokale Prüfung

```sh
node --test tests/scheduler.test.mjs
```

Die Tests brauchen keine Zugangsdaten und starten keinen externen Workflow.
Ein echter API-Test darf das Token nur im Prozessspeicher beziehen und benötigt
keine Änderung des öffentlichen HTTP-Endpunkts. Keine Browser- oder lokale
Desktop-Sitzung wird für den späteren Cloudbetrieb benötigt.
