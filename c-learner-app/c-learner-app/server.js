const express = require('express');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile, execFileSync } = require('child_process');

function findCCompiler() {
  if (process.platform === 'win32') {
    const vcvars = 'C:\\Program Files (x86)\\Microsoft Visual Studio\\18\\BuildTools\\VC\\Auxiliary\\Build\\vcvars64.bat';
    const clCandidates = [
      'C:\\Program Files (x86)\\Microsoft Visual Studio\\18\\BuildTools\\VC\\Tools\\MSVC\\14.52.37025\\bin\\Hostx64\\x64\\cl.exe',
      'C:\\Program Files (x86)\\Microsoft Visual Studio\\18\\BuildTools\\VC\\Tools\\MSVC\\14.52.37025\\bin\\Hostx86\\x64\\cl.exe',
    ];
    if (fs.existsSync(vcvars)) {
      const cl = clCandidates.find((candidate) => fs.existsSync(candidate));
      if (cl) {
        try {
          const output = execFileSync('cmd.exe', ['/d', '/c', 'call', vcvars, '&&', 'set'], { encoding: 'utf8', timeout: 10000 });
          const env = { ...process.env };
          for (const line of output.split(/\r?\n/)) {
            const index = line.indexOf('=');
            if (index > 0) env[line.slice(0, index)] = line.slice(index + 1);
          }
          return { kind: 'msvc', command: cl, env };
        } catch (_) {}
      }
    }
    const common = [
      'C:\\msys64\\ucrt64\\bin',
      'C:\\msys64\\mingw64\\bin',
      'C:\\mingw64\\bin',
    ];
    for (const dir of common) {
      const gcc = path.join(dir, 'gcc.exe');
      if (fs.existsSync(gcc)) return { kind: 'gcc', command: gcc };
    }
  }
  return { kind: 'gcc', command: process.env.CC || 'gcc' };
}

const C_COMPILER = findCCompiler();

const PORT = process.env.PORT || 3000;
const RUNNER = process.env.RUNNER || 'local';
const JUDGE0_URL = (process.env.JUDGE0_URL || 'http://localhost:2358').replace(/\/$/, '');
const JUDGE0_TOKEN = process.env.JUDGE0_AUTH_TOKEN || '';
const LANGUAGE_ID = Number(process.env.JUDGE0_LANGUAGE_ID || 50);
const CONTENT = path.join(__dirname, 'content', 'c');
const MAX_CODE = 20000;

const app = express();
app.use(express.json({ limit: '64kb' }));
app.use(express.static(path.join(__dirname, 'public')));

const readJSON = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const safeTopic = (s) => /^[a-z0-9-]+$/.test(s || '');
const safeAct = (s) => /^a\d+$/.test(s || '');

function loadTopic(topicId) {
  if (!safeTopic(topicId)) return null;
  const dir = path.join(CONTENT, topicId);
  if (!fs.existsSync(path.join(dir, 'topic.json'))) return null;
  const topic = readJSON(path.join(dir, 'topic.json'));
  const lesson = fs.readFileSync(path.join(dir, 'lesson.md'), 'utf8');
  const activities = topic.activities.map((id) => readJSON(path.join(dir, 'activities', id + '.json')));
  return { topic, lesson, activities };
}

function publicActivity(a) {
  const out = { ...a };
  delete out.answer;
  delete out.reference_solution;
  delete out.explanation;
  if (a.tests) {
    out.tests = a.tests.filter((t) => !t.hidden).map((t) => ({ input: t.input, expected_output: t.expected_output }));
    out.hidden_tests = a.tests.filter((t) => t.hidden).length;
  }
  return out;
}

const b64 = (s) => Buffer.from(s, 'utf8').toString('base64');
const unb64 = (s) => (s ? Buffer.from(s, 'base64').toString('utf8') : '');

function runLocal(code, stdin) {
  return new Promise((resolve) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'clearn-'));
    const src = path.join(dir, 'main.c');
    const bin = path.join(dir, process.platform === 'win32' ? 'main.exe' : 'main');
    fs.writeFileSync(src, code);
    const cleanup = () => fs.rmSync(dir, { recursive: true, force: true });
    const compile = C_COMPILER.kind === 'msvc'
      ? () => execFile(C_COMPILER.command, ['/nologo', '/W3', `/Fe${bin}`, src], { timeout: 10000, env: C_COMPILER.env }, (cerr, stdout, stderr) => compileDone(cerr, [stderr, stdout].filter(Boolean).join('\n')))
      : () => execFile(C_COMPILER.command, ['-Wall', '-o', bin, src], { timeout: 10000 }, (cerr, _o, cstderr) => compileDone(cerr, cstderr));

    const compileDone = (cerr, cstderr) => {
      if (cerr) {
        cleanup();
        return resolve({ status: 'compile_error', stdout: '', stderr: '', compile_output: (cstderr || String(cerr.message)).split(dir + '/').join('') });
      }
      const child = execFile(bin, [], { timeout: 3000, maxBuffer: 1024 * 1024 }, (rerr, stdout, stderr) => {
        cleanup();
        if (rerr && rerr.killed) return resolve({ status: 'timeout', stdout, stderr, compile_output: '' });
        resolve({ status: rerr && rerr.code ? 'runtime_error' : 'ok', stdout, stderr, compile_output: cstderr || '' });
      });
      child.stdin.on('error', () => {});
      child.stdin.end(stdin || '');
    };

    compile();
  });
}

async function runJudge0(code, stdin) {
  const headers = { 'Content-Type': 'application/json' };
  if (JUDGE0_TOKEN) headers['X-Auth-Token'] = JUDGE0_TOKEN;
  const res = await fetch(`${JUDGE0_URL}/submissions?base64_encoded=true&wait=true`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      source_code: b64(code),
      language_id: LANGUAGE_ID,
      stdin: b64(stdin || ''),
      cpu_time_limit: 2,
      memory_limit: 128000,
    }),
  });
  if (!res.ok) throw new Error(`Judge0 returned HTTP ${res.status}`);
  const j = await res.json();
  const id = j.status && j.status.id;
  let status = 'ok';
  if (id === 6) status = 'compile_error';
  else if (id === 5) status = 'timeout';
  else if (id >= 7 && id <= 12) status = 'runtime_error';
  else if (id !== 3 && id !== 4) status = 'runtime_error';
  return { status, stdout: unb64(j.stdout), stderr: unb64(j.stderr), compile_output: unb64(j.compile_output) };
}

const runCode = (code, stdin) => (RUNNER === 'judge0' ? runJudge0(code, stdin) : runLocal(code, stdin));

const norm = (s) => String(s || '').replace(/\r/g, '').split('\n').map((l) => l.replace(/\s+$/, '')).join('\n').replace(/\n+$/, '');

function checkCode(code) {
  if (typeof code !== 'string' || !code.trim()) return 'Write some code first.';
  if (code.length > MAX_CODE) return 'Code is too long.';
  return null;
}

app.get('/api/curriculum', (_req, res) => res.json(readJSON(path.join(CONTENT, 'curriculum.json'))));

app.get('/api/topics/:id', (req, res) => {
  const data = loadTopic(req.params.id);
  if (!data) return res.status(404).json({ error: 'Topic not found' });
  res.json({ topic: data.topic, lesson: data.lesson, activities: data.activities.map(publicActivity) });
});

app.post('/api/run', async (req, res) => {
  const { code, stdin } = req.body || {};
  const bad = checkCode(code);
  if (bad) return res.status(400).json({ error: bad });
  try {
    res.json(await runCode(code, stdin || ''));
  } catch (e) {
    res.status(502).json({ error: 'The code runner is not reachable. ' + e.message });
  }
});

app.post('/api/submit', async (req, res) => {
  const { topicId, activityId, code, choice } = req.body || {};
  if (!safeTopic(topicId) || !safeAct(activityId)) return res.status(400).json({ error: 'Bad request' });
  const file = path.join(CONTENT, topicId, 'activities', activityId + '.json');
  if (!fs.existsSync(file)) return res.status(404).json({ error: 'Activity not found' });
  const a = readJSON(file);

  if (a.type === 'quiz' || a.type === 'predict_output') {
    if (!Number.isInteger(choice)) return res.status(400).json({ error: 'Pick an answer first.' });
    return res.json({ passed: choice === a.answer, explanation: a.explanation });
  }

  const bad = checkCode(code);
  if (bad) return res.status(400).json({ error: bad });
  try {
    const results = [];
    for (let i = 0; i < a.tests.length; i++) {
      const t = a.tests[i];
      const r = await runCode(code, t.input);
      if (r.status === 'compile_error') {
        return res.json({ passed: false, compile_error: r.compile_output, results: [] });
      }
      const passed = r.status === 'ok' && norm(r.stdout) === norm(t.expected_output);
      const item = { index: i, hidden: !!t.hidden, passed };
      if (r.status !== 'ok') item.error = r.status === 'timeout' ? 'Time limit exceeded' : 'Runtime error';
      if (!t.hidden && !passed) {
        item.expected = t.expected_output;
        item.got = r.stdout;
        item.stderr = r.stderr;
      }
      results.push(item);
    }
    res.json({ passed: results.every((r) => r.passed), results });
  } catch (e) {
    res.status(502).json({ error: 'The code runner is not reachable. ' + e.message });
  }
});

app.listen(PORT, () => console.log(`C learner running at http://localhost:${PORT} (runner: ${RUNNER})`));
