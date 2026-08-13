FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /app

# Install system dependencies (git for cloning, build-essential for C extensions like tree-sitter)
RUN apt-get update && apt-get install -y --no-install-recommends \
    git \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

# Install python dependencies
COPY pyproject.toml .
RUN pip install -e .

# Copy application code
COPY . .

# Create directory for cloned repositories
RUN mkdir -p /data/repos && chown -R 1000:1000 /data/repos

# Run as non-root user (good practice)
USER 1000

CMD ["uvicorn", "repomind.main:app", "--host", "0.0.0.0", "--port", "8000"]
