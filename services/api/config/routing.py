"""URL helper: register every API route with and without a trailing slash.

The frontend transport calls `/api/v1/auth/login` while the contract documents
`/api/v1/auth/login/`. Supporting both keeps viewsets/routes unambiguous and
avoids POST redirects.
"""
import re

from django.urls import path, re_path

_CONVERTERS = {
    "int": r"[0-9]+",
    "str": r"[^/]+",
    "slug": r"[-a-zA-Z0-9_]+",
    "uuid": r"[0-9a-fA-F-]{32,36}",
    "path": r".+",
}
_CONVERTER_RE = re.compile(r"<(?:(\w+):)?(\w+)>")


def _to_regex(route: str) -> str:
    def repl(match: re.Match) -> str:
        converter = match.group(1) or "str"
        name = match.group(2)
        return rf"(?P<{name}>{_CONVERTERS.get(converter, r'[^/]+')})"

    return _CONVERTER_RE.sub(repl, route)


def api_route(route: str, view, name: str | None = None):
    """Return a list of URL patterns accepting `route` with or without `/`."""
    patterns = []
    if name:
        patterns.append(path(route, view, name=name))
    else:
        patterns.append(path(route, view))

    trimmed = route[:-1] if route.endswith("/") else route
    regex = "^" + _to_regex(trimmed) + "/?$"
    patterns.append(re_path(regex, view))
    return patterns
