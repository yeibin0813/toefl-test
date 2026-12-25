/* 풀 모의고사: 리딩 Module 1 → Module 2 → 리스닝(→ 라이팅 → 스피킹)을 한 시험으로 이어 푼다. 학생이 두 과목과 네 과목 가운데 고른다.
   과목마다 푸는 회차는 시험 ID에 들어 있다: 두 과목 'h리딩_리스닝-…', 네 과목 'f리딩_리스닝_라이팅_스피킹-…'. 화면에서는 리딩 번호로 부른다.
   회차는 선생님이 「풀 모의고사 번호」에 적은 것만 (S.fullTests의 nos). 그 회차는 평소 목록에 나오지 않는다.
   시험 화면과 제출은 과목별 화면을 그대로 쓴다. S.exam.full(시험 ID)이 붙은 시험은 끝나도 결과 대신 여기로 돌아와 다음 부분을 푼다.
   어디까지 풀었는지는 내 기록(myResults의 full)으로 안다. 그래서 창을 닫거나 기기를 바꿔도 이어진다. 점수는 모든 부분을 다 내면 myPred의 fulls로 온다. 라이팅·스피킹은 AI가 채점하고, 선생님이 적으면 그 점수로 바뀐다.
   S.full: 지금 보는 시험 ID */
const FULL = [[0, '리딩 Module 1'], [1, '리딩 Module 2'], ['lc', '리스닝'], ['wr', '라이팅'], ['sp', '스피킹']];
const FULL_SC = [['R', '리딩'], ['L', '리스닝'], ['W', '라이팅'], ['S', '스피킹']];
const fullParts = id => (id[0] === 'h' ? FULL.slice(0, 3) : FULL), fullKind = id => (id[0] === 'h' ? '리딩·리스닝' : '네 과목');
const fullNos = id => id.slice(1).split('-')[0].split('_').map(Number), fullNo = id => fullNos(id)[0], fullPart = a => (a.sp ? 'sp' : a.wr ? 'wr' : a.lc ? 'lc' : a.mod);
// 내가 본 풀 모의고사 (최근 것부터): [{ id, no, at 시작한 부분을 낸 시각, done: 낸 부분들 }]
function fullMine() {
  const by = new Map();
  (mineList() || []).filter(a => a.full).forEach(a => { const f = by.get(a.full) || { id: a.full, no: fullNo(a.full), done: new Set() }; f.done.add(fullPart(a)); f.at = Math.min(f.at || Infinity, a.finishedAt); by.set(a.full, f); });
  return [...by.values()].sort((a, b) => b.at - a.at);
}
const fullOf = id => fullMine().find(f => f.id === id) || { id, no: fullNo(id), at: Infinity, done: new Set() };
const fullNext = f => fullParts(f.id).find(([k]) => !f.done.has(k)) || null;
// 중간 저장 ID의 앞부분 (시험과 부분마다 다르다. 뒤에는 저장할 때마다 새 글자가 붙어서 다른 기기의 저장을 덮지 않는다). 저장해 두었으면 새로 시작하지 않고 가장 최근 저장부터 잇는다
const fullDraft = (id, k) => 'd' + id.split('-')[1] + k, fullSaved = (id, k) => (S.drafts || []).find(d => d.id.startsWith(fullDraft(id, k)));
const fullTotal = v => (v.T ? `총점 <b class="num">${v.T.toFixed(1)}</b>` : v.half ? `리딩 <b class="num">${v.R.toFixed(1)}</b> · 리스닝 <b class="num">${v.L.toFixed(1)}</b>` : '라이팅·스피킹 채점 전');
// 네 과목 시험을 다 냈는데 라이팅이나 스피킹 점수가 없으면 AI 채점을 부른다 (선생님이 먼저 적었으면 부르지 않는다). 안 되면 화면에 「다시 채점하기」가 나온다
const fullRec = (id, p) => (mineList() || []).filter(a => a.full === id && fullPart(a) === p).sort((a, b) => a.finishedAt - b.finishedAt)[0];
function fullAsk(id) {
  const v = S.pred && S.pred.status === 'ok' && S.pred.fulls[id]; if (!v || id[0] === 'h') return;
  [['W', 'wr'], ['S', 'sp']].forEach(([k, p]) => { const a = !v[k] && fullRec(id, p); if (a && gradeOn(a) && !GR.err[a.id]) gradeRec(a.id, p === 'sp'); });
}

function viewFullList() {
  if (!mineList()) return S.mine && S.mine.status === 'err' ? '' : '<div class="note">기록을 불러오는 중…</div>';  // 못 불러왔으면 아래 「내 기록」에 다시 불러오기가 있다
  const tests = S.fullTests || [], mine = fullMine(), fulls = (S.pred && S.pred.fulls) || {}, sc = Object.fromEntries(Object.entries(fulls).map(([k, v]) => [k, Object.assign({ half: k[0] === 'h' }, v)])), going = mine.filter(fullNext), done = mine.filter(f => !fullNext(f));
  const row = (f, note, btn) => `<li><div><b>풀 모의고사 ${f.no} · ${fullKind(f.id)}</b><div class="note">${fmtDate(f.at)} · ${note}</div></div><button class="btn small${btn === '이어서 풀기' ? ' primary' : ''}" data-act="fullOpen" data-id="${esc(f.id)}">${btn}</button></li>`;
  return `${going.length ? `<section class="sheet stack"><h2 style="font-size:18px">이어서 풀기</h2><ul class="drlist">${going.map(f => row(f, `${f.done.size}/${fullParts(f.id).length} 끝남 · 다음은 ${fullNext(f)[1]}`, '이어서 풀기')).join('')}</ul></section>` : ''}
    ${tests.length ? `<section class="tests">${tests.map(t => `<article class="tcard"><h3>모의고사 ${t.nos[0]}</h3>
      <dl>${t.minutes.map((m, i) => `<dt>${FULL[i][1]}</dt><dd>${fmtMin(m)}</dd>`).join('')}<dt>리스닝</dt><dd>Module 1 + 2</dd>${t.nos.length === 4 ? `<dt>라이팅</dt><dd>${fmtMin(Math.round(WR_PARTS.reduce((s, p) => s + p[1], 0) / 60))}</dd><dt>스피킹</dt><dd>11문항</dd>` : ''}</dl>
      <div class="stack" style="gap:8px"><button class="btn primary" data-act="fullNew" data-id="h${t.nos.slice(0, 2).join('_')}">리딩·리스닝만</button>${t.nos.length === 4 ? `<button class="btn primary" data-act="fullNew" data-id="f${t.nos.join('_')}">네 과목 전체</button>` : ''}</div></article>`).join('')}</section>` : `<div class="banner">지금은 풀 수 있는 풀 모의고사가 없어요. 선생님께 문의하세요.</div>`}
    ${done.length ? `<section class="sheet stack"><h2 style="font-size:18px">다 푼 풀 모의고사</h2><ul class="drlist">${done.map(f => row(f, sc[f.id] ? fullTotal(sc[f.id]) : '제출 끝', '점수·오답 노트')).join('')}</ul></section>` : ''}`;
}
// 다 푼 시험의 오답 노트: 부분마다 틀린 문제 수와 단추. 스피킹은 늘 (인터뷰는 틀린 문제를 세지 않는다)
function fullNotes(f, parts) {
  return `<section class="sheet stack" style="max-width:640px"><h2 style="font-size:18px">오답 노트</h2><ul class="drlist">${parts.map(([k, l]) => {
    const a = fullRec(f.id, k), shut = !a || a.hidden, n = shut ? 0 : k === 'sp' ? 1 : a.total - a.score || (k === 'wr' && 1);
    return `<li><div><b>${l}</b><div class="note">${shut ? '이 회차는 지금 닫혀 있어요' : k === 'sp' ? '내 녹음과 예시 답안' : k === 'wr' ? `재배열 ${a.total > a.score ? `틀린 문제 ${a.total - a.score}개` : '모두 맞음'}, 이메일·토론 첨삭` : n ? `틀린 문제 ${n}개` : '틀린 문제가 없어요'}</div></div>${shut ? '' : n ? `<div>${k === 'wr' || k === 'sp' ? `<button class="btn small" data-act="review" data-id="${esc(a.id)}" data-back="full">${k === 'wr' ? '내 글과 첨삭' : '다시 보기'}</button> ` : ''}<button class="btn small primary" data-act="fullNote" data-id="${esc(a.id)}">오답 노트</button></div>` : `<button class="btn small" data-act="review" data-id="${esc(a.id)}" data-back="full">다시 보기</button>`}</li>`; }).join('')}</ul></section>`;
}
// 기록을 열고 바로 틀린 문제의 오답 노트로. 할 수 없으면(정답 공개가 꺼짐) 다시 보기 화면에 까닭이 나온다
async function fullNote(id) {
  await openReview(id, 'full');
  const V = S.review; if (S.screen === 'review' && V && V.id === id && V.status === 'ok' && noteBtn(V)) noteStart(false);
}
// 시험 하나의 화면: 시작 전 안내, 부분 사이, 다 푼 뒤 점수
function viewFull() {
  const f = fullOf(S.full), next = fullNext(f), parts = fullParts(f.id), h = f.id[0] === 'h', head = `<div class="qhead"><h2>풀 모의고사 ${f.no} · ${fullKind(f.id)}</h2></div>`, M = S.mine;
  if (!mineList()) return `<div class="stack">${head}${M && M.status === 'loading' ? '<div class="note">어디까지 풀었는지 불러오는 중…</div>' : `<div class="banner bad">기록을 불러오지 못했어요. <button class="btn small" data-act="mineRetry">다시 불러오기</button></div>`}</div>`;
  const list = `<ul class="drlist">${parts.map(([k, l]) => `<li><div><b>${l}</b></div><span class="note">${f.done.has(k) ? '제출했어요' : next && next[0] === k ? '다음 차례' : ''}</span></li>`).join('')}</ul>`;
  const er = S.err || DR.err, err = er ? `<div class="banner bad">${esc(er)}</div>` : '';
  if (next) return `<div class="stack">${head}
    <section class="sheet stack" style="max-width:640px"><p style="margin:0">${f.done.size ? `<b>${FULL.find(([k]) => k === [...FULL].reverse().find(([q]) => f.done.has(q))[0])[1]}까지 냈어요.</b> 이제 ${next[1]} 차례예요.` : h ? '리딩과 리스닝을 차례로 풀어요. 한 시간쯤 걸려요.' : '리딩, 리스닝, 라이팅, 스피킹을 차례로 풀어요. 한 시간 반쯤 걸려요.'}</p>${list}
      <ul class="note lcrules"><li>시험마다 제한 시간이 있고, 지난 부분으로 돌아갈 수 없어요.</li><li>${h ? '리스닝은 소리가 필요해요.' : '리스닝은 소리, 스피킹은 마이크가 필요해요. 스피킹은 컴퓨터에서 푸는 게 좋아요.'}</li><li>부분과 부분 사이에서 쉬거나 나가도 돼요. 「풀 모의고사」 탭에서 이어서 풀 수 있어요.</li><li>6.0 만점 점수는 ${parts.length === 3 ? '세' : '다섯'} 부분을 다 내면 나와요.</li></ul>${err}
      ${S.exam && S.exam.done ? '<div class="banner warn">보내지 못한 답안이 있어요. 그것부터 보내면 이어서 풀 수 있어요.</div><div class="toolbar"><button class="btn primary" data-act="retry">다시 보내기</button>' : `<div class="toolbar"><button class="btn primary" data-act="fullGo"${S.busy ? ' disabled' : ''}>${S.busy ? '불러오는 중…' : `${next[1]} ${fullSaved(f.id, next[0]) ? '이어 풀기' : '시작'}`}</button>`}<button class="btn" data-act="home"${S.busy ? ' disabled' : ''}>나중에 풀기</button></div></section></div>`;
  const P = S.pred || {}, v = (P.fulls || {})[f.id], back = `<div><button class="btn primary" data-act="home">목록으로</button></div>`;
  if (!v) return `<div class="stack">${head}<div class="banner ok">모든 부분을 선생님께 보냈어요.</div>${P.status === 'loading' ? '<div class="note">점수를 계산하는 중…</div>' : P.status === 'err' ? `<div class="banner bad">점수를 불러오지 못했어요. <button class="btn small" data-act="predRetry">다시 불러오기</button></div>` : '<div class="note">이 회차가 지금 닫혀 있어서 점수는 선생님만 볼 수 있어요.</div>'}${back}</div>`;
  const again = mineList().some(a => a.full !== f.id && !a.practice && a.finishedAt < f.at && (a.testId === f.no || (a.lc && a.lc.id === 'new-' + fullNos(f.id)[1])));
  // 아직 점수가 없는 라이팅·스피킹: 채점하는 중이거나, 안 됐으면 까닭과 다시 채점하기
  const left = h ? [] : [['W', 'wr', '라이팅'], ['S', 'sp', '스피킹']].filter(([k]) => !v[k]).map(([, p, l]) => { const a = fullRec(f.id, p), e = a && GR.err[a.id];
    return !a || !gradeOn(a) ? `<div class="banner warn">${l}은 선생님이 채점하면 나와요. 그때 총점도 나와요.</div>` : e ? `<div class="banner bad">${l}: ${esc(e)} <button class="btn small" data-act="gradeRec" data-id="${esc(a.id)}">다시 채점하기</button></div>` : P.status === 'err' && !GR.busy.has(a.id) ? '<div class="banner bad">점수를 불러오지 못했어요. <button class="btn small" data-act="predRetry">다시 불러오기</button></div>' : `<div class="note">${l} 답을 AI가 채점하고 있어요. 1분쯤 걸려요…</div>`; }), aw = !h && fullRec(f.id, 'wr'), as = !h && fullRec(f.id, 'sp'), why = [aw, as].map(a => a && P.recs && P.recs[a.id] && P.recs[a.id].why).filter(Boolean);
  const e = v.real, real = !e ? '' : h ? `리딩 ${e.R.toFixed(1)} · 리스닝 ${e.L.toFixed(1)}` : e.T ? e.T.toFixed(1) : '';
  return `<div class="stack">${head}<section class="sheet stack" style="max-width:640px">
      <div><b>${h ? '모의고사 점수' : '모의고사 총점'}</b> <span class="note">6.0 만점</span></div>${v.T ? `<div class="score"><div class="big">${v.T.toFixed(1)}<small>/6.0</small></div></div>` : left.join('')}
      <div class="stats">${FULL_SC.slice(0, h ? 2 : 4).map(([k, l]) => `<div class="part"><div class="lbl">${l}</div><div class="val">${v[k] ? v[k].toFixed(1) : '<span class="note">채점 전</span>'}</div></div>`).join('')}</div>
      ${why.length ? `<div class="note" style="white-space:pre-line">${esc(why.join('\n'))}</div><p class="note" style="margin:0">라이팅과 스피킹은 AI가 먼저 채점해요. 선생님이 점수를 고치면 그 점수로 바뀌어요.</p>` : ''}
      ${again ? '<p class="note" style="margin:0">전에 풀어 본 회차라서 점수가 실제보다 높게 나올 수 있어요.</p>' : ''}
      <p class="note" style="margin:0">이 시험에서 푼 것에 시험의 난이도를 넣어 계산한 점수예요. ${!real ? '' : (h ? e.R === v.R && e.L === v.L : e.T === v.T) ? '실제 시험도 이쯤으로 예상돼요. ' : `전에 푼 문제와 학원 점수까지 보면 실제 시험은 <b>${real}</b>쯤으로 예상돼요. `}정식 성적이 아니에요.</p></section>${fullNotes(f, parts)}${back}</div>`;
}
// 다음 부분을 연다. 과목별 시작 함수가 실패하면 화면은 그대로이고 S.err만 남는다
async function fullGo() {
  const id = S.full, [r, l, w, s] = fullNos(id), was = fullNext(fullOf(id)); if (!was || S.busy || (S.exam && S.exam.done)) return;  // 못 보낸 답안이 있으면 그것부터 보낸다 (새로 시작하면 지워진다)
  // 그사이 다른 기기에서 풀었거나 저장했을 수 있어서 기록을 새로 받는다. 달라졌으면 시작하지 않고 화면만 고친다
  const had = !!fullSaved(id, was[0]);
  S.busy = 'full'; S.err = DR.err = ''; render(); await loadMine(); S.busy = '';
  if (S.full !== id || S.screen !== 'full') return;
  const next = fullNext(fullOf(id)), k = next && next[0], saved = next && fullSaved(id, k);
  if (!mineList() || k !== was[0] || !!saved !== had) { if (mineList()) { S.err = '다른 기기에서 푼 것이 있어서 새로 고쳤어요. 확인하고 다시 눌러 주세요.'; if (!next) { S.err = ''; loadPred(); } } render(); return; }
  if (saved) return drResume(saved.id);
  if (k === 'lc') { await startLc('new-' + l); if (S.screen === 'lcpick') startLcModule('all'); }
  else if (k === 'wr') await startWr(w);
  else if (k === 'sp') await startSp(s);
  else { await startTest(r); if (S.screen === 'pick') startModule(k, true); }
  if (S.screen === 'exam' && S.exam) { S.exam.full = id; persist(); }
}
// 부분 하나를 냈거나 시작 전에 그만뒀을 때. 시험 중에 새로고침했으면 내 기록이 아직 없다
// fresh: 목록에서 열 때는 다른 기기에서 푼 것까지 새로 받는다
function fullBack(id, fresh) {
  S.full = id; S.tab = 'full'; S.screen = 'full'; S.result = S.pick = S.lcPick = null; S.err = DR.err = '';
  if (!mineList() || fresh) loadMine().then(loadPred); else if (!fullNext(fullOf(id))) loadPred();
  render(); window.scrollTo(0, 0);
}
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-act]'); if (!b) return;
  const act = b.dataset.act;
  if (act === 'fullNew') fullBack(`${b.dataset.id}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`);
  else if (act === 'fullOpen') fullBack(b.dataset.id, true);
  else if (act === 'fullGo') fullGo();
  else if (act === 'fullNote') fullNote(b.dataset.id);
});
