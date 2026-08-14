import asyncio
from repomind.database import get_db
from repomind.models.repository import Repository
from repomind.models.analysis_job import AnalysisJob
from repomind.worker.tasks import start_analysis_pipeline
from sqlalchemy import select

async def run():
    async for session in get_db():
        # Get the repo we want to re-index
        repo_id = "abfd5cb6-7f25-4279-8cea-1bd906fedaac"
        res = await session.execute(select(Repository).where(Repository.id == repo_id))
        repo = res.scalar_one_or_none()
        if not repo:
            print("Repo not found")
            return
            
        print(f"Re-indexing {repo.name} ({repo.url})")
        
        # Create a new job
        job = AnalysisJob(
            repository_id=repo.id,
            job_type="FULL_ANALYSIS",
            status="QUEUED"
        )
        session.add(job)
        repo.status = "ANALYZING"
        await session.commit()
        
        # Dispatch Celery task
        start_analysis_pipeline.delay(
            str(repo.id),
            str(job.id),
            repo.url,
            repo.default_branch or "main",
            ""
        )
        print("Job queued:", job.id)
        break

if __name__ == "__main__":
    asyncio.run(run())
