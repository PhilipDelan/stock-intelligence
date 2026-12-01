"""Conservative, local title gate. These are candidates, never confirmed impacts."""

import re

# A company mention is sufficient for a possible connection, except clearly unrelated
# lifestyle/sports headlines without a business event. No article body is inspected.
BUSINESS = re.compile(
    r"earnings|profit|revenue|sales|dividend|buyback|stock|shares|invest|contract|"
    r"launch|recall|lawsuit|fine\b|merger|acquisition|bankrupt|layoff|tariff|export|"
    r"gewin|umsatz|aktien|börse|auftrag|übernahm|fusion|rückruf|zulassung|"
    r"klage|strafe|insolven|entlass|zölle|zins|kosten|produktion",
    re.I,
)
UNRELATED = re.compile(
    r"\b(recipe|recipes|pie|cake|horoscope|wedding|football|soccer|match score|"
    r"rezept|kuchen|horoskop|hochzeit|fußball|spielstand)\b",
    re.I,
)

# Explicit events can affect a sector without naming an issuer. Broad monetary
# events are limited to banks and broad-market ETFs, not speculative ETF holdings.
RULES = [
    (
        r"(?:interest rates?|rates? (?:cut|hike)|(?:fed|ecb|ezb|central bank|federal reserve)"
        r".{0,70}(?:rates?|zins|monetary policy)|fomc|bank rate|"
        r"monetary policy|monetary affairs|monetary developments|geldpolitik|"
        r"gross domestic product|\bgdp\b|consumer prices?|personal income and outlays|"
        r"unemployment|arbeitslos|inflation|recession|rezession|leitzins|zinssenk|zinserhöh)",
        {"Banken", "ETF"},
        "Geldpolitik / Gesamtmarkt",
    ),
    (
        r"(?:semiconductor|chip export|chip ban|chip shortage|halbleiter|chipmangel|"
        r"chipbeschränk)",
        {"Halbleiter"},
        "Halbleiterbranche",
    ),
    (
        r"(?:oil prices?|crude oil|opec|gas prices?|ölpreis|erdgaspreis)",
        {"Energie", "Chemie"},
        "Energiepreise",
    ),
    (
        r"(?:banking crisis|bank capital|bank regulation|banking supervision|"
        r"\bthe (?:asian )?banker\b|bankenaufsicht|bankenkrise|bankenregulier)",
        {"Banken"},
        "Bankenbranche",
    ),
    (
        r"(?:drug approval|drug safety|pharmaceutical|arzneimittelzulassung|pharmabranche)",
        {"Pharma"},
        "Pharmabranche",
    ),
    (
        r"(?:auto tariffs?|vehicle tariffs?|automotive industry|autozölle|automobilbranche)",
        {"Automobil"},
        "Automobilbranche",
    ),
    (
        r"(?:cloud computing|cloud market|cloud regulation|cloud[- ]markt)",
        {"Software"},
        "Cloud / Software",
    ),
]
RULES = [
    (re.compile(pattern, re.I), sectors, reason) for pattern, sectors, reason in RULES
]


def candidates(title, direct, stocks):
    """High-recall first gate, followed by a model check per candidate security."""
    if UNRELATED.search(title) and not BUSINESS.search(title):
        return {}
    found = {symbol: "Im Titel genannt" for symbol in direct}
    for pattern, sectors, reason in RULES:
        if pattern.search(title):
            for stock in stocks:
                if stock["sector"] in sectors:
                    found.setdefault(
                        stock["symbol"], "Möglicher indirekter Bezug: " + reason
                    )
    return found
