// One small helper for all backend calls.
// It sends JSON (or a file with FormData) and throws an error if the request fails.
export async function api(path, method = 'GET', body) {
  const isFile = body instanceof FormData;

  const response = await fetch('/api' + path, {
    method,
    headers: body && !isFile ? { 'Content-Type': 'application/json' } : {},
    body: isFile ? body : body && JSON.stringify(body),
  });

  // If the server is down we may not get JSON back, so use an empty object
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Server is not responding');
  return data;
}
