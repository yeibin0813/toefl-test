/* 상담용 약점 분석 노트: 관리자 페이지 「학생별」에서 학생을 열고 「상담용 약점 분석 노트」를 누르면 그 학생 것만 한 장으로 보인다.
   학생이나 부모님께 그대로 보여 줄 수 있게 예상 점수는 넣지 않는다 (선생님만 보는 점수).
   약한 유형은 정답률이 아니라 「같은 문제를 푼 다른 학생들」과 견줘서 고른다. 정답률이 낮은 순서로 고르면 원래 어려운 유형이 늘 뽑힌다.
   실제 기록(2026-12-30, 39명 1만 8천 문제)을 반으로 나눠 나머지 절반으로 확인: 정답률로 고른 유형은 100번 중 55번, 이 방법으로 약점(z ≤ -1)이라 한 유형은 90번쯤 나머지 절반에서도 낮았다.
   유형은 서버 listTypes(문제 글로 가른 유형 이름만)로, 틀린 이유는 오답 노트로 안다. */
const WK_MIN = 8, WK_Z = 1;  // 8문제 이상 풀고, 다른 학생들과의 차이가 흔들리는 폭(표준편차)을 넘을 때만 약점·강점이라고 한다
const wkSubjs = () => [['R', '리딩', [['부분', [['words', '빈칸 채우기'], ['daily', 'Daily Life'], ['academic', 'Academic Passage']]], ['문제 유형', RQ]]],
  ['L', '리스닝', [['부분', Object.entries(LC_TYPE)], ['문제 유형', LQ.slice(1)]]], ['W', '라이팅 재배열', [['문장 유형', BS]]]];
// 고칠 것으로 뽑는 유형 [과목, 유형, 이름]
const wkPicks = () => [['R', 'words', '빈칸 채우기'], ...RQ.map(([k, l]) => ['R', k, l]), ...LQ.map(([k, l]) => ['L', k, l]), ...BS.map(([k, l]) => ['W', k, l])];
const tidOf = (a, x) => (x.t != null ? x.t : a.lc ? a.lc.id : a.wr ? a.wr.id : a.testId);
// 기록 a의 문항 줄 x가 어느 문제이고 어느 유형인지: { k 문제, s 과목, p 부분, q 유형 }. 유형표에 없는 문제(지운 회차)는 null. 리스닝은 '유형|앞 문제'이면 앞 문제와 같은 문제다
function wkType(a, x, T) {
  const id = tidOf(a, x), k = [x.kind, id, x.mi, x.n].join('|'), at = box => ((box[id] || [])[x.mi] || {})[x.n];
  if (x.kind === 'w') return { k, s: 'R', p: 'words', q: 'words' };
  const t = x.kind === 'r' ? at(T.r) : x.kind === 'l' ? at(T.l) : x.kind === 'b' ? (T.b[id] || {})[x.n] : ''; if (!t) return null;
  const [q, same] = t.split('|'); return x.kind === 'r' ? { k, s: 'R', p: q, q: same } : x.kind === 'l' ? { k: 'l|' + (same || [id, x.mi, x.n].join('-')), s: 'L', p: x.type, q } : { k, s: 'W', p: x.type, q };
}
// 학생마다 문제마다 처음 낸 답. 다시 풀면 답을 외워서 맞히므로 처음 것만 센다. e: 같은 문제를 푼 다른 학생들이 맞힌 비율 (푼 학생이 적으면 그 유형 평균 쪽으로). alone: 그 유형을 푼 다른 학생이 없다
// 30% 넘게 비운 기록은 풀다 만 것이라 뺀다 (예상 점수와 같게). 동의어 모아 풀기는 고른 것만 푼 것이라 빼지 않는다
const wkFull = a => { const r = (a.rows || []).filter(x => ['w', 'r', 'l', 'b'].includes(x.kind)); return r.filter(x => !x.given).length <= r.length * .3; };
function wkItems(results, T) {
  const first = new Map(), item = {}, type = {}, sum = (box, k, i) => { const c = box[k] || (box[k] = [0, 0]); c[0] += i.ok; c[1]++; };
  [...results].sort((a, b) => a.finishedAt - b.finishedAt).forEach(a => {
    if (a.voc || a.sp) return;
    const syn = a.practice && a.practice.sec === 'syn'; if (!syn && !wkFull(a)) return;
    (a.rows || []).forEach(x => { const t = syn && !x.given ? null : wkType(a, x, T); if (!t) return;
      const u = nk(a.name); if (!first.has(u + '#' + t.k)) first.set(u + '#' + t.k, { ...t, u, a, x, ok: x.ok ? 1 : 0, test: isTestName(a) }); });
  });
  const all = [...first.values()], peers = all.filter(i => !i.test); peers.forEach(i => { sum(item, i.k, i); sum(type, i.s + i.q, i); sum(type, i.u + '#' + i.s + i.q, i); });
  // 두 평균 모두 그 학생 자신의 답은 빼고 낸다. 0과 1에 닿으면 차이를 잴 수 없어서 조금 안쪽으로 둔다
  all.forEach(i => { const one = i.test ? 0 : 1, [o, n] = item[i.k] || [0, 0], [to, tn] = type[i.s + i.q] || [0, 0], [mo, mn] = type[i.u + '#' + i.s + i.q] || [0, 0], m = tn > mn ? (to - mo) / (tn - mn) : i.ok; i.alone = tn <= mn; i.e = Math.min(.98, Math.max(.02, (o - i.ok * one + 5 * m) / (n - one + 5))); });
  return all;
}
// 문항 묶음 하나: n 푼 수, ok 맞힌 수, me·top 이 학생과 다른 학생들의 %, gap 차이, mark: weak 약점 · good 강점 · '' 비슷 · few 문제가 적음 · none 견줄 학생이 없음
function wkStat(list) {
  const n = list.length, ok = list.reduce((s, i) => s + i.ok, 0), e = list.reduce((s, i) => s + i.e, 0), v = list.reduce((s, i) => s + i.e * (1 - i.e), 0), z = v ? (ok - e) / Math.sqrt(v) : 0;
  return { n, ok, me: Math.round(ok / n * 100), top: Math.round(e / n * 100), gap: (ok - e) / n, v, rank: (ok - e) / (n + 20), mark: list.every(i => i.alone) ? 'none' : n < WK_MIN ? 'few' : z <= -WK_Z ? 'weak' : z >= WK_Z ? 'good' : '' };
}
// 앞서 푼 절반과 최근 절반(일주일 넘게 걸쳐 풀었을 때만): 다른 학생들과의 차이가 줄었는지. 한 번에 푼 문제끼리는 함께 흔들려서 약점보다 엄하게(2배) 본다
function wkTrend(list) {
  const h = list.length >> 1; if (h < 30 || list[list.length - 1].a.finishedAt - list[0].a.finishedAt < 7 * 864e5) return '';
  const [a, b] = [wkStat(list.slice(0, h)), wkStat(list.slice(h))], z = (b.gap - a.gap) / Math.sqrt(a.v / a.n ** 2 + b.v / b.n ** 2); return z >= 2 ? 'up' : z <= -2 ? 'down' : 'same';
}
// 그 학생 노트에 들어갈 숫자들. subj: 과목마다 전체·흐름, of(과목, 'p'|'q', 유형): 유형 하나, weak·good: 뽑은 유형 3개까지, look: 틀린 문제를 읽어 볼 유형 (약점. 없으면 4개부터 틀린 유형(강점은 빼고) 가운데 많이 틀린 것부터 3개), enough: 견줄 만큼 푼 유형이 있는지
function weakOf(key, items) {
  const mine = items.filter(i => i.u === key).sort((a, b) => a.a.finishedAt - b.a.finishedAt), pick = (s, f, k) => mine.filter(i => i.s === s && (!f || i[f] === k)), of = (s, f, k) => { const l = pick(s, f, k); return l.length ? wkStat(l) : null; };
  const subj = Object.fromEntries(['R', 'L', 'W'].map(s => [s, of(s)]).filter(([, t]) => t).map(([s, t]) => [s, { ...t, trend: wkTrend(pick(s)) }]));
  const types = wkPicks().map(([s, k, l]) => ({ s, k, l, t: of(s, 'q', k), items: pick(s, 'q', k) })).filter(x => x.t), top = (mark, d) => types.filter(x => x.t.mark === mark).sort((a, b) => d * (a.t.rank - b.t.rank)).slice(0, 3);
  const weak = top('weak', 1), bad = x => x.t.n - x.t.ok, look = weak.length ? weak : types.filter(x => x.t.mark !== 'good' && bad(x) >= 4).sort((a, b) => bad(b) - bad(a)).slice(0, 3);
  return { mine, subj, of, weak, look, enough: types.some(x => !['few', 'none'].includes(x.t.mark)), good: top('good', -1) };
}

// 틀린 문제에서 찾은 패턴: 서버(weakWhy)가 Claude에게 그 유형의 틀린 문제를 모두 읽히고 쓴 글. 유형마다 똑같은 조언은 쓰지 않는다
// S.why { '이름|유형': { at, n 그때까지 틀린 수, out, busy, err } }. 서버에 만들어 둔 글이 있으면 바로 온다. have: 화면에 있는 글의 시각 (「다시 분석」)
const whyId = (name, x) => nk(name) + '|' + x.s + x.k, wkPart = p => LC_TYPE[p] || { daily: 'Daily Life', academic: 'Academic Passage' }[p];
async function whyAsk(name, x, why, have) {
  const id = whyId(name, x), box = S.why = S.why || {}, was = box[id]; if (was && (was.busy || have == null)) return;
  box[id] = { ...was, busy: true, err: '' };
  const cut = (ok, n) => x.items.filter(i => i.ok === ok).slice(-n), parts = {}; x.items.forEach(i => { if (i.s === 'W' || i.p === 'words') return; const l = wkPart(i.p), c = parts[l] = parts[l] || [0, 0]; c[1]++; c[0] += i.ok; });
  const items = [...cut(0, 60), ...cut(1, 40)].map(({ a, x: q, p }) => ({ t: tidOf(a, q), mi: q.mi, n: q.n, kind: q.kind, given: q.given, correct: q.correct, full: q.full, ok: !!q.ok, part: wkPart(p), syn: !!(a.practice && a.practice.sec === 'syn'), l: q.t != null ? noteLabel(q) : `${testLabel(a)} ${noteLabel(q)}`, why: why[a.id + '|' + q.k] }));
  // 폰은 1분쯤 지나면 연결을 끊는다. 서버는 계속 만들고 있으니 다시 물어서 받는다
  for (let i = 0; ; i++) {
    let r = null; try { r = await call('weakWhy', { name, type: x.s + x.k, items, parts, n: x.t.n - x.t.ok, have }); } catch (e) { if (!/^서버/.test(e.message) || i > 3) { box[id] = { ...was, busy: false, err: e.message }; break; } await new Promise(ok => setTimeout(ok, 2000)); }
    if (r && !r.wait) { box[id] = r; break; } if (i > 6) { box[id] = { ...was, busy: false, err: '분석이 오래 걸려요. 잠시 후 다시 눌러 주세요.' }; break; }
  }
  if (S.why === box && S.weak) render();
}
function whyView(name, x) {
  const w = (S.why || {})[whyId(name, x)] || {}, bad = x.t.n - x.t.ok, again = t => `<button class="btn small" data-act="weakWhy" data-q="${x.s + x.k}">${t}</button>`;
  if (w.busy) return `<div class="note">틀린 문제 ${Math.min(bad, w.sent || bad)}개를 하나씩 읽고 있어요. 1분쯤 걸려요.</div>`;
  if (!w.out) return `<div class="note">${esc(w.err || '')} ${again('다시 분석')}</div>`;
  // 단어처럼 짧은 것은 한 줄로 6개, 문제 글이 긴 것은 두 줄로 3개까지 먼저 보인다
  const small = e => e.slice(1).join('').length < 60, ev = e => { const [l, what, picked, answer] = e, at = l === what ? '' : `<span class="note">${esc(l).replace(/\S+$/, '<span style="white-space:nowrap">$&</span>')}</span>`, qa = `<span class="note">고른 답</span> <span style="color:var(--bad)">${esc(picked)}</span> → <span class="note">정답</span> <b>${esc(answer)}</b>`; return `<li>${what ? `<b>${esc(what)}</b> ` : ''}${small(e) ? `${qa} ${at}` : `${at}<div>${qa}</div>`}</li>`; };
  return `<p style="margin:0">${esc(w.out.gist)}</p>${w.out.patterns.map(p => { const top = small(p.ev[0]) ? 6 : 3; return `<div class="stack" style="gap:6px;border-top:1px solid var(--line);padding-top:12px;margin-top:4px"><h4 style="margin:0">${esc(p.name)} <span class="note" style="white-space:nowrap">${w.out.sent < w.n ? '최근에 ' : ''}틀린 ${w.out.sent}개 중 <b class="num">${p.ev.length}</b>개</span></h4><p style="margin:0">${esc(p.why)}</p>
    <ul class="fwhy" style="margin:0;gap:6px">${p.ev.slice(0, top).map(ev).join('')}</ul>${p.ev.length > top ? `<details class="noprint"><summary>나머지 ${p.ev.length - top}개 보기</summary><ul class="fwhy" style="gap:6px">${p.ev.slice(top).map(ev).join('')}</ul></details>` : ''}<p style="margin:0"><b>이렇게 연습해요</b> ${esc(p.fix)}</p></div>`; }).join('')}
    ${bad < 5 ? `<div class="note">틀린 문제가 ${bad}개뿐이라 아직 경향이라고 하기는 일러요.</div>` : ''}<div class="note noprint">AI가 틀린 문제를 읽고 쓴 글이에요. 보여 주기 전에 한 번 읽어 보세요.${w.err ? ` ${esc(w.err)}` : ''}${bad > w.n ? ` 그 뒤로 틀린 문제가 ${bad - w.n}개 더 있어요. ${again('넣어서 다시 분석')}` : ''}</div>`;
}

async function openWeak(k) {
  S.weak = k; S.sel = null; render(); window.scrollTo(0, 0);
  if (!S.scores) loadScores(); if (!S.notes) loadNotes(); if (!S.types) run('types', async () => { const { r, l, b } = await call('listTypes'); S.types = { r, l, b }; S.wkFor = null; });
}
const WK_MARK = { weak: '<span class="pill p-bad" style="font-family:inherit">약해요</span>', good: '<span class="pill p-good" style="font-family:inherit">잘해요</span>', '': '<span class="note" style="white-space:nowrap">비슷해요</span>', few: '<span class="note" style="white-space:nowrap">푼 문제가 적어요</span>', none: '' };
const WK_TREND = { up: '최근에 좋아졌어요', down: '최근에 떨어졌어요', same: '전과 비슷해요', '': '' };
function viewWeak() {
  const runs = S.results.filter(a => stuKey(a) === S.weak), back = `<button class="btn" data-act="weakBack">학생 목록으로</button>`, wait = t => `<div class="stack"><div class="tablebox"><div class="empty">${t}</div></div><div>${back}</div></div>`;
  if (!runs.length) return wait('이 학생의 기록이 없어요.');
  if (S.busy.types || S.busy.notes || S.busy.scores) return wait('노트를 만드는 중…');
  if (!S.types || !S.notes || !S.scores) return wait('노트를 만들 자료를 불러오지 못했어요. <button class="btn small" data-act="weak" data-k="' + esc(S.weak) + '">다시 불러오기</button>');
  if (S.wkFor !== S.results) { S.wkFor = S.results; S.wkItems = wkItems(S.results, S.types); }
  // 반이 바뀌어도 이어지게 이름으로 묶는다 (예상 점수와 같다)
  const name = runs[0].name.trim(), key = nk(name), W = weakOf(key, S.wkItems), all = S.results.filter(a => nk(a.name) === key).sort((a, b) => b.finishedAt - a.finishedAt), cls = [...new Set(all.map(a => a.cls || '반 없음'))], day = ms => dkey(ms).replace(/-/g, '.'), names = l => l.map(x => `${{ R: '리딩', L: '리스닝', W: '재배열' }[x.s]} ${x.l}`).join(', ');
  if (!W.mine.length) return wait('약점을 볼 만큼 푼 문제가 아직 없어요. 리딩·리스닝·재배열을 풀면 나와요.');
  // 오답 노트에 적은 틀린 이유를 문제 유형마다 모은다
  const notes = noteGroups().filter(g => nk(g.a.name) === key), why = {}, own = [], whyOf = {};
  notes.forEach(g => g.saves.forEach((n, k) => { if (g.okK.has(k)) return; const x = (g.a.rows || []).find(y => y.k === k), t = x && wkType(g.a, x, S.types), w = noteWhy(n.why); whyOf[g.a.id + '|' + k] = [...w.list, w.own].filter(Boolean).join(', ');
    (t ? [t.s + t.q, ''] : ['']).forEach(q => { const c = why[q] = why[q] || {}; w.list.forEach(l => { c[l] = (c[l] || 0) + 1; }); }); if (w.own) own.push({ at: n.at, text: w.own }); }));
  const reasons = q => Object.entries(why[q] || {}).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([w, n]) => `${esc(w)} <b class="num">${n}</b>`).join(' · '), vs = t => (t.mark === 'none' ? '–' : t.top + '%');
  S.whyOf = whyOf; W.look.forEach(x => whyAsk(name, x, whyOf));
  const card = (x, i) => `<section class="sheet stack" style="gap:8px"><h3>${i + 1}. ${names([x])}</h3>
      <div><b${W.weak.length ? ' style="color:var(--bad)"' : ''}><span class="num">${x.t.n}</span>문제 중 <span class="num">${x.t.ok}</span>개</b> 맞음 (<span class="num">${x.t.me}%</span>) · 같은 문제를 푼 다른 학생들은 <b class="num">${vs(x.t)}</b></div>
      ${whyView(name, x)}${reasons(x.s + x.k) ? `<div><b>학생이 고른 틀린 이유</b> ${reasons(x.s + x.k)}</div>` : ''}</section>`;
  const table = ([s, l, groups]) => (!W.subj[s] ? '' : `<div class="tablebox"><table><thead><tr><th>${l}</th><th>푼 문제</th><th>이 학생</th><th>다른 학생들</th></tr></thead><tbody>${groups.map(([g, ts]) => { const rows = ts.map(([k, n]) => [n, W.of(s, g === '부분' ? 'p' : 'q', k)]).filter(([, t]) => t);
    return !rows.length ? '' : `<tr class="day"><td colspan="4"><span class="note">${g}</span></td></tr>${rows.map(([n, t]) => `<tr><td>${esc(n)} ${WK_MARK[t.mark]}</td><td class="num">${t.n}</td><td class="num"><b>${t.me}%</b></td><td class="num">${vs(t)}</td></tr>`).join('')}`; }).join('')}</tbody></table></div>`);
  // 공부 습관: 최근 30일, 리딩에 쓴 시간(풀다 만 기록은 빼고), 비운 문제, 오답 노트. 「틀린 문제 다시 풀기」는 기록에 남지 않아서 다시 푼 문제 수는 적지 않는다
  const late = all.filter(a => a.finishedAt > Date.now() - 30 * 864e5), timed = all.filter(a => !a.lc && !a.wr && !a.voc && !a.sp && !a.practice && a.limit > 0 && (a.used || []).length && wkFull(a)), share = timed.length && Math.round(timed.reduce((n, a) => n + secsOf(a) / (a.limit * 60 * a.used.length), 0) / timed.length * 100);
  const blank = W.mine.filter(i => !i.x.given).length, noted = notes.reduce((n, g) => n + g.saved, 0);
  const habits = [`최근 30일 동안 <b class="num">${new Set(late.map(a => dkey(a.finishedAt))).size}</b>일 풀었고, 모두 <b class="num">${late.length}</b>번 냈어요 (${hm(late.reduce((n, a) => n + secsOf(a), 0))}).`,
    timed.length > 1 && `리딩은 주어진 시간의 평균 <b class="num">${share}%</b>를 썼어요.${share < 70 ? ' 시간이 남으니, 내기 전에 헷갈린 문제를 다시 보게 해 주세요.' : ''}`,
    `답을 쓰지 않은 문제는 <b class="num">${blank}</b>개예요 (${Math.round(blank / W.mine.length * 100)}%).`,
    `오답 노트에 틀린 이유를 저장한 문제는 <b class="num">${noted}</b>개예요.${reasons('') ? ` 많이 고른 이유: ${reasons('')}` : ''}`,
    own.length && `학생이 직접 쓴 이유: <span style="overflow-wrap:anywhere">${own.sort((a, b) => b.at - a.at).slice(0, 3).map(o => `“${esc(o.text)}”`).join(' ')}</span>`].filter(Boolean);
  // 이메일·토론·인터뷰·따라 말하기는 채점한 것만 최근 3번. 풀 모의고사에서 선생님이 매긴 점수가 있으면 그 점수. AI가 쓴 까닭은 보이는 점수가 AI 점수 그대로일 때만 붙인다
  const graded = all.filter(a => a.wr || a.sp).map(a => ({ a, au: autoOf(a) || {} })).map(x => { const g = gradesFor(x.a.full && gradeOf({ id: x.a.full, name }), x.a.wr && x.au, x.a.sp && x.au); return { ...x, v: x.a.wr ? [['이메일', g.E], ['토론', g.D]] : [['인터뷰', g.I], ['따라 말하기', g.N]] }; }).filter(x => x.v.some(([, v]) => v));
  const essay = ['wr', 'sp'].flatMap(k => graded.filter(x => x.a[k]).slice(0, 3).map((x, i) => `<li>${day(x.a.finishedAt)} ${esc(testLabel(x.a))}: ${x.v.map(([l, v]) => `${l} <b class="num">${v ? f1(v) : '–'}</b>`).join(' · ')}${i || !x.au.why || x.v[0][1] !== x.au.a || x.v[1][1] !== x.au.b ? '' : `<div class="note" style="white-space:pre-line">${esc(x.au.why)}</div>`}</li>`));
  const sl = all.flatMap(a => (a.sp && a.rows) || []).filter(x => x.kind === 'sl' && (!x.ok || x.m != null)), pa = sl.filter(x => x.pa), avg = f => { const v = pa.map(x => x.pa[f]).filter(n => n != null); return v.length ? Math.round(v.reduce((s, n) => s + n, 0) / v.length) : null; };
  if (sl.length) essay.push(`<li>따라 말하기 ${sl.length}문장: 문장의 평균 <b class="num">${Math.round(sl.reduce((s, x) => s + (x.ok ? x.m : 0), 0) / sl.length)}%</b>를 똑같이 말했어요${sl.some(x => !x.ok) ? ` (녹음 안 한 ${sl.filter(x => !x.ok).length}문장은 0%)` : ''}.${pa.length ? ` 100점 만점으로 발음 <b class="num">${avg('a') ?? '–'}</b> · 억양 <b class="num">${avg('p') ?? '–'}</b> · 유창성 <b class="num">${avg('f') ?? '–'}</b>` : ''}</li>`);
  let mocks = 0; const scores = scoresOf(name).filter(x => x.kind === 'real' || mocks++ < 6), soft = wkSubjs().filter(([s]) => W.subj[s] && W.subj[s].mark === 'weak').map(([, l]) => l).join('·'), h = t => `<h3 style="margin:6px 0 0">${t}</h3>`;
  return `<div class="stack wknote"><div class="toolbar noprint">${back}<button class="btn" data-act="weakPrint">인쇄 · PDF 저장</button></div>
    <div><h2>${esc(name)} · 약점 분석</h2><div class="note">${esc(cls.join(', '))} · ${day(all[all.length - 1].finishedAt)}~${day(all[0].finishedAt)}에 푼 ${W.mine.length}문제</div></div>
    ${cls.length > 1 ? `<div class="banner warn noprint">이름이 같은 ${cls.length}개 반의 기록을 합쳤어요. 반을 옮긴 학생이면 괜찮아요. 이름만 같은 다른 학생이면 이 노트를 보여 주지 마세요. (이 줄은 인쇄되지 않아요.)</div>` : ''}
    ${tiles(wkSubjs().filter(([s]) => W.subj[s]).map(([s, l]) => { const t = W.subj[s]; return [l, `${t.me}%<div class="note" style="font-family:var(--font-ui);font-weight:400">다른 학생들 ${vs(t)}<br>${WK_MARK[t.mark]} ${WK_TREND[t.trend]}</div>`]; }))}
    ${W.good.length ? `<div class="banner ok"><b>잘하는 것</b> ${names(W.good)}</div>` : ''}
    ${h('먼저 고칠 것')}${W.weak.length ? '' : `<div class="banner">${soft ? `${soft}은 전체로 보면 다른 학생들보다 낮아요. 그중 어느 유형이 약한지는 아직 고르지 못했어요.` : W.enough ? '같은 문제를 푼 다른 학생들보다 뚜렷이 약한 유형은 아직 없어요.' : `유형마다 푼 문제가 아직 적어서 (${WK_MIN}문제 미만) 약한 유형을 고르지 못했어요.`}${W.look.length ? ' 그래서 많이 틀린 유형에서 무엇을 틀렸는지 봤어요.' : ''}</div>`}${W.look.map(card).join('')}
    ${W.look.length ? '<p class="note" style="margin:0">연습: 학생 화면 「약점 분석」의 「약한 유형 연습」에서 유형을 고르면 그 유형 문제만 모아 풀어요. 빈칸 채우기는 리딩의 「모아 풀기」에 있어요.</p>' : ''}
    ${h('유형별로 보기')}${wkSubjs().map(table).join('')}
    ${essay.length ? `${h('글쓰기와 말하기')}<div class="sheet"><ul class="fwhy" style="margin:0">${essay.join('')}</ul><p class="note" style="margin:8px 0 0">점수는 6.0 만점이고, AI가 채점했거나 선생님이 고친 점수예요.</p></div>` : ''}
    ${h('공부 습관')}<div class="sheet"><ul class="fwhy" style="margin:0">${habits.map(t => `<li>${t}</li>`).join('')}</ul></div>
    ${scores.length ? `${h('학원 모의고사와 실제 시험')}<div class="tablebox"><table class="wkscore"><thead><tr><th>시험 본 날</th><th>총점</th>${SC.map(([, l]) => `<th>${l}</th>`).join('')}</tr></thead><tbody>${scores.map(x => `<tr style="white-space:nowrap"><td><span class="num">${esc(x.date)}</span><div class="note">${SC_KIND[x.kind]}</div></td><td class="num"><b>${f1(total4(x))}</b></td>${SC.map(([q]) => `<td class="num">${f1(x[q])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${mocks > 6 ? '<p class="note" style="margin:0">학원 모의고사는 최근 6번만 보여요.</p>' : ''}` : ''}
    <details class="hint noprint"><summary>이 노트를 볼 때 알아 둘 것</summary><ul style="margin:6px 0 0;padding-left:18px">
      <li>「다른 학생들」은 같은 문제를 푼 다른 학생들이 맞힌 비율이에요. 그래서 어려운 회차를 많이 푼 학생이 불리하지 않아요. 푼 학생이 적은 문제는 그 유형의 평균으로 어림해서, 새 회차를 먼저 푼 학생은 조금 다를 수 있어요.</li>
      <li>「약해요」와 「잘해요」는 ${WK_MIN}문제 이상 풀었고 차이가 우연으로 보기 어려울 때만 붙여요. 실제 기록을 반으로 나눠 재 보니, 약하다고 나온 유형은 나머지 절반에서도 100번 중 90번쯤 다른 학생들보다 낮았어요.</li>
      <li>문제마다 처음 낸 답만 세요. 연습도 넣고, 30% 넘게 비운 기록과 구문단어는 뺐어요. 위에서 고른 기간과 상관없이 모든 기록을 봐요.</li>
      <li>학생 화면의 「약점 분석」은 정답률만 보고 약한 유형을 골라서 이 노트와 다를 수 있어요.</li>
      <li>예상 점수는 넣지 않았어요. 학생이나 부모님께 이 화면을 그대로 보여 주셔도 돼요.</li></ul></details></div>`;
}
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-act]'), act = b && b.dataset.act;
  if (act === 'weak') openWeak(b.dataset.k);
  else if (act === 'weakWhy') { const name = S.results.find(a => stuKey(a) === S.weak).name.trim(), x = weakOf(nk(name), S.wkItems).look.find(y => y.s + y.k === b.dataset.q), w = S.why[whyId(name, x)]; whyAsk(name, x, S.whyOf, w.at || 0); render(); }
  else if (act === 'weakBack') { S.weak = null; render(); const r = document.querySelector('tr.sel'); if (r) r.scrollIntoView({ block: 'center' }); }
  else if (act === 'weakPrint') { document.documentElement.dataset.theme = 'light'; window.print(); }  // 어두운 화면이어도 종이에는 밝게
});
window.addEventListener('afterprint', () => { delete document.documentElement.dataset.theme; });
