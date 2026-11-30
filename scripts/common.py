"""JSON, UTC timestamps, URL policy and crash-safe single-file writes."""

import hashlib
import ipaddress
import json
import math
import os
import re
import tempfile
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

ROOT = Path(__file__).resolve().parents[1]
UTC = timezone.utc
SYMBOL = r"^[A-Z0-9][A-Z0-9.^=-]{0,19}$"


def utcnow():
    return datetime.now(UTC)


def stamp(value):
    if value.tzinfo is None:
        raise ValueError("Zeitangabe ohne Zeitzone")
    return value.astimezone(UTC).isoformat(timespec="seconds").replace("+00:00", "Z")


def instant(value):
    parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if parsed.tzinfo is None:
        raise ValueError("Zeitangabe ohne Zeitzone")
    return parsed.astimezone(UTC)


def strict_json(raw):
    def pairs(items):
        result = {}
        for key, value in items:
            if key in result:
                raise ValueError("Doppelter JSON-Schlüssel")
            result[key] = value
        return result

    def finite(value):
        number = float(value)
        if not math.isfinite(number):
            raise ValueError("Ungültige JSON-Zahl")
        return number

    return json.loads(
        raw, object_pairs_hook=pairs, parse_constant=finite, parse_float=finite
    )


def read(path):
    return strict_json(path.read_bytes())


def write(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(
        dir=path.parent, delete=False, mode="w", encoding="utf-8"
    ) as f:
        try:
            json.dump(
                value, f, ensure_ascii=False, allow_nan=False, separators=(",", ":")
            )
            f.write("\n")
            f.flush()
            os.fsync(f.fileno())
        except BaseException:
            os.unlink(f.name)
            raise
    os.replace(f.name, path)


def url(value):
    if (
        not isinstance(value, str)
        or len(value) > 2048
        or re.search(r"[\x00-\x20\x7f\\]", value)
    ):
        raise ValueError("Ungültige URL")
    parts = urlsplit(value)
    host = parts.hostname or ""
    if (
        parts.scheme != "https"
        or parts.username is not None
        or parts.password is not None
        or parts.port not in (None, 443)
    ):
        raise ValueError("Öffentliche HTTPS-Adresse erforderlich")
    if not re.fullmatch(r"(?:[a-z0-9-]+\.)+[a-z]{2,63}", host) or host.endswith(
        (".localhost", ".local", ".internal", ".test")
    ):
        raise ValueError("Ungültiger Hostname")
    try:
        ipaddress.ip_address(host)
    except ValueError:
        pass
    else:
        raise ValueError("IP-Adresse unzulässig")
    query = [
        (k, v)
        for k, v in parse_qsl(parts.query, keep_blank_values=True, max_num_fields=80)
        if not k.lower().startswith("utm_") and k.lower() not in {"fbclid", "gclid"}
    ]
    return urlunsplit(("https", host, parts.path or "/", urlencode(query), ""))


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def obj(fields):
    return {
        "type": "object",
        "properties": fields,
        "required": list(fields),
        "additionalProperties": False,
    }


def array(items):
    return {"type": "array", "items": items}


def integer(low, high):
    return {"type": "integer", "minimum": low, "maximum": high}


STRING = {"type": "string", "minLength": 1, "maxLength": 4096}
