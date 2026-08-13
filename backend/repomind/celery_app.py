"""Celery application configuration."""

from celery import Celery
from repomind.config import get_settings

settings = get_settings()

app = Celery('repomind')

app.conf.update(
    broker_url=settings.CELERY_BROKER_URL,
    result_backend=settings.CELERY_RESULT_BACKEND,
    task_serializer='json',
    accept_content=['json'],
    result_serializer='json',
    timezone='UTC',
    enable_utc=True,
    # Task execution settings
    task_acks_late=True,
    task_reject_on_worker_lost=True,
    worker_prefetch_multiplier=1,
    task_soft_time_limit=1800,  # 30 minutes
    task_time_limit=2400,       # 40 minutes
)

# Auto-discover tasks in the worker module
app.autodiscover_tasks(['repomind.worker'])
