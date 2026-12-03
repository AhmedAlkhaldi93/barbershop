// Talks to our own /api. The database address and password never reach the browser.
async function post(action, body = {}) {
  try {
    const res = await fetch(`/api?action=${action}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const json = await res.json();
    return res.ok ? json : { data: null, error: json.error };
  } catch {
    return { data: null, error: { message: 'SERVER_ERROR' } };
  }
}

class Query {
  constructor(table) { this.q = { table, op: 'select', filters: [], order: [] }; }
  select(_columns, options) { if (options?.head) this.q.head = true; return this; }
  insert(values) { this.q.op = 'insert'; this.q.values = values; return this; }
  upsert(values) { this.q.op = 'upsert'; this.q.values = values; return this; }
  update(values) { this.q.op = 'update'; this.q.values = values; return this; }
  delete() { this.q.op = 'delete'; return this; }
  order(column, options) { this.q.order.push([column, options?.ascending !== false]); return this; }
  limit(n) { this.q.limit = n; return this; }
  single() { this.q.single = true; return this; }
  or(expression) { this.q.or = expression; return this; }
  then(ok, fail) { return post('table', this.q).then(ok, fail); }
}
for (const f of ['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'is']) {
  Query.prototype[f] = function (column, v) { this.q.filters.push([f, column, v]); return this; };
}

/* Live updates: ask every few seconds whether anything changed. Hidden tabs stay quiet. */
const POLL_MS = 5000;
const listeners = new Set();
const seen = {};
let timer;
async function poll() {
  if (!document.hidden) {
    const { data } = await post('table', { table: 'live_signals' });
    for (const row of data || []) {
      if (row.topic in seen && seen[row.topic] !== row.version) listeners.forEach((fn) => fn(row));
      seen[row.topic] = row.version;
    }
  }
  timer = setTimeout(poll, POLL_MS);
}
export function watch(fn) {
  listeners.add(fn);
  if (!timer) timer = setTimeout(poll, 0);
}

const toBase64 = (blob) => new Promise((done) => {
  const reader = new FileReader();
  reader.onload = () => done(reader.result.split(',')[1]);
  reader.readAsDataURL(blob);
});

export const db = {
  from: (table) => new Query(table),
  rpc: (name, args) => post('rpc', { name, args }),
  sendEmails: () => post('send_emails'),
  upload: async (blob) => post('upload', { data: await toBase64(blob) }),
  removeMedia: (id) => post('remove_media', { id }),
  auth: {
    getSession: async () => { const r = await post('session'); return { data: { session: r.user ? { user: r.user } : null } }; },
    signInWithPassword: async (credentials) => { const r = await post('login', credentials); return r.error ? { data: {}, error: r.error } : { data: { session: { user: r.user } } }; },
    signOut: () => post('logout'),
  },
};
