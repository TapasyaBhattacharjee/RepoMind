import asyncio
from repomind.database import get_db
from repomind.models.repository import Repository
from repomind.models.code_chunk import CodeChunk
from sqlalchemy import select, func

async def run():
    async for session in get_db():
        # Get all repos and left join with chunks to count them
        stmt = (
            select(
                Repository.name, 
                Repository.url, 
                Repository.status, 
                func.count(CodeChunk.id).label("chunk_count")
            )
            .outerjoin(CodeChunk, Repository.id == CodeChunk.repository_id)
            .group_by(Repository.id)
        )
        result = await session.execute(stmt)
        
        print("Repositories in Database:")
        print("-" * 80)
        for row in result.all():
            print(f"Name:   {row.name}")
            print(f"URL:    {row.url}")
            print(f"Status: {row.status}")
            print(f"Chunks: {row.chunk_count}")
            print("-" * 80)
        break

if __name__ == "__main__":
    asyncio.run(run())
