// Try the bot in your terminal — no WhatsApp account needed.
//   npm run chat                  -> you are a NEW customer
//   npm run chat -- 919999900001  -> you are Rahul, an EXISTING customer (see data/sample-customers.json)
// When the bot shows numbered options, type the number to "tap" it.
const os = require('os');
const path = require('path');
const readline = require('readline');

process.env.DRY_RUN = 'true';
process.env.DATA_DIR = path.join(os.tmpdir(), 'varen-bot-chat-' + Date.now());

const wa = require('../src/whatsapp');
const flow = require('../src/flow');

const phone = (process.argv[2] || '919800000000').replace(/\D/g, '');
let options = [];

wa.onDryRunSend((m) => {
  if (m.type === 'text') {
    console.log(`\n🤖 ${m.text.body}`);
    return;
  }
  const i = m.interactive;
  console.log(`\n🤖 ${i.body.text}`);
  if (i.type === 'button') {
    options = i.action.buttons.map((b) => ({ id: b.reply.id, title: b.reply.title, kind: 'button_reply' }));
  } else if (i.type === 'list') {
    options = i.action.sections.flatMap((s) => s.rows.map((r) => ({ id: r.id, title: r.title, kind: 'list_reply', section: s.title })));
  } else if (i.type === 'cta_url') {
    console.log(`   🔗 [${i.action.parameters.display_text}] opens ${i.action.parameters.url}`);
    return;
  }
  options.forEach((o, n) => console.log(`   ${n + 1}. ${o.title}`));
});

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
let counter = 0;

console.log(`Chatting as +${phone}. Type a message (try "hi"). Type a number to tap an option. Ctrl+C to quit.`);
rl.setPrompt('\n🙂 You: ');
rl.prompt();

(async () => {
for await (const line of rl) {
  const text = line.trim();
  if (!text) { rl.prompt(); continue; }
  const pick = /^\d+$/.test(text) ? options[Number(text) - 1] : null;
  const msg = pick
    ? { from: phone, id: `test-${++counter}`, type: 'interactive', interactive: { type: pick.kind, [pick.kind]: { id: pick.id, title: pick.title } } }
    : { from: phone, id: `test-${++counter}`, type: 'text', text: { body: text } };
  if (pick) console.log(`   (tapped "${pick.title}")`);
  options = [];
  try {
    await flow.handleIncoming(msg, 'Test User');
  } catch (err) {
    console.error('Error:', err.message);
  }
  rl.prompt();
}
})();
