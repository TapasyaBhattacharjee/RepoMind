"""Embedding service for text vectorization using Gemini API."""

import structlog
import google.generativeai as genai
from typing import List, Dict, Any
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text, delete
from uuid import UUID

from repomind.config import get_settings
from repomind.models.code_chunk import CodeChunk
from repomind.models.file import File

logger = structlog.get_logger()


class EmbeddingService:
    def __init__(self, session: AsyncSession):
        self.session = session
        self.settings = get_settings()
        if self.settings.GEMINI_API_KEY:
            genai.configure(api_key=self.settings.GEMINI_API_KEY)
        else:
            logger.warning("gemini_api_key_missing")

    async def generate_embeddings(self, texts: List[str]) -> List[List[float]]:
        """Generate embeddings for a list of texts using Gemini API."""
        if not self.settings.GEMINI_API_KEY:
            # Return dummy embeddings for local dev without a key
            return [[0.0] * 768 for _ in texts]
            
        try:
            # We use text-embedding-004 model
            result = genai.embed_content(
                model="models/text-embedding-004",
                content=texts,
                task_type="retrieval_document"
            )
            return result['embedding']
        except Exception as e:
            logger.error("embedding_generation_failed", error=str(e))
            raise

    async def generate_query_embedding(self, query: str) -> List[float]:
        """Generate embedding for a search query."""
        if not self.settings.GEMINI_API_KEY:
            return [0.0] * 768
            
        try:
            result = genai.embed_content(
                model="models/text-embedding-004",
                content=query,
                task_type="retrieval_query"
            )
            return result['embedding']
        except Exception as e:
            logger.error("query_embedding_generation_failed", error=str(e))
            raise

    async def index_chunks(self, repository_id: UUID, chunks_data: List[Dict[str, Any]], file_map: Dict[str, UUID]):
        """Index a batch of code chunks into the database with pgvector."""
        logger.info("indexing_chunks", repository_id=str(repository_id), count=len(chunks_data))
        
        texts = [chunk["content"] for chunk in chunks_data]
        
        # Batch size for embeddings API
        batch_size = 100
        all_embeddings = []
        
        for i in range(0, len(texts), batch_size):
            batch_texts = texts[i:i + batch_size]
            embeddings = await self.generate_embeddings(batch_texts)
            all_embeddings.extend(embeddings)
            
        # Clear existing chunks for repo (for full indexing MVP)
        await self.session.execute(delete(CodeChunk).where(CodeChunk.repository_id == repository_id))
        
        # Insert chunks
        # Because we're dealing with pgvector, we use text for content, but we need raw SQL
        # for the vector column insertion. For now, we'll insert CodeChunk, then update the vector.
        # This approach ensures SQLAlchemy ORM compatibility without strict pgvector dependency issues
        # in the python model definition.
        
        for i, chunk_data in enumerate(chunks_data):
            file_id = file_map.get(chunk_data["path"])
            if not file_id:
                continue
                
            chunk_record = CodeChunk(
                repository_id=repository_id,
                file_id=file_id,
                content=chunk_data["content"],
                start_line=chunk_data["start_line"],
                end_line=chunk_data["end_line"],
                chunk_type=chunk_data["chunk_type"]
            )
            self.session.add(chunk_record)
            await self.session.flush() # Get the ID
            
            # Update the vector column directly
            embedding_str = "[" + ",".join(str(v) for v in all_embeddings[i]) + "]"
            stmt = text(f"UPDATE code_chunks SET embedding = '{embedding_str}'::vector WHERE id = :id")
            await self.session.execute(stmt, {"id": chunk_record.id})
            
        await self.session.commit()
        logger.info("chunks_indexed", repository_id=str(repository_id), count=len(all_embeddings))
