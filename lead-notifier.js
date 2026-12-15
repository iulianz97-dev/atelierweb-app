/**
 * Notificări automate pentru lead-uri noi (WhatsApp + Telegram + Webhook)
 * Zero dependențe externe (folosește fetch nativ din Node 18+ / Render).
 *
 * Variabile de mediu pe Render (configurezi doar metoda pe care o vrei):
 *
 *  1) WHATSAPP PERSONAL GRATUIT (CallMeBot — activare în 30 secunde):
 *     WHATSAPP_NOTIFY_PHONE = 407xxxxxxxx   (fără +, cu 40 în față)
 *     CALLMEBOT_APIKEY      = 1234567       (primit pe WhatsApp de la CallMeBot)
 *
 *  2) WHATSAPP BUSINESS CLOUD API (Meta oficial, opțional):
 *     WA_CLOUD_TOKEN        = EAA...
 *     WA_PHONE_NUMBER_ID    = 123456789012345
 *     WHATSAPP_NOTIFY_PHONE = 407xxxxxxxx
 *
 *  3) TELEGRAM BOT (alternativă/backup 100% gratuit și instant):
 *     TELEGRAM_BOT_TOKEN    = 123456:ABC...
 *     TELEGRAM_CHAT_ID      = 987654321
 *
 *  4) WEBHOOK GENERIC (Make.com / n8n / Zapier / Discord):
 *     LEAD_WEBHOOK_URL      = https://...
 *
 *  5) BUTON DIRECT WHATSAPP PE PAGINA DE CONFIRMARE (opțional):
 *     WHATSAPP_PUBLIC_PHONE = 407xxxxxxxx   (dacă nu e setat, folosește WHATSAPP_NOTIFY_PHONE)
 */

function normalizeRoPhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) return digits.slice(2);
  if (digits.startsWith('40') && digits.length >= 11) return digits;
  if (digits.startsWith('0') && digits.length === 10) return '4' + digits;
  return digits;
}

function buildLeadMessage(entry) {
  const clientWa = normalizeRoPhone(entry.telefon);
  const lines = [
    'LEAD NOU — ATELIER WEB',
    `Nume: ${entry.persoanaContact || entry.numeFirma || '-'}`,
    `Telefon: ${entry.telefon || '-'}`
  ];
  if (entry.numeFirma && entry.numeFirma !== entry.persoanaContact) {
    lines.push(`Firma: ${entry.numeFirma}`);
  }
  if (entry.cui) lines.push(`CUI: ${entry.cui}`);
  if (entry.email) lines.push(`Email: ${entry.email}`);
  if (clientWa) lines.push(`Scrie-i pe WhatsApp: https://wa.me/${clientWa}`);
  return lines.join('\n');
}

function buildPublicClientWhatsappUrl(entry) {
  const target = normalizeRoPhone(process.env.WHATSAPP_PUBLIC_PHONE || process.env.WHATSAPP_NOTIFY_PHONE || '');
  if (!target) return null;
  const parts = [`Bună ziua! Tocmai am completat formularul pe Atelier Web.`];
  if (entry.persoanaContact) parts.push(`Nume: ${entry.persoanaContact}`);
  if (entry.telefon) parts.push(`Telefon: ${entry.telefon}`);
  if (entry.numeFirma && entry.numeFirma !== entry.persoanaContact) parts.push(`Firmă: ${entry.numeFirma}`);
  return `https://wa.me/${target}?text=${encodeURIComponent(parts.join('\n'))}`;
}

function getNotifierStatus() {
  const phone = normalizeRoPhone(process.env.WHATSAPP_NOTIFY_PHONE || '');
  const callmebot = Boolean(phone && (process.env.CALLMEBOT_APIKEY || '').trim());
  const textmebot = Boolean(phone && (process.env.TEXTMEBOT_APIKEY || '').trim());
  const waCloud = Boolean(phone && (process.env.WA_CLOUD_TOKEN || '').trim() && (process.env.WA_PHONE_NUMBER_ID || '').trim());
  const telegram = Boolean((process.env.TELEGRAM_BOT_TOKEN || '').trim() && (process.env.TELEGRAM_CHAT_ID || '').trim());
  const ntfy = Boolean((process.env.NTFY_TOPIC || '').trim());
  const webhook = Boolean((process.env.LEAD_WEBHOOK_URL || '').trim());
  const publicBtn = Boolean(normalizeRoPhone(process.env.WHATSAPP_PUBLIC_PHONE || process.env.WHATSAPP_NOTIFY_PHONE || ''));
  return {
    anyConfigured: callmebot || textmebot || waCloud || telegram || ntfy || webhook,
    channels: { callmebot, textmebot, waCloud, telegram, ntfy, webhook, publicWhatsappButton: publicBtn }
  };
}

async function sendViaTextMeBot(text) {
  const phone = normalizeRoPhone(process.env.WHATSAPP_NOTIFY_PHONE || '');
  const apikey = (process.env.TEXTMEBOT_APIKEY || '').trim();
  if (!phone || !apikey) return null;

  const url = `https://api.textmebot.com/send.php?recipient=+${encodeURIComponent(phone)}&apikey=${encodeURIComponent(apikey)}&text=${encodeURIComponent(text)}`;
  const res = await fetch(url, { method: 'GET', signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`TextMeBot HTTP ${res.status}`);
  return { channel: 'textmebot', ok: true };
}

async function sendViaNtfy(entry, text) {
  const topic = (process.env.NTFY_TOPIC || '').trim();
  if (!topic) return null;

  const clientWa = normalizeRoPhone(entry.telefon);
  const headers = {
    'Title': `Lead nou Atelier Web: ${entry.numeFirma || entry.persoanaContact || 'Client'}`,
    'Priority': 'high',
    'Tags': 'calling,briefcase'
  };
  if (clientWa) {
    headers['Click'] = `https://wa.me/${clientWa}`;
    headers['Actions'] = `view, Scrie pe WhatsApp, https://wa.me/${clientWa}`;
  }
  const res = await fetch(`https://ntfy.sh/${encodeURIComponent(topic)}`, {
    method: 'POST',
    headers,
    body: text,
    signal: AbortSignal.timeout(10000)
  });
  if (!res.ok) throw new Error(`ntfy HTTP ${res.status}`);
  return { channel: 'ntfy', ok: true };
}

async function sendViaCallMeBot(text) {
  const phone = normalizeRoPhone(process.env.WHATSAPP_NOTIFY_PHONE || '');
  const apikey = (process.env.CALLMEBOT_APIKEY || '').trim();
  if (!phone || !apikey) return null;

  const url = `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(phone)}&text=${encodeURIComponent(text)}&apikey=${encodeURIComponent(apikey)}`;
  const res = await fetch(url, { method: 'GET', signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`CallMeBot HTTP ${res.status}`);
  return { channel: 'callmebot', ok: true };
}

async function sendViaWhatsAppCloud(text) {
  const token = (process.env.WA_CLOUD_TOKEN || '').trim();
  const phoneId = (process.env.WA_PHONE_NUMBER_ID || '').trim();
  const to = normalizeRoPhone(process.env.WHATSAPP_NOTIFY_PHONE || '');
  if (!token || !phoneId || !to) return null;

  const url = `https://graph.facebook.com/v20.0/${encodeURIComponent(phoneId)}/messages`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to,
      type: 'text',
      text: { body: text }
    }),
    signal: AbortSignal.timeout(10000)
  });
  if (!res.ok) throw new Error(`WhatsApp Cloud HTTP ${res.status}`);
  return { channel: 'waCloud', ok: true };
}

async function sendViaTelegram(text) {
  const token = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const chatId = (process.env.TELEGRAM_CHAT_ID || '').trim();
  if (!token || !chatId) return null;

  const url = `https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: true }),
    signal: AbortSignal.timeout(10000)
  });
  if (!res.ok) throw new Error(`Telegram HTTP ${res.status}`);
  return { channel: 'telegram', ok: true };
}

async function sendViaWebhook(entry, text) {
  const url = (process.env.LEAD_WEBHOOK_URL || '').trim();
  if (!url) return null;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      event: 'client_lead',
      text,
      content: text,
      lead: entry
    }),
    signal: AbortSignal.timeout(10000)
  });
  if (!res.ok) throw new Error(`Webhook HTTP ${res.status}`);
  return { channel: 'webhook', ok: true };
}

/**
 * Trimite notificări în fundal (non-blocking pentru client, cu log clar în consolă).
 */
async function notifyNewLead(entry) {
  const text = buildLeadMessage(entry);
  const jobs = [
    sendViaCallMeBot(text),
    sendViaTextMeBot(text),
    sendViaWhatsAppCloud(text),
    sendViaTelegram(text),
    sendViaNtfy(entry, text),
    sendViaWebhook(entry, text)
  ];
  const results = await Promise.allSettled(jobs);
  for (const r of results) {
    if (r.status === 'fulfilled' && r.value) {
      console.log(`[LeadNotifier] Trimis cu succes pe ${r.value.channel} (${entry.numeFirma})`);
    } else if (r.status === 'rejected') {
      console.error(`[LeadNotifier] Eroare trimitere:`, r.reason?.message || r.reason);
    }
  }
}

module.exports = {
  notifyNewLead,
  buildPublicClientWhatsappUrl,
  getNotifierStatus,
  normalizeRoPhone
};
