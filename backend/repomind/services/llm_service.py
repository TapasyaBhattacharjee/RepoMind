"""LLM service to power natural language chat over codebase."""

import structlog
from typing import List, Tuple
from sqlalchemy.ext.asyncio import AsyncSession
from openai import AsyncOpenAI
import openai

from repomind.config import get_settings
from repomind.schemas.chat import ChatMessage, Citation
from repomind.schemas.search import SearchResultItem

logger = structlog.get_logger()


class LLMService:
    def __init__(self, session: AsyncSession):
        self.session = session
        self.settings = get_settings()
        if self.settings.OPENROUTER_API_KEY:
            self.client = AsyncOpenAI(
                base_url="https://openrouter.ai/api/v1",
                api_key=self.settings.OPENROUTER_API_KEY,
                timeout=15.0,
            )
        else:
            self.client = None

    def _build_context_prompt(self, query: str, context_chunks: List[SearchResultItem], history: List[ChatMessage]) -> List[dict]:
        """Construct the prompt with RAG context."""
        context_texts = []
        for i, chunk in enumerate(context_chunks):
            context_texts.append(
                f"[Document {i+1}]\nFile: {chunk.file_path} (Lines {chunk.start_line}-{chunk.end_line})\n"
                f"```\n{chunk.content}\n```"
            )
            
        context_str = "\n\n".join(context_texts)
        
        system_prompt = (
            "You are RepoMind, an expert software engineer assistant answering questions about a specific codebase.\n"
            "Use the provided context documents to answer the user's question accurately.\n"
            "If the answer cannot be found in the context, politely state that you don't have enough information.\n"
            "CRITICAL RULE: NEVER ask the user to share, upload, or provide files. This is an automated system and the user cannot upload files in the chat. Answer using ONLY the provided context.\n"
            "When referencing code, always cite the file name.\n\n"
            f"Context Documents:\n{context_str}\n"
        )
        
        messages = [{"role": "system", "content": system_prompt}]
        
        if history:
            for msg in history[-5:]:  # Include last 5 turns max
                messages.append({"role": msg.role, "content": msg.content})
                
        messages.append({"role": "user", "content": query})
        return messages

    async def generate_chat_response(
        self, query: str, context_chunks: List[SearchResultItem], history: List[ChatMessage] = None
    ) -> Tuple[str, List[Citation]]:
        """Generate response and map citations."""
        if not self.client:
            # Fallback for dev mode without API key
            return (
                f"This is a mocked response to: '{query}'. Provide an OPENROUTER_API_KEY to enable real AI generation.",
                [Citation(file_path=c.file_path, start_line=c.start_line, end_line=c.end_line) for c in context_chunks]
            )
            
        history = history or []
        messages = self._build_context_prompt(query, context_chunks, history)
        
        try:
            response = await self.client.chat.completions.create(
                model=self.settings.LLM_MODEL,
                messages=messages,
            )
            if not response.choices:
                logger.error("openrouter_empty_choices", response=str(response))
                return ("Error: OpenRouter API did not return a valid response (empty choices). Please verify your account balance and API key.", [])
            
            answer_text = response.choices[0].message.content
            
            # Simple citation mapping — return all provided contexts as citations
            citations = [
                Citation(file_path=c.file_path, start_line=c.start_line, end_line=c.end_line)
                for c in context_chunks
            ]
            
            return answer_text, citations
            
        except openai.AuthenticationError as e:
            logger.error("llm_authentication_failed", error=str(e))
            return (
                "Error: Your OpenRouter API key is invalid or missing. Please add a valid key to your .env file.",
                [Citation(file_path=c.file_path, start_line=c.start_line, end_line=c.end_line) for c in context_chunks]
            )
        except openai.APIError as e:
            logger.error("llm_api_error", error=str(e))
            return (
                f"Error from OpenRouter: {e.message}",
                [Citation(file_path=c.file_path, start_line=c.start_line, end_line=c.end_line) for c in context_chunks]
            )
        except Exception as e:
            logger.error("llm_generation_failed", error=str(e))
            return (
                f"An unexpected error occurred while generating the response: {str(e)}",
                [Citation(file_path=c.file_path, start_line=c.start_line, end_line=c.end_line) for c in context_chunks]
            )
