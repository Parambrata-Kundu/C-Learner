const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const S = { curriculum: null, topicId: null, data: null, actId: null, editor: null, hints: {} };
const TYPE_LABEL = { quiz: 'Quiz', predict_output: 'Predict the output', fix_bug: 'Fix the bug', code: 'Write code', mini_program: 'Mini program' };

function loadProgress() {
  try { return JSON.parse(localStorage.getItem('cl_progress')) || { topics: {} }; } catch { return { topics: {} }; }
}
let progress = loadProgress();
const saveProgress = () => { try { localStorage.setItem('cl_progress', JSON.stringify(progress)); } catch {} };
const tp = (id) => (progress.topics[id] = progress.topics[id] || { passed: {}, complete: false });
const topicMeta = (id) => S.curriculum.topics.find((t) => t.id === id);

async function api(path, body) {
  const res = await fetch(path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : undefined);
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || 'Request failed');
  return json;
}

function score(data) {
  const p = tp(data.topic.id).passed;
  const total = data.activities.reduce((n, a) => n + a.points, 0);
  const got = data.activities.reduce((n, a) => n + (p[a.id] ? a.points : 0), 0);
  const requiredOk = data.activities.every((a) => !a.required || p[a.id]);
  const pct = total ? Math.round((got / total) * 100) : 0;
  const rule = data.topic.pass_rule;
  return { got, total, pct, complete: pct >= rule.min_score_percent && (!rule.all_required_must_pass || requiredOk) };
}

function isUnlocked(t) {
  if (t.status !== 'ready') return false;
  return !t.unlock_after || tp(t.unlock_after).complete;
}

function renderRail() {
  const topics = S.curriculum.topics;
  const done = topics.filter((t) => tp(t.id).complete).length;
  $('#overall-text').textContent = `${done} of ${topics.length} topics complete`;
  $('#overall-bar').style.width = Math.round((done / topics.length) * 100) + '%';
  let html = '';
  for (const st of [...new Set(topics.map((t) => t.stage))]) {
    const group = topics.filter((t) => t.stage === st);
    const d = group.filter((t) => tp(t.id).complete).length;
    html += `<section class="group s${st}"><div class="stage"><span class="sq"></span>${esc(group[0].stage_name)}<em>${d}/${group.length}</em></div>`;
    for (const t of group) {
      const ok = isUnlocked(t);
      const cls = [tp(t.id).complete ? 'done' : '', t.id === S.topicId ? 'active' : ''].join(' ');
      const state = tp(t.id).complete ? '' : t.status !== 'ready' ? 'Soon' : !ok ? 'Locked' : '';
      html += `<button class="topic-btn ${cls}" data-id="${t.id}" ${ok ? '' : 'disabled'}><span class="dot"></span><span>${esc(t.title)}</span><span class="state">${state}</span></button>`;
    }
    html += '</section>';
  }
  $('#topics').innerHTML = html;
  $('#topics').querySelectorAll('button').forEach((b) => (b.onclick = () => openTopic(b.dataset.id)));
}

async function openTopic(id) {
  S.topicId = id; S.actId = null;
  try { S.data = await api('/api/topics/' + id); } catch (e) { $('#main').innerHTML = `<p class="muted">${esc(e.message)}</p>`; return; }
  renderRail();
  renderTopic();
  window.scrollTo(0, 0);
}

function renderTopic() {
  const { topic, lesson } = S.data;
  const meta = topicMeta(topic.id);
  const objs = (topic.learning_objectives || []).map((o) => `<li>${esc(o)}</li>`).join('');
  const lessonHtml = DOMPurify.sanitize(marked.parse(lesson));
  $('#main').innerHTML = `
    <div class="s${topic.stage}" id="topic-root">
      <span class="chip">${esc(meta.stage_name)}</span>
      <h1>${esc(topic.title)}</h1>
      <div class="meta">About ${topic.estimated_minutes} minutes</div>
      <div class="learn"><strong>In this topic you will</strong><ul>${objs}</ul></div>
      <div class="lesson">${lessonHtml}</div>
      <h2>Activities</h2>
      <div id="unlock"></div>
      <div class="meter" id="progress"></div>
      <div class="acts" id="acts"></div>
      <div id="work"></div>
    </div>`;
  renderActs();
  if (!S.actId) selectActivity(S.data.activities[0].id);
}

function renderActs() {
  const sc = score(S.data);
  const rule = S.data.topic.pass_rule;
  $('#progress').innerHTML = `<div class="line"><strong>${sc.got} of ${sc.total} points</strong><span class="muted">Reach ${rule.min_score_percent}% and pass every required activity to unlock the next topic.</span></div>
    <div class="bar ${sc.complete ? 'ok' : ''}"><i style="width:${sc.pct}%"></i><b class="mark" style="left:${rule.min_score_percent}%"></b></div>`;
  const p = tp(S.topicId).passed;
  $('#acts').innerHTML = S.data.activities.map((a, i) =>
    `<button class="act-btn ${p[a.id] ? 'passed' : ''} ${a.id === S.actId ? 'active' : ''} ${a.required ? '' : 'optional'}" data-id="${a.id}"><span class="n">${i + 1}</span><span>${esc(a.title)}<small>${a.points} points${a.required ? '' : ', optional'}</small></span></button>`).join('');
  $('#acts').querySelectorAll('button').forEach((b) => (b.onclick = () => selectActivity(b.dataset.id)));
  const idx = S.curriculum.topics.findIndex((t) => t.id === S.topicId);
  const next = S.curriculum.topics[idx + 1];
  if (sc.complete) {
    const btn = next && next.status === 'ready' ? `<button class="primary" id="go-next">Start ${esc(next.title)}</button>` : '';
    const msg = next && next.status === 'ready' ? 'The next topic is unlocked.' : 'The next topic is not written yet.';
    $('#unlock').innerHTML = `<div class="unlock"><span class="ic">✓</span><div class="grow"><strong>Topic complete.</strong> ${msg}</div>${btn}</div>`;
    const g = $('#go-next'); if (g) g.onclick = () => openTopic(next.id);
  } else $('#unlock').innerHTML = '';
}

function selectActivity(id) {
  S.actId = id;
  renderActs();
  const a = S.data.activities.find((x) => x.id === id);
  const isQuiz = a.type === 'quiz' || a.type === 'predict_output';
  const vis = !isQuiz && a.tests && a.tests.length ? `<div class="label">Expected output for the visible test</div><pre class="codeblock">${esc(a.tests[0].expected_output)}</pre>${a.hidden_tests ? `<div class="muted" style="font-size:13px">${a.hidden_tests} more test${a.hidden_tests > 1 ? 's' : ''} stay hidden.</div>` : ''}` : '';
  const left = `<div class="card task"><span class="tag">${esc(TYPE_LABEL[a.type] || a.type)}</span><h3>${esc(a.title)}</h3>
      <div class="prompt">${esc(a.prompt)}</div>
      ${a.code ? `<pre class="codeblock">${esc(a.code)}</pre>` : ''}${vis}
      <div id="hints"></div><div class="row"><button class="secondary" id="hint-btn">Show a hint</button></div></div>`;
  let right;
  if (isQuiz) {
    right = `<div class="card">${a.options.map((o, i) => `<label class="opt"><input type="radio" name="opt" value="${i}"><span>${esc(o)}</span></label>`).join('')}
      <div class="row"><button class="primary" id="submit">Check answer</button></div><div id="result"></div></div>`;
  } else {
    right = `<div><div class="ide">
        <div class="ide-head"><span>main.c</span><span class="sp"></span><button class="ghost" id="run">Run</button><button class="primary" id="submit">Submit</button></div>
        <textarea id="code"></textarea>
        <details class="stdin"><summary>Program input (optional)</summary><textarea id="stdin" placeholder="Text your program reads from the keyboard"></textarea></details>
        <div class="out-head">Output</div><div class="out" id="out" aria-live="polite">Run your code to see the output here. Ctrl+Enter also runs it.</div>
      </div><div class="below" id="result"></div></div>`;
  }
  $('#work').innerHTML = `<div class="work">${left}${right}</div>`;
  S.hints[id] = S.hints[id] || 0;
  renderHints(a);
  $('#hint-btn').onclick = () => { if (S.hints[id] < a.hints.length) { S.hints[id]++; renderHints(a); } };
  if (isQuiz) $('#submit').onclick = () => submitQuiz(a);
  else setupEditor(a);
}

function renderHints(a) {
  const n = S.hints[a.id] || 0;
  $('#hints').innerHTML = a.hints.slice(0, n).map((h, i) => `<div class="hint"><strong>Hint ${i + 1}.</strong> ${esc(h)}</div>`).join('');
  const b = $('#hint-btn');
  if (n >= a.hints.length) { b.disabled = true; b.textContent = 'No more hints'; } else b.textContent = n ? `Show hint ${n + 1} of ${a.hints.length}` : 'Show a hint';
}

function setupEditor(a) {
  const key = `cl_draft_${S.topicId}_${a.id}`;
  let draft = null; try { draft = localStorage.getItem(key); } catch {}
  const ed = CodeMirror.fromTextArea($('#code'), { mode: 'text/x-csrc', theme: 'clearn', lineNumbers: true, indentUnit: 4, tabSize: 4, indentWithTabs: false, extraKeys: { 'Ctrl-Enter': () => runCode(), 'Cmd-Enter': () => runCode(), Tab: (cm) => cm.replaceSelection('    ') } });
  ed.setValue(draft || a.starter_code || '');
  ed.on('change', () => { try { localStorage.setItem(key, ed.getValue()); } catch {} });
  S.editor = ed;
  $('#run').onclick = runCode;
  $('#submit').onclick = () => submitCode(a);
}

const note = (kind, html) => `<div class="result ${kind}"><span class="ic">${kind === 'pass' ? '✓' : '!'}</span><div class="body">${html}</div></div>`;

async function withBusy(btnId, fn) {
  const b = $('#' + btnId); b.disabled = true;
  try { await fn(); } catch (e) { $('#result').innerHTML = note('fail', esc(e.message)); } finally { b.disabled = false; }
}

function runCode() {
  return withBusy('run', async () => {
    $('#out').textContent = 'Running…';
    const r = await api('/api/run', { code: S.editor.getValue(), stdin: $('#stdin').value });
    let html = '';
    if (r.status === 'compile_error') html = `<span class="err">Compile error:\n${esc(r.compile_output)}</span>`;
    else {
      html = esc(r.stdout || '');
      if (r.stderr) html += `<span class="err">\n${esc(r.stderr)}</span>`;
      if (r.status === 'timeout') html += '<span class="err">\nTime limit exceeded. Check for an endless loop.</span>';
      if (r.status === 'runtime_error') html += '<span class="err">\nThe program crashed (runtime error).</span>';
      if (!r.stdout && !r.stderr && r.status === 'ok') html = '(no output)';
    }
    $('#out').innerHTML = html;
  });
}

function markPassed(a) {
  tp(S.topicId).passed[a.id] = true;
  tp(S.topicId).complete = score(S.data).complete;
  saveProgress();
  renderRail();
  renderActs();
}

function submitQuiz(a) {
  return withBusy('submit', async () => {
    const sel = document.querySelector('input[name="opt"]:checked');
    if (!sel) { $('#result').innerHTML = note('fail', 'Pick an answer first.'); return; }
    const r = await api('/api/submit', { topicId: S.topicId, activityId: a.id, choice: Number(sel.value) });
    $('#result').innerHTML = note(r.passed ? 'pass' : 'fail', r.passed ? '<strong>Correct.</strong> ' + esc(r.explanation || '') : '<strong>Not quite.</strong> Try again, or open a hint.');
    if (r.passed) markPassed(a);
  });
}

function submitCode(a) {
  return withBusy('submit', async () => {
    $('#result').innerHTML = note('info', 'Grading…');
    const r = await api('/api/submit', { topicId: S.topicId, activityId: a.id, code: S.editor.getValue() });
    if (r.compile_error) { $('#result').innerHTML = note('fail', `<strong>Your code did not compile.</strong><pre class="tests">${esc(r.compile_error)}</pre>`); return; }
    const lines = r.results.map((t, i) => {
      const name = `Test ${i + 1}${t.hidden ? ' (hidden)' : ''}`;
      if (t.passed) return `<li>${name}: passed</li>`;
      let d = `<li>${name}: failed${t.error ? ', ' + esc(t.error) : ''}`;
      if (!t.hidden) d += `<pre>Expected:\n${esc(t.expected)}\nYour output:\n${esc(t.got || '')}</pre>`;
      return d + '</li>';
    }).join('');
    $('#result').innerHTML = note(r.passed ? 'pass' : 'fail', `<strong>${r.passed ? 'All tests passed.' : 'Some tests failed.'}</strong><ul class="tests">${lines}</ul>`);
    if (r.passed) markPassed(a);
  });
}

(async function init() {
  try { S.curriculum = await api('/api/curriculum'); } catch (e) { $('#main').innerHTML = `<p class="muted">${esc(e.message)}</p>`; return; }
  const t = S.curriculum.topics.find((x) => isUnlocked(x) && !tp(x.id).complete) || S.curriculum.topics[0];
  openTopic(t.id);
})();
