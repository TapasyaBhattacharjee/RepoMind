"""TypeScript parser using tree-sitter."""

import tree_sitter_typescript as ts_ts
from tree_sitter import Language, Node, Tree
from typing import List

from repomind.services.parsers.base import BaseParser, ExtractedSymbol, ExtractedRelationship
from repomind.services.parser_registry import register_parser


class TypeScriptParser(BaseParser):
    def get_language(self) -> Language:
        return Language(ts_ts.language_typescript())

    def extract_symbols(self, tree: Tree, source_code: bytes) -> List[ExtractedSymbol]:
        symbols: List[ExtractedSymbol] = []
        
        # Simple tree walk for MVP
        # In a production system, use Tree-sitter query API for robustness
        def walk(node: Node, parent_name: str | None = None):
            # Class
            if node.type == 'class_declaration':
                name_node = node.child_by_field_name('name')
                if name_node:
                    name = self._node_text(name_node, source_code)
                    symbols.append({
                        "name": name,
                        "kind": "class",
                        "start_line": node.start_point[0] + 1,
                        "end_line": node.end_point[0] + 1,
                        "visibility": "public",  # default
                        "signature": None,
                        "parent_name": parent_name
                    })
                    # Walk body with class name as parent
                    body = node.child_by_field_name('body')
                    if body:
                        for child in body.children:
                            walk(child, parent_name=name)
                return # Don't generic walk the body again
                
            # Method
            elif node.type == 'method_definition':
                name_node = node.child_by_field_name('name')
                if name_node:
                    symbols.append({
                        "name": self._node_text(name_node, source_code),
                        "kind": "method",
                        "start_line": node.start_point[0] + 1,
                        "end_line": node.end_point[0] + 1,
                        "visibility": "public",
                        "signature": self._node_text(node, source_code).split('{')[0].strip(),
                        "parent_name": parent_name
                    })
                    
            # Function
            elif node.type in ('function_declaration', 'arrow_function'):
                # Handle standard functions and arrow functions
                name = None
                if node.type == 'function_declaration':
                    name_node = node.child_by_field_name('name')
                    if name_node:
                        name = self._node_text(name_node, source_code)
                elif node.type == 'arrow_function' and node.parent and node.parent.type == 'variable_declarator':
                    name_node = node.parent.child_by_field_name('name')
                    if name_node:
                        name = self._node_text(name_node, source_code)
                        
                if name:
                    symbols.append({
                        "name": name,
                        "kind": "function",
                        "start_line": node.start_point[0] + 1,
                        "end_line": node.end_point[0] + 1,
                        "visibility": "public",
                        "signature": None, # Complex to extract cleanly for arrows without queries
                        "parent_name": parent_name
                    })
                    
            # Interface
            elif node.type == 'interface_declaration':
                name_node = node.child_by_field_name('name')
                if name_node:
                    symbols.append({
                        "name": self._node_text(name_node, source_code),
                        "kind": "interface",
                        "start_line": node.start_point[0] + 1,
                        "end_line": node.end_point[0] + 1,
                        "visibility": "public",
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
            # Track class scope for methods
            if node.type == 'class_declaration':
                name_node = node.child_by_field_name('name')
                if name_node:
                    current_scope = self._node_text(name_node, source_code)
                    
            # Track function/method scope
            elif node.type in ('function_declaration', 'method_definition'):
                name_node = node.child_by_field_name('name')
                if name_node:
                    name = self._node_text(name_node, source_code)
                    current_scope = f"{current_scope}.{name}" if current_scope else name

            # Function calls
            elif node.type == 'call_expression':
                func_node = node.child_by_field_name('function')
                if func_node and current_scope:
                    # Very naive callee extraction
                    # Member expressions like a.b.c() will return a.b.c
                    target = self._node_text(func_node, source_code)
                    # Simple heuristic to strip "this."
                    if target.startswith("this."):
                        target = target[5:]
                        
                    rels.append({
                        "source_name": current_scope,
                        "target_name": target,
                        "relation_type": "CALLS",
                        "source_line": node.start_point[0] + 1
                    })
                    
            # Imports
            elif node.type == 'import_statement':
                source_node = node.child_by_field_name('source')
                if source_node:
                    target_module = self._node_text(source_node, source_code).strip("'\"")
                    # For MVP, we just track that the file depends on the module
                    # Granular symbol imports require traversing import_clause
                    rels.append({
                        "source_name": "FILE_LEVEL",  # Special marker, handled in graph builder
                        "target_name": target_module,
                        "relation_type": "IMPORTS",
                        "source_line": node.start_point[0] + 1
                    })

            for child in node.children:
                walk(child, current_scope)

        walk(tree.root_node)
        return rels

# Register
register_parser("typescript", TypeScriptParser)
