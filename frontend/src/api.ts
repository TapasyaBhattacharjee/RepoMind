const DEFAULT_EMAIL = 'local@repomind.dev';
const DEFAULT_PASSWORD = 'local-dev-password';

let token: string | null = null;

async function authenticate() {
  if (token) return token;
  
  // Try login first
  let res = await fetch('http://localhost:8000/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: DEFAULT_EMAIL, password: DEFAULT_PASSWORD })
  });

  if (!res.ok) {
    // If login fails, try to register
    res = await fetch('http://localhost:8000/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: DEFAULT_EMAIL, username: 'local_dev', password: DEFAULT_PASSWORD, full_name: 'Local Developer' })
    });
  }

  if (res.ok) {
    const data = await res.json();
    token = data.token;
  }
  
  return token;
}

export async function apiFetch(url: string, options: RequestInit = {}) {
  const currentToken = await authenticate();
  
  const headers = new Headers(options.headers || {});
  if (currentToken) {
    headers.set('Authorization', `Bearer ${currentToken}`);
  }
  if (!headers.has('Content-Type') && options.method !== 'GET' && options.method !== 'HEAD') {
      headers.set('Content-Type', 'application/json');
  }

  const fullUrl = url.startsWith('/') ? `http://localhost:8000${url}` : url;

  return fetch(fullUrl, {
    ...options,
    headers
  });
}
