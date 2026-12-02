// Saves conversations to a simple JSON file (data/db.json).
// Good enough for a pilot with a few hundred chats a day.
const fs = require('fs');
const path = require('path');
const config = require('./config');

const DB_FILE = path.join(config.dataDir, 'db.json');
const MAX_MESSAGES_PER_CHAT = 300;
const MAX_PROCESSED_IDS = 5000;

let db = { conversations: {}, processedIds: [] };
let saveTimer = null;

function load() {
  try {
    fs.mkdirSync(config.dataDir, { recursive: true });
    if (fs.existsSync(DB_FILE)) db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    db.conversations = db.conversations || {};
    db.processedIds = db.processedIds || [];
  } catch (err) {
    console.error('Could not read saved data, starting fresh:', err.message);
  }
}

function saveNow() {
  try {
    fs.mkdirSync(config.dataDir, { recursive: true });
    const tmp = DB_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(db));
    fs.renameSync(tmp, DB_FILE);
  } catch (err) {
    console.error('Could not save data:', err.message);
  }
}

function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 300);
}

function getConversation(phone) {
  if (!db.conversations[phone]) {
    db.conversations[phone] = {
      phone,
      profileName: '',
      mode: 'bot', // 'bot' or 'agent'
      state: null, // where the customer is in the menu
      data: {},
      customer: null,
      unread: 0,
      handoverReason: '',
      handoverAt: null,
      lastCustomerMsgAt: null,
      lastAgentActivityAt: null,
      lastActivityAt: Date.now(),
      messages: [],
    };
  }
  return db.conversations[phone];
}

function addMessage(phone, from, text) {
  const conv = getConversation(phone);
  conv.messages.push({ from, text: String(text || ''), at: Date.now() });
  if (conv.messages.length > MAX_MESSAGES_PER_CHAT) conv.messages.splice(0, conv.messages.length - MAX_MESSAGES_PER_CHAT);
  conv.lastActivityAt = Date.now();
  save();
}

// Meta sometimes delivers the same message twice; this stops double replies.
function alreadyProcessed(messageId) {
  if (!messageId) return false;
  if (db.processedIds.includes(messageId)) return true;
  db.processedIds.push(messageId);
  if (db.processedIds.length > MAX_PROCESSED_IDS) db.processedIds.splice(0, db.processedIds.length - MAX_PROCESSED_IDS);
  save();
  return false;
}

function listConversations() {
  return Object.values(db.conversations);
}

load();

module.exports = { getConversation, addMessage, alreadyProcessed, listConversations, save, saveNow };
