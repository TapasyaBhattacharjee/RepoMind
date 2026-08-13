"""Git service for cloning repositories."""

import os
import shutil
import structlog
from git import Repo, GitCommandError
from uuid import UUID

from repomind.config import get_settings

logger = structlog.get_logger()


class GitService:
    def __init__(self):
        self.settings = get_settings()
        # Ensure base path exists
        os.makedirs(self.settings.CLONE_BASE_PATH, exist_ok=True)

    def _get_clone_path(self, repository_id: UUID) -> str:
        """Get the absolute path where the repository should be cloned."""
        return os.path.join(self.settings.CLONE_BASE_PATH, str(repository_id))

    def clone_repository(self, repository_id: UUID, url: str, branch: str = "main", github_token: str | None = None) -> str:
        """
        Clone a repository shallowly.
        Returns the path to the cloned repository.
        """
        clone_path = self._get_clone_path(repository_id)
        
        # Clean up if exists
        if os.path.exists(clone_path):
            shutil.rmtree(clone_path)
            
        # Format URL with token if provided
        clone_url = url
        if github_token and url.startswith("https://"):
            clone_url = url.replace("https://", f"https://oauth2:{github_token}@")
            
        logger.info("cloning_repository", repository_id=str(repository_id), url=url, branch=branch)
        
        try:
            # Shallow clone
            repo = Repo.clone_from(
                clone_url,
                clone_path,
                branch=branch,
                depth=1,
                single_branch=True
            )
            logger.info("clone_success", repository_id=str(repository_id))
            return clone_path
        except GitCommandError as e:
            logger.error("clone_failed", repository_id=str(repository_id), error=str(e))
            # Clean up partial clone
            if os.path.exists(clone_path):
                shutil.rmtree(clone_path)
            raise Exception(f"Failed to clone repository: {str(e)}")

    def get_last_commit_sha(self, clone_path: str) -> str:
        """Get the HEAD commit SHA."""
        try:
            repo = Repo(clone_path)
            return repo.head.commit.hexsha
        except Exception as e:
            logger.error("get_commit_sha_failed", clone_path=clone_path, error=str(e))
            return ""

    def cleanup_repository(self, repository_id: UUID):
        """Remove a cloned repository from disk."""
        clone_path = self._get_clone_path(repository_id)
        if os.path.exists(clone_path):
            shutil.rmtree(clone_path)
            logger.info("repository_cleaned_up", repository_id=str(repository_id))
