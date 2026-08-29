from __future__ import annotations

import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import app.db as db
from app import create_app
from app.db import Base
from app.util.links import permalink


@pytest.fixture()
def client(tmp_path):
    application = create_app({"DATABASE_URL": f"sqlite:///{tmp_path / 'pulse-test.db'}"})
    Base.metadata.create_all(db.engine)

    with application.test_client() as test_client:
        yield test_client

    db.SessionLocal.remove()
    Base.metadata.drop_all(db.engine)


def create_user(client, username="ada"):
    response = client.post("/api/users", json={"username": username})
    assert response.status_code == 201
    return response.get_json()


def create_post(client, author_id, text="Hello from Pulse"):
    response = client.post("/api/posts", json={"author_id": author_id, "text": text})
    assert response.status_code == 201
    return response.get_json()


def create_comment(client, post_id, author_id, body="First reply"):
    response = client.post(
        f"/api/posts/{post_id}/comments",
        json={"author_id": author_id, "body": body},
    )
    assert response.status_code == 201
    return response.get_json()


def test_health(client):
    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.get_json() == {"status": "ok"}


def test_create_and_list_user(client):
    user = create_user(client, "grace")

    response = client.get("/api/users")

    assert response.status_code == 200
    assert response.get_json()[0]["username"] == user["username"]


def test_duplicate_username_returns_conflict(client):
    create_user(client, "ada")

    response = client.post("/api/users", json={"username": "ada"})

    assert response.status_code == 409


def test_create_and_list_post(client):
    user = create_user(client, "linus")
    post = create_post(client, user["id"], "Dependency checks are useful")

    response = client.get("/api/posts")
    posts = response.get_json()

    assert response.status_code == 200
    assert posts[0]["id"] == post["id"]
    assert posts[0]["author_username"] == "linus"
    assert posts[0]["comment_count"] == 0
    assert posts[0]["permalink"] == "/p/1/dependency-checks-are-useful"


def test_posts_are_newest_first(client):
    user = create_user(client)
    older = create_post(client, user["id"], "Older post")
    newer = create_post(client, user["id"], "Newer post")

    response = client.get("/api/posts")

    assert [post["id"] for post in response.get_json()] == [newer["id"], older["id"]]


def test_create_and_list_comment(client):
    user = create_user(client)
    post = create_post(client, user["id"])
    comment = create_comment(client, post["id"], user["id"], "Looks good")

    response = client.get(f"/api/posts/{post['id']}/comments")
    comments = response.get_json()

    assert response.status_code == 200
    assert comments[0]["id"] == comment["id"]
    assert comments[0]["author_username"] == "ada"


def test_comment_body_round_trips(client):
    user = create_user(client)
    post = create_post(client, user["id"])
    create_comment(client, post["id"], user["id"], "The body field must survive.")

    response = client.get(f"/api/posts/{post['id']}/comments")

    assert response.get_json()[0]["body"] == "The body field must survive."


def test_post_comment_count_updates(client):
    user = create_user(client)
    post = create_post(client, user["id"])
    create_comment(client, post["id"], user["id"])

    response = client.get("/api/posts")

    assert response.get_json()[0]["comment_count"] == 1


def test_permalink_helper_import_and_output():
    assert permalink(42, "Hello, Pulse App!") == "/p/42/hello-pulse-app"
