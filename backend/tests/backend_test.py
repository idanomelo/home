"""Regression tests for IDGraph auth, RBAC, Clientes and Pedidos APIs."""
import os
import re
import time
from pathlib import Path

import pytest
import requests
from dotenv import dotenv_values
from pymongo import MongoClient


frontend_env = dotenv_values("/app/frontend/.env")
BASE_URL = (os.environ.get("REACT_APP_BACKEND_URL") or frontend_env.get("REACT_APP_BACKEND_URL", "")).rstrip("/")
if not BASE_URL:
    raise RuntimeError("REACT_APP_BACKEND_URL is missing")

CREDS_PATH = Path("/app/memory/test_credentials.md")
CREDENTIALS = CREDS_PATH.read_text(encoding="utf-8") if CREDS_PATH.exists() else ""
EMAIL_MATCH = re.search(r"(?im)^- Email:\s*`([^`]+)`", CREDENTIALS)
PASSWORD_MATCH = re.search(r"(?im)^- Password:\s*`([^`]+)`", CREDENTIALS)
if not EMAIL_MATCH or not PASSWORD_MATCH:
    pytest.skip("Admin credentials missing from /app/memory/test_credentials.md", allow_module_level=True)
ADMIN_EMAIL = EMAIL_MATCH.group(1)
ADMIN_PASSWORD = PASSWORD_MATCH.group(1)
ADMIN_USERNAME = ADMIN_EMAIL.split("@")[0] if ADMIN_EMAIL == "admin@idgraph.com" else "admin"
RUN_ID = str(int(time.time()))


@pytest.fixture(scope="session")
def api_client():
    # Use stateless requests so an auth cookie from one identity cannot override a
    # deliberately supplied Bearer token for another identity.
    return requests


@pytest.fixture(scope="session")
def admin_auth(api_client):
    response = api_client.post(
        f"{BASE_URL}/api/auth/login",
        json={"identifier": "admin", "password": ADMIN_PASSWORD},
        timeout=20,
    )
    if response.status_code != 200:
        pytest.fail(f"Admin authentication failed: {response.status_code} {response.text[:300]}")
    data = response.json()
    token = data.get("token")
    if not token:
        pytest.fail("Admin login response omitted token")
    return {"token": token, "headers": {"Authorization": f"Bearer {token}"}, "user": data}


@pytest.fixture(scope="session")
def cleanup_users(api_client, admin_auth):
    created_ids = []
    yield created_ids
    for user_id in created_ids:
        api_client.delete(f"{BASE_URL}/api/users/{user_id}", headers=admin_auth["headers"], timeout=20)


class TestAuthentication:
    def test_admin_login_by_username_returns_admin_jwt_and_cookie(self, api_client):
        response = api_client.post(
            f"{BASE_URL}/api/auth/login",
            json={"identifier": "admin", "password": ADMIN_PASSWORD},
            timeout=20,
        )
        assert response.status_code == 200, response.text
        data = response.json()
        assert data["email"] == "admin@idgraph.com"
        assert data["username"] == "admin"
        assert data["role"] == "admin"
        assert isinstance(data["token"], str) and len(data["token"].split(".")) == 3
        cookie = response.headers.get("Set-Cookie", "")
        assert "access_token=" in cookie
        assert "HttpOnly" in cookie
        assert "Secure" in cookie
        assert "samesite=none" in cookie.lower()

    def test_admin_login_by_email_also_works(self, api_client):
        response = api_client.post(
            f"{BASE_URL}/api/auth/login",
            json={"identifier": "admin@idgraph.com", "password": ADMIN_PASSWORD},
            timeout=20,
        )
        assert response.status_code == 200, response.text
        data = response.json()
        assert data["email"] == "admin@idgraph.com"
        assert data["role"] == "admin"
        assert isinstance(data["token"], str) and data["token"]

    def test_register_without_email_generates_local_email_and_token(self, api_client, cleanup_users):
        username = f"qa_reg_{RUN_ID}"
        response = api_client.post(
            f"{BASE_URL}/api/auth/register",
            json={"name": "TEST QA Register", "username": username, "password": "test1234"},
            timeout=20,
        )
        assert response.status_code == 200, response.text
        data = response.json()
        cleanup_users.append(data["id"])
        assert data["username"] == username
        assert data["email"] == f"{username}@local.idgraph"
        assert data["name"] == "TEST QA Register"
        assert data["role"] == "user"
        assert isinstance(data["token"], str) and len(data["token"].split(".")) == 3

        me = api_client.get(
            f"{BASE_URL}/api/auth/me",
            headers={"Authorization": f"Bearer {data['token']}"},
            timeout=20,
        )
        assert me.status_code == 200, me.text
        assert me.json()["id"] == data["id"]

        duplicate = api_client.post(
            f"{BASE_URL}/api/auth/register",
            json={"name": "TEST Duplicate", "username": username, "password": "test1234"},
            timeout=20,
        )
        assert duplicate.status_code == 400, duplicate.text
        assert "cadastrado" in duplicate.json()["detail"].lower()

    @pytest.mark.parametrize(
        "payload",
        [
            {"name": "TEST Short Username", "username": f"q{RUN_ID[-1]}", "password": "valid123"},
            {"name": "TEST Short Password", "username": f"qa_short_{RUN_ID}", "password": "123"},
        ],
        ids=["username_under_3", "password_under_4"],
    )
    def test_register_rejects_too_short_credentials(self, api_client, admin_auth, cleanup_users, payload):
        response = api_client.post(f"{BASE_URL}/api/auth/register", json=payload, timeout=20)
        if response.status_code == 200:
            cleanup_users.append(response.json()["id"])
        assert response.status_code == 400, f"Weak credentials were accepted: {response.status_code} {response.text}"
        assert "curt" in response.json()["detail"].lower() or "mínimo" in response.json()["detail"].lower()

    def test_cors_uses_explicit_origin_and_rejects_untrusted_origin(self, api_client):
        trusted = api_client.options(
            f"{BASE_URL}/api/auth/login",
            headers={
                "Origin": BASE_URL,
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "content-type",
            },
            timeout=20,
        )
        assert trusted.status_code in (200, 204), trusted.text
        assert trusted.headers.get("Access-Control-Allow-Origin") == BASE_URL
        assert trusted.headers.get("Access-Control-Allow-Credentials") == "true"

        untrusted = api_client.options(
            f"{BASE_URL}/api/auth/login",
            headers={"Origin": "https://evil.example", "Access-Control-Request-Method": "POST"},
            timeout=20,
        )
        assert untrusted.headers.get("Access-Control-Allow-Origin") not in {"*", "https://evil.example"}


class TestIntegrationAndRBAC:
    def test_new_jwt_accesses_clientes_and_pedidos(self, api_client, cleanup_users):
        username = f"qa_access_{RUN_ID}"
        registered = api_client.post(
            f"{BASE_URL}/api/auth/register",
            json={"name": "TEST API Access", "username": username, "password": "access123"},
            timeout=20,
        )
        assert registered.status_code == 200, registered.text
        user = registered.json()
        cleanup_users.append(user["id"])
        headers = {"Authorization": f"Bearer {user['token']}"}
        for path in ("/api/clientes", "/api/pedidos"):
            response = api_client.get(f"{BASE_URL}{path}", headers=headers, timeout=20)
            assert response.status_code == 200, f"{path}: {response.text}"
            assert isinstance(response.json(), list)

    def test_operator_cannot_access_admin_apis_and_delete_requires_confirmation(
        self, api_client, admin_auth, cleanup_users
    ):
        username = f"qa_rbac_{RUN_ID}"
        registered = api_client.post(
            f"{BASE_URL}/api/auth/register",
            json={"name": "TEST RBAC Operator", "username": username, "password": "operator123"},
            timeout=20,
        )
        assert registered.status_code == 200, registered.text
        user = registered.json()
        cleanup_users.append(user["id"])
        op_headers = {"Authorization": f"Bearer {user['token']}"}

        for path in ("/api/financeiro", "/api/users", "/api/audit-logs"):
            response = api_client.get(f"{BASE_URL}{path}", headers=op_headers, timeout=20)
            assert response.status_code == 403, f"{path}: {response.status_code} {response.text}"
            assert "administrador" in response.json()["detail"].lower()

        created = api_client.post(
            f"{BASE_URL}/api/clientes",
            headers=op_headers,
            json={"nome": f"TEST_RBAC_CLIENT_{RUN_ID}"},
            timeout=20,
        )
        assert created.status_code == 200, created.text
        cliente = created.json()
        denied = api_client.delete(
            f"{BASE_URL}/api/clientes/{cliente['id']}", headers=op_headers, timeout=20
        )
        assert denied.status_code == 403, denied.text
        assert denied.json()["detail"] == "admin_confirmation_required"

        cleanup = api_client.delete(
            f"{BASE_URL}/api/clientes/{cliente['id']}", headers=admin_auth["headers"], timeout=20
        )
        assert cleanup.status_code == 200, cleanup.text
        assert cleanup.json() == {"ok": True}

    def test_admin_confirmation_lockout_after_five_failures_and_unlock(
        self, api_client, admin_auth, cleanup_users
    ):
        username = f"qa_lock_{RUN_ID}"
        password = "operator123"
        registered = api_client.post(
            f"{BASE_URL}/api/auth/register",
            json={"name": "TEST Lockout", "username": username, "password": password},
            timeout=20,
        )
        assert registered.status_code == 200, registered.text
        user = registered.json()
        cleanup_users.append(user["id"])
        op_headers = {"Authorization": f"Bearer {user['token']}"}

        statuses = []
        for _ in range(5):
            failed = api_client.post(
                f"{BASE_URL}/api/auth/verify-admin",
                headers=op_headers,
                json={"password": "definitely-wrong"},
                timeout=20,
            )
            statuses.append(failed.status_code)
        assert statuses == [401, 401, 401, 401, 423]

        locked_login = api_client.post(
            f"{BASE_URL}/api/auth/login",
            json={"identifier": username, "password": password},
            timeout=20,
        )
        assert locked_login.status_code == 423, locked_login.text

        unlocked = api_client.post(
            f"{BASE_URL}/api/users/{user['id']}/unlock",
            headers=admin_auth["headers"],
            timeout=20,
        )
        assert unlocked.status_code == 200, unlocked.text
        retry = api_client.post(
            f"{BASE_URL}/api/auth/login",
            json={"identifier": username, "password": password},
            timeout=20,
        )
        assert retry.status_code == 200, retry.text
        assert retry.json()["username"] == username


class TestPrintAndReportSeed:
    def test_create_client_and_order_seed_for_frontend(self, api_client, admin_auth):
        client_name = f"TEST_QA_PRINT_CLIENT_{RUN_ID}"
        created_client = api_client.post(
            f"{BASE_URL}/api/clientes",
            headers=admin_auth["headers"],
            json={
                "nome": client_name,
                "email": "qa-print@example.test",
                "telefone": "11999990000",
                "documento": "TEST-DOC",
                "endereco": "Rua QA, 123",
                "cidade": "São Paulo",
            },
            timeout=20,
        )
        assert created_client.status_code == 200, created_client.text
        client = created_client.json()
        assert client["nome"] == client_name

        created_order = api_client.post(
            f"{BASE_URL}/api/pedidos",
            headers=admin_auth["headers"],
            json={
                "cliente_id": client["id"],
                "itens": [{"descricao": "TEST Banner CMYK", "quantidade": 2, "valor_unitario": 75.5}],
                "desconto": 1,
                "prazo_entrega": "2026-07-31",
                "observacoes": "TEST ordem criada para validar impressão",
            },
            timeout=20,
        )
        assert created_order.status_code == 200, created_order.text
        order = created_order.json()
        assert order["cliente_id"] == client["id"]
        assert order["cliente_nome"] == client_name
        assert order["subtotal"] == 151.0
        assert order["total"] == 150.0
        assert order["itens"][0]["descricao"] == "TEST Banner CMYK"

        persisted = api_client.get(f"{BASE_URL}/api/pedidos", headers=admin_auth["headers"], timeout=20)
        assert persisted.status_code == 200, persisted.text
        fetched = next((p for p in persisted.json() if p["id"] == order["id"]), None)
        assert fetched is not None
        assert fetched["total"] == 150.0

        seed_path = Path("/app/test_reports/frontend_seed.env")
        seed_path.write_text(
            f"QA_CLIENT_ID={client['id']}\nQA_CLIENT_NAME={client_name}\nQA_ORDER_ID={order['id']}\nQA_ORDER_NUMBER={order['numero']}\n",
            encoding="utf-8",
        )
