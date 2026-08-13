"""Text chunker for preparing code for embeddings."""

import structlog
from typing import List, Dict, Any


logger = structlog.get_logger()


class TextChunker:
    """Splits code and files into chunks for vector search."""

    def __init__(self, max_chunk_size: int = 1500, overlap: int = 200):
        self.max_chunk_size = max_chunk_size
        self.overlap = overlap
        
    def chunk_file_content(self, path: str, content: str, language: str) -> List[Dict[str, Any]]:
        """
        Naively chunk file content based on size/lines.
        In a production system, this would use the AST to chunk semantically
        (e.g. by function or class boundaries).
        """
        chunks = []
        lines = content.splitlines()
        
        # Simple line-based chunking
        current_chunk_lines = []
        current_size = 0
        start_line = 1
        
        for i, line in enumerate(lines):
            line_size = len(line) + 1  # +1 for newline
            
            if current_size + line_size > self.max_chunk_size and current_chunk_lines:
                chunks.append({
                    "content": "\n".join(current_chunk_lines),
                    "start_line": start_line,
                    "end_line": i,  # Current line - 1
                    "chunk_type": "file_block",
                    "path": path,
                    "language": language
                })
                
                # Overlap logic: keep trailing lines that fit within self.overlap chars
                overlap_size = 0
                overlap_lines_count = 0
                for ln in reversed(current_chunk_lines):
                    ln_size = len(ln) + 1
                    if overlap_size + ln_size > self.overlap:
                        break
                    overlap_size += ln_size
                    overlap_lines_count += 1
                overlap_lines_count = max(overlap_lines_count, 1)  # at least 1 line overlap
                current_chunk_lines = current_chunk_lines[-overlap_lines_count:]
                start_line = i - overlap_lines_count + 1
                current_size = sum(len(l) + 1 for l in current_chunk_lines)
                
            current_chunk_lines.append(line)
            current_size += line_size
            
        if current_chunk_lines:
            chunks.append({
                "content": "\n".join(current_chunk_lines),
                "start_line": start_line,
                "end_line": len(lines),
                "chunk_type": "file_block",
                "path": path,
                "language": language
            })
            
        return chunks
