import pytest
from unittest.mock import patch

@pytest.fixture
def auth_headers(client):
    """Fixture to create a user and get auth headers."""
    res = client.post(
        "/api/auth/register",
        json={
            "email": "symbol_tester@example.com",
            "username": "symbol_tester",
            "password": "securepassword123"
        }
    )
    token = res.json()["token"]
    return {"Authorization": f"Bearer {token}"}

# We would need to mock the db data insertion or use real data to test the endpoints
# For simplicity, we just test that the endpoints are accessible
@patch("repomind.api.symbols.RepositoryService")
def test_list_symbols_empty(mock_repo_service, client, auth_headers):
    # Setup mock to not raise NotFoundError
    import uuid
    repo_id = uuid.uuid4()
    
    response = client.get(
        f"/api/repositories/{repo_id}/symbols",
        headers=auth_headers
    )
    assert response.status_code == 200
    data = response.json()
    assert "items" in data
    assert data["total"] == 0
