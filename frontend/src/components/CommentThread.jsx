import { useEffect, useState } from 'react';
import { createComment, getComments } from '../api.js';

function getAuthorName(comment) {
  return comment.author?.username || comment.author_username || comment.username || 'unknown';
}

function formatDate(value) {
  if (!value) {
    return '';
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '';
  }

  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  }).format(date);
}

export default function CommentThread({ postId, commentCount, users, selectedUserId, onCommentCreated }) {
  const [open, setOpen] = useState(false);
  const [comments, setComments] = useState([]);
  const [body, setBody] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function loadComments() {
    setLoading(true);
    setError('');

    try {
      const nextComments = await getComments(postId);
      setComments(Array.isArray(nextComments) ? nextComments : []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const trimmedBody = body.trim();

    if (!trimmedBody) {
      setError('Write a comment before sending.');
      return;
    }

    if (!selectedUserId) {
      setError('Choose a user before commenting.');
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      await createComment(postId, { authorId: selectedUserId, body: trimmedBody });
      setBody('');
      await loadComments();
      await onCommentCreated();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  useEffect(() => {
    if (open) {
      loadComments();
    }
  }, [open, postId]);

  return (
    <section className="comments" aria-label={`Comments for post ${postId}`}>
      <button className="thread-toggle" type="button" onClick={() => setOpen((current) => !current)}>
        {open ? 'Hide comments' : `Show comments (${commentCount})`}
      </button>

      {open ? (
        <div className="thread-body">
          {loading ? <p className="muted">Loading comments...</p> : null}
          {error ? <p className="form-error">{error}</p> : null}

          {!loading && comments.length === 0 ? <p className="muted">No comments yet.</p> : null}

          <ul className="comment-list">
            {comments.map((comment) => (
              <li className="comment-item" key={comment.id}>
                <p className="comment-meta">
                  <strong>@{getAuthorName(comment)}</strong>
                  <span>{formatDate(comment.created_at)}</span>
                </p>
                <p>{comment.body}</p>
              </li>
            ))}
          </ul>

          <form className="comment-form" onSubmit={handleSubmit}>
            <label className="sr-only" htmlFor={`comment-${postId}`}>
              Add comment
            </label>
            <textarea
              id={`comment-${postId}`}
              value={body}
              onChange={(event) => setBody(event.target.value)}
              placeholder={users.length ? 'Add a comment...' : 'Create a user to comment'}
              maxLength={220}
              disabled={!selectedUserId || submitting}
            />
            <button className="secondary-button" type="submit" disabled={!selectedUserId || submitting}>
              {submitting ? 'Sending...' : 'Comment'}
            </button>
          </form>
        </div>
      ) : null}
    </section>
  );
}
