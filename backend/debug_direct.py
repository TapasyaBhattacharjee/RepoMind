import asyncio
import traceback
from uuid import UUID
from repomind.database import get_db
from repomind.api.chat import chat_with_codebase
from repomind.schemas.chat import ChatRequest
from repomind.middleware.auth import CurrentUser

async def run():
    async for session in get_db():
        try:
            print("Step 1: Setting up request...")
            req = ChatRequest(query="What does this repo do?", history=[])
            # We need a valid repo ID from the DB
            from repomind.models.repository import Repository
            from sqlalchemy import select
            res = await session.execute(select(Repository).limit(1))
            repo = res.scalar_one_or_none()
            if not repo:
                print("No repos found")
                break
                
            user = CurrentUser(id=repo.owner_id, email="test@test.com", is_active=True)
            
            print(f"Step 2: Calling chat_with_codebase for repo {repo.id}...")
            resp = await chat_with_codebase(repo.id, req, user, session)
            print("Success!")
            print(resp)
        except Exception as e:
            print("FAILED WITH EXCEPTION:")
            traceback.print_exc()
        finally:
            await session.close()
        break

asyncio.run(run())
