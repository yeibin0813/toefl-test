/* 중간 저장: 시험 중 위 막대의 「중간 저장」을 누르면 지금 시험 화면 상태(문제·고른 답·남은 시간)를 서버에 두고 처음 화면으로 나간다.
   남은 시간은 멈춰 두었다가 이어 풀 때 그대로 이어진다. 같은 반·이름으로 들어오면 다른 기기에서도 처음 화면 「이어 풀기」에서 계속 푼다.
   이어 푼 시험을 내면 서버가 그 저장을 지운다 (finish가 draft ID를 함께 보낸다). 스피킹은 녹음이 이 창에만 있어서 저장하지 않는다.
   S.exam.draft: 서버에 저장한 ID (처음 저장할 때 만들고, 다시 저장하면 같은 줄을 덮어쓴다)
   S.drafts: 내 중간 저장 목록 [{ id, savedAt, label, info }] (myResults와 함께 받는다. 아직 못 받았으면 null)
   DR: { saving(저장 중이면 시계를 세우고 자동 제출하지 않는다), note(저장했다는 안내), ask(지울지 묻는 ID), err, v(목록을 바꾼 횟수: 늦게 온 예전 목록이 덮어쓰지 않게) } */
const DR = { saving: false, note: '', ask: '', err: '', v: 0 };
// 시험마다 시계로 쓰는 시각들 (리딩·모아 풀기·단어: startedAt·endsAt, 라이팅: partStart·partEnds, 리스닝: 문제마다 qEndsAt)
const DR_TIMES = ['startedAt', 'endsAt', 'partStart', 'partEnds', 'qEndsAt'];

// 시계를 멈춘 사본: 시각마다 지금에서 얼마나 떨어졌는지(ms)로 바꾼다. 이어 풀 때 그 기기의 지금에 더한다
function drFreeze(e, now) {
  const x = JSON.parse(JSON.stringify(e));
  DR_TIMES.forEach(k => { if (typeof x[k] === 'number') x[k] -= now; });
  delete x.ask; delete x.done; delete x.attempt; delete x.qLeft;
  if (x.kind === 'lc') x.resumed = false;  // 이어 풀 때 남은 문제 시간을 다시 잰다 (listening.js 이어서 풀기 화면)
  return x;
}
function drShift(e, d) { DR_TIMES.forEach(k => { if (typeof e[k] === 'number') e[k] += d; }); return e; }

// 목록에 보일 시험 이름과 진행 (예: "TEST 4 · Module 1", "12/35문제 · 남은 시간 08:12")
function drLabel(e) {
  if (e.full) return `풀 모의고사 ${fullNo(e.full)} · ${FULL.find(([k]) => k === (e.kind || e.mod))[1]}`;
  if (e.kind === 'voc') return `구문단어 ${e.set.title}`;
  if (e.kind === 'wr') return `라이팅 ${e.test.title}${e.secs ? ' (재배열)' : ''}`;
  if (e.kind === 'lc') return e.test.mix ? `리스닝 ${e.test.title}` : `리스닝 ${e.test.title} · ${lcModName(e.both ? null : e.mod)}${e.secs ? ` (${lcSecNames(e.secs)})` : ''}`;
  const m = e.test.modules[e.mod];
  if (e.kind === 'words') return m.name + (isRq(e) ? '' : isTpo(e.from) ? ' ' + pracSpan(e) : ` TEST ${e.test.id}`);
  return `TEST ${e.test.id} · ${m.name}`;
}
function drInfo(e, now) {
  const left = ms => `남은 시간 ${fmtTime(ms / 1000)}`;
  if (e.kind === 'voc') { const n = vocKeys(e.set).length; return `${n - vocLeft(e)}/${n}칸`; }
  if (e.kind === 'wr') return `${WR_PARTS[e.part][0]}${e.secs ? '' : ` (${e.part + 1}/3)`} · ${left(e.partEnds - now)}`;
  if (e.kind === 'lc') return `${Object.keys(e.answers).length}/${lcCount(e.test.modules[e.mod], e.secs)}문제`;
  const keys = e.test.modules[e.mod].sets.flatMap(s => keysOfSet(e.mod, s));
  return `${keys.filter(k => (e.answers[k] || '').trim()).length}/${keys.length}문제` + (e.endsAt ? ' · ' + left(e.endsAt - now) : '');
}

// 위 막대 버튼. 리스닝은 문제 화면에서만 (듣는 중에 나가면 그 음원을 다시 들을 수 없다)
function drBtn() {
  const e = S.exam;
  if (!e || e.done || e.kind === 'sp' || (e.kind === 'lc' && (e.step < 0 || e.phase !== 'answer' || e.resumed || !LC.clips))) return '';
  return `<button class="link" data-act="draftAsk">중간 저장</button>`;
}
function viewDraftModal() {
  const e = S.exam, md = S.modal; if (!e || e.done) return '';
  const timed = e.endsAt || e.kind === 'wr' || e.kind === 'lc', ds = S.drafts || [];
  // 저장이 다 찼으면 여기서 하나를 지우고 다시 저장한다 (시험 중에는 처음 화면으로 갈 수 없다)
  const full = md.full && ds.length >= md.full, err = md.full && !full ? '' : md.err;
  return `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="drTitle"><div class="box"><h3 id="drTitle">중간 저장하고 나갈까요?</h3>
    <p class="note" style="margin:0">지금까지 푼 답을 저장하고 처음 화면으로 나가요. ${timed ? `남은 시간은 멈춰 두었다가 이어 풀 때 그대로 이어져요${e.kind === 'lc' ? ' (보던 문제부터, 음원은 다시 받아요)' : ''}. ` : ''}다른 기기에서도 같은 반·이름으로 들어오면 처음 화면 「이어 풀기」에서 계속 풀 수 있어요.</p>
    ${err ? `<div class="banner bad">${esc(err)}</div>` : ''}${md.full ? `${DR.err ? `<div class="banner bad">${esc(DR.err)}</div>` : ''}<ul class="drlist">${ds.map(d => drRow(d, false)).join('')}</ul>` : ''}
    <div class="row"><button class="btn" data-act="draftCancel"${DR.saving ? ' disabled' : ''}>계속 풀기</button><button class="btn primary" data-act="draftSave"${DR.saving ? ' disabled' : ''}>${DR.saving ? '저장 중…' : err ? '다시 저장' : '저장하고 나가기'}</button></div></div></div>`;
}
async function drSave() {
  const e = S.exam; if (!e || e.done || e.kind === 'sp' || DR.saving) return;
  if (e.kind === 'lc' && e.phase !== 'answer') { S.modal = { kind: 'draft', err: '듣는 중에는 저장할 수 없어요. 문제가 나오면 다시 눌러 주세요.' }; render(); return; }
  const now = Date.now();
  // ID를 먼저 이 기기에도 둔다: 저장 중에 창을 닫아도 나중에 이 시험을 내면 서버의 저장이 지워진다
  if (!e.draft) { e.draft = (e.full ? fullDraft(e.full, e.kind || e.mod) : 'd' + now.toString(36)) + Math.random().toString(36).slice(2, 8); persist(); }
  const x = drFreeze(e, now);
  DR.saving = true; S.modal = { kind: 'draft' }; render();
  try {
    const j = await api('saveDraft', Object.assign(me(), { period: S.period, draft: e.draft, label: drLabel(e), info: drInfo(e, now), snap: JSON.stringify(x) }));
    DR.saving = false;
    if (S.exam !== e || e.done) return;
    if (j.full) { S.drafts = j.drafts || []; DR.v++; DR.ask = ''; throw Object.assign(new Error(`중간 저장은 ${j.full}개까지예요. 아래에서 안 풀 시험을 하나 지운 뒤 다시 저장해 주세요.`), { full: j.full }); }
    // 돌려받은 목록에 이 시험이 있을 때만 화면을 비운다 (없으면 답이 사라지니 그대로 둔다)
    if (!(j.drafts || []).some(d => d.id === e.draft)) throw new Error('저장하지 못했어요. 다시 눌러 주세요.');
    if (e.kind === 'lc') { lcRelease(); LC.ask = ''; }
    S.exam = null; lsSet(':exam', null); S.modal = null; S.pick = null; S.lcPick = null; S.screen = 'home';
    S.drafts = j.drafts || []; DR.v++; DR.note = `${drLabel(e)} 저장했어요. 아래 「이어 풀기」에서 계속 풀 수 있어요.`; DR.err = '';
    render(); window.scrollTo(0, 0);
  } catch (err) {
    DR.saving = false;
    if (S.exam !== e || e.done) return;
    drShift(e, Date.now() - now); persist();  // 저장하느라 기다린 시간은 쓴 시간에서 뺀다
    S.modal = { kind: 'draft', err: err.message, full: err.full || 0 }; render();
  }
}

// 처음 화면 「이어 풀기」 (모든 과목 탭 위)
function viewDrafts() {
  const ds = S.drafts || [], note = DR.note ? `<div class="banner ok">${esc(DR.note)}</div>` : '';
  if (!ds.length) return note;
  return `<section class="sheet stack"><div><h2 style="font-size:18px">이어 풀기</h2><p class="note" style="margin:4px 0 0">중간 저장한 시험이에요. 저장할 때 남아 있던 시간부터 이어서 풀어요. 다 풀어 내면 목록에서 빠져요.</p></div>
    ${note}${DR.err ? `<div class="banner bad">${esc(DR.err)}</div>` : ''}
    <ul class="drlist">${ds.map(d => drRow(d, true)).join('')}</ul></section>`;
}
// 저장 한 줄 (resume: 이어 풀기 버튼까지. 시험 중 저장 창에서는 지우기만)
function drRow(d, resume) {
  return `<li><div><b>${esc(d.label)}</b><div class="note">${esc(d.info)} · ${fmtDate(d.savedAt)} 저장</div></div>
    <div class="toolbar">${DR.ask === d.id ? `<span class="note">지울까요? 저장한 답이 사라져요.</span><button class="btn small" data-act="drDrop" data-id="${esc(d.id)}"${S.busy ? ' disabled' : ''}>${S.busy === 'drx' ? '지우는 중…' : '지우기'}</button><button class="btn small" data-act="drAsk" data-id="">취소</button>`
      : `${resume ? `<button class="btn primary small" data-act="drResume" data-id="${esc(d.id)}"${S.busy ? ' disabled' : ''}>${S.busy === 'dr' + d.id ? '불러오는 중…' : '이어 풀기'}</button>` : ''}<button class="btn small" data-act="drAsk" data-id="${esc(d.id)}"${S.busy || DR.saving ? ' disabled' : ''}>지우기</button>`}</div></li>`;
}
async function drResume(id) {
  if (S.busy) return;
  S.busy = 'dr' + id; DR.err = ''; DR.note = ''; DR.ask = ''; render();
  try {
    const j = await api('getDraft', Object.assign(me(), { draft: id }));
    const e = drShift(j.snap, Date.now()); e.draft = id; delete e.attempt; delete e.done; delete e.ask;
    if (e.kind === 'lc') { lcRelease(); LC.ask = ''; }
    S.exam = e; S.result = null; S.pick = null; S.lcPick = null; S.modal = null; S.screen = 'exam'; S.busy = '';
    try { render(); } catch (x) { S.exam = null; S.screen = 'home'; throw new Error('저장한 시험을 열 수 없어요. 지우고 처음부터 다시 풀어 주세요.'); }
    persist(); window.scrollTo(0, 0);
  } catch (err) { DR.err = err.message; S.busy = ''; render(); }
}
async function drDrop(id) {
  if (S.busy) return;
  S.busy = 'drx'; DR.err = ''; render();
  try { const j = await api('dropDraft', Object.assign(me(), { draft: id })); S.drafts = j.drafts || []; DR.v++; DR.ask = ''; }
  catch (err) { DR.err = err.message; }
  S.busy = ''; render();
}

document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-act]'); if (!b) return;
  const act = b.dataset.act;
  if (!/^(dr|draft)/.test(act)) { DR.note = ''; return; }  // 저장했다는 안내는 다른 것을 누르면 지운다
  if (act === 'draftAsk' && S.exam) { if (document.activeElement) document.activeElement.blur(); S.modal = { kind: 'draft' }; render(); }
  else if (act === 'draftCancel' && !DR.saving) { S.modal = null; DR.ask = ''; DR.err = ''; render(); }
  else if (act === 'draftSave') drSave();
  else if (act === 'drResume') drResume(b.dataset.id);
  else if (act === 'drAsk') { DR.ask = b.dataset.id; DR.err = ''; render(); }
  else if (act === 'drDrop') drDrop(b.dataset.id);
});
