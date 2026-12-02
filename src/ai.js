// Answers typed questions using Claude, but ONLY from Varen's knowledge base
// (src/content.js) and the customer's own records. If it can't answer, it asks
// for a human handover.
const config = require('./config');
const content = require('./content');

function buildKnowledgeBase() {
  const lines = [];
  for (const svc of Object.values(content.services)) {
    lines.push(`## ${svc.name}`);
    lines.push(svc.intro);
    lines.push(`Service page: ${svc.exploreUrl}`);
    lines.push(`Submit a request: ${svc.requestUrl}`);
    for (const f of svc.faqs) lines.push(`Q: ${f.q}\nA: ${f.a.replace(/^DRAFT:\s*/, '')}`);
    lines.push('');
  }
  lines.push('## Other information');
  lines.push(content.extraKnowledge.trim());
  return lines.join('\n');
}

function systemPrompt() {
  return `You are the WhatsApp customer-service assistant for Varen (varen.life).
Your only job is to help customers with Varen's services, bookings and support questions.

Rules:
- Answer ONLY from the KNOWLEDGE BASE and CUSTOMER RECORDS below. Never invent prices, dates, timelines, statuses, policies or links.
- If the answer is not there, or the customer is upset, wants a person, wants to change/cancel a booking, has a payment or refund problem, or makes a complaint, set "handover" to true.
- If the question has nothing to do with Varen (general knowledge, coding, homework, etc.), politely say you can only help with Varen services and set "handover" to false.
- Reply in the same language the customer writes in (English, Hindi, Telugu, Hinglish, etc.).
- Keep replies short and friendly: at most 70 words, plain WhatsApp text. Use *single asterisks* for bold. No headings, no tables.
- When useful, share the relevant service page or request link from the knowledge base.

Respond with ONLY a JSON object, nothing else:
{"reply": "<message to send the customer>", "handover": true or false, "reason": "<short reason if handover>"}

KNOWLEDGE BASE:
${buildKnowledgeBase()}`;
}

function customerContext(customer) {
  if (!customer) return 'CUSTOMER RECORDS: New customer, no records.';
  const bookings = customer.bookings.length
    ? customer.bookings
        .map((b) => `- ${b.ref}: ${b.service}, status ${b.status}${b.date ? `, date ${b.date}` : ''}${b.details ? `. ${b.details}` : ''}`)
        .join('\n')
    : '- none';
  return `CUSTOMER RECORDS:\nName: ${customer.name}\nBookings/requests:\n${bookings}`;
}

// Simple keyword matching used when no ANTHROPIC_API_KEY is set (testing only).
function fallbackAnswer(question) {
  const words = (s) => new Set(s.toLowerCase().match(/[a-z]{4,}/g) || []);
  const q = words(question);
  let best = null;
  let bestScore = 0;
  for (const svc of Object.values(content.services)) {
    for (const f of svc.faqs) {
      const overlap = [...words(f.q + ' ' + svc.name)].filter((w) => q.has(w)).length;
      if (overlap > bestScore) {
        bestScore = overlap;
        best = f;
      }
    }
  }
  if (best && bestScore >= 2) return { reply: best.a.replace(/^DRAFT:\s*/, ''), handover: false, reason: '' };
  return { reply: '', handover: true, reason: 'No matching FAQ (AI not configured)' };
}

function parseJson(text) {
  const match = String(text).match(/\{[\s\S]*\}/);
  if (!match) throw new Error('AI did not return JSON');
  const obj = JSON.parse(match[0]);
  return { reply: String(obj.reply || ''), handover: Boolean(obj.handover), reason: String(obj.reason || '') };
}

/**
 * @param {object} p
 * @param {string} p.question  what the customer typed
 * @param {object|null} p.customer  CRM record
 * @param {Array} p.history  recent messages [{from, text}]
 * @param {string} [p.topic]  e.g. "Tailoring" or "Payment query"
 */
async function askAI({ question, customer, history = [], topic = '' }) {
  if (!config.anthropicApiKey) return fallbackAnswer(question);

  const recent = history
    .slice(-10)
    .map((m) => `${m.from === 'customer' ? 'Customer' : m.from === 'agent' ? 'Varen team' : 'Assistant'}: ${m.text}`)
    .join('\n');

  const userMessage = `${customerContext(customer)}
${topic ? `\nThe customer is currently asking about: ${topic}\n` : ''}
RECENT CHAT:
${recent || '(none)'}

CUSTOMER'S NEW MESSAGE:
${question}`;

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': config.anthropicApiKey,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: config.aiModel,
      max_tokens: 500,
      system: systemPrompt(),
      messages: [{ role: 'user', content: userMessage }],
    }),
    signal: AbortSignal.timeout(25000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Claude API error ${res.status}: ${JSON.stringify(data.error || data)}`);
  const text = (data.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('');
  return parseJson(text);
}

module.exports = { askAI, buildKnowledgeBase };
