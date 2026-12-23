// Modul Izolat: 🛡️ Boost Lead-uri & Automatizare Asigurări (RCA / CASCO / PAD / Flote)
document.addEventListener('DOMContentLoaded', () => {
  const view = document.getElementById('view-insurance');
  if (!view) return;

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

  async function copyText(txt, okMsg = 'Copiat!') {
    try {
      await navigator.clipboard.writeText(txt);
      toast(okMsg, 'success');
    } catch {
      toast('Nu am putut copia automat — selectează manual.', 'info');
    }
  }

  // Sub-tab switcher
  const tabs = view.querySelectorAll('[data-ins-tab]');
  const panels = view.querySelectorAll('[data-ins-panel]');
  tabs.forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.insTab;
      tabs.forEach(b => b.classList.toggle('active', b === btn));
      panels.forEach(p => p.classList.toggle('hidden', p.dataset.insPanel !== target));
    });
  });

  function urgencyBadge(u, lbl) {
    if (u === 'EXPIRED' || u === 'CRITICAL') return `<span class="unused-badge-crit">${esc(lbl)}</span>`;
    if (u === 'SOON' || u === 'NEW') return `<span class="unused-badge-warn">${esc(lbl)}</span>`;
    return `<span class="unused-badge-ok">${esc(lbl)}</span>`;
  }

  async function loadInsuranceData() {
    const city = document.getElementById('insCampCity')?.value.trim() || 'Focșani';
    const county = document.getElementById('insCampCounty')?.value.trim() || 'Vrancea';
    try {
      const res = await fetch(`/api/insurance/leads?city=${encodeURIComponent(city)}&county=${encodeURIComponent(county)}`);
      const d = await res.json();
      if (!res.ok || !d.success) throw new Error(d.error || 'Eroare încărcare');

      const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = String(v); };
      setT('insKpiTotal', d.total || 0);
      setT('insKpiDue14', d.due14 || 0);
      setT('insKpiDue30', d.due30 || 0);
      setT('insKpiFuture', (d.futurePipeline || 0) + (d.freshNew || 0));

      // 1. Radar list
      const listEl = document.getElementById('insRadarList');
      const rows = d.leads || [];
      if (listEl) {
        if (!rows.length) {
          listEl.innerHTML = `<div class="empty-state"><p>Nu ai încă lead-uri de asigurări. Trimite link-ul <code>${esc(location.origin)}/asigurari</code> pe Facebook / WhatsApp Status sau adaugă primul client în formularul de mai sus!</p></div>`;
        } else {
          listEl.innerHTML = `<div style="display:flex;flex-direction:column;gap:8px">` + rows.map(r => `
            <div class="niche-target-row">
              <div>
                ${urgencyBadge(r.urgency, r.urgencyLabel)}
                <strong style="margin-left:6px">${esc(r.nume)}</strong>
                <span class="hint">· ${esc(r.policyType)} ${r.plateOrAsset ? '· ' + esc(r.plateOrAsset) : ''} · ${esc(r.county || '')}</span>
                <div class="hint" style="margin-top:3px">
                  Tel: <strong>${esc(r.telefon)}</strong>
                  ${r.expiryDate ? ` · Expiră: <strong>${esc(r.expiryDate)}</strong> (Reminder T-14z: ${esc(r.reminderDate)})` : ' · Fără dată expirare'}
                  ${r.notes ? ' · ' + esc(r.notes) : ''}
                </div>
              </div>
              <div class="niche-target-acts">
                ${r.whatsappUrl ? `<a class="btn btn-primary btn-sm" href="${esc(r.whatsappUrl)}" target="_blank" rel="noopener">↗ Reminder WhatsApp</a>` : ''}
                <button type="button" class="btn btn-secondary btn-sm" data-ins-renew="${esc(r.id)}">✓ Reînnoit (+12 luni)</button>
                <button type="button" class="btn btn-ghost btn-sm" data-ins-del="${esc(r.id)}" title="Șterge">&times;</button>
              </div>
            </div>
          `).join('') + `</div>`;

          listEl.querySelectorAll('[data-ins-renew]').forEach(b => {
            b.addEventListener('click', async () => {
              b.disabled = true;
              try {
                const rr = await fetch(`/api/insurance/leads/${encodeURIComponent(b.dataset.insRenew)}/renew`, { method: 'POST' });
                const rd = await rr.json();
                if (!rr.ok || !rd.success) throw new Error(rd.error || 'Eroare');
                toast(`Reînnoit! Noua scadență: ${rd.entry.expiryDate}`, 'success');
                loadInsuranceData();
              } catch (err) { toast(err.message, 'error'); b.disabled = false; }
            });
          });

          listEl.querySelectorAll('[data-ins-del]').forEach(b => {
            b.addEventListener('click', async () => {
              try {
                await fetch(`/api/insurance/leads/${encodeURIComponent(b.dataset.insDel)}`, { method: 'DELETE' });
                toast('Șters din radar.', 'info');
                loadInsuranceData();
              } catch {}
            });
          });
        }
      }

      // 2. Postări Boost
      const campEl = document.getElementById('insCampaignsList');
      if (campEl && Array.isArray(d.campaigns)) {
        campEl.innerHTML = d.campaigns.map((c, i) => `
          <div class="unused-subcard">
            <div class="block-head" style="margin-bottom:6px;flex-wrap:wrap;gap:6px">
              <div>
                <strong>${esc(c.title)}</strong>
                <div class="hint">${esc(c.channel)} — ${esc(c.whyItWorks)}</div>
              </div>
              <button type="button" class="btn btn-primary btn-sm" data-ins-copy-camp="${i}">Copiază Text Postare</button>
            </div>
            <pre class="kit-pre" style="white-space:pre-wrap;margin:0">${esc(c.copy)}</pre>
          </div>
        `).join('');
        campEl.querySelectorAll('[data-ins-copy-camp]').forEach(b => {
          b.addEventListener('click', () => {
            const c = d.campaigns[Number(b.dataset.insCopyCamp)];
            if (c) copyText(c.copy, 'Textul postării Boost Asigurări a fost copiat!');
          });
        });
      }
    } catch (err) {
      const listEl = document.getElementById('insRadarList');
      if (listEl) listEl.innerHTML = `<div class="hint" style="color:#991b1b">${esc(err.message)}</div>`;
    }
  }

  document.getElementById('insQuickAddForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/insurance/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nume: document.getElementById('insAddName').value.trim(),
          telefon: document.getElementById('insAddPhone').value.trim(),
          policyType: document.getElementById('insAddType').value,
          expiryDate: document.getElementById('insAddExpiry').value,
          plateOrAsset: document.getElementById('insAddAsset').value.trim(),
          county: document.getElementById('insAddCounty').value.trim(),
          notes: document.getElementById('insAddNotes').value.trim()
        })
      });
      const d = await res.json();
      if (!res.ok || !d.success) throw new Error(d.error || 'Eroare salvare');
      e.target.reset();
      toast('Client/poliță adăugat în Radarul de Expirări!', 'success');
      loadInsuranceData();
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  document.getElementById('btnInsRefresh')?.addEventListener('click', loadInsuranceData);
  document.getElementById('btnInsRebuildCamps')?.addEventListener('click', loadInsuranceData);
  document.getElementById('btnInsCopyPublicUrl')?.addEventListener('click', () => {
    copyText(`${location.origin}/asigurari`, 'Link-ul /asigurari a fost copiat! Gata de postat pe Facebook / WhatsApp.');
  });

  // Tab 3: Caută Flote Auto B2B
  async function loadFleetCounties() {
    const sel = document.getElementById('insFleetCounty');
    if (!sel || sel.options.length > 2) return;
    try {
      const r = await fetch('/api/prospect/meta').then(x => x.json());
      const list = Array.isArray(r.counties) ? r.counties : ['Vrancea', 'Buzău', 'Brăila', 'Galați', 'Bacău', 'București'];
      sel.innerHTML = list.map(c => `<option value="${esc(c)}" ${c === 'Vrancea' ? 'selected' : ''}>${esc(c)}</option>`).join('');
    } catch {
      sel.innerHTML = '<option value="Vrancea">Vrancea</option><option value="Buzău">Buzău</option><option value="Galați">Galați</option>';
    }
  }

  document.getElementById('btnInsSearchFleets')?.addEventListener('click', async () => {
    const btn = document.getElementById('btnInsSearchFleets');
    const out = document.getElementById('insFleetResults');
    btn.disabled = true;
    btn.textContent = 'Caut firme cu flote...';
    out.innerHTML = '<div class="hint">Se caută firme cu autoutilitare și flote auto în județul ales...</div>';
    try {
      const res = await fetch('/api/insurance/search-fleets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          county: document.getElementById('insFleetCounty')?.value || 'Vrancea',
          city: document.getElementById('insFleetCity')?.value.trim() || '',
          fleetNiche: document.getElementById('insFleetNiche')?.value || 'depozite_hale',
          onlyWithPhone: Boolean(document.getElementById('insFleetOnlyPhone')?.checked),
          limit: 15
        })
      });
      const d = await res.json();
      if (!res.ok || !d.success) throw new Error(d.error || 'Eroare căutare');
      const rows = d.results || [];
      if (!rows.length) {
        out.innerHTML = '<div class="hint">Niciun rezultat pe acest filtru — debifează „Doar cu telefon” sau alege altă categorie.</div>';
        return;
      }
      out.innerHTML = `<div class="hint" style="margin-bottom:8px">Găsite <strong>${rows.length} firme</strong> cu potențial de flotă auto în <strong>${esc(d.queryLabel)}</strong>:</div>` +
        `<div style="display:flex;flex-direction:column;gap:8px">` + rows.map((r, i) => `
          <div class="niche-target-row">
            <div>
              <strong>${esc(r.numeFirma)}</strong> <span class="hint">· ${esc(r.domeniu || '')} · ${esc(r.localitate || r.judet || '')}</span>
              <div class="hint">${esc(r.adresa || '—')} ${r.telefon ? '· Tel: ' + esc(r.telefon) : ''}</div>
            </div>
            <div class="niche-target-acts">
              ${r.whatsappUrl ? `<a class="btn btn-primary btn-sm" href="${esc(r.whatsappUrl)}" target="_blank" rel="noopener">↗ WhatsApp Flotă</a>` : ''}
              <button type="button" class="btn btn-secondary btn-sm" data-ins-save-fleet="${i}">✓ Salvează în CRM</button>
            </div>
          </div>
        `).join('') + `</div>`;

      out.querySelectorAll('[data-ins-save-fleet]').forEach(b => {
        b.addEventListener('click', async () => {
          const r = rows[Number(b.dataset.insSaveFleet)];
          if (!r) return;
          b.disabled = true;
          try {
            const sr = await fetch('/api/leads', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                numeFirma: r.numeFirma,
                judet: r.judet || 'Vrancea',
                localitate: r.localitate || '',
                domeniu: 'Flotă Auto B2B — Asigurări',
                telefon: r.telefon || '',
                adresa: r.adresa || '',
                websiteUrl: r.websiteUrl || '',
                eticheta: '🚛 Țintă Flotă Asigurări',
                statusLead: 'De sunat',
                note: 'Țintă asigurare flotă RCA / CASCO / CMR + calendar gratuit scadențe'
              })
            });
            const sj = await sr.json();
            if (!sr.ok || !sj.success) throw new Error(sj.error || 'Eroare');
            b.textContent = '✓ În CRM';
            toast(`Salvat în CRM: ${r.numeFirma}`, 'success');
            if (window.AtelierBridge && window.AtelierBridge.loadLeads) window.AtelierBridge.loadLeads();
          } catch (err) { b.disabled = false; toast(err.message, 'error'); }
        });
      });
    } catch (err) {
      out.innerHTML = `<div class="hint" style="color:#991b1b">${esc(err.message)}</div>`;
    } finally {
      btn.disabled = false;
      btn.textContent = '🔎 Caută Flote B2B →';
    }
  });

  // Tab 4: White-Label Link & Widget HTML
  function updateWhiteLabelLink() {
    const agent = document.getElementById('insWlAgent')?.value.trim() || '';
    const tel = document.getElementById('insWlTel')?.value.trim() || '';
    const city = document.getElementById('insWlCity')?.value.trim() || '';
    const params = new URLSearchParams();
    if (agent) params.set('agent', agent);
    if (tel) params.set('tel', tel);
    if (city) params.set('oras', city);
    const qs = params.toString();
    const url = `${location.origin}/asigurari${qs ? '?' + qs : ''}`;
    const out = document.getElementById('insWlUrlOut');
    const openBtn = document.getElementById('btnInsOpenWl');
    if (out) out.value = url;
    if (openBtn) openBtn.href = url;
    return url;
  }

  ['insWlAgent', 'insWlTel', 'insWlCity'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', updateWhiteLabelLink);
  });
  document.getElementById('btnInsCopyWl')?.addEventListener('click', () => {
    copyText(updateWhiteLabelLink(), 'Link-ul personalizat White-Label /asigurari a fost copiat!');
  });
  document.getElementById('btnInsCopyWidget')?.addEventListener('click', () => {
    const origin = location.origin;
    const agent = document.getElementById('insWlAgent')?.value.trim() || 'Asigurări';
    const html = `<!-- Widget Captare Lead-uri Asigurări & Reminder Expirare (Atelier Web) -->
<form id="aw-ins-widget" style="max-width:440px;border:1.5px solid #141414;padding:20px;background:#fff;font-family:Inter,sans-serif">
  <div style="font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#666">OFERTĂ RAPIDĂ + REMINDER GRATUIT EXPIRARE</div>
  <h3 style="margin:6px 0 8px;font-size:20px">Primește ofertă RCA / CASCO / Locuință pe WhatsApp</h3>
  <select name="policyType" style="width:100%;padding:9px;margin-bottom:8px;border:1px solid #ccc"><option>RCA Auto</option><option>CASCO</option><option>Locuință (PAD + Fac.)</option><option>Flotă Auto Firmă</option></select>
  <input name="nume" required placeholder="Nume și prenume" style="width:100%;padding:9px;margin-bottom:8px;border:1px solid #ccc;box-sizing:border-box">
  <input name="telefon" required placeholder="Telefon WhatsApp (07xx xxx xxx)" style="width:100%;padding:9px;margin-bottom:8px;border:1px solid #ccc;box-sizing:border-box">
  <label style="font-size:11.5px;color:#555">Data expirării poliței actuale (opțional, pt. reminder gratuit T-14 zile):</label>
  <input name="expiryDate" type="date" style="width:100%;padding:9px;margin:4px 0 10px;border:1px solid #ccc;box-sizing:border-box">
  <button type="submit" style="width:100%;padding:11px;background:#141414;color:#fff;border:none;font-weight:600;cursor:pointer">TRIMITE CEREREA →</button>
  <div id="awInsMsg" style="font-size:12.5px;margin-top:8px"></div>
</form>
<script>document.getElementById('aw-ins-widget').onsubmit=async function(e){e.preventDefault();var f=new FormData(this);var r=await fetch('${origin}/api/public/insurance-lead',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({policyType:f.get('policyType'),nume:f.get('nume'),telefon:f.get('telefon'),expiryDate:f.get('expiryDate'),agentName:${JSON.stringify(agent)},source:'Widget Extern'})});var d=await r.json().catch(function(){return{};});awInsMsg.textContent=d.success?'✓ Cerere salvată! Revenim pe WhatsApp.':'Eroare la trimitere.';};</script>`;
    copyText(html, 'Widget-ul HTML pentru Asigurări a fost copiat!');
  });

  updateWhiteLabelLink();
  window.addEventListener('atelier:module-changed', (e) => {
    if (e.detail && e.detail.module === 'insurance') {
      loadInsuranceData();
      loadFleetCounties();
    }
  });
});
