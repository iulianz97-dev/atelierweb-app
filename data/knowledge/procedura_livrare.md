---
status: active
role: all
title: Procedură Livrare, Portal Client & Acte Adiționale
---
# Procedură Livrare & Scut SLA

1. **Deblocare Portal Client:** După acceptarea ofertei online (status `SIGNED_UNPAID`), portalul `/portal/<token>` rămâne în mod previzualizare/plată până la confirmarea avansului de către Admin (`PAID_ONBOARDING`).
2. **Escaladare lipsă materiale (Scut SLA):**
   - **+48h de la plată** fără CUI/poze/servicii: reminder prietenos cu link direct spre portal.
   - **+5 zile fără materiale critice:** statusul trece automat în `BLOCKED_BY_CLIENT` și cronometrul intern de livrare îngheață.
   - **+10 zile blocat:** escaladare la Admin pentru apel de 2 minute sau lansare cu date publice.
3. **Modificări cerute pe WhatsApp în afara portalului:** Orice modificare de scope sau serviciu nou se înregistrează prin **Portal Client** sau ca **Act Adițional** legat de hash-ul SHA-256 al contractului inițial — nu se livrează gratuit ca „suport”.
4. **QA Pre-Lansare:** Înainte de marcarea livrării la 100%, se rulează verificarea automată de 14 criterii (SSL, ANPC SAL, GDPR, Cookie v2, CUI, SEO, OWASP).
