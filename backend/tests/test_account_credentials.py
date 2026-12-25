from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.bootstrap import bootstrap_defaults
from app.models import AuditEvent, User
from app.security import hash_password, verify_password


async def login(client, email="admin@fde.local", password="fde-dev-admin"):
    response = await client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert response.status_code == 200, response.text
    return {"Authorization": "Bearer " + response.json()["token"]}


async def test_credentials_change_invalidates_sessions_and_survives_bootstrap(
    client: AsyncClient, db_session: AsyncSession,
) -> None:
    factory = async_sessionmaker(db_session.bind, expire_on_commit=False)
    await bootstrap_defaults(factory)
    headers = await login(client)
    other_session = await login(client)
    response = await client.put("/api/v1/auth/me/credentials", headers=headers, json={
        "email": "NEW@Example.com", "current_password": "fde-dev-admin", "new_password": "new-test-password",
    })
    assert response.status_code == 204
    assert (await client.get("/api/v1/auth/me", headers=headers)).status_code == 401
    assert (await client.get("/api/v1/auth/me", headers=other_session)).status_code == 401
    await bootstrap_defaults(factory)
    assert await db_session.scalar(select(User).where(User.email == "admin@fde.local")) is None
    rejected = await client.post("/api/v1/auth/login", json={"email": "admin@fde.local", "password": "fde-dev-admin"})
    assert rejected.status_code == 401
    await login(client, "new@example.com", "new-test-password")
    user = await db_session.scalar(select(User).where(User.email == "new@example.com"))
    assert verify_password("new-test-password", user.password_hash)
    audit = await db_session.scalar(select(AuditEvent).where(AuditEvent.action == "account.credentials_updated"))
    assert audit.detail == {"email_changed": True, "password_changed": True}


async def test_credentials_reject_wrong_password_duplicate_email_and_demo(
    client: AsyncClient, db_session: AsyncSession,
) -> None:
    await bootstrap_defaults(async_sessionmaker(db_session.bind, expire_on_commit=False))
    db_session.add(User(email="taken@example.com", display_name="Other", password_hash=hash_password("other-password")))
    await db_session.commit()
    headers = await login(client)
    path = "/api/v1/auth/me/credentials"
    body = {"email": "taken@example.com", "current_password": "wrong-password", "new_password": "new-test-password"}
    assert (await client.put(path, headers=headers, json=body)).status_code == 400
    body["current_password"] = "fde-dev-admin"
    assert (await client.put(path, headers=headers, json=body)).status_code == 409
    assert (await client.put(path, headers={"X-Demo-Role": "admin"}, json=body)).status_code == 403
    body["email"] = "valid@example.com"
    body["new_password"] = "short"
    result = await client.put(path, headers=headers, json=body)
    assert result.status_code == 400 and "short" not in result.text
    assert (await client.get("/api/v1/auth/me", headers=headers)).status_code == 200


async def test_email_only_change_preserves_password(client: AsyncClient, db_session: AsyncSession) -> None:
    await bootstrap_defaults(async_sessionmaker(db_session.bind, expire_on_commit=False))
    headers = await login(client)
    response = await client.put("/api/v1/auth/me/credentials", headers=headers,
        json={"email": "renamed@example.com", "current_password": "fde-dev-admin"})
    assert response.status_code == 204
    await login(client, "renamed@example.com")
