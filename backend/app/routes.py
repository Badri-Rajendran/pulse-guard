from __future__ import annotations

from flask import Blueprint, jsonify, request
from sqlalchemy import desc, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import joinedload

from app.db import get_session
from app.models import Comment, Post, User
from app.util.links import permalink

api = Blueprint("api", __name__, url_prefix="/api")


def _iso(value):
    return value.isoformat() if value else None


def _json_body():
    return request.get_json(silent=True) or {}


def _error(message: str, status: int):
    return jsonify({"error": message}), status


@api.get("/health")
def health():
    return jsonify({"status": "ok"})


@api.get("/users")
def list_users():
    session = get_session()
    users = session.scalars(select(User).order_by(User.id)).all()
    return jsonify(
        [
            {
                "id": user.id,
                "username": user.username,
                "created_at": _iso(user.created_at),
            }
            for user in users
        ]
    )


@api.post("/users")
def create_user():
    payload = _json_body()
    username = (payload.get("username") or "").strip()
    if not username:
        return _error("username is required", 400)

    session = get_session()
    user = User(username=username)
    session.add(user)
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        return _error("username already exists", 409)
    session.refresh(user)

    return (
        jsonify({"id": user.id, "username": user.username, "created_at": _iso(user.created_at)}),
        201,
    )


@api.get("/posts")
def list_posts():
    session = get_session()
    comment_counts = (
        select(Comment.post_id, func.count(Comment.id).label("comment_count"))
        .group_by(Comment.post_id)
        .subquery()
    )
    rows = session.execute(
        select(Post, func.coalesce(comment_counts.c.comment_count, 0))
        .outerjoin(comment_counts, Post.id == comment_counts.c.post_id)
        .options(joinedload(Post.author))
        .order_by(desc(Post.created_at), desc(Post.id))
    ).all()

    return jsonify(
        [
            {
                "id": post.id,
                "author_id": post.author_id,
                "author_username": post.author.username,
                "text": post.text,
                "created_at": _iso(post.created_at),
                "comment_count": comment_count,
                "permalink": permalink(post.id, post.text),
            }
            for post, comment_count in rows
        ]
    )


@api.post("/posts")
def create_post():
    payload = _json_body()
    author_id = payload.get("author_id")
    text = (payload.get("text") or "").strip()
    if not author_id:
        return _error("author_id is required", 400)
    if not text:
        return _error("text is required", 400)

    session = get_session()
    if session.get(User, author_id) is None:
        return _error("author not found", 404)

    post = Post(author_id=author_id, text=text)
    session.add(post)
    session.commit()
    session.refresh(post)

    return (
        jsonify(
            {
                "id": post.id,
                "author_id": post.author_id,
                "text": post.text,
                "created_at": _iso(post.created_at),
            }
        ),
        201,
    )


@api.get("/posts/<int:post_id>/comments")
def list_comments(post_id: int):
    session = get_session()
    if session.get(Post, post_id) is None:
        return _error("post not found", 404)

    rows = session.execute(
        select(
            Comment.id,
            Comment.post_id,
            Comment.author_id,
            User.username,
            Comment.body,
            Comment.created_at,
        )
        .join(User, User.id == Comment.author_id)
        .where(Comment.post_id == post_id)
        .order_by(Comment.id)
    ).all()

    return jsonify(
        [
            {
                "id": comment_id,
                "post_id": row_post_id,
                "author_id": author_id,
                "author_username": username,
                "body": body,
                "created_at": _iso(created_at),
            }
            for comment_id, row_post_id, author_id, username, body, created_at in rows
        ]
    )


@api.post("/posts/<int:post_id>/comments")
def create_comment(post_id: int):
    payload = _json_body()
    author_id = payload.get("author_id")
    body = (payload.get("body") or "").strip()
    if not author_id:
        return _error("author_id is required", 400)
    if not body:
        return _error("body is required", 400)

    session = get_session()
    if session.get(Post, post_id) is None:
        return _error("post not found", 404)
    if session.get(User, author_id) is None:
        return _error("author not found", 404)

    comment = Comment(post_id=post_id, author_id=author_id, body=body)
    session.add(comment)
    session.commit()
    session.refresh(comment)
    return (
        jsonify(
            {
                "id": comment.id,
                "post_id": comment.post_id,
                "author_id": comment.author_id,
                "body": comment.body,
                "created_at": _iso(comment.created_at),
            }
        ),
        201,
    )
