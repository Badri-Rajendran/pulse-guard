import { useEffect, useMemo, useState } from 'react';
import { createUser, getPosts, getUsers } from './api.js';
import PostComposer from './components/PostComposer.jsx';
import PostList from './components/PostList.jsx';

export default function App() {
  const [users, setUsers] = useState([]);
  const [posts, setPosts] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [userError, setUserError] = useState('');

  const selectedUser = useMemo(
    () => users.find((user) => String(user.id) === String(selectedUserId)),
    [users, selectedUserId]
  );

  async function loadInitialData() {
    setLoading(true);
    setError('');

    try {
      const [nextUsers, nextPosts] = await Promise.all([getUsers(), getPosts()]);
      setUsers(Array.isArray(nextUsers) ? nextUsers : []);
      setPosts(Array.isArray(nextPosts) ? nextPosts : []);

      if (!selectedUserId && Array.isArray(nextUsers) && nextUsers.length > 0) {
        setSelectedUserId(String(nextUsers[0].id));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function refreshPosts() {
    setRefreshing(true);
    setError('');

    try {
      const nextPosts = await getPosts();
      setPosts(Array.isArray(nextPosts) ? nextPosts : []);
    } catch (err) {
      setError(err.message);
    } finally {
      setRefreshing(false);
    }
  }

  async function handleCreateUser(event) {
    event.preventDefault();
    const username = newUsername.trim();

    if (!username) {
      setUserError('Enter a username.');
      return;
    }

    setUserError('');

    try {
      const user = await createUser(username);
      const normalizedUser = user || { username };
      setUsers((currentUsers) => {
        const exists = currentUsers.some(
          (existingUser) => existingUser.id === normalizedUser.id || existingUser.username === normalizedUser.username
        );
        return exists ? currentUsers : [...currentUsers, normalizedUser];
      });

      if (normalizedUser.id) {
        setSelectedUserId(String(normalizedUser.id));
      }

      setNewUsername('');
    } catch (err) {
      setUserError(err.message);
    }
  }

  useEffect(() => {
    loadInitialData();
  }, []);

  return (
    <main className="app-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">Pulse</p>
          <h1>Team signal feed</h1>
        </div>
        <button className="secondary-button" type="button" onClick={refreshPosts} disabled={refreshing || loading}>
          {refreshing ? 'Refreshing...' : 'Refresh'}
        </button>
      </header>

      <section className="workspace">
        <aside className="sidebar" aria-label="Profile controls">
          <div className="panel">
            <h2>Posting as</h2>
            <label className="field-label" htmlFor="active-user">
              User
            </label>
            <select
              id="active-user"
              value={selectedUserId}
              onChange={(event) => setSelectedUserId(event.target.value)}
              disabled={users.length === 0}
            >
              {users.length === 0 ? (
                <option value="">No users yet</option>
              ) : (
                users.map((user) => (
                  <option key={user.id || user.username} value={user.id}>
                    {user.username}
                  </option>
                ))
              )}
            </select>
            {selectedUser ? <p className="muted">Comments and posts will be attributed to @{selectedUser.username}.</p> : null}
          </div>

          <form className="panel compact-form" onSubmit={handleCreateUser}>
            <h2>Add user</h2>
            <label className="field-label" htmlFor="new-username">
              Username
            </label>
            <input
              id="new-username"
              type="text"
              value={newUsername}
              onChange={(event) => setNewUsername(event.target.value)}
              placeholder="e.g. maya"
              maxLength={32}
            />
            {userError ? <p className="form-error">{userError}</p> : null}
            <button className="primary-button" type="submit">
              Create user
            </button>
          </form>
        </aside>

        <section className="feed-column" aria-label="Pulse feed">
          <PostComposer
            disabled={!selectedUserId}
            selectedUser={selectedUser}
            selectedUserId={selectedUserId}
            onPostCreated={refreshPosts}
          />

          {error ? <div className="notice error-notice">{error}</div> : null}
          {loading ? (
            <div className="notice">Loading Pulse...</div>
          ) : (
            <PostList posts={posts} users={users} selectedUserId={selectedUserId} onCommentCreated={refreshPosts} />
          )}
        </section>
      </section>
    </main>
  );
}
