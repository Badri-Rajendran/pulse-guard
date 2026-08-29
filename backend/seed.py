from __future__ import annotations

from app import create_app
from app.db import get_session
from app.models import Comment, Post, User


USERS = ["ada", "grace", "linus"]

POSTS = [
    ("ada", "Shipping the first Pulse backend endpoints today."),
    ("grace", "Migrations are calmer when they are small and reviewed."),
    ("linus", "A dependency bump should prove the app still boots."),
    ("ada", "SQLite is enough for the demo path we need."),
    ("grace", "Readable tests make the agent verdict easier to trust."),
]

COMMENTS = [
    ("grace", "Shipping the first Pulse backend endpoints today.", "Nice, the API shape is easy to follow."),
    ("linus", "Shipping the first Pulse backend endpoints today.", "Health checks should keep this honest."),
    ("ada", "Migrations are calmer when they are small and reviewed.", "Agreed, one revision is enough here."),
    ("linus", "Migrations are calmer when they are small and reviewed.", "Batch mode keeps SQLite changes realistic."),
    ("ada", "A dependency bump should prove the app still boots.", "The permalink import gives the deps lane something real."),
    ("grace", "A dependency bump should prove the app still boots.", "Tests should catch that quickly."),
    ("linus", "SQLite is enough for the demo path we need.", "No external service makes the demo less fragile."),
    ("ada", "Readable tests make the agent verdict easier to trust.", "The comments body field is the key assertion."),
]


def main() -> None:
    create_app()
    session = get_session()

    users_by_name = {}
    for username in USERS:
        user = session.query(User).filter_by(username=username).one_or_none()
        if user is None:
            user = User(username=username)
            session.add(user)
            session.flush()
        users_by_name[username] = user

    posts_by_text = {}
    for username, text in POSTS:
        post = session.query(Post).filter_by(text=text).one_or_none()
        if post is None:
            post = Post(author_id=users_by_name[username].id, text=text)
            session.add(post)
            session.flush()
        posts_by_text[text] = post

    for username, post_text, body in COMMENTS:
        exists = (
            session.query(Comment)
            .filter_by(
                post_id=posts_by_text[post_text].id,
                author_id=users_by_name[username].id,
                body=body,
            )
            .one_or_none()
        )
        if exists is None:
            session.add(
                Comment(
                    post_id=posts_by_text[post_text].id,
                    author_id=users_by_name[username].id,
                    body=body,
                )
            )

    session.commit()
    print("Seeded 3 users, 5 posts, 8 comments.")


if __name__ == "__main__":
    main()
