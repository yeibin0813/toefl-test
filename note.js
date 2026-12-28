/* 오답 노트와 단어장. 다시 보기 화면(S.review)에서 「오답 노트」를 누르면 틀린 리딩 문제마다 (「맞은 문제도 같이」는 그 뒤에 맞은 문제도):
   1) 정답을 보여 주고, 지문에서 근거라고 생각하는 문장을 고른다
   2) 그 문장을 해석하고 채점받는다 (틀리면 묶기와 주어·동사). 모르는 단어는 눌러서 단어장에 넣는다
   3) 해설의 근거 문장을 보여 준다. 고른 문장과 다르면 그 문장도 해석한다
   4) 틀린 이유를 고르고 해설을 본 뒤 다음 문제로
   라이팅 재배열과 리스닝 문항은 문제·정답·해설을 보고 바로 틀린 이유만 (it.b: 다시 보기의 재배열 문항, it.l: 리스닝. 음원과 스크립트는 다시 보기와 같은 것. 풀 모의고사 리스닝은 지문 딕테이션도)
   이메일·토론은 첨삭에서 고칠 곳이 있는 문장마다 (it.e: 서버 wrNotes_가 나눈 문장, it.x가 그것) 다시 쓰고('fix') 채점받은 뒤 틀린 이유. 스피킹(it.sp)은 문장·예시 답안과 내 녹음을 비교하고 틀린 이유
   해석 단계부터는 지문의 다른 문장도 눌러 따로 해석·채점받고(N.more), 그 문장의 모르는 단어도 단어장에 넣는다. 문제·선지도 같은 칸에서 (문장 번호 대신 'q' 'c0'~'c3' 'i')
   해석 단계부터는 「질문하기」로 이 문제에서 궁금한 것을 묻는다 (Claude가 지문·문제·해설을 보고 답한다)
   묶기 표기: ( ) 구, [ ] 절, {s|주어} {v|동사} {vp|수동 동사} {p|수동(비정형)} {h|분사} {hp|수동 분사}, \( \) 원문 괄호 */
let N = null;  // 지금 하는 오답 노트
const WB = { list: null, err: '', hide: false, v: 0, gone: new Set(), shown: new Set(), only: false, mode: null, Q: null, pend: new Set(), edit: null };  // 단어장 화면. v: 요청 세대 (처음으로·반 바꾸기·새로 열기마다 올려, 그 전 요청의 늦은 응답은 버린다)
// shown: 뜻 가리기에서 눌러 본 뜻 · only: ★ 별표만 · mode: 'card' 외우기 | 'quiz' 시험 (Q가 그 진행) · pend: 별표 요청이 아직 안 끝난 단어 · edit: 뜻을 고치는 단어 { base, v(쓰던 글), busy, msg }

const NV = { ok: ['정확해요', 'ok'], close: ['거의 맞았어요', 'warn'], wrong: ['다시 봐요', 'bad'] };
const nNorm = s => String(s == null ? '' : s).replace(/■/g, ' ').replace(/\s+/g, ' ').trim();
// 근거 찾기용: 둥근 따옴표·아포스트로피를 곧은 것으로, 소문자로 (해설과 지문의 따옴표 모양이 달라도 맞게)
const nFold = s => nNorm(s).replace(/[‘’]/g, "'").replace(/[“”]/g, '"').toLowerCase();
const WB_BASE = /^[A-Za-z][A-Za-z'’ -]{0,59}$/;  // 서버 wbAdd와 같은 규칙
const nKey = w => String(w).toLowerCase().replace(/^[^a-z]+|[^a-z]+$/g, '');
// 문장을 단어로: 빈칸과 줄표·빗금에서 나눈다 (나눈 것도 배열에 남겨 위치 번호가 그대로)
const nToks = t => String(t).split(/(\s+|[—–/]+)/);
// 다시 그리되, 해석 칸에 쓰던 자리(커서)는 그대로 (늦게 온 응답이 쓰던 글 앞으로 커서를 옮기지 않게)
function nRender() {
  const t = document.activeElement, sel = t && (['nTr', 'nTrX', 'nAsk', 'nMemo', 'nOwn', 'wbKoIn'].includes(t.id) || t.classList.contains('ndin')) ? [t.selectionStart, t.selectionEnd] : null;
  render();
  const u = sel && document.getElementById(t.id); if (u) u.setSelectionRange(sel[0], sel[1]);
}
function nSay(t) {
  let el = document.getElementById('nLive');
  if (!el) { el = document.createElement('div'); el.id = 'nLive'; el.className = 'sr'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
  el.textContent = t;
}
// 단계를 바꾼 뒤: 넓은 화면은 맨 위로, 좁은 화면(지문 아래에 문제가 오는 한 줄 배치)은 해야 할 곳으로 (빈칸 문항은 내 답·정답 카드부터)
function nTop() {
  const el = window.innerWidth <= 820 && N && N.step !== 'pick' && ((N.more && document.querySelector('.nmore')) || document.querySelector('.nbcard') || document.querySelector('.nstep')), bar = document.querySelector('.bar');
  window.scrollTo(0, el ? el.getBoundingClientRect().top + window.scrollY - (bar ? bar.offsetHeight : 0) - 8 : 0);
}

// 다시 보기 화면의 오답 노트 단추: 정답이 보이는 기록일 때 (첨삭받은 이메일·토론은 정답 공개와 상관없이). 틀린 문제만, 맞은 문제도 같이 (틀린 게 없으면 맞은 문제만)
// 오답 노트를 할 수 있는 문항: 리딩·빈칸, 리스닝, 정답이 온 재배열과 첨삭에서 고칠 곳이 있는 문장, 스피킹. 스피킹의 ok는 녹음이 있다는 뜻이라 문장을 맞게 말했는지로 바꾼다 (서버 noteRec_와 같게)
function nRows(V) {
  const r = V.r, fix = V.content && V.content.fix;
  if (r.wr) return r.rows.filter(x => x.kind === 'b' && x.correct).concat((fix && fix.n) || []);
  return !V.showAnswers ? [] : r.sp ? r.rows.map(x => Object.assign({}, x, { ok: x.kind === 'sl' && !spLnrWrong(x) })) : r.rows.filter(x => (r.lc ? x.kind === 'l' : x.kind === 'r' || x.kind === 'w'));
}
const nPlain = it => !!(it.b || it.l || it.e || it.sp);  // 지문이 없는 문항 (근거 찾기·해석을 하지 않는다)
const NK = { w: '빈칸', b: '재배열', l: '리스닝', sl: '따라 말하기', si: '인터뷰' };  // 저장한 줄의 단계 (서버 NOTE_KIND와 같게)
const nKind = it => (it.e ? (it.x.k.startsWith('email') ? '이메일' : '토론') : NK[it.x.kind]);
const nWhyL = it => (it.x.ok ? '헷갈린 점' : it.x.kind === 'si' ? '아쉬운 점' : '틀린 이유');
function noteBtn(V) {
  const r = V.r;
  if (!r || r.hidden || !V.content || r.voc || (r.practice && r.practice.sec === 'syn')) return '';
  const rows = nRows(V), all = rows.length, n = rows.filter(x => !x.ok).length;
  return (n ? `<button class="btn primary" data-act="noteStart">오답 노트 (${n}문제)</button>` : '')
    + (all > n ? `<button class="btn${n ? '' : ' primary'}" data-act="noteStart" data-all="1">${n ? '맞은 문제도 같이' : '오답 노트 · 맞은 문제'} (${all}문제)</button>` : '');
}
// 오답 노트 문항: 틀린 것 먼저, all이면 맞은 것을 그 뒤에 (틀린 것만 한 노트가 앞부분과 같아서 이어 하기가 그대로 맞는다)
function nItemsOf(V, all) {
  const wr = V.content.wr && V.content.wr.build, rows = nRows(V);
  return rows.filter(x => !x.ok).concat(all ? rows.filter(x => x.ok) : []).map(x => Object.assign({ x }, x.kind === 'e' ? { e: true } : V.r.sp ? { sp: true } : wr ? { b: wr.find(b => (b.k || '0-' + b.n) === x.k) } : x.kind === 'l' ? { l: true } : x.kind === 'w' ? nFindW(V, x) : nFind(V.content, x))).filter(it => it.set || nPlain(it));
}
// 틀린 문항이 든 지문 찾기 (회차 기록은 content.test, 모아 풀기는 content.sets)
const nSetsOf = (C, x) => (C.test ? (C.test.modules[x.mi] || { sets: [] }).sets : (C.sets || []).filter(s => String(s.t) === String(x.t) && s.mi === x.mi));
function nFind(C, x) {
  const set = nSetsOf(C, x).find(s => s.type === 'read' && s.questions.some(q => String(q.n) === String(x.n)));
  return set ? { set, q: set.questions.find(q => String(q.n) === String(x.n)), ws: set.questions[0].n } : null;
}
// 빈칸 문항: 기록의 정답 글자(correct)로 칸을 채운 지문. bw는 틀린 칸이 든 단어(nToks 한 조각)와, 그 단어가 지문에서 몇 번째로 나오는지 (문장에서 찾아 칠하려고)
function nFindW(V, x) {
  const w = nSetsOf(V.content, x).find(s => s.type === 'words' && blanksOf(s).some(b => String(b.n) === String(x.n)));
  if (!w) return null;
  const by = rowMap(V.r.rows), kp = x.k.replace(/-\d+$/, ''), bl = blanksOf(w), re = /\[(\d+)\]/g;
  let out = '', last = 0, j = 0, at = -1, m;
  while ((m = re.exec(w.text))) {
    const b = bl[j++], r = by[kp + '-' + b.n], fill = r && r.correct;
    if (!fill) return null;
    out += w.text.slice(last, m.index);
    if (String(b.n) === String(x.n)) at = out.replace(/[^\s—–/]*$/, '').length;  // 칸이 붙은 단어가 시작하는 곳 (nToks와 같은 나눔)
    out += fill; last = re.lastIndex;
  }
  out += w.text.slice(last);
  const word = nKey(nToks(out.slice(at))[0] || '');  // ti[me]-consuming처럼 칸 뒤에 글자가 더 붙은 단어 전체
  const nth = nToks(out.slice(0, at)).filter(t => nKey(t) === word).length;
  return { set: { kind: 'Complete the Words', title: '', passage: out, questions: [] }, q: null, w: true, ws: w.start, bw: { word, nth } };
}
async function noteStart(all, skip) {  // skip: 이 번호 앞(틀린 문제)으로는 이어 하지 않는다 (「맞은 문제도 하기」)
  const V = S.review; if (!V || !V.r || !V.content) return;
  const items = nItemsOf(V, all);
  if (!items.length) return;
  N = { id: V.r.id, all: !!all, items, i: 0, saved: 0, status: 'loading', err: '', mk: {}, keys: {}, grade: false, reasons: [], reasonsW: [], reasonsB: [], reasonsL: [], reasonsE: [], reasonsS: [], reasonsI: [], reasonsOk: [], done: {}, fin: new Set(), past: [], visit: 0, dict: [], dt: {} };
  nReset(); S.screen = 'note'; render(); window.scrollTo(0, 0);
  if (!(history.state && history.state.nb)) history.pushState({ nb: 1 }, '');  // 휴대폰 뒤로 가기가 사이트를 나가지 않고 다시 보기로 오게
  freshCheck(); glLoad();
  const cur = N;
  try {
    const j = await api('noteOpen', Object.assign(me(), { id: N.id, all: N.all }));  // 아래 블록의 all(끝까지 했나)과 이름이 겹쳐 N.all로
    if (N !== cur) return;
    // 하던 사이에 새로 생긴 쪽(정답이 열린 재배열, 첨삭이 온 이메일·토론)은 뒤로 보낸다: 앞에 끼면 이어 하기가 그것을 건너뛰고 끝 화면이 된다
    const ks = j.done || [], es = ks.filter(k => /^(email|disc)-/.test(k)).length;
    if (!skip && ks.length && (!es || es === ks.length)) items.sort((a, b) => (!!a.e !== !!es) - (!!b.e !== !!es));
    // 이어 하기: 이번 회에 마지막으로 저장한 문제의 다음 문제부터. 저장한 순서대로 보고, 마지막 문제를 저장했거나 이번 회에 이미 저장한 문제를 또 저장했으면 거기서 새 회
    // (바로 앞과 같은 문제는 응답을 못 받아 다시 누른 것이라 한 번으로). 마지막 문제까지 저장했으면 끝 화면부터 (빈 1번부터 다시 시작하지 않게. 처음부터는 그 화면의 단추)
    const at = {}; items.forEach((it, i) => { at[it.x.k] = i; });
    let fin = new Set(), last = -1, prev = null;
    (j.done || []).forEach(k => { if (!(k in at) || k === prev) return; if (fin.has(k) || last === items.length - 1) fin = new Set(); fin.add(k); last = at[k]; prev = k; });
    const all = last === items.length - 1;
    Object.assign(N, { status: 'ok', mk: j.mk || {}, keys: j.keys || {}, grade: !!j.grade, reasons: j.reasons || [], reasonsW: j.reasonsW || [], reasonsB: j.reasonsB || [], reasonsL: j.reasonsL || [], reasonsE: j.reasonsE || [], reasonsS: j.reasonsS || [], reasonsI: j.reasonsI || [], reasonsOk: j.reasonsOk || [], dict: j.dict || [], past: j.past || [], fin, saved: fin.size, i: all ? last : Math.max(last + 1, skip || 0), from: last + 1 });
    // 이 기기에 남은, 저장하기 전에 쓰던 것 (뒤로 가기·새로 고침·창이 다시 열려도). 그 뒤로 다른 데서 저장한 게 있으면 서버 쪽 이어 하기대로
    N.dt = nDictBack((nDrafts(':ndt')[N.id] || {}).dt);
    if (!nRestore(nDraftFor(N.id, N.past))) { nReset(); if (all) N.step = 'end'; }  // 빈칸 문항은 묶기 문장으로 나눈 뒤에야 칸이 든 문장을 안다
  } catch (e) { if (N !== cur) return; N.status = 'err'; N.err = e.message; }
  if (S.screen === 'note') { render(); if (N.status === 'ok' && nItem().w) nTop(); }  // 빈칸부터면 좁은 화면에서 카드로
}
// 문제 하나를 처음부터. 빈칸은 고르는 단계 없이 칸이 든 문장 해석부터 (같은 문장을 이 노트에서 이미 해석했으면 그 결과를 그대로 보여 준다)
function nReset() {
  if (nItem()) RV_OPEN.delete('np|' + N.id + '|' + nItem().x.k);  // 「지난번에 남긴 것」은 문제를 시작할 때마다 접어 둔다 (전에 펼쳐 두었어도 고르는 단계에서 근거가 보이지 않게)
  const it = nItem(), w = !!(it && it.w && N.status === 'ok'), cur = w ? nBlank(it).si : null, d = w ? N.done[nDoneKey(it, cur)] : null;
  Object.assign(N, { step: w ? 'tr1' : it && it.e ? 'fix' : it && nPlain(it) ? 'why' : 'pick', pick: null, cur, todo: [], again: !!d, tr: d ? d.tr : it && it.e ? it.x.s : '', g: d ? d.g : null, gErr: false, why: new Set(), own: '', ownOn: false, memo: '', ask: '', askBusy: false, askMsg: '', busy: '', msg: '', unk: new Set(), more: null, moreBy: {}, mine: [], visit: N.visit + 1, dk: null, dsh: null });
}
const nItem = () => N.items[N.i];
const nDoneKey = (it, si) => (typeof si === 'string' ? it.x.k : it.x.k.replace(/-\d+$/, '') + '-' + it.ws) + '|' + si;  // 지문(모듈·첫 칸이나 첫 문항)과 문장, 문제·선지는 그 문항. 이 노트에서 해석한 결과를 기억한다
// 빈칸 단어가 든 문장 번호(si)와 그 문장 안의 단어 위치(wi). 못 찾으면 첫 문장
function nBlank(it) {
  if (it.bk) return it.bk;
  let k = 0;
  const sents = nSents(it);
  for (let si = 0; si < sents.length; si++) {
    const toks = nToks(sents[si].text);
    for (let wi = 0; wi < toks.length; wi++) if (nKey(toks[wi]) === it.bw.word && k++ === it.bw.nth) return (it.bk = { si, wi });
  }
  return (it.bk = { si: 0, wi: -1 });
}
// 지문의 문장들: 묶기 데이터가 있으면 그 문장, 없으면 줄·목록 기호·문장 끝에서 나눈다 (채점은 되지만 묶기·모범 해석은 없다)
function nSents(it) {
  if (it.sents) return it.sents;
  const mk = N.mk[N.keys[it.x.k]];
  if (mk) return (it.sents = mk);
  if (!it.set) return (it.sents = []);  // 지문이 없는 문항
  const out = [];
  it.set.passage.replace(/■/g, ' ').split('\n').forEach(line => line.split(/(?=[•▪◦]\s)/).forEach(seg => {
    // 뒤를 보는 정규식(?<=)은 iOS 16.3 이하에서 파일 전체를 못 읽게 해서 쓰지 않는다
    // Dr. Mr. e.g. 같은 줄임말의 점에서는 나누지 않는다 (잠시 \u0001로 바꿔 두었다 되돌린다)
    nNorm(seg).replace(/^(\d{1,2})\.(?=\s)/, '$1\u0001').replace(/\b(Dr|Mr|Mrs|Ms|Prof|St|Mt|Jr|Sr|No|vs|etc|e\.g|i\.e|U\.S|a\.m|p\.m)\./g, '$1\u0001')
      .replace(/([.!?]["”’)]?)\s+(?=["“‘(]?[A-Z0-9])/g, '$1\u0000').split('\u0000').forEach(t => { if (t) out.push({ text: t.replace(/\u0001/g, '.') }); });
  }));
  return (it.sents = out);
}
// 지문 밖에서 해석할 글: 문제(q), 선지(c0~c3), 넣을 문장(i). 리딩 객관식만
const nOuts = it => (it.q ? (it.q.insert ? ['i'] : ['q'].concat((it.q.c || []).map((c, i) => 'c' + i))) : []);
const nOutName = si => (si === 'q' ? '문제' : si === 'i' ? '넣을 문장' : `(${LET[+si.slice(1)]})`);
// 문장 번호(지문) 또는 nOuts의 이름 → { text, words? }
function nSentOf(it, si) {
  if (typeof si === 'number') return nSents(it)[si];
  const q = it.q || {}, t = !nOuts(it).includes(si) ? '' : si === 'q' ? q.q : si === 'i' ? q.insert : q.c[+si.slice(1)];
  return t ? { text: nNorm(t) } : null;
}
const nSi = v => (/^\d+$/.test(v) ? +v : String(v));  // 단추의 data-si
// 해설 첫 줄 '근거: "A … B" (번역)'의 영어 조각들이 걸친 문장 번호
function nEvidence(it) {
  const xt = S.review && S.review.content && S.review.content.x && S.review.content.x[it.x.k];
  const l1 = xt && !it.w ? nFold(String(xt).split('\n')[0]) : '';  // 빈칸은 근거 찾기가 없다
  if (!l1.startsWith('근거:')) return [];
  const sents = nSents(it), joined = [], at = [];
  let len = 0; sents.forEach(s => { at.push(len); const t = nFold(s.text); joined.push(t); len += t.length + 1; });
  const all = joined.join(' '), out = new Set();
  // "A … B" 한 쌍이나 "A" … "B" 여러 쌍 모두
  (l1.match(/"[^"]+"/g) || []).flatMap(q => q.slice(1, -1).split('…')).map(p => p.trim()).filter(p => p.length > 3).forEach(p => {
    const a = all.indexOf(p); if (a < 0) return;
    sents.forEach((s, i) => { const s0 = at[i], s1 = s0 + joined[i].length; if (s0 < a + p.length && s1 > a) out.add(i); });
  });
  return [...out].sort((a, b) => a - b);
}
// 묶기 표기 → HTML (글자는 모두 이스케이프)
function mkHtml(mk) {
  let out = '', i = 0, open = '';
  const lab = { s: 'S', v: 'V', vp: 'V', p: '', h: '', hp: '' };
  while (i < mk.length) {
    const ch = mk[i];
    if (ch === '\\' && i + 1 < mk.length) { out += esc(mk[i + 1]); i += 2; continue; }
    const m = ch === '{' && /^\{(s|v|vp|p|h|hp)\|/.exec(mk.slice(i, i + 5));
    if (m) { open = m[1]; out += `<span class="mk-${open}">`; i += m[0].length; continue; }
    if (ch === '}' && open) { out += `</span>${lab[open] ? `<sub class="mklab">${lab[open]}</sub>` : ''}${/p/.test(open) ? '<sub class="mklab ps">수동</sub>' : ''}`; open = ''; i++; continue; }
    if (ch === '(' || ch === ')') { out += `<span class="mkp">${ch}</span>`; i++; continue; }
    if (ch === '[' || ch === ']') { out += `<span class="mkc">${ch}</span>`; i++; continue; }
    out += esc(ch); i++;
  }
  return out + (open ? '</span>' : '');
}
function mkBlock(s) {
  if (!s || !s.mk) return '';
  const sv = (s.sv || []).length ? `<table class="svtab"><thead><tr><th>절</th><th>주어</th><th>동사</th></tr></thead><tbody>${s.sv.map(r => `<tr><td>${esc(r.clause)}</td><td>${esc(r.s)}</td><td>${esc(r.v)}</td></tr>`).join('')}</tbody></table>` : '';
  return `<div class="mkbox"><div class="eyebrow">문장 구조 (묶기)</div><p class="mk">${mkHtml(s.mk)}</p>
    <p class="note mkleg"><span class="mkp">( )</span> 구 · <span class="mkc">[ ]</span> 절 · <span class="mk-s">밑줄</span><sub class="mklab">S</sub> 주어 · <span class="mk-v">밑줄</span><sub class="mklab">V</sub> 동사 · <sub class="mklab ps">수동</sub> 수동태 · <span class="mk-h">하늘색</span> 분사</p>${sv}</div>`;
}
// 해석할 문장: 단어를 누르면 모르는 단어로 표시하고 단어장에 넣는다
function nSentenceCard(it, si) {
  const s = nSentOf(it, si), words = s.words || [], toks = nToks(s.text), bk = it.w ? nBlank(it) : {};
  const parts = toks.map((w, wi) => {
    const bw = bk.si === si && bk.wi === wi;  // 빈칸 문항에서 틀린 칸 단어
    if (!WB_BASE.test(nKey(w))) return bw ? `<mark class="nbw">${esc(w)}</mark>` : esc(w);  // 빈칸·숫자·기호는 누를 수 없다
    const on = N.unk.has(si + ':' + wi);
    return `<button class="nw${on ? ' on' : ''}${bw ? ' nbw' : ''}" id="nw-${si}-${wi}" data-act="nWord" data-si="${si}" data-wi="${wi}" aria-pressed="${on}">${esc(w)}</button>`;
  }).join('');
  const marked = [...N.unk].filter(k => k.startsWith(si + ':')).map(k => { const w = toks[+k.split(':')[1]], g = nGloss(words, w); return `<li><b>${esc(g ? g.base : nKey(w))}</b> ${g ? esc(g.ko) : '<span class="note">뜻은 사전에서 찾아보세요</span>'}</li>`; }).join('');
  return `<div class="sheet stack"><div class="eyebrow">해석할 문장 <span class="note" style="text-transform:none;letter-spacing:0">· 모르는 단어를 누르면 단어장에 들어가요</span></div>
    <p class="nsent">${parts}</p>${marked ? `<ul class="ngloss">${marked}</ul>` : ''}</div>`;
}
function nGloss(words, w) {
  const k = nKey(w); if (!k) return null;
  // 한 단어 뜻이 먼저, 없으면 그 단어가 든 어구 (the·of 같은 짧은 말은 어구에 붙이지 않는다)
  return words.find(g => nKey(g.w) === k) || (k.length > 3 && words.find(g => String(g.w).toLowerCase().split(/\s+/).map(nKey).includes(k))) || glOf(k);
}
// 묶기에 없는 단어(쉬운 단어, 문제·선지, 묶기가 없는 회차)의 뜻 사전: gloss.json { 단어: '기본형|뜻' }. 새 문제를 넣으면 dev/gloss_need.js로 빠진 단어를 채운다.
// 오답 노트·단어장을 열 때 한 번 받는다. 못 받거나 4초가 넘으면 뜻 없이 그대로 쓴다. (스크립트로 넣으면 freshCheck가 새 버전으로 알고 새로 고친다)
let GL = null, GL_P = null;
const glLoad = () => {
  GL_P = GL_P || fetch('gloss.json?v=1').then(r => (r.ok ? r.json() : Promise.reject())).then(j => { GL = j; }).catch(() => { GL_P = null; });
  return Promise.race([GL_P, new Promise(ok => setTimeout(ok, 4000))]);
};
function glOf(w) {
  const k = nKey(w).replace(/’/g, "'"), at = [k, k.replace(/'s$/, '')].find(x => GL && Object.prototype.hasOwnProperty.call(GL, x));
  if (!at) return null;
  const [base, ko] = GL[at].split('|'); return { base, ko };
}
// 빈칸 문항 카드: 내 답과 정답 (칸 앞에 주어진 글자도 붙여서)
function nBlankCard(x) {
  const full = String(x.full || ''), pre = full.slice(0, Math.max(0, full.length - String(x.correct || '').length));
  return `<div class="sheet stack nbcard"><div class="eyebrow">빈칸 ${esc(x.n)}번</div>
    <p class="nblank">내 답 ${x.given ? `<b class="${x.ok ? 'ngood' : 'nbad'}">${esc(pre)}${esc(x.given)}</b>` : '<span class="note">(안 씀)</span>'} → 정답 <b class="ngood">${esc(pre)}<u>${esc(x.correct || '')}</u></b></p></div>`;
}
// 재배열 문항 카드: 앞 문장, 내 문장과 정답, 해설 (다시 보기 wrReviewBody와 같은 모양)
function nBuildCard(it) {
  const x = it.x, b = it.b;
  return `<div class="sheet stack nbcard"><div class="eyebrow">재배열 ${esc(b.n)}번</div><p style="margin:0">${esc(b.ctx)}</p>
    <div class="wrsent"><span class="tag">내 답</span>${x.given ? esc(x.given) : '<span class="note">문장을 만들지 않았어요.</span>'}</div>
    ${x.correct ? `<div class="wrsent ok"><span class="tag ok">정답</span>${esc(x.correct)}</div>` : ''}
    ${b.x ? `<div class="rvx"><b>해설</b><p>${esc(b.x)}</p></div>` : wrBuildX(S.review.content.wr.x, b.n)}</div>`;
}
// 리스닝 문항 카드: 다시 보기와 같은 재생기·스크립트·선지·해설을 이 문항만
const nListenCard = it => `<div class="stack nbcard">${lcReviewBody(Object.assign({}, S.review, { only: it.x.k, seen: new Set() }))}</div>`;
// 스피킹 문항 카드: 다시 보기와 같은 문장·녹음·점수를 이 문항만
const nSpeakCard = it => `<div class="stack nbcard">${S.review.urls ? '' : `<div class="note">${S.review.recErr ? esc(S.review.recErr) : '녹음을 불러오는 중…'}</div>`}${spReviewBody(Object.assign({}, S.review, { only: it.x.k, seen: null }), S.review.urls || null)}</div>`;
// 이메일·토론 문장 카드: 고칠 곳을 칠한 내 문장과 까닭. 고친 말은 다시 쓴 뒤에 (논리는 어떻게 고칠지라 처음부터). 문제와 내 글 전체는 접어 둔다
const nFixed = () => N.step !== 'fix' || !!N.g;
function nFixCard(it) {
  const { s, e, f } = it.x, C = S.review.content, k = it.x.k.split('-')[0], done = nFixed(), sk = 'ne|' + N.id + '|' + k;
  let p = 0, mark = '';
  e.filter(y => y[0]).sort((a, b) => a[1] - b[1]).forEach(y => { mark += esc(s.slice(p, y[1])) + `<mark class="nfx">${esc(y[2])}</mark>`; p = y[1] + y[2].length; });
  return `<div class="sheet stack nbcard"><div class="eyebrow">${nKind(it)} · ${s ? '고칠 곳이 있는 내 문장' : '글 전체에서 고칠 점'}</div>
    ${s ? `<p class="nsent" style="white-space:pre-line">${mark + esc(s.slice(p))}</p>` : ''}
    <ul class="wrfixes" style="padding:0 0 0 18px">${e.map(y => `<li><b>${WR_FIX[y[0]]}</b> ${y[0] ? `<span class="rvb bad">${esc(y[2])}</span>${!done ? '' : y[3] ? `<span class="rvb fix">${esc(y[3])}</span>` : ' <span class="note">(지우기)</span>'}` : (y[2] ? `“${esc(y[2])}” ` : '') + esc(y[3])} <span class="note">${esc(y[4])}</span></li>`).join('')}</ul>
    ${done && f ? `<div class="wrsent ok"><span class="tag ok">고친 문장</span><span style="white-space:pre-line">${esc(f)}</span></div>` : ''}
    <details class="rvscript" data-sk="${esc(sk)}"${RV_OPEN.has(sk) ? ' open' : ''}><summary>문제와 내 글 보기</summary><div class="stack" style="padding:0 14px 12px">${k === 'email' ? wrEmail(C.wr.email) : wrDisc(C.wr.disc)}<div class="wrbox"><div class="eyebrow">내 글</div><p>${esc((C.essays || {})[k] || '')}</p></div></div></details></div>`;
}
// 문장 넣기 문제가 있는 지문: ■ 자리(A~D)를 문장 사이에 표시한다. 돌려주는 값: 문장 번호 → 그 문장 앞에 붙일 표시, 'e'+번호 → 그 문장 뒤에 붙일 표시 (문단 끝의 ■)
function nInsMarks(it, sents) {
  const ins = it.set.questions.find(q => q.insert); if (!ins) return {};
  const at = []; let len = 0; sents.forEach(s => { at.push(len); len += nNorm(s.text).length + 1; });
  const P = it.set.passage, out = {}; let n = 0, from = 0, k;
  const mine = it.q.insert ? it.x : null;  // 지금 문제가 문장 넣기면 내 답·정답을 칠한다
  while ((k = P.indexOf('■', from)) >= 0) {
    const o = nNorm(P.slice(0, k)).length, L = LET[n++] || '';
    let i = at.findIndex(a => a >= o);
    if (i < 0) i = 'e' + (sents.length - 1);  // 마지막 문장 시작보다 뒤: 그 문장 뒤에
    else if (i > 0 && /^[ \t]*(\n|$)/.test(P.slice(k + 1))) i = 'e' + (i - 1);  // 문단 끝: 다음 문단 앞이 아니라 이 문단 끝에
    const c = mine ? (mine.given === L ? (mine.ok ? ' mine' : ' mine bad') : '') + (mine.correct === L ? ' right' : '') : '';
    (out[i] = out[i] || []).push(`<span class="insmark${c}">■ ${L}</span>`);
    from = k + 1;
  }
  return out;
}
function viewNote() {
  const back = `<button class="btn" data-act="noteBack">다시 보기로</button>`;
  if (N.status === 'loading') return `<div class="sheet stack" style="max-width:520px"><h2>오답 노트를 준비하는 중…</h2><div>${back}</div></div>`;
  if (N.status === 'err') return `<div class="sheet stack" style="max-width:520px"><h2>오답 노트를 열 수 없어요</h2><div class="banner bad">${esc(N.err)}</div><div>${back}</div></div>`;
  if (N.step === 'end') {
    const ok = !N.all && S.review && nItemsOf(S.review, true).length > N.items.length;  // 틀린 문제만 했고 맞은 문제가 있으면 「맞은 문제도 하기」
    return `<div class="sheet stack" style="max-width:560px"><h2>오답 노트를 다 했어요</h2><p class="note" style="margin:0">${N.all || N.items.some(it => it.e || it.sp) ? '' : '틀린 '}${N.items.length}문제 중 ${N.saved}문제를 저장했어요.${nPlain(N.items[0]) ? '' : ' 표시한 단어는 단어장에 있어요.'}</p>
    ${N.past.length ? `<p class="note" style="margin:0">처음부터 다시 하면 문제마다 「지난번에 남긴 것」에서 전에 ${nPlain(N.items[0]) ? '남긴' : '쓴 해석과'} 이유를 볼 수 있어요.</p>` : ''}${nDictLeft()}
    <div class="toolbar">${ok ? '<button class="btn primary" data-act="nAll">맞은 문제도 하기</button>' : ''}${nPlain(N.items[0]) ? '' : `<button class="btn${ok ? '' : ' primary'}" data-act="wbOpen">단어장 보기</button>`}<button class="btn" data-act="nFirst">처음부터 다시 하기</button>${back}</div></div>`;
  }
  if (N.dk) return viewDict();
  const it = nItem(), x = it.x, q = it.q, sents = nSents(it), ev = N.step === 'pick' || N.step === 'tr1' ? [] : nEvidence(it), bk = it.w ? nBlank(it) : null;
  const L = x.correct || '';
  const head = `<div class="qhead"><h2>오답 노트 <span class="num">${N.i + 1}/${N.items.length}</span>${x.ok ? ' <span class="pill p-good">맞은 문제</span>' : ''}</h2><span class="spacer"></span><button class="link" id="nSkip" data-act="nSkip">${N.i + 1 < N.items.length ? '이 문제 건너뛰기' : '끝내기'}</button>${N.from ? `<button class="link" data-act="nFirst"${N.i ? '' : ' disabled'}>처음부터</button>` : ''}${back}</div>`;
  if (nPlain(it)) return `<div class="stack" style="max-width:760px">${head}${it.b ? nBuildCard(it) : it.l ? nListenCard(it) : it.e ? nFixCard(it) : nSpeakCard(it)}${nDictBar(it)}${nDictLeft(nDictKey(it))}${nPast(it)}<div class="stack nstep">${nStep(it, sents, ev)}</div>${nAsk(it)}</div>`;
  const card = it.w ? nBlankCard(x) : rvChoice(q.n, q.insert ? '다음 문장이 들어갈 가장 알맞은 위치를 고르세요.' : q.q, q.insert ? LET.map(L => `위치 ■ ${L}`) : q.c, x, q.insert ? `<div class="insert-sent">${esc(q.insert)}</div>` : '', null);
  // 지문: 문장마다 누를 수 있다 (고르는 단계에서만). 고른 문장은 파랑, 근거는 초록. 문단은 <p>, 문단 안의 줄(목록·표)은 <br>
  const marks = nInsMarks(it, sents), mk = i => marks[i] ? marks[i].join(' ') : '';
  // 빈칸 문항은 칸이 든 문장을 늘 칠하고, 그 안의 칸 단어를 형광으로
  const txt = i => (bk && i === bk.si && bk.wi >= 0 ? nToks(sents[i].text).map((t, wi) => (wi === bk.wi ? `<mark class="nbw">${esc(t)}</mark>` : esc(t))).join('') : esc(sents[i].text));
  const more = N.more ? N.more.si : null;
  const span = i => { const cls = (i === N.pick ? ' pick' : '') + (ev.includes(i) ? ' ev' : '') + (i === (bk ? bk.si : N.cur) ? ' cur' : '') + (i === more ? ' more' : '');
    // 버튼 대신 글처럼 이어지는 span (버튼은 문장마다 줄이 바뀐다). 키보드로도 고를 수 있게 role·tabindex, 다시 그린 뒤 포커스가 돌아오게 id
    // 고르는 단계: 근거로 고르기. 그 뒤: 그 문장도 해석하고 단어 넣기 (nMore)
    const pick = N.step === 'pick';
    return (marks[i] ? mk(i) + ' ' : '') + `<span class="ns${cls}" id="ns-${i}" role="button" tabindex="0" aria-pressed="${pick ? i === N.pick : i === more}" data-act="${pick ? 'nPick' : 'nMore'}" data-si="${i}">${pick ? esc(sents[i].text) : txt(i)}</span>` + (marks['e' + i] ? ' ' + mk('e' + i) : ''); };
  const passage = nParas(it, sents).map(lines => `<p>${lines.map(line => line.map(span).join(' ')).join('<br>')}</p>`).join('');
  const hint = N.step === 'pick' ? '' : `<p class="note nhint">다른 문장도 누르면 해석해 보고, 모르는 단어를 단어장에 넣을 수 있어요.</p>`;
  const left = `<div class="sheet passage nps">${it.set.kind ? `<div class="eyebrow">${esc(it.set.kind)}</div>` : ''}${it.set.title ? `<h3>${esc(it.set.title)}</h3>` : ''}${hint}${passage}</div>`;
  const top = N.step === 'pick' ? `<div class="banner">${x.ok ? '맞힌 문제예요. ' : ''}정답은 <b>(${esc(L)})</b>예요. 지문에서 정답의 근거라고 생각하는 문장을 눌러 고르세요.</div>` : '';
  // 고르는 단계의 「해석하기」는 지문 밖 아래에 붙여 둔다 (좁은 화면에서 지문을 내리며 골라도 보이게)
  const stick = N.step === 'pick' && N.pick != null ? `<div class="toolbar nstick"><span class="note">고른 문장을 먼저 해석해 봐요.</span><span class="spacer"></span><button class="btn primary" id="nGo" data-act="nGo">이 문장 해석하기</button></div>` : '';
  return `<div class="stack">${head}${top}<div class="split rvsplit">${left}<div class="stack">${card}${nOutBar(it)}${nPast(it)}<div class="stack nstep">${nStep(it, sents, ev)}</div>${nAsk(it)}</div></div>${stick}</div>`;
}
// 문제·선지 해석 단추 (해석 단계부터, 지문 문장처럼 N.more 칸에서). 고르는 단계에서는 지문 문장 누르기가 근거 고르기라서 같이 둔다
function nOutBar(it) {
  const os = nOuts(it); if (!os.length || N.step === 'pick') return '';
  const on = N.more ? N.more.si : null;
  return `<div class="toolbar" role="group" aria-label="문제·선지 해석하기"><span class="note">해석하기</span>${os.map(si => `<button class="dchip" id="no-${si}" data-act="nMore" data-si="${si}" aria-pressed="${on === si}">${nOutName(si)}</button>`).join('')}</div>`;
}
// 질문 하나와 답 (past: 지난번에 남긴 것의 줄)
const nQA = (p, past) => `<div class="stack" style="gap:4px">${past ? `<span class="note">${fmtDate(p.t)} · 질문</span>` : ''}<p style="margin:0"><b>Q.</b> ${esc(p.sent)}</p><p style="margin:0;white-space:pre-line">${esc(p.fb)}</p></div>`;
// 질문하기: 해석 단계부터 (고르는 단계에서 근거를 물어보지 않게). 이번 차례에 한 질문과 답은 이 칸에, 전에 한 것은 「지난번에 남긴 것」에. 채점 키가 없으면 없다
function nAsk(it) {
  if (N.step === 'pick' || !nFixed() || !N.grade) return '';
  const qa = N.past.filter(p => p.k === it.x.k && p.v === N.visit && p.step === '질문'), busy = N.askBusy;
  return `<div class="sheet stack nask"><div class="eyebrow">질문하기 <span class="note" style="text-transform:none;letter-spacing:0">· 이 문제에서 궁금한 것을 물어봐요</span></div>
    ${qa.map(p => nQA(p, false)).join('')}${busy ? nQA({ sent: busy, fb: '답을 기다리는 중…' }, false) : ''}
    <label class="field">내 질문<textarea id="nAsk" rows="2" maxlength="300" placeholder="${it.l || (it.q && !it.q.insert) ? '예: 왜 (B)는 답이 아니에요?' : it.b ? '예: 왜 이 순서가 맞아요?' : it.x.kind === 'sl' ? '예: 이 문장은 어디서 끊어 말해요?' : it.x.kind === 'si' ? '예: 이유를 어떻게 덧붙이면 좋아요?' : '예: 이 부분은 왜 이렇게 써요?'}"${busy ? ' disabled' : ''}>${esc(N.ask)}</textarea></label>${N.askMsg ? `<div class="banner bad">${esc(N.askMsg)}</div>` : ''}
    <div class="toolbar"><span class="note">답은 AI가 써요. 이상하면 선생님께 물어봐요.</span><span class="spacer"></span><button class="btn" id="nAskB" data-act="nAsk"${busy ? ' disabled' : ''}>${busy ? '답을 기다리는 중…' : '질문하기'}</button></div></div>`;
}
async function nAskGo() {
  const it = nItem(), q = String((document.getElementById('nAsk') || {}).value || N.ask || '').replace(/\s+/g, ' ').trim().slice(0, 300);
  N.askMsg = '';
  if (!q) { N.askMsg = '질문을 먼저 써 주세요.'; return nRender(); }
  N.askBusy = q; N.ask = ''; nRender();  // 기다리는 동안 칸을 비운다 (새로 고침해도 같은 질문을 다시 보내지 않게. 답은 「지난번에 남긴 것」에)
  const cur = N, v0 = N.visit;
  try {
    const j = await api('noteAsk', Object.assign(me(), { id: N.id, k: it.x.k, q, period: S.period }));
    if (N !== cur) return;
    nLog(it, v0, { step: '질문', sent: q, fb: j.a });  // 다른 문제로 갔어도 받은 답은 남긴다 (돌아오면 「지난번에 남긴 것」에)
    if (!nSame(cur, it) || N.visit !== v0) return;
    N.askBusy = false; nRender(); nSay(j.a);
  } catch (e) { if (!nSame(cur, it) || N.visit !== v0) return; N.askBusy = false; if (!N.ask) N.ask = q; N.askMsg = e.message; nRender(); nSay(e.message); }
  const b = document.getElementById('nAskB'); if (b && document.activeElement === document.body) b.focus({ preventScroll: true });
}
// 지난번에 남긴 것: 이 문제에서 해석·채점받은 것과 틀린 이유·메모 (서버 noteOpen의 past에, 연 뒤에 한 것을 덧붙인다. 지금 푸는 이번 차례(v)의 것은 화면에 이미 있어 빼고). 접어 둔다 (고르는 단계에서 근거를 미리 보지 않게)
// 연 상태는 다시 보기 화면의 접기와 같이 RV_OPEN에 둔다 (단계를 바꿔 다시 그려도 그대로)
function nPast(it) {
  const rows = N.past.filter(p => p.k === it.x.k && p.v !== N.visit); if (!rows.length) return '';
  const sk = 'np|' + N.id + '|' + it.x.k;
  const line = p => p.step === '질문' ? nQA(p, true) : p.step === '딕테이션' ? `<div><span class="note">${fmtDate(p.t)} · 딕테이션</span><p style="margin:2px 0 0">${esc(p.sent)} · ${esc(p.fb)}${p.tr ? `<br><span class="note">놓친 단어: ${esc(p.tr)}</span>` : ''}</p></div>` : p.save
    ? `<div><span class="note">${fmtDate(p.t)} · ${nWhyL(it)}${p.step === nKind(it) ? '' : ` · ${esc(p.step)}`}</span><p style="margin:2px 0 0"><b>${esc(p.why)}</b>${p.memo ? ` · 메모: ${esc(p.memo)}` : ''}</p></div>`
    : `<div class="stack" style="gap:4px"><span class="note">${fmtDate(p.t)} · ${esc(p.step)}${it.e ? '' : ' 해석'}</span><p style="margin:0">${esc(p.sent)}</p><p style="margin:0">→ ${esc(p.tr)}</p>${NV[p.verdict] ? `<div class="banner ${NV[p.verdict][1]}"><b>${NV[p.verdict][0]}</b>${p.fb ? ` ${esc(p.fb)}` : ''}</div>` : ''}</div>`;
  return `<details class="rvscript" data-sk="${esc(sk)}"${RV_OPEN.has(sk) ? ' open' : ''}><summary>지난번에 남긴 것 <span class="note">${rows.length}개 · 마지막 ${fmtDate(rows[rows.length - 1].t)}</span></summary>
    <div class="stack" style="padding:0 14px 12px;font-size:14px">${rows.map(line).join('')}</div></details>`;
}
// 문장 번호를 글 조각(문단이나 줄)마다 순서대로 나눠 담는다. 이어 붙인 글이 조각과 다르면 null
function nGroup(units, sents, k) {
  const out = [];
  for (const u of units) {
    const want = nNorm(u); if (!want) continue;
    const got = []; let acc = '';
    while (k < sents.length && acc.length < want.length) { acc = (acc ? acc + ' ' : '') + nNorm(sents[k].text); got.push(k++); }
    if (acc !== want) return null;
    out.push(got);
  }
  return { out, k };
}
// 문단 → 줄 → 문장 번호. 줄로 안 나뉘면 문단 하나를 한 줄로, 문단으로도 안 맞으면 전체를 한 문단으로
function nParas(it, sents) {
  const res = []; let k = 0;
  for (const p of it.set.passage.split(/\n\n/)) {
    if (!nNorm(p)) continue;
    const g = nGroup([p], sents, k); if (!g) return [[sents.map((s, i) => i)]];
    const lines = nGroup(p.split('\n'), sents, k);
    res.push(lines ? lines.out : g.out); k = g.k;
  }
  return k === sents.length ? res : [[sents.map((s, i) => i)]];
}
// 채점 결과: 판정, 모범 해석, (정확하지 않으면) 묶기·주어동사
function nResult(s, g) {
  if (!g) return '';
  return `${g.verdict ? `<div class="banner ${NV[g.verdict][1]}" role="status"><b>${NV[g.verdict][0]}</b>${g.feedback ? ` ${esc(g.feedback)}` : ''}</div>` : ''}
      ${s.ko ? `<div class="rvx"><b>모범 해석</b><p>${esc(s.ko)}</p></div>` : ''}${g.verdict !== 'ok' ? mkBlock(s) : ''}
      ${!g.verdict && !s.ko && !s.mk ? '<div class="banner">이 문장은 아직 모범 해석이 없어요. 해설과 비교해 보세요.</div>' : ''}`;
}
// 이 문제에서 앞 단계에 쓴 해석과 판정 (근거 보기·틀린 이유로 넘어가도 지워지지 않게)
function nMineCard(sents) {
  if (!N.mine.length) return '';
  return `<div class="sheet stack nmine"><div class="eyebrow">내가 쓴 해석</div>${N.mine.map(m => `<div class="stack" style="gap:4px"><p class="note" style="margin:0">${esc(sents[m.si] ? sents[m.si].text : '')}</p><p style="margin:0">→ ${esc(m.tr)}</p>${m.g && NV[m.g.verdict] ? `<div class="banner ${NV[m.g.verdict][1]}"><b>${NV[m.g.verdict][0]}</b>${m.g.feedback ? ` ${esc(m.g.feedback)}` : ''}</div>` : ''}</div>`).join('')}</div>`;
}
// 지문에서 누른 다른 문장: 해석·채점, 단어 넣기. 돌아가면 하던 단계 그대로
function nMoreStep(it, sents) {
  // 채점이 안 됐으면(gErr) 「다시 채점 받기」가 주 단추 (같은 글을 다시 보낸다). 모범 해석이 보이는 동안·채점하는 동안에는 칸을 잠근다 (모범 해석을 옮겨 적어 채점받지 않게)
  const m = N.more, s = nSentOf(it, m.si), out = typeof m.si === 'string', err = m.msg ? `<div class="banner bad">${esc(m.msg)}</div>` : '', back = `<button class="btn${m.g && !m.gErr ? ' primary' : ''}" id="nBack" data-act="nMoreBack">돌아가기</button>`;
  return `<div class="stack nmore"><div class="banner">${out ? `${nOutName(m.si)}${m.si === 'i' ? '을' : '를'} 해석해 봐요.` : '지문에서 누른 문장이에요. 해석해 보고,'} 모르는 단어는 눌러서 단어장에 넣어요.</div>${nSentenceCard(it, m.si)}
    <label class="field">내 해석<textarea id="nTrX" rows="4" maxlength="800" placeholder="${out ? '이 글' : '이 문장'}을 우리말로 옮겨 보세요"${m.g || m.busy ? ' disabled' : ''}>${esc(m.tr)}</textarea></label>${err}
    ${m.g ? nResult(s, m.g) + `<div class="toolbar"><span class="spacer"></span>${m.gErr ? `<button class="btn primary" id="nRetryX" data-act="nGradeX"${m.busy ? ' disabled' : ''}>${m.busy ? '채점하는 중…' : '다시 채점 받기'}</button>` : ''}${back}</div>`
      : `<div class="toolbar">${back}<span class="spacer"></span><button class="btn primary" id="nMainX" data-act="nGradeX"${m.busy ? ' disabled' : ''}>${m.busy ? '채점하는 중…' : N.grade ? '채점 받기' : '모범 해석과 비교하기'}</button></div>`}</div>`;
}
const nDrop = it => !!(it.e && it.x.s && !it.x.f);  // 빼도 되는 문장: 고친 문장이 없다 (논리 지적뿐이거나 통째로 지우기). 고친 문장이 있으면 빈 칸으로 그것을 먼저 볼 수 없게 한다
const nFixHow = it => (it.x.e.some(y => y[0]) ? '표시된 곳을 고쳐서' : '위 지적을 보고');  // 논리 지적뿐이면 칠한 곳이 없다
const nTrMax = it => Math.max(800, it.e ? it.x.s.length + 300 : 0);  // 서버 noteRewrite_와 같게
// 이메일·토론 문장 다시 쓰기: 내 문장을 채워 두고 고치게 한다. 채점한 뒤(고친 문장이 보이는 동안)에는 칸을 잠근다
function nFixStep(it, err) {
  const g = N.g, busy = N.busy, wait = busy ? ' disabled' : '';
  return `<label class="field">${it.x.s ? nFixHow(it) + ' 문장을 다시 써 보세요' : '글에 더하거나 고쳐 쓸 문장을 써 보세요'}${nDrop(it) ? ' <span class="note">빼는 게 나은 문장이면 칸을 비우고 누르세요</span>' : ''}<textarea id="nTr" rows="4" maxlength="${nTrMax(it)}" lang="en" spellcheck="false" autocapitalize="off"${g || busy ? ' disabled' : ''}>${esc(N.tr)}</textarea></label>${err}
    ${g && g.verdict ? `<div class="banner ${NV[g.verdict][1]}" role="status"><b>${NV[g.verdict][0]}</b>${g.feedback ? ` ${esc(g.feedback)}` : ''}</div>` : ''}
    <div class="toolbar"><span class="spacer"></span>${g ? `<button class="btn${N.gErr ? '' : ' primary'}" id="${N.gErr ? 'nNextB' : 'nMain'}" data-act="nNext">틀린 이유 정하기</button>` : ''}${!g || N.gErr ? `<button class="btn primary" id="nMain" data-act="nGrade"${wait}>${busy ? '채점하는 중…' : g ? '다시 채점 받기' : N.grade ? '채점 받기' : '고친 문장과 비교하기'}</button>` : ''}</div>`;
}
// 틀린 이유를 고르는 동안: 내가 다시 쓴 문장과 판정
function nRewrote(it) {
  const d = N.done[nDoneKey(it, 'fix')]; if (!d) return '';
  return `<div class="sheet stack nmine"><div class="eyebrow">내가 다시 쓴 문장</div><p class="nsent" style="white-space:pre-line">${d.tr.trim() ? esc(d.tr) : '<span class="note">이 문장을 빼기로 했어요.</span>'}</p>${d.g && NV[d.g.verdict] ? `<div class="banner ${NV[d.g.verdict][1]}"><b>${NV[d.g.verdict][0]}</b>${d.g.feedback ? ` ${esc(d.g.feedback)}` : ''}</div>` : ''}</div>`;
}
function nStep(it, sents, ev) {
  const busy = N.busy, err = N.msg ? `<div class="banner bad">${esc(N.msg)}</div>` : '';
  if (N.step === 'fix') return nFixStep(it, err);
  if (N.step === 'pick') return err;
  if (N.more) return nMoreStep(it, sents);
  if (N.step === 'tr1' || N.step === 'tr2') {
    const si = N.cur, s = sents[si], g = N.g, shown = !!g, res = nResult(s, g);
    const nextLabel = N.step === 'tr1' ? (it.w ? '해설 보기' : '진짜 근거 보기') : N.todo.length ? '다음 근거 문장 해석하기' : it.x.ok ? '헷갈린 점 정하기' : '틀린 이유 정하기';
    const tip = N.step === 'tr2' ? `<div class="banner ok">근거는 초록색 문장이에요. 이 문장도 해석해 봐요.</div>`
      : it.w ? `<div class="banner">${N.again ? '이 문장은 앞 빈칸에서 해석했어요. 결과를 다시 보고 넘어가요.' : '정답 단어를 채운 문장이에요. 칸이 든 이 문장을 해석해 봐요.'}</div>` : '';
    // 채점이 안 됐으면(gErr) 「다시 채점 받기」가 주 단추 (같은 글을 다시 보낸다. 다음으로 가도 쓴 해석은 「내가 쓴 해석」에 남는다).
    // 모범 해석이 보이는 동안·채점하는 동안에는 칸을 잠근다 (모범 해석을 옮겨 적어 채점받지 않게)
    const retry = N.gErr ? `<button class="btn primary" id="nMain" data-act="nGrade"${busy ? ' disabled' : ''}>다시 채점 받기</button>` : '';
    return `${tip}${nSentenceCard(it, si)}
      <label class="field">내 해석<textarea id="nTr" rows="4" maxlength="800" placeholder="이 문장을 우리말로 옮겨 보세요"${shown || busy === 'grade' ? ' disabled' : ''}>${esc(N.tr)}</textarea></label>${err}
      ${shown ? res + `<div class="toolbar"><span class="spacer"></span><button class="btn${N.gErr ? '' : ' primary'}" id="${N.gErr ? 'nNextB' : 'nMain'}" data-act="nNext">${nextLabel}</button>${retry}</div>`
        : `<div class="toolbar"><span class="spacer"></span><button class="btn primary" id="nMain" data-act="nGrade"${busy ? ' disabled' : ''}>${busy === 'grade' ? '채점하는 중…' : N.grade ? '채점 받기' : '모범 해석과 비교하기'}</button></div>`}${nMineCard(sents)}`;
  }
  if (N.step === 'why') {
    const C = S.review && S.review.content, xt = C && C.x && C.x[it.x.k];
    const hit = N.pick != null && ev.includes(N.pick);
    return `${it.w || nPlain(it) ? '' : ev.length ? `<div class="banner ${hit ? 'ok' : ''}">${hit ? '근거 문장을 맞게 골랐어요.' : '근거는 초록색 문장이에요.'}</div>` : `<div class="banner">이 문제는 해설에 근거 문장 표시가 없어요.</div>`}
      ${it.e ? nRewrote(it) : nMineCard(sents)}${xt ? `<div class="rvx"><b>해설</b><p>${rvExp(xt)}</p></div>` : ''}
      <div class="sheet stack"><div class="eyebrow">${it.x.ok ? '헷갈린 점이 있었나요?' : it.x.kind === 'si' ? '어떤 점이 아쉬웠나요?' : '왜 틀렸을까요?'} <span class="note" style="text-transform:none;letter-spacing:0">· ${it.x.ok ? '없으면 고르지 않고 저장해도 돼요' : '여러 개 골라도 돼요'}</span></div>
      <div class="toolbar" role="group" aria-label="${nWhyL(it)}">${nReasons().map((w, i) => `<button class="dchip" id="nwhy-${i}" data-act="nWhy" data-i="${i}" aria-pressed="${N.why.has(w)}"${busy ? ' disabled' : ''}>${esc(w)}</button>`).join('')}<button class="dchip" id="nOwnB" data-act="nOwn" aria-pressed="${N.ownOn}"${busy ? ' disabled' : ''}>직접 쓰기</button></div>
      ${N.ownOn ? `<label class="field">내가 생각한 이유<input type="text" id="nOwn" maxlength="100" value="${esc(N.own)}" placeholder="예: 지문이 길어서 앞 내용을 잊었어요"${busy ? ' disabled' : ''}></label>` : ''}
      <label class="field">메모 (선택)<input type="text" id="nMemo" maxlength="300" value="${esc(N.memo)}" placeholder="다음에 기억할 점"${busy ? ' disabled' : ''}></label></div>${err}
      <div class="toolbar"><span class="spacer"></span><button class="btn primary" id="nMain" data-act="nSave"${busy || !nCanSave() ? ' disabled' : ''}>${busy === 'save' ? '저장하는 중…' : N.i + 1 < N.items.length ? '저장하고 다음 문제' : '저장하고 끝내기'}</button></div>`;
  }
  return '';
}
// 기다리는 동안 학생이 다른 문제·단계로 갔으면 늦게 온 응답은 버린다
const nSame = (cur, it0, st0) => N === cur && N.step !== 'end' && nItem() === it0 && (st0 == null || N.step === st0);
async function nGrade() {
  const it = nItem(), s = it.e ? { text: it.x.s } : nSents(it)[N.cur], tr = (document.getElementById('nTr') || {}).value || N.tr, key = nDoneKey(it, it.e ? 'fix' : N.cur);  // it.e: 해석이 아니라 다시 쓴 문장
  N.tr = tr; N.msg = ''; N.g = null; N.gErr = false;
  if (!tr.trim() && !nDrop(it)) { N.msg = it.e ? '고쳐 쓴 문장을 먼저 써 주세요.' : '해석을 먼저 써 주세요.'; return nRender(); }
  if (it.e && nNorm(tr) === nNorm(it.x.s)) { N.msg = `아직 고친 곳이 없어요. ${nFixHow(it)} 다시 써 보세요.`; return nRender(); }
  if (!N.grade || !tr.trim()) { N.g = { verdict: '', feedback: '' }; N.done[key] = { tr, g: N.g }; nRender(); return nKeep(); }  // 채점이 꺼져 있으면 모범 해석·묶기(고친 문장)만. 빈 칸은 첨삭받은 문장을 빼기로 한 것이라 채점할 글이 없다
  N.busy = 'grade'; nRender();
  const cur = N, st0 = N.step, si0 = N.cur, v0 = N.visit;
  try {
    const g = await api('noteGrade', Object.assign(me(), { id: N.id, k: it.x.k, sent: s.text, tr, step: st0 === 'tr2' ? 'ev' : 'pick', period: S.period }));
    if (N === cur) { N.done[key] = { tr, g: { verdict: g.verdict, feedback: g.feedback } }; nLog(it, v0, { step: it.e ? '고쳐 쓴 문장' : it.w ? '빈칸 문장' : st0 === 'tr2' ? '근거 문장' : '고른 문장', sent: s.text, tr, verdict: g.verdict, fb: g.feedback }); }  // 다른 데로 갔어도 받은 결과는 기억
    if (!nSame(cur, it, st0) || N.cur !== si0) return; N.g = N.done[key].g;
  } catch (e) { if (!nSame(cur, it, st0) || N.cur !== si0) return; N.msg = e.message; N.g = { verdict: '', feedback: '' }; N.gErr = true; if (it.e) N.done[key] = { tr, g: N.g }; }
  N.busy = ''; if (N.more) return;  // 다른 문장을 보는 중이면 그 화면은 그대로 (돌아가면 결과가 있다)
  nRender(); nKeep();
  nSay(N.g && N.g.verdict ? NV[N.g.verdict][0] + '. ' + (N.g.feedback || '') : N.msg);
}
// 다른 문장 채점: 결과는 지문·문장마다 기억하고, 그 문장 칸(m)에도 넣는다 (기다리는 동안 다른 문장으로 옮겼다 돌아와도 보인다)
async function nGradeX() {
  const it = nItem(), m = N.more, si = m.si, s = nSentOf(it, si), tr = (document.getElementById('nTrX') || {}).value || m.tr, key = nDoneKey(it, si);
  m.tr = tr; m.msg = ''; m.g = null; m.gErr = false;
  if (!tr.trim()) { m.msg = '해석을 먼저 써 주세요.'; return nRender(); }
  if (!N.grade) { m.g = { verdict: '', feedback: '' }; N.done[key] = { tr, g: m.g }; return nRender(); }
  m.busy = true; nRender();
  const cur = N, v0 = N.visit;
  try {
    const g = await api('noteGrade', Object.assign(me(), { id: N.id, k: it.x.k, sent: s.text, tr, step: typeof si === 'string' ? 'ch' : 'more', period: S.period }));
    if (N !== cur) return; N.done[key] = { tr, g: { verdict: g.verdict, feedback: g.feedback } }; m.g = N.done[key].g;
    nLog(it, v0, { step: typeof si === 'string' ? '문제·선지' : '다른 문장', sent: s.text, tr, verdict: g.verdict, fb: g.feedback });
  } catch (e) { if (N !== cur) return; m.msg = e.message; m.g = { verdict: '', feedback: '' }; m.gErr = true; }
  m.busy = false;
  if (N.more !== m || N.step === 'end') return;  // 지금 이 문장을 보고 있을 때만 다시 그린다
  nRender();
  const nb = document.getElementById('nBack'); if (nb && document.activeElement === document.body) nb.focus({ preventScroll: true });
  nSay(m.g && m.g.verdict ? NV[m.g.verdict][0] + '. ' + (m.g.feedback || '') : m.msg);
}
// 지문의 문장을 누름: 지금 해석하는 문장이면 본 단계로, 다른 문장이면 그 문장 칸을 연다. 칸은 문제마다 문장별로 남겨 두어 쓰던 글·기다리는 채점이 그대로고,
// 아직 결과가 없으면 이 노트에서 전에 해석한 결과(N.done)로 채운다
function nMore(si) {
  const it = nItem();
  if (si === N.cur || (N.more && N.more.si === si)) { N.more = null; render(); return nTop(); }
  const d = N.done[nDoneKey(it, si)], m = N.moreBy[si] || (N.moreBy[si] = { si, tr: '', g: null, gErr: false, busy: false, msg: '' });
  if (d && !m.g && !m.busy) Object.assign(m, { tr: d.tr, g: d.g, msg: '' });
  N.more = m; render(); nTop();
}
// 기다리는 동안 단추가 꺼져 포커스가 빠졌으면 주 단추로 (다른 곳을 누른 학생은 그대로)
function nKeep() { const nb = document.getElementById('nMain'); if (nb && document.activeElement === document.body) nb.focus({ preventScroll: true }); }
// 해석이 끝난 뒤: 근거 보기 → (고른 문장이 근거가 아니면) 근거 문장 해석 → 틀린 이유
function nNext(kb) {
  const it = nItem(), ev = nEvidence(it);
  if (N.tr.trim() && !it.e) N.mine.push({ si: N.cur, tr: N.tr, g: N.g });  // 쓴 해석은 「내가 쓴 해석」으로 남긴다 (채점이 안 됐어도)
  N.g = null; N.gErr = false; N.tr = ''; N.msg = '';
  if (N.step === 'tr1') N.todo = ev.filter(i => i !== N.pick);
  if (N.todo.length) { N.cur = N.todo.shift(); N.step = 'tr2'; } else { N.cur = null; N.step = 'why'; }
  render(); nFocus(kb); nTop();
}
async function nSave() {
  const it = nItem(), memo = (document.getElementById('nMemo') || {}).value || '';
  N.memo = memo; N.busy = 'save'; N.msg = ''; nRender();
  const cur = N, fin = N.fin, v0 = N.visit, why = [...N.why], own = nOwnText(), hit = nEvidence(it).length ? nEvidence(it).includes(N.pick) : null;
  try {
    await api('noteSave', Object.assign(me(), { id: N.id, k: it.x.k, reasons: why, own, memo, pick: it.w ? nSents(it)[nBlank(it).si].text : N.pick != null ? nSents(it)[N.pick].text : '', hit, period: S.period }));
    if (N === cur) nLog(it, v0, { save: true, step: nKind(it) || (hit === true ? '근거 맞게 고름' : hit === false ? '근거 다르게 고름' : '근거 표시 없음'), why: why.concat(own ? ['직접: ' + own] : []).join(', '), memo });
    if (N === cur && N.fin === fin && !fin.has(it.x.k)) { fin.add(it.x.k); N.saved++; }  // 저장 중에 처음부터를 눌렀으면 새 회에 세지 않는다
    if (N === cur && N.step === 'end' && S.screen === 'note') render();  // 저장 중에 끝내기를 눌렀으면 끝 화면의 수를 고친다
    if (!nSame(cur, it, 'why')) return; N.busy = ''; nAdvance();
  } catch (e) {
    if (N === cur) N.nsx = (N.nsx || 0) + 1;  // 서버에는 저장됐는데 응답만 못 받았을 수도 있다 (이 기기에 남긴 것과 서버 저장 수를 견줄 때 넉넉히)
    if (!nSame(cur, it, 'why')) return; N.busy = ''; N.msg = e.message; nRender(); nKeep(); nSay(N.msg);
  }
}
// 단계가 바뀐 뒤 포커스: 키보드로 눌렀으면 해석 칸, 이유 단계면 첫 이유 단추 (탭으로 누른 휴대폰에서 해석 칸에 주면 키보드가 올라와 문장을 가린다)
function nFocus(kb) { const el = (kb && document.getElementById('nTr')) || document.getElementById('nwhy-0'); if (el && !el.disabled) el.focus({ preventScroll: true }); }
function nAdvance() { N.at = Date.now(); if (N.i + 1 < N.items.length) { N.i++; nReset(); } else { N.step = 'end'; N.more = null; N.busy = ''; N.askBusy = false; } render(); nTop(); }
// 단어 누르기: 표시하고 단어장에 넣는다 (다시 누르면 표시만 지운다. 단어장에서는 단어장 화면에서 지운다)
async function nWord(si, wi) {
  const it = nItem(), s = nSentOf(it, si), w = nToks(s.text)[wi], key = si + ':' + wi;
  if (N.unk.has(key)) { N.unk.delete(key); return nRender(); }
  N.unk.add(key); nRender();
  const cur = N, who = me(), src = nSrc(it); let g = nGloss(s.words || [], w);  // 사전을 기다리는 사이 처음으로 나가 학생이 바뀌어도 누른 학생의 것으로
  if (!g && !GL) { await glLoad(); g = nGloss(s.words || [], w); if (g && nSame(cur, it)) nRender(); }
  const base = g && WB_BASE.test(g.base) ? g.base : nKey(w);
  try { await api('wbAdd', Object.assign(who, { id: cur.id, k: it.x.k, w: w.replace(/^[^A-Za-z]+|[^A-Za-z'’]+$/g, ''), base, ko: g ? g.ko : '', sent: s.text, src })); }
  catch (e) { if (!nSame(cur, it)) return; N.unk.delete(key); (N.more && N.more.si === si ? N.more : N).msg = e.message; nRender(); nSay(e.message); }
}
const nSrc = it => (isTpo(it.x.t) ? tpoName(it.x.t) : `TEST ${it.x.t != null ? it.x.t : (S.review && S.review.r.testId || '')}`) + ` ${it.w ? '빈칸 ' : ''}${it.x.n}번`;
const NR = { w: 'reasonsW', b: 'reasonsB', l: 'reasonsL', e: 'reasonsE', sl: 'reasonsS', si: 'reasonsI' };
const nReasons = () => { const it = nItem(); return !it ? N.reasons : it.x.ok && !it.sp ? N.reasonsOk : N[NR[it.x.kind] || 'reasons']; };
// 직접 쓴 이유 (「직접 쓰기」를 켰을 때만). 서버는 틀린 이유 칸 끝에 「직접: 글」로 남긴다
const nOwnText = () => (N.ownOn ? String(N.own || '').replace(/\s+/g, ' ').trim().slice(0, 100) : '');
const nCanSave = () => !!(nItem().x.ok || N.why.size || nOwnText());  // 맞은 문제는 이유 없이도 저장
// 서버에 남은 것을 이 노트의 past에도 덧붙인다 (처음부터 다시 할 때 「지난번에 남긴 것」에 보이게). v: 그때 문제를 시작한 차례
function nLog(it, v, row) { N.past.push(Object.assign({ t: Date.now(), k: it.x.k, save: false, v }, row)); }

/* ---------- 딕테이션 채점 ----------
   딕테이션 사이트 서버와 같은 규칙 (dev/dict_check.js가 견준다): 대소문자·문장 부호는 보지 않고, 숫자는 글자로 써도 맞다. 빈칸 안에서는 순서대로 맞은 단어만 센다 */
const DT_NUM = { mister: 'mr', thirty: '30', forty: '40', fifty: '50', sixty: '60', seventy: '70', eighty: '80', ninety: '90' };
'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ').forEach((w, i) => { DT_NUM[w] = String(i); });
const dtNorm = s => s.toLowerCase().replace(/[’‘`]/g, "'").replace(/one hundred|a hundred/g, '100').replace(/[—–-]/g, ' ').replace(/[^a-z0-9'\s]/g, '').split(/\s+/)
  .map(w => w.replace(/^'+|'+$/g, '')).filter(w => w && w !== 'dollars' && w !== 'dollar').map(w => DT_NUM[w] || w);
// 정답 단어 a마다, 쓴 단어 b와 순서대로 맞았는지 (가장 많이 맞게)
function dtHits(a, b) {
  const n = a.length, m = b.length, d = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0)), hit = new Array(n).fill(false);
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) d[i][j] = a[i] === b[j] ? d[i + 1][j + 1] + 1 : Math.max(d[i + 1][j], d[i][j + 1]);
  for (let i = 0, j = 0; i < n && j < m;) { if (a[i] === b[j]) { hit[i] = true; i++; j++; } else if (d[i + 1][j] >= d[i][j + 1]) i++; else j++; }
  return hit;
}
// 문장 q.t를 글자 { x }와 빈칸 { b }으로 나눈다 (q.b: 빈칸 글자들, 나오는 순서)
function dtPieces(q) {
  const out = []; let at = 0;
  q.b.forEach(b => { const k = q.t.indexOf(b, at); if (k < 0) return; if (k > at) out.push({ x: q.t.slice(at, k) }); out.push({ b }); at = k + b.length; });
  if (at < q.t.length) out.push({ x: q.t.slice(at) });
  return out;
}
// v: 빈칸마다 쓴 글. h 맞은 단어 수, t 빈칸 단어 수, miss 놓친 단어, bl 빈칸마다 [단어, 맞았나]
function dtGrade(q, v) {
  const out = { h: 0, t: 0, miss: [], bl: [] };
  dtPieces(q).filter(p => p.b).forEach((p, j) => {
    const ws = p.b.split(/\s+/).filter(Boolean), tok = [], own = [];
    ws.forEach((w, k) => dtNorm(w).forEach(t => { tok.push(t); own.push(k); }));
    const hit = dtHits(tok, dtNorm(String(v[j] || ''))), bad = new Set(own.filter((k, i) => !hit[i]));
    out.h += hit.filter(Boolean).length; out.t += tok.length; out.bl.push(ws.map((w, k) => [w, !bad.has(k)]));
    bad.forEach(k => out.miss.push(ws[k].replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, '')));
  });
  return out;
}

/* ---------- 딕테이션 화면 ----------
   풀 모의고사 리스닝 오답 노트에서, 그 문항의 지문을 한 문장씩 듣고 빈칸을 채운다 (안 해도 된다). 문장과 음성은 서버 noteDict가 지문 하나씩 준다.
   N.dict: 딕테이션이 있는 모듈, N.dt: 지문("모듈:첫 문항")마다 { i 확인한 문장 수, n 문장 수, h·t 맞은·전체 단어, ms 놓친 단어, sv 저장한 문장 수, v 쓰던 칸 }, N.dk: 지금 하는 지문, N.dsh: 방금 확인한 문장 */
const DT = { key: '', items: null, err: '', au: null, at: -1, url: '', tap: 0 };
// 「확인」과 「다음 문장」은 같은 자리에 있다. 연달아 두 번 눌러 빈칸인 채로 확인되지 않게, 0.4초 안에 또 누른 것은 버린다
const dtTwice = () => { const t = Date.now(), q = t - DT.tap < 400; if (!q) DT.tap = t; return q; };
function nDictKey(it) {
  if (!it.l || !N.dict.includes(it.x.mi)) return '';
  const m = S.review.content.test.modules[it.x.mi], p = m && m.items.find(y => y.questions.some(q => String(q.n) === String(it.x.n)));
  return p ? it.x.mi + ':' + p.from : '';
}
const nDictSum = d => `빈칸 단어 ${d.t}개 중 ${d.h}개 맞았어요 (${Math.round(100 * d.h / d.t)}%)`;
const nDictSaved = d => (d.busy ? '<p class="note" style="margin:0">저장하는 중…</p>' : d.sv >= d.i ? '<p class="note" style="margin:0">저장했어요. 선생님도 볼 수 있어요.</p>'
  : `${d.err ? `<div class="banner bad">${esc(d.err)}</div>` : ''}<div><button class="btn primary" data-act="nDictS">${d.err ? '다시 저장하기' : '저장하기'}</button></div>`);
// 오답 노트 문항 아래의 딕테이션 칸
function nDictBar(it) {
  const pk = nDictKey(it); if (!pk) return '';
  const d = N.dt[pk], on = d && d.i, one = it.x.type === 'response';
  return `<div class="sheet stack"><div class="eyebrow">딕테이션 <span class="note" style="text-transform:none;letter-spacing:0">· ${one ? '이 문장을' : '이 지문을 한 문장씩'} 듣고 빈칸을 채워요. 안 해도 돼요</span></div>
    ${on ? `<p style="margin:0">${d.n}문장 중 ${d.i}문장 · ${nDictSum(d)}</p>${nDictSaved(d)}` : ''}
    <div><button class="btn" id="nDictB" data-act="nDict"${N.busy ? ' disabled' : ''}>${!on ? '딕테이션 하기' : d.i < d.n ? '이어서 하기' : '처음부터 다시 하기'}</button></div></div>`;
}
// 저장하지 못한 딕테이션 (저장이 끊긴 채 다른 문제로 넘어갔거나 하다가 창이 닫혔다): 어느 문제에서든, 끝 화면에서도 다시 저장하게. but: 지금 보이는 칸의 지문
const nDictLeft = but => Object.entries(N.dt).filter(([pk, d]) => pk !== but && !d.busy && d.sv < d.i)
  .map(([pk, d]) => `<div class="banner bad stack"><div>딕테이션 결과가 아직 저장되지 않았어요 (${d.n}문장 중 ${d.i}문장).${d.err ? ' ' + esc(d.err) : ''}</div><div><button class="btn" data-act="nDictS" data-pk="${esc(pk)}">다시 저장하기</button></div></div>`).join('');
function viewDict() {
  const d = N.dt[N.dk], sh = N.dsh, k = sh ? sh.k : d.i, q = DT.items && DT.items[k], fin = d.n && d.i >= d.n;
  const head = `<div class="qhead"><h2>딕테이션${d.n ? ` <span class="num">${k + 1}/${d.n}</span>` : ''}</h2><span class="spacer"></span><button class="btn" data-act="nDictX">${fin ? '오답 노트로' : '그만하기'}</button></div>`;
  if (!q) return `<div class="stack" style="max-width:760px">${head}<div class="sheet stack">${DT.err ? `<div class="banner bad">${esc(DT.err)}</div><div><button class="btn primary" data-act="nDict">다시 시도</button></div>` : '문장과 음성을 불러오는 중…'}</div></div>`;
  let j = 0;
  const line = dtPieces(q).map(p => { if (p.x) return esc(p.x); const n = j++;
    return sh ? sh.g.bl[n].map(([w, ok]) => `<mark class="${ok ? 'nbw' : 'nfx'}">${esc(w)}</mark>`).join(' ')
      : `<input type="text" class="ndin" id="nd-${n}" data-nd="${n}" value="${esc(d.v[n] || '')}" size="${Math.max(6, p.b.length + 2)}" aria-label="빈칸 ${n + 1}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="${n + 1 < q.b.length ? 'next' : 'done'}">`; }).join('');
  const res = !sh ? '' : sh.g.h === sh.g.t ? '<p class="wqres ngood">맞았어요</p>' : `<p class="wqres">단어 ${sh.g.t}개 중 ${sh.g.h}개 맞았어요 <span class="note">· 내가 쓴 것: ${q.b.map((b, n) => esc((sh.v[n] || '').trim()) || '(빈칸)').join(' / ')}</span></p>`;
  return `<div class="stack" style="max-width:760px">${head}<div class="sheet stack"><p class="nsent ndline">${line}</p>${res}
      <div class="toolbar"><button class="btn" id="ndPlay" data-act="nDictP">▶ ${sh ? '다시 듣기' : '듣기'}</button><span class="spacer"></span>${!sh ? '<button class="btn primary" id="ndMain" data-act="nDictOk">확인</button>' : fin ? '' : '<button class="btn primary" id="ndMain" data-act="nDictN">다음 문장</button>'}</div></div>
    ${fin ? `<div class="sheet stack"><h3 id="ndEnd" tabindex="-1">다 했어요</h3><p style="margin:0">${nDictSum(d)}</p>${d.ms.length ? `<p class="note" style="margin:0">놓친 단어: ${esc(d.ms.join(', '))}</p>` : ''}${nDictSaved(d)}<div><button class="btn${d.sv >= d.i ? ' primary' : ''}" data-act="nDictX">오답 노트로 돌아가기</button></div></div>`
      : `<p class="note" id="ndMsg" style="margin:0">${sh || d.i ? `지금까지 ${d.t ? nDictSum(d) : ''}` : '몇 번이든 다시 들을 수 있어요. 대문자와 문장 부호는 보지 않아요.'}</p>`}</div>`;
}
async function nDictGo() {
  const it = nItem(), pk = nDictKey(it); if (!pk || N.busy) return;  // 틀린 이유를 저장하는 중이면 끝나고 다음 문제로 넘어간다
  const cur = N, key = N.id + '|' + pk, fresh = n => ({ k: it.x.k, i: 0, n, h: 0, t: 0, ms: [], sv: 0, v: [] });
  if (!N.dt[pk] || (N.dt[pk].n && N.dt[pk].i >= N.dt[pk].n)) N.dt[pk] = fresh(0);
  N.dk = pk; N.dsh = null; DT.at = -1; DT.err = ''; if (DT.key !== key) { DT.key = key; DT.items = null; }
  render(); window.scrollTo(0, 0);
  if (!DT.items) {
    try { const j = await api('noteDict', Object.assign(me(), { id: N.id, k: it.x.k })); if (DT.key !== key) return; DT.items = j.items; } catch (e) { if (DT.key !== key) return; DT.err = e.message; }
  }
  if (N !== cur || N.dk !== pk) return;
  if (DT.items && N.dt[pk].n !== DT.items.length) N.dt[pk] = fresh(DT.items.length);  // 처음이거나, 하던 사이에 문장이 바뀌었다
  if (S.screen === 'note') { nRender(); const b = document.getElementById('ndPlay'); if (b) b.focus({ preventScroll: true }); }
}
// 지금 문장을 처음부터 들려준다. 누른 자리에서 바로 부른다 (아이폰은 누른 뒤에만 소리가 난다)
function nDictPlay() {
  const k = N.dsh ? N.dsh.k : N.dt[N.dk].i, q = DT.items && DT.items[k]; if (!q) return;
  const au = DT.au || (DT.au = new Audio());
  if (DT.at !== k) { if (DT.url) URL.revokeObjectURL(DT.url); DT.url = URL.createObjectURL(new Blob([b64bytes(q.a)], { type: 'audio/mp4' })); au.src = DT.url; DT.at = k; }
  au.currentTime = 0; au.play().catch(() => {});
  const el = [...document.querySelectorAll('.ndin')].find(x => !x.value); if (el) el.focus({ preventScroll: true });  // 들으면서 바로 쓰게
}
function nDictCheck() {
  const d = N.dt[N.dk], q = DT.items && DT.items[d.i]; if (!q || N.dsh || dtTwice()) return;
  const ko = d.v.findIndex(x => /[ㄱ-ㅎㅏ-ㅣ가-힣]/.test(x || ''));
  if (ko >= 0) { const m = document.getElementById('ndMsg'); m.textContent = '영어 알파벳으로 써 주세요 (한/영 키)'; m.className = 'nbad'; nSay(m.textContent); document.getElementById('nd-' + ko).focus({ preventScroll: true }); return; }
  const g = dtGrade(q, d.v);
  N.dsh = { k: d.i, g, v: d.v }; d.h += g.h; d.t += g.t; d.ms = d.ms.concat(g.miss); d.i++; d.v = [];
  if (d.i >= d.n) nDictSave(); else render();
  nSay(g.h === g.t ? '맞았어요' : `단어 ${g.t}개 중 ${g.h}개 맞았어요. ${q.t}`);
  const b = document.getElementById('ndMain') || document.getElementById('ndEnd'); if (b) b.focus({ preventScroll: true });
}
async function nDictSave(pk = N.dk || nDictKey(nItem())) {
  const cur = N, d = N.dt[pk], v0 = N.visit, at = d.i, who = me(); if (d.sv >= at) return;
  if (d.busy) return nRender();  // 그만하기로 저장하는 중에 끝까지 했다: 그 저장이 끝나면 아래에서 마저 저장한다
  d.busy = true; d.err = ''; nRender();
  try {
    await api('noteDictSave', Object.assign({}, who, { id: cur.id, k: d.k, done: at, all: d.n, hit: d.h, total: d.t, miss: d.ms.join(', '), period: S.period }));
    d.sv = at;
    const n = N && N.id === cur.id ? N : cur, e = n.dt[pk], it = cur.items.find(x => x.x.k === d.k);
    if (e && e.i >= at && e.sv < at) e.sv = at;  // 그사이 노트를 닫았다 다시 열었다: 같은 줄을 또 저장하지 않게
    if (nWho(who)) nDictKeep(n);
    if (N === cur && it) nLog(it, v0, { step: '딕테이션', sent: `${d.n}문장 중 ${at}문장`, tr: d.ms.join(', '), fb: `빈칸 단어 ${d.t}개 중 ${d.h}개 맞음` });
  } catch (e) { d.err = e.message; }
  d.busy = false; if (N !== cur) return;
  if (!d.err && N.dt[pk] === d && d.i >= d.n && d.sv < d.i) nDictSave(pk);
  else if (S.screen === 'note') nRender();
}
// 그만하기: 한 데까지 저장하고 오답 노트로. 이어서 할 수 있다
function nDictX() {
  const d = N.dt[N.dk]; N.dk = null; N.dsh = null; render();
  if (d.i > d.sv) nDictSave();
  const b = document.getElementById('nDictB'); if (b) { b.scrollIntoView({ block: 'center' }); b.focus({ preventScroll: true }); }
}
// 딕테이션은 오답 노트에 쓰던 것(':nd')과 따로 둔다: 오답 노트를 끝내도 하던 지문과 저장하지 못한 결과가 남게
function nDictKeep(n) { const all = nDrafts(':ndt'), dt = nDictBack(n.dt); if (Object.keys(dt).length) { all[n.id] = { name: S.name, cls: S.cls, at: Date.now(), dt }; lsSet(':ndt', all); } }
const nDictBack = o => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k, d]) => d && [d.i, d.n, d.h, d.t, d.sv].every(Number.isInteger) && Array.isArray(d.ms) && Array.isArray(d.v)).map(([k, d]) => [k, { k: String(d.k || ''), i: d.i, n: d.n, h: d.h, t: d.t, sv: d.sv, ms: d.ms.map(String), v: Array.from(d.v, x => (x == null ? '' : String(x))) }]));

/* ---------- 이 기기에 남기기 ----------
   저장하기 전에 쓰던 것(문제 위치, 단계, 고른 문장, 해석, 틀린 이유, 메모, 이 노트에서 해석한 것)을 기록마다 localStorage(':nd')에 둔다.
   화면을 그릴 때마다·글자를 칠 때마다 쓴다. 다시 열면(뒤로 가기·새로 고침·휴대폰이 창을 다시 불러와도) 그대로. 같은 반·이름일 때만, 일주일까지.
   오답 노트를 보던 중이었다는 표시는 이 탭에만(sessionStorage) 둔다: 새로 고침·탭 복원에는 남아 저절로 다시 열고(nBoot),
   새 탭·새 방문에는 없어서 같은 기기를 쓰는 다음 학생이 앞 학생으로 저절로 들어가지 않는다 */
const nNorm2 = s => String(s == null ? '' : s).trim().replace(/\s+/g, ' ').toLowerCase();  // 서버 norm_과 같게
const nWho = d => !!d && nNorm2(d.name) === nNorm2(S.name) && nNorm2(d.cls) === nNorm2(S.cls) && !!nNorm2(S.name);
const nOpenGet = () => { try { return JSON.parse(sessionStorage.getItem(LS + ':no')); } catch (e) { return null; } };  // LS는 index.html에 (이 파일이 먼저 읽혀서 부를 때 쓴다)
const nOpenSet = v => { try { v ? sessionStorage.setItem(LS + ':no', JSON.stringify(v)) : sessionStorage.removeItem(LS + ':no'); } catch (e) {} };
const nHash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 + s.charCodeAt(i)) | 0; return String(h); };
const nSentSig = it => nHash(nSents(it).map(x => x.text).join('\n'));  // 그사이 묶기를 바꿔 문장 나눔이 달라졌으면 남은 것을 쓰지 않는다
// 지금 학생의 일주일 안 것만 (다른 학생 것·오래된 것은 쓸 때 지운다)
function nDrafts(key = ':nd') {
  const all = lsGet(key), out = {};
  if (all && typeof all === 'object') Object.keys(all).forEach(id => { const d = all[id]; if (d && typeof d === 'object' && nWho(d) && Date.now() - (d.at || 0) < 7 * 864e5) out[id] = d; });
  return out;
}
function nStore() {
  if (DT.au && !(S.screen === 'note' && N && N.dk)) DT.au.pause();  // 딕테이션 화면에서 나가면 소리도 멈춘다
  if (!N || N.status !== 'ok') return;  // 여는 중에는 남은 것을 덮지 않는다
  try {  // 화면 그리기(render)마다 부르니 여기서 난 오류가 화면을 막지 않게
    nOpenSet(S.screen === 'note' || S.screen === 'wb' ? { id: N.id, all: N.all, name: S.name, cls: S.cls } : null);
    nDictKeep(N);
    const all = nDrafts(), k = nItem().x.k;
    if (N.step === 'end') { if (!all[N.id] || N.items.some(it => it.x.k === all[N.id].k)) delete all[N.id]; }  // 틀린 문제만 연 끝 화면: 맞은 문제에서 쓰던 것은 남긴다
    else all[N.id] = { name: S.name, cls: S.cls, at: Date.now(), k, sh: nSentSig(nItem()), step: N.step, pick: N.pick, cur: N.cur, todo: N.todo,
      tr: N.tr, g: N.g && N.g.verdict ? N.g : null, why: [...N.why], own: N.own, ownOn: N.ownOn, memo: N.memo, ask: N.ask, mine: N.mine, done: N.done, fin: [...N.fin],  // 채점이 안 된 것(gErr·새로 고침에 끊긴 채점)은 남기지 않는다
      more: N.more ? { si: N.more.si, tr: N.more.tr } : null, ns: N.past.filter(p => p.save).length + (N.nsx || 0), pv: N.past.filter(p => p.k === k && p.v === N.visit).length };
    lsSet(':nd', all);
  } catch (e) {}
}
function nClose() { nOpenSet(null); }  // 오답 노트에서 나갔다 (새로 고쳐도 다시 열지 않는다)
// 남은 것이 지금 연 노트 것이고, 그 뒤로 (다른 기기 등에서) 더 저장한 것이 없을 때만 쓴다 (저장한 줄 수로 비교해 기기 시계와 상관없이)
function nDraftFor(id, past) {
  const d = nDrafts()[id];
  return d && typeof d.k === 'string' && past.filter(p => p.save).length <= (d.ns || 0) ? d : null;
}
// 남은 것으로 그 문제·단계를 다시 채운다. 값이 이상하면 쓰지 않는다 (false: 서버 쪽 이어 하기대로)
function nRestore(d) {
  const i = d ? N.items.findIndex(it => it.x.k === d.k) : -1; if (i < 0) return false;
  const it = N.items[i], n = nSents(it).length, ok = v => Number.isInteger(v) && v >= 0 && v < n;
  const okG = g => (g && typeof g === 'object' && (g.verdict === '' || NV[g.verdict]) ? { verdict: g.verdict, feedback: String(g.feedback || '') } : null);
  const tr = d.step === 'tr1' || d.step === 'tr2';
  if (d.sh !== nSentSig(it) || !(it.e ? ['fix', 'why'] : nPlain(it) ? ['why'] : it.w ? ['tr1', 'why'] : ['pick', 'tr1', 'tr2', 'why']).includes(d.step) || (d.pick != null && !ok(d.pick)) || (tr && !ok(d.cur)) || !Array.isArray(d.todo) || !d.todo.every(ok)) return false;
  const at = {}; N.items.forEach(x => { at[x.x.k] = 1; });
  N.i = i; nReset();
  const done = {}; Object.keys(d.done && typeof d.done === 'object' ? d.done : {}).forEach(k => { const v = d.done[k]; if (v && typeof v.tr === 'string') done[k] = { tr: v.tr, g: okG(v.g) }; });
  const fin = new Set((Array.isArray(d.fin) ? d.fin : []).filter(k => at[k]));
  Object.assign(N, { step: d.step, pick: d.pick == null ? null : d.pick, cur: ok(d.cur) ? d.cur : null, todo: d.todo.slice(), tr: String(d.tr || '').slice(0, nTrMax(it)), g: okG(d.g),
    why: new Set((Array.isArray(d.why) ? d.why : []).filter(w => nReasons().includes(w))), own: String(d.own || '').slice(0, 100), ownOn: !!d.ownOn, memo: String(d.memo || '').slice(0, 300), ask: String(d.ask || '').slice(0, 300),
    mine: (Array.isArray(d.mine) ? d.mine : []).filter(m => m && ok(m.si) && typeof m.tr === 'string').map(m => ({ si: m.si, tr: m.tr.slice(0, 800), g: okG(m.g) })),
    done: Object.assign(N.done, done), fin, saved: fin.size, from: i });
  if (it.w && N.step === 'tr1') N.cur = nBlank(it).si;  // 빈칸 문항은 칸이 든 문장에서만
  const mo = d.more;  // 지문에서 눌러 쓰던 다른 문장
  if (mo && (ok(mo.si) || nOuts(it).includes(mo.si)) && mo.si !== N.cur && typeof mo.tr === 'string' && N.step !== 'pick') { const dn = N.done[nDoneKey(it, mo.si)]; N.more = N.moreBy[mo.si] = { si: mo.si, tr: mo.tr.slice(0, 800), g: dn && dn.tr === mo.tr ? dn.g : null, gErr: false, busy: false, msg: '' }; }
  const pv = Math.max(0, d.pv | 0);  // 이 문제에서 새로 고치기 전에 채점·저장한 줄은 「지난번에 남긴 것」이 아니라 이번 것 (서버 쪽 마지막 pv줄)
  if (pv) N.past.filter(p => p.k === d.k).slice(-pv).forEach(p => { p.v = N.visit; });
  return true;
}
// 다시 보기로 (단추·휴대폰 뒤로 가기). pop: 뒤로 가기로 왔으면 기록(history)은 이미 빠졌다
let N_POP = false;  // 우리가 부른 history.back()이 아직 오지 않았다
// 새로 고치거나 탭을 되살리면 기록의 표시(nb·wq)는 남지만 그 기록은 앞 문서 것이다: 지우고, 이 문서가 다시 쌓는다
if (history.state && (history.state.nb || history.state.wq)) history.replaceState(null, '');
function nPop() { if (history.state && history.state.nb) { N_POP = true; history.back(); } }
function nLeave(pop) {
  nClose(); N = null; S.screen = S.review ? 'review' : 'home'; render();
  if (!pop) nPop();
}
window.addEventListener('popstate', () => {
  if (N_POP) { N_POP = false; if (S.screen === 'note' && N) history.pushState({ nb: 1 }, ''); else if (S.screen === 'wb' && WB.mode) history.pushState({ wq: 1 }, ''); return; }  // 그사이 오답 노트·외우기·시험을 또 열었으면 닫지 않고 기록을 다시 쌓는다
  if (S.screen === 'wb' && WB.mode) { WB.mode = null; WB.Q = null; render(); window.scrollTo(0, 0); }  // 외우기·시험: 뒤로 가면 단어장 목록으로
  else if (S.screen === 'wb' && wbCanBack() && !(history.state && history.state.wq)) { S.screen = 'note'; render(); history.pushState({ nb: 1 }, ''); }  // 오답 노트에서 연 단어장: 뒤로 가면 오답 노트로
  else if (S.screen === 'note' && N && N.dk) { nDictX(); history.pushState({ nb: 1 }, ''); }  // 딕테이션: 뒤로 가면 오답 노트로
  else if (S.screen === 'note' && N) nLeave(true);
});
// 새로 고친 뒤: 이 탭에서 오답 노트를 보던 중이었거나 새 버전으로 새로 고쳤으면(':boot') 입장하고 그 화면을 다시 연다.
// 표시는 한 번 쓰고 지운다 (정말 다시 열리면 nStore가 다시 남긴다. 그 기록이 닫혔거나 못 열면 다음에는 그냥 첫 화면)
async function nBoot() {
  const b = lsGet(':boot'), o = nOpenGet(); lsSet(':boot', null); nOpenSet(null);
  const fresh = b && nWho(b) && Date.now() - (b.at || 0) < 120e3, note = !!(o && o.id && nWho(o));
  if ((!fresh && !note) || S.exam || S.screen !== 'home' || S.entered || !S.code.trim()) return;
  await enter(); if (!S.entered || S.screen !== 'home') return;
  const id = note ? o.id : b.review; if (!id) return;
  await openReview(id, 'home');
  if (note && S.screen === 'review' && S.review && S.review.id === id && S.review.status === 'ok') noteStart(!!o.all);
}
// 오래 켜 둔 화면: 그사이 사이트를 새로 올렸으면 (index.html의 스크립트가 다르면) 새로 고친다. 시험 중·창이 떠 있을 때·채점이나 저장을 기다리는 중·다른 문장을 쓰는 중에는 하지 않는다.
// 새로 고쳤는데도 같은 차이가 남으면(캐시) 다시 하지 않는다 (':fresh'). 한 번 확인하면 1분은 쉰다
let FRESH_AT = 0;
const nSig = scripts => nHash([...scripts].map(x => x.getAttribute('src') || x.textContent).join('\n'));
const freshOk = () => S.entered && !S.exam && !S.modal && ['home', 'review', 'note', 'wb'].includes(S.screen) && !(N && (N.busy || N.more || N.askBusy || N.dk)) && !WB.mode && !(WB.edit && S.screen === 'wb');
async function freshCheck() {
  if (!freshOk() || Date.now() - FRESH_AT < 60e3) return;
  FRESH_AT = Date.now();
  let want;
  try { const r = await fetch(location.pathname + '?fresh=' + Date.now(), { cache: 'no-store' }); if (!r.ok) return; want = nSig(new DOMParser().parseFromString(await r.text(), 'text/html').scripts); } catch (e) { return; }
  if (want === nSig(document.scripts) || lsGet(':fresh') === want || !freshOk()) return;
  lsSet(':fresh', want);
  lsSet(':boot', { name: S.name, cls: S.cls, review: S.screen === 'review' && S.review ? S.review.id : null, at: Date.now() });
  nStore();  // 오답 노트·단어장이면 쓰던 것과 다시 열 표시를 남긴다
  location.reload();
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') freshCheck(); });

/* ---------- 단어장 ---------- */
const wbFill = list => list.map(x => (x.ko ? x : Object.assign(x, { ko: (glOf(x.base) || { ko: '' }).ko })));  // 뜻 없이 들어간 단어(예전 것도)는 사전 뜻으로
const wbCanBack = () => !!(N && N.status === 'ok' && S.review);  // 하던 오답 노트로 돌아갈 수 있나
// mode('card' | 'quiz')를 주면 목록을 받은 뒤 바로 외우기·시험을 시작한다
async function wbOpen(mode) {
  if (mode) WB.only = false;  // 「단어」 탭의 단추는 늘 전체 단어로 (전에 별표만 보던 것이 남아 있지 않게)
  S.screen = 'wb'; WB.list = null; WB.edit = null; WB.err = ''; WB.mode = null; WB.Q = null; WB.shown.clear(); render(); window.scrollTo(0, 0);  // 앞 학생의 목록이 잠깐이라도 보이지 않게 비우고 받는다
  const v = ++WB.v; WB.gone.clear();
  try { const [j] = await Promise.all([api('wbList', me()), glLoad()]); if (v !== WB.v) return; WB.list = wbFill(j.words || []); } catch (e) { if (v !== WB.v) return; WB.err = e.message; }
  if (S.screen !== 'wb') return;
  if (mode && !WB.err) wbGo(mode); else render();
}
const wbGo = (mode, kb) => { const pool = shuffled(wbPool()); wbStart(mode, mode === 'quiz' ? wbQuizable(pool).slice(0, WQ_N) : pool, kb); };
const wbHl = (sent, w) => { const k = nKey(w).replace(/[^a-z]/g, ''); return k ? esc(sent).replace(new RegExp(`\\b(${k}[a-z]*)`, 'i'), '<mark>$1</mark>') : esc(sent); };
// 답 맞추기용: 소문자, 둥근 아포스트로피는 곧게, 글자와 '만 (빈칸·줄표·양끝 '는 따지지 않는다: species' = species)
const wbFold = s => String(s || '').normalize('NFKC').toLowerCase().replace(/[‘’]/g, "'").replace(/[^a-z']/g, '').replace(/^'+|'+$/g, '');
const wbCore = s => wbFold(s).replace(/'s$/, '');  // 소유격도 같은 낱말 (city's = city)
const wbPool = () => (WB.list || []).filter(x => !WB.only || x.star);
// 첫 글자만 두고 나머지 글자는 _ (빈칸·줄표는 그대로)
const wbHint = w => String(w).replace(/^([^A-Za-z]*[A-Za-z])|[A-Za-z]/g, (m, first) => first || '_');
// 시험 문장: 그 단어(넣은 꼴·기본형과 같은 낱말)를 모두 빈칸으로. 문장에서 못 찾으면 null (문장을 보이면 답이 보이거나 엉뚱하다)
// html: 빈칸 문장, mark: 답한 뒤 같은 자리를 칠한 문장. 줄표가 든 단어(time-consuming)는 줄표로 이은 낱말을 한 덩어리로 본다
function wbBlank(x) {
  if (!x.sent) return null;
  const want = new Set([wbCore(x.w), wbCore(x.base)].filter(Boolean)), forms = [], sent = String(x.sent);
  let html = '', mark = '', at = 0;
  sent.replace(/-/.test(x.w + x.base) ? /[A-Za-z'’]+(?:-[A-Za-z'’]+)*/g : /[A-Za-z'’]+/g, (m, i) => {
    if (want.has(wbCore(m))) { const pre = esc(sent.slice(at, i)), [, stem, suf = ''] = m.match(/^(.+?)(['’]s)?$/i); html += pre + `<span class="wqblank">${esc(wbHint(stem) + suf)}</span>`; mark += pre + `<mark>${esc(m)}</mark>`; at = i + m.length; forms.push(wbCore(m)); }
    return m;
  });
  return forms.length ? { html: html + esc(sent.slice(at)), mark: mark + esc(sent.slice(at)), forms } : null;
}
const wbAccept = it => new Set([wbCore(it.x.base), wbCore(it.x.w)].concat(it.b ? it.b.forms : []).filter(Boolean));
const WQ_N = 20;  // shortcut: 시험은 한 번에 무작위 20문제. 개수를 고르고 싶다고 하면 칩으로
const wbQuizable = list => list.map(x => ({ x, b: wbBlank(x) })).filter(it => it.x.ko || it.b);  // 뜻도 빈칸 문장도 없으면 낼 수 없다
function wbStarBtn(x) {
  return `<button class="wbstar" data-act="wbStar" data-base="${esc(x.base)}" aria-pressed="${!!x.star}" aria-label="별표 ${esc(x.base)}"${WB.pend.has(x.base) ? ' disabled' : ''}>${x.star ? '★' : '☆'}</button>`;
}
// 별표 붙이기·떼기: 바로 표시하고 서버에 남긴다 (다시 그리는 것은 부른 쪽이). 못 남기면 되돌린다. 그 단어의 요청이 끝나기 전에는 단추를 잠근다
async function wbStar(x, on) {
  if (!x) return;
  if (WB.pend.has(x.base)) { x.next = on; return; }  // 앞 요청이 끝나면 마지막에 고른 대로 다시 보낸다
  if (!!x.star === on) return;
  x.star = on; WB.pend.add(x.base);  // 앞서 못 남긴 알림은 지우지 않는다 (다음 화면을 열 때 지운다)
  let err = '';
  try { await api('wbStar', Object.assign(me(), { base: x.base, on })); } catch (e) { err = e.message; x.star = !on; }
  WB.pend.delete(x.base);
  const nx = x.next; x.next = undefined;
  if (!(WB.list && WB.list.includes(x))) return;  // 다른 학생(처음으로·반 바꾸기)이나 새 목록: 다시 보내지도 알리지도 않는다
  if (nx !== undefined && nx !== !!x.star && !err) return wbStar(x, nx);
  if (S.screen !== 'wb') return;
  if (err) { WB.err = '별표를 남기지 못했어요. ' + err; nSay(WB.err); }
  const q = WB.Q; if (WB.mode === 'quiz' && q && q.ok == null && q.i < q.items.length) return;  // 다음 문제를 쓰는 중: 다시 그리면 휴대폰 키보드가 내려간다 (알림은 다음에 그릴 때)
  const b = !err && WB.edit && document.querySelector(`[data-act="wbStar"][data-base="${CSS.escape(x.base)}"]`);  // 뜻을 쓰는 중: 별표 단추만 바꾼다 (다시 그리면 한글 조합과 휴대폰 키보드가 끊긴다)
  if (b) b.outerHTML = wbStarBtn(x); else nRender();
}
// 외우기·시험 시작. 휴대폰 뒤로 가기가 단어장 목록으로 오게 기록을 하나 쌓는다
function wbStart(mode, items, kb) {
  if (!items.length) return render();
  WB.err = ''; WB.edit = null; WB.mode = mode;
  WB.Q = mode === 'card' ? { items, i: 0, show: false, dont: 0 } : { items, i: 0, ok: null, given: '', typed: '', right: 0, wrong: [] };
  if (!(history.state && history.state.wq)) history.pushState({ wq: 1 }, '');
  render(); window.scrollTo(0, 0);
  const el = document.getElementById(mode === 'quiz' ? 'wqIn' : 'wbNext'); if (el && (mode === 'quiz' || kb)) el.focus({ preventScroll: true });
}
// 뜻 고치기: 학생이 쓴 뜻을 남긴다. 비우면 처음 뜻으로 (서버가 보일 뜻을 돌려준다)
async function wbKoSave() {
  const e = WB.edit; if (!e || e.busy) return;
  e.busy = true; e.msg = ''; render();
  try {
    const j = await api('wbKo', Object.assign(me(), { base: e.base, ko: e.v }));
    if (WB.edit !== e) return;  // 처음으로·반 바꾸기·새로 열기
    (WB.list || []).filter(x => x.base === e.base).forEach(x => { x.ko = j.ko; x.own = j.own; }); wbFill(WB.list || []); WB.edit = null;
  } catch (err) { if (WB.edit !== e) return; e.busy = false; e.msg = err.message; }
  if (S.screen !== 'wb' || WB.mode) return;
  render(); nSay(WB.edit ? e.msg : '뜻을 고쳤어요');
  const el = WB.edit ? document.getElementById('wbKoIn') : document.querySelector(`[data-act="wbEdit"][data-base="${CSS.escape(e.base)}"]`); if (el) el.focus({ preventScroll: true });
}
function wbStop() {
  WB.mode = null; WB.Q = null; render(); window.scrollTo(0, 0);
  if (history.state && history.state.wq) { N_POP = true; history.back(); }
}
function wbCheck(typed) {
  const q = WB.Q, it = q && q.items[q.i], el = document.getElementById('wqIn');
  if (!it || q.ok != null) return;
  const g = el ? el.value.trim() : '';
  if (typed && !wbCore(g)) {  // 빈 칸으로 「확인」은 하지 않는다 (모르면 「모르겠어요」). 한글로 쳤으면 알려 준다
    const lb = document.querySelector('label[for="wqIn"]'); if (g && lb) { lb.textContent = '영어 알파벳으로 써 주세요 (한/영 키)'; nSay(lb.textContent); }
    if (el) el.focus(); return;
  }
  q.given = typed ? g : ''; q.ok = !!typed && wbAccept(it).has(wbCore(g));
  if (q.ok) q.right++; else { q.wrong.push(it.x); wbStar(it.x, true); }
  render(); nSay(q.ok ? '맞았어요' : `틀렸어요. 정답 ${it.x.base}`);
  const nx = document.getElementById('wqNext'); if (nx) nx.focus({ preventScroll: true });
}
function viewWbCard() {
  const q = WB.Q, x = q.items[q.i], err = WB.err ? `<div class="banner bad">${esc(WB.err)}</div>` : '';
  if (!x) {
    const st = (WB.list || []).filter(y => y.star).length;
    return `<div class="sheet stack" style="max-width:560px"><h2>다 봤어요</h2>
      <p class="note" style="margin:0">${q.items.length}개 중 「몰라요」 ${q.dont}개. 지금 ★ 별표는 ${st}개예요.</p>${err}
      <div class="toolbar">${st ? `<button class="btn primary" data-act="wbGo" data-m="card" data-only="1">★ 별표만 다시 외우기</button>` : ''}<button class="btn${st ? '' : ' primary'}" data-act="wbGo" data-m="quiz" data-only="${WB.only ? 1 : ''}"${wbQuizable(wbPool()).length ? '' : ' disabled'}>시험 보기</button><button class="btn" data-act="wbStop">단어장으로</button></div></div>`;
  }
  return `<div class="stack" style="max-width:560px">
    <div class="qhead"><h2>외우기 <span class="note num">${q.i + 1} / ${q.items.length}</span></h2><span class="spacer"></span><button class="btn" data-act="wbStop">그만하기</button></div>${err}
    <div class="sheet stack">
      <div class="wbw">${wbStarBtn(x)}<b class="wbbig">${esc(x.base)}</b>${x.w && wbFold(x.w) !== wbFold(x.base) ? ` <span class="note">(${esc(x.w)})</span>` : ''}</div>
      ${x.sent ? `<p class="wbsent">${wbHl(x.sent, x.w || x.base)}</p>` : ''}${x.src ? `<span class="note">${esc(x.src)}</span>` : ''}
      ${q.show ? `<p class="wbmean">${x.ko ? esc(x.ko) : '<span class="note">뜻이 없어요. 사전에서 찾아보세요.</span>'}</p>` : ''}
      <div class="toolbar">${q.show ? `<button class="btn" data-act="wbKnow" data-k="">몰라요 ★</button><button class="btn primary" id="wbNext" data-act="wbKnow" data-k="1">알아요</button>`
        : `<button class="btn primary" id="wbNext" data-act="wbShow">뜻 보기</button>`}</div>
    </div></div>`;
}
function viewWbQuiz() {
  const q = WB.Q, it = q.items[q.i], err = WB.err ? `<div class="banner bad">${esc(WB.err)}</div>` : '';
  if (!it) {
    const w = q.wrong;
    return `<div class="stack" style="max-width:560px"><div class="sheet stack"><h2>시험 끝 · <span class="num">${q.right} / ${q.items.length}</span> 맞았어요</h2>
      <p class="note" style="margin:0">${w.length ? `틀린 ${w.length}개에 ★ 별표를 붙였어요.` : '다 맞았어요!'}</p>${err}
      <div class="toolbar">${w.length ? `<button class="btn primary" data-act="wbRe">틀린 단어 다시 시험</button>` : ''}<button class="btn${w.length ? '' : ' primary'}" data-act="wbGo" data-m="quiz" data-only="${WB.only ? 1 : ''}"${wbQuizable(wbPool()).length ? '' : ' disabled'}>새 시험</button><button class="btn" data-act="wbStop">단어장으로</button></div></div>
      ${w.length ? `<ul class="wblist sheet">${w.map(x => `<li class="wbrow"><div class="wbw">${wbStarBtn(x)}<b>${esc(x.base)}</b><span>${x.ko ? esc(x.ko) : ''}</span></div></li>`).join('')}</ul>` : ''}</div>`;
  }
  const x = it.x, done = q.ok != null;
  const sent = `<p class="${it.b ? 'wbsent ' : ''}wqsent" id="wqSent">${it.b ? (done ? it.b.mark : it.b.html) : `<span class="wqblank">${esc(wbHint(x.base))}</span>`}</p>`;
  const res = !done ? '' : q.ok ? `<p class="wqres ngood">맞았어요</p>`
    : `<p class="wqres">${q.given ? `내 답 <span class="nbad">${esc(q.given)}</span> → ` : ''}정답 <b class="ngood">${esc(x.base)}</b>${x.w && wbFold(x.w) !== wbFold(x.base) ? ` <span class="note">(문장에서는 ${esc(x.w)})</span>` : ''} <span class="note">· ★ 별표를 붙였어요</span></p>`;
  return `<div class="stack" style="max-width:560px">
    <div class="qhead"><h2>시험 <span class="note num">${q.i + 1} / ${q.items.length}</span></h2><span class="spacer"></span><button class="btn" data-act="wbStop">그만하기</button></div>${err}
    <div class="sheet stack">
      ${x.ko ? `<p class="wbmean" id="wqKo">${esc(x.ko)}</p>` : '<p class="note" style="margin:0" id="wqKo">뜻이 없는 단어예요. 문장을 보고 써 보세요.</p>'}${sent}
      <label class="note" for="wqIn">빈칸에 들어갈 영어 단어를 쓰세요</label>
      <input class="vin" id="wqIn" aria-describedby="wqKo wqSent" value="${esc(done ? q.given : q.typed)}"${done ? ' disabled' : ''} autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done">
      ${res}
      <div class="toolbar">${done ? `<button class="btn primary" id="wqNext" data-act="wbNextQ">${q.i + 1 < q.items.length ? '다음' : '결과 보기'}</button>`
        : `<button class="btn" data-act="wbCheck" data-k="">모르겠어요</button><button class="btn primary" data-act="wbCheck" data-k="1">확인</button>`}</div>
    </div></div>`;
}
function viewWb() {
  if (WB.mode === 'card' && WB.Q) return viewWbCard();
  if (WB.mode === 'quiz' && WB.Q) return viewWbQuiz();
  const back = `<button class="btn" data-act="wbBack">${wbCanBack() ? '오답 노트로' : '처음으로'}</button>`;
  if (!WB.list && !WB.err) return `<div class="sheet stack" style="max-width:520px"><h2>단어장을 불러오는 중…</h2><div>${back}</div></div>`;
  const all = WB.list || [], list = wbPool(), stars = all.filter(x => x.star).length, quiz = wbQuizable(list).length, saving = !!(WB.edit && WB.edit.busy);  // 뜻을 저장하는 동안 다른 뜻 고치기·외우기·시험은 잠깐 막는다 (고친 뜻이 화면과 시험에 들어가게)
  const rows = list.map(x => { const e = WB.edit && WB.edit.base === x.base ? WB.edit : null, hid = !e && WB.hide && !WB.shown.has(x.base);
    if (e) return `<li class="wbrow"><form class="stack" id="wbKoForm" style="gap:8px"><label class="field"><span><b>${esc(x.base)}</b> 뜻</span><input class="vin" id="wbKoIn" maxlength="120" value="${esc(e.v)}" autocomplete="off"${e.busy ? ' disabled' : ''}></label>
      ${x.own ? '<span class="note">비우고 저장하면 처음 뜻으로 돌아가요.</span>' : ''}${e.msg ? `<div class="banner bad">${esc(e.msg)}</div>` : ''}
      <div class="toolbar"><button class="btn small primary" type="submit"${e.busy ? ' disabled' : ''}>${e.busy ? '저장하는 중…' : '저장'}</button><button class="btn small" type="button" data-act="wbEdit" data-base=""${e.busy ? ' disabled' : ''}>취소</button></div></form>
      ${x.sent ? `<p class="wbsent">${wbHl(x.sent, x.w || x.base)}</p>` : ''}</li>`;
    return `<li class="wbrow"><div class="wbw">${wbStarBtn(x)}<b>${esc(x.base)}</b>${x.w && x.w.toLowerCase() !== x.base ? ` <span class="note">(${esc(x.w)})</span>` : ''}
      <span class="wbko${hid ? ' hid" role="button" tabindex="0" aria-label="뜻 보기' : ''}" data-base="${esc(x.base)}">${x.ko ? esc(x.ko) : '<span class="note">뜻 없음</span>'}</span><span style="margin-left:auto;white-space:nowrap"><button class="link" data-act="wbEdit" data-base="${esc(x.base)}" aria-label="${esc(x.base)} 뜻 고치기"${saving ? ' disabled' : ''}>뜻 고치기</button> <button class="link" data-act="wbDrop" data-base="${esc(x.base)}">지우기</button></span></div>
      ${x.sent ? `<p class="wbsent">${wbHl(x.sent, x.w || x.base)}</p>` : ''}${x.src ? `<span class="note">${esc(x.src)}</span>` : ''}</li>`; }).join('');
  const tools = all.length ? `<div class="toolbar"><span class="toolbar" role="group" aria-label="보일 단어"><button class="dchip" data-act="wbOnly" data-v="" aria-pressed="${!WB.only}">전체 ${all.length}</button><button class="dchip" data-act="wbOnly" data-v="1" aria-pressed="${WB.only}">★ 별표 ${stars}</button></span><span class="spacer"></span>
      <button class="btn" data-act="wbGo" data-m="card" data-only="${WB.only ? 1 : ''}"${list.length && !saving ? '' : ' disabled'}>외우기</button><button class="btn primary" data-act="wbGo" data-m="quiz" data-only="${WB.only ? 1 : ''}"${quiz && !saving ? '' : ' disabled'}>시험 보기</button></div>
    <p class="note" style="margin:0">외우기: 단어를 보고 뜻을 떠올린 뒤 「알아요」·「몰라요」를 눌러요. 시험: 뜻을 보고 영어로 써요 (한 번에 ${WQ_N}문제까지). 「몰라요」·틀린 단어에는 ★이 붙어요. 뜻이 다르면 「뜻 고치기」로 바꿔요.${list.length > quiz ? ` 뜻도 문장도 없는 ${list.length - quiz}개는 시험에서 빠져요.` : ''}</p>` : '';
  const empty = WB.err ? '' : all.length ? `<div class="tablebox"><div class="empty">별표한 단어가 없어요. ☆을 누르거나 외우기에서 「몰라요」를 누르면 ★이 붙어요.</div></div>`
    : `<div class="tablebox"><div class="empty">아직 넣은 단어가 없어요. 오답 노트에서 모르는 단어를 누르면 여기에 모여요.</div></div>`;
  return `<div class="stack"><div class="qhead"><h2>단어장 <span class="note num">${all.length}개</span></h2><span class="spacer"></span>
      <label class="check note"><input type="checkbox" id="wbHide"${WB.hide ? ' checked' : ''}> 뜻 가리기</label>${back}</div>
    ${WB.err ? `<div class="banner bad">${esc(WB.err)}</div>` : ''}${tools}
    ${list.length ? `<ul class="wblist sheet">${rows}</ul>` : empty}</div>`;
}

document.addEventListener('click', ev => {
  const hid = ev.target.closest('.wbko.hid'); if (hid) { WB.shown.add(hid.dataset.base); hid.classList.remove('hid'); ['role', 'tabindex', 'aria-label'].forEach(a => hid.removeAttribute(a)); return; }  // 가린 뜻을 눌러 하나씩 보기 (다시 그려도 본 뜻은 보인 채로)
  const b = ev.target.closest('[data-act]'); if (!b) return;
  const act = b.dataset.act;
  // 처음으로·반 바꾸기: 같은 기기를 다음 학생이 쓸 수 있으니 오답 노트와 단어장을 비운다 (index.html의 같은 단추 처리와 함께 돈다)
  if (act === 'home' || act === 'changeWho') {
    if (N) nClose();
    if (WB.mode && history.state && history.state.wq) { N_POP = true; history.go(N ? -2 : -1); } else if (N) nPop();  // 오답 노트에서 연 단어장이면 그 밑에 오답 노트 기록이 있다
    N = null; WB.list = null; WB.err = ''; WB.v++; WB.mode = null; WB.Q = null; WB.only = false; WB.edit = null; WB.shown.clear();
  }
  else if (act === 'noteStart') noteStart(!!b.dataset.all);
  else if (act === 'nAll' && N && N.step === 'end' && !N.all) noteStart(true, N.items.length);  // 맞은 문제도 같이로 다시 연다: 서버의 이어 하기·이 기기에 남은 것이 맞은 문제까지 맞고, 건너뛴 틀린 문제가 아니라 맞은 문제부터
  else if (act === 'noteBack') nLeave(false);
  else if (!N && /^n[A-Z]/.test(act)) return;
  else if (act === 'nPick') { N.pick = +b.dataset.si; render(); }
  else if (act === 'nGo' && N.pick != null) { N.cur = N.pick; N.step = 'tr1'; N.g = null; N.tr = ''; N.msg = ''; render(); nFocus(ev.detail === 0); nTop(); }
  else if (act === 'nGrade') nGrade();
  else if (act === 'nMore') nMore(nSi(b.dataset.si));
  else if (act === 'nMoreBack') {
    N.more = null; render(); nTop();
    if (ev.detail === 0) { const el = ['nTr', 'nMain', 'nwhy-0'].map(id => document.getElementById(id)).find(e => e && !e.disabled); if (el) el.focus({ preventScroll: true }); }  // 키보드: 본 단계로 (휴대폰 탭이면 키보드가 올라오지 않게 그대로)
  }
  else if (act === 'nGradeX' && N.more && !N.more.busy) nGradeX();
  else if (act === 'nNext') nNext(ev.detail === 0);  // detail 0: 키보드(Enter·Space)로 누름
  else if (act === 'nWord') nWord(nSi(b.dataset.si), +b.dataset.wi);
  else if (act === 'nAsk' && !N.askBusy) nAskGo();
  else if (act === 'nDict') nDictGo();
  else if (act === 'nDictS') nDictSave(b.dataset.pk);
  else if (/^nDict/.test(act) && !N.dk) return;
  else if (act === 'nDictP') nDictPlay();
  else if (act === 'nDictOk') nDictCheck();
  else if (act === 'nDictN') { if (dtTwice()) return; N.dsh = null; render(); window.scrollTo(0, 0); nDictPlay(); }
  else if (act === 'nDictX') nDictX();
  else if (act === 'nWhy' && !N.busy) { const w = nReasons()[+b.dataset.i]; N.memo = (document.getElementById('nMemo') || {}).value || N.memo; N.why[N.why.has(w) ? 'delete' : 'add'](w); render(); }
  else if (act === 'nOwn' && !N.busy) { N.memo = (document.getElementById('nMemo') || {}).value || N.memo; N.ownOn = !N.ownOn; render(); const el = N.ownOn && document.getElementById('nOwn'); if (el) el.focus(); }
  else if (act === 'nSave') nSave();
  else if (act === 'nSkip') { if (!(Date.now() - (N.at || 0) < 600)) nAdvance(); }
  else if (act === 'nFirst' && !N.busy) { Object.assign(N, { i: 0, fin: new Set(), saved: 0, at: Date.now() }); nReset(); render(); nTop(); }  // 이어 하던 노트를 1번부터 새로. 단추는 1번에서 꺼진 채 자리에 남는다 (두 번 눌러도 다른 단추가 눌리지 않게)
  if (act === 'wbOpen') wbOpen(b.dataset.m);
  else if (act === 'wbBack') { S.screen = wbCanBack() ? 'note' : 'home'; render(); }
  else if (S.screen !== 'wb' || !WB.list || !/^wb/.test(act)) return;
  else if (act === 'wbStar') { wbStar(WB.list.find(x => x.base === b.dataset.base), b.getAttribute('aria-pressed') !== 'true'); render(); }
  else if (act === 'wbOnly') { WB.only = !!b.dataset.v; render(); }
  else if (act === 'wbGo') { WB.only = !!b.dataset.only; wbGo(b.dataset.m, ev.detail === 0); }
  else if (act === 'wbEdit') { const x = WB.list.find(y => y.base === b.dataset.base); WB.edit = x ? { base: x.base, v: x.ko } : null; render(); const el = document.getElementById('wbKoIn'); if (el) { el.focus({ preventScroll: true }); el.select(); } }
  else if (act === 'wbStop') wbStop();
  else if (act === 'wbDrop') {
    const base = b.dataset.base, v = ++WB.v; WB.err = ''; WB.gone.add(base);
    WB.list = (WB.list || []).filter(x => x.base !== base); render();
    api('wbDrop', Object.assign(me(), { base })).then(j => { if (v === WB.v && S.screen === 'wb' && !WB.mode) { WB.list = wbFill(j.words.filter(x => !WB.gone.has(x.base))); if (!WB.edit) render(); } },  // 외우기·시험 중이면 그대로 (지운 단어는 이미 뺐다)
      e => { WB.gone.delete(base); if (v === WB.v && S.screen === 'wb') { WB.err = e.message + ' 단어장을 다시 열어 확인해 주세요.'; if (!WB.mode) nRender(); } });
  }
  else if (!WB.Q) return;
  else if (act === 'wbShow' && WB.mode === 'card') { WB.Q.show = true; render(); nSay((WB.Q.items[WB.Q.i] || {}).ko || '뜻이 없어요'); if (ev.detail === 0) { const el = document.getElementById('wbNext'); if (el) el.focus({ preventScroll: true }); } }
  else if (act === 'wbKnow' && WB.mode === 'card' && WB.Q.show) {
    const q = WB.Q, x = q.items[q.i]; if (!x) return;
    if (b.dataset.k) wbStar(x, false); else { q.dont++; wbStar(x, true); }  // 알아요: 별표를 뗀다 · 몰라요: 붙인다
    q.i++; q.show = false; render();
    if (ev.detail === 0) { const el = document.getElementById('wbNext') || document.querySelector('[data-act="wbGo"]'); if (el) el.focus({ preventScroll: true }); }
  }
  else if (act === 'wbCheck' && WB.mode === 'quiz') wbCheck(!!b.dataset.k);
  else if (act === 'wbNextQ' && WB.mode === 'quiz' && WB.Q.ok != null) {
    const q = WB.Q; q.i++; q.ok = null; q.given = ''; q.typed = ''; render();
    const el = document.getElementById('wqIn') || document.querySelector('[data-act="wbRe"], [data-act="wbGo"]'); if (el) el.focus({ preventScroll: true });
  }
  else if (act === 'wbRe' && WB.mode === 'quiz') wbStart('quiz', wbQuizable(shuffled(WB.Q.wrong)), ev.detail === 0);
});
document.addEventListener('submit', ev => { if (ev.target.id === 'wbKoForm') { ev.preventDefault(); wbKoSave(); } });
document.addEventListener('keydown', ev => {
  const t = ev.target;
  if ((ev.key === 'Enter' || ev.key === ' ') && t.matches && t.matches('span[role="button"]')) { ev.preventDefault(); t.click(); }
  else if (ev.key === 'Enter' && t.id === 'wqIn' && !ev.isComposing) { ev.preventDefault(); wbCheck(true); }  // 시험: Enter로 확인 (한글 입력 조합 중의 Enter는 빼고)
  else if (ev.key === 'Enter' && t.classList && t.classList.contains('ndin') && !ev.isComposing) { ev.preventDefault(); const nx = document.getElementById('nd-' + (+t.dataset.nd + 1)); if (nx) nx.focus(); else nDictCheck(); }  // 딕테이션: 다음 빈칸으로, 마지막 칸이면 확인
});
document.addEventListener('change', ev => { if (ev.target.id === 'wbHide') { WB.hide = ev.target.checked; WB.shown.clear(); render(); } });
document.addEventListener('input', ev => {
  if (ev.target.id === 'wqIn' && WB.Q) { WB.Q.typed = ev.target.value; return; }
  if (ev.target.id === 'wbKoIn' && WB.edit) { WB.edit.v = ev.target.value; return; }
  if (ev.target.classList.contains('ndin') && N && N.dk) N.dt[N.dk].v[+ev.target.dataset.nd] = ev.target.value;
  else if (ev.target.id === 'nTr' && N) N.tr = ev.target.value; else if (ev.target.id === 'nTrX' && N && N.more) N.more.tr = ev.target.value; else if (ev.target.id === 'nMemo' && N) N.memo = ev.target.value;
  else if (ev.target.id === 'nAsk' && N) N.ask = ev.target.value;
  else if (ev.target.id === 'nOwn' && N) { N.own = ev.target.value; const m = document.getElementById('nMain'); if (m && N.step === 'why' && !N.busy) m.disabled = !nCanSave(); }  // 저장 단추만 켜고 끈다 (다시 그리면 치던 칸이 바뀐다)
  else return;
  nStore();  // 치는 대로 이 기기에 남긴다
});
