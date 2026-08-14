import asyncio
from openai import AsyncOpenAI
from repomind.config import get_settings

async def run():
    c = AsyncOpenAI(
        base_url='https://openrouter.ai/api/v1',
        api_key=get_settings().OPENROUTER_API_KEY
    )
    r = await c.chat.completions.create(
        model='nvidia/nemotron-3-ultra-550b-a55b:free',
        messages=[{'role': 'user', 'content': 'hi'}]
    )
    print("Response type:", type(r))
    print("Response dir:", dir(r))
    print("Choices:", getattr(r, 'choices', None))

asyncio.run(run())
