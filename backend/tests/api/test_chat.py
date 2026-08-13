import pytest
from unittest.mock import patch

@pytest.fixture
def auth_headers(client):
    res = client.post(
        "/api/auth/register",
        json={
            "email": "chat_tester@example.com",
            "username": "chat_tester",
            "password": "securepassword123"
        }
    )
    token = res.json()["token"]
    return {"Authorization": f"Bearer {token}"}

@patch("repomind.api.chat.LLMService")
@patch("repomind.api.chat.semantic_search")
def test_chat_endpoint(mock_search, mock_llm, client, auth_headers):
    # Mock search response
    from repomind.schemas.search import SearchResponse
    from repomind.schemas.chat import Citation
    import uuid
    
    mock_search.return_value = SearchResponse(
        results=[],
        time_ms=10
    )
    
    # Mock LLM response
    mock_instance = mock_llm.return_value
    mock_instance.generate_chat_response.return_value = ("Hello world", [Citation(file_path="src/main.ts")])
    
    res = client.post(
        "/api/repositories",
        headers=auth_headers,
        json={"url": "https://github.com/example/repo"}
    )
    repo_id = res.json()["id"]
    
    response = client.post(
        f"/api/repositories/{repo_id}/chat",
        headers=auth_headers,
        json={"query": "How does it work?"}
    )
    
    assert response.status_code == 200
    data = response.json()
    assert data["answer"] == "Hello world"
    assert len(data["citations"]) == 1
    assert data["citations"][0]["file_path"] == "src/main.ts"
