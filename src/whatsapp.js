// Sends messages through SmartPing (Pinbot) or Meta's WhatsApp Cloud API.
// Both use the same message format; only the address and the key header differ.
const config = require('./config');
const store = require('./store');

const dryRunListeners = [];

const cut = (text, max) => {
  const s = String(text || '');
  return s.length > max ? s.slice(0, max - 1) + '…' : s;
};

// Remember the last options shown, so a customer who TYPES "2" or "My Bookings"
// instead of tapping still gets the right answer.
function rememberOptions(to, options) {
  store.getConversation(to).lastOptions = options.map((o) => ({ id: o.id, title: o.title }));
}

async function callApi(payload) {
  const body = { messaging_product: 'whatsapp', ...payload };
  if (config.dryRun) {
    dryRunListeners.forEach((fn) => fn(body));
    if (!dryRunListeners.length) console.log('[DRY RUN] would send:', JSON.stringify(body));
    return { dryRun: true };
  }
  const smartping = config.provider === 'smartping';
  const url = smartping
    ? `${config.smartpingBaseUrl}/${config.phoneNumberId}/messages`
    : `https://graph.facebook.com/${config.graphVersion}/${config.phoneNumberId}/messages`;
  const headers = smartping
    ? { apikey: config.smartpingApiKey, 'Content-Type': 'application/json' }
    : { Authorization: `Bearer ${config.whatsappToken}`, 'Content-Type': 'application/json' };
  const res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(20000) });
  const data = await res.json().catch(() => ({}));
  // SmartPing sometimes answers HTTP 200 with {"code":4xx,"status":"failed"...}
  const softError = typeof data.code === 'number' && data.code >= 400;
  if (!res.ok || softError || data.error) {
    const err = new Error(`WhatsApp API error ${res.status}: ${JSON.stringify(data.error || data)}`);
    err.details = data;
    throw err;
  }
  return data;
}

async function sendText(to, text, by = 'bot') {
  store.addMessage(to, by, text);
  return callApi({ recipient_type: 'individual', to, type: 'text', text: { body: cut(text, 4096), preview_url: true } });
}

// Up to 3 tap buttons. buttons = [{ id, title }]
async function sendButtons(to, body, buttons, by = 'bot') {
  rememberOptions(to, buttons);
  store.addMessage(to, by, `${body}\n[Buttons: ${buttons.map((b) => b.title).join(' | ')}]`);
  return callApi({
    recipient_type: 'individual',
    to,
    type: 'interactive',
    interactive: {
      type: 'button',
      body: { text: cut(body, 1024) },
      action: {
        buttons: buttons.slice(0, 3).map((b) => ({ type: 'reply', reply: { id: b.id, title: cut(b.title, 20) } })),
      },
    },
  });
}

// A menu with up to 10 options. sections = [{ title, rows: [{ id, title, description }] }]
async function sendList(to, body, buttonText, sections, by = 'bot') {
  rememberOptions(to, sections.flatMap((s) => s.rows).slice(0, 10));
  const allRows = sections.flatMap((s) => s.rows.map((r) => r.title));
  store.addMessage(to, by, `${body}\n[Menu: ${allRows.join(' | ')}]`);
  let remaining = 10;
  const safeSections = sections
    .map((s) => {
      const rows = s.rows.slice(0, remaining).map((r) => ({
        id: r.id,
        title: cut(r.title, 24),
        ...(r.description ? { description: cut(r.description, 72) } : {}),
      }));
      remaining -= rows.length;
      return { title: cut(s.title, 24), rows };
    })
    .filter((s) => s.rows.length);
  return callApi({
    recipient_type: 'individual',
    to,
    type: 'interactive',
    interactive: {
      type: 'list',
      body: { text: cut(body, 4096) },
      action: { button: cut(buttonText, 20), sections: safeSections },
    },
  });
}

// A message with one button that opens a website link.
async function sendLink(to, body, buttonText, url, by = 'bot') {
  store.addMessage(to, by, `${body}\n[Link button: ${buttonText} -> ${url}]`);
  try {
    return await callApi({
      recipient_type: 'individual',
      to,
      type: 'interactive',
      interactive: {
        type: 'cta_url',
        body: { text: cut(body, 1024) },
        action: { name: 'cta_url', parameters: { display_text: cut(buttonText, 20), url } },
      },
    });
  } catch (err) {
    // If the provider doesn't support link buttons, send the link as plain text instead.
    console.error('Link button failed, sending plain link instead:', err.message);
    return callApi({ recipient_type: 'individual', to, type: 'text', text: { body: `${cut(body, 3000)}\n\n${url}`, preview_url: true } });
  }
}

// Pre-approved template message (needed to message someone who hasn't written to you in 24 hours).
async function sendTemplate(to, name, languageCode = 'en', bodyParams = []) {
  return callApi({
    to,
    type: 'template',
    template: {
      name,
      language: { code: languageCode },
      ...(bodyParams.length
        ? { components: [{ type: 'body', parameters: bodyParams.map((t) => ({ type: 'text', text: String(t) })) }] }
        : {}),
    },
  });
}

// Shows the blue ticks to the customer.
async function markRead(messageId) {
  if (config.dryRun || !messageId) return;
  try {
    await callApi({ status: 'read', message_id: messageId });
  } catch (err) {
    console.error('markRead failed:', err.message);
  }
}

function onDryRunSend(fn) {
  dryRunListeners.push(fn);
}

module.exports = { sendText, sendButtons, sendList, sendLink, sendTemplate, markRead, onDryRunSend };
