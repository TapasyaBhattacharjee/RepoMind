"""Parser registry to resolve the correct parser for a language."""

from typing import Dict, Type
from repomind.services.parsers.base import BaseParser

_registry: Dict[str, Type[BaseParser]] = {}


def register_parser(language: str, parser_cls: Type[BaseParser]):
    """Register a parser class for a language string."""
    _registry[language.lower()] = parser_cls


def get_parser(language: str) -> BaseParser | None:
    """Get an instantiated parser for the language, or None if not supported."""
    cls = _registry.get(language.lower())
    if cls:
        return cls()
    return None


def get_supported_languages() -> list[str]:
    """Get list of supported languages."""
    return list(_registry.keys())
