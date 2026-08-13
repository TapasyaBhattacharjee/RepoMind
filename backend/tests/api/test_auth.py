def test_register_user(client):
    """Test user registration."""
    response = client.post(
        "/api/auth/register",
        json={
            "email": "test@example.com",
            "username": "testuser",
            "password": "securepassword123"
        }
    )
    assert response.status_code == 201
    data = response.json()
    assert "token" in data
    assert data["user"]["email"] == "test@example.com"
    assert data["user"]["username"] == "testuser"
    assert "id" in data["user"]


def test_register_duplicate_user(client):
    """Test registering a user that already exists."""
    # First create
    client.post(
        "/api/auth/register",
        json={
            "email": "dup@example.com",
            "username": "dupuser",
            "password": "securepassword123"
        }
    )
    # Then duplicate
    response = client.post(
        "/api/auth/register",
        json={
            "email": "dup@example.com",
            "username": "dupuser2",
            "password": "securepassword123"
        }
    )
    assert response.status_code == 400
    assert response.json()["error"]["code"] == "validation_error"


def test_login_success(client):
    """Test successful login."""
    # First create
    client.post(
        "/api/auth/register",
        json={
            "email": "login@example.com",
            "username": "loginuser",
            "password": "securepassword123"
        }
    )
    # Then login
    response = client.post(
        "/api/auth/login",
        json={
            "email": "login@example.com",
            "password": "securepassword123"
        }
    )
    assert response.status_code == 200
    data = response.json()
    assert "token" in data
    assert data["user"]["email"] == "login@example.com"


def test_login_failure(client):
    """Test login with wrong password."""
    # First create
    client.post(
        "/api/auth/register",
        json={
            "email": "fail@example.com",
            "username": "failuser",
            "password": "securepassword123"
        }
    )
    # Then login
    response = client.post(
        "/api/auth/login",
        json={
            "email": "fail@example.com",
            "password": "wrongpassword"
        }
    )
    assert response.status_code == 401


def test_get_me(client):
    """Test getting current user profile."""
    # First create and login
    register_response = client.post(
        "/api/auth/register",
        json={
            "email": "me@example.com",
            "username": "meuser",
            "password": "securepassword123"
        }
    )
    token = register_response.json()["token"]

    # Get profile
    response = client.get(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {token}"}
    )
    assert response.status_code == 200
    assert response.json()["email"] == "me@example.com"


def test_get_me_unauthorized(client):
    """Test getting profile without token."""
    response = client.get("/api/auth/me")
    assert response.status_code == 403  # HTTPBearer returns 403 when no auth header is present
