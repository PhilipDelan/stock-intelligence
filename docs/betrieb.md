# Betrieb, Kontingente und Dienste

Stand der Dokumentationsprüfung ist der 30. November 2026. Die folgenden Werte gelten unter den jeweils genannten Tarifbedingungen. Der Betreiber kann sein tatsächliches Groq-Kontingent und den GitHub-Verbrauch in seinen Kontoeinstellungen prüfen.

## Groq

Groq führt `openai/gpt-oss-120b` als Textmodell für Chat Completions. Der HTTPS-Endpunkt lautet `POST https://api.groq.com/openai/v1/chat/completions`. Die Authentifizierung erfolgt mit dem API-Schlüssel als Bearer-Token. Für strukturierte Analysen unterstützt das Modell `response_format.type = json_schema` und `json_schema.strict = true`. Das Schema muss alle Objekte für zusätzliche Felder sperren und alle definierten Felder als erforderlich kennzeichnen. Fehlende Erkenntnisse lassen sich beispielsweise durch einen ausdrücklich erlaubten Nullwert ausdrücken. Die fachliche Prüfung von Werten und Unternehmenszuordnungen erfolgt in der Anwendung. [Modellkarte](https://console.groq.com/docs/model/openai/gpt-oss-120b) · [API-Referenz](https://console.groq.com/docs/api-reference) · [Structured Outputs](https://console.groq.com/docs/structured-outputs)

| Standardkontingent im Free-Tarif für dieses Modell | Pro Minute | Pro Tag |
| --- | ---: | ---: |
| Anfragen | 30 | 1.000 |
| Tokens | 8.000 | 200.000 |

Die Grenzen gelten auf Organisationsebene. Andere Anwendungen mit Schlüsseln derselben Organisation verbrauchen ebenfalls Kontingent. Das zuerst ausgeschöpfte Kontingent begrenzt weitere Anfragen. Groq antwortet bei Überschreitung mit HTTP 429 und kann die Wartezeit in Sekunden im Header `retry-after` nennen. Ein weiterer Schlüssel derselben Organisation schafft kein zusätzliches Kontingent. [Groq-Limits](https://console.groq.com/docs/rate-limits) · [Persönliche Organisationslimits](https://console.groq.com/settings/organization/limits)

Für den kostenlosen Betrieb einen Schlüssel aus einer Organisation im **Free-Tarif** verwenden. Bereits auf den Developer-Tarif umgestellte Konten können ab dem ersten Token Kosten verursachen. Projektinterne Zähler begrenzen den Verbrauch dieser Anwendung. Verbindlich für die Abrechnung ist der bei Groq eingestellte Tarif. [Groq-Abrechnung](https://console.groq.com/docs/billing-faqs)

## GitHub Actions und Pages

Für das Null-Euro-Setup ein öffentliches Repository mit GitHub Free und einen GitHub-gehosteten Standard-Linux-Runner verwenden. GitHub führt solche Standard-Runner kostenlos aus. In privaten Repositories wird Runner-Rechenzeit auf das tarifabhängige Kontingent angerechnet. GitHub Free stellt Pages für öffentliche Repositories bereit. [Actions-Abrechnung](https://docs.github.com/en/billing/concepts/product-billing/github-actions) · [Pages-Tarife und Grenzen](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)

Der Zeitplan `7,22,37,52 * * * *` entspricht vier geplanten Starts pro Stunde bzw. 96 pro Tag. GitHub führt den Workflow auf dem Standardbranch aus. Bei hoher Last können Starts verspätet erfolgen oder ausfallen. Nach 60 Tagen ohne Repository-Aktivität kann GitHub den Zeitplan eines öffentlichen Repositories deaktivieren. Unter **Actions** lässt er sich wieder aktivieren und bei Bedarf manuell starten. Ein verspäteter Abruf kann nur Meldungen nachholen, die noch im Feed enthalten sind. [GitHub-Zeitplanung](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)

In **Settings → Pages → Build and deployment** die Quelle **GitHub Actions** wählen. Das Deployment benötigt `pages: write` und `id-token: write`. Für einen Datencommit benötigt der schreibende Job `contents: write`. Ein vom integrierten `GITHUB_TOKEN` ausgeführter Push löst keinen weiteren Push-Workflow aus. Repository-Regeln können das Schreiben durch die Action einschränken. [Pages-Workflow](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) · [Workflow-Auslösung](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow#triggering-a-workflow-from-a-workflow)

Eine veröffentlichte Pages-Site darf höchstens 1 GB groß sein. Für Bandbreite gilt eine weiche Grenze von 100 GB pro Monat. Ein Pages-Deployment läuft nach zehn Minuten ab. Bei vier Analyseläufen pro Stunde fallen über 30 Tage bis zu 2.880 Läufe an. Sollen Prognosen zwischen Läufen erhalten bleiben, brauchen sie persistenten Speicher. Bei Speicherung in Git wächst die Historie auch dann, wenn die aktuell ausgelieferte Website klein bleibt. Mit `git count-objects -vH` lässt sich die Größe eines vollständigen lokalen Klons beobachten. GitHub sperrt einzelne Git-Objekte über 100 MB. Größere Archive rechtzeitig aufteilen und die Größe der veröffentlichten Dateien sowie die Ladezeit der Anwendung beobachten. [Pages-Grenzen](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) · [Repository-Grenzen](https://docs.github.com/en/repositories/creating-and-managing-repositories/repository-limits)

## Geprüfte Action-Versionen

Die folgenden vollständigen Commit-IDs stammen aus den offiziellen Release-Einträgen. Ein Update sollte Release-Änderungen, Runner-Kompatibilität und die zugehörige Commit-ID gemeinsam prüfen.

| Action | Release | Commit |
| --- | --- | --- |
| actions/checkout | v7.0.1 | [`3d3c42e5aac5ba805825da76410c181273ba90b1`](https://github.com/actions/checkout/commit/3d3c42e5aac5ba805825da76410c181273ba90b1) |
| actions/setup-python | v7.1.0 | [`6d4fd22b20465ccc0f7354476588e8df7c9ca0e0`](https://github.com/actions/setup-python/commit/6d4fd22b20465ccc0f7354476588e8df7c9ca0e0) |
| actions/upload-pages-artifact | v5.0.0 | [`fc324d3547104276b827a68afc52ff2a11cc49c9`](https://github.com/actions/upload-pages-artifact/commit/fc324d3547104276b827a68afc52ff2a11cc49c9) |
| actions/deploy-pages | v5.0.1 | [`368f82528645a54fb793d4d04e342629a3f51346`](https://github.com/actions/deploy-pages/commit/368f82528645a54fb793d4d04e342629a3f51346) |
