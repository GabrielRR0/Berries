from app.common.security.middleware import MAX_BODY_BYTES


def test_rejects_a_large_body_without_a_declared_size(client):
    def chunks():
        for _ in range(MAX_BODY_BYTES // 1_000_000 + 2):
            yield b"x" * 1_000_000

    response = client.post("/api/auth/login", content=chunks())

    assert response.status_code == 413


def test_rejects_an_invalid_declared_size(client):
    response = client.post("/api/auth/login", content=b"{}", headers={"content-length": "abc"})

    assert response.status_code == 413
