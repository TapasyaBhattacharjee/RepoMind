"""LLM service to power natural language chat over codebase."""

import structlog
import google.generativeai as genai
from typing import List, Dict, Any, Tuple
from sqlalchemy.ext.asyncio import AsyncSession

from repomind.config import get_settings
from repomind.schemas.chat import ChatMessage, Citation
from repomind.schemas.search import SearchResultItem

logger = structlog.get_logger()


class LLMService:
    def __init__(self, session: AsyncSession):
        self.session = session
        self.settings = get_settings()
        if self.settings.GEMINI_API_KEY:
            genai.configure(api_key=self.settings.GEMINI_API_KEY)
            self.model = genai.GenerativeModel('gemini-1.5-pro-latest')
        else:
            self.model = None

    def _build_context_prompt(self, query: str, context_chunks: List[SearchResultItem], history: List[ChatMessage]) -> str:
        """Construct the prompt with RAG context."""
        context_texts = []
        for i, chunk in enumerate(context_chunks):
            context_texts.append(
                f"[Document {i+1}]\nFile: {chunk.file_path} (Lines {chunk.start_line}-{chunk.end_line})\n"
                f"```\n{chunk.content}\n```"
            )
            
        context_str = "\n\n".join(context_texts)
        
        history_str = ""
        if history:
            history_str = "Conversation History:\n"
            for msg in history[-5:]:  # Include last 5 turns max
                history_str += f"{msg.role.capitalize()}: {msg.content}\n"
                
        prompt = (
            "You are RepoMind, an expert software engineer assistant answering questions about a specific codebase.\n"
            "Use the provided context documents to answer the user's question accurately.\n"
            "If the answer cannot be found in the context, politely state that you don't have enough information.\n"
            "When referencing code, always cite the file name.\n\n"
            f"Context Documents:\n{context_str}\n\n"
            f"{history_str}\n"
            f"User Question: {query}\n\n"
            "Answer:"
        )
        return prompt

    async def generate_chat_response(
        self, query: str, context_chunks: List[SearchResultItem], history: List[ChatMessage] = None
    ) -> Tuple[str, List[Citation]]:
        """Generate response and map citations."""
        if not self.model:
            # Fallback for dev mode without API key
            return (
                f"This is a mocked response to: '{query}'. Provide a GEMINI_API_KEY to enable real AI generation.",
                [Citation(file_path=c.file_path, start_line=c.start_line, end_line=c.end_line) for c in context_chunks]
            )
            
        history = history or []
        prompt = self._build_context_prompt(query, context_chunks, history)
        
        try:
            response = self.model.generate_content(prompt)
            answer_text = response.text
            
            # Simple citation mapping (in production, we'd prompt the model to output specific citation markers
            # like [Doc 1] and map them back to the source). For MVP, we return all provided contexts as citations.
            citations = [
                Citation(file_path=c.file_path, start_line=c.start_line, end_line=c.end_line)
                for c in context_chunks
            ]
            
            return answer_text, citations
            
        except Exception as e:
            logger.error("llm_generation_failed", error=str(e))
            raise
