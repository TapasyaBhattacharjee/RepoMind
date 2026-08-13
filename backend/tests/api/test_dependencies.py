import pytest
from unittest.mock import patch, MagicMock

@pytest.fixture
def auth_headers(client):
    """Fixture to create a user and get auth headers."""
    res = client.post(
        "/api/auth/register",
        json={
            "email": "dep_tester@example.com",
            "username": "dep_tester",
            "password": "securepassword123"
        }
    )
    token = res.json()["token"]
    return {"Authorization": f"Bearer {token}"}

@patch("repomind.api.repositories.start_analysis_pipeline.delay")
def test_get_dependencies_empty(mock_delay, client, auth_headers):
    # Setup mock to not raise NotFoundError
    # Create repo
    res = client.post(
        "/api/repositories",
        headers=auth_headers,
        json={"url": "https://github.com/example/repo"}
    )
    repo_id = res.json()["id"]
    
    response = client.get(
        f"/api/repositories/{repo_id}/dependencies",
        headers=auth_headers
    )
    
    assert response.status_code == 200
    data = response.json()
    assert "summary" in data
    assert "packages" in data
    assert data["summary"]["direct_count"] == 0
