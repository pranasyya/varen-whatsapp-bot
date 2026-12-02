// Looks up a customer by WhatsApp number.
//
// If CRM_API_URL is set, the bot calls Varen's backend:
//   GET  {CRM_API_URL}/customer?phone=919876543210
//   Header: Authorization: Bearer {CRM_API_KEY}
// Expected reply when found (HTTP 200):
//   { "name": "Rahul Sharma", "email": "...",
//     "bookings": [ { "ref": "VR-1023", "service": "Tailoring", "status": "Completed",
//                     "date": "2026-09-14", "details": "..." } ] }
// Reply HTTP 404 when the number is not a customer.
//
// If CRM_API_URL is empty, data/sample-customers.json is used instead (for testing).
const fs = require('fs');
const path = require('path');
const config = require('./config');

const SAMPLE_FILE = path.join(__dirname, '..', 'data', 'sample-customers.json');

function normalise(customer) {
  if (!customer || !customer.name) return null;
  return {
    name: customer.name,
    email: customer.email || '',
    bookings: Array.isArray(customer.bookings) ? customer.bookings : [],
  };
}

async function findCustomer(phone) {
  if (config.crmApiUrl) {
    try {
      const res = await fetch(`${config.crmApiUrl}/customer?phone=${encodeURIComponent(phone)}`, {
        headers: config.crmApiKey ? { Authorization: `Bearer ${config.crmApiKey}` } : {},
        signal: AbortSignal.timeout(8000),
      });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`CRM replied ${res.status}`);
      return normalise(await res.json());
    } catch (err) {
      console.error('CRM lookup failed, treating as new customer:', err.message);
      return null;
    }
  }
  try {
    const all = JSON.parse(fs.readFileSync(SAMPLE_FILE, 'utf8'));
    return normalise(all[phone]);
  } catch {
    return null;
  }
}

module.exports = { findCustomer };
