require('dotenv').config();

const express = require('express');
const multer = require('multer');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const app = express();
const PORT = Number(process.env.PORT || 3000);
const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(ROOT, 'data');
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const PROJECTS_FILE = path.join(DATA_DIR, 'projects.json');
const SESSION_TTL_SECONDS = 12 * 60 * 60;

fs.mkdirSync(UPLOAD_DIR, { recursive: true });
fs.mkdirSync(DATA_DIR, { recursive: true });

app.disable('x-powered-by');
app.set('trust proxy', process.env.TRUST_PROXY === 'true' ? 1 : false);
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('X-Frame-Options', 'DENY');
  next();
});
app.use(express.json({ limit: '150kb' }));
app.use(express.urlencoded({ extended: false, limit: '150kb' }));

const seedProjects = [
  {
    id: 'seed-browsy', slug: 'browsy', title: 'browsy', category: 'desktop app',
    summary: 'Eksperymentalna przeglądarka desktopowa z własnym, minimalistycznym interfejsem.',
    description: 'Projekt koncepcyjny przeglądarki na Windows rozwijanej w oparciu o Chromium/CEF. Kierunek obejmuje prosty interfejs, lokalne profile i zapisywanie sesji. Projekt jest w trakcie rozwoju.',
    tags: ['C++', 'CEF', 'Windows'], status: 'w budowie', theme: 'lime', year: '2026',
    url: '', github: '', featured: true, published: true, coverImage: '', createdAt: '2026-09-23T10:00:00.000Z', updatedAt: '2026-09-23T10:00:00.000Z'
  },
  {
    id: 'seed-luckshop', slug: 'luckshop', title: 'luckshøp', category: 'web design',
    summary: 'Nowoczesny katalog produktów z naciskiem na czytelny UI i dopracowane detale.',
    description: 'Projekt interfejsu sklepu z kategoriami, widokami produktów i przełączaniem walut. Obecny etap skupia się na poprawie struktury katalogu, wyglądu kart oraz wygodnej nawigacji.',
    tags: ['HTML', 'CSS', 'JavaScript', 'UI/UX'], status: 'w budowie', theme: 'blue', year: '2026',
    url: '', github: '', featured: true, published: true, coverImage: '', createdAt: '2026-10-03T10:00:00.000Z', updatedAt: '2026-10-03T10:00:00.000Z'
  },
  {
    id: 'seed-swiebodzin-bot', slug: 'swiebodzin-bot', title: 'swiebodzin bot', category: 'discord tools',
    summary: 'Bot społecznościowy z modułami moderacji i narzędziami dla administracji.',
    description: 'Projekt bota Discord rozwijanego modułowo. Założenia obejmują automoderację, logi, tickety, konkursy, role oraz wygodną konfigurację przez komendy i panel.',
    tags: ['Node.js', 'Discord.js', 'Automation'], status: 'w budowie', theme: 'violet', year: '2026',
    url: '', github: '', featured: false, published: true, coverImage: '', createdAt: '2026-10-07T10:00:00.000Z', updatedAt: '2026-10-07T10:00:00.000Z'
  }
];

if (!fs.existsSync(PROJECTS_FILE)) {
  fs.writeFileSync(PROJECTS_FILE, JSON.stringify(seedProjects, null, 2), 'utf8');
}

function readProjects() {
  try {
    const data = JSON.parse(fs.readFileSync(PROJECTS_FILE, 'utf8'));
    return Array.isArray(data) ? data : [];
  } catch (error) {
    console.error('Nie można odczytać data/projects.json:', error.message);
    return [];
  }
}

function writeProjects(projects) {
  const tempFile = `${PROJECTS_FILE}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(projects, null, 2), 'utf8');
  fs.renameSync(tempFile, PROJECTS_FILE);
}

function safeEqual(a, b) {
  const left = crypto.createHash('sha256').update(String(a)).digest();
  const right = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(left, right);
}

function sign(value) {
  return crypto.createHmac('sha256', process.env.SESSION_SECRET || 'missing-secret-do-not-use').update(value).digest('base64url');
}

function createToken() {
  const payload = Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS, nonce: crypto.randomBytes(18).toString('base64url') })).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

function tokenIsValid(token) {
  if (!token || !process.env.SESSION_SECRET || !process.env.ADMIN_PASSWORD) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  if (!safeEqual(parts[1], sign(parts[0]))) return false;
  try {
    const payload = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
    return Number.isFinite(payload.exp) && payload.exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}

function requireAdmin(req, res, next) {
  const token = (req.headers.cookie || '').split(';').map((v) => v.trim()).find((v) => v.startsWith('k6r8_admin='))?.slice('k6r8_admin='.length);
  if (!tokenIsValid(token)) return res.status(401).json({ error: 'Sesja wygasła. Zaloguj się ponownie.' });
  next();
}

function sameOrigin(req, res, next) {
  const origin = req.get('origin');
  if (origin) {
    try {
      if (new URL(origin).host !== req.get('host')) return res.status(403).json({ error: 'Żądanie z nieznanego źródła.' });
    } catch {
      return res.status(403).json({ error: 'Nieprawidłowe źródło żądania.' });
    }
  }
  next();
}

const loginAttempts = new Map();
function loginRateLimit(req, res, next) {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const entry = loginAttempts.get(ip) || { count: 0, start: now, blockedUntil: 0 };
  if (entry.blockedUntil > now) return res.status(429).json({ error: 'Za dużo prób logowania. Spróbuj ponownie za kilka minut.' });
  if (now - entry.start > 10 * 60 * 1000) {
    entry.count = 0;
    entry.start = now;
    entry.blockedUntil = 0;
  }
  req.loginAttempt = { ip, entry };
  next();
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = ({ 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif' })[file.mimetype] || '.bin';
    cb(null, `${Date.now()}-${crypto.randomBytes(10).toString('hex')}${ext}`);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (!allowed.includes(file.mimetype)) return cb(new Error('Dozwolone formaty: JPG, PNG, WEBP i GIF.'));
    cb(null, true);
  }
});

function text(value, max = 2000) {
  return String(value ?? '').trim().slice(0, max);
}
function slugify(value) {
  return text(value, 120).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ø/g, 'o').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 90) || `projekt-${Date.now()}`;
}
function parseTags(value) {
  const values = Array.isArray(value) ? value : String(value || '').split(',');
  return [...new Set(values.map((tag) => text(tag, 30)).filter(Boolean))].slice(0, 8);
}
function validHttpUrl(value) {
  const input = text(value, 500);
  if (!input) return '';
  try {
    const parsed = new URL(input);
    return ['http:', 'https:'].includes(parsed.protocol) ? parsed.toString() : '';
  } catch {
    return '';
  }
}
function cleanProject(input, oldProject = null, file = null) {
  const title = text(input.title, 100) || 'nowy projekt';
  const category = text(input.category, 60) || 'projekt';
  const allowedThemes = ['lime', 'blue', 'violet', 'orange'];
  return {
    id: oldProject?.id || crypto.randomUUID(),
    slug: slugify(input.slug || title),
    title,
    category,
    summary: text(input.summary, 240),
    description: text(input.description, 5000),
    tags: parseTags(input.tags),
    status: text(input.status, 40) || 'w budowie',
    theme: allowedThemes.includes(input.theme) ? input.theme : 'lime',
    year: text(input.year, 12) || String(new Date().getFullYear()),
    url: validHttpUrl(input.url),
    github: validHttpUrl(input.github),
    featured: input.featured === 'true' || input.featured === true || input.featured === 'on',
    published: input.published === 'true' || input.published === true || input.published === 'on',
    coverImage: file ? `/uploads/${path.basename(file.filename)}` : (oldProject?.coverImage || ''),
    createdAt: oldProject?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}
function removeUploadedImage(image) {
  if (typeof image !== 'string' || !image.startsWith('/uploads/')) return;
  const filePath = path.join(UPLOAD_DIR, path.basename(image));
  if (fs.existsSync(filePath)) fs.unlink(filePath, () => {});
}

app.get('/api/health', (_req, res) => res.json({ ok: true, app: 'k6r8.space' }));
app.get('/api/projects', (_req, res) => {
  const projects = readProjects().filter((project) => project.published).sort((a, b) => Number(b.featured) - Number(a.featured) || String(b.createdAt).localeCompare(String(a.createdAt)));
  res.setHeader('Cache-Control', 'no-store');
  res.json(projects);
});

app.post('/api/login', sameOrigin, loginRateLimit, (req, res) => {
  if (!process.env.ADMIN_PASSWORD || !process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD === 'zmien-to-na-wlasne-mocne-haslo' || process.env.SESSION_SECRET === 'zmien-to-na-losowy-sekret-minimum-32-znaki' || process.env.SESSION_SECRET.length < 32) {
    return res.status(503).json({ error: 'Najpierw skonfiguruj ADMIN_PASSWORD oraz SESSION_SECRET w pliku .env.' });
  }
  const password = String(req.body?.password || '');
  if (!safeEqual(password, process.env.ADMIN_PASSWORD)) {
    const { ip, entry } = req.loginAttempt;
    entry.count += 1;
    if (entry.count >= 7) entry.blockedUntil = Date.now() + 10 * 60 * 1000;
    loginAttempts.set(ip, entry);
    return res.status(401).json({ error: 'Nieprawidłowe hasło.' });
  }
  loginAttempts.delete(req.loginAttempt.ip);
  res.cookie('k6r8_admin', createToken(), { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/', maxAge: SESSION_TTL_SECONDS * 1000 });
  res.json({ ok: true });
});

app.post('/api/logout', sameOrigin, (_req, res) => {
  res.clearCookie('k6r8_admin', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/' });
  res.json({ ok: true });
});
app.get('/api/me', requireAdmin, (_req, res) => res.json({ ok: true }));
app.get('/api/admin/projects', requireAdmin, (_req, res) => res.json(readProjects().sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))));

app.post('/api/admin/projects', sameOrigin, requireAdmin, upload.single('image'), (req, res) => {
  const projects = readProjects();
  let project = cleanProject(req.body, null, req.file);
  if (projects.some((item) => item.slug === project.slug)) project.slug = `${project.slug}-${Date.now().toString().slice(-5)}`;
  projects.unshift(project);
  writeProjects(projects);
  res.status(201).json(project);
});

app.put('/api/admin/projects/:id', sameOrigin, requireAdmin, upload.single('image'), (req, res) => {
  const projects = readProjects();
  const index = projects.findIndex((item) => item.id === req.params.id);
  if (index < 0) {
    if (req.file) removeUploadedImage(`/uploads/${req.file.filename}`);
    return res.status(404).json({ error: 'Nie znaleziono projektu.' });
  }
  const oldProject = projects[index];
  const updated = cleanProject(req.body, oldProject, req.file);
  if (projects.some((item) => item.id !== oldProject.id && item.slug === updated.slug)) updated.slug = `${updated.slug}-${Date.now().toString().slice(-5)}`;
  projects[index] = updated;
  writeProjects(projects);
  if (req.file && oldProject.coverImage) removeUploadedImage(oldProject.coverImage);
  res.json(updated);
});

app.delete('/api/admin/projects/:id', sameOrigin, requireAdmin, (req, res) => {
  const projects = readProjects();
  const found = projects.find((item) => item.id === req.params.id);
  if (!found) return res.status(404).json({ error: 'Nie znaleziono projektu.' });
  writeProjects(projects.filter((item) => item.id !== req.params.id));
  removeUploadedImage(found.coverImage);
  res.json({ ok: true });
});

app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '7d', immutable: true }));
app.use(express.static(PUBLIC_DIR, { extensions: ['html'], maxAge: process.env.NODE_ENV === 'production' ? '1h' : 0 }));
app.get('/admin', (_req, res) => res.sendFile(path.join(PUBLIC_DIR, 'admin.html')));
app.get('/admin/', (_req, res) => res.sendFile(path.join(PUBLIC_DIR, 'admin.html')));
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

app.use((err, _req, res, _next) => {
  if (err instanceof multer.MulterError) {
    const message = err.code === 'LIMIT_FILE_SIZE' ? 'Plik jest za duży. Maksymalny rozmiar to 5 MB.' : 'Nie udało się przesłać pliku.';
    return res.status(400).json({ error: message });
  }
  if (err) return res.status(400).json({ error: err.message || 'Wystąpił błąd.' });
  res.status(500).json({ error: 'Wewnętrzny błąd serwera.' });
});

app.listen(PORT, () => {
  console.log(`k6r8.space działa pod adresem http://localhost:${PORT}`);
  if (!process.env.ADMIN_PASSWORD || !process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
    console.warn('Panel admina wymaga ustawienia ADMIN_PASSWORD i SESSION_SECRET (min. 32 znaki) w .env.');
  }
});
