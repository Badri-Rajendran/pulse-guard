const API_BASE = '/api';

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers
    },
    ...options
  });

  let payload = null;
  const text = await response.text();

  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = { message: text };
    }
  }

  if (!response.ok) {
    const message = payload?.error || payload?.message || `Request failed with status ${response.status}`;
    throw new Error(message);
  }

  return payload;
}

export function getUsers() {
  return request('/users');
}

export function createUser(username) {
  return request('/users', {
    method: 'POST',
    body: JSON.stringify({ username })
  });
}

export function getPosts() {
  return request('/posts');
}

export function createPost({ authorId, text }) {
  return request('/posts', {
    method: 'POST',
    body: JSON.stringify({
      author_id: Number(authorId),
      text
    })
  });
}

export function getComments(postId) {
  return request(`/posts/${postId}/comments`);
}

export function createComment(postId, { authorId, body }) {
  return request(`/posts/${postId}/comments`, {
    method: 'POST',
    body: JSON.stringify({
      author_id: Number(authorId),
      body
    })
  });
}
