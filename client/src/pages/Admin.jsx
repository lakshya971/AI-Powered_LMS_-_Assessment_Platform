import { useEffect, useState } from 'react';
import { api } from '../api.js';

// Admin page: approve or block accounts
export default function Admin() {
  const [users, setUsers] = useState(null);
  const [error, setError] = useState('');

  async function load() {
    try {
      setUsers(await api('/admin/users'));
    } catch (err) {
      setError(err.message);
    }
  }
  useEffect(() => {
    load();
  }, []);

  async function setStatus(id, status) {
    setError('');
    try {
      await api(`/admin/users/${id}`, 'PATCH', { status });
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  if (!users) return <p className={error && 'error'}>{error || 'Loading...'}</p>;

  return (
    <>
      <h1>Accounts</h1>
      <p className="muted">
        New instructors wait here. Approve only the people you know, because students trust their
        courses.
      </p>
      {error && <p className="error">{error}</p>}
      {users.length === 0 && <p className="muted">No accounts yet.</p>}

      {users.length > 0 && (
        <section className="card">
          {users.map((user) => (
            <div className="row list-row" key={user.id}>
              <span className="person">
                <strong>{user.name}</strong>
                <span className="muted">{user.email}</span>
              </span>
              <span className="buttons">
                <span className="badge">{user.role}</span>
                <span className={user.status === 'blocked' ? 'badge red' : 'badge strong'}>
                  {user.status}
                </span>
                {user.status !== 'approved' && (
                  <button className="primary" onClick={() => setStatus(user.id, 'approved')}>
                    Approve
                  </button>
                )}
                {user.status !== 'blocked' && (
                  <button onClick={() => setStatus(user.id, 'blocked')}>Block</button>
                )}
              </span>
            </div>
          ))}
        </section>
      )}
    </>
  );
}
