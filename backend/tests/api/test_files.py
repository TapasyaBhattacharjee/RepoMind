import pytest
from unittest.mock import patch, MagicMock

@pytest.fixture
def auth_headers(client):
    """Fixture to create a user and get auth headers."""
    res = client.post(
        "/api/auth/register",
        json={
            "email": "file_tester@example.com",
            "username": "file_tester",
            "password": "securepassword123"
        }
    )
    token = res.json()["token"]
    return {"Authorization": f"Bearer {token}"}


@patch("repomind.api.repositories.start_analysis_pipeline.delay")
@patch("repomind.api.files.FileScannerService")
def test_list_files(mock_file_service, mock_delay, client, auth_headers):
    """Test listing files for a repository."""
    # Create repo
    res = client.post(
        "/api/repositories",
        headers=auth_headers,
        json={"url": "https://github.com/example/repo"}
    )
    repo_id = res.json()["id"]
    
    # Mock file list return
    mock_instance = mock_file_service.return_value
    mock_instance.list_files.return_value = (
        [
            MagicMock(path="src/main.ts", size_bytes=1024, line_count=50, language="TypeScript"),
            MagicMock(path="README.md", size_bytes=2048, line_count=100, language="Markdown")
        ],
        2 # total
    )
    
    response = client.get(
        f"/api/repositories/{repo_id}/files?page=1&limit=10",
        headers=auth_headers
    )
    
    assert response.status_code == 200
    data = response.json()
    assert data["total"] == 2
    assert len(data["items"]) == 2
    assert data["items"][0]["path"] == "src/main.ts"


@patch("repomind.api.repositories.start_analysis_pipeline.delay")
@patch("repomind.api.files.FileScannerService")
def test_get_file_content(mock_file_service, mock_delay, client, auth_headers):
    """Test getting file content."""
    # Create repo
    res = client.post(
        "/api/repositories",
        headers=auth_headers,
        json={"url": "https://github.com/example/repo2"}
    )
    repo_id = res.json()["id"]
    
    # Mock content return
    mock_instance = mock_file_service.return_value
    mock_instance.get_file_content.return_value = {
        "path": "src/main.ts",
        "content": "console.log('Hello');",
        "language": "TypeScript",
        "lines": 1,
        "size": 22
    }
    
    response = client.get(
        f"/api/repositories/{repo_id}/files/content?path=src/main.ts",
        headers=auth_headers
    )
    
    assert response.status_code == 200
    data = response.json()
    assert data["path"] == "src/main.ts"
    assert data["content"] == "console.log('Hello');"
