import re
import unicodedata
from typing import Any


_NAME_SEPARATORS = " '-\u2019"


def normalize_full_name(value: Any) -> Any:
    if not isinstance(value, str):
        return value

    normalized_name = unicodedata.normalize("NFC", value)
    normalized_name = " ".join(normalized_name.split())
    if normalized_name:
        parts = re.split(f"[{re.escape(_NAME_SEPARATORS)}]", normalized_name)
        if any(
            not part
            or not unicodedata.category(part[0]).startswith("L")
            or any(
                not unicodedata.category(character).startswith(("L", "M"))
                for character in part
            )
            for part in parts
        ):
            raise ValueError(
                "Full name may contain letters, spaces, apostrophes, and hyphens only."
            )
    return normalized_name
