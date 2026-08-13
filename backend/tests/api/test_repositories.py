import pytest
from unittest.mock import patch

@pytest.fixture
def auth_headers(client):
    """Fixture to create a user and get auth headers."""
    res = client.post(
        "/api/auth/register",
        json={
            "email": "repo_owner@example.com",
            "username": "repo_owner",
            "password": "securepassword123"
        }
    )
    token = res.json()["token"]
    return {"Authorization": f"Bearer {token}"}


@patch("repomind.api.repositories.start_analysis_pipeline.delay")
def test_create_repository(mock_delay, client, auth_headers):
    """Test creating a repository queues the analysis job."""
    response = client.post(
        "/api/repositories",
        headers=auth_headers,
        json={
            "url": "https://github.com/microsoft/TypeScript",
            "branch": "main"
        }
    )
    assert response.status_code == 202
    data = response.json()
    assert "id" in data
    assert "job_id" in data
    assert data["status"] == "PENDING"
    assert data["name"] == "microsoft/TypeScript"
    
    # Ensure celery task was called
    mock_delay.assert_called_once()


@patch("repomind.api.repositories.start_analysis_pipeline.delay")
def test_create_duplicate_repository(mock_delay, client, auth_headers):
    """Test creating same repository twice fails."""
    client.post(
        "/api/repositories",
        headers=auth_headers,
        json={"url": "https://github.com/pallets/flask"}
    )
    
    response2 = client.post(
        "/api/repositories",
        headers=auth_headers,
        json={"url": "https://github.com/pallets/flask"}
    )
    assert response2.status_code == 400
    assert "already connected" in response2.json()["error"]["message"]


@patch("repomind.api.repositories.start_analysis_pipeline.delay")
def test_list_repositories(mock_delay, client, auth_headers):
    """Test listing repositories."""
    client.post(
        "/api/repositories",
        headers=auth_headers,
        json={"url": "https://github.com/fastapi/fastapi"}
    )
    
    response = client.get("/api/repositories", headers=auth_headers)
    assert response.status_code == 200
    data = response.json()
    assert len(data) == 1
    assert data[0]["name"] == "fastapi/fastapi"
    assert data[0]["statistics"] is not None


@patch("repomind.api.repositories.start_analysis_pipeline.delay")
def test_get_job_status(mock_delay, client, auth_headers):
    """Test polling job status."""
    res = client.post(
        "/api/repositories",
        headers=auth_headers,
        json={"url": "https://github.com/pydantic/pydantic"}
    )
    repo_id = res.json()["id"]
    job_id = res.json()["job_id"]
    
    response = client.get(
        f"/api/repositories/{repo_id}/jobs/{job_id}",
        headers=auth_headers
    )
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "QUEUED"
    assert data["progress"] == 0
