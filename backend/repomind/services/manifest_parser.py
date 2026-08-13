"""Manifest parser to extract external dependencies."""

import os
import json
import structlog
from typing import List, Dict, Any

logger = structlog.get_logger()


class ManifestParser:
    """Parses various package manifest files for dependencies."""

    @staticmethod
    def parse_package_json(content: str) -> List[Dict[str, Any]]:
        deps_dict = {}
        try:
            data = json.loads(content)
            
            for section, dep_type in [
                ("dependencies", "direct"),
                ("devDependencies", "dev"),
                ("peerDependencies", "peer"),
                ("optionalDependencies", "optional")
            ]:
                if section in data and isinstance(data[section], dict):
                    for name, version in data[section].items():
                        if name not in deps_dict:
                            deps_dict[name] = {
                                "name": name,
                                "version": str(version),
                                "type": dep_type
                            }
        except json.JSONDecodeError:
            logger.warning("failed_to_parse_package_json")
            
        return list(deps_dict.values())

    @staticmethod
    def parse_requirements_txt(content: str) -> List[Dict[str, Any]]:
        deps = []
        for line in content.splitlines():
            line = line.strip()
            if not line or line.startswith('#'):
                continue
                
            # Basic parsing of `package==1.0.0` or `package>=2.0`
            # For MVP, just split by common operators
            name = line
            version = None
            for op in ['==', '>=', '<=', '~=', '!=', '>']:
                if op in line:
                    parts = line.split(op, 1)
                    name = parts[0].strip()
                    version = op + parts[1].strip()
                    break
                    
            deps.append({
                "name": name,
                "version": version,
                "type": "direct"
            })
            
        return deps

    def extract_dependencies(self, clone_path: str) -> List[Dict[str, Any]]:
        """Walk repo and extract from known manifests."""
        all_deps = []
        
        for root, _, files in os.walk(clone_path):
            if '.git' in root or 'node_modules' in root or 'venv' in root:
                continue
                
            rel_root = os.path.relpath(root, clone_path)
            if rel_root == '.':
                rel_root = ""
                
            for file in files:
                abs_path = os.path.join(root, file)
                rel_path = os.path.join(rel_root, file).replace('\\', '/')
                
                try:
                    if file == 'package.json':
                        with open(abs_path, 'r', encoding='utf-8') as f:
                            deps = self.parse_package_json(f.read())
                            for d in deps:
                                d["manifest_file"] = rel_path
                            all_deps.extend(deps)
                            
                    elif file == 'requirements.txt':
                        with open(abs_path, 'r', encoding='utf-8') as f:
                            deps = self.parse_requirements_txt(f.read())
                            for d in deps:
                                d["manifest_file"] = rel_path
                            all_deps.extend(deps)
                            
                    # Other manifests (pyproject.toml, pom.xml, go.mod) can be added here
                except Exception as e:
                    logger.warning("failed_to_parse_manifest", file=abs_path, error=str(e))
                    
        return all_deps
