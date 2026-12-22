// Atelier Web v5.1 — Modul Izolat: Guvernanță, SLA, Churn, Dovezi, Knowledge SOP & Asistent Intern AI Read-Only
document.addEventListener('DOMContentLoaded', () => {
  let currentUser = { role: 'admin', isAdmin: true, flags: {} };

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function toast(msg, type = 'info') {
    if (window.AtelierBridge && window.AtelierBridge.showToast) {
      window.AtelierBridge.showToast(msg, type);
    }
  }

  async function apiJson(url, opts = {}) {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
      ...opts
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.success === false) {
      throw new Error(data.error || `HTTP ${res.status}`);
    }
    return data;
  }

  // 1. Identitate & Rol (RBAC: Admin vs Angajat)
  async function initRoleAndFlags() {
    try {
      const me = await apiJson('/api/studio/me');
      currentUser = me;
      window.AW_CURRENT_ROLE = me.role;
      const badge = document.getElementById('studioRoleBadge');
      if (badge) {
        badge.textContent = me.isAdmin ? 'ROL: ADMIN' : 'ROL: ANGAJAT';
        badge.classList.toggle('role-emp', !me.isAdmin);
      }
      if (!me.flags || me.flags.ENABLE_TEAM_AI_CHAT === false) {
        document.getElementById('btnOpenTeamAi')?.classList.add('hidden');
      }
      if (!me.isAdmin) {
        document.querySelectorAll('[data-admin-only]').forEach(el => el.classList.add('hidden'));
      }
    } catch {}
  }

  // 2. Încărcare Panou Guvernanță, SLA, Churn, Dovezi & Knowledge Base
  async function loadGovernanceOverview() {
    const body = document.getElementById('govContentArea');
    if (!body) return;
    try {
      const d = await apiJson('/api/governance/overview');
      const k = d.executiveKpis || {};
      const h = d.health || {};

      const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
      setT('govKpiIntent', String(k.highIntentCount || 0));
      setT('govKpiAcceptPaid', `${k.acceptToPaidRate || 0}%`);
      setT('govKpiBlocked', `${k.blockedProjectsCount || 0} (${k.avgClientWaitDays || 0}z)`);
      setT('govKpiChurn', d.isAdmin ? `${(d.churn?.mrrAtRisk || 0).toLocaleString('ro-RO')} LEI` : `${d.churn?.count || 0} alerte`);

      // Scut SLA & Plăți în așteptare
      const slaEl = document.getElementById('govSlaList');
      if (slaEl) {
        const list = d.slaEscalations || [];
        slaEl.innerHTML = list.length
          ? list.map(s => `
            <div class="gov-row">
              <div>
                <strong>${esc(s.numeFirma)}</strong>
                <span class="suite-badge ${s.level >= 2 ? 'badge-danger' : 'badge-warn'}">${esc(s.slaStatus)} · Nivel ${s.level}</span>
                <div class="small-note" style="margin-top:3px">${esc(s.actionHint)}</div>
              </div>
              ${s.paymentState === 'SIGNED_UNPAID' && d.isAdmin ? `<button type="button" class="btn btn-primary btn-sm" data-gov-confirm-pay="${esc(s.clientId)}">✓ Confirmă Plată</button>` : ''}
            </div>
          `).join('')
          : '<div class="empty-state"><p>Niciun proiect blocat sau restant la SLA în acest moment.</p></div>';

        slaEl.querySelectorAll('[data-gov-confirm-pay]').forEach(btn => {
          btn.addEventListener('click', async () => {
            try {
              await apiJson(`/api/clients/${encodeURIComponent(btn.dataset.govConfirmPay)}/confirm-payment`, { method: 'POST', body: '{}' });
              toast('Plată confirmată! Portalul clientului a fost deblocat complet.', 'success');
              loadGovernanceOverview();
            } catch (err) { toast(err.message, 'error'); }
          });
        });
      }

      // Radar Churn & Salvare MRR
      const churnEl = document.getElementById('govChurnList');
      if (churnEl) {
        const alerts = d.churn?.alerts || [];
        churnEl.innerHTML = alerts.length
          ? alerts.map(a => `
            <div class="gov-row">
              <div>
                <strong>${esc(a.numeFirma)}</strong>
                <span class="suite-badge ${a.riskScore >= 70 ? 'badge-danger' : 'badge-warn'}">Risc ${a.riskScore}% · ${a.mrrValue} LEI/l</span>
                <div class="small-note">${esc((a.signals || []).join(' · '))}</div>
                <div class="small-note" style="color:var(--ink);margin-top:2px">Plan: ${esc(a.rescuePlan)}</div>
              </div>
            </div>
          `).join('')
          : '<div class="empty-state"><p>Zero alerte active de Churn (risc sub 40% pe toți clienții).</p></div>';
      }

      // Oferta Vie (>14z) & Frigider 30/60/90 zile
      const ovEl = document.getElementById('govOfertaVieBox');
      if (ovEl) {
        const ov = d.ofertaVie || [];
        const fr = d.fridge || { d30: 0, d60: 0, d90: 0 };
        ovEl.innerHTML = `
          <div class="small-note" style="margin-bottom:8px">
            <strong>Frigider reactivare:</strong> 30z: <strong>${fr.d30}</strong> · 60z: <strong>${fr.d60}</strong> · 90z: <strong>${fr.d90}</strong> · <strong>Oferta Vie (&gt;14z):</strong> ${ov.length} firme eligibile
          </div>
          ${ov.length ? ov.slice(0, 5).map(o => `<div class="gov-row"><span><strong>${esc(o.numeFirma)}</strong> (${o.ageDays} zile) — ${esc(o.reason)}</span></div>`).join('') : '<div class="small-note">Nicio ofertă veche neacționată.</div>'}
        `;
      }

      // Fabrica de Dovezi (Studii de caz anonimizate)
      const proofEl = document.getElementById('govProofCards');
      if (proofEl) {
        const cards = d.proofCards || [];
        proofEl.innerHTML = cards.length
          ? cards.map((p, idx) => `
            <div class="proof-card">
              <span class="micro-eyebrow">${esc(p.title)}</span>
              <div class="small-note"><strong>Înainte:</strong> ${esc(p.before)}</div>
              <div class="small-note"><strong>După:</strong> ${esc(p.after)}</div>
              <div style="font-size:12px;margin:6px 0;font-style:italic">${esc(p.snippet)}</div>
              <button type="button" class="btn btn-ghost btn-sm" data-copy-proof="${idx}">Copiază argument vânzare</button>
            </div>
          `).join('')
          : '<div class="empty-state"><p>Studiile de caz anonimizate se generează automat pe măsură ce livrezi clienți sau rulezi audituri.</p></div>';
        proofEl.querySelectorAll('[data-copy-proof]').forEach(btn => {
          btn.addEventListener('click', async () => {
            const p = cards[Number(btn.dataset.copyProof)];
            if (!p) return;
            try { await navigator.clipboard.writeText(p.snippet); } catch {}
            toast('Argument studiu de caz copiat!', 'success');
          });
        });
      }

      // 5 Lanțuri High-Ticket MRR pentru clienți
      const htEl = document.getElementById('govHighTicketList');
      if (htEl) {
        htEl.innerHTML = (d.highTicketChains || []).map(ch => `
          <div class="proof-card">
            <span class="micro-eyebrow">LANȚ HIGH-TICKET MRR</span>
            <strong>${esc(ch.name)}</strong>
            <div class="small-note"><strong>Trigger:</strong> ${esc(ch.trigger)}</div>
            <div class="small-note"><strong>Flux:</strong> ${esc(ch.flow)}</div>
            <div class="small-note"><strong>KPI:</strong> ${esc(ch.kpi)} · <strong>${ch.setupLei} LEI setup + ${ch.mrrLei} LEI/lună</strong></div>
          </div>
        `).join('');
      }

      // Sănătate Infrastructură, Snapshot-uri Imutabile, DLQ & Întrebări Fără Răspuns
      const healthEl = document.getElementById('govHealthBox');
      if (healthEl) {
        healthEl.innerHTML = `
          <div class="gov-health-grid">
            <div><span>Quiet Hours (20:30–08:30)</span><strong>${h.quietHoursActive ? 'ACTIV (mesaje puse în coadă)' : 'INACTIV (trimitere normală)'}</strong></div>
            <div><span>Memorie &amp; Uptime</span><strong>${h.memoryMb || 0} MB · ${Math.round((h.uptimeSec || 0) / 60)} min</strong></div>
            <div><span>Retry Queue / DLQ</span><strong>${h.retryQueueCount || 0} în coadă · ${h.dlqCount || 0} DLQ</strong></div>
            <div><span>Snapshot-uri SHA-256</span><strong>${h.immutableContractsCount || 0} contracte imutabile</strong></div>
          </div>
        `;
      }

      // Jurnal întrebări fără răspuns AI (vizibil Admin)
      const unEl = document.getElementById('govUnansweredList');
      if (unEl && d.isAdmin) {
        const uq = d.unansweredQuestions || [];
        unEl.innerHTML = uq.length
          ? uq.map(q => `<div class="gov-row"><span><strong>[${esc(q.role)}]</strong> ${esc(q.question)}</span><span class="small-note">${new Date(q.at).toLocaleDateString('ro-RO')}</span></div>`).join('')
          : '<div class="small-note">Toate întrebările echipei au avut reguli salvate în data/knowledge/.</div>';
      }

      if (d.isAdmin) loadKnowledgeFiles();
    } catch (err) {
      toast('Eroare încărcare Guvernanță: ' + err.message, 'error');
    }
  }

  async function loadKnowledgeFiles() {
    const listEl = document.getElementById('govKnowledgeList');
    if (!listEl) return;
    try {
      const data = await apiJson('/api/knowledge');
      const files = data.files || [];
      listEl.innerHTML = files.map(f => `
        <div class="gov-row">
          <div>
            <strong>${esc(f.file)}</strong> <span class="suite-badge badge-ok">${esc(f.status)}</span> <span class="suite-badge badge-info">${esc(f.role)}</span>
            <div class="small-note">${esc(f.title)}</div>
          </div>
          <button type="button" class="btn btn-ghost btn-sm" data-edit-kb="${esc(f.file)}">Editează</button>
        </div>
      `).join('');
      listEl.querySelectorAll('[data-edit-kb]').forEach(btn => {
        btn.addEventListener('click', () => {
          const f = files.find(x => x.file === btn.dataset.editKb);
          if (!f) return;
          document.getElementById('kbFileName').value = f.file;
          document.getElementById('kbTitle').value = f.title;
          document.getElementById('kbStatus').value = f.status;
          document.getElementById('kbRole').value = f.role;
          document.getElementById('kbBody').value = f.body;
        });
      });
    } catch {}
  }

  // 3. ASISTENT INTERN AI CONVERSAȚIONAL MULTI-TURN (Conectat la Datele Reale CRM + SOP)
  let teamAiHistory = [];

  async function refreshTeamAiStatus() {
    const badge = document.getElementById('teamAiStatusBadge');
    if (!badge) return;
    try {
      const st = await apiJson('/api/team-ai/status');
      if (st.configured) {
        badge.textContent = `● AI LIBER ACTIV: ${String(st.activeProvider || '').toUpperCase()} · DATE REALE`;
        badge.style.color = '#166534';
      } else {
        badge.textContent = '○ MOD LOCAL · APASĂ ⚙️ PT. CHEIE AI GRATUITĂ';
        badge.style.color = '#92400e';
      }
    } catch {}
  }

  function executeAiShortcutAction(action) {
    if (!action) return;
    if (action === 'open-add-client') {
      if (window.AtelierBridge && window.AtelierBridge.switchModule) window.AtelierBridge.switchModule('clients');
      setTimeout(() => document.getElementById('btnOpenAddClient')?.click(), 80);
      return;
    }
    if (action === 'open-add-lead') {
      if (window.AtelierBridge && window.AtelierBridge.switchModule) window.AtelierBridge.switchModule('crm');
      setTimeout(() => document.getElementById('btnOpenAddLead')?.click(), 80);
      return;
    }
    if (action.startsWith('switch-module:')) {
      const mod = action.slice('switch-module:'.length);
      if (window.AtelierBridge && window.AtelierBridge.switchModule) window.AtelierBridge.switchModule(mod);
    }
  }

  function appendAiBubble(roleType, text, sources = [], modeLabel = '', actionButton = null) {
    const feed = document.getElementById('teamAiFeed');
    if (!feed) return null;
    const div = document.createElement('div');
    div.className = `ai-msg ai-${roleType}`;
    const formatted = esc(text)
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\n/g, '<br/>');
    const actHtml = actionButton && actionButton.label
      ? `<div style="margin-top:8px"><button type="button" class="btn btn-primary btn-sm" data-ai-shortcut="${esc(actionButton.action)}">${esc(actionButton.label)}</button></div>`
      : '';
    const srcHtml = sources && sources.length
      ? `<div class="ai-sources">${modeLabel ? `<span>${esc(modeLabel)}</span> · ` : ''}Sursă: ${sources.map(s => `<code>${esc(s)}</code>`).join(', ')}</div>`
      : '';
    div.innerHTML = `<div class="ai-msg-text">${formatted}</div>${actHtml}${srcHtml}`;
    div.querySelector('[data-ai-shortcut]')?.addEventListener('click', (e) => {
      executeAiShortcutAction(e.currentTarget.dataset.aiShortcut);
    });
    feed.appendChild(div);
    feed.scrollTop = feed.scrollHeight;
    return div;
  }

  async function sendTeamAiQuestion(qText) {
    const q = String(qText || '').trim();
    if (!q) return;
    const sendBtn = document.getElementById('btnSendTeamAi');
    appendAiBubble('user', q);
    const pendingEl = appendAiBubble('bot', 'Se gândește pe datele tale...', []);
    if (sendBtn) sendBtn.disabled = true;
    try {
      const res = await apiJson('/api/team-ai/ask', {
        method: 'POST',
        body: JSON.stringify({ question: q, history: teamAiHistory.slice(-14) })
      });
      if (pendingEl) pendingEl.remove();
      teamAiHistory.push({ role: 'user', text: q });
      teamAiHistory.push({ role: 'assistant', text: res.answer || '' });
      if (teamAiHistory.length > 20) teamAiHistory = teamAiHistory.slice(-20);
      appendAiBubble('bot', res.answer, res.sources || [], res.llmUsed ? res.mode : '', res.actionButton || null);
      if (res.needsApiKey && currentUser.isAdmin && !res.found) {
        document.getElementById('teamAiCfgBox')?.classList.remove('hidden');
      }
    } catch (err) {
      if (pendingEl) pendingEl.remove();
      appendAiBubble('bot', 'Eroare asistent: ' + err.message, []);
    } finally {
      if (sendBtn) sendBtn.disabled = false;
    }
  }

  document.getElementById('btnResetTeamAi')?.addEventListener('click', () => {
    teamAiHistory = [];
    const feed = document.getElementById('teamAiFeed');
    if (feed) {
      feed.innerHTML = '<div class="ai-msg ai-bot"><div class="ai-msg-text">Conversație nouă pornită! Întreabă-mă orice despre lead-urile, clienții, ofertele sau procedurile tale reale.</div></div>';
    }
  });

  document.getElementById('btnToggleTeamAiCfg')?.addEventListener('click', () => {
    document.getElementById('teamAiCfgBox')?.classList.toggle('hidden');
  });

  document.getElementById('btnTestTeamAi')?.addEventListener('click', async () => {
    const msgEl = document.getElementById('teamAiCfgMsg');
    if (msgEl) msgEl.textContent = 'Se testează conexiunea live cu AI-ul...';
    try {
      const res = await apiJson('/api/team-ai/test', { method: 'POST', body: '{}' });
      if (res.ok) {
        if (msgEl) msgEl.innerHTML = `<strong style="color:#166534">✓ Conectat: ${esc(res.mode)}</strong> (variabilă: <code>${esc(res.matchedEnvVar || '')}</code>)`;
        toast(`AI conectat: ${res.mode}`, 'success');
      } else {
        if (msgEl) msgEl.innerHTML = `<strong style="color:#991b1b">✗ Eroare AI:</strong> ${esc(res.error)}`;
        toast('Test AI eșuat — vezi mesajul din panoul ⚙️.', 'error');
      }
      refreshTeamAiStatus();
    } catch (err) {
      if (msgEl) msgEl.textContent = 'Eroare test: ' + err.message;
    }
  });

  document.getElementById('btnSaveTeamAiCfg')?.addEventListener('click', async () => {
    const prov = document.getElementById('teamAiProvSel')?.value || 'gemini';
    const keyInp = document.getElementById('teamAiKeyInput');
    const msgEl = document.getElementById('teamAiCfgMsg');
    const apiKey = keyInp?.value.trim() || '';
    if (!apiKey) { toast('Introdu cheia API sau URL-ul Ollama.', 'info'); return; }
    try {
      const res = await apiJson('/api/team-ai/config', {
        method: 'POST',
        body: JSON.stringify({ provider: prov, apiKey })
      });
      if (keyInp) keyInp.value = '';
      if (msgEl) msgEl.textContent = `✓ Activat ${String(res.activeProvider).toUpperCase()} (${res.activeModel})! Salvat și în .env local. Pe Render setează ${res.envVarName}.`;
      toast(`AI conversațional activat: ${String(res.activeProvider).toUpperCase()}!`, 'success');
      refreshTeamAiStatus();
      setTimeout(() => document.getElementById('teamAiCfgBox')?.classList.add('hidden'), 1800);
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  // Evenimente UI
  document.querySelectorAll('.module-btn[data-module="governance"]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (window.AtelierBridge) window.AtelierBridge.switchModule('governance');
    });
  });

  window.addEventListener('atelier:module-changed', (e) => {
    if (e.detail && e.detail.module === 'governance') loadGovernanceOverview();
  });

  document.getElementById('btnRunDailySweep')?.addEventListener('click', async () => {
    const btn = document.getElementById('btnRunDailySweep');
    btn.disabled = true;
    try {
      const res = await apiJson('/api/governance/daily-sweep', { method: 'POST', body: '{}' });
      toast(`Sweep executat: ${res.autoBlocked || 0} proiecte SLA blocate automat, ${res.retryRes?.processed || 0} retry-uri procesate.`, 'success');
      loadGovernanceOverview();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      btn.disabled = false;
    }
  });

  document.getElementById('kbSaveForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await apiJson('/api/knowledge', {
        method: 'POST',
        body: JSON.stringify({
          fileName: document.getElementById('kbFileName').value.trim(),
          title: document.getElementById('kbTitle').value.trim(),
          status: document.getElementById('kbStatus').value,
          role: document.getElementById('kbRole').value,
          body: document.getElementById('kbBody').value
        })
      });
      toast(`Regulă salvată în data/knowledge/${res.saved.file}!`, 'success');
      loadKnowledgeFiles();
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  const aiDrawer = document.getElementById('teamAiDrawer');
  document.getElementById('btnOpenTeamAi')?.addEventListener('click', () => {
    aiDrawer?.classList.toggle('hidden');
    if (aiDrawer && !aiDrawer.classList.contains('hidden')) refreshTeamAiStatus();
  });
  document.getElementById('btnCloseTeamAi')?.addEventListener('click', () => aiDrawer?.classList.add('hidden'));
  document.getElementById('teamAiForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = document.getElementById('teamAiInput');
    if (!inp || !inp.value.trim()) return;
    const q = inp.value.trim();
    inp.value = '';
    sendTeamAiQuestion(q);
  });
  document.querySelectorAll('[data-ai-quick]').forEach(b => {
    b.addEventListener('click', () => sendTeamAiQuestion(b.dataset.aiQuick));
  });

  initRoleAndFlags().then(refreshTeamAiStatus);
});
