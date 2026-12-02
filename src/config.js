// Reads settings from environment variables (or a local .env file).
const fs = require('fs');
const path = require('path');

function loadEnvFile() {
  const file = path.join(__dirname, '..', '.env');
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const m = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (!m) continue;
    let value = m[2];
    if (/^(["']).*\1$/.test(value)) value = value.slice(1, -1);
    if (process.env[m[1]] === undefined) process.env[m[1]] = value;
  }
}
loadEnvFile();

const env = process.env;

const config = {
  port: Number(env.PORT) || 3000,
  // SmartPing (Pinbot) provider key. If set, messages go through SmartPing instead of Meta directly.
  smartpingApiKey: env.SMARTPING_API_KEY || '',
  smartpingBaseUrl: (env.SMARTPING_BASE_URL || 'https://partnersv1.pinbot.ai/v3').replace(/\/$/, ''),
  // Secret word added to the webhook address (…/webhook?key=WORD) so strangers can't post fake messages.
  webhookKey: env.WEBHOOK_KEY || '',
  whatsappToken: env.WHATSAPP_TOKEN || '',
  phoneNumberId: env.PHONE_NUMBER_ID || '',
  verifyToken: env.VERIFY_TOKEN || '',
  appSecret: env.APP_SECRET || '',
  graphVersion: env.GRAPH_VERSION || 'v23.0',
  anthropicApiKey: env.ANTHROPIC_API_KEY || '',
  aiModel: env.AI_MODEL || 'claude-haiku-5-5',
  agentPassword: env.AGENT_PASSWORD || '',
  agentNumbers: (env.AGENT_NUMBERS || '').split(',').map((s) => s.replace(/\D/g, '')).filter(Boolean),
  agentAlertTemplate: env.AGENT_ALERT_TEMPLATE || '',
  agentAlertLanguage: env.AGENT_ALERT_LANGUAGE || 'en',
  publicUrl: (env.PUBLIC_URL || '').replace(/\/$/, ''),
  crmApiUrl: (env.CRM_API_URL || '').replace(/\/$/, ''),
  crmApiKey: env.CRM_API_KEY || '',
  handoverTimeoutHours: Number(env.HANDOVER_TIMEOUT_HOURS) || 24,
  dataDir: path.resolve(env.DATA_DIR || path.join(__dirname, '..', 'data')),
};

config.provider = config.smartpingApiKey ? 'smartping' : 'meta';

// With no WhatsApp key, the bot runs in "dry run" mode: it prints what it would send.
config.dryRun = env.DRY_RUN === 'true' || !(config.smartpingApiKey || config.whatsappToken) || !config.phoneNumberId;

module.exports = config;
