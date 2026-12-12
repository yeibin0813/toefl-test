/* 약점 분석: 내 기록(지금 열린 회차만)에서 과목별로 유형별 정답률을 보여 주고, 틀렸던 문항을 많이 틀린 것부터 다시 풀게 한다.
   리딩은 섹션(Complete the Words·Daily Life·Academic)과 문제 유형(주제·추론·어휘 …), 리스닝은 섹션과 문제 유형(주제·세부·추론 …),
   라이팅은 재배열(Build a Sentence)만 정답 문장의 유형(간접 의문문·관계사절 …)으로 나눠 본다.
   약한 유형(정답률이 낮은 유형)은 무엇을 묻는지와 공부 팁을 보여 주고, 「유형 연습」으로 그 유형 문제만 모아 푼다:
   마지막에 틀린 문제 먼저, 모자라면 안 푼 문제 (서버가 고른다). 리딩은 모아 풀기 화면(startRq), 리스닝은 시험 화면(startLcMix), 재배열은 다시 풀기 화면(startWr). 유형 연습 결과는 기록에 남는다.
   스피킹은 Listen and Repeat만: 자동 확인한 문장을 길이별로 보고, 지금 틀린 문장을 「틀린 문장 다시 풀기」(speaking.js)로 푼다 (그 결과는 기록에 남는다).
   리딩·리스닝 「틀린 문제 다시 풀기」는 이 화면에서 바로 채점하고 결과는 기록에 남지 않는다.
   문항 키: 리딩 "r|회차|모듈|번호", 빈칸 "w|회차|모듈|번호", 리스닝 "l|회차 ID|모듈|번호" (서버 myWrong·checkWrong과 같다)
   W = { status, err, busy, stats: { rc: 섹션, lc, rq: 리딩 문제 유형, lq: 리스닝 문제 유형, wr: 재배열 문장 유형, sp: 문장 길이 }, groups, sp: 틀린 문장, bs: 틀린 재배열 문항, showAnswers,
     subj: 'rc'|'lc'|'wr'|'sp', answers: { 키: 답 }, res: { 키: { ok, correct, full, ex } }, audio: { "회차|모듈": 'loading'|'ok'|'err' } } */
let W = null;
// 과목과 그 과목의 유형 (stats 키, 이름, 문제 묶음 kind)
const WSUBJ = [['rc', '리딩', [['words', 'Complete the Words'], ['daily', 'Daily Life'], ['academic', 'Academic Passage']]],
  ['lc', '리스닝', [['response', 'Best Response'], ['conversation', 'Conversation'], ['announcement', 'Announcement'], ['talk', 'Academic Talk']]],
  ['wr', '라이팅', []],  // 재배열 문장 유형 (아래 BS)
  ['sp', '스피킹', [['short', '짧은 문장 · 8단어 이하'], ['mid', '중간 문장 · 9~11단어'], ['long', '긴 문장 · 12단어 이상']]]];
// 리딩 문제 유형 RQ·RQ_NAME은 review.js에 (관리자 페이지와 같이 쓴다). 유형마다 무엇을 묻는지와 공부 팁
const RQ_TIP = {
  main: '글 전체가 무엇에 관한 것인지, 왜 쓴 글인지 묻는 문제예요. 첫 문단과 문단마다 첫 문장을 보고 글 전체를 덮는 보기를 고르세요. 한 문단만 다룬 보기나 글보다 넓은 보기는 오답이에요.',
  detail: '글에 직접 나온 사실을 묻는 문제예요 (According to…). 문제의 핵심 단어를 지문에서 찾아 그 문장을 다시 읽고, 같은 단어보다 같은 뜻을 다른 말로 바꾼 보기를 고르세요.',
  infer: '글에 직접 쓰여 있지는 않지만 글로 알 수 있는 것을 묻는 문제예요. 근거 문장을 먼저 찾고 거기서 한 걸음만 나아간 보기를 고르세요. 글에 없는 내용을 더한 보기는 오답이에요.',
  vocab: '지문의 단어와 뜻이 가장 가까운 말을 고르는 문제예요. 보기를 그 문장에 넣어 읽어 보고 뜻이 자연스럽게 통하는지 확인하세요. 모르는 단어는 앞뒤 문장에서 힌트를 찾으세요.',
  not: '글과 맞지 않거나 글에 나오지 않은 것을 고르는 문제예요. NOT·EXCEPT에 표시해 두고, 보기 넷을 하나씩 지문과 맞춰 보며 맞는 보기를 지워 나가세요.',
  purpose: '글쓴이가 왜 그 내용을 넣었는지, 그 문단이 어떤 역할을 하는지 묻는 문제예요. 그 문장 바로 앞에서 무엇을 말하고 있었는지 보고, 예시·근거·대조 가운데 무엇인지 고르세요.',
  insert: '주어진 문장이 들어갈 자리를 고르는 문제예요. 주어진 문장의 this·these·such·however·also 같은 말이 가리키는 내용이 바로 앞 문장에 있는 자리를 찾으세요.',
  sentence: '지문에서 문제가 말하는 문장을 찾는 문제예요. 문제의 조건(이유·결과·예시 등)을 먼저 정리하고, 그 조건을 그대로 담은 문장을 고르세요.'
};
// 리스닝 문제 유형 (서버 lqType_·LQ_NAME과 같은 키)과 공부 팁
const LQ = [['response', '응답 고르기', '짧은 말을 듣고 가장 자연스러운 대답을 고르는 문제예요. 첫 단어(의문사·조동사)를 꼭 잡고, 들은 단어를 그대로 반복한 보기는 함정일 때가 많아요.'],
  ['main', '주제·목적', '대화·안내·강의가 전체적으로 무엇에 관한 것인지, 왜 하는지 묻는 문제예요. 처음 20~30초에 주제가 나오니 도입부를 집중해서 듣고, 한 부분만 다룬 보기는 고르지 마세요.'],
  ['detail', '세부 내용', '들은 내용을 그대로 확인하는 문제예요 (According to…, What does the speaker say about…). 이유·예시·숫자·조언을 짧게 메모하고, 같은 단어보다 같은 뜻을 바꿔 말한 보기를 고르세요.'],
  ['infer', '추론·예측', '직접 말하지는 않았지만 들은 내용으로 알 수 있는 것, 다음에 할 일을 묻는 문제예요. 근거가 된 말을 떠올리고 거기서 한 걸음만 나아간 보기를 고르세요. 너무 멀리 간 보기는 오답이에요.'],
  ['purpose', '의도·태도', '화자가 왜 그 말이나 예를 꺼냈는지, 그 말이 무슨 뜻인지, 어떤 태도인지 묻는 문제예요. 예시는 바로 앞에 말한 요점을 뒷받침하려고 나오니 앞뒤 흐름과 말투로 속뜻을 잡으세요.']];
const LQ_NAME = Object.fromEntries(LQ);
// 재배열 문장 유형 (서버 bsType_·BS_NAME과 같은 키)과 공부 팁
const BS = [['embq', '간접 의문문 (질문형)', '"Do you know if…?", "Can you tell me where…?"처럼 질문 안에 또 의문문이 든 문장이에요. 앞은 질문 순서, if·의문사 뒤는 주어 + 동사 순서예요 (where is it ✗ → where it is ✓).'],
  ['embs', '간접 의문문 (평서형)', '"He wanted to know when…", "I\'m not sure who…"처럼 묻거나 모르는 내용을 전하는 문장이에요. 의문사·if 뒤는 주어 + 동사 순서이고, 앞 동사가 과거(wanted, asked)면 뒤도 과거(was, would)로 맞춰요.'],
  ['q', '직접 의문문', '"Have you … yet?", "What type of … do you …?" 같은 질문이에요. 의문사(+명사) → 조동사(do·have·will·can) → 주어 → 동사 순서로 놓고, yet·already 같은 부사는 끝 쪽에 두세요.'],
  ['rel', '관계사절', '"the one that has…", "The book I read…"처럼 명사 뒤에서 that·who·where 절이 꾸며 주는 문장이에요. 꾸밈받는 명사 바로 뒤에 관계사절을 붙이고, 그 절의 동사와 문장 전체의 동사를 구분하세요. that은 빠지기도 해요.'],
  ['neg', '부정문', 'not, never, no, didn\'t, haven\'t … yet 같은 부정 표현이 든 문장이에요. not은 조동사 바로 뒤(didn\'t have, was not able to), never는 일반동사 앞, yet은 문장 끝에 와요.'],
  ['basic', '평서문 기본 구조', '위 유형이 아닌 주어 + 동사 + 목적어·보어 문장이에요 (to부정사·수동태·완료 시제 포함). 주어와 동사를 먼저 찾고, 목적어 → 장소 → 시간 순서로 붙이세요.']];
const BS_NAME = Object.fromEntries(BS);
WSUBJ.find(x => x[0] === 'wr')[2] = BS.map(([k, l]) => [k, l]);
// 과목마다 유형 연습에 쓰는 유형 [키, 이름, 팁], 정답률(stats) 이름, 시작 버튼 동작·바쁨 표시 앞글자 (startRq 'rq', startLcMix 'lq', startWr 'bs')
const WTYPE = { rc: [RQ.map(([k, l]) => [k, l, RQ_TIP[k]]), 'rq', 'wRq'], lc: [LQ, 'lq', 'wLq'], wr: [BS, 'wr', 'wBs'] };
const WBUSY = { rc: 'rq', lc: 'lq', wr: 'bs' };
// 발음 평가 점수 (서버 PA_KEYS와 같은 키). 70점 아래를 낮은 점수로 본다 (서버 PA_LOW)
const PA = [['a', '발음'], ['p', '억양'], ['f', '유창성']];
const wSubjOf = g => (g.kind === 'l' ? 'lc' : 'rc');
const wSecOf = g => (g.kind === 'w' ? 'words' : g.sec || 'daily');
const wKey = (g, n) => [g.kind, g.t, g.mi, n].join('|');
const wKeys = g => (g.kind === 'w' ? g.ns.map(n => wKey(g, n)) : g.qs.map(q => wKey(g, q.n)));
const wWorst = g => Math.max(...(g.kind === 'w' ? g.counts : g.qs).map(c => c.wrong));
const wTimes = c => `${c.seen}번 중 ${c.wrong}번 틀렸어요`;

async function openWrong() {
  const me_ = W = { status: 'loading', subj: ['lc', 'wr', 'sp'].includes(S.tab) ? S.tab : 'rc', answers: {}, res: {}, audio: {} };
  S.screen = 'wrong'; S.err = ''; render(); window.scrollTo(0, 0);
  try {
    const j = await api('myWrong', me());
    if (W !== me_) return;
    const st = j.stats || {};
    Object.assign(W, { status: 'ok', stats: { rc: st.rsec || {}, lc: st.lc || {}, rq: st.rq || {}, lq: st.lq || {}, wr: st.bs || {}, sp: st.sp || {}, pa: st.pa || {} }, groups: j.groups.sort((a, b) => wWorst(b) - wWorst(a)),
      sp: j.sp || [], bs: j.bs || [], pa: j.pa || [], paOn: !!j.paOn, showAnswers: j.showAnswers });
    // 고른 과목에 기록이 없으면 기록이 있는 첫 과목으로
    if (!Object.keys(W.stats[W.subj]).length) W.subj = (WSUBJ.find(([k]) => Object.keys(W.stats[k]).length) || [W.subj])[0];
  } catch (e) { if (W !== me_) return; W.status = 'err'; W.err = e.message; }
  if (S.screen === 'wrong') render();
}
async function checkWrong() {
  const answers = {};
  W.groups.filter(g => wSubjOf(g) === W.subj).flatMap(wKeys).forEach(k => { if (W.answers[k] && !W.res[k]) answers[k] = W.answers[k]; });
  if (!Object.keys(answers).length) { W.err = '새로 고른 답이 없어요. 답을 고른 뒤 채점해 주세요.'; render(); return; }
  W.busy = true; W.err = ''; render();
  try { const j = await api('checkWrong', Object.assign(me(), { answers })); Object.assign(W.res, j.results); W.showAnswers = j.showAnswers; }
  catch (e) { W.err = e.message; }
  W.busy = false; if (S.screen === 'wrong') render();
}
// 리스닝: 그 회차·모듈의 음원 묶음을 받아 다시 보기 재생기(LCR)에 "회차|모듈:음원" 이름으로 더한다
async function wrongAudio(id, mi) {
  const k = id + '|' + mi; if (W.audio[k] === 'loading' || W.audio[k] === 'ok') return;
  if (LCR.key !== 'wrong') { rvRelease(); LCR.key = 'wrong'; }
  lcMediaFree(); W.audio[k] = 'loading'; W.err = ''; render();
  const me_ = W;
  try {
    const j = await api('getAudio', Object.assign(me(), { id, module: mi }));
    if (W !== me_ || LCR.key !== 'wrong') return;
    LCR.clips = LCR.clips || {};
    Object.entries(j.pack.clips).forEach(([c, b64]) => { LCR.clips[k + ':' + c] = URL.createObjectURL(new Blob([b64bytes(b64)], { type: 'audio/mpeg' })); });
    W.audio[k] = 'ok';
  } catch (e) { if (W !== me_) return; W.audio[k] = 'err'; W.err = e.message; }
  if (S.screen === 'wrong') render();
}

function viewWrong() {
  const back = `<button class="btn" data-act="home">처음 화면으로</button>`, head = `<div class="qhead"><h2>약점 분석</h2></div>`;
  if (W.status === 'loading') return `<div class="sheet stack" style="max-width:520px"><h2>기록을 분석하는 중…</h2><div>${back}</div></div>`;
  if (W.status === 'err') return `<div class="sheet stack" style="max-width:520px"><h2>약점 분석을 불러오지 못했어요</h2><div class="banner bad">${esc(W.err)}</div>
    <div class="toolbar"><button class="btn primary" data-act="wrongOpen">다시 시도</button>${back}</div></div>`;
  const tabs = `<div class="tabs" role="tablist">${WSUBJ.map(([k, l]) => `<button class="tab${W.subj === k ? ' on' : ''}" role="tab" aria-selected="${W.subj === k}" data-act="wSubj" data-k="${k}">${l}</button>`).join('')}</div>`;
  if (W.subj === 'sp') return viewWrongSp(head, tabs, back);
  if (W.subj === 'wr') return viewWrongWr(head, tabs, back);
  const [, , types] = WSUBJ.find(x => x[0] === W.subj), st = W.stats[W.subj] || {};
  const list = W.groups.filter(g => wSubjOf(g) === W.subj), keys = list.flatMap(wKeys), done = keys.filter(k => W.res[k]);
  const shown = types.filter(([k]) => st[k] && st[k][1]);
  const tiles = shown.length ? wTiles(shown, st, 1)
    : `<div class="tablebox"><div class="empty">아직 지금 열린 ${W.subj === 'rc' ? '리딩' : '리스닝'} 회차를 푼 기록이 없어요.</div></div>`;
  // 리딩 문제 유형: 3문항 이상 푼 유형 가운데 가장 낮은 것을 "가장 약해요"로 (한두 문항으로 갈리지 않게)
  const rq = W.stats.rq || {}, rqShown = W.subj === 'rc' ? RQ.filter(([k]) => rq[k] && rq[k][1]) : [];
  const rqTiles = rqShown.length ? `<h3 style="margin:6px 0 0">문제 유형별 <span class="note" style="font-weight:400">Daily Life·Academic 문제를 유형으로 나눴어요</span></h3>${wTiles(rqShown, rq, 3)}` : '';
  const lq = W.stats.lq || {}, lqShown = W.subj === 'lc' ? LQ.filter(([k]) => lq[k] && lq[k][1]) : [];
  const lqTiles = lqShown.length ? `<h3 style="margin:6px 0 0">문제 유형별 <span class="note" style="font-weight:400">문제가 무엇을 묻는지로 나눴어요</span></h3>${wTiles(lqShown, lq, 3)}` : '';
  // 리딩은 섹션마다 나눠 보여 주고, 리스닝은 많이 틀린 순서 그대로 (묶음마다 유형이 적혀 있다)
  const sections = W.subj === 'rc' ? types.map(([k, l]) => { const gs = list.filter(g => wSecOf(g) === k); return gs.length ? `<h3 class="rvmod">${l}</h3>${gs.map(wGroup).join('')}` : ''; }).join('') : list.map(wGroup).join('');
  return `<div class="stack">${head}
    <p class="note" style="margin:0">지금 열린 회차에서 낸 기록으로 유형별 정답률을 보고, 약한 유형은 그 유형 문제만 모아 연습해요. 아래 「틀린 문제 다시 풀기」는 이 화면에서 바로 채점하고 기록에 남지 않아요.</p>
    ${tabs}
    ${tiles}${rqTiles}${lqTiles}
    ${wWeak(W.subj)}
    <h3 style="margin:6px 0 0">틀린 문제 다시 풀기 <span class="note num" style="font-weight:400">${keys.length}문항</span></h3>
    ${done.length ? `<div class="banner ok">채점한 ${done.length}문제 중 <b class="num">${done.filter(k => W.res[k].ok).length}</b>문제를 맞혔어요.${W.showAnswers ? '' : ' 선생님이 정답 공개를 꺼 두셔서 맞았는지만 보여요.'}</div>` : ''}
    ${sections || `<div class="tablebox"><div class="empty">${shown.length ? '틀린 문제가 없어요. 잘했어요!' : '틀린 문제가 없어요.'}</div></div>`}
    ${W.err ? `<div class="banner bad">${esc(W.err)}</div>` : ''}${S.err ? `<div class="banner bad">${esc(S.err)}</div>` : ''}
    <div class="toolbar">${list.length ? `<button class="btn primary" data-act="wCheck"${W.busy ? ' disabled' : ''}>${W.busy ? '채점 중…' : '채점하기'}</button>` : ''}
      ${done.length ? `<button class="btn" data-act="wReset">처음부터 다시 풀기</button>` : ''}<span class="spacer"></span>${back}</div></div>`;
}
// 스피킹 (Listen and Repeat): 문장 길이별 정답률과 지금 틀린 문장. 대본은 보내지 않는다 (들은 말과 일치율만)
function viewWrongSp(head, tabs, back) {
  const [, , types] = WSUBJ.find(x => x[0] === 'sp'), st = W.stats.sp, shown = types.filter(([k]) => st[k] && st[k][1]), list = W.sp;
  const where = W.paOn ? '' : '컴퓨터에서 ';  // 발음 평가를 켜면 휴대폰 녹음도 채점된다
  const tiles = shown.length ? wTiles(shown, st, 3, '문장')
    : `<div class="tablebox"><div class="empty">아직 지금 열린 스피킹 회차에서 채점된 Listen and Repeat 문장이 없어요. 문장은 ${where}풀 때 자동으로 채점돼요.</div></div>`;
  const pst = W.stats.pa, pshown = PA.filter(([k]) => pst[k] && pst[k][1]), low = W.pa, cell = v => `<td class="num"${v != null && v < 70 ? ' style="color:var(--bad)"' : ''}>${v == null ? '–' : v}</td>`;
  const pa = pshown.length ? `<h3 style="margin:6px 0 0">발음 · 억양 · 유창성</h3>
    <p class="note" style="margin:0">Microsoft Azure 발음 평가가 문장마다 매긴 0~100점의 평균이에요. 발음: 소리가 원어민 발음과 얼마나 가까운지. 억양: 강세·높낮이·리듬이 자연스러운지. 유창성: 단어 사이에서 어색하게 끊기거나 머뭇거리지 않는지.</p>
    ${wTiles(pshown, pst, 3, '문장', true)}
    ${low.length ? `<p class="note" style="margin:0">마지막으로 풀었을 때 70점 아래 점수가 있는 문장이에요 (낮은 것부터 10개).</p>
    <div class="tablebox"><table><thead><tr><th>문장</th>${PA.map(([, l]) => `<th>${l}</th>`).join('')}</tr></thead><tbody>${low.map(x => `<tr><td>${esc(x.title)} · <span class="num">${x.n}</span>번 문장</td>${PA.map(([k]) => cell(x[k])).join('')}</tr>`).join('')}</tbody></table></div>` : ''}`
    : W.paOn ? `<p class="note" style="margin:0">발음·억양·유창성 점수는 이제부터 내는 Listen and Repeat 녹음에 매겨져요.</p>` : '';
  const last = x => !x.last ? '' : x.last.none ? '녹음 없음' : `“${esc(x.last.heard || '…')}” · 일치 <span class="num">${x.last.m}%</span>`;
  const rows = list.map(x => `<tr><td>${esc(x.title)} · <span class="num">${x.n}</span>번 문장</td><td class="num">${x.words}단어</td><td class="num">${x.seen}번 중 ${x.wrong}번</td><td>${last(x)}</td></tr>`).join('');
  return `<div class="stack">${head}
    <p class="note" style="margin:0">지금 열린 회차에서 낸 Listen and Repeat 기록으로 문장 길이별 정답률을 봐요. ${W.paOn ? '컴퓨터와 휴대폰 모두' : '컴퓨터에서 푼 문장만'} 채점돼요: 들은 말이 문장 단어의 80% 이상과 맞으면 맞음이에요. 녹음이 없는 문장은 틀림으로 세요. 인터뷰는 채점하지 않아요.</p>
    ${tabs}
    ${tiles}
    ${pa}
    <h3 style="margin:6px 0 0">틀린 문장 다시 풀기 <span class="note num" style="font-weight:400">${list.length}문장</span></h3>
    ${list.length ? `<p class="note" style="margin:0">마지막으로 풀었을 때 틀린 문장이에요. 다시 풀기는 한 번에 7문장까지 나오고, ${where}풀면 바로 채점돼요. 다시 푼 결과는 기록에 남아서, 맞힌 문장은 이 목록에서 빠져요.</p>
    ${W.paOn || spSrOk() ? '' : `<div class="banner">이 기기에서는 자동 채점이 안 돼요. 여기서 다시 풀면 녹음한 문장은 맞은 것으로 치고 이 목록에서 빠져요. 컴퓨터에서 풀어 주세요.</div>`}
    <div class="tablebox"><table><thead><tr><th>문장</th><th>길이</th><th>틀린 횟수</th><th>마지막에 들은 말</th></tr></thead><tbody>${rows}</tbody></table></div>`
      : `<div class="tablebox"><div class="empty">틀린 문장이 없어요.</div></div>`}
    ${S.err ? `<div class="banner bad">${esc(S.err)}</div>` : ''}
    <div class="toolbar">${list.length ? `<button class="btn primary" data-act="wSpRedo"${S.busy ? ' disabled' : ''}>${S.busy === 'spWrong' ? '불러오는 중…' : '틀린 문장 다시 풀기'}</button>` : ''}<span class="spacer"></span>${back}</div></div>`;
}
// 약한 유형 연습: 3문항 이상 푼 유형 가운데 틀린 적이 있는 유형을 정답률이 낮은 것부터 두 개까지, 무엇을 묻는지·공부 팁과 연습 버튼으로.
// 나머지 유형도 아래 작은 버튼으로 연습할 수 있다 (기록이 없어도). 시작에 실패하면 S.err가 이 화면에 보인다
function wWeak(subj) {
  const [types, sk, act] = WTYPE[subj], st = W.stats[sk] || {}, pct = k => st[k][0] / st[k][1];
  const weak = types.filter(([k]) => st[k] && st[k][1] >= 3 && st[k][0] < st[k][1]).sort((a, b) => pct(a[0]) - pct(b[0])).slice(0, 2);
  const btn = (k, l, tip, main) => { const busy = S.busy === WBUSY[subj] + k;
    return `<button class="btn${main ? ' primary' : ' small'}" data-act="${act}" data-k="${k}" title="${esc(tip)}"${S.busy ? ' disabled' : ''}>${busy ? '불러오는 중…' : main ? `${esc(l)} 문제 연습하기` : esc(l)}</button>`; };
  const max = { rc: 15, lc: 12, wr: 15 }[subj];
  const cards = weak.map(([k, l, tip]) => `<div class="sheet stack"><div class="qhead" style="margin:0"><h3>${esc(l)} <span class="num" style="color:var(--bad)">${Math.round(pct(k) * 100)}%</span></h3>
      <span class="note num">${st[k][1]}문항 중 ${st[k][0]}개 맞음</span></div><p style="margin:0">${esc(tip)}</p><div>${btn(k, l, tip, true)}</div></div>`).join('');
  const rest = types.filter(([k]) => !weak.some(w => w[0] === k));
  return `<h3 style="margin:6px 0 0">약한 유형 연습</h3>
    <p class="note" style="margin:0">고른 유형 문제만 지금 열린 회차에서 모아 한 번에 ${max}문제까지 풀어요. 마지막에 틀렸던 문제를 먼저 골라 넣고, 모자라면 아직 안 푼 문제로 채워요. 결과는 내 기록에 남고 이 분석에도 들어가요.</p>
    ${cards || `<div class="tablebox"><div class="empty">${Object.keys(st).length ? '3문항 이상 푼 유형 가운데 틀린 유형이 없어요.' : '아직 유형별로 나눌 기록이 없어요.'} 아래에서 연습할 유형을 골라도 돼요.</div></div>`}
    <div class="toolbar" style="flex-wrap:wrap"><span class="note">${weak.length ? '다른 유형' : '유형'} 연습</span>${rest.map(([k, l, tip]) => btn(k, l, tip)).join('')}</div>`;
}
// 라이팅 (재배열): 문장 유형별 정답률, 약한 유형 연습, 지금 틀린 문항 (정답 문장은 보내지 않는다: 앞 문장과 유형만)
function viewWrongWr(head, tabs, back) {
  const [, , types] = WSUBJ.find(x => x[0] === 'wr'), st = W.stats.wr, shown = types.filter(([k]) => st[k] && st[k][1]), list = W.bs;
  const tiles = shown.length ? wTiles(shown, st, 3) : `<div class="tablebox"><div class="empty">아직 지금 열린 라이팅 회차에서 재배열을 푼 기록이 없어요.</div></div>`;
  const rows = list.map(x => `<tr><td>${esc(x.title)} · <span class="num">${x.n}</span>번</td><td>${esc(BS_NAME[x.p] || '')}</td><td>${esc(x.ctx || '')}</td><td class="num">${x.seen}번 중 ${x.wrong}번</td></tr>`).join('');
  return `<div class="stack">${head}
    <p class="note" style="margin:0">지금 열린 회차에서 낸 라이팅 기록의 재배열(Build a Sentence)을 정답 문장의 유형으로 나눠 정답률을 봐요. 답을 낸 문항만 세고, 이메일·토론 글은 채점하지 않아서 넣지 않아요.</p>
    ${tabs}
    ${tiles}
    ${wWeak('wr')}
    <h3 style="margin:6px 0 0">틀린 문제 다시 풀기 <span class="note num" style="font-weight:400">${list.length}문항</span></h3>
    ${list.length ? `<p class="note" style="margin:0">마지막으로 풀었을 때 틀린 재배열 문항이에요. 다시 풀기는 한 번에 30문항까지 나오고, 결과는 기록에 남아서 맞힌 문항은 이 목록에서 빠져요.</p>
    <div class="tablebox"><table><thead><tr><th>문항</th><th>유형</th><th>앞 문장</th><th>틀린 횟수</th></tr></thead><tbody>${rows}</tbody></table></div>`
      : `<div class="tablebox"><div class="empty">틀린 문항이 없어요.</div></div>`}
    ${S.err ? `<div class="banner bad">${esc(S.err)}</div>` : ''}
    <div class="toolbar">${list.length ? `<button class="btn primary" data-act="wWrRedo"${S.busy ? ' disabled' : ''}>${S.busy === 'wrWrong' ? '불러오는 중…' : '틀린 문제 다시 풀기'}</button>` : ''}<span class="spacer"></span>${back}</div></div>`;
}
// 리딩 유형 연습: 고른 유형 문제만 지문과 함께 받아 모아 풀기 화면(kind 'words')으로 푼다. 제한 시간 없음, 받은 문항(keys)만 채점
async function startRq(qt) {
  S.busy = 'rq' + qt; S.err = ''; render();
  try {
    const sec = 'rq-' + qt, j = await api('getWords', Object.assign(me(), { sec }));
    const sets = j.sets.map(s => Object.assign({}, s, { type: 'read', kp: s.t + '-' + s.mi })), ts = sets.map(s => s.t);
    S.tab = 'rc'; S.pick = null;
    S.exam = { kind: 'words', from: Math.min(...ts), to: Math.max(...ts), sec, test: { id: '', modules: [{ name: PRAC_NAME[sec], sets }] }, mod: 0, set: 0, answers: {}, startedAt: Date.now(), limit: 0, endsAt: null, used: [] };
    persist(); S.screen = 'exam'; S.busy = ''; render(); window.scrollTo(0, 0);
  } catch (e) { S.err = e.message; S.busy = ''; render(); }
}
// 정답률 칸들. min문항 이상 푼 칸이 둘 이상이고 정답률이 다 같지 않으면 가장 낮은 칸을 "가장 약해요"로 칠한다
// score면 st가 [점수 합, 점수 수]라서 평균 점수를 보인다 (발음 평가)
function wTiles(shown, st, min, unit = '문항', score) {
  const pct = v => Math.round(score ? v[0] / v[1] : v[0] / v[1] * 100), cand = shown.filter(([k]) => st[k][1] >= min);
  const ps = cand.map(([k]) => pct(st[k])), lo = Math.min(...ps), weakest = cand.length > 1 && lo < Math.max(...ps) ? cand[ps.indexOf(lo)][0] : null;
  return `<div class="parts">${shown.map(([k, l]) => `<div class="part${k === weakest ? ' weak' : ''}"><div class="lbl">${l}${k === weakest ? ' · 가장 약해요' : ''}</div>
      <div class="val">${pct(st[k])}${score ? '점' : '%'}</div><div class="note num">${score ? `${st[k][1]}${unit} 평균` : `${st[k][1]}${unit} 중 ${st[k][0]}개 맞음`}</div></div>`).join('')}</div>`;
}
function wGroup(g) {
  const where = g.kind === 'l' ? `${esc(g.title)} · Module ${g.mi + 1}` : isTpo(g.t) ? tpoName(g.t) : `TEST ${esc(g.t)} · Module ${g.mi + 1}`;
  if (g.kind === 'w') return wWords(g, where);
  const cards = g.qs.map(q => wCard(g, q)).join('');
  if (g.kind === 'r') return `<div class="split rvsplit"><div class="sheet passage"><div class="eyebrow">${where}${g.sk ? ' · ' + esc(g.sk) : ''}</div>${g.title ? `<h3>${esc(g.title)}</h3>` : ''}${wPassage(g)}</div>
    <div class="stack">${cards}</div></div>`;
  const k = g.t + '|' + g.mi, a = W.audio[k];
  const audio = a === 'ok' ? rvPlayer(k + ':' + g.clip, g.heading) : a === 'loading' ? `<div class="note">음원을 불러오는 중이에요… (약 ${lcMB(g.mb)}MB)</div>`
    : `<div><button class="btn small" data-act="wAudio" data-id="${esc(g.t)}" data-mi="${g.mi}">음원 불러오기 · 약 ${lcMB(g.mb)}MB</button></div>`;
  return `<section class="stack rvitem"><div class="qhead" style="margin:0"><h3>${esc(g.heading)}</h3><span class="note num">${where} · ${LC_TYPE[g.type] || ''}</span></div>${audio}${cards}</section>`;
}
// 리딩 지문: 문장 넣기 문제가 있으면 ■ 자리를 고르게 하고, 채점한 뒤에는 고른 자리와 정답 자리를 칠한다
function wPassage(g) {
  const ins = g.qs.find(q => q.insert), k = ins && wKey(g, ins.n), x = k && W.res[k];
  let i = 0;
  const mark = () => {
    const L = LET[i++] || '';
    if (x) return `<span class="insmark${W.answers[k] === L ? (x.ok ? ' mine' : ' mine bad') : ''}${x.correct === L ? ' right' : ''}">■ ${L}</span>`;
    return `<button class="ins${W.answers[k] === L ? ' on' : ''}" data-act="wPick" data-k="${esc(k)}" data-v="${L}" aria-label="위치 ${L}">■ ${L}</button>`;
  };
  return g.passage.split(/\n\n/).map(p => { const h = esc(p).replace(/\n/g, '<br>'); return `<p>${ins ? h.replace(/■/g, mark) : h.replace(/ ?■ ?/g, ' ').replace(/ {2,}/g, ' ').trim()}</p>`; }).join('');
}
// 객관식 한 문제: 채점 전에는 고르는 칸, 채점한 뒤에는 다시 보기와 같은 모양(rvChoice)
function wCard(g, q) {
  const k = wKey(g, q.n), x = W.res[k], text = q.insert ? '다음 문장이 들어갈 가장 알맞은 위치를 고르세요.' : q.q || '가장 알맞은 응답을 고르세요.';
  const choices = q.insert ? LET.map(L => `위치 ■ ${L}`) : q.c, extra = (q.insert ? `<div class="insert-sent">${esc(q.insert)}</div>` : '') + `<div class="note">${RQ_NAME[q.qt] || LQ_NAME[q.lq] ? (RQ_NAME[q.qt] || LQ_NAME[q.lq]) + ' · ' : ''}${wTimes(q)}</div>`;
  if (x) return rvChoice(q.n, text, choices, { given: W.answers[k], correct: x.correct, ok: x.ok }, extra, x.ex);
  return `<div class="sheet qs"><fieldset><legend><span class="num">${q.n}.</span>${esc(text)}</legend>${extra}
    ${choices.map((c, ci) => `<label class="opt"><input type="radio" name="w${esc(k)}" data-wk="${esc(k)}" value="${LET[ci]}"${W.answers[k] === LET[ci] ? ' checked' : ''}><b>(${LET[ci]})</b><span>${esc(c)}</span></label>`).join('')}</fieldset></div>`;
}
// 빈칸 지문: 틀렸던 칸만 비어 있다 (나머지 칸은 서버가 채워 보낸다)
function wWords(g, where) {
  let i = 0;
  const html = esc(g.text).replace(/(\S*?)\[(\d+)\]/g, (a, pre, len) => {
    const n = g.ns[i], c = g.counts[i++], k = wKey(g, n), x = W.res[k], given = W.answers[k] || '', no = `<sup class="rvn" aria-hidden="true">${n}</sup>`;
    if (!x) return `<span class="wd">${no}${pre}<input class="blank" data-wk="${esc(k)}" data-len="${len}" maxlength="${len}" style="--n:${len}" value="${esc(given)}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="빈칸 ${n}, ${len}글자, ${wTimes(c)}"></span>`;
    const fix = !x.ok && x.correct ? `<span class="rvb fix">${esc(x.correct)}</span>` : '';
    return `<span class="wd">${no}${pre}<span class="rvb ${x.ok ? 'ok' : 'bad'}">${esc(given)}</span>${fix}<span class="sr"> (${n}번 ${x.ok ? '맞음' : '틀림'}${fix ? ', 정답 ' + esc(x.correct) : ''})</span></span>`;
  });
  const ex = g.ns.map(n => ({ n, x: W.res[wKey(g, n)] })).filter(o => o.x && o.x.ex && o.x.ex.exp);
  return `<div class="sheet words rvwords"><div class="eyebrow">${where} · 틀렸던 칸 ${g.ns.length}개 (가장 많이 ${wWorst(g)}번)</div>${html}</div>
    ${ex.length ? `<div class="rvx"><b>해설</b><ul class="rvwx">${ex.map(o => `<li><span class="num">${o.n}.</span> ${esc(o.x.ex.exp)}</li>`).join('')}</ul></div>` : ''}`;
}

document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-act]'); if (!b) return;
  const act = b.dataset.act;
  if (act === 'wrongOpen') openWrong();
  if (!W) return;
  if (act === 'wSubj') { W.subj = b.dataset.k; W.err = ''; S.err = ''; render(); }
  else if (act === 'wCheck') checkWrong();
  else if (act === 'wReset') { W.groups.filter(g => wSubjOf(g) === W.subj).flatMap(wKeys).forEach(k => { delete W.answers[k]; delete W.res[k]; }); W.err = ''; render(); }
  else if (act === 'wPick') { W.answers[b.dataset.k] = b.dataset.v; render(); }
  else if (act === 'wAudio') wrongAudio(b.dataset.id, +b.dataset.mi);
  else if (act === 'wSpRedo') { rvRelease(); W.audio = {}; S.tab = 'sp'; startSp(0, 'lnr', true); }  // 리스닝 음원을 풀고 시작. 성공하면 시험 화면으로, 실패하면 이 화면에 S.err
  // 유형 연습·재배열 다시 풀기도 같다 (리스닝 유형 연습은 시험 화면에서 고른 음원만 받는다)
  else if (act === 'wRq') { rvRelease(); W.audio = {}; startRq(b.dataset.k); }
  else if (act === 'wLq') { rvRelease(); W.audio = {}; startLcMix(b.dataset.k); }
  else if (act === 'wBs') { rvRelease(); W.audio = {}; S.tab = 'wr'; startWr(0, true, true, b.dataset.k); }
  else if (act === 'wWrRedo') { rvRelease(); W.audio = {}; S.tab = 'wr'; startWr(0, true, true); }
});
document.addEventListener('change', ev => {
  const el = ev.target;
  if (W && el.type === 'radio' && el.dataset.wk) {
    W.answers[el.dataset.wk] = el.value;
    document.querySelectorAll(`button.ins[data-k="${CSS.escape(el.dataset.wk)}"]`).forEach(x => x.classList.toggle('on', x.dataset.v === el.value));
  }
});
document.addEventListener('input', ev => {
  const el = ev.target;
  if (!W || !el.dataset || !el.dataset.wk || !el.classList.contains('blank')) return;
  el.value = el.value.replace(/[^A-Za-z]/g, '').toLowerCase();
  W.answers[el.dataset.wk] = el.value;
  if (el.value.length >= +el.dataset.len) { const all = [...document.querySelectorAll('input.blank')], i = all.indexOf(el); if (all[i + 1]) all[i + 1].focus(); }
});
