// Serverless endpoint (Vercel): receives a join-form submission and forwards it to Telegram.
// Required environment variables:
//   TELEGRAM_BOT_TOKEN — token from @BotFather
//   TELEGRAM_CHAT_ID   — chat/group/channel id that receives the leads

const ROLES = [
  'Пройти практику / стажировку',
  'Учиться и участвовать в мероприятиях',
  'Стать ментором',
  'Стать партнером / работодателем',
];

const escapeHtml = (s) =>
  String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

const clean = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}');
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) {
    console.error('TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID is not set');
    return res.status(500).json({ ok: false, error: 'Server is not configured' });
  }

  let body;
  try {
    body = await readBody(req);
  } catch {
    return res.status(400).json({ ok: false, error: 'Invalid JSON' });
  }

  // Honeypot: real users never see or fill this field; bots usually do.
  if (clean(body.website, 200)) return res.status(200).json({ ok: true });

  const name = clean(body.name, 100);
  const contact = clean(body.contact, 100);
  const role = ROLES.includes(body.role) ? body.role : ROLES[0];

  if (!name || !contact) {
    return res.status(400).json({ ok: false, error: 'Name and contact are required' });
  }

  const text = [
    '🆕 <b>Новая заявка — Aqkol Hub</b>',
    '',
    `👤 <b>Имя:</b> ${escapeHtml(name)}`,
    `📞 <b>Контакт:</b> ${escapeHtml(contact)}`,
    `🎯 <b>Хочет:</b> ${escapeHtml(role)}`,
  ].join('\n');

  try {
    const tg = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML', disable_web_page_preview: true }),
    });
    const data = await tg.json().catch(() => ({}));
    if (!tg.ok || !data.ok) {
      console.error('Telegram API error', tg.status, data.description);
      return res.status(502).json({ ok: false, error: 'Telegram delivery failed' });
    }
  } catch (err) {
    console.error('Telegram request failed', err);
    return res.status(502).json({ ok: false, error: 'Telegram delivery failed' });
  }

  return res.status(200).json({ ok: true });
};
