"""Script to re-trigger analysis for TapasyaBhatt/ParkPredict."""
import asyncio
from sqlalchemy import select
from uuid import uuid4
from repomind.database import async_session_factory
from repomind.models.repository import Repository
from repomind.models.analysis_job import AnalysisJob
from repomind.worker.tasks import start_analysis_pipeline

async def main():
    async with async_session_factory() as session:
        # Get ParkPredict repo
        result = await session.execute(
            select(Repository).where(Repository.name == 'TapasyaBhatt/ParkPredict')
        )
        repo = result.scalars().first()
        
        if not repo:
            print("Repo not found")
            return
            
        print(f"Found repo {repo.name} (id: {repo.id})")
        
        # Create new job
        job = AnalysisJob(
            repository_id=repo.id,
            job_type="FULL_ANALYSIS",
            status="QUEUED"
        )
        session.add(job)
        await session.commit()
        
        print(f"Created job {job.id}, queuing celery task...")
        
        # Queue task
        start_analysis_pipeline.delay(
            str(repo.id),
            str(job.id),
            repo.url,
            "main",
            None
        )
        print("Task queued! Waiting 20 seconds for completion...")

asyncio.run(main())
