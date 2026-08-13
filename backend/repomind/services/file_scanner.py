"""File scanner service to index local files into the database."""

import os
import hashlib
import structlog
from uuid import UUID
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete

from repomind.config import get_settings
from repomind.models.file import File
from repomind.middleware.error_handler import NotFoundError

logger = structlog.get_logger()


# Basic language extension mapping (extend as needed)
EXTENSION_MAP = {
    ".ts": "TypeScript",
    ".tsx": "TypeScript",
    ".js": "JavaScript",
    ".jsx": "JavaScript",
    ".py": "Python",
    ".java": "Java",
    ".go": "Go",
    ".rs": "Rust",
    ".cpp": "C++",
    ".c": "C",
    ".h": "C/C++ Header",
    ".hpp": "C++ Header",
    ".rb": "Ruby",
    ".php": "PHP",
    ".cs": "C#",
    ".md": "Markdown",
    ".json": "JSON",
    ".yaml": "YAML",
    ".yml": "YAML",
    ".xml": "XML",
    ".html": "HTML",
    ".css": "CSS",
    ".sh": "Shell",
}

# Directories to ignore
IGNORE_DIRS = {
    ".git", "node_modules", "venv", ".venv", "env", "__pycache__",
    "build", "dist", "target", "out", "bin", "obj", ".idea", ".vscode"
}


def get_language(path: str) -> str:
    """Detect language from file extension."""
    _, ext = os.path.splitext(path)
    return EXTENSION_MAP.get(ext.lower(), "text")


def is_binary(path: str) -> bool:
    """Naive binary check by checking for null bytes in the first chunk."""
    try:
        with open(path, 'rb') as f:
            chunk = f.read(1024)
            if b'\0' in chunk:
                return True
    except Exception:
        pass
    return False


def get_file_metadata(path: str) -> dict:
    """Get size, lines, and hash of a file."""
    size = os.path.getsize(path)
    lines = 0
    sha256_hash = hashlib.sha256()
    
    try:
        with open(path, 'r', encoding='utf-8') as f:
            for chunk in iter(lambda: f.read(4096), ''):
                lines += chunk.count('\n')
                sha256_hash.update(chunk.encode('utf-8'))
    except UnicodeDecodeError:
        # Fallback to binary read for hash if utf-8 fails, though we shouldn't
        # really hit this if is_binary filtered it
        pass
        
    return {
        "size_bytes": size,
        "line_count": max(1, lines),  # At least 1 line if not empty
        "sha256": sha256_hash.hexdigest(),
        "language": get_language(path)
    }


class FileScannerService:
    def __init__(self, session: AsyncSession):
        self.session = session
        self.settings = get_settings()

    async def scan_repository(self, repository_id: UUID, clone_path: str) -> int:
        """
        Scan a cloned repository and insert/update File records.
        Returns the total number of files processed.
        """
        logger.info("starting_file_scan", repository_id=str(repository_id), path=clone_path)
        
        # In a real incremental scan, we'd only process diffs.
        # For full scan MVP, we clear existing and re-insert.
        await self.session.execute(delete(File).where(File.repository_id == repository_id))
        
        files_to_insert = []
        
        for root, dirs, files in os.walk(clone_path):
            # In-place modify dirs to skip ignored directories
            dirs[:] = [d for d in dirs if d not in IGNORE_DIRS]
            
            for file_name in files:
                file_path = os.path.join(root, file_name)
                
                # Skip binary and very large files
                if os.path.getsize(file_path) > self.settings.MAX_FILE_SIZE_MB * 1024 * 1024:
                    continue
                if is_binary(file_path):
                    continue
                    
                # Relative path for DB storage
                rel_path = os.path.relpath(file_path, clone_path)
                # Normalize slashes
                rel_path = rel_path.replace("\\", "/")
                
                metadata = get_file_metadata(file_path)
                
                files_to_insert.append(
                    File(
                        repository_id=repository_id,
                        path=rel_path,
                        **metadata
                    )
                )
                
                # Batch insert if list gets too large
                if len(files_to_insert) >= 1000:
                    self.session.add_all(files_to_insert)
                    await self.session.flush()
                    files_to_insert.clear()
                    
        # Insert remaining
        if files_to_insert:
            self.session.add_all(files_to_insert)
            
        await self.session.commit()
        
        # Count total files
        stmt = select(File).where(File.repository_id == repository_id)
        result = await self.session.execute(stmt)
        total = len(result.scalars().all())
        
        logger.info("file_scan_completed", repository_id=str(repository_id), total_files=total)
        return total

    async def list_files(self, repository_id: UUID, search: str | None = None, page: int = 1, limit: int = 50) -> tuple[list[File], int]:
        """List files with optional search and pagination."""
        stmt = select(File).where(File.repository_id == repository_id)
        
        if search:
            stmt = stmt.where(File.path.ilike(f"%{search}%"))
            
        # Get total count
        result_all = await self.session.execute(stmt)
        total = len(result_all.scalars().all())
        
        # Paginate
        stmt = stmt.order_by(File.path).offset((page - 1) * limit).limit(limit)
        result = await self.session.execute(stmt)
        
        return list(result.scalars().all()), total

    async def get_file_content(self, repository_id: UUID, path: str, clone_path: str) -> dict:
        """Get file metadata and actual content from disk."""
        # Find DB record to verify it exists and is part of repo
        stmt = select(File).where(File.repository_id == repository_id, File.path == path)
        result = await self.session.execute(stmt)
        file_record = result.scalars().first()
        
        if not file_record:
            raise NotFoundError(f"File not found: {path}")
            
        # Construct absolute path securely
        # Ensure path doesn't try to escape clone_path (directory traversal)
        norm_path = os.path.normpath(path)
        if norm_path.startswith("..") or os.path.isabs(norm_path):
            raise NotFoundError("Invalid file path")
            
        abs_path = os.path.join(clone_path, norm_path)
        
        if not os.path.exists(abs_path):
            raise NotFoundError("File missing from disk")
            
        try:
            with open(abs_path, 'r', encoding='utf-8') as f:
                content = f.read()
        except Exception as e:
            raise NotFoundError(f"Could not read file content: {str(e)}")
            
        return {
            "path": file_record.path,
            "content": content,
            "language": file_record.language,
            "lines": file_record.line_count or 0,
            "size": file_record.size_bytes or 0
        }
