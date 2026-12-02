// The conversation flow from "Varen Life WhatsApp Bot – Customer Journey v0.2".
const config = require('./config');
const content = require('./content');
const store = require('./store');
const wa = require('./whatsapp');
const crm = require('./crm');
const { askAI } = require('./ai');

const M = content.messages;
const HOUR = 60 * 60 * 1000;
const SESSION_RESET_HOURS = 12; // after this long without messages, start again from the welcome

const GREETINGS = ['hi', 'hii', 'hiii', 'hello', 'hey', 'hlo', 'hai', 'namaste', 'start', 'menu', 'main menu', 'restart', 'good morning', 'good afternoon', 'good evening'];
const HUMAN_WORDS = /\b(agent|human|person|executive|representative|customer care|talk to (someone|support|team)|call me|speak to)\b/i;

// ---------------------------------------------------------------- helpers

function firstName(name) {
  return String(name || '').trim().split(/\s+/)[0] || 'there';
}

function readInput(msg) {
  if (msg.type === 'text') return { kind: 'text', text: msg.text.body, display: msg.text.body };
  if (msg.type === 'interactive') {
    const r = msg.interactive.button_reply || msg.interactive.list_reply;
    if (r) return { kind: 'choice', id: r.id, display: `[Tapped: ${r.title}]` };
  }
  if (msg.type === 'button') return { kind: 'text', text: msg.button.text, display: msg.button.text };
  return { kind: 'unsupported', display: `[Sent a ${msg.type} message]` };
}

async function refreshCustomer(conv) {
  conv.customer = await crm.findCustomer(conv.phone);
  conv.customerCheckedAt = Date.now();
  return conv.customer;
}

function nameFor(conv) {
  return conv.customer?.name || conv.profileName || '';
}

// ---------------------------------------------------------------- menus

async function sendWelcome(conv) {
  const customer = await refreshCustomer(conv);
  conv.data = {};
  if (customer) {
    conv.state = 'existing_menu';
    return wa.sendButtons(conv.phone, M.welcomeBack(firstName(customer.name)), [
      { id: 'main:book', title: 'Book a New Service' },
      { id: 'main:bookings', title: 'My Bookings' },
      { id: 'main:support', title: 'Customer Support' },
    ]);
  }
  return sendServiceMenu(conv, M.welcomeNew);
}

async function sendServiceMenu(conv, text) {
  conv.state = 'service_menu';
  const sections = content.categories.map((cat) => ({
    title: cat.title,
    rows: cat.services.map((key) => ({
      id: `svc:${key}`,
      title: content.services[key].listTitle,
      description: content.services[key].listDescription,
    })),
  }));
  return wa.sendList(conv.phone, text, 'Choose a service', sections);
}

async function showService(conv, key) {
  const svc = content.services[key];
  if (!svc) return sendWelcome(conv);
  conv.state = 'service';
  conv.data.service = key;
  await wa.sendList(conv.phone, `*${svc.name}*\n\n${svc.intro}\n\nTap below to see common questions, or just type your own question.`, 'Common questions', [
    { title: 'FAQs', rows: svc.faqs.map((f, i) => ({ id: `faq:${key}:${i}`, title: f.short, description: f.q })) },
  ]);
  return sendNextSteps(conv, key);
}

async function sendNextSteps(conv, key) {
  return wa.sendButtons(conv.phone, M.nextSteps, [
    { id: `next:explore:${key}`, title: 'Explore Service' },
    { id: `next:request:${key}`, title: 'Submit a Request' },
    { id: `next:support:${key}`, title: 'Talk to Support' },
  ]);
}

async function showBookings(conv) {
  const customer = await refreshCustomer(conv);
  const bookings = customer?.bookings || [];
  if (!bookings.length) {
    await wa.sendText(conv.phone, M.noBookings);
    return sendWelcome(conv);
  }
  conv.state = 'bookings';
  return wa.sendList(conv.phone, M.bookingsIntro, 'View requests', [
    {
      title: 'Your requests',
      rows: bookings.slice(0, 10).map((b) => ({ id: `bk:${b.ref}`, title: b.service, description: `${b.ref} · ${b.status}` })),
    },
  ]);
}

async function showBookingDetail(conv, ref) {
  const b = (conv.customer?.bookings || []).find((x) => x.ref === ref);
  if (!b) return showBookings(conv);
  conv.data.bookingRef = ref;
  const lines = [`*${b.service}*`, `Reference: ${b.ref}`, `Status: *${b.status}*`];
  if (b.date) lines.push(`Date: ${b.date}`);
  if (b.details) lines.push('', b.details);
  lines.push('', 'Do you need help with this request?');
  return wa.sendButtons(conv.phone, lines.join('\n'), [
    { id: `bkhelp:${ref}`, title: 'Get help on this' },
    { id: 'main:menu', title: 'Main menu' },
  ]);
}

async function showSupportMenu(conv) {
  conv.state = 'support_menu';
  return wa.sendList(conv.phone, 'What do you need help with?', 'Support topics', [
    { title: 'Support topics', rows: content.supportCategories.map((c) => ({ id: `sup:${c.id}`, title: c.title, description: c.description })) },
  ]);
}

// ---------------------------------------------------------------- handover

async function handover(conv, reason) {
  conv.mode = 'agent';
  conv.handoverAt = Date.now();
  conv.lastAgentActivityAt = null;
  conv.handoverReason = reason;
  conv.unread = (conv.unread || 0) + 1;
  store.addMessage(conv.phone, 'system', `Handed over to team: ${reason}`);
  await wa.sendText(conv.phone, M.handover(content.supportHours));
  await notifyAgents(conv, reason);
}

async function notifyAgents(conv, reason) {
  const who = nameFor(conv) ? `${nameFor(conv)} (+${conv.phone})` : `+${conv.phone}`;
  const link = config.publicUrl ? `\nOpen the inbox: ${config.publicUrl}/agent` : '';
  for (const agent of config.agentNumbers) {
    try {
      if (config.agentAlertTemplate) {
        // Approved template: always delivered. Body must have {{1}} = customer, {{2}} = reason.
        await wa.sendTemplate(agent, config.agentAlertTemplate, config.agentAlertLanguage, [who, reason.slice(0, 200)]);
      } else {
        // Free text: WhatsApp only delivers it if this agent messaged the bot number in the last 24 hours.
        await wa.sendText(agent, `🔔 Customer needs a person\n${who}\nReason: ${reason}${link}`, 'system');
      }
    } catch (err) {
      console.error(`Could not alert agent ${agent}:`, err.message);
    }
  }
}

function releaseToBot(conv) {
  conv.mode = 'bot';
  conv.state = null;
  conv.data = {};
  conv.handoverReason = '';
  conv.unread = 0;
  conv.lastOptions = [];
}

// ---------------------------------------------------------------- AI answers

async function answerWithAI(conv, question, { topic = '', askIfHelped = false } = {}) {
  let result;
  try {
    result = await askAI({ question, customer: conv.customer, history: conv.messages.slice(0, -1), topic });
  } catch (err) {
    console.error('AI error:', err.message);
    await wa.sendText(conv.phone, M.aiError);
    return handover(conv, 'AI error');
  }
  if (result.handover) {
    if (result.reply) await wa.sendText(conv.phone, result.reply);
    return handover(conv, result.reason || `Bot could not answer: "${question.slice(0, 80)}"`);
  }
  if (askIfHelped) {
    return wa.sendButtons(conv.phone, `${result.reply}\n\n${M.didThisHelp}`, [
      { id: 'resolved:yes', title: 'Yes, thanks' },
      { id: 'resolved:no', title: 'Talk to Support' },
    ]);
  }
  return wa.sendText(conv.phone, `${result.reply}\n\n${M.menuHint}`);
}

// ---------------------------------------------------------------- choices

async function handleChoice(conv, id) {
  const [kind, a, b] = id.split(':');

  switch (kind) {
    case 'svc':
      return showService(conv, a);

    case 'faq': {
      const svc = content.services[a];
      const faq = svc?.faqs[Number(b)];
      if (!faq) return sendWelcome(conv);
      await wa.sendText(conv.phone, `*${faq.q}*\n\n${faq.a.replace(/^DRAFT:\s*/, '')}`);
      return sendNextSteps(conv, a);
    }

    case 'next': {
      const svc = content.services[b];
      if (!svc) return sendWelcome(conv);
      if (a === 'explore') {
        await wa.sendLink(conv.phone, M.exploreLink(svc.name), 'Explore Service', svc.exploreUrl);
        return wa.sendText(conv.phone, M.menuHint);
      }
      if (a === 'request') {
        await wa.sendLink(conv.phone, M.requestLink(svc.name), 'Submit a Request', svc.requestUrl);
        return wa.sendText(conv.phone, M.menuHint);
      }
      return handover(conv, `Asked for support about ${svc.name}`);
    }

    case 'main':
      if (a === 'book') return sendServiceMenu(conv, 'Which service would you like to book?');
      if (a === 'bookings') return showBookings(conv);
      if (a === 'support') return showSupportMenu(conv);
      return sendWelcome(conv);

    case 'bk':
      return showBookingDetail(conv, a);

    case 'bkhelp':
      return handover(conv, `Needs help with booking ${a}`);

    case 'sup': {
      const cat = content.supportCategories.find((c) => c.id === a);
      if (!cat) return showSupportMenu(conv);
      conv.state = 'support_question';
      conv.data.supportTopic = cat.title;
      return wa.sendText(conv.phone, M.askSupportQuestion(cat.title));
    }

    case 'resolved':
      if (a === 'yes') {
        conv.state = null;
        return wa.sendText(conv.phone, M.glad);
      }
      return handover(conv, `Not resolved by bot (${conv.data.supportTopic || 'support'})`);

    default:
      return sendWelcome(conv);
  }
}

// ---------------------------------------------------------------- main entry

async function handleIncoming(msg, profileName) {
  const conv = store.getConversation(msg.from);
  if (profileName) conv.profileName = profileName;

  const input = readInput(msg);
  const previousMessageAt = conv.lastCustomerMsgAt;
  store.addMessage(conv.phone, 'customer', input.display);
  conv.lastCustomerMsgAt = Date.now();

  // 1) A team member is handling this chat: the bot stays quiet.
  if (conv.mode === 'agent') {
    const lastHuman = conv.lastAgentActivityAt || conv.handoverAt || 0;
    if (Date.now() - lastHuman < config.handoverTimeoutHours * HOUR) {
      conv.unread = (conv.unread || 0) + 1;
      store.save();
      return;
    }
    releaseToBot(conv); // nobody answered for too long: bot takes over again
  }

  // 2) Long gap since last message: start fresh.
  if (!previousMessageAt || Date.now() - previousMessageAt > SESSION_RESET_HOURS * HOUR) {
    conv.state = null;
    conv.data = {};
    conv.lastOptions = [];
  }

  if (input.kind === 'unsupported') return wa.sendText(conv.phone, M.unsupported);
  if (input.kind === 'choice') return handleChoice(conv, input.id);

  const text = input.text.trim();
  const lower = text.toLowerCase().replace(/[!.?]+$/, '');

  // Customer typed the number or name of an option instead of tapping it.
  const options = conv.lastOptions || [];
  const typed = /^\d{1,2}$/.test(lower) ? options[Number(lower) - 1] : options.find((o) => o.title.toLowerCase() === lower);
  if (typed) return handleChoice(conv, typed.id);

  // 3) Greetings / "menu" always show the welcome menu.
  if (GREETINGS.includes(lower)) return sendWelcome(conv);

  // 4) Customer asks for a human.
  if (HUMAN_WORDS.test(text)) {
    if (!conv.customer && conv.state === null) await refreshCustomer(conv);
    return handover(conv, `Customer asked for a person: "${text.slice(0, 80)}"`);
  }

  // 5) First message is a real question: identify, answer it, then show the menu.
  if (conv.state === null) {
    await refreshCustomer(conv);
    conv.state = 'chatting';
    await answerWithAI(conv, text);
    if (conv.mode === 'agent') return;
    return conv.customer ? sendWelcome(conv) : sendServiceMenu(conv, 'You can also pick a service below:');
  }

  // 6) Typed question while in the support flow.
  if (conv.state === 'support_question') {
    return answerWithAI(conv, text, { topic: conv.data.supportTopic, askIfHelped: true });
  }

  // 7) Any other typed question.
  const topic = conv.data.service ? content.services[conv.data.service]?.name : '';
  return answerWithAI(conv, text, { topic });
}

module.exports = { handleIncoming, releaseToBot };
