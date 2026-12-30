/* 다시 보기 화면 그리기: 학생 페이지(index.html)와 관리자 페이지(admin.html)가 함께 쓴다.
   쓰는 쪽에서 esc, LET, LC_TYPE을 정의한다. V = { r: 기록(rows에 문항별 답), content: 서버가 보낸 문제, onlyWrong, seen: 그린 문항 키 }
   그리는 함수들은 화면에 그린 문항을 V.seen에 적는다. */
// 보기에 붙는 '내 답' 표시 (관리자 페이지는 '학생 답')
let RV_MINE = '내 답';
// 펼친 스크립트는 화면을 다시 그려도 펼친 채로 둔다 (toggle은 버블링되지 않아서 capture로 받는다)
const RV_OPEN = new Set();
document.addEventListener('toggle', ev => { const d = ev.target; if (d.dataset && d.dataset.sk) RV_OPEN[d.open ? 'add' : 'delete'](d.dataset.sk); }, true);

const fmtMin = m => (m % 1 ? `${Math.floor(m)}분 ${Math.round((m % 1) * 60)}초` : `${m}분`);
// 리딩을 연습할 때의 기본 시간: Module 1은 교재 시간(18분, 20분 30초)과 상관없이 18분 30초 (선생님, 2026-12-24). 20문제뿐인 짧은 회차(교재 11분 30초)는 그대로. 풀 모의고사는 이것을 쓰지 않는다
const pracMin = (m, mi) => (mi === 0 && m.minutes >= 18 ? 18.5 : m.minutes);
// 리딩 섹션 이름 (서버 RC_SEC_NAME과 같다). 섹션만 골라 푼 예전 기록의 이름에 쓴다
const RC_SEC = { words: 'Complete the Words', daily: 'Daily Life', academic: 'Academic Passage' };
const rcSecNames = secs => (secs || []).map(s => RC_SEC[s] || s).join(' · ');
// 스피킹 섹션 이름 (서버 SP_SEC_NAME과 같다). 한 섹션만 푼 기록의 이름에 쓴다
const SP_SEC = { lnr: 'Listen and Repeat', iv: 'Take an Interview' };
// 리딩 문제 유형 (서버 rqType_·RQ_NAME과 같은 키·이름)
const RQ = [['main', '주제·목적'], ['detail', '세부 내용'], ['infer', '추론'], ['vocab', '어휘'], ['not', 'NOT·EXCEPT'], ['purpose', '의도·구조'], ['insert', '문장 넣기'], ['sentence', '문장 고르기']];
const RQ_NAME = Object.fromEntries(RQ);
// 유형마다 무엇을 묻는지와 공부 팁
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
// 모아 풀기 (서버 PRAC_NAME과 같다). practice.sec이 없으면 빈칸. 리딩 유형 연습은 "rq-유형" (범위 없음)
const PRAC_NAME = Object.assign({ words: '빈칸', daily: 'Daily Life', academic: 'Academic', syn: '동의어' }, Object.fromEntries(RQ.map(([k, l]) => ['rq-' + k, '리딩 유형 연습 · ' + l])));
const isRq = p => /^rq-/.test((p && p.sec) || '');
// 약점 분석에서 시작한 유형 연습 기록인가 (리딩 rq-유형, 리스닝 mix, 재배열 bs)
const isTypePrac = r => !!r && (isRq(r.practice) || (!!r.lc && r.lc.id === 'mix') || (!!r.wr && !!r.wr.bs));
const pracName = p => PRAC_NAME[(p && p.sec) || 'words'] || '빈칸';
// TPO 연습 지문은 회차 번호가 빈칸 1001~, Daily Life 2001~, Academic 3001~ (서버 TPO_BASE). 화면에는 "TPO 5"처럼 섹션 안 번호로
const isTpo = t => Number(t) > 1000;
const pracSpan = p => (isRq(p) ? '' : isTpo(p.from) ? `TPO ${p.from % 1000}${p.to !== p.from ? '–' + p.to % 1000 : ''}` : `TEST ${p.from === p.to ? p.from : p.from + '–' + p.to}`);
const pracLabel = p => (pracName(p) + ' ' + pracSpan(p)).trim();
// 섹션이 섞여 보이는 곳(약점 분석, 많이 틀린 문항)에서 쓰는 이름: "Daily Life TPO 5" (번호가 섹션마다 1부터라서)
const tpoName = t => `${PRAC_NAME[['', 'words', 'daily', 'academic'][Math.floor(t / 1000)]] || ''} TPO ${t % 1000}`.trim();
// 기록 줄 이름의 회차 부분: T5 / TPO5
// TPO는 Daily Life·Academic이 같은 번호를 쓰므로 앞에 DL·AC를 붙인다 (리딩 유형 연습은 두 섹션이 한 번에 섞인다)
const tLabel = t => (isTpo(t) ? `${['', '', 'DL ', 'AC '][Math.floor(t / 1000)] || ''}TPO${t % 1000}` : `T${t}`);
const BLANK = /\[(\d+)\]/g;
function blanksOf(set) { const out = []; let i = 0; set.text.replace(BLANK, (a, len) => { out.push({ n: set.start + i++, len: +len }); return a; }); return out; }
const rowMap = rows => { const by = {}; rows.forEach(x => { by[x.k] = x; }); return by; };
// 리딩: 모듈마다 지문 순서대로
function rcReviewBody(V) {
  const r = V.r, by = rowMap(r.rows);
  return V.content.test.modules.map((m, mi) => {
    if (r.module != null && mi !== r.module) return '';
    const html = m.sets.map(s => (s.type === 'words' ? rvWords(s, mi, by, V, '') : rvRead(s, mi, by, V))).join('');
    return html ? `<section class="stack"><h3 class="rvmod">${esc(m.name)}</h3>${html}</section>` : '';
  }).join('');
}
// 구문단어: 단어 → 구문 순서로, 소제목마다 뜻 · 쓴 답 · 정답(틀렸고 정답 공개일 때만 x.correct가 있다). 뜻(ko)과 소제목 번호(h)는 기록 줄에 있다
function vocReviewBody(V) {
  const heads = (V.r.voc && V.r.voc.heads) || [];
  return [['v', '단어'], ['p', '구문']].map(([kind, name]) => {
    const rows = V.r.rows.filter(x => x.kind === kind); rows.forEach(x => V.seen && V.seen.add(x.k));
    const shown = rows.filter(x => !V.onlyWrong || !x.ok);
    if (!shown.length) return '';
    let last = null;
    return `<section class="stack"><h3 class="rvmod">${name} <span class="note num">${rows.filter(x => x.ok).length}/${rows.length}</span></h3><ul class="vlist sheet">${shown.map(x => {
      const hd = x.h !== last && heads[x.h] ? `<li class="vhead">${esc(heads[x.h])}</li>` : ''; last = x.h;
      return hd + `<li class="vrow${x.ok ? '' : ' bad'}"><span class="mark ${x.ok ? 'ok' : 'bad'}">${x.ok ? 'O' : 'X'}<span class="sr">${x.ok ? ' 맞음' : ' 틀림'}</span></span><span class="num vn">${x.n}.</span><span class="vko">${esc(x.ko || '')}</span>
        <span class="vans"><span class="${x.given ? '' : 'note'}">${x.given ? esc(x.given) : '(빈칸)'}</span>${!x.ok && x.correct ? `<span class="tag ok">정답</span><b>${esc(x.correct)}</b>` : ''}</span></li>`; }).join('')}</ul></section>`;
  }).join('');
}
// 모아 풀기: 회차·모듈마다 지문 (빈칸 또는 리딩)
function wordsReviewBody(V) {
  const by = rowMap(V.r.rows);
  return V.content.sets.map(s => { const kp = s.t + '-' + s.mi, where = isTpo(s.t) ? tpoName(s.t) : `TEST ${esc(s.t)} · Module ${s.mi + 1}`;
    return s.type === 'syn' ? rvSyn(s, by, V) : s.type === 'read' ? rvRead(s, kp, by, V, where) : rvWords(s, kp, by, V, where); }).join('');
}
// 동의어 모아 풀기: 단어와 보기 넷, 내 답·정답·해설 (지문 없음)
// 학생이 본 그대로: 문항은 기록 순서(푼 순서), 보기는 x.o 순서(원래 글자를 보인 순서대로, 예 "CADB")에 글자를 다시 붙이고 해설의 (A)~(D)도 그 글자로. o가 없는 예전 기록은 원래 순서
function rvSyn(set, by, V) {
  const pos = new Map(V.r.rows.map((x, i) => [x.k, i]));
  return set.items.slice().sort((a, b) => (pos.get(a.k) ?? 1e9) - (pos.get(b.k) ?? 1e9)).map((it, i) => { const x = by[it.k]; if (!x) return ''; V.seen.add(x.k);
    if (V.onlyWrong && x.ok) return '';
    const o = x.o && x.o.length === it.c.length ? x.o.split('') : LET.slice(0, it.c.length), to = L => (o.includes(L) ? LET[o.indexOf(L)] : L), ex = rvX(V, it.k);
    return rvChoice(i + 1, it.w, o.map(L => it.c[LET.indexOf(L)]), Object.assign({}, x, { given: x.given && to(x.given), correct: x.correct && to(x.correct) }), '',
      // 해설은 "(B)" 말고도 "exciting(흥미진진한, B)" "(D, 감당할 만한)"처럼 괄호 속 뜻풀이 옆에 글자를 쓴다: 괄호나 쉼표 바로 뒤, 쉼표나 닫는 괄호 바로 앞의 글자 하나만 바꾼다
      ex && { exp: ex.exp.replace(/([(,]\s*)([A-D])(?=\s*[,)])/g, (m, pre, L) => pre + to(L)) }); }).join('');
}
// 리딩 해설 (서버가 정답 공개일 때, 푼 문항 것만 답 키로 보낸다)
const rvX = (V, k) => { const t = V.content && V.content.x && V.content.x[k]; return t ? { exp: t } : null; };
// 빈칸 해설 목록: 틀린 칸은 펼쳐 두고, 맞힌 칸은 접어 둔다 (틀린 것만 보기면 맞힌 칸은 뺀다)
function rvWordsX(bl, xs, kp, V) {
  const all = bl.map((b, j) => ({ b, x: xs[j], t: (rvX(V, kp + '-' + b.n) || {}).exp })).filter(o => o.x && o.t);
  if (!all.length) return '';
  const li = o => `<li><span class="num">${o.b.n}.</span> ${esc(o.t)}</li>`, bad = all.filter(o => !o.x.ok), good = V.onlyWrong ? [] : all.filter(o => o.x.ok);
  if (!bad.length && !good.length) return '';
  return `<div class="rvx"><b>해설</b>${bad.length ? `<ul class="rvwx">${bad.map(li).join('')}</ul>` : ''}${good.length ? `<details class="rvwx"><summary>맞힌 칸 해설 ${good.length}개</summary><ul class="rvwx">${good.map(li).join('')}</ul></details>` : ''}</div>`;
}
// 빈칸 지문 하나: 낸 글자를 채워 넣고, 틀린 칸은 정답(정답 공개일 때)을 옆에 붙인다. kp는 답 키 앞부분 ("0" 또는 "7-0")
function rvWords(set, kp, by, V, title) {
  const bl = blanksOf(set), xs = bl.map(b => by[kp + '-' + b.n]);
  xs.forEach(x => x && V.seen.add(x.k));
  if (!xs.some(Boolean) || (V.onlyWrong && !xs.some(x => x && !x.ok))) return '';
  let i = 0;
  const html = esc(set.text).replace(/(\S*?)\[(\d+)\]/g, (a, pre, len) => {
    const b = bl[i++], x = by[kp + '-' + b.n], gap = '_'.repeat(+len), no = `<sup class="rvn" aria-hidden="true">${b.n}</sup>`;  // 해설 번호와 맞춰 보는 칸 번호
    if (!x) return `<span class="wd">${no}${pre}<span class="rvb">${gap}</span></span>`;
    const fix = !x.ok && x.correct ? `<span class="rvb fix">${esc(x.correct)}</span>` : '';
    return `<span class="wd">${no}${pre}<span class="rvb ${x.ok ? 'ok' : x.given ? 'bad' : 'bad none'}">${x.given ? esc(x.given) : gap}</span>${fix}<span class="sr"> (${b.n}번 ${x.ok ? '맞음' : '틀림'}${fix ? ', 정답 ' + esc(x.correct) : ''})</span></span>`;
  });
  return `<div class="sheet words rvwords">${title ? `<div class="eyebrow">${title}</div>` : ''}${html}</div>${rvWordsX(bl, xs, kp, V)}`;
}
// 리딩 지문 하나와 그 문제들. kp는 답 키 앞부분 (모듈 번호 "0" 또는 모아 풀기의 "7-0"), where는 지문 위에 붙일 회차·모듈 표시. 문장 넣기 문제가 있으면 지문의 ■ 자리에 A~D를 붙이고, 내가 고른 자리와 정답 자리를 칠한다.
function rvRead(set, kp, by, V, where) {
  set.questions.forEach(q => { const x = by[kp + '-' + q.n]; if (x) V.seen.add(x.k); });
  const qs = set.questions.filter(q => { const x = by[kp + '-' + q.n]; return x && (!V.onlyWrong || !x.ok); });
  if (!qs.length) return '';
  const ins = set.questions.find(q => q.insert), ix = ins && by[kp + '-' + ins.n];
  let i = 0;
  const mark = () => { const L = LET[i++] || '', c = ix ? (ix.given === L ? (ix.ok ? ' mine' : ' mine bad') : '') + (ix.correct === L ? ' right' : '') : '';
    return `<span class="insmark${c}">■ ${L}</span>`; };
  const passage = set.passage.split(/\n\n/).map(p => {
    const h = esc(p).replace(/\n/g, '<br>');
    return `<p>${ins ? h.replace(/■/g, mark) : h.replace(/ ?■ ?/g, ' ').replace(/ {2,}/g, ' ').trim()}</p>`;
  }).join('');
  const cards = qs.map(q => rvChoice(q.n, q.insert ? '다음 문장이 들어갈 가장 알맞은 위치를 고르세요.' : q.q, q.insert ? LET.map(L => `위치 ■ ${L}`) : q.c,
    by[kp + '-' + q.n], q.insert ? `<div class="insert-sent">${esc(q.insert)}</div>` : '', rvX(V, kp + '-' + q.n))).join('');
  return `<div class="split rvsplit"><div class="sheet passage">${set.kind || where ? `<div class="eyebrow">${where ? where + (set.kind ? ' · ' : '') : ''}${esc(set.kind || '')}</div>` : ''}${set.title ? `<h3>${esc(set.title)}</h3>` : ''}${passage}</div>
    <div class="stack">${cards}</div></div>`;
}
// 객관식 한 문제: 내 답과 정답(정답 공개일 때만 x.correct가 있다)을 표시한다
// ex: 리스닝 해설 { qk 질문 해석, type 문항 유형, ok 보기 해석, ul 보기별 함정 표현, exp 해설 } (정답 공개일 때만 서버가 보낸다)
function rvChoice(n, text, choices, x, extra, ex) {
  ex = ex || {};
  return `<div class="sheet rvq${x.ok ? '' : ' wrong'}"><div class="rvqh"><span class="mark ${x.ok ? 'ok' : 'bad'}">${x.ok ? 'O' : 'X'}<span class="sr">${x.ok ? ' 맞음' : ' 틀림'}</span></span>
    <span><span class="num">${n}.</span> ${esc(text)}${ex.qk ? `<span class="ko">${esc(ex.qk)}</span>` : ''}</span></div>${extra || ''}
    <div class="opts">${choices.map((c, ci) => { const L = LET[ci], mine = x.given === L, right = x.correct === L, ko = ex.ok && ex.ok[ci];
      return `<div class="opt rv${mine ? (x.ok ? ' mine' : ' mine bad') : ''}${right ? ' right' : ''}"><b>(${L})</b><span>${trapText(c, ex.ul && ex.ul[ci])}${ko ? `<span class="ko">${esc(ko)}</span>` : ''}</span>${mine ? `<span class="tag">${RV_MINE}</span>` : ''}${right ? '<span class="tag ok">정답</span>' : ''}</div>`; }).join('')}</div>
    ${x.given ? '' : '<div class="note">답을 고르지 않았어요.</div>'}${ex.exp ? `<div class="rvx"><b>해설</b>${ex.type ? `<span class="rvtype">${esc(ex.type)}</span>` : ''}<p>${rvExp(ex.exp)}</p></div>` : ''}</div>`;
}
// 해설 본문: **굵게**, 줄 첫머리의 "(A) 언급 없음." "(B) 정답." 같은 꼬리표와 "Paraphrasing:"은 굵게
const rvExp = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/^(\([A-D]\) [^.\n]{1,20}\.|Paraphrasing:)/gm, '<b class="tagl">$1</b>');
// 보기에서 오답 함정 표현(phrases)에 밑줄. 원문 위치로 표시한 뒤 한 글자씩 이스케이프해서 태그가 겹치지 않게 한다.
function trapText(text, phrases) {
  const low = String(text).toLowerCase(), on = new Array(low.length).fill(false);
  (phrases || []).forEach(p => { p = String(p || ''); const i = p ? low.indexOf(p.toLowerCase()) : -1; for (let k = i; i >= 0 && k < i + p.length; k++) on[k] = true; });
  let out = '', u = false;
  for (let k = 0; k < low.length; k++) { if (on[k] !== u) { out += on[k] ? '<u class="trap">' : '</u>'; u = on[k]; } out += esc(text[k]); }
  return out + (u ? '</u>' : '');
}

// 기록이 다루는 모듈들 (Module 1 + 2 이어 풀기 기록은 module이 null이고, 채점된 문항이 있는 모듈만)
// 리스닝 유형 연습(t.mix)은 여러 회차 묶음을 이은 모듈 하나
const rvMods = (r, t) => { if (t && t.mix) return [0]; if (r.module != null) return [r.module];
  const ms = [...new Set(r.rows.map(x => x.mi))].filter(i => i === 0 || i === 1).sort(); return ms.length ? ms : t.modules.map((m, i) => i); };
// 스크립트를 말차례(대화)·한두 문장씩 영어와 해석으로. 문항의 근거 문장(ev) 앞에 ⟨문항-정답⟩ 표시를 붙인다.
function rvLines(lines, qs) {
  const fold = s => String(s).replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/\u2028/g, ' ');
  const marks = lines.map(() => []);
  qs.forEach(([q, e, x]) => {
    if (!e || !e.ev || !x) return;
    for (const probe of [fold(e.ev), fold(e.ev).slice(0, 30)]) {
      const li = lines.findIndex(l => fold(l.en).includes(probe));
      if (li >= 0) { marks[li].push({ at: fold(lines[li].en).indexOf(probe), len: probe.length, tag: `${q.n}-${x.correct || '?'}` }); return; }
    }
  });
  return `<div class="rvlines">${lines.map((l, li) => {
    let en = '', pos = 0;
    marks[li].sort((a, b) => a.at - b.at).forEach(m => { if (m.at < pos) return; en += esc(l.en.slice(pos, m.at)) + `<span class="evmark">⟨${esc(m.tag)}⟩</span><span class="evd">${esc(l.en.slice(m.at, m.at + m.len))}</span>`; pos = m.at + m.len; });
    en += esc(l.en.slice(pos));
    return `<div class="ln"><span class="sp">${l.sp === 'M' ? '남' : l.sp === 'W' ? '여' : ''}</span><div><p class="en">${en}</p><p class="ko">${esc(l.ko)}</p></div></div>`;
  }).join('')}</div>`;
}
// 리스닝 문제: 모듈마다 문항 묶음별로 스크립트(해설이 있으면)와 문제. player(mi, it)는 묶음마다 붙일 재생기 HTML (관리자 화면은 없음)
// 리스닝 유형 연습(t.mix)은 묶음마다 원래 회차(it.t)·모듈(it.mi)이 있고, 문항 키는 "회차 ID|모듈|번호", 해설 묶음 키는 "회차 ID|모듈:첫 문항"
function lcReviewItems(V, player) {
  // V.only: 문항 하나만 (오답 노트)
  // ex: 해설 { i: { "모듈:첫 문항": { s: 원문, l: [{ sp, en, ko }] } }, q: { "모듈-문항": { qk, type, ok, ul, ev, exp } } }
  const r = V.r, t = V.content.test, mods = rvMods(r, t), by = rowMap(r.rows), ex = V.content.extra || { i: {}, q: {} };
  if (!mods.length || mods.some(mi => !t.modules[mi])) return '';
  const kq = (mi, it, q) => (it.t != null ? it.t + '|' + it.mi + '|' + q.n : mi + '-' + q.n), ki = (mi, it) => (it.t != null ? it.t + '|' + it.mi : mi) + ':' + it.from;
  return mods.map(mi => {
    const items = t.modules[mi].items.map(it => {
      const row = q => by[kq(mi, it, q)], xq = q => ex.q[kq(mi, it, q)];
      it.questions.forEach(q => { const x = row(q); if (x) V.seen.add(x.k); });
      const qs = it.questions.filter(q => { const x = row(q); return x && (V.only ? x.k === V.only : !V.onlyWrong || !x.ok); });
      if (!qs.length) return '';
      const ix = ex.i[ki(mi, it)] || {}, sk = r.id + '|' + ki(mi, it);
      const where = it.src ? `${esc(it.src)} · ${LC_TYPE[it.type] || ''} · Question ${it.questions.map(q => q.n).join(', ')}` : `${LC_TYPE[it.type] || ''} · ${it.from === it.to ? `Question ${it.from}` : `Questions ${it.from}–${it.to}`}`;
      return `<section class="stack rvitem"><div class="qhead" style="margin:0"><h3>${esc(it.heading)}</h3><span class="note num">${where}</span></div>
        ${player(mi, it)}
        ${it.type === 'response' || !(ix.l || ix.s) ? '' : `<details class="rvscript" data-sk="${esc(sk)}"${RV_OPEN.has(sk) ? ' open' : ''}>${ix.l
          ? `<summary>스크립트 · 해석 보기</summary>${rvLines(ix.l, it.questions.map(q => [q, xq(q), row(q)]))}`
          : `<summary>스크립트 보기</summary><p class="rvplain">${esc(ix.s)}</p>`}</details>`}
        ${qs.map(q => rvChoice(q.n, q.q || (it.type === 'response' && ix.s ? ix.s : '가장 알맞은 응답을 고르세요.'), q.c, row(q), '', xq(q))).join('')}</section>`;
    }).join('');
    return items && mods.length > 1 ? `<h3 class="rvmod">${esc(t.modules[mi].name)}</h3>${items}` : items;
  }).join('');
}
// 라이팅 문제 글: 이메일(상황·지시)과 토론(질문·교수·학생 글)
const wrEmail = m => `<p class="wrq">${esc(m.situation)}</p><p class="wrq">${esc(m.task)}</p>`;
const wrDisc = d => `<p class="wrq">${esc(d.question)}</p><div class="wrpost prof"><b>${esc(d.prof.name)}</b><p>${esc(d.prof.text)}</p></div>
  ${d.students.map(s => `<div class="wrpost"><b>${esc(s.name)}</b><p>${esc(s.text)}</p></div>`).join('')}`;
// 라이팅 다시 보기: 재배열은 앞 문장·만든 문장·정답(정답 공개일 때), 이메일·토론은 문제·쓴 글·모범 답안(해설지가 열렸을 때). 재배열만 푼 기록(secs)은 재배열만
function wrReviewBody(V) {
  const some = V.r.rows.some(x => x.correct), by = rowMap(V.r.rows), w = V.content.wr, es = V.content.essays || {}, mine = RV_MINE === '내 답' ? '내 글' : '학생 글';
  const build = w.build.map(b => {
    const x = by[b.k || '0-' + b.n]; if (!x) return ''; V.seen.add(x.k);  // 틀린 문제 다시 풀기는 문항 키가 "회차-번호"
    if (V.onlyWrong && x.ok) return '';
    return `<div class="sheet rvq${x.ok ? '' : ' wrong'}"><div class="rvqh"><span class="mark ${x.ok ? 'ok' : 'bad'}">${x.ok ? 'O' : 'X'}<span class="sr">${x.ok ? ' 맞음' : ' 틀림'}</span></span>
      <span><span class="num">${b.n}.</span> ${esc(b.ctx)}</span></div>
      <div class="wrsent"><span class="tag">${RV_MINE}</span>${x.given ? esc(x.given) : '<span class="note">문장을 만들지 않았어요.</span>'}</div>
      ${x.correct && !x.ok ? `<div class="wrsent ok"><span class="tag ok">정답</span>${esc(x.correct)}</div>` : !x.correct && some ? '<div class="note">이 문제의 정답은 아직 열리지 않았어요.</div>' : ''}
      ${b.x ? `<div class="rvx"><b>해설</b><p>${esc(b.x)}</p></div>` : wrBuildX(w.x, b.n)}</div>`;
  }).join('');
  const fix = V.content.fix || {}, essay = (title, prompt, text, model, xo, f, k) => `<section class="stack"><h3 class="rvmod">${title}</h3><div class="sheet stack">${prompt}</div>
    <div class="wrbox"><div class="eyebrow">${mine} · ${(String(text || '').trim().match(/\S+/g) || []).length}단어${f && f.e.some(x => x[0]) ? ' · 줄 그은 말을 초록색으로 고쳤어요' : ''}</div><p>${text ? (f ? wrMarked(text, f) : esc(text)) : '<span class="note">쓰지 않았어요.</span>'}</p></div>${f ? wrFixBody(f, V.r.id + '|' + k) : ''}
    ${model ? `<div class="wrbox model"><div class="eyebrow">모범 답안</div><p>${esc(model)}</p></div>${wrModelX(xo)}` : ''}</section>`;
  const x = w.x || {};
  return `<section class="stack"><h3 class="rvmod">재배열</h3>${build || '<div class="tablebox"><div class="empty">틀린 문항이 없어요.</div></div>'}</section>`
    + (V.r.secs ? '' : essay('이메일', wrEmail(w.email), es.email, w.email.model, x.email, fix.email, 'email') + essay('토론', wrDisc(w.disc), es.disc, w.disc.model, x.disc, fix.disc, 'disc'));
}
// 라이팅 첨삭 (서버 wrFix_): 학원 AI 첨삭처럼 세 항목 점수, 고칠 곳(논리·문법·표현), 열 항목 평가
const WR_FIX = ['논리', '문법', '표현'], WR_CRIT = ['문법', '어휘 선택', '표현의 다양성', '관용 표현', '문장 구조', '글의 흐름', '설명', '예시', '일관성', '전체 구성'], WR_RATE = { g: ['p-good', 'Good'], f: ['p-mid', 'Fair'], l: ['p-bad', 'Limited'] };
// 글에 고칠 말은 줄을 긋고 고친 말을 붙인다 (서버가 겹치는 자리를 빼고 준다)
function wrMarked(text, f) {
  let p = 0, out = '';
  f.e.filter(x => x[0]).sort((a, b) => a[1] - b[1] || a[0] - b[0]).forEach(([, at, s, to]) => { out += esc(text.slice(p, at)) + `<span class="rvb bad">${esc(s)}</span>${to ? `<span class="rvb fix">${esc(to)}</span>` : ''}`; p = at + s.length; });
  return out + esc(text.slice(p));
}
function wrFixBody(f, id) {
  const box = (sk, title, body) => `<details class="rvscript" data-sk="${esc(sk)}"${RV_OPEN.has(sk) ? ' open' : ''}><summary>${title}</summary>${body}</details>`;
  return `<div class="rvx"><b>AI 첨삭 <span class="num">${f.score.toFixed(2)}</span> / 6.0</b>${f.off ? '<p>과제에 맞는 영어 글이 아니어서 1.0이에요.</p>' : `<p>${WR_FIX.map((l, i) => `${l} <b class="num">${f.s[i].toFixed(1)}</b>`).join(' · ')}${f.cut ? ` · ${f.goal}단어보다 적어서 <b class="num">${f.cut.toFixed(1)}</b>점 빠짐` : ''}</p>`}<p>${esc(f.why)}</p></div>
    ${WR_FIX.map((l, i) => { const xs = f.e.filter(x => x[0] === i); return xs.length ? box(`fx|${id}|${i}`, `${l} <span class="note">고칠 곳 ${xs.length}개</span>`, `<ol class="wrfixes">${xs.map(([, , s, to, why]) => `<li>${i ? `<span class="rvb bad">${esc(s)}</span>${to ? `<span class="rvb fix">${esc(to)}</span>` : ' <span class="note">빼기</span>'}` : s ? `<i>${esc(s)}</i>` : ''}<div>${esc(why)}</div>${!i && to ? `<div class="note">${esc(to)}</div>` : ''}</li>`).join('')}</ol>`) : ''; }).join('')}
    ${f.t ? box(`fx|${id}|t`, '항목별 평가', `<ul class="wrcrit">${WR_CRIT.map((l, i) => { const r = WR_RATE[(f.t[i] || '').toLowerCase()]; return r ? `<li><span>${l}</span><span class="pill ${r[0]}">${r[1]}</span></li>` : ''; }).join('')}</ul>`) : ''}
    <p class="note" style="margin:0">AI가 한 첨삭이라 틀릴 수 있어요. 문법과 표현은 고칠 곳 3개마다, 논리는 5개마다 0.5점씩 빠져요.</p>`;
}
// 라이팅 해설 (재배열은 정답이 보이는 기록에, 모범 답안은 해설지가 열렸을 때만 서버가 보낸다): 재배열 한 문항의 해설, 모범 답안의 해석·구성·핵심 표현
const wrBuildX = (x, n) => { const t = x && x.build && x.build[n]; return t ? `<div class="rvx"><b>해설</b><p>${esc(t)}</p></div>` : ''; };
function wrModelX(xo) {
  if (!xo || !xo.ko) return '';
  const sk = 'wx|' + xo.ko.slice(0, 60);
  return `<details class="rvscript wrx" data-sk="${esc(sk)}"${RV_OPEN.has(sk) ? ' open' : ''}><summary>해석 · 구성 · 핵심 표현</summary>
    <p class="rvplain">${esc(xo.ko)}</p>
    ${(xo.plan || []).length ? `<div class="eyebrow">구성</div><ol class="wrplan">${xo.plan.map(p => `<li>${esc(p)}</li>`).join('')}</ol>` : ''}
    ${(xo.expr || []).length ? `<div class="eyebrow">핵심 표현</div><ul class="wrexpr">${xo.expr.map(e => `<li><b>${esc(e.en)}</b> <span>${esc(e.ko)}</span></li>`).join('')}</ul>` : ''}</details>`;
}
// 라이팅 해설지 한 회차: 재배열(앞 문장·정답 문장·해설), 이메일·토론(문제·모범 답안·해석·구성·핵심 표현)
function wrKeyBody(k) {
  const build = k.build.map(b => `<div class="sheet rvq"><div class="rvqh"><span class="num">${b.n}.</span><span>${esc(b.ctx)}</span></div>
    <div class="wrsent ok"><span class="tag ok">정답</span>${esc(b.answer)}</div>${b.x ? `<div class="rvx"><b>해설</b><p>${esc(b.x)}</p></div>` : ''}</div>`).join('');
  const essay = (title, prompt, m) => `<section class="stack"><h3 class="rvmod">${title}</h3><div class="sheet stack">${prompt}</div>
    <div class="wrbox model"><div class="eyebrow">모범 답안</div><p>${esc(m.model)}</p></div>${wrModelX(m.x)}</section>`;
  return `<section class="stack"><h3 class="rvmod">재배열</h3>${build}</section>` + essay('이메일', wrEmail(k.email), k.email) + essay('토론', wrDisc(k.disc), k.disc);
}
// 스피킹 다시 보기: 따라 말하기는 문장(답지)과 내 녹음, 인터뷰는 질문·예시 답안과 내 녹음.
// urls: { 'l-1': 녹음 주소, ... } (아직 받지 않았으면 null — 그때는 녹음 자리를 비워 둔다)
// V.only: 그 문항만, 한국어로 (오답 노트)
// 따라 말하기 한 문장이 틀렸는지: 녹음이 없거나, 음성 인식으로 맞춰 본 일치율이 80% 아래 (서버 lnrWrong_와 같다)
const spLnrWrong = y => y.kind === 'sl' && (!y.ok || (y.m != null && y.m < 80));
function spReviewBody(V, urls) {
  const c = V.content && V.content.sp; if (!c || !c.lnr) return '';
  // 학생 화면은 실제 시험처럼 영어로, 관리자 화면은 한국어로
  const en = RV_MINE === '내 답' && !V.only, by = rowMap(V.r.rows), mine = en ? 'My recording' : V.only ? '내 녹음' : '학생 녹음', pick = xs => xs.filter(x => !V.only || V.only === (xs === c.lnr.items ? 'l-' : 'i-') + x.n), model = en ? 'Sample answer' : '예시 답안';
  const rec = k => (!urls ? '' : urls[k] ? `<div class="sprec"><span class="tag">${mine}</span><audio controls preload="metadata" src="${urls[k]}"></audio></div>`
    : `<div class="sprec"><span class="tag">${mine}</span><span class="note">${en ? 'No recording.' : '녹음이 없어요.'}</span></div>`);
  const lnr = pick(c.lnr.items).map(x => { const k = 'l-' + x.n; V.seen && V.seen.add(k); const r = by[k];
    return `<div class="sheet rvq"><div class="rvqh"><span class="num">${x.n}.</span><span>${x.script ? esc(x.script) : `<span class="note">${en ? 'The sentence will appear when your teacher shows the answers.' : '정답 공개가 꺼져 있어 문장은 보이지 않아요.'}</span>`}${x.src ? ` <span class="note">(${esc(x.src)})</span>` : ''}</span></div>${r ? rec(k) + spHeardLine(r, en) : ''}</div>`; }).join('');
  const iv = pick(c.iv.items).map(x => { const k = 'i-' + x.n; V.seen && V.seen.add(k); const r = by[k];
    return `<div class="sheet rvq"><div class="rvqh"><span class="num">${x.n}.</span><span>${esc(x.script)}</span></div>${r ? rec(k) : ''}
      ${x.model ? `<div class="wrbox model"><div class="eyebrow">${model}</div><p>${esc(x.model)}</p></div>` : ''}</div>`; }).join('');
  // 한 섹션만 푼 기록(secs)은 그 섹션만
  const on = s => (V.only ? V.only[0] === s[0] : !V.r || !V.r.secs || V.r.secs.includes(s));
  return (on('lnr') ? `<section class="stack"><h3 class="rvmod">Listen and Repeat</h3><p class="note" style="margin:0">${esc(c.lnr.situation)}</p>${lnr}</section>` : '')
    + (on('iv') ? `<section class="stack"><h3 class="rvmod">Take an Interview</h3><p class="note" style="margin:0">${esc(c.iv.situation)}</p>${iv}</section>` : '');
}
// 따라 말하기 자동 확인 결과: 음성 인식이 들은 말과 문장 일치율 (컴퓨터에서 푼 문장, 또는 발음 평가를 받은 문장만 있다)
// 그리고 발음 평가 점수(pa: 발음 a·억양 p·유창성 f, 0~100. 70 아래는 빨갛게. 받지 못한 점수는 –)
function spHeardLine(r, en) {
  if (!r || r.m == null) return '';
  const bad = spLnrWrong(r), pa = r.pa;
  const score = v => (v == null ? '–' : `<b class="num" style="color:var(${v < 70 ? '--bad' : '--ok'})">${v}</b>`);
  return `<div class="note">${en ? 'Heard' : '인식된 말'}: ${r.heard ? `“${esc(r.heard)}”` : en ? '(nothing)' : '(못 들음)'} · <b style="color:var(${bad ? '--bad' : '--ok'})">${en ? 'Match' : '일치'} ${r.m}%</b>${bad ? (en ? ' · Practice this sentence again.' : ' · 다시 연습할 문장') : ''}</div>`
    + (pa ? `<div class="note">${en ? `Pronunciation ${score(pa.a)} · Intonation ${score(pa.p)} · Fluency ${score(pa.f)}` : `발음 ${score(pa.a)} · 억양 ${score(pa.p)} · 유창성 ${score(pa.f)}`} <span class="note">/ 100</span></div>` : '');
}
// 녹음 묶음({ clips: { 'l-1': { mime, data } } })을 재생 주소로
function spRecUrls(pack) {
  const out = {};
  Object.entries((pack && pack.clips) || {}).forEach(([k, v]) => {
    if (!v || typeof v.data !== 'string' || v.data.length < 1336) return;  // 서버 spRecs_와 같은 기준: 고치기 전 기록에는 5바이트 빈 파일이 있다
    const s = atob(v.data), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); out[k] = URL.createObjectURL(new Blob([a], { type: v.mime })); });
  return out;
}
