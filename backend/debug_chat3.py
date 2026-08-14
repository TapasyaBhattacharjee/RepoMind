import asyncio
import traceback

async def test():
    from repomind.database import get_db
    from repomind.services.llm_service import LLMService
    from uuid import UUID
    
    print("Step 1: Getting DB session...")
    async for session in get_db():
        try:
            print("Step 2: Calling LLM generate_chat_response...")
            llm_service = LLMService(session)
            print("LLM Model:", llm_service.settings.LLM_MODEL)
            answer, citations = await llm_service.generate_chat_response(
                query="What does this repo do?",
                context_chunks=[],
                history=[]
            )
            print("Answer:", answer[:100])
        except Exception as e:
            print(f"FAILED: {type(e).__name__}: {e}")
            traceback.print_exc()
        finally:
            await session.close()
        break

asyncio.run(test())
