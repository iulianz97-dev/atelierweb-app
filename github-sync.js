/**
 * Sincronizare automată GitHub pentru Atelierul Web (Render-ready, suport fișiere > 1 MB)
 * Variabile de mediu pe Render:
 *   GITHUB_TOKEN  (obligatoriu pentru auto-sync)
 *   GITHUB_OWNER  (ex: iulianz97-dev)
 *   GITHUB_REPO   (ex: atelierul-web)
 *   GITHUB_BRANCH (implicit: main)
 */

class AtelierGitHubSync {
  constructor() {
    this.token = (process.env.GITHUB_TOKEN || '').trim();
    this.owner = (process.env.GITHUB_OWNER || '').trim();
    this.repo = (process.env.GITHUB_REPO || '').trim();
    this.branch = (process.env.GITHUB_BRANCH || 'main').trim();
    this.isSyncing = false;
    this.lastSyncTime = null;
    this.lastSyncStatus = 'NECONFIGURAT';
    this.lastSyncError = null;
    this.debounceTimers = new Map();
  }

  isConfigured() {
    return Boolean(this.token && this.token.length > 10 && this.owner && this.repo);
  }

  getStatus() {
    return {
      isConfigured: this.isConfigured(),
      hasToken: Boolean(this.token),
      owner: this.owner || null,
      repo: this.repo || null,
      branch: this.branch,
      isSyncing: this.isSyncing,
      lastSyncTime: this.lastSyncTime,
      lastSyncStatus: this.isConfigured() ? (this.lastSyncStatus === 'NECONFIGURAT' ? 'PREGATIT' : this.lastSyncStatus) : 'NECONFIGURAT',
      lastSyncError: this.lastSyncError
    };
  }

  getHeaders(extra = {}) {
    return {
      'Authorization': `Bearer ${this.token}`,
      'Accept': 'application/vnd.github.v3+json',
      'User-Agent': 'Atelierul-Web-AutoSync',
      ...extra
    };
  }

  /**
   * Obține SHA-ul unui fișier din GitHub (funcționează și pentru fișiere > 1 MB)
   */
  async getFileSha(repoFilePath) {
    const cleanPath = String(repoFilePath || '').replace(/^\/+/, '');
    const parts = cleanPath.split('/');
    const fileName = parts.pop();
    const parentDir = parts.join('/');

    const dirUrl = parentDir
      ? `https://api.github.com/repos/${this.owner}/${this.repo}/contents/${parentDir}?ref=${encodeURIComponent(this.branch)}`
      : `https://api.github.com/repos/${this.owner}/${this.repo}/contents?ref=${encodeURIComponent(this.branch)}`;

    const res = await fetch(dirUrl, { headers: this.getHeaders() });
    if (res.status === 404) return null;
    if (!res.ok) return null;

    const items = await res.json();
    if (!Array.isArray(items)) return null;
    const match = items.find(i => i && i.type === 'file' && (i.path === cleanPath || i.name === fileName));
    return match ? match.sha : null;
  }

  /**
   * Descarcă un fișier JSON din GitHub (suportă > 1 MB prin Git Blobs API)
   */
  async pullJsonFile(repoFilePath) {
    if (!this.isConfigured()) return { success: false, reason: 'NOT_CONFIGURED' };
    try {
      const sha = await this.getFileSha(repoFilePath);
      if (!sha) return { success: false, reason: 'NOT_FOUND' };

      const blobUrl = `https://api.github.com/repos/${this.owner}/${this.repo}/git/blobs/${sha}`;
      const res = await fetch(blobUrl, { headers: this.getHeaders() });
      if (!res.ok) throw new Error(`GitHub Blob HTTP ${res.status}`);

      const blob = await res.json();
      const raw = Buffer.from(String(blob.content || '').replace(/\s+/g, ''), 'base64').toString('utf8');
      return { success: true, data: JSON.parse(raw), sha };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }

  /**
   * Actualizează un fișier pe GitHub (cu retry automat pe 409 Conflict)
   */
  async updateGithubFile(repoFilePath, newContent, commitMessage = 'Update automat din Render', attempt = 1) {
    if (!this.isConfigured()) {
      return {
        success: false,
        error: 'GitHub Sync nu este configurat (lipsesc GITHUB_TOKEN, GITHUB_OWNER sau GITHUB_REPO).'
      };
    }

    this.isSyncing = true;
    try {
      const cleanPath = String(repoFilePath || 'data/projects.json').replace(/^\/+/, '');
      const sha = await this.getFileSha(cleanPath);
      const bodyStr = typeof newContent === 'string' ? newContent : JSON.stringify(newContent, null, 2);
      const finalMsg = commitMessage.includes('[skip ci]') ? commitMessage : `${commitMessage} [skip ci]`;

      const url = `https://api.github.com/repos/${this.owner}/${this.repo}/contents/${cleanPath}`;
      const payload = {
        message: finalMsg,
        content: Buffer.from(bodyStr, 'utf8').toString('base64'),
        branch: this.branch
      };
      if (sha) payload.sha = sha;

      const putRes = await fetch(url, {
        method: 'PUT',
        headers: this.getHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(payload)
      });

      if (putRes.status === 409 && attempt < 2) {
        this.isSyncing = false;
        return this.updateGithubFile(cleanPath, newContent, commitMessage, attempt + 1);
      }

      if (!putRes.ok) {
        const errText = await putRes.text();
        throw new Error(`GitHub PUT (${putRes.status}): ${errText}`);
      }

      const data = await putRes.json();
      this.lastSyncTime = new Date().toISOString();
      this.lastSyncStatus = 'SALVAT_CU_SUCCES';
      this.lastSyncError = null;
      return {
        success: true,
        commitSha: data.commit?.sha || null,
        filePath: cleanPath,
        timestamp: this.lastSyncTime
      };
    } catch (err) {
      this.lastSyncStatus = 'EROARE';
      this.lastSyncError = err.message;
      return { success: false, error: err.message };
    } finally {
      this.isSyncing = false;
    }
  }

  scheduleSync(repoFilePath, contentGetter, commitMessage) {
    if (!this.isConfigured()) return;
    if (this.debounceTimers.has(repoFilePath)) {
      clearTimeout(this.debounceTimers.get(repoFilePath));
    }
    const timer = setTimeout(async () => {
      this.debounceTimers.delete(repoFilePath);
      try {
        const content = typeof contentGetter === 'function' ? contentGetter() : contentGetter;
        await this.updateGithubFile(repoFilePath, content, commitMessage);
      } catch (err) {
        console.error('[AtelierGitHubSync]', err.message);
      }
    }, 3000);
    this.debounceTimers.set(repoFilePath, timer);
  }
}

module.exports = new AtelierGitHubSync();
