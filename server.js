import http from 'node:http';
import crypto from 'node:crypto';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

// ponytail: in-memory Map by default (Render/Railway/local). Set UPSTASH_REDIS_REST_URL/TOKEN or KV_REST_API_URL/TOKEN for persistent Vercel KV across serverless lambdas.
const memClips = new Map();
const TTL_SECONDS = 7 * 86400; // 7 days
const TTL_MS = TTL_SECONDS * 1000;
const MAX_CHARS = 50000;
const MAX_FILE_CHARS = 7000000; // ~5MB base64
const PORT = process.env.PORT || 3000;

const kvUrl = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const kvToken = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

const DISK_FILE = path.join(os.tmpdir(), 'shareaja-clips.json');
function loadDiskClips() {
  if (process.argv.includes('--self-test')) return;
  try {
    if (fs.existsSync(DISK_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DISK_FILE, 'utf8'));
      const now = Date.now();
      for (const [k, v] of Object.entries(parsed)) {
        if (v && v.updatedAt && (now - v.updatedAt < TTL_MS)) {
          memClips.set(k, v);
        }
      }
    }
  } catch {}
}
function saveDiskClips() {
  if (process.argv.includes('--self-test')) return;
  try {
    const data = Object.fromEntries(memClips);
    fs.writeFileSync(DISK_FILE, JSON.stringify(data), 'utf8');
  } catch {}
}
loadDiskClips();

async function kvCommand(cmd) {
  if (!kvUrl || !kvToken) return null;
  try {
    const res = await fetch(kvUrl, {
      method: 'POST',
      headers: { Authorization: `Bearer ${kvToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(cmd)
    });
    const data = await res.json();
    return data.result;
  } catch {
    return null;
  }
}

async function delClip(id) {
  memClips.delete(id);
  saveDiskClips();
  if (kvUrl && kvToken) {
    await kvCommand(['DEL', `clip:${id}`]);
  }
}

function hashPin(pin) {
  return crypto.createHash('sha256').update(String(pin)).digest('hex');
}

async function getRawClip(id) {
  let item = null;
  if (kvUrl && kvToken) {
    const raw = await kvCommand(['GET', `clip:${id}`]);
    if (raw) {
      try { item = JSON.parse(raw); } catch {}
    }
  } else {
    item = memClips.get(id);
  }
  // exists:false membedakan "clip belum ada / kadaluarsa" dari "clip sengaja dikosongkan".
  // Tanpa ini, klien menganggap cold-start serverless sebagai teks kosong lalu menimpa isi textarea.
  if (!item) return { text: '', updatedAt: 0, exists: false };
  if (Date.now() - item.updatedAt > TTL_MS) {
    await delClip(id);
    return { text: '', updatedAt: 0, exists: false };
  }
  // Refresh sliding TTL on non-burn clips so active clips stay alive
  if (!item.burn) {
    item.updatedAt = Date.now();
    memClips.set(id, item);
    saveDiskClips();
  }
  return item;
}

async function getClip(id, clientPin = '') {
  const clip = await getRawClip(id);
  const pinMatches = clip.pinHash && (clip.pinHash === clientPin || clip.pinHash === hashPin(clientPin));
  if (clip.pinHash && !pinMatches) {
    return {
      locked: true,
      hasPin: true,
      readOnly: Boolean(clip.readOnly),
      updatedAt: clip.updatedAt,
      exists: Boolean(clip.exists)
    };
  }
  if (clip.burn && (clip.text || clip.file)) {
    await delClip(id);
    return {
      text: clip.text || '',
      file: clip.file || null,
      updatedAt: clip.updatedAt,
      burn: true,
      burned: true,
      readOnly: Boolean(clip.readOnly),
      hasPin: Boolean(clip.pinHash),
      exists: false
    };
  }
  return {
    text: clip.text || '',
    file: clip.file || null,
    updatedAt: clip.updatedAt,
    burn: Boolean(clip.burn),
    readOnly: Boolean(clip.readOnly),
    hasPin: Boolean(clip.pinHash),
    exists: Boolean(clip.exists)
  };
}

// ponytail: inline Base64 payload (<5MB) di memory/KV; offload ke Cloudflare R2 / WebRTC jika butuh file besar.
async function setClip(id, text, opts = {}) {
  const updatedAt = Date.now();
  const file = typeof opts === 'object' && opts.file && opts.file.data ? {
    name: String(opts.file.name || 'file').slice(0, 120),
    type: String(opts.file.type || 'application/octet-stream').slice(0, 80),
    data: opts.file.data
  } : null;
  const hasContent = Boolean(text || file);
  const burn = typeof opts === 'boolean' ? opts : Boolean(opts.burn);
  const readOnly = typeof opts === 'object' ? Boolean(opts.readOnly) : false;
  const pinHash = typeof opts === 'object' && opts.pinHash ? opts.pinHash : null;

  const clip = {
    text: text || '',
    file,
    exists: true,
    updatedAt,
    burn: Boolean(burn && hasContent),
    readOnly: Boolean(readOnly && hasContent),
    pinHash: hasContent ? pinHash : null
  };
  memClips.set(id, clip);
  saveDiskClips();
  if (kvUrl && kvToken) {
    await kvCommand(['SET', `clip:${id}`, JSON.stringify(clip), 'EX', TTL_SECONDS]);
  }
  return clip;
}

function randomId() {
  return crypto.randomBytes(4).toString('hex');
}

function isValidId(id) {
  return id !== 'new' && id !== 'api' && /^[a-zA-Z0-9_-]{3,32}$/.test(id);
}

function getHtml(id) {
  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>ShareAja - Online Clipboard</title>
  <style>
    :root {
      --bg: #fafafa;
      --surface: #ffffff;
      --card: #f8f9fa;
      --text: #202124;
      --muted: #5f6368;
      --border: #dadce0;
      --card-border: #e8eaed;
      --primary: #1a73e8;
      --danger: #d93025;
      --danger-hover: #fce8e6;
    }
    @media (prefers-color-scheme: dark) {
      :root {
        --bg: #121212;
        --surface: #1e1e1e;
        --card: #252525;
        --text: #e8eaed;
        --muted: #9aa0a6;
        --border: #3c4043;
        --card-border: #3c4043;
        --primary: #8ab4f8;
        --danger: #f28b82;
        --danger-hover: #3c2423;
      }
    }
    [data-theme="light"] {
      --bg: #fafafa;
      --surface: #ffffff;
      --card: #f8f9fa;
      --text: #202124;
      --muted: #5f6368;
      --border: #dadce0;
      --card-border: #e8eaed;
      --primary: #1a73e8;
      --danger: #d93025;
      --danger-hover: #fce8e6;
    }
    [data-theme="dark"] {
      --bg: #121212;
      --surface: #1e1e1e;
      --card: #252525;
      --text: #e8eaed;
      --muted: #9aa0a6;
      --border: #3c4043;
      --card-border: #3c4043;
      --primary: #8ab4f8;
      --danger: #f28b82;
      --danger-hover: #3c2423;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: var(--bg); color: var(--text); padding: 16px; }
    .wrap { max-width: 860px; margin: 0 auto; background: var(--surface); border: 1px solid var(--border); border-radius: 8px; padding: 24px; box-shadow: 0 1px 3px rgba(0,0,0,0.05); }
    header { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--border); padding-bottom: 16px; margin-bottom: 20px; }
    .logo { font-size: 28px; font-weight: 700; color: var(--primary); text-decoration: none; }
    .subtitle { color: var(--muted); font-size: 13px; margin-top: 4px; }
    .btn-new { padding: 8px 14px; background: #1a73e8; color: #fff; text-decoration: none; border-radius: 4px; font-size: 13px; font-weight: 500; }
    .grid { display: grid; grid-template-columns: 240px 1fr; gap: 24px; }
    @media (max-width: 640px) { .grid { grid-template-columns: 1fr; } }
    .card { background: var(--card); border: 1px solid var(--card-border); border-radius: 6px; padding: 14px; }
    .card-title { font-size: 12px; font-weight: 600; color: var(--muted); text-transform: uppercase; margin-bottom: 8px; }
    .link-box { word-break: break-all; font-weight: 600; color: var(--primary); cursor: pointer; padding: 8px; background: var(--surface); border: 1px solid var(--border); border-radius: 4px; text-align: center; }
    #qrcode { display: flex; justify-content: center; margin-top: 12px; min-height: 128px; background: #fff; padding: 8px; border-radius: 4px; }
    textarea { width: 100%; height: 320px; padding: 12px; font-size: 14px; border: 1px solid var(--border); border-radius: 6px; resize: vertical; outline: none; font-family: monospace; background: var(--surface); color: var(--text); }
    textarea:focus { border-color: var(--primary); box-shadow: 0 0 0 2px rgba(26,115,232,0.2); }
    .actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; align-items: center; }
    button { padding: 9px 16px; font-size: 13px; font-weight: 600; border-radius: 4px; border: 1px solid var(--border); cursor: pointer; background: var(--surface); color: var(--text); transition: all .15s; }
    button:hover { background: var(--card); }
    button.primary { background: #1a73e8; color: #fff; border-color: #1a73e8; }
    button.primary:hover { background: #1557b0; }
    button.danger { color: var(--danger); }
    button.danger:hover { background: var(--danger-hover); }
    .status { font-size: 12px; color: var(--muted); margin-left: auto; }
    .burn-label { display: inline-flex; align-items: center; gap: 5px; font-size: 13px; color: var(--text); cursor: pointer; user-select: none; }
  </style>
  <script src="https://cdn.jsdelivr.net/gh/davidshimjs/qrcodejs@gh-pages/qrcode.min.js"></script>
</head>
<body>
  <div class="wrap">
    <header>
      <div>
        <a href="/" class="logo">ShareAja</a>
        <div class="subtitle">Online clipboard - Bagikan teks antar browser & perangkat secara instan.</div>
      </div>
      <div style="display:flex;gap:8px;align-items:center;">
        <button id="theme-btn" type="button" title="Ganti Tema" style="padding:7px 10px;font-size:14px;line-height:1;">🌓</button>
        <a href="/new" class="btn-new">+ Clipboard Baru</a>
      </div>
    </header>

    <div class="grid">
      <div class="card">
        <div class="card-title">Tautan Clipboard</div>
        <div class="link-box" id="link-btn" title="Klik untuk salin link">...</div>
        <div style="font-size: 11px; color: var(--muted); text-align: center; margin-top: 4px;">Klik untuk salin tautan</div>

        <div class="card-title" style="margin-top: 16px;">Bikin Custom Link</div>
        <form id="custom-form" style="display:flex;gap:6px;">
          <input id="custom-id" type="text" placeholder="misal: catatan-rapat" pattern="[a-zA-Z0-9_-]{3,32}" title="3-32 karakter: huruf, angka, -, atau _" required style="width:100%;padding:7px 8px;font-size:13px;border:1px solid var(--border);border-radius:4px;outline:none;background:var(--surface);color:var(--text);">
          <button type="submit" class="primary" style="padding:7px 12px;">Go</button>
        </form>

        <div class="card-title" style="margin-top: 16px;">Pindai QR HP</div>
        <div id="qrcode"></div>
      </div>

      <div>
        <textarea id="text" placeholder="Ketik atau tempel teks di sini... (Bisa drag-drop atau Ctrl+V gambar)" maxlength="50000"></textarea>
        <div id="file-box" style="display:none;margin-top:10px;padding:8px 12px;background:var(--card);border:1px solid var(--card-border);border-radius:6px;align-items:center;gap:10px;">
          <span style="font-size:18px;">📎</span>
          <div style="flex:1;min-width:0;">
            <div id="file-name" style="font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"></div>
            <a id="file-dl" href="#" download style="font-size:12px;color:var(--primary);text-decoration:none;">Unduh Lampiran</a>
          </div>
          <img id="file-img" style="display:none;max-height:42px;max-width:42px;border-radius:4px;object-fit:cover;border:1px solid var(--border);">
          <button type="button" id="file-rm" class="danger" style="padding:4px 8px;font-size:12px;" title="Hapus file">✕</button>
        </div>
        <div class="actions">
          <button class="primary" id="copy-btn">Salin Teks</button>
          <button id="save-btn">Simpan</button>
          <button id="file-btn" type="button">📎 File</button>
          <input type="file" id="file-in" style="display:none">
          <button id="refresh-btn">Muat Ulang</button>
          <button class="danger" id="clear-btn">Kosongkan</button>
          <label class="burn-label"><input type="checkbox" id="burn-chk"> 🔥 1x Baca</label>
          <label class="burn-label"><input type="checkbox" id="ro-chk"> 🔒 Read-Only</label>
          <label class="burn-label"><input type="checkbox" id="e2ee-chk"> 🛡️ E2EE</label>
          <input type="password" id="pin-in" placeholder="🔑 PIN (4-6)" pattern="[0-9]{4,6}" maxlength="6" style="width:100px;padding:5px 7px;font-size:12px;border:1px solid var(--border);border-radius:4px;background:var(--surface);color:var(--text);outline:none;">
          <span class="status" id="status">Tersinkron</span>
        </div>
      </div>
    </div>
    <footer style="margin-top:16px;padding-top:12px;border-top:1px solid var(--border);font-size:11px;color:var(--muted);display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;">
      <span>ShareAja v1.1.0 — Update: Auto-backup lokal, guard anti-timpa &amp; TTL 7 hari</span>
      <span>Storage: ${kvUrl && kvToken ? 'Redis KV' : 'Memory + Local Backup'}</span>
    </footer>
  </div>

  <script>
    const id = ${JSON.stringify(id)};
    const txtArea = document.getElementById('text');
    const statusEl = document.getElementById('status');
    const linkBtn = document.getElementById('link-btn');
    const burnChk = document.getElementById('burn-chk');
    const roChk = document.getElementById('ro-chk');
    const e2eeChk = document.getElementById('e2ee-chk');
    const pinIn = document.getElementById('pin-in');
    const themeBtn = document.getElementById('theme-btn');
    const fileBtn = document.getElementById('file-btn');
    const fileIn = document.getElementById('file-in');
    const fileBox = document.getElementById('file-box');
    const fileName = document.getElementById('file-name');
    const fileDl = document.getElementById('file-dl');
    const fileImg = document.getElementById('file-img');
    const fileRm = document.getElementById('file-rm');
    let activePin = '';
    let currentFile = null;

    function renderFileBox(file) {
      if (!file || !file.data) {
        fileBox.style.display = 'none';
        currentFile = null;
        return;
      }
      currentFile = file;
      fileBox.style.display = 'flex';
      fileName.textContent = file.name || 'lampiran';
      fileDl.href = file.data;
      fileDl.download = file.name || 'file';
      if (file.type && file.type.startsWith('image/')) {
        fileImg.src = file.data;
        fileImg.style.display = 'block';
      } else {
        fileImg.style.display = 'none';
      }
    }

    fileBtn.onclick = () => fileIn.click();
    fileRm.onclick = () => {
      renderFileBox(null);
      save();
    };

    function handleUpload(file) {
      if (!file) return;
      if (file.size > 5 * 1024 * 1024) {
        statusEl.textContent = 'Ukuran file maksimal 5MB';
        alert('File melebihi batas 5MB');
        return;
      }
      statusEl.textContent = 'Membaca file...';
      const reader = new FileReader();
      reader.onload = () => {
        renderFileBox({
          name: file.name,
          type: file.type || 'application/octet-stream',
          data: reader.result
        });
        save();
      };
      reader.readAsDataURL(file);
    }

    fileIn.onchange = (e) => {
      handleUpload(e.target.files[0]);
      fileIn.value = '';
    };

    window.addEventListener('paste', (e) => {
      const files = e.clipboardData && e.clipboardData.files;
      if (files && files.length > 0) {
        e.preventDefault();
        handleUpload(files[0]);
      }
    });

    txtArea.addEventListener('dragover', (e) => e.preventDefault());
    txtArea.addEventListener('drop', (e) => {
      e.preventDefault();
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        handleUpload(e.dataTransfer.files[0]);
      }
    });

    function getFullUrl() {
      return window.location.origin + '/' + id + window.location.hash;
    }

    function updateShareLinks() {
      const full = getFullUrl();
      linkBtn.textContent = full.replace(/^https?:\\/\\//, '');
      if (qrCodeObj) {
        qrCodeObj.clear();
        qrCodeObj.makeCode(full);
      }
    }

    // Theme toggle
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme) {
      document.documentElement.setAttribute('data-theme', savedTheme);
    }
    themeBtn.onclick = () => {
      const cur = document.documentElement.getAttribute('data-theme') || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
      const next = cur === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      localStorage.setItem('theme', next);
    };

    let qrCodeObj = typeof QRCode !== 'undefined' ? new QRCode(document.getElementById('qrcode'), { text: getFullUrl(), width: 128, height: 128 }) : null;
    updateShareLinks();

    linkBtn.onclick = () => {
      navigator.clipboard.writeText(getFullUrl());
      statusEl.textContent = 'Link disalin!';
      setTimeout(() => statusEl.textContent = 'Tersinkron', 1500);
    };

    document.getElementById('custom-form').onsubmit = (e) => {
      e.preventDefault();
      const slug = document.getElementById('custom-id').value.trim();
      if (/^[a-zA-Z0-9_-]{3,32}$/.test(slug) && slug !== 'new' && slug !== 'api') {
        window.location.href = '/' + slug + window.location.hash;
      }
    };

    // E2EE SubtleCrypto helpers
    async function deriveE2EEKey(secret) {
      const enc = new TextEncoder();
      const hash = await crypto.subtle.digest('SHA-256', enc.encode(secret));
      return crypto.subtle.importKey('raw', hash, 'AES-GCM', false, ['encrypt', 'decrypt']);
    }

    async function encryptE2EE(plainText, secret) {
      const enc = new TextEncoder();
      const key = await deriveE2EEKey(secret);
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(plainText));
      const combined = new Uint8Array(iv.length + cipher.byteLength);
      combined.set(iv, 0);
      combined.set(new Uint8Array(cipher), iv.length);
      return 'e2ee:' + btoa(String.fromCharCode(...combined));
    }

    async function decryptE2EE(cipherText, secret) {
      if (!cipherText.startsWith('e2ee:')) return cipherText;
      const raw = atob(cipherText.slice(5));
      const combined = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i++) combined[i] = raw.charCodeAt(i);
      const iv = combined.slice(0, 12);
      const data = combined.slice(12);
      const key = await deriveE2EEKey(secret);
      const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, data);
      return new TextDecoder().decode(decrypted);
    }

    function generateRandomKey() {
      const bytes = crypto.getRandomValues(new Uint8Array(6));
      return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
    }

    if (window.location.hash.length > 1) {
      e2eeChk.checked = true;
    }

    let isEditing = false;
    let isSaving = false;
    let editVersion = 0;
    let lastServerUpdatedAt = 0;
    let pausePoll = false;
    const backupKey = 'clip_backup:' + id;

    function getLocalBackup() {
      try {
        const item = localStorage.getItem(backupKey);
        return item ? JSON.parse(item) : null;
      } catch {
        return null;
      }
    }

    function saveLocalBackup(data) {
      try {
        localStorage.setItem(backupKey, JSON.stringify(data));
      } catch {}
    }

    function clearLocalBackup() {
      try {
        localStorage.removeItem(backupKey);
      } catch {}
    }

    async function load(quiet = false) {
      if (isEditing || isSaving || pausePoll) return;
      if (!quiet) statusEl.textContent = 'Memuat...';
      const loadVersion = editVersion;
      try {
        const headers = {};
        if (activePin) headers['x-pin'] = activePin;
        const res = await fetch('/api/' + id, { headers });
        const data = await res.json();

        if (isEditing || isSaving || pausePoll || editVersion !== loadVersion) return;

        if (data.locked) {
          pausePoll = true;
          statusEl.textContent = '🔒 Terkunci (Perlu PIN)';
          const entered = prompt('Clipboard ini dikunci PIN. Masukkan 4-6 digit PIN:');
          if (entered) {
            const vRes = await fetch('/api/' + id + '/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ pin: entered })
            });
            if (vRes.ok) {
              activePin = entered;
              pinIn.value = entered;
              pausePoll = false;
              return load(false);
            } else {
              alert('PIN salah!');
              statusEl.textContent = 'PIN salah';
              return;
            }
          }
          return;
        }

        if (data.readOnly && !activePin) {
          txtArea.readOnly = true;
          roChk.checked = true;
          roChk.disabled = true;
        } else {
          txtArea.readOnly = false;
          roChk.disabled = false;
          roChk.checked = Boolean(data.readOnly);
        }

        if (data.hasPin && !pinIn.value && activePin) {
          pinIn.value = activePin;
        }

        if (data.burned) {
          let loadedText = data.text || '';
          txtArea.value = loadedText;
          burnChk.checked = false;
          pausePoll = true;
          clearLocalBackup();
          statusEl.textContent = '🔥 Pesan 1x baca (terbakar dari server)';
          return;
        }

        if (data.exists === false) {
          if (quiet && (txtArea.value.length > 0 || currentFile)) {
            save();
            return;
          }
          if (!quiet && !txtArea.value) {
            const backup = getLocalBackup();
            if (backup && (backup.text || backup.file)) {
              txtArea.value = backup.text || '';
              if (backup.file) renderFileBox(backup.file);
              if (backup.burn) burnChk.checked = true;
              if (backup.readOnly) roChk.checked = true;
              save();
              statusEl.textContent = 'Dipulihkan dari cadangan lokal';
              setTimeout(() => statusEl.textContent = 'Tersinkron', 1500);
              return;
            }
          }
          if (!quiet) statusEl.textContent = 'Tersinkron';
          return;
        }

        let loadedText = data.text || '';
        let secret = window.location.hash.slice(1);

        if (loadedText.startsWith('e2ee:') || (data.file && data.file.data && data.file.data.startsWith('e2ee:'))) {
          e2eeChk.checked = true;
          if (!secret) {
            secret = prompt('Konten dienkripsi E2EE. Masukkan secret key:') || '';
            if (secret) {
              history.replaceState(null, '', '#' + secret);
              updateShareLinks();
            }
          }
        }

        if (loadedText.startsWith('e2ee:')) {
          if (secret) {
            try {
              loadedText = await decryptE2EE(loadedText, secret);
            } catch {
              statusEl.textContent = 'Gagal dekripsi E2EE';
              return;
            }
          } else {
            statusEl.textContent = '🛡️ E2EE (Kunci tidak ada)';
          }
        }

        if (isEditing || isSaving || editVersion !== loadVersion) return;

        if (data.file && data.file.data) {
          let fileData = data.file.data;
          if (fileData.startsWith('e2ee:') && secret) {
            try { fileData = await decryptE2EE(fileData, secret); } catch {}
          }
          renderFileBox({ ...data.file, data: fileData });
        } else if (!isEditing && !currentFile) {
          renderFileBox(null);
        }

        if (loadedText !== txtArea.value && !isEditing) {
          if (loadedText === '' && txtArea.value.trim().length > 0) {
            save();
            return;
          }
          txtArea.value = loadedText;
          if (data.burn) burnChk.checked = true;
          saveLocalBackup({
            text: loadedText,
            file: currentFile,
            updatedAt: data.updatedAt
          });
          if (quiet) {
            statusEl.textContent = 'Diperbarui perangkat lain';
            setTimeout(() => statusEl.textContent = 'Tersinkron', 1500);
          }
        }
        if (data.updatedAt) lastServerUpdatedAt = data.updatedAt;
        if (!quiet) statusEl.textContent = 'Tersinkron';
      } catch (e) {
        if (!quiet) statusEl.textContent = 'Gagal memuat';
      }
    }

    async function save() {
      if (isSaving) return;
      isSaving = true;
      const saveVersion = editVersion;
      statusEl.textContent = 'Menyimpan...';
      try {
        let text = txtArea.value;
        const burn = burnChk.checked && (text.length > 0 || currentFile);
        const readOnly = roChk.checked && (text.length > 0 || currentFile);
        const pin = pinIn.value.trim();
        let filePayload = currentFile;

        saveLocalBackup({
          text,
          file: currentFile,
          burn,
          readOnly,
          updatedAt: Date.now()
        });

        if (e2eeChk.checked && (text.length > 0 || currentFile)) {
          let secret = window.location.hash.slice(1);
          if (!secret) {
            secret = generateRandomKey();
            history.replaceState(null, '', '#' + secret);
            updateShareLinks();
          }
          try {
            if (text.length > 0) text = await encryptE2EE(text, secret);
            if (currentFile && currentFile.data && !currentFile.data.startsWith('e2ee:')) {
              const encData = await encryptE2EE(currentFile.data, secret);
              filePayload = { ...currentFile, data: encData };
            }
          } catch (err) {
            statusEl.textContent = 'Gagal enkripsi E2EE';
            return;
          }
        }

        const payload = { text, burn, readOnly, file: filePayload };
        if (pin) payload.pin = pin;

        const headers = { 'Content-Type': 'application/json' };
        if (activePin) headers['x-pin'] = activePin;

        const res = await fetch('/api/' + id, {
          method: 'POST',
          headers,
          body: JSON.stringify(payload)
        });
        if (res.ok) {
          const resData = await res.json().catch(() => ({}));
          if (resData.updatedAt) lastServerUpdatedAt = resData.updatedAt;
          if (editVersion === saveVersion) {
            isEditing = false;
          }
          if (pin) activePin = pin;
          if (burn) {
            pausePoll = true;
            statusEl.textContent = '🔥 Tersimpan (1x baca aktif)';
          } else {
            pausePoll = false;
            statusEl.textContent = 'Tersimpan & tersinkron';
          }
        } else {
          const errData = await res.json().catch(() => ({}));
          statusEl.textContent = errData.error || 'Gagal menyimpan';
        }
      } catch (e) {
        statusEl.textContent = 'Koneksi terputus';
      } finally {
        isSaving = false;
      }
    }

    burnChk.onchange = () => {
      if (txtArea.value.trim().length > 0 || currentFile) save();
    };

    roChk.onchange = () => {
      if (txtArea.value.trim().length > 0 || currentFile) save();
    };

    e2eeChk.onchange = () => {
      if (e2eeChk.checked && !window.location.hash) {
        const key = generateRandomKey();
        history.replaceState(null, '', '#' + key);
      } else if (!e2eeChk.checked && window.location.hash) {
        history.replaceState(null, '', window.location.pathname);
      }
      updateShareLinks();
      if (txtArea.value.trim().length > 0 || currentFile) save();
    };

    pinIn.onchange = () => {
      activePin = pinIn.value.trim();
      if (txtArea.value.trim().length > 0 || currentFile) save();
    };

    document.getElementById('save-btn').onclick = save;
    document.getElementById('refresh-btn').onclick = () => {
      isEditing = false;
      pausePoll = false;
      load(false);
    };
    document.getElementById('clear-btn').onclick = () => {
      editVersion++;
      txtArea.value = '';
      renderFileBox(null);
      burnChk.checked = false;
      roChk.checked = false;
      pinIn.value = '';
      activePin = '';
      pausePoll = false;
      clearLocalBackup();
      save();
    };

    document.getElementById('copy-btn').onclick = () => {
      navigator.clipboard.writeText(txtArea.value);
      statusEl.textContent = 'Teks disalin!';
      setTimeout(() => statusEl.textContent = 'Tersinkron', 1500);
    };

    let debounceTimer;
    txtArea.oninput = () => {
      editVersion++;
      isEditing = true;
      saveLocalBackup({
        text: txtArea.value,
        file: currentFile,
        burn: burnChk.checked,
        readOnly: roChk.checked,
        updatedAt: Date.now()
      });
      statusEl.textContent = 'Mengetik...';
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(save, 500);
    };

    // Auto-polling 3 detik (kompatibel penuh dengan Serverless / Vercel Free Tier)
    setInterval(() => {
      if (!document.hidden && !isEditing && !pausePoll) {
        load(true);
      }
    }, 3000);

    load(false);
  </script>
</body>
</html>`;
}

export default async function handler(req, res) {
  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = parsedUrl.pathname;

  if (pathname === '/' || pathname === '/new') {
    const id = randomId();
    res.writeHead(302, { Location: `/${id}` });
    return res.end();
  }

  // API: POST /api/:id/verify
  const verifyMatch = pathname.match(/^\/api\/([a-zA-Z0-9_-]+)\/verify$/);
  if (verifyMatch && req.method === 'POST') {
    const id = verifyMatch[1];
    if (!isValidId(id)) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: 'Invalid ID' }));
    }
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', async () => {
      try {
        const data = JSON.parse(body || '{}');
        const clip = await getRawClip(id);
        if (!clip.pinHash) {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify({ ok: true }));
        }
        const pinStr = String(data.pin || '');
        if (clip.pinHash === pinStr || clip.pinHash === hashPin(pinStr)) {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify({ ok: true, token: clip.pinHash }));
        }
        res.writeHead(403, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ ok: false, error: 'PIN salah' }));
      } catch {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Invalid JSON' }));
      }
    });
    return;
  }

  // API: GET & POST /api/:id
  const apiMatch = pathname.match(/^\/api\/([a-zA-Z0-9_-]+)$/);
  if (apiMatch) {
    const id = apiMatch[1];
    if (!isValidId(id)) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: 'Invalid ID' }));
    }

    if (req.method === 'GET') {
      const clientPin = req.headers['x-pin'] || '';
      const clip = await getClip(id, clientPin);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify(clip));
    }

    if (req.method === 'POST') {
      let body = '';
      let aborted = false;
      req.on('data', chunk => {
        if (aborted) return;
        body += chunk;
        if (body.length > (MAX_FILE_CHARS + MAX_CHARS * 2)) {
          aborted = true;
          res.writeHead(413, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Payload too large' }));
          req.destroy();
        }
      });
      req.on('end', async () => {
        if (aborted) return;
        try {
          const data = JSON.parse(body || '{}');
          if (typeof data.text !== 'string' || data.text.length > MAX_CHARS) {
            res.writeHead(413, { 'Content-Type': 'application/json' });
            return res.end(JSON.stringify({ error: 'Text exceeds 50000 characters limit' }));
          }

          if (data.file != null) {
            if (typeof data.file !== 'object' || typeof data.file.data !== 'string' || data.file.data.length > MAX_FILE_CHARS) {
              res.writeHead(413, { 'Content-Type': 'application/json' });
              return res.end(JSON.stringify({ error: 'File melebihi batas ukuran 5MB' }));
            }
          }

          const existing = await getRawClip(id);
          const clientPin = req.headers['x-pin'] || data.currentPin || data.pin || '';
          const pinMatches = existing.pinHash && (existing.pinHash === clientPin || existing.pinHash === hashPin(clientPin));

          if (existing.pinHash && !pinMatches) {
            res.writeHead(403, { 'Content-Type': 'application/json' });
            return res.end(JSON.stringify({ error: 'PIN diperlukan atau salah' }));
          }

          if (existing.readOnly && !pinMatches) {
            res.writeHead(403, { 'Content-Type': 'application/json' });
            return res.end(JSON.stringify({ error: 'Clipboard dikunci (Read-Only)' }));
          }

          let pinHash = existing.pinHash || null;
          if (data.pin !== undefined) {
            if (data.pin === '') {
              pinHash = null;
            } else {
              const p = String(data.pin).trim();
              if (!/^\d{4,6}$/.test(p)) {
                res.writeHead(400, { 'Content-Type': 'application/json' });
                return res.end(JSON.stringify({ error: 'PIN harus 4-6 digit angka' }));
              }
              pinHash = hashPin(p);
            }
          }

          const readOnly = data.readOnly !== undefined ? Boolean(data.readOnly) : Boolean(existing.readOnly);
          const file = data.file !== undefined ? data.file : (data.text === '' ? null : existing.file);
          const clip = await setClip(id, data.text, {
            burn: data.burn,
            readOnly,
            pinHash,
            file
          });
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            ok: true,
            updatedAt: clip.updatedAt,
            burn: clip.burn,
            readOnly: clip.readOnly,
            hasPin: Boolean(clip.pinHash),
            hasFile: Boolean(clip.file)
          }));
        } catch {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Invalid JSON' }));
        }
      });
      return;
    }
  }

  // View: GET /:id
  const idMatch = pathname.match(/^\/([a-zA-Z0-9_-]+)$/);
  if (idMatch && req.method === 'GET') {
    const id = idMatch[1];
    if (!isValidId(id)) {
      res.writeHead(404);
      return res.end('Not found');
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(getHtml(id));
  }

  res.writeHead(404);
  res.end('Not found');
}

export function createServer() {
  return http.createServer(handler);
}

// Runnable self-test check (stdlib assert)
async function runSelfTest() {
  const server = createServer();
  await new Promise(resolve => server.listen(0, resolve));
  const port = server.address().port;
  const base = `http://localhost:${port}`;

  try {
    // 1. Root redirect
    const r1 = await fetch(base, { redirect: 'manual' });
    assert.strictEqual(r1.status, 302);
    const loc = r1.headers.get('location');
    assert.match(loc, /^\/[a-zA-Z0-9_-]+$/);
    const id = loc.slice(1);

    // 2. Fetch page HTML
    const r2 = await fetch(`${base}/${id}`);
    assert.strictEqual(r2.status, 200);
    const html = await r2.text();
    assert.ok(html.includes('ShareAja - Online Clipboard'));

    // 3. Save text via API
    const r3 = await fetch(`${base}/api/${id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'Halo dari browser A' })
    });
    assert.strictEqual(r3.status, 200);

    // 4. Read text back via API
    const r4 = await fetch(`${base}/api/${id}`);
    const data = await r4.json();
    assert.strictEqual(data.text, 'Halo dari browser A');

    // 5. Custom slug check
    const r5 = await fetch(`${base}/api/catatan-tim`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'Data untuk tim dev' })
    });
    assert.strictEqual(r5.status, 200);

    const r6 = await fetch(`${base}/api/catatan-tim`);
    const d6 = await r6.json();
    assert.strictEqual(d6.text, 'Data untuk tim dev');

    // 6. Overflow validation (413)
    const bigText = 'x'.repeat(MAX_CHARS + 1);
    const r7 = await fetch(`${base}/api/${id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: bigText })
    });
    assert.strictEqual(r7.status, 413);

    // 7. Burn after reading check
    const r8 = await fetch(`${base}/api/burn-test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'Pesan rahasia', burn: true })
    });
    assert.strictEqual(r8.status, 200);

    const r9 = await fetch(`${base}/api/burn-test`);
    const d9 = await r9.json();
    assert.strictEqual(d9.text, 'Pesan rahasia');
    assert.strictEqual(d9.burned, true);

    const r10 = await fetch(`${base}/api/burn-test`);
    const d10 = await r10.json();
    assert.strictEqual(d10.text, '');

    // 8. PIN lock & verify check
    const r8a = await fetch(`${base}/api/pin-test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'Data rahasia PIN', pin: '1234' })
    });
    assert.strictEqual(r8a.status, 200);

    const r8b = await fetch(`${base}/api/pin-test`);
    const d8b = await r8b.json();
    assert.strictEqual(d8b.locked, true);
    assert.strictEqual(d8b.text, undefined);

    const r8c = await fetch(`${base}/api/pin-test/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: '0000' })
    });
    assert.strictEqual(r8c.status, 403);

    const r8d = await fetch(`${base}/api/pin-test/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: '1234' })
    });
    assert.strictEqual(r8d.status, 200);

    const r8e = await fetch(`${base}/api/pin-test`, {
      headers: { 'x-pin': '1234' }
    });
    const d8e = await r8e.json();
    assert.strictEqual(d8e.text, 'Data rahasia PIN');

    // 9. Read-Only check
    const r9a = await fetch(`${base}/api/ro-test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'Teks tetap', readOnly: true })
    });
    assert.strictEqual(r9a.status, 200);

    const r9b = await fetch(`${base}/api/ro-test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'Teks ditimpa' })
    });
    assert.strictEqual(r9b.status, 403);

    // 10. E2EE Web Crypto AES-GCM logic check
    const enc = new TextEncoder();
    const secret = 'kunciRahasia';
    const hash = await crypto.subtle.digest('SHA-256', enc.encode(secret));
    const key = await crypto.subtle.importKey('raw', hash, 'AES-GCM', false, ['encrypt', 'decrypt']);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const plain = 'Pesan rahasia E2EE';
    const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(plain));
    const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher);
    assert.strictEqual(new TextDecoder().decode(decrypted), plain);

    // 11. File attachment & size limit check
    const pixelBase64 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const r11a = await fetch(`${base}/api/file-test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: 'File test',
        file: { name: 'pixel.png', type: 'image/png', data: pixelBase64 }
      })
    });
    assert.strictEqual(r11a.status, 200);

    const r11b = await fetch(`${base}/api/file-test`);
    const d11b = await r11b.json();
    assert.strictEqual(d11b.text, 'File test');
    assert.strictEqual(d11b.file.name, 'pixel.png');
    assert.strictEqual(d11b.file.data, pixelBase64);

    // File limit overflow (413)
    const bigFile = 'data:text/plain;base64,' + 'a'.repeat(MAX_FILE_CHARS + 10);
    const r11c = await fetch(`${base}/api/file-test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: 'Too big',
        file: { name: 'big.bin', type: 'application/octet-stream', data: bigFile }
      })
    });
    assert.strictEqual(r11c.status, 413);

    // 12. Non-existent clip exists flag check
    const r12 = await fetch(`${base}/api/id-belum-ada`);
    const d12 = await r12.json();
    assert.strictEqual(d12.exists, false);
    assert.strictEqual(data.exists, true);

    console.log('Self-test passed: all 12 checks OK.');
  } finally {
    server.close();
  }
}

if (process.argv.includes('--self-test')) {
  runSelfTest().catch(err => {
    console.error('Self-test failed:', err);
    process.exit(1);
  });
} else if (!process.env.VERCEL) {
  const server = createServer();
  server.listen(PORT, () => {
    console.log(`ShareAja online clipboard running at http://localhost:${PORT}`);
  });
}
