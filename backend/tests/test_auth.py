from app.infrastructure.auth.fake_sso import TEST_USERS, issue_token


def auth(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def test_no_token_returns_401(client):
    assert client.get("/me").status_code == 401


def test_garbage_token_returns_401(client):
    assert client.get("/me", headers=auth("not-a-jwt")).status_code == 401


def test_expired_token_returns_401(client):
    token = issue_token(TEST_USERS["student"], "student", expires_in=-10)
    assert client.get("/me", headers=auth(token)).status_code == 401


def test_valid_token_returns_current_user(client):
    token = issue_token(TEST_USERS["desk_admin"], "desk_admin")
    response = client.get("/me", headers=auth(token))
    assert response.status_code == 200
    assert response.json()["campus_id"] == TEST_USERS["desk_admin"]
    assert response.json()["role"] == "desk_admin"


def test_first_login_creates_user_once(client):
    token = issue_token(TEST_USERS["student"], "student")
    first = client.get("/me", headers=auth(token)).json()
    second = client.get("/me", headers=auth(token)).json()
    assert first["id"] == second["id"]


def test_dev_sso_issues_token_that_works(client):
    token = client.post("/dev-sso/token", params={"role": "sys_admin"}).json()["access_token"]
    response = client.get("/me", headers=auth(token))
    assert response.json()["role"] == "sys_admin"


def test_register_and_login_with_password(client):
    body = {"email": "240107064@sdu.edu.kz", "password": "correct-horse"}
    registered = client.post("/auth/register", json=body)
    assert registered.status_code == 200
    assert "correct-horse" not in registered.text
    me = client.get("/me", headers=auth(registered.json()["access_token"])).json()
    assert me["campus_id"] == "240107064"
    assert me["email"] == "240107064@sdu.edu.kz"
    assert me["role"] == "student"

    assert client.post("/auth/register", json=body).status_code == 409
    wrong = client.post("/auth/login", json={**body, "password": "wrong-password"})
    assert wrong.status_code == 401

    logged_in = client.post("/auth/login", json=body)
    assert logged_in.status_code == 200
    again = client.get("/me", headers=auth(logged_in.json()["access_token"])).json()
    assert again["id"] == me["id"]


def test_staff_email_keeps_its_role(client):
    response = client.post(
        "/auth/register",
        json={"email": "Admin001@SDU.EDU.KZ", "password": "admin-pass-1"},
    )
    assert response.status_code == 200
    me = client.get("/me", headers=auth(response.json()["access_token"])).json()
    assert me["role"] == "sys_admin"
    assert me["campus_id"] == "admin001"
    assert me["email"] == "admin001@sdu.edu.kz"


def test_passwordless_account_can_set_a_password(client):
    token = client.post("/dev-sso/token", params={"role": "desk_admin"}).json()["access_token"]
    created = client.get("/me", headers=auth(token)).json()
    response = client.post(
        "/auth/register",
        json={"email": "desk001@sdu.edu.kz", "password": "desk-password"},
    )
    assert response.status_code == 200
    me = client.get("/me", headers=auth(response.json()["access_token"])).json()
    assert me["id"] == created["id"]
    assert me["role"] == "desk_admin"


def test_non_campus_email_cannot_register(client):
    response = client.post(
        "/auth/register",
        json={"email": "person@gmail.com", "password": "long-enough"},
    )
    assert response.status_code == 400


def test_short_password_is_rejected(client):
    response = client.post(
        "/auth/register",
        json={"email": "240107065@sdu.edu.kz", "password": "short"},
    )
    assert response.status_code == 400
