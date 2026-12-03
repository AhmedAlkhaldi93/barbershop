import { render } from './render.js';

/** Sends everything queued in email_outbox. Failed messages are retried on a later run. */
export async function processQueue(query, env = process.env, send = fetch, pause = 600) {
  const { RESEND_API_KEY, EMAIL_FROM, SITE_URL } = env;
  if (!RESEND_API_KEY || !EMAIL_FROM || !SITE_URL) return { skipped: true }; // messages stay queued
  const rows = await query(`select coalesce(json_agg(x), '[]') as j from claim_emails(10) x`).then((r) => r[0].j);
  let sent = 0, failed = 0;
  for (const row of rows) {
    try {
      const mail = render(row, SITE_URL);
      const res = await send('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json', 'Idempotency-Key': row.id },
        body: JSON.stringify({ from: EMAIL_FROM, to: [row.recipient], ...mail }),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 300)}`);
      // the cancel token is not kept after delivery
      await query(`update email_outbox set status = 'sent', payload = payload - 'token', last_error = null where id = $1`, [row.id]);
      sent++;
    } catch (e) {
      await query(`update email_outbox set status = 'failed', last_error = $2 where id = $1`, [row.id, String(e.message)]);
      failed++;
    }
    await new Promise((r) => setTimeout(r, pause)); // stay under Resend's rate limit
  }
  return { sent, failed };
}
