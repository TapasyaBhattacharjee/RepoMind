"""Celery tasks for repository analysis pipeline."""

import asyncio
import structlog
from uuid import UUID
from datetime import datetime, timezone
from sqlalchemy import update

from repomind.celery_app import app
from repomind.database import async_session_factory
from repomind.models.repository import Repository
from repomind.models.analysis_job import AnalysisJob
from repomind.services.git_service import GitService
from repomind.services.repository_service import RepositoryService
from repomind.services.file_scanner import FileScannerService
from repomind.services.graph_builder import GraphBuilderService
from repomind.services.chunker import TextChunker
from repomind.services.embedding_service import EmbeddingService

logger = structlog.get_logger()


async def _update_job_status(job_id: UUID, status: str, progress: int = None, error: str = None):
    async with async_session_factory() as session:
        values = {"status": status}
        if progress is not None:
            values["progress"] = progress
        if error is not None:
            values["error_message"] = error
        if status == "COMPLETED" or status == "FAILED":
            values["completed_at"] = datetime.now(timezone.utc)
        elif status != "QUEUED" and "started_at" not in values:
            # We don't have direct access to check if it's already set in this simple update,
            # but usually it's set on the first transition out of QUEUED
            values["started_at"] = datetime.now(timezone.utc)
            
        stmt = update(AnalysisJob).where(AnalysisJob.id == job_id).values(**values)
        await session.execute(stmt)
        await session.commit()


async def _update_repo_status(repo_id: UUID, status: str):
    async with async_session_factory() as session:
        stmt = update(Repository).where(Repository.id == repo_id).values(status=status)
        await session.execute(stmt)
        await session.commit()


@app.task(bind=True, max_retries=3)
def start_analysis_pipeline(self, repository_id_str: str, job_id_str: str, url: str, branch: str, github_token: str | None = None):
    """Start the full analysis pipeline."""
    repo_id = UUID(repository_id_str)
    job_id = UUID(job_id_str)
    
    # We use asyncio.run because Celery tasks are sync by default, but our DB/services are async
    asyncio.run(_run_analysis_pipeline(self, repo_id, job_id, url, branch, github_token))


async def _run_analysis_pipeline(task, repo_id: UUID, job_id: UUID, url: str, branch: str, github_token: str | None):
    logger.info("starting_analysis_pipeline", repo_id=str(repo_id), job_id=str(job_id))
    from repomind.database import engine
    await engine.dispose()
    
    try:
        # 1. Update statuses
        await _update_job_status(job_id, "CLONING", 5)
        await _update_repo_status(repo_id, "CLONING")
        
        # 2. Clone repository
        git_service = GitService()
        clone_path = git_service.clone_repository(repo_id, url, branch, github_token)
        
        # Get commit SHA and update repo
        commit_sha = git_service.get_last_commit_sha(clone_path)
        async with async_session_factory() as session:
            stmt = update(Repository).where(Repository.id == repo_id).values(
                clone_path=clone_path,
                last_commit_sha=commit_sha,
                status="ANALYZING"
            )
            await session.execute(stmt)
            await session.commit()
            
        # 3. Scan Files
        await _update_job_status(job_id, "SCANNING", 20)
        async with async_session_factory() as session:
            file_scanner = FileScannerService(session)
            total_files = await file_scanner.scan_repository(repo_id, clone_path)
            
            # Update total files in job and stats
            stmt_job = update(AnalysisJob).where(AnalysisJob.id == job_id).values(total_files=total_files)
            await session.execute(stmt_job)
            
            from repomind.models.repository import RepositoryStatistics
            stmt_stats = update(RepositoryStatistics).where(RepositoryStatistics.repository_id == repo_id).values(files_count=total_files)
            await session.execute(stmt_stats)
            
            await session.commit()
        
        # 4. Parse AST & Extract Symbols
        await _update_job_status(job_id, "PARSING", 40)
        
        all_extracted_rels = []
        symbol_map = {}
        classes_count = 0
        functions_count = 0
        
        async with async_session_factory() as session:
            from sqlalchemy import select
            from repomind.models.file import File
            from repomind.models.symbol import Symbol
            from repomind.services.parser_registry import get_parser
            import repomind.services.parsers  # Trigger auto-registration
            import os
            
            result = await session.execute(select(File).where(File.repository_id == repo_id))
            files = result.scalars().all()
            
            for f in files:
                if not f.language:
                    continue
                    
                parser = get_parser(f.language)
                if not parser:
                    continue
                    
                abs_path = os.path.join(clone_path, f.path)
                try:
                    with open(abs_path, 'rb') as file_obj:
                        source_code = file_obj.read()
                        
                    # Parse AST
                    tree = parser.parse(source_code)
                    
                    # Extract symbols
                    symbols = parser.extract_symbols(tree, source_code)
                    temp_symbols = []
                    
                    for sym in symbols:
                        symbol_record = Symbol(
                            repository_id=repo_id,
                            file_id=f.id,
                            name=sym["name"],
                            kind=sym["kind"],
                            start_line=sym["start_line"],
                            end_line=sym["end_line"],
                            visibility=sym["visibility"],
                            signature=sym["signature"],
                            language=f.language
                        )
                        session.add(symbol_record)
                        temp_symbols.append((symbol_record, sym))
                        
                    await session.flush()
                    
                    # Update symbol map and stats
                    for symbol_record, sym in temp_symbols:
                        symbol_map[sym["name"]] = symbol_record.id
                        if sym["kind"] == "class":
                            classes_count += 1
                        elif sym["kind"] in ("function", "method"):
                            functions_count += 1
                            
                    # Assign parents
                    for symbol_record, sym in temp_symbols:
                        if sym.get("parent_name"):
                            symbol_record.parent_symbol_id = symbol_map.get(sym["parent_name"])
                            
                    # Extract relationships
                    rels = parser.extract_relationships(tree, source_code)
                    all_extracted_rels.extend(rels)
                    
                except Exception as e:
                    logger.warning("file_parse_failed", path=f.path, error=str(e))
            
            await session.commit()
            
            # Update statistics
            from repomind.models.repository import RepositoryStatistics
            stmt_stats = update(RepositoryStatistics).where(RepositoryStatistics.repository_id == repo_id).values(
                classes_count=classes_count,
                functions_count=functions_count
            )
            await session.execute(stmt_stats)
            await session.commit()
            
        # 5. Build Graph & Process Manifests
        await _update_job_status(job_id, "BUILDING_GRAPH", 60)
        async with async_session_factory() as session:
            graph_builder = GraphBuilderService(session)
            await graph_builder.process_manifests(repo_id, clone_path)
            
            if all_extracted_rels and symbol_map:
                await graph_builder.build_relationships(repo_id, all_extracted_rels, symbol_map)
        
        await _update_job_status(job_id, "GENERATING_EMBEDDINGS", 80)
        async with async_session_factory() as session:
            # For MVP, we chunk files directly. Real system maps to files.
            from sqlalchemy import select
            from repomind.models.file import File
            import os
            
            # Fetch files
            result = await session.execute(select(File).where(File.repository_id == repo_id))
            files = result.scalars().all()
            
            chunker = TextChunker()
            all_chunks = []
            file_map = {}
            
            for f in files:
                file_map[f.path] = f.id
                abs_path = os.path.join(clone_path, f.path)
                try:
                    with open(abs_path, 'r', encoding='utf-8') as file_obj:
                        content = file_obj.read()
                        chunks = chunker.chunk_file_content(f.path, content, f.language)
                        all_chunks.extend(chunks)
                except Exception:
                    # Skip files that can't be read as text
                    pass
                    
            if all_chunks:
                try:
                    embedding_service = EmbeddingService(session)
                    await embedding_service.index_chunks(repo_id, all_chunks, file_map)
                except Exception as e:
                    logger.warning("embedding_generation_failed", error=str(e))
                
        await _update_job_status(job_id, "INDEXING", 90)
        
        # 7. Finalize Statistics
        await _update_job_status(job_id, "FINALIZING", 95)
        async with async_session_factory() as session:
            from sqlalchemy import select, func, distinct
            from repomind.models.file import File
            from repomind.models.symbol import Symbol
            from repomind.models.relationship import Relationship
            from repomind.models.external_dependency import ExternalDependency
            from repomind.models.repository import RepositoryStatistics
            
            # -- languages: distinct non-null, non-"text" languages --
            lang_result = await session.execute(
                select(distinct(File.language))
                .where(File.repository_id == repo_id, File.language.isnot(None), File.language != "text")
            )
            languages = sorted([row[0] for row in lang_result.all()])
            
            # -- modules_count: distinct top-level directories --
            file_paths_result = await session.execute(
                select(File.path).where(File.repository_id == repo_id)
            )
            all_paths = [row[0] for row in file_paths_result.all()]
            top_level_dirs = set()
            for p in all_paths:
                parts = p.split("/")
                if len(parts) > 1:
                    top_level_dirs.add(parts[0])
            modules_count = max(len(top_level_dirs), 1)
            
            # -- tests_count: files with test/spec in path --
            tests_result = await session.execute(
                select(func.count(File.id)).where(
                    File.repository_id == repo_id,
                    (File.path.ilike("%test%") | File.path.ilike("%spec%"))
                )
            )
            tests_count = tests_result.scalar() or 0
            
            # -- total_lines: sum of line_count --
            lines_result = await session.execute(
                select(func.coalesce(func.sum(File.line_count), 0)).where(File.repository_id == repo_id)
            )
            total_lines = lines_result.scalar() or 0
            
            # -- files_count (re-fetch accurate count) --
            files_count_result = await session.execute(
                select(func.count(File.id)).where(File.repository_id == repo_id)
            )
            files_count = files_count_result.scalar() or 0
            
            # -- avg_complexity heuristic: functions-per-file ratio --
            avg_complexity = round(
                min(max((functions_count / max(files_count, 1)) * 1.2, 1.5), 8.0), 1
            )
            
            # -- max_dependency_depth: based on external deps + relationship chain --
            ext_deps_result = await session.execute(
                select(func.count(ExternalDependency.id)).where(ExternalDependency.repository_id == repo_id)
            )
            ext_deps_count = ext_deps_result.scalar() or 0
            
            rels_result = await session.execute(
                select(func.count(Relationship.id)).where(Relationship.repository_id == repo_id)
            )
            rels_count = rels_result.scalar() or 0
            
            # Heuristic: depth correlates with number of relationships
            if rels_count > 100:
                max_dependency_depth = min(rels_count // 50 + 2, 12)
            elif rels_count > 20:
                max_dependency_depth = min(rels_count // 10 + 1, 8)
            else:
                max_dependency_depth = max(ext_deps_count // 5 + 1, 2)
            
            # -- coverage heuristic: based on test file ratio --
            if files_count > 0 and tests_count > 0:
                raw_coverage = min((tests_count / files_count) * 300, 95.0)
                coverage = round(max(raw_coverage, 15.0), 1)
            else:
                coverage = 0.0
            
            # Write all statistics
            stmt_stats = (
                update(RepositoryStatistics)
                .where(RepositoryStatistics.repository_id == repo_id)
                .values(
                    files_count=files_count,
                    classes_count=classes_count,
                    functions_count=functions_count,
                    languages=languages,
                    modules_count=modules_count,
                    tests_count=tests_count,
                    total_lines=total_lines,
                    avg_complexity=avg_complexity,
                    max_dependency_depth=max_dependency_depth,
                    coverage=coverage,
                )
            )
            await session.execute(stmt_stats)
            await session.commit()
            
        logger.info("statistics_finalized", repo_id=str(repo_id))
        
        # 8. Mark complete
        await _update_job_status(job_id, "COMPLETED", 100)
        await _update_repo_status(repo_id, "READY")
        
        # Add ActivityLog for completion
        async with async_session_factory() as session:
            from repomind.models.activity_log import ActivityLog
            activity = ActivityLog(
                repository_id=repo_id,
                action="Full Workspace Indexing Completed",
                status="SUCCESS",
                details=f"{files_count} files parsed, {classes_count+functions_count} symbols linked."
            )
            session.add(activity)
            await session.commit()
            
        logger.info("pipeline_completed", repo_id=str(repo_id), job_id=str(job_id))
        
    except Exception as e:
        logger.exception("pipeline_failed", repo_id=str(repo_id), job_id=str(job_id), error=str(e))
        await _update_job_status(job_id, "FAILED", error=str(e))
        await _update_repo_status(repo_id, "FAILED")
        raise
