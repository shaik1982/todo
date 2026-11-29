// Local control panel for a vanilla To-Do app project.
// No dependencies. Serves a dashboard with buttons that run the project's checks
// and git actions, plus the app itself under /app/.
//
// Usage (from the project folder):
//   node .claude/skills/vanilla-todo-app/scripts/dashboard.mjs [--port 4321] [--dir .]
// Then open http://localhost:4321
//
// Safety: listens on 127.0.0.1 only, runs a fixed list of actions (never arbitrary
// commands), passes arguments without a shell, and rejects requests whose Host or
// Origin isn't this server, so other websites can't trigger actions.

import http from 'node:http';
import { spawn } from 'node:child_process';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const PORT = Number(opt('port', 4321));
const ROOT = path.resolve(opt('dir', process.cwd()));
const SMOKE = path.join(here, 'smoke_test.cjs');
const PAGE = path.join(here, 'dashboard.html');
const TIMEOUT_MS = 120_000;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

// ---------- running commands ----------

function run(cmd, cmdArgs) {
  return new Promise((resolve) => {
    let output = '';
    let child;
    try {
      child = spawn(cmd, cmdArgs, { cwd: ROOT, env: { ...process.env, FORCE_COLOR: '0' } });
    } catch (e) {
      resolve({ code: -1, output: String(e.message) });
      return;
    }
    const timer = setTimeout(() => {
      output += `\n[stopped after ${TIMEOUT_MS / 1000}s]`;
      child.kill();
    }, TIMEOUT_MS);
    child.stdout.on('data', (d) => (output += d));
    child.stderr.on('data', (d) => (output += d));
    child.on('error', (e) => (output += `\n${e.message}`));
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ code: code ?? -1, output: output.trim() });
    });
  });
}

const num = (re, text) => {
  const m = text.match(re);
  return m ? Number(m[1]) : null;
};

const actions = {
  async unit() {
    const r = await run(process.execPath, ['--test', '--test-reporter=tap']);
    const pass = num(/^# pass (\d+)/m, r.output);
    const fail = num(/^# fail (\d+)/m, r.output);
    const ok = r.code === 0 && fail === 0;
    const summary = pass === null ? 'הבדיקות לא רצו' : `${pass} עברו, ${fail} נכשלו`;
    return { ok, summary, output: r.output };
  },

  async smoke() {
    const r = await run(process.execPath, [SMOKE, `http://127.0.0.1:${PORT}/app/`]);
    if (/Cannot find module 'playwright'/.test(r.output)) {
      return {
        ok: false,
        summary: 'Playwright לא מותקן',
        output:
          'הבדיקה בדפדפן צריכה את Playwright. כדי להתקין אותו בלי לשנות את package.json, הריצו בתיקיית הפרויקט:\n\n' +
          'npm install --no-save playwright\nnpx playwright install chromium\n\n' +
          r.output,
      };
    }
    const m = r.output.match(/(\d+)\/(\d+) checks passed/);
    const summary = m ? `${m[1]} מתוך ${m[2]} עברו` : 'הבדיקה לא הסתיימה';
    return { ok: r.code === 0, summary, output: r.output };
  },

  async status() {
    const r = await run('git', ['status', '--porcelain=v1', '--branch']);
    if (r.code !== 0) return { ok: false, summary: 'git לא זמין כאן', output: r.output };
    const lines = r.output.split('\n').filter(Boolean);
    const branch = (lines[0] || '').replace(/^## /, '');
    const changed = lines.length - 1;
    const ahead = num(/ahead (\d+)/, branch);
    const parts = [changed === 0 ? 'אין שינויים' : `${changed} קבצים שהשתנו`];
    if (ahead) parts.push(`${ahead} commits שלא נדחפו`);
    return { ok: true, summary: parts.join(' · '), output: r.output || '(clean)', clean: changed === 0, ahead: ahead || 0 };
  },

  async commit(body) {
    const message = typeof body.message === 'string' ? body.message.trim() : '';
    if (!message) return { ok: false, summary: 'חסרה הודעת commit', output: '' };
    const st = await run('git', ['status', '--porcelain']);
    if (st.code === 0 && st.output === '') return { ok: true, summary: 'אין מה לשמור', output: 'nothing to commit' };
    const add = await run('git', ['add', '-A']);
    if (add.code !== 0) return { ok: false, summary: 'git add נכשל', output: add.output };
    const r = await run('git', ['commit', '-m', message]);
    return { ok: r.code === 0, summary: r.code === 0 ? 'נשמר commit' : 'ה-commit נכשל', output: r.output };
  },

  async push() {
    const r = await run('git', ['push']);
    return { ok: r.code === 0, summary: r.code === 0 ? 'נדחף ל-GitHub' : 'הדחיפה נכשלה', output: r.output };
  },
};

// ---------- http ----------

let busy = false;

function allowedHost(req) {
  const ok = [`127.0.0.1:${PORT}`, `localhost:${PORT}`];
  if (!ok.includes(req.headers.host)) return false;
  const origin = req.headers.origin;
  return !origin || ok.some((h) => origin === `http://${h}`);
}

function send(res, status, body, type = 'application/json; charset=utf-8') {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (c) => {
      data += c;
      if (data.length > 10_000) req.destroy();
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(data || '{}'));
      } catch {
        resolve({});
      }
    });
  });
}

async function serveApp(req, res, urlPath) {
  if (urlPath === '/app') return res.writeHead(301, { Location: '/app/' }).end();
  let rel = decodeURIComponent(urlPath.slice('/app/'.length)) || 'index.html';
  if (rel.endsWith('/')) rel += 'index.html';
  const file = path.resolve(ROOT, rel);
  const inside = file.startsWith(ROOT + path.sep);
  const hidden = path.relative(ROOT, file).split(path.sep).some((p) => p.startsWith('.') || p === 'node_modules');
  if (!inside || hidden) return send(res, 404, 'Not found', 'text/plain');
  try {
    if (!(await stat(file)).isFile()) throw new Error();
    send(res, 200, await readFile(file), MIME[path.extname(file)] || 'application/octet-stream');
  } catch {
    send(res, 404, 'Not found', 'text/plain');
  }
}

const server = http.createServer(async (req, res) => {
  if (!allowedHost(req)) return send(res, 403, { error: 'forbidden' });
  const { pathname } = new URL(req.url, `http://${req.headers.host}`);

  if (req.method === 'GET' && pathname === '/') {
    return send(res, 200, await readFile(PAGE), MIME['.html']);
  }
  if (req.method === 'GET' && (pathname === '/app' || pathname.startsWith('/app/'))) {
    return serveApp(req, res, pathname);
  }
  if (req.method === 'GET' && pathname === '/api/info') {
    return send(res, 200, { project: path.basename(ROOT), dir: ROOT, node: process.version });
  }

  const m = pathname.match(/^\/api\/run\/(\w+)$/);
  if (req.method === 'POST' && m && Object.hasOwn(actions, m[1])) {
    if (!(req.headers['content-type'] || '').startsWith('application/json')) {
      return send(res, 415, { error: 'json only' });
    }
    if (busy) return send(res, 409, { ok: false, summary: 'פעולה אחרת עדיין רצה', output: '' });
    busy = true;
    const started = Date.now();
    try {
      const result = await actions[m[1]](await readBody(req));
      send(res, 200, { action: m[1], ...result, durationMs: Date.now() - started, at: new Date().toISOString() });
    } catch (e) {
      send(res, 500, { action: m[1], ok: false, summary: 'שגיאה', output: String(e.stack || e) });
    } finally {
      busy = false;
    }
    return;
  }

  send(res, 404, { error: 'not found' });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Dashboard for ${ROOT}`);
  console.log(`Open http://localhost:${PORT}   (Ctrl+C to stop)`);
});
