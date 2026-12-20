'use strict';

/**
 * Atelier Web v5.2 — Studio Reclame Video Minimaliste (Modul Izolat Additive-Only)
 * 1. Director Creativ AI Minimalist (Gemini / OpenAI cu fallback determinist pe nișă -> 3 variante × 4 scene)
 * 2. Motor B-Roll Liber (Pexels Video API + Pixabay Video API, licență comercială liberă)
 * 3. Motor Randare 3-Niveluri (Creatomate / Shotstack Cloud API  |  FFmpeg Worker separat max 1 job  |  Browser Canvas 0€)
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn, spawnSync } = require('child_process');
const opsCore = require('./ops-core');

const VIDEOS_DIR = path.join(opsCore.ROOT_DIR, 'videos');
const VIDEO_JOBS_FILE = path.join(opsCore.QUEUE_DIR, 'video_jobs.json');

if (!fs.existsSync(VIDEOS_DIR)) fs.mkdirSync(VIDEOS_DIR, { recursive: true });
if (!fs.existsSync(VIDEO_JOBS_FILE)) opsCore.writeJsonAtomic(VIDEO_JOBS_FILE, []);

let cachedFfmpegAvailable = null;
let activeLocalRenders = 0;

function hasFfmpeg() {
  if (cachedFfmpegAvailable !== null) return cachedFfmpegAvailable;
  try {
    const r = spawnSync('ffmpeg', ['-version'], { stdio: 'ignore', timeout: 3000 });
    cachedFfmpegAvailable = r.status === 0;
  } catch {
    cachedFfmpegAvailable = false;
  }
  return cachedFfmpegAvailable;
}

function getVideoStudioStatus() {
  const hasPexels = Boolean((process.env.PEXELS_API_KEY || '').trim());
  const hasPixabay = Boolean((process.env.PIXABAY_API_KEY || '').trim());
  const hasCoverr = Boolean((process.env.COVERR_API_KEY || '').trim());
  const hasCreatomate = Boolean((process.env.CREATOMATE_API_KEY || '').trim());
  const hasShotstack = Boolean((process.env.SHOTSTACK_API_KEY || '').trim());
  const hasLlm = Boolean((process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY || '').trim());
  const ffmpeg = hasFfmpeg();

  const preferredRenderer = (process.env.VIDEO_RENDERER || 'auto').toLowerCase().trim();
  let activeRenderer = 'browser_canvas';
  if (preferredRenderer === 'creatomate' || (preferredRenderer === 'auto' && hasCreatomate)) activeRenderer = 'creatomate';
  else if (preferredRenderer === 'shotstack' || (preferredRenderer === 'auto' && hasShotstack)) activeRenderer = 'shotstack';
  else if (preferredRenderer === 'ffmpeg' || (preferredRenderer === 'auto' && ffmpeg)) activeRenderer = 'ffmpeg';

  return {
    enabled: (process.env.ENABLE_VIDEO_STUDIO || 'true').toLowerCase() !== 'false',
    activeRenderer,
    providers: {
      llm: hasLlm ? (process.env.GEMINI_API_KEY ? 'gemini' : 'openai') : 'builtin-minimalist',
      stock: hasPixabay ? 'pixabay' : (hasCoverr ? 'coverr' : (hasPexels ? 'pexels' : 'openverse-free')),
      hasPexels,
      hasPixabay,
      hasCoverr,
      hasOpenverse: true,
      hasCreatomate,
      hasShotstack,
      hasFfmpeg: ffmpeg
    }
  };
}

function norm(s) {
  return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function detectNicheBroll(niche = '') {
  const d = norm(niche);
  if (/salon|coafor|beauty|estet|cosmetic|manichiur|frizer|spa/.test(d)) {
    return {
      q1: 'minimalist beauty salon interior aesthetic',
      q2: 'hair styling woman salon slow motion',
      q3: 'woman smiling modern mirror skincare',
      q4: 'smartphone booking calendar minimalist coffee'
    };
  }
  if (/auto|service|vulcaniz|mecanic|itp/.test(d)) {
    return {
      q1: 'modern car garage workshop clean',
      q2: 'car mechanic checking engine professional',
      q3: 'clean car wheel driving city road',
      q4: 'driver holding car keys smiling'
    };
  }
  if (/clinic|stomat|dent|medic|kineto|vet|optica/.test(d)) {
    return {
      q1: 'modern minimalist medical clinic interior',
      q2: 'dentist doctor consultation patient calm',
      q3: 'happy healthy smile closeup natural light',
      q4: 'clean reception desk appointment phone'
    };
  }
  if (/restaurant|bistro|cafe|pizza|cofet|hotel|pensiun|horeca/.test(d)) {
    return {
      q1: 'minimalist restaurant interior warm light',
      q2: 'chef plating gourmet dish slow motion',
      q3: 'barista pouring coffee aesthetic cafe',
      q4: 'friends dining table warm atmosphere'
    };
  }
  if (/construct|mobil|instal|amenaj|design|arhitect/.test(d)) {
    return {
      q1: 'minimalist architectural interior design',
      q2: 'architect reviewing blueprint modern desk',
      q3: 'carpenter craftsman modern furniture detail',
      q4: 'modern living room sunlight aesthetic'
    };
  }
  return {
    q1: 'minimalist modern office workspace aesthetic',
    q2: 'entrepreneur working laptop clean desk',
    q3: 'handshake business meeting natural light',
    q4: 'smartphone notification modern desk coffee'
  };
}

/**
 * Fallback creativ determinist (3 variante minimaliste cu impact adaptate pe firmă, oraș, nișă și prompt).
 */
function buildBuiltinVariants({ firmName, city, niche, cta, prompt }) {
  const firm = firmName || 'Atelier Web';
  const loc = city || 'orașul tău';
  const action = cta || 'Programează-te acum';
  const b = detectNicheBroll(niche || prompt);
  const customHook = prompt && prompt.trim().length > 6 ? prompt.trim().slice(0, 56) : '';

  return [
    {
      id: 'var_editorial',
      name: 'Varianta A — Editorial Minimalist',
      style: 'Ritm calm · Tipografie de galerie · Contrast ridicat',
      mood: 'calm-minimal',
      scenes: [
        { id: 's1', durationSec: 3, text: customHook || `${firm.toUpperCase()}`, subtext: `${loc} · Calitate fără compromis`, brollQueryEn: b.q1, voiceoverRo: `Descoperă standardul ${firm} în ${loc}.` },
        { id: 's2', durationSec: 3, text: 'DETALII CARE SE VĂD.', subtext: niche || 'Servicii gândite pentru tine', brollQueryEn: b.q2, voiceoverRo: 'Fiecare detaliu contează atunci când alegi profesioniști.' },
        { id: 's3', durationSec: 3, text: 'TIMPUL TĂU CONTEAZĂ.', subtext: 'Rapid, curat, fără așteptare', brollQueryEn: b.q3, voiceoverRo: 'Rezultate clare, program simplu și zero griji.' },
        { id: 's4', durationSec: 3, text: action.toUpperCase(), subtext: `${firm} · ${loc}`, brollQueryEn: b.q4, voiceoverRo: `${action} direct pe site sau WhatsApp.` }
      ]
    },
    {
      id: 'var_impact',
      name: 'Varianta B — Impact Direct (Problemă → Soluție)',
      style: 'Hook puternic · Ritm alert 12s · Ideal Meta/TikTok Ads',
      mood: 'bold-punch',
      scenes: [
        { id: 's1', durationSec: 2.5, text: 'TE-AI SĂTURAT DE PROMISIUNI?', subtext: `În ${loc} poți alege mai bine`, brollQueryEn: b.q1, voiceoverRo: `Cauți seriozitate reală în ${loc}?` },
        { id: 's2', durationSec: 3, text: 'CLARITATE. CALITATE. RESPECT.', subtext: `${firm} — standard modern`, brollQueryEn: b.q2, voiceoverRo: `La ${firm} primești exact ce ai stabilit, la timp.` },
        { id: 's3', durationSec: 3, text: 'FĂRĂ TIMP PIERDUT.', subtext: 'Confirmare rapidă pe telefon', brollQueryEn: b.q3, voiceoverRo: 'Simplu de rezervat, transparent la preț.' },
        { id: 's4', durationSec: 3.5, text: action.toUpperCase(), subtext: `Scrie-ne acum · ${firm}`, brollQueryEn: b.q4, voiceoverRo: `Apasă link-ul și ${action.toLowerCase()}.` }
      ]
    },
    {
      id: 'var_local',
      name: 'Varianta C — Local & Încredere',
      style: 'Apropiere locală · Focus pe oraș & recenzii',
      mood: 'warm-local',
      scenes: [
        { id: 's1', durationSec: 3, text: `ALEGEREA #1 ÎN ${loc.toUpperCase()}`, subtext: niche || 'Recomandat de clienți locali', brollQueryEn: b.q3, voiceoverRo: `De ce ne aleg clienții din ${loc}?` },
        { id: 's2', durationSec: 3, text: 'EXPERIENȚĂ & TRANSPARENȚĂ', subtext: 'Fără costuri ascunse', brollQueryEn: b.q2, voiceoverRo: 'Prețuri clare de la început și atenție reală.' },
        { id: 's3', durationSec: 3, text: 'GATA CÂND AI NEVOIE.', subtext: 'Răspuns rapid în aceeași zi', brollQueryEn: b.q1, voiceoverRo: 'Suntem aproape de tine și răspundem rapid.' },
        { id: 's4', durationSec: 3, text: action.toUpperCase(), subtext: `${firm} · ${loc}`, brollQueryEn: b.q4, voiceoverRo: `Contactează ${firm} chiar azi.` }
      ]
    }
  ];
}

/**
 * Director Creativ AI Specializat pe Reclame Minimaliste (strict JSON -> fallback determinist).
 */
async function tryAiCreativeDirector({ firmName, city, niche, cta, prompt, format }) {
  const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
  const openaiKey = (process.env.OPENAI_API_KEY || '').trim();
  if (!geminiKey && !openaiKey) return null;

  const sys =
    `Ești un Director Creativ specializat exclusiv în reclame video minimaliste de mare impact (estetică Apple/editorial, 12-15 secunde, format ${format}).\n` +
    `Generează EXACT 3 variante distincte în limba română (cu diacritice corecte), fiecare cu EXACT 4 scene scurte (2.5-3.5 secunde).\n` +
    `REGULI STRICTE:\n` +
    `- text: MAXIM 5-6 cuvinte de impact, MAJUSCULE, fără clișee ieftine.\n` +
    `- subtext: MAXIM 7 cuvinte clare.\n` +
    `- brollQueryEn: 3-5 cuvinte în ENGLEZĂ pentru căutare video stock pe Pexels (ex: "minimalist beauty salon slow motion").\n` +
    `- Returnează STRICT JSON valid cu schema: {"variants":[{"id":"var_a","name":"...","style":"...","mood":"calm-minimal","scenes":[{"id":"s1","durationSec":3,"text":"...","subtext":"...","brollQueryEn":"...","voiceoverRo":"..."}]}]}`;

  const userPrompt = `Firmă: ${firmName || 'Afacere locală'}\nOraș: ${city || 'România'}\nDomeniu: ${niche || 'Servicii'}\nCTA: ${cta || 'Contactează-ne'}\nPrompt suplimentar angajat: ${prompt || 'Reclamă minimalistă curată cu impact maxim.'}`;

  try {
    let rawJson = '';
    if (geminiKey) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(geminiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: `${sys}\n\n${userPrompt}` }] }],
          generationConfig: { temperature: 0.55, maxOutputTokens: 1200, responseMimeType: 'application/json' }
        }),
        signal: AbortSignal.timeout(9000)
      });
      if (!res.ok) return null;
      const d = await res.json();
      rawJson = d?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    } else if (openaiKey) {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${openaiKey}` },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          temperature: 0.55,
          response_format: { type: 'json_object' },
          messages: [{ role: 'system', content: sys }, { role: 'user', content: userPrompt }]
        }),
        signal: AbortSignal.timeout(9000)
      });
      if (!res.ok) return null;
      const d = await res.json();
      rawJson = d?.choices?.[0]?.message?.content || '';
    }
    const parsed = JSON.parse(rawJson);
    if (Array.isArray(parsed.variants) && parsed.variants.length >= 2) {
      return parsed.variants.slice(0, 3);
    }
  } catch {}
  return null;
}

/**
 * Căutare B-roll & Vizuale 100% libere comercial:
 * 1. Pixabay Video API (instant key, gratuit)
 * 2. Coverr Video API (gratuit, HD/4K)
 * 3. Pexels Video API (dacă există deja cheie)
 * 4. Openverse API (WordPress.org — ZERO cheie API, imagini comerciale CC0/BY pt. Ken Burns HD)
 */
async function searchStockBroll(query, format = '9:16', perPage = 6) {
  const q = String(query || 'minimalist workspace').trim().slice(0, 80);
  const isPortrait = format === '9:16';
  const pixabayKey = (process.env.PIXABAY_API_KEY || '').trim();
  const coverrKey = (process.env.COVERR_API_KEY || '').trim();
  const pexelsKey = (process.env.PEXELS_API_KEY || '').trim();

  if (pixabayKey) {
    // Pixabay face AND strict pe toate cuvintele — dacă interogarea de 4-5 cuvinte nu dă rezultate, reluăm pe primele 2 cuvinte
    const words = q.split(/\s+/).filter(w => w.length > 2 && !/^(minimalist|aesthetic|slow|motion|modern)$/i.test(w));
    const candidates = [q];
    if (words.length >= 2) candidates.push(words.slice(0, 2).join(' '));
    if (words.length >= 1) candidates.push(words[0]);
    for (const term of [...new Set(candidates)]) {
      try {
        const url = `https://pixabay.com/api/videos/?key=${encodeURIComponent(pixabayKey)}&q=${encodeURIComponent(term)}&per_page=${Math.min(10, perPage)}`;
        const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
        if (res.ok) {
          const data = await res.json();
          const clips = (data.hits || []).map(h => {
            const best = (h.videos && (h.videos.medium || h.videos.small || h.videos.large)) || null;
            if (!best || !best.url) return null;
            return {
              id: `pixabay_${h.id}`,
              source: 'Pixabay Video (Liber)',
              mediaType: 'video',
              videoUrl: best.url,
              thumbUrl: best.thumbnail || (h.picture_id ? `https://i.vimeocdn.com/video/${h.picture_id}_640x360.jpg` : ''),
              width: best.width || 1280,
              height: best.height || 720,
              duration: h.duration || 6
            };
          }).filter(Boolean);
          if (clips.length) return { source: 'pixabay', clips };
        }
      } catch {}
    }
  }

  if (coverrKey) {
    try {
      const url = `https://api.coverr.co/videos?api_key=${encodeURIComponent(coverrKey)}&query=${encodeURIComponent(q)}&urls=true&page_size=${Math.min(10, perPage)}`;
      const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
      if (res.ok) {
        const data = await res.json();
        const clips = (data.hits || []).map(h => {
          const mp4 = h.urls && (h.urls.mp4 || h.urls.mp4_preview);
          if (!mp4) return null;
          return {
            id: `coverr_${h.id}`,
            source: 'Coverr Video (Liber)',
            mediaType: 'video',
            videoUrl: mp4,
            thumbUrl: h.poster || h.thumbnail || '',
            width: h.max_width || 1280,
            height: h.max_height || 720,
            duration: Math.round(Number(h.duration) || 6)
          };
        }).filter(Boolean);
        if (clips.length) return { source: 'coverr', clips };
      }
    } catch {}
  }

  if (pexelsKey) {
    try {
      const orientation = isPortrait ? 'portrait' : 'landscape';
      const url = `https://api.pexels.com/videos/search?query=${encodeURIComponent(q)}&orientation=${orientation}&per_page=${Math.min(10, perPage)}`;
      const res = await fetch(url, {
        headers: { Authorization: pexelsKey },
        signal: AbortSignal.timeout(8000)
      });
      if (res.ok) {
        const data = await res.json();
        const clips = (data.videos || []).map(v => {
          const files = (v.video_files || []).filter(f => f.file_type === 'video/mp4' && f.link);
          files.sort((a, b) => Math.abs((a.width || 720) - (isPortrait ? 720 : 1280)) - Math.abs((b.width || 720) - (isPortrait ? 720 : 1280)));
          const best = files[0];
          if (!best) return null;
          return {
            id: `pexels_${v.id}`,
            source: 'Pexels Video (Liber)',
            mediaType: 'video',
            videoUrl: best.link,
            thumbUrl: v.image || '',
            width: best.width || (isPortrait ? 720 : 1280),
            height: best.height || (isPortrait ? 1280 : 720),
            duration: v.duration || 5
          };
        }).filter(Boolean);
        if (clips.length) return { source: 'pexels', clips };
      }
    } catch {}
  }

  // Fallback ZERO-KEY: Openverse (WordPress.org) — imagini HD comerciale animate cu Ken Burns
  try {
    const orient = isPortrait ? 'portrait' : 'landscape';
    const url = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(q)}&license_type=commercial,modification&aspect_ratio=${orient}&page_size=${Math.min(10, perPage)}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'AtelierulWebStudio/5.2' },
      signal: AbortSignal.timeout(7000)
    });
    if (res.ok) {
      const data = await res.json();
      const clips = (data.results || []).map(r => {
        const imgUrl = r.url || r.thumbnail;
        if (!imgUrl) return null;
        return {
          id: `openverse_${r.id}`,
          source: 'Openverse HD (0 chei · Liber)',
          mediaType: 'image',
          videoUrl: '',
          thumbUrl: r.thumbnail || imgUrl,
          imageUrl: imgUrl,
          width: r.width || 1200,
          height: r.height || 800,
          duration: 4
        };
      }).filter(Boolean);
      if (clips.length) return { source: 'openverse', clips };
    }
  } catch {}

  return { source: 'none', clips: [] };
}

async function generateMinimalistVariants({ firmName = '', city = '', niche = '', cta = '', prompt = '', format = '9:16', accentColor = '#141414' } = {}) {
  let aiUsed = false;
  let variants = await tryAiCreativeDirector({ firmName, city, niche, cta, prompt, format });
  if (variants) {
    aiUsed = true;
  } else {
    variants = buildBuiltinVariants({ firmName, city, niche, cta, prompt });
  }

  // Îmbogățim scenele cu B-roll real de pe Pixabay/Coverr/Pexels (dacă cheia e configurată)
  const hasStock = Boolean((process.env.PIXABAY_API_KEY || process.env.COVERR_API_KEY || process.env.PEXELS_API_KEY || '').trim());
  const queryCache = new Map();
  if (hasStock) {
    for (const v of variants) {
      for (const sc of (v.scenes || [])) {
        const q = sc.brollQueryEn || 'minimalist modern aesthetic';
        if (!queryCache.has(q)) {
          const found = await searchStockBroll(q, format, 4);
          queryCache.set(q, found.clips || []);
        }
        const clips = queryCache.get(q) || [];
        sc.brollOptions = clips;
        sc.selectedBroll = clips[0] || null;
      }
    }
  } else {
    for (const v of variants) {
      for (const sc of (v.scenes || [])) {
        sc.brollOptions = [];
        sc.selectedBroll = null;
      }
    }
  }

  return {
    aiUsed,
    hasStockApi: hasStock,
    format,
    accentColor,
    variants
  };
}

// ====== MOTOR RANDARE: CREATOMATE / SHOTSTACK / FFMPEG WORKER / BROWSER CANVAS ======
function readJobs() {
  return opsCore.readJsonSafe(VIDEO_JOBS_FILE, []);
}

function saveJob(job) {
  const jobs = readJobs();
  const idx = jobs.findIndex(j => j.id === job.id);
  if (idx >= 0) jobs[idx] = job;
  else jobs.unshift(job);
  opsCore.writeJsonAtomic(VIDEO_JOBS_FILE, jobs.slice(0, 60));
}

function getJob(id) {
  return readJobs().find(j => j.id === id) || null;
}

function listJobs() {
  return readJobs().slice(0, 20);
}

function escapeDrawtext(txt) {
  return String(txt || '')
    .replace(/\\/g, '\\\\')
    .replace(/:/g, '\\:')
    .replace(/'/g, "\\'")
    .replace(/%/g, '\\%');
}

function findSystemFontForFfmpeg() {
  const candidates = [
    'C:/Windows/Fonts/segoeuib.ttf',
    'C:/Windows/Fonts/arialbd.ttf',
    '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
    '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return '';
}

function runFfmpegArgs(args) {
  return new Promise((resolve, reject) => {
    const p = spawn('ffmpeg', args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let errTxt = '';
    p.stderr.on('data', d => { errTxt += d.toString().slice(-500); });
    p.on('error', reject);
    p.on('close', code => {
      if (code === 0) resolve();
      else reject(new Error(`FFmpeg exit ${code}: ${errTxt.slice(-260)}`));
    });
  });
}

async function renderWithFfmpeg(job) {
  if (activeLocalRenders >= 1) {
    throw new Error('O randare FFmpeg rulează deja. Încearcă din nou peste 15 secunde.');
  }
  activeLocalRenders++;
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aw_vid_'));
  try {
    const isPort = job.format === '9:16';
    const W = isPort ? 720 : 1280;
    const H = isPort ? 1280 : 720;
    const fontPath = findSystemFontForFfmpeg();
    const fontOpt = fontPath ? `fontfile='${fontPath.replace(/:/g, '\\:')}':` : '';
    const segPaths = [];

    for (let i = 0; i < job.scenes.length; i++) {
      const sc = job.scenes[i];
      const dur = Math.max(1.5, Math.min(8, Number(sc.durationSec) || 3));
      const segOut = path.join(tmpDir, `seg_${i}.mp4`);
      const mainTxt = escapeDrawtext(sc.text || job.firmName);
      const subTxt = escapeDrawtext(sc.subtext || '');
      const vfText =
        `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},setsar=1,` +
        `drawbox=x=0:y=${Math.round(H * 0.58)}:w=${W}:h=${Math.round(H * 0.28)}:color=black@0.58:t=fill,` +
        `drawtext=${fontOpt}text='${mainTxt}':fontcolor=white:fontsize=${isPort ? 44 : 52}:x=(w-text_w)/2:y=${Math.round(H * 0.64)},` +
        `drawtext=${fontOpt}text='${subTxt}':fontcolor=#E8E5E0:fontsize=${isPort ? 26 : 30}:x=(w-text_w)/2:y=${Math.round(H * 0.72)}`;

      let inputArgs = ['-f', 'lavfi', '-i', `color=c=#181818:s=${W}x${H}:d=${dur}`];
      const clipUrl = sc.selectedBroll && sc.selectedBroll.videoUrl ? sc.selectedBroll.videoUrl : '';
      if (clipUrl && /^https?:\/\//i.test(clipUrl)) {
        try {
          const dl = await fetch(clipUrl, { signal: AbortSignal.timeout(12000) });
          if (dl.ok) {
            const buf = Buffer.from(await dl.arrayBuffer());
            const localClip = path.join(tmpDir, `clip_${i}.mp4`);
            fs.writeFileSync(localClip, buf);
            inputArgs = ['-stream_loop', '-1', '-i', localClip];
          }
        } catch {}
      }

      await runFfmpegArgs([
        '-y', ...inputArgs,
        '-t', String(dur),
        '-vf', vfText,
        '-r', '30',
        '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'veryfast', '-an',
        segOut
      ]);
      segPaths.push(segOut);
    }

    const listFile = path.join(tmpDir, 'concat.txt');
    fs.writeFileSync(listFile, segPaths.map(p => `file '${p.replace(/\\/g, '/')}'`).join('\n'), 'utf8');
    const outFileName = `${opsCore.sanitizeSlug(job.firmName || 'reclama')}-${Date.now()}.mp4`;
    const outPath = path.join(VIDEOS_DIR, outFileName);
    await runFfmpegArgs(['-y', '-f', 'concat', '-safe', '0', '-i', listFile, '-c', 'copy', outPath]);
    return `/videos/${outFileName}`;
  } finally {
    activeLocalRenders = Math.max(0, activeLocalRenders - 1);
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}
  }
}

async function renderWithShotstack(job) {
  const key = (process.env.SHOTSTACK_API_KEY || '').trim();
  const env = (process.env.SHOTSTACK_ENV || 'v1').trim();
  let start = 0;
  const videoClips = [];
  const textClips = [];
  for (const sc of job.scenes) {
    const dur = Math.max(1.5, Math.min(8, Number(sc.durationSec) || 3));
    if (sc.selectedBroll && sc.selectedBroll.videoUrl) {
      videoClips.push({
        asset: { type: 'video', src: sc.selectedBroll.videoUrl, volume: 0 },
        start, length: dur, fit: 'crop', transition: { in: 'fade', out: 'fade' }
      });
    }
    textClips.push({
      asset: {
        type: 'html',
        html: `<div style="font-family:Helvetica,Arial,sans-serif;text-align:center;color:#ffffff;padding:24px;background:rgba(20,20,20,0.62);border:1px solid rgba(255,255,255,0.35)"><div style="font-size:44px;font-weight:700;letter-spacing:3px">${String(sc.text || '').replace(/</g, '')}</div><div style="font-size:24px;color:#E8E5E0;margin-top:8px">${String(sc.subtext || '').replace(/</g, '')}</div></div>`,
        width: job.format === '9:16' ? 960 : 1400,
        height: 260
      },
      start, length: dur, position: 'bottom', offset: { y: 0.14 }
    });
    start += dur;
  }

  const payload = {
    timeline: { background: '#141414', tracks: [{ clips: textClips }, { clips: videoClips }] },
    output: { format: 'mp4', resolution: 'hd', aspectRatio: job.format === '9:16' ? '9:16' : '16:9' }
  };

  const res = await fetch(`https://api.shotstack.io/${env}/render`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': key },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(15000)
  });
  const data = await res.json();
  const renderId = data?.response?.id;
  if (!res.ok || !renderId) throw new Error(data?.message || 'Shotstack render failed');

  // Polling controlat (max 45s)
  for (let i = 0; i < 15; i++) {
    await new Promise(r => setTimeout(r, 3000));
    const st = await (await fetch(`https://api.shotstack.io/${env}/render/${renderId}`, { headers: { 'x-api-key': key } })).json();
    const s = st?.response?.status;
    if (s === 'done' && st?.response?.url) return st.response.url;
    if (s === 'failed') throw new Error(st?.response?.error || 'Randare Shotstack eșuată');
  }
  throw new Error('Timeout randare Shotstack — verifică în dashboard.');
}

async function renderWithCreatomate(job) {
  const key = (process.env.CREATOMATE_API_KEY || '').trim();
  const isPort = job.format === '9:16';
  let time = 0;
  const elements = [];
  for (const sc of job.scenes) {
    const dur = Math.max(1.5, Math.min(8, Number(sc.durationSec) || 3));
    if (sc.selectedBroll && sc.selectedBroll.videoUrl) {
      elements.push({ type: 'video', source: sc.selectedBroll.videoUrl, time, duration: dur, fit: 'cover' });
    }
    elements.push({
      type: 'text',
      text: `${sc.text || ''}\n${sc.subtext || ''}`,
      time, duration: dur,
      y: '72%', width: '86%',
      font_family: 'Inter', font_weight: '600',
      fill_color: '#FFFFFF', background_color: 'rgba(20,20,20,0.62)', background_x_padding: '18%', background_y_padding: '14%',
      x_alignment: '50%', y_alignment: '50%'
    });
    time += dur;
  }

  const res = await fetch('https://api.creatomate.com/v1/renders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      source: { output_format: 'mp4', width: isPort ? 1080 : 1920, height: isPort ? 1920 : 1080, elements }
    }),
    signal: AbortSignal.timeout(45000)
  });
  const data = await res.json();
  const first = Array.isArray(data) ? data[0] : data;
  if (!res.ok || !first?.url) throw new Error(first?.error_message || 'Creatomate render failed');
  return first.url;
}

/**
 * Pornește randarea asincronă pe cel mai bun motor disponibil (Creatomate / Shotstack / FFmpeg / Browser Canvas).
 */
function startRenderJob({ firmName = 'Atelier Web', format = '9:16', accentColor = '#141414', variantName = '', scenes = [] }) {
  const status = getVideoStudioStatus();
  const job = {
    id: 'vid_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
    firmName: String(firmName).slice(0, 100),
    variantName: String(variantName).slice(0, 100),
    format: format === '16:9' ? '16:9' : '9:16',
    accentColor,
    scenes: (Array.isArray(scenes) ? scenes : []).slice(0, 8),
    renderer: status.activeRenderer,
    status: status.activeRenderer === 'browser_canvas' ? 'BROWSER_READY' : 'RENDERING',
    videoUrl: null,
    error: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  saveJob(job);

  if (status.activeRenderer !== 'browser_canvas') {
    (async () => {
      try {
        let outUrl = '';
        if (status.activeRenderer === 'creatomate') outUrl = await renderWithCreatomate(job);
        else if (status.activeRenderer === 'shotstack') outUrl = await renderWithShotstack(job);
        else if (status.activeRenderer === 'ffmpeg') outUrl = await renderWithFfmpeg(job);
        job.status = 'DONE';
        job.videoUrl = outUrl;
        job.updatedAt = new Date().toISOString();
        saveJob(job);
      } catch (err) {
        job.status = 'FAILED';
        job.error = err.message || 'Eroare randare video';
        job.updatedAt = new Date().toISOString();
        saveJob(job);
      }
    })();
  }

  return job;
}

module.exports = {
  VIDEOS_DIR,
  getVideoStudioStatus,
  generateMinimalistVariants,
  searchStockBroll,
  startRenderJob,
  getJob,
  listJobs
};
