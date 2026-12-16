// Browser-only stand-in for the slice of the Supabase client this app uses.
// Accounts, the signed-in session and practice sessions live in localStorage.
// ponytail: dev/demo only. Data is per-browser and passwords are only hashed (SHA-256), never use for real patients.
// Swap back to Supabase with NEXT_PUBLIC_BACKEND=supabase (see lib/supabase.ts).

type User = { id: string; email: string };
type Session = { user: User; access_token: string };
type Listener = (event: string, session: Session | null) => void;
type StoredUser = User & { hash: string };

const K = {
  users: "posepilot.local.users",
  session: "posepilot.local.session",
  rows: "posepilot.local.practice_sessions",
};

const load = <T,>(key: string, fallback: T): T => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "") as T;
  } catch {
    return fallback;
  }
};
const save = (key: string, value: unknown) => localStorage.setItem(key, JSON.stringify(value));

async function hash(password: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(password));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

const listeners = new Set<Listener>();
const err = (message: string, code = "local_error") => ({ message, code, name: "AuthError", status: 400 });

function currentSession(): Session | null {
  const userId = load<string | null>(K.session, null);
  const user = userId ? Object.values(load<Record<string, StoredUser>>(K.users, {})).find((u) => u.id === userId) : null;
  return user ? { user: { id: user.id, email: user.email }, access_token: "local" } : null;
}

function setSession(userId: string | null, event: string) {
  if (userId) save(K.session, userId);
  else localStorage.removeItem(K.session);
  const s = currentSession();
  listeners.forEach((l) => l(event, s));
  return s;
}

const auth = {
  async getUser() {
    return { data: { user: currentSession()?.user ?? null }, error: null };
  },
  async getSession() {
    return { data: { session: currentSession() }, error: null };
  },
  onAuthStateChange(cb: Listener) {
    listeners.add(cb);
    queueMicrotask(() => cb("INITIAL_SESSION", currentSession())); // Supabase fires this on subscribe
    return { data: { subscription: { unsubscribe: () => listeners.delete(cb) } } };
  },
  async signUp({ email, password }: { email: string; password: string }) {
    const users = load<Record<string, StoredUser>>(K.users, {});
    const key = email.toLowerCase();
    if (users[key]) return { data: { user: null, session: null }, error: err("An account with this email already exists. Log in instead.", "user_already_exists") };
    if (password.length < 6) return { data: { user: null, session: null }, error: err("Password must be at least 6 characters.", "weak_password") };
    users[key] = { id: crypto.randomUUID(), email, hash: await hash(password) };
    save(K.users, users);
    const session = setSession(users[key].id, "SIGNED_IN");
    return { data: { user: session?.user ?? null, session }, error: null };
  },
  async signInWithPassword({ email, password }: { email: string; password: string }) {
    const user = load<Record<string, StoredUser>>(K.users, {})[email.toLowerCase()];
    if (!user || user.hash !== (await hash(password)))
      return { data: { user: null, session: null }, error: err("Invalid login credentials", "invalid_credentials") };
    const session = setSession(user.id, "SIGNED_IN");
    return { data: { user: session?.user ?? null, session }, error: null };
  },
  async signOut() {
    setSession(null, "SIGNED_OUT");
    return { error: null };
  },
  // No email server locally: a known address goes straight to the reset screen.
  async resetPasswordForEmail(email: string, opts?: { redirectTo?: string }) {
    const user = load<Record<string, StoredUser>>(K.users, {})[email.toLowerCase()];
    if (!user) return { data: null, error: err("No account with that email on this device.", "user_not_found") };
    setSession(user.id, "PASSWORD_RECOVERY");
    window.location.assign(opts?.redirectTo ?? "/reset-password");
    return { data: {}, error: null };
  },
  async updateUser({ password }: { password: string }) {
    const s = currentSession();
    if (!s) return { data: { user: null }, error: err("Not signed in.", "no_session") };
    const users = load<Record<string, StoredUser>>(K.users, {});
    users[s.user.email.toLowerCase()].hash = await hash(password);
    save(K.users, users);
    return { data: { user: s.user }, error: null };
  },
};

type Row = Record<string, unknown> & { user_id: string; created_at: string };

function from(table: string) {
  if (table !== "practice_sessions") throw new Error(`local backend: unknown table ${table}`);
  return {
    async insert(rows: Record<string, unknown>[]) {
      const all = load<Row[]>(K.rows, []);
      let nextId = all.reduce((m, r) => Math.max(m, Number(r.id) || 0), 0);
      for (const r of rows) all.push({ ...(r as Row), id: ++nextId });
      save(K.rows, all);
      return { data: null, error: null };
    },
    // Mirrors .select(cols).order(col, { ascending }).limit(n); RLS-equivalent: only the signed-in user's rows.
    select() {
      return {
        order(col: string, { ascending = true } = {}) {
          return {
            async limit(n: number) {
              const uid = currentSession()?.user.id;
              const rows = load<Row[]>(K.rows, [])
                .filter((r) => r.user_id === uid)
                .sort((a, b) => (String(a[col]) < String(b[col]) ? -1 : 1) * (ascending ? 1 : -1))
                .slice(0, n);
              return { data: rows, error: null };
            },
          };
        },
      };
    },
  };
}

export const localClient = { auth, from };
