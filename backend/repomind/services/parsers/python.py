"""Python parser using tree-sitter."""

import tree_sitter_python as ts_py
from tree_sitter import Language, Node, Tree
from typing import List

from repomind.services.parsers.base import BaseParser, ExtractedSymbol, ExtractedRelationship
from repomind.services.parser_registry import register_parser


class PythonParser(BaseParser):
    def get_language(self) -> Language:
        return Language(ts_py.language())

    def extract_symbols(self, tree: Tree, source_code: bytes) -> List[ExtractedSymbol]:
        symbols: List[ExtractedSymbol] = []
        
        def walk(node: Node, parent_name: str | None = None):
            # Class
            if node.type == 'class_definition':
                name_node = node.child_by_field_name('name')
                if name_node:
                    name = self._node_text(name_node, source_code)
                    symbols.append({
                        "name": name,
                        "kind": "class",
                        "start_line": node.start_point[0] + 1,
                        "end_line": node.end_point[0] + 1,
                        "visibility": "public",
                        "signature": None,
                        "parent_name": parent_name
                    })
                    # Walk body
                    body = node.child_by_field_name('body')
                    if body:
                        for child in body.children:
                            walk(child, parent_name=name)
                return
                
            # Function/Method
            elif node.type == 'function_definition':
                name_node = node.child_by_field_name('name')
                if name_node:
                    name = self._node_text(name_node, source_code)
                    kind = "method" if parent_name else "function"
                    symbols.append({
                        "name": name,
                        "kind": kind,
                        "start_line": node.start_point[0] + 1,
                        "end_line": node.end_point[0] + 1,
                        "visibility": "private" if name.startswith("_") and not name.startswith("__") else "public",
                        "signature": None,
                        "parent_name": parent_name
                    })

            for child in node.children:
                walk(child, parent_name)

        walk(tree.root_node)
        return symbols

    def extract_relationships(self, tree: Tree, source_code: bytes) -> List[ExtractedRelationship]:
        rels: List[ExtractedRelationship] = []
        
        def walk(node: Node, current_scope: str | None = None):
            # Track scope
            if node.type == 'class_definition':
                name_node = node.child_by_field_name('name')
                if name_node:
                    current_scope = self._node_text(name_node, source_code)
                    
            elif node.type == 'function_definition':
                name_node = node.child_by_field_name('name')
                if name_node:
                    name = self._node_text(name_node, source_code)
                    current_scope = f"{current_scope}.{name}" if current_scope else name

            # Function calls
            elif node.type == 'call':
                func_node = node.child_by_field_name('function')
                if func_node and current_scope:
                    target = self._node_text(func_node, source_code)
                    # Strip 'self.'
                    if target.startswith("self."):
                        target = target[5:]
                        
                    rels.append({
                        "source_name": current_scope,
                        "target_name": target,
                        "relation_type": "CALLS",
                        "source_line": node.start_point[0] + 1
                    })
                    
            # Imports
            elif node.type in ('import_statement', 'import_from_statement'):
                rels.append({
                    "source_name": "FILE_LEVEL",
                    "target_name": self._node_text(node, source_code),
                    "relation_type": "IMPORTS",
                    "source_line": node.start_point[0] + 1
                })

            for child in node.children:
                walk(child, current_scope)

        walk(tree.root_node)
        return rels

# Register
register_parser("python", PythonParser)
