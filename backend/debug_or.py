import asyncio
from repomind.database import get_db
from repomind.services.llm_service import LLMService

async def run():
    async for session in get_db():
        llm = LLMService(session)
        print("Testing with API Key ending in:", llm.settings.OPENROUTER_API_KEY[-4:] if llm.settings.OPENROUTER_API_KEY else "None")
        try:
            r = await llm.client.chat.completions.create(
                model=llm.settings.LLM_MODEL,
                messages=[{'role': 'user', 'content': 'hi'}]
            )
            print("Response:", r)
        except Exception as e:
            print(f"Caught exception: {type(e).__name__}: {e}")
        break

asyncio.run(run())
