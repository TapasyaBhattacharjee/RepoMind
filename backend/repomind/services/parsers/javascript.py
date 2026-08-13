"""JavaScript parser using tree-sitter. Reuses TS logic mostly."""

import tree_sitter_javascript as ts_js
from tree_sitter import Language

from repomind.services.parsers.typescript import TypeScriptParser
from repomind.services.parser_registry import register_parser


class JavaScriptParser(TypeScriptParser):
    def get_language(self) -> Language:
        return Language(ts_js.language())

# Register
register_parser("javascript", JavaScriptParser)
