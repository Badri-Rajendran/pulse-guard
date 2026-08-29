import CommentThread from './CommentThread.jsx';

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

function getAuthorName(post) {
  return post.author?.username || post.author_username || post.username || 'unknown';
}

function getCommentCount(post) {
  return post.comment_count ?? post.comments_count ?? post.comments?.length ?? 0;
}

export default function PostList({ posts, users, selectedUserId, onCommentCreated }) {
  if (!posts.length) {
    return (
      <div className="empty-state">
        <h2>No posts yet</h2>
        <p>Seed the backend or write the first update to populate the feed.</p>
      </div>
    );
  }

  return (
    <div className="post-list">
      {posts.map((post) => (
        <article className="post-card" key={post.id}>
          <header className="post-header">
            <div>
              <h2>@{getAuthorName(post)}</h2>
              <p className="muted">{formatDate(post.created_at)}</p>
            </div>
            {post.permalink ? (
              <a className="permalink" href={post.permalink}>
                Permalink
              </a>
            ) : null}
          </header>
          <p className="post-text">{post.text}</p>
          <CommentThread
            postId={post.id}
            commentCount={getCommentCount(post)}
            users={users}
            selectedUserId={selectedUserId}
            onCommentCreated={onCommentCreated}
          />
        </article>
      ))}
    </div>
  );
}
