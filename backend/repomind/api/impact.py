"""Impact Analysis API endpoint."""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import Annotated, List, Dict, Any, Set
from uuid import UUID

from repomind.database import get_db
from repomind.models.symbol import Symbol
from repomind.models.relationship import Relationship
from repomind.models.file import File
from repomind.middleware.auth import CurrentUser

from pydantic import BaseModel

router = APIRouter(prefix="/repositories/{repository_id}/impact", tags=["Impact"])
DbSession = Annotated[AsyncSession, Depends(get_db)]

class ImpactRequest(BaseModel):
    targetSymbol: str

@router.post("")
async def analyze_impact(
    repository_id: UUID,
    request: ImpactRequest,
    current_user: CurrentUser,
    db: DbSession
):
    # 1. Find target symbol
    result = await db.execute(
        select(Symbol, File)
        .join(File, Symbol.file_id == File.id)
        .where(Symbol.repository_id == repository_id)
        .where(Symbol.name == request.targetSymbol)
        .limit(1)
    )
    row = result.first()
    if not row:
        raise HTTPException(status_code=404, detail=f"Symbol '{request.targetSymbol}' not found.")
        
    target_sym, target_file = row

    # 2. Fetch all relationships and symbols for this repo to build a graph in memory
    rels_result = await db.execute(select(Relationship).where(Relationship.repository_id == repository_id))
    relationships = rels_result.scalars().all()
    
    syms_result = await db.execute(
        select(Symbol, File)
        .join(File, Symbol.file_id == File.id)
        .where(Symbol.repository_id == repository_id)
    )
    
    symbols_map = {}
    files_map = {}
    for sym, file in syms_result.all():
        symbols_map[sym.id] = sym
        files_map[sym.id] = file

    # Build reverse adjacency list (dependents)
    dependents_adj = {}
    for r in relationships:
        if r.target_symbol_id not in dependents_adj:
            dependents_adj[r.target_symbol_id] = []
        dependents_adj[r.target_symbol_id].append((r.source_symbol_id, r.relation_type))

    # 3. BFS Traversal
    affected_symbol_ids = set()
    direct_dependents = 0
    transitive_dependents = 0
    
    # Tree node structure builder
    def build_tree(sym_id, depth, max_depth=3, current_visited=None):
        if current_visited is None:
            current_visited = set()
        
        sym = symbols_map.get(sym_id)
        if not sym:
            return None
            
        node = {
            "symbol": sym.name,
            "children": []
        }
        
        if depth >= max_depth:
            return node
            
        deps = dependents_adj.get(sym_id, [])
        for src_id, rel_type in deps:
            if src_id in current_visited:
                continue
            
            child_visited = current_visited.copy()
            child_visited.add(src_id)
            
            child_node = build_tree(src_id, depth + 1, max_depth, child_visited)
            if child_node:
                child_node["relation"] = rel_type
                
                src_sym = symbols_map.get(src_id)
                src_file = files_map.get(src_id)
                
                is_high_risk = False
                if src_file and any(word in src_file.path.lower() for word in ['route', 'controller', 'api']):
                    is_high_risk = True
                
                child_node["isHighRisk"] = is_high_risk
                node["children"].append(child_node)
                
        return node
        
    tree_node = build_tree(target_sym.id, 0)
    if tree_node is None:
        tree_node = {"symbol": target_sym.name, "children": []}
    
    # Calculate counts
    q = [target_sym.id]
    current_depth_nodes = len(q)
    depth = 0
    
    bfs_visited = {target_sym.id}
    
    while q:
        curr = q.pop(0)
        current_depth_nodes -= 1
        
        if curr != target_sym.id:
            affected_symbol_ids.add(curr)
            if depth == 1:
                direct_dependents += 1
            else:
                transitive_dependents += 1
        
        for src_id, rel_type in dependents_adj.get(curr, []):
            if src_id not in bfs_visited:
                bfs_visited.add(src_id)
                q.append(src_id)
                
        if current_depth_nodes == 0:
            depth += 1
            current_depth_nodes = len(q)

    # 4. Group into affected files
    affected_files_dict = {}

    # Always include the target symbol's own file
    target_exposed = any(word in target_file.path.lower() for word in ['route', 'controller', 'api', 'endpoint', 'handler'])
    affected_files_dict[target_file.path] = {
        "file": target_file.path,
        "risk": "HIGH" if target_exposed else "MEDIUM",
        "exposed": target_exposed,
        "symbol_count": 1,
        "reason": "defines"
    }

    # Add files from BFS-discovered dependent symbols
    for sym_id in affected_symbol_ids:
        f = files_map.get(sym_id)
        if not f:
            continue
            
        if f.path not in affected_files_dict:
            exposed = any(word in f.path.lower() for word in ['route', 'controller', 'api', 'endpoint', 'handler'])
            affected_files_dict[f.path] = {
                "file": f.path,
                "risk": "HIGH" if exposed else "LOW",
                "exposed": exposed,
                "symbol_count": 0,
                "reason": "calls"
            }
        affected_files_dict[f.path]["symbol_count"] += 1

    # Also find other files that contain symbols with the same name (e.g. overrides, re-exports)
    all_matching_result = await db.execute(
        select(Symbol, File)
        .join(File, Symbol.file_id == File.id)
        .where(Symbol.repository_id == repository_id)
        .where(Symbol.name == request.targetSymbol)
    )
    for sym, f in all_matching_result.all():
        if f.path not in affected_files_dict:
            exposed = any(word in f.path.lower() for word in ['route', 'controller', 'api', 'endpoint', 'handler'])
            affected_files_dict[f.path] = {
                "file": f.path,
                "risk": "MEDIUM",
                "exposed": exposed,
                "symbol_count": 1,
                "reason": "defines"
            }

    # Find files in the repo that reference this symbol by scanning code_chunks content
    from repomind.models.code_chunk import CodeChunk
    chunks_result = await db.execute(
        select(CodeChunk.file_id)
        .where(CodeChunk.repository_id == repository_id)
        .where(CodeChunk.content.contains(request.targetSymbol))
    )
    referencing_file_ids = set(row[0] for row in chunks_result.all())
    
    if referencing_file_ids:
        ref_files_result = await db.execute(
            select(File).where(File.id.in_(referencing_file_ids))
        )
        for f in ref_files_result.scalars().all():
            if f.path not in affected_files_dict:
                exposed = any(word in f.path.lower() for word in ['route', 'controller', 'api', 'endpoint', 'handler'])
                affected_files_dict[f.path] = {
                    "file": f.path,
                    "risk": "LOW",
                    "exposed": exposed,
                    "symbol_count": 1,
                    "reason": "references"
                }
        
    # Bump risk if many symbols are affected in the file
    for f_path, data in affected_files_dict.items():
        if not data["exposed"] and data["symbol_count"] > 3:
            data["risk"] = "MEDIUM"

    affected_files = sorted(
        [{"file": d["file"], "risk": d["risk"], "exposed": d["exposed"]} for d in affected_files_dict.values()],
        key=lambda x: {"HIGH": 0, "MEDIUM": 1, "LOW": 2}.get(x["risk"], 3)
    )
    
    overall_risk = "LOW"
    if any(f["risk"] == "HIGH" for f in affected_files):
        overall_risk = "HIGH"
    elif any(f["risk"] == "MEDIUM" for f in affected_files):
        overall_risk = "MEDIUM"

    # Update dependent counts to include file-reference-based dependents
    if not direct_dependents and not transitive_dependents:
        direct_dependents = max(0, len(affected_files) - 1)  # Exclude the target file itself

    return {
        "targetSymbol": target_sym.name,
        "overallRisk": overall_risk,
        "directDependents": direct_dependents,
        "transitiveDependents": transitive_dependents,
        "affectedFiles": affected_files,
        "treeNode": tree_node
    }
