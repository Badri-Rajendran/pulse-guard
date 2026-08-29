import { useState } from 'react';
import { createPost } from '../api.js';

export default function PostComposer({ disabled, selectedUser, selectedUserId, onPostCreated }) {
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    const trimmedText = text.trim();

    if (!trimmedText) {
      setError('Write something before posting.');
      return;
    }

    if (!selectedUserId) {
      setError('Choose a user before posting.');
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      await createPost({ authorId: selectedUserId, text: trimmedText });
      setText('');
      await onPostCreated();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="composer" onSubmit={handleSubmit}>
      <div className="composer-header">
        <div>
          <p className="eyebrow">New post</p>
          <h2>{selectedUser ? `@${selectedUser.username}` : 'Choose a user'}</h2>
        </div>
        <span className="character-count">{text.length}/280</span>
      </div>

      <label className="sr-only" htmlFor="post-text">
        Post text
      </label>
      <textarea
        id="post-text"
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Share a short update..."
        maxLength={280}
        disabled={disabled || submitting}
      />

      {error ? <p className="form-error">{error}</p> : null}

      <div className="composer-actions">
        <button className="primary-button" type="submit" disabled={disabled || submitting}>
          {submitting ? 'Posting...' : 'Post update'}
        </button>
      </div>
    </form>
  );
}
