// Automatic check of the main journeys. Run with:  npm test
const os = require('os');
const path = require('path');
const assert = require('assert');

process.env.DRY_RUN = 'true';
process.env.DATA_DIR = path.join(os.tmpdir(), 'varen-bot-test-' + Date.now());
process.env.ANTHROPIC_API_KEY = ''; // use offline FAQ matching for the test

const wa = require('../src/whatsapp');
const flow = require('../src/flow');
const store = require('../src/store');

let sent = [];
wa.onDryRunSend((m) => sent.push(m));
let n = 0;
const text = (from, body) => ({ from, id: `t${++n}`, type: 'text', text: { body } });
const tap = (from, id, kind = 'button_reply') => ({ from, id: `t${++n}`, type: 'interactive', interactive: { type: kind, [kind]: { id, title: id } } });
const bodies = () => sent.map((m) => (m.text ? m.text.body : m.interactive.body.text));
const last = () => sent[sent.length - 1];

function checkLimits(m) {
  if (m.type !== 'interactive') return;
  const i = m.interactive;
  if (i.type === 'button') {
    assert(i.action.buttons.length <= 3, 'max 3 buttons');
    i.action.buttons.forEach((b) => assert(b.reply.title.length <= 20, `button title too long: ${b.reply.title}`));
  }
  if (i.type === 'list') {
    const rows = i.action.sections.flatMap((s) => s.rows);
    assert(rows.length <= 10, 'max 10 rows');
    i.action.sections.forEach((s) => assert(s.title.length <= 24, `section title too long: ${s.title}`));
    rows.forEach((r) => {
      assert(r.title.length <= 24, `row title too long: ${r.title}`);
      assert(!r.description || r.description.length <= 72, `row description too long: ${r.description}`);
    });
  }
}

async function step(msg) {
  sent = [];
  await flow.handleIncoming(msg, 'Tester');
  sent.forEach(checkLimits);
}

(async () => {
  const NEW = '919800000001';
  const OLD = '919999900001';

  // Journey A — new customer
  await step(text(NEW, 'Hi'));
  assert.equal(last().interactive.type, 'list');
  assert(bodies()[0].startsWith('Welcome to Varen'));
  console.log('✔ New customer gets welcome + service menu');

  await step(tap(NEW, 'svc:designer', 'list_reply'));
  assert(bodies()[0].includes('Designer Services'));
  assert.equal(last().interactive.type, 'button');
  console.log('✔ Choosing a service shows intro, FAQs and next steps');

  await step(tap(NEW, 'faq:designer:1', 'list_reply'));
  assert(bodies()[0].includes('design references'));
  console.log('✔ FAQ answer is shown');

  await step(tap(NEW, 'next:request:designer'));
  assert.equal(sent[0].interactive.type, 'cta_url');
  console.log('✔ "Submit a Request" sends the website link button');

  await step(text(NEW, 'Can I provide my own fabric for tailoring?'));
  assert(bodies()[0].toLowerCase().includes('fabric'));
  console.log('✔ Typed question answered from the knowledge base');

  await step(tap(NEW, 'next:support:designer'));
  assert.equal(store.getConversation(NEW).mode, 'agent');
  console.log('✔ "Talk to Support" hands the chat to a person');

  await step(text(NEW, 'hello? anyone there'));
  assert.equal(sent.length, 0);
  console.log('✔ Bot stays quiet while a person is handling the chat');

  flow.releaseToBot(store.getConversation(NEW));
  await step(text(NEW, 'menu'));
  assert.equal(last().interactive.type, 'list');
  console.log('✔ After hand-back, bot answers again');

  // Journey B — existing customer
  await step(text(OLD, 'hello'));
  assert(bodies()[0].startsWith('Welcome back to Varen, Rahul'));
  console.log('✔ Existing customer is recognised by phone number');

  await step(text(OLD, '2'));
  assert(JSON.stringify(last()).includes('VR-1101'));
  console.log('✔ Typing "2" instead of tapping picks option 2');

  await step(tap(OLD, 'main:bookings'));
  assert(JSON.stringify(last()).includes('VR-1101'));
  console.log('✔ My Bookings lists requests with status');

  await step(tap(OLD, 'bk:VR-1101', 'list_reply'));
  assert(bodies()[0].includes('In Progress'));
  console.log('✔ Booking details shown');

  await step(tap(OLD, 'main:support'));
  await step(tap(OLD, 'sup:payment', 'list_reply'));
  await step(text(OLD, 'I was charged twice for my renovation booking'));
  assert.equal(store.getConversation(OLD).mode, 'agent');
  console.log('✔ Unanswerable support question is handed to a person');

  // First message is a question, not a greeting
  const Q = '919800000002';
  await step(text(Q, 'How do I provide measurements for tailoring?'));
  assert(bodies()[0].toLowerCase().includes('measurement'));
  assert.equal(last().interactive.type, 'list');
  console.log('✔ First-message question is answered, then menu shown');

  // Asking for a human
  const H = '919800000003';
  await step(text(H, 'I want to talk to a human'));
  assert.equal(store.getConversation(H).mode, 'agent');
  console.log('✔ "talk to a human" triggers handover');

  // Unsupported media
  const P = '919800000004';
  await step({ from: P, id: 'img1', type: 'image', image: {} });
  assert(bodies()[0].includes('only read text'));
  console.log('✔ Photos/voice notes get a polite message');

  store.saveNow();
  console.log('\nAll checks passed.');
  process.exit(0);
})().catch((err) => {
  console.error('\n✘ Test failed:', err.message);
  process.exit(1);
});
