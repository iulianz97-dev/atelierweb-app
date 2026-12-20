#!/usr/bin/env node
'use strict';

/**
 * Script Cron Zilnic (06:30) pentru Hosting Românesc (Linux crontab / cPanel Cron Jobs)
 * Exemplu crontab: 30 6 * * * /usr/bin/node /var/www/atelierul-web/scripts/daily-cron.js >> /var/www/atelierul-web/data/queue/cron.log 2>&1
 */

const path = require('path');
const opsCore = require('../lib/ops-core');
const lifecycle = require('../lib/lifecycle-engine');
const leadNotifier = require('../lead-notifier');

async function main() {
  const leads = opsCore.readJsonSafe(path.join(opsCore.DATA_DIR, 'leads.json'), []);
  const clients = opsCore.readJsonSafe(path.join(opsCore.DATA_DIR, 'clients.json'), []);
  const offers = opsCore.readJsonSafe(path.join(opsCore.DATA_DIR, 'offers.json'), []);

  // 1. Procesare coadă locală Retry / DLQ
  const retryRes = await opsCore.processRetryQueue({
    notify: async (payload) => leadNotifier.notifyNewLead(payload)
  });

  // 2. Rulăm sweep-ul zilnic (Oferta Vie, Frigider 30/60/90z, Scut SLA, Radar Churn)
  const sweep = lifecycle.runDailySweep({ leads, clients, offers });

  // 3. Salvăm raportul zilnic în jurnal NDJSON
  opsCore.appendNdjson(opsCore.HEALTH_LOG_FILE, {
    type: 'DAILY_CRON_SWEEP',
    retryRes,
    ofertaVieCount: sweep.ofertaVieCount,
    slaEscalationsCount: sweep.slaEscalations.length,
    churnAlertsCount: sweep.churn.count,
    mrrAtRisk: sweep.churn.mrrAtRisk
  });

  console.log(JSON.stringify({ ok: true, retryRes, summary: sweep.executiveKpis, slaEscalations: sweep.slaEscalations.length, churnAlerts: sweep.churn.count }, null, 2));
}

main().catch(err => {
  console.error('[DailyCron] Eroare:', err.message);
  process.exit(1);
});
