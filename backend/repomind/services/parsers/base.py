"""Base parser interface for AST extraction."""

from abc import ABC, abstractmethod
from typing import TypedDict, List
import tree_sitter


class ExtractedSymbol(TypedDict):
    """Raw symbol data extracted from AST before DB insertion."""
    name: str
    kind: str  # class, function, method, interface, variable, type
    start_line: int
    end_line: int
    visibility: str
    signature: str | None
    parent_name: str | None


class ExtractedRelationship(TypedDict):
    """Raw relationship data extracted from AST before DB insertion."""
    source_name: str
    target_name: str
    relation_type: str  # CALLS, IMPORTS, EXTENDS, IMPLEMENTS
    source_line: int


class BaseParser(ABC):
    """Abstract base class for all language parsers."""
    
    def __init__(self):
        self.language = self.get_language()
        self.parser = tree_sitter.Parser(self.language)

    @abstractmethod
    def get_language(self) -> tree_sitter.Language:
        """Return the compiled tree-sitter language object."""
        pass

    def parse(self, source_code: str) -> tree_sitter.Tree:
        """Parse source code into an AST."""
        if isinstance(source_code, str):
            source_code = source_code.encode("utf8")
        return self.parser.parse(source_code)

    @abstractmethod
    def extract_symbols(self, tree: tree_sitter.Tree, source_code: bytes) -> List[ExtractedSymbol]:
        """Extract symbols (classes, functions, etc) from the AST."""
        pass

    @abstractmethod
    def extract_relationships(self, tree: tree_sitter.Tree, source_code: bytes) -> List[ExtractedRelationship]:
        """Extract relationships (calls, imports, etc) from the AST."""
        pass
        
    def _node_text(self, node: tree_sitter.Node, source_code: bytes) -> str:
        """Helper to get text content of a node."""
        return source_code[node.start_byte:node.end_byte].decode("utf8")
