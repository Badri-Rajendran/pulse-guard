from werkzeug.urls import url_quote


def permalink(post_id, title):
    words = "".join(ch.lower() if ch.isalnum() else "-" for ch in title).split("-")
    slug = "-".join(word for word in words if word) or "post"
    return f"/p/{post_id}/{url_quote(slug)}"
