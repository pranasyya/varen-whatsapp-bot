// Checks your SmartPing key from your own computer.
//   npm run check                  -> is the key valid? which numbers does it control?
//   npm run check -- 919876543210  -> also sends a test WhatsApp message to that number
//                                     (first send "hi" from that phone to your business number,
//                                      because WhatsApp only allows replies within 24 hours)
const config = require('../src/config');

(async () => {
  if (!config.smartpingApiKey) {
    console.log('✘ SMARTPING_API_KEY is empty. Put it in your .env file (see the guide).');
    process.exit(1);
  }
  console.log('Checking your SmartPing key...');
  let data;
  try {
    const r = await fetch(`${config.smartpingBaseUrl}/getuserdetails`, { headers: { apikey: config.smartpingApiKey } });
    data = await r.json().catch(() => ({}));
    if (!r.ok || !Array.isArray(data.data)) {
      console.log(`✘ SmartPing did not accept the key (HTTP ${r.status}):`, JSON.stringify(data));
      process.exit(1);
    }
  } catch (err) {
    console.log('✘ Could not reach SmartPing. Are you connected to the internet?', err.message);
    process.exit(1);
  }

  console.log('✔ Key works. WhatsApp numbers on this account:');
  data.data.forEach((d) => console.log(`   ${d.wanumber}   phone_number_id: ${d.phone_number_id}`));
  const match = data.data.some((d) => String(d.phone_number_id) === String(config.phoneNumberId));
  console.log(match ? `✔ PHONE_NUMBER_ID ${config.phoneNumberId} matches.` : `✘ PHONE_NUMBER_ID "${config.phoneNumberId}" is not in that list. Copy the right one from above into .env.`);

  const to = (process.argv[2] || '').replace(/\D/g, '');
  if (!to) return;
  console.log(`\nSending a test message to +${to}...`);
  const r = await fetch(`${config.smartpingBaseUrl}/${config.phoneNumberId}/messages`, {
    method: 'POST',
    headers: { apikey: config.smartpingApiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messaging_product: 'whatsapp', recipient_type: 'individual', to, type: 'text', text: { body: 'Test message from the Varen bot ✅' } }),
  });
  const out = await r.json().catch(() => ({}));
  if (r.ok && out.messages) console.log('✔ Sent! Check that phone.');
  else console.log(`✘ Not sent (HTTP ${r.status}):`, JSON.stringify(out), '\n  If it mentions 24 hours / re-engagement: send "hi" from that phone to your business number first, then try again.');
})();
