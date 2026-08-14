"""Graph builder service to resolve relationships and insert them into the DB."""

import structlog
from typing import Dict, List
from uuid import UUID
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import delete

from repomind.models.relationship import Relationship
from repomind.models.external_dependency import ExternalDependency
from repomind.services.parsers.base import ExtractedRelationship
from repomind.services.manifest_parser import ManifestParser

logger = structlog.get_logger()


class GraphBuilderService:
    def __init__(self, session: AsyncSession):
        self.session = session
        
    async def process_manifests(self, repository_id: UUID, clone_path: str):
        """Parse manifests and insert external dependencies."""
        logger.info("processing_manifests", repository_id=str(repository_id))
        
        # Clear existing
        await self.session.execute(delete(ExternalDependency).where(ExternalDependency.repository_id == repository_id))
        
        parser = ManifestParser()
        deps_data = parser.extract_dependencies(clone_path)
        
        deps_to_insert = []
        for d in deps_data:
            deps_to_insert.append(
                ExternalDependency(
                    repository_id=repository_id,
                    package_name=d["name"],
                    specified_version=d["version"],
                    dependency_type=d["type"],
                    manifest_file=d["manifest_file"]
                )
            )
            
        if deps_to_insert:
            self.session.add_all(deps_to_insert)
            
        await self.session.commit()
        logger.info("manifests_processed", count=len(deps_to_insert))
        
    async def build_relationships(self, repository_id: UUID, all_extracted_rels: List[ExtractedRelationship], symbol_map: Dict[str, UUID]):
        """
        Resolve symbol names to IDs and build the relationship graph.
        symbol_map should be a dictionary mapping `symbol_name` to `symbol_id`.
        """
        logger.info("building_relationships", repository_id=str(repository_id))
        
        # Clear existing
        await self.session.execute(delete(Relationship).where(Relationship.repository_id == repository_id))
        
        rels_to_insert = []
        resolved_count = 0
        seen_rels = set()
        
        for rel in all_extracted_rels:
            source_id = symbol_map.get(rel["source_name"])
            target_id = symbol_map.get(rel["target_name"])
            
            # Note: Handling "FILE_LEVEL" imports or module-level tracking requires
            # more sophisticated mapping (e.g. mapping file paths to a module symbol).
            # For this MVP, we only insert if both source and target resolved to a symbol.
            if source_id and target_id:
                rel_key = (source_id, target_id, rel["relation_type"])
                if rel_key not in seen_rels:
                    seen_rels.add(rel_key)
                    rels_to_insert.append(
                        Relationship(
                            repository_id=repository_id,
                            source_symbol_id=source_id,
                            target_symbol_id=target_id,
                            relation_type=rel["relation_type"],
                            source_line=rel["source_line"]
                        )
                    )
                    resolved_count += 1
                
        if rels_to_insert:
            self.session.add_all(rels_to_insert)
            await self.session.commit()
            
        logger.info("relationships_built", total=len(all_extracted_rels), resolved=resolved_count)
