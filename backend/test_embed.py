import asyncio
from repomind.database import get_db
from repomind.models.code_chunk import CodeChunk
from repomind.models.repository import Repository
from sqlalchemy import select, func

async def test():
    async for session in get_db():
        # count chunks
        res = await session.execute(select(func.count()).select_from(CodeChunk))
        print('Total chunks:', res.scalar_one())
        
        # count repos
        res = await session.execute(select(Repository.id, Repository.status))
        for r in res.all():
            print('Repo:', r.id, 'Status:', r.status)
        break

if __name__ == "__main__":
    asyncio.run(test())
