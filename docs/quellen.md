# Datenquellen und Abdeckung

Stand der Quellenprüfung ist der 30. November 2026. Erreichbarkeit, Rechte und Umfang beziehen sich auf die unten genannten Endpunkte und Produkte.

## Nachrichten

Die ursprünglich fünf Behörden-Endpunkte lieferten beim direkten HTTPS-Abruf HTTP 200 und ein lesbares XML-Dokument. NASA wurde anschließend mit HTTP 200 und zehn RSS-Einträgen geprüft. Die Anzahl ist eine Momentaufnahme des Feeds. Die Auswahl deckt vor allem Wettbewerbsverfahren, Aufsicht, Arzneimittelentscheidungen und Geldpolitik ab. Wie viele davon ein beobachtetes Unternehmen betreffen, schwankt von Lauf zu Lauf.

| Herausgeber | Prüfung | Verwendung und Bedingungen |
| --- | --- | --- |
| Bundeskartellamt | RSS, 30 Einträge, Deutsch | Die Behörde erlaubt die Weitergabe mit Quellenangabe und verlangt inhaltliche Unversehrtheit. Überschrift und Originalquelle kennzeichnen, eigene Analyse getrennt anzeigen. [RSS-Übersicht](https://www.bundeskartellamt.de/DE/Service/RSS/rss_node.html) · [Impressum und Copyright](https://www.bundeskartellamt.de/DE/Service/Impressum/impressum_node.html) |
| U.S. Securities and Exchange Commission | RSS, 25 Einträge, Englisch | Amtliche SEC-Pressemitteilungen. Die SEC gestattet die Weiterverwendung ihrer Behördeninhalte. Der Scanner liest Überschriften und Verweise. [Newsroom](https://www.sec.gov/newsroom/press-releases) · [Wiederverwendung und automatisierter Zugriff](https://www.sec.gov/about/webmaster-frequently-asked-questions) |
| Board of Governors of the Federal Reserve System | RSS, 20 Einträge, Englisch | Das Board bezeichnet eigene Informationen grundsätzlich als gemeinfrei und bittet um Quellenangabe. Abweichend gekennzeichnete Drittinhalte, Logos und Fotos sind ausgenommen. [Feeds](https://www.federalreserve.gov/feeds/feeds.htm) · [Copyright-Hinweise](https://www.federalreserve.gov/disclaimer.htm) |
| Competition and Markets Authority (CMA) | Atom, 20 Einträge, Englisch | Wettbewerbs- und Fusionsmeldungen der britischen Behörde. Die Veröffentlichung nennt die Behörde und verlinkt die Meldung. [Nachrichten](https://www.gov.uk/search/news-and-communications?organisations%5B%5D=competition-and-markets-authority) · [Lizenz](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/) |
| Medicines and Healthcare products Regulatory Agency (MHRA) | Atom, 20 Einträge, Englisch | Britische Meldungen zu Zulassungen und Arzneimittelsicherheit. Die Veröffentlichung nennt die Behörde und verlinkt die Meldung. [Nachrichten](https://www.gov.uk/search/news-and-communications?organisations%5B%5D=medicines-and-healthcare-products-regulatory-agency) · [Lizenz](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/) |

Für Inhalte von GOV.UK gilt der Hinweis „Contains public sector information licensed under the Open Government Licence v3.0.“ Die Lizenz nimmt unter anderem persönliche Daten, Behördenlogos und fremde Rechte aus. Die Seite veröffentlicht Quellenmetadaten und eigens erzeugte, gekennzeichnete Einschätzungen. [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/)

Für die Behörden-Feeds ist kein API-Schlüssel erforderlich. Auf den verlinkten Feed-Seiten ist kein garantiertes kostenloses Mindestkontingent ausgewiesen. Die SEC weist ausdrücklich auf Beschränkungen für automatisierte Abrufe und mögliche Sperren hin. Die Presse-Feeds der FTC und die geprüften EDGAR-Filing-Endpunkte antworteten beim Direktabruf mit HTTP 403 und gehören deshalb nicht zur Startauswahl. [SEC-Zugangsregeln](https://www.sec.gov/search-filings/edgar-search-assistance/accessing-edgar-data)

## Übernommene Feedvorschläge

Die bereitgestellte Liste mit 114 Feed-Adressen steht vollständig in `config/feed_candidates.json`. Sie ist ein Vorschlagskatalog, keine Liste aktiv abonnierter Quellen. Verfügbarkeit und Rechte der übrigen 113 Quellen sind noch nicht abschließend geprüft. Unter anderem Guardian-Feeds sind nicht aktiviert: Die aktuellen Bedingungen beziehen Metadaten ausdrücklich in die Einschränkungen zur KI-Auswertung ein. Google-News-Suchfeeds werden nicht als Freigabe der darin verlinkten Publisher behandelt. [Guardian-Nutzungsbedingungen, Abschnitt 3](https://www.theguardian.com/help/terms-of-service)

**NASA News Releases** (`https://www.nasa.gov/news-release/feed/`) ist aktiviert. Verarbeitet werden nur amtliche Überschriften und Originalverweise mit Quellenangabe, keine Logos, Fotos oder gekennzeichneten Drittinhalte. Eigene KI-Einschätzungen stehen getrennt und werden nicht als NASA-Aussagen ausgewiesen. NASA weist bei KI-Anwendungen auf Quellenoffenlegung ohne behauptete Zustimmung, Kennzeichnung der KI-Erzeugung und eigene Verantwortung für Modellfehler hin. [NASA-Nutzungshinweise](https://www.nasa.gov/nasa-brand-center/images-and-media/)

Seit der Titelumstellung werden auch bei den bisherigen Quellen keine RSS-Beschreibungen oder Artikeltexte ausgewertet. Alte Inhaltsfingerprints bleiben im unveränderten Archiv nur zur bestehenden Duplikaterkennung erhalten; neue Einträge erzeugen keine Inhaltsfingerprints. Die Seite „Datenstatus“ zeigt pro erfolgreichem Abruf geprüfte Titel, verworfene Titel und verbliebene Kandidaten. Die Zahlen beziehen sich auf höchstens 300 aufgenommene Kandidaten je Feed und sind keine Anzahl bestätigter KI-Analysen.

## Beobachtete Wertpapiere

Die Startliste umfasst **25 einzelne Aktien**. Die folgenden Anzahlen beziehen sich auf die in der Konfiguration erfassten Notierungen. Ein Unternehmen kann in mehreren Zeilen zählen. HSBC ist mit seiner Londoner Notierung erfasst. Die Kategorien berücksichtigen keine zusätzlichen ausländischen Zweitnotierungen.

| Markt oder Index | Erfasste Aktien | Beispiele und Prüfstelle |
| --- | ---: | --- |
| S&P 500 | 8 | Apple, JPMorgan Chase, Pfizer. [S&P Dow Jones Indices](https://www.spglobal.com/spdji/en/indices/equity/sp-500/) |
| Nasdaq 100 | 6 | Microsoft, NVIDIA, Alphabet A. [Nasdaq](https://www.nasdaq.com/docs/global-indexes/NDX) |
| Dow Jones Industrial Average | 5 | Apple, Amazon, JPMorgan Chase. [S&P Dow Jones Indices](https://www.spglobal.com/spdji/en/indices/equity/dow-jones-industrial-average/) |
| DAX | 3 | BASF, SAP, Siemens. [BASF-Aktieninformationen](https://www.basf.com/global/de/investors/share-and-adrs/share-overview) · [Wikidata zu SAP](https://www.wikidata.org/wiki/Q552581) |
| MDAX | 1 | Ströer. [Indexanpassung September 2026](https://live.deutsche-boerse.com/nachrichten/auswahlindizes-stroeer-steigt-in-den-mdax-auf) |
| SDAX | 1 | Hugo Boss. [Indexanpassung September 2026](https://live.deutsche-boerse.com/nachrichten/auswahlindizes-stroeer-steigt-in-den-mdax-auf) |
| EURO STOXX 50 | 5 | SAP, Siemens, BASF, Schneider Electric, TotalEnergies. [STOXX](https://stoxx.com/index/sx5e/?components=true) |
| FTSE 100 | 2 | Shell und HSBC. [London Stock Exchange](https://www.londonstockexchange.com/en/indices/ftse-100/constituents) |
| CAC 40 | 2 | Schneider Electric und TotalEnergies. [Euronext](https://live.euronext.com/en/product/indices/FR0003500008-XPAR) |
| SMI | 3 | Nestlé, Novartis, Givaudan. [SIX](https://www.six-group.com/de/market-data/indices/switzerland/equity/smi.html) |
| Nikkei 225 | 2 | Toyota und Sony. [Nikkei Indexes](https://indexes.nikkei.co.jp/en/nkave/index/component) |
| Hang Seng | 2 | Tencent und Alibaba. [Hang Seng Indexes](https://www.hsi.com.hk/en-hk/indexes/all-indexes/index-details/?seriesCode=hsi) |
| Taiwan | 1 | TSMC, Stammaktie 2330 an der Taiwan Stock Exchange. [TSMC Investor Relations](https://investor.tsmc.com/english/faq) |

Die Liste wurde redaktionell zusammengestellt. Einzelne Stammdaten und zeitbezogene Indexzuordnungen wurden über die offenen strukturierten Angaben in Wikidata abgeglichen. 24 der 25 ISINs ließen sich zum Prüfzeitpunkt direkt über Eigenschaft P946 zuordnen. Für Shell bestätigt der Emittent die Londoner Stammaktie. Die Links der Indexanbieter dienen dem Faktenabgleich. Es werden keine proprietären Bestandsdateien, Indexgewichte oder Indexstände ausgeliefert. Änderungen durch Indexreviews müssen in der Konfiguration nachgeführt werden. [Wikidata-Lizenz CC0](https://www.wikidata.org/wiki/Wikidata:Licensing) · [ISIN-Eigenschaft](https://www.wikidata.org/wiki/Property:P946) · [Shell an der London Stock Exchange](https://www.londonstockexchange.com/en/quote/equity/SHEL/company-page)

## Schlusskurse der Taiwan Stock Exchange

Der offizielle Datensatz **Daily Trading Information of Listed Stocks** erscheint einmal täglich und ist kostenlos. Herausgeber sind die Taiwan Stock Exchange und das Securities and Futures Bureau der Financial Supervisory Commission, Taiwan. Die Open Government Data License v1.0 erlaubt das Veröffentlichen, Verarbeiten und Weitergeben unter Quellenangabe. Die Lizenz bezieht sich auf diesen Datensatz. Für die Aktien anderer Börsen und für zusätzliche Produkte gelten eigene Bedingungen. [Datensatz 11549](https://data.gov.tw/en/datasets/11549) · [Open Government Data License v1.0](https://data.gov.tw/en/license)

Der öffentliche Endpunkt lässt sich ohne API-Schlüssel abrufen. Die Prüfung ergab HTTP 200 mit 1.395 Zeilen, darunter der TSMC-Stammaktie mit Code 2330. Die Börse veröffentlicht Tageswerte in TWD. Der Abrufzeitpunkt und der letzte verfügbare Handelstag können auseinanderliegen. Eine verbindliche Verfügbarkeitsgarantie oder ein garantiertes Abrufkontingent ist auf der Datensatzseite nicht ausgewiesen. [OpenAPI-Spezifikation](https://openapi.twse.com.tw/v1/swagger.json) · [Tagesdaten als JSON](https://openapi.twse.com.tw/v1/exchangeReport/STOCK_DAY_ALL)

| Feld | Bedeutung |
| --- | --- |
| `Date` | Handelstag im Republik-Kalender. `1151127` ergibt nach Addition von 1911 zum Jahr den 27. November 2026. Keine Uhrzeit im Datensatz. |
| `Code`, `Name` | Lokales Wertpapierkürzel und chinesischer Name. Für die Zuordnung die Kombination aus Börse und Kürzel verwenden. |
| `OpeningPrice`, `HighestPrice`, `LowestPrice`, `ClosingPrice` | Eröffnung, Hoch, Tief und Schlusskurs, als Zeichenketten. Fehlende oder nicht numerische Kurse ergeben eine Datenlücke. |
| `Change` | Vom Anbieter angegebene absolute Kursänderung. Kapitalmaßnahmen können den Referenzpreis beeinflussen. |
| `TradeVolume`, `TradeValue`, `Transaction` | Gehandelte Stückzahl, Umsatz in TWD und Anzahl der Transaktionen. |

Der Endpunkt liefert einen einzelnen Tagesstand. Eine Kursreihe wächst durch das Archivieren tatsächlicher Tagesstände. Sie enthält weder ein Kennzeichen für bereinigte Kurse noch eine Historie von Splits oder Dividenden. Für renditebasierte Backtests mit Kapitalmaßnahmen sind entsprechend geprüfte Reihen erforderlich.

## Weitere Kursdaten

Für weitere Börsen unterstützt das Projekt den Import eigener, zur Weiterveröffentlichung freigegebener Daten. Vor dem Einchecken eines CSV-Imports müssen die Rechte das öffentliche Bereitstellen der Preise im Repository und als herunterladbares JSON erlauben. Eine rein persönliche Zugangslizenz reicht für diese Nutzung nicht aus.

Twelve Data nennt im kostenlosen Basic-Tarif 8 API-Credits pro Minute und 800 pro Tag. Öffentliche Verbreitung von Schlusskursen erfordert nach den Anbieterangaben gesonderte Rechte. Alpha Vantage nennt regulär 25 kostenlose Abrufe pro Tag und zusätzliche Möglichkeiten für verifizierte Projekte. Ein solcher Zugang begründet für sich keine allgemeine Weitergabelizenz für Börsendaten. [Twelve Data Preise](https://twelvedata.com/pricing) · [Twelve Data EOD-Rechte](https://support.twelvedata.com/en/articles/12682324-end-of-day-eod-pricing-market-data) · [Alpha Vantage Support](https://www.alphavantage.co/support/) · [Marktdatenbedingungen](https://www.alphavantage.co/realtime_data_policy/)

## Ergänzte externe Kursanzeigen

Seit der Ergänzung vom 30. November 2026 zeigen Aktienübersicht und Aktiendetails bei fehlenden importierten Kursen ein offizielles TradingView-Single-Ticker-Widget. Die kostenlose Einbettung behält TradingView-Branding und Quellenlink. Die Daten bleiben im externen Frame und werden ausschließlich angezeigt. Für Backtesting und den KI-Kontext benötigt das Backend weiterhin freigegebene eigene Kursreihen. [Widgetangebot](https://www.tradingview.com/widget/) · [Single Ticker](https://www.tradingview.com/widget-docs/widgets/tickers/single-ticker/)

Xetra und SIX liefern im Widget Tagesendwerte. US-Kurse können verzögert sein. Für die konfigurierten französischen, britischen, japanischen und Hongkonger Unternehmen werden verifizierte gettex-Notierungen derselben ISIN in EUR angezeigt. Handelsplatz und abweichende Währung sind direkt am Widget gekennzeichnet. Die Zuordnung steht in `site/js/quotes.js`. [Europa-Abdeckung](https://www.tradingview.com/widget-docs/markets/europe/)

TradingView erhält durch die Einbettung das dargestellte Symbol und die IP-Adresse. Die Kurscharts bleiben in externen Frames. Die kompakten Tabellenkurse verwenden inzwischen das offizielle TradingView-Web-Component-Modul. Die Watchlistansicht und der Watchlistfilter laden keine Widgets automatisch. Der Nutzer kann die Detailansicht einer Aktie gezielt öffnen. Die Anwendung überträgt keine Watchlistdatei an TradingView. [TradingView-Datenschutzhinweise zu Widgets](https://www.tradingview.com/widget-docs/faq/general/)

Im lokalen Chrome wurden echte Werte einschließlich Tagesänderung für Alibaba, Alphabet, Amazon, Apple, BASF, Givaudan, HSBC, Hugo Boss, JPMorgan und Meta erfolgreich beobachtet. Verfügbarkeit und Aktualität weiterer Symbole hängen vom Widgetanbieter ab.

## ETFs und interaktive Charts

Die konfigurierte Auswahl enthält zusätzlich acht ETFs mit Namen, Anteilsklasse, ISIN und Handelsplatz. Die Fakten wurden auf den Emittentenseiten geprüft. Die Auswahl ist erweiterbar. [iShares MSCI World](https://www.ishares.com/de/privatanleger/de/produkte/251882/ishares-msci-world-ucits-etf-acc) · [iShares S&P 500](https://www.ishares.com/de/privatanleger/de/produkte/253743/ishares-sp-500-b-ucits-etf-acc-fund) · [iShares Emerging Markets IMI](https://www.ishares.com/de/privatanleger/de/produkte/264659/ishares-core-msci-em-imi-ucits-etf-is3n) · [iShares World Small Cap](https://www.ishares.com/de/privatanleger/de/produkte/296576/ishares-msci-world-small-cap-ucits-etf-usd-%28acc) · [Vanguard thesaurierend](https://www.vanguard.co.uk/professional/product/etf/equity/9679/IE00BK5BQT80) · [Vanguard ausschüttend](https://www.vanguard.co.uk/professional/product/etf/equity/9505/IE00B3RBWM25) · [SPDR SPY](https://www.ssga.com/us/en/institutional/etfs/state-street-spdr-sp-500-etf-trust-spy) · [Invesco QQQ](https://www.invesco.com/us/en/financial-products/etfs/invesco-qqq-trust-series-1.html)

Die Ansicht „Märkte entdecken“ verwendet die offizielle Symbolsuche des Advanced-Chart-Widgets für weitere Aktien, ETFs und andere unterstützte Wertpapiere. Sie ist vom Umfang der lokalen Konfiguration unabhängig. Das Widget bietet Kursverläufe, Intervallwahl, Zeichenwerkzeuge und automatisch aktualisierte Werte. Verfügbare Märkte und Datenrechte begrenzen, welche Symbole mit welchen Verzögerungen angezeigt werden können. Eine Suche im Widget fügt ein Wertpapier nicht automatisch zur serverseitigen Analysekonfiguration hinzu. [Offizielle Chartintegration und Symbolsuche](https://www.tradingview.com/widget-docs/tutorials/build-page/dynamic-symbols/)

Für die fünf konfigurierten deutschen Aktien und sechs Xetra-ETFs wurden gettex-Notierungen gleicher ISIN zusätzlich geprüft. Die Detailcharts nutzen diese EUR-Notierungen für verfügbare Intradaydaten. Die Tabellenkurse behalten ihre jeweils angegebene Quelle. Der Anbieter kennzeichnet gegebenenfalls indikative Werte oder Verzögerungen im Chart. Die gespeicherten Backendpreise bleiben weiterhin eigenständig lizenzierte Reihen. ETF-Analysen erhalten den Instrumenttyp im Modellkontext. Eine automatische Ableitung von Unternehmensmeldungen aus angenommenen Fondsbeständen findet nicht statt.

## Kompakte Tabellenkurse

Die Kursdarstellung verwendet jetzt das offizielle `tv-tickers`-Web-Component mit kompaktem Layout, ausgeblendetem Chart und Logo sowie den dokumentierten Farb- und Schrifttokens. Kurs und Tagesänderung stehen in einer gemeinsamen Spalte. Handelsplatzangaben und Anbieterkennzeichnung bleiben erhalten. Ein festes Modul wird einmal je Seite geladen. Seine dokumentierten Datenverbindungen und die für die Komponente benötigten Inline-Stile sind in der Content Security Policy freigegeben. Die Skriptfreigabe bleibt auf die eigene Seite und die explizite TradingView-Widgetdomain begrenzt. Dark und Light Mode wurden mit echten Kurswerten in Chrome visuell geprüft. [Tickers-Komponente](https://www.tradingview.com/widget-docs/widgets/tickers/tickers/) · [Dokumentierte Gestaltung](https://www.tradingview.com/widget-docs/tutorials/web-components/styling-and-themes/)

## Zusätzliche laufende Wirtschaftsquellen

Am 1. Dezember 2026 wurden vier weitere amtliche RSS-Feeds ergänzt. Alle vier lieferten beim HTTPS-Abruf gültiges XML. Die Nutzung umfasst Überschriften und Originalverweise mit Quellenangabe sowie davon getrennte eigene KI-Einschätzungen. Es werden keine Interview-, Reden- oder Artikelvolltexte veröffentlicht.

| Quelle | Feed | Beobachteter Stand |
| --- | --- | --- |
| Europäische Zentralbank, Presse | `https://www.ecb.europa.eu/rss/press.html` | 15 Einträge; jüngster Eintrag vom 1. Dezember 2026. |
| Europäische Zentralbank, Statistik | `https://www.ecb.europa.eu/rss/statpress.html` | 15 Einträge; jüngste Einträge vom 26. November 2026. |
| Federal Reserve, Reden | `https://www.federalreserve.gov/feeds/speeches.xml` | 15 Einträge; jüngster Eintrag vom 25. November 2026. |
| U.S. Bureau of Economic Analysis | `https://apps.bea.gov/rss/rss.xml` | 50 Einträge; jüngste Veröffentlichungen vom 25. November 2026. |

Die EZB erlaubt die freie Nutzung ihrer Informationen unter Quellenangabe, korrekter Wiedergabe und Kennzeichnung eigener Änderungen. Für namentlich verfasste Publikationen gelten zusätzliche Einschränkungen; deren Volltexte werden hier nicht übernommen. Die Feedliste wird von der EZB selbst veröffentlicht. [EZB-Nutzungshinweise](https://www.ecb.europa.eu/services/using-our-site/disclaimer/html/index.en.html) · [EZB-RSS-Angebot](https://www.ecb.europa.eu/home/html/rss.en.html)

Für die zusätzlichen Fed-Metadaten gelten dieselben amtlichen Nutzungshinweise wie für den bestehenden Pressefeed. Die BEA bezeichnet ihre eigenen Informationen grundsätzlich als gemeinfrei und bittet um Quellenangabe. Abweichend gekennzeichnete Drittinhalte sind davon ausgenommen. [Fed-Feeds](https://www.federalreserve.gov/feeds/feeds.htm) · [Fed-Copyright](https://www.federalreserve.gov/disclaimer.htm) · [BEA-Copyright](https://www.bea.gov/help/faq/147) · [BEA-Feedangebot](https://www.bea.gov/resources/for-developers)

Die Titelprüfung erfasst nun auch ausdrückliche Hinweise auf BIP/GDP, Verbraucherpreise, Arbeitslosigkeit, Geldpolitik, monetäre Entwicklungen und Bankenaufsicht. Bankfachinterviews liefern lediglich mögliche Bankenzuordnungen. Die KI muss den wirtschaftlichen Bezug weiterhin selbst prüfen und darf ihn verwerfen. Ein neu abgerufener alter Titel wird dadurch nicht zu einer aktuellen Meldung: Die bestehende Grenze von sieben Tagen für neue Analysen bleibt bestehen.
