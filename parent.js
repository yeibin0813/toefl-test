/* 부모님께 보낼 모의고사 결과. 점수표는 영어, 해설(멘트와 맨 아래 설명)은 부모님이 읽기 쉽게 한국어로 쓴다. 보내는 길은 둘이다.
   1. 어셔 「성취표 보내기」의 코멘트: 글만 들어간다. 선생님이 날짜를 고르고 확인 창에서 누를 때만 서버(achSend)가 보낸다.
   2. 그림 한 장: 휴대폰의 「공유」 창(카카오톡·문자)으로 넘긴다. 받는 사람은 거기서 고른다. 서버에 보내거나 남기는 것은 없다.
   예상 점수(선생님만 보는 것)와 채점한 까닭은 넣지 않는다. 화면을 그릴 때마다 새로 만들어서, 채점을 고치면 바로 바뀐다. */
const PA_TYPE = { w: 'Complete the Words', r: 'Reading Passages', response: 'Listen and Choose a Response', conversation: 'Listen to a Conversation', announcement: 'Listen to an Announcement', talk: 'Listen to an Academic Talk', b: 'Build a Sentence' },
  PA_TASK = { E: 'Write an Email', D: 'Write for an Academic Discussion', I: 'Take an Interview', N: 'Listen and Repeat' }, PA_SUBJ = { R: 'Reading', L: 'Listening', W: 'Writing', S: 'Speaking' };
// 해설에 쓰는 한국어 이름
const PA_KO = { Reading: '리딩', Listening: '리스닝', Writing: '라이팅', Speaking: '스피킹', 'Complete the Words': '단어 빈칸 채우기', 'Reading Passages': '지문 독해', 'Listen and Choose a Response': '알맞은 대답 고르기', 'Listen to a Conversation': '대화 듣기', 'Listen to an Announcement': '안내 방송 듣기', 'Listen to an Academic Talk': '강의 듣기',
  'Build a Sentence': '문장 만들기', 'Write an Email': '이메일 쓰기', 'Write for an Academic Discussion': '토론 글쓰기', 'Take an Interview': '인터뷰', 'Listen and Repeat': '듣고 따라 말하기' };
// 결과에 들어가는 내용. 그 시험에서 본 과목의 점수가 다 나와야 만든다 (아니면 null)
function parentData(f) {
  const subj = Object.keys(PA_SUBJ).slice(0, fullLen(f.id) - 1); if (!subj.every(k => f.v[k])) return null;
  const rows = ps => ps.flatMap(p => (f.done[p] && f.done[p].rows) || []), gr = gradesFor(f.g, autoOf(f.done.wr), autoOf(f.done.sp));
  const did = (ps, types) => types.map(t => [PA_TYPE[t], rows(ps).filter(x => (x.kind === 'l' ? x.type : x.kind) === t)]).filter(([, xs]) => xs.length).map(([l, xs]) => [l, `${xs.filter(x => x.ok).length}/${xs.length} correct`]);
  const task = ks => [...ks].filter(k => gr[k]).map(k => [PA_TASK[k], f1(gr[k])]);
  const items = { R: () => did([0, 1], ['w', 'r']), L: () => did(['lc'], Object.keys(LC_TYPE)), W: () => did(['wr'], ['b']).concat(task('ED')), S: () => task('NI') };
  return { name: f.name.trim(), date: new Date(f.at).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }), title: `TOEFL Mock Test ${f.no} Results`, T: f.v.T || null, parts: subj.map(k => ({ l: PA_SUBJ[k], v: f.v[k], items: items[k]() })),
    foot: ['모든 점수는 6.0 만점입니다.'].concat(f.half ? [] : ['라이팅과 스피킹 점수에는 다른 과목의 결과도 반영됩니다.']) };  // 과제 점수가 둘 다 5.0인데 과목은 4.0일 수 있다
}
// 멘트 초안: 이번 시험의 점수와 맞은 개수로만 쓴다. 까닭을 짐작하거나 누구에게나 할 수 있는 말은 넣지 않는다
function parentNote(d) {
  // 조사는 한국어 이름의 받침에 맞춘다. 숫자는 「4.0(영)으로」 「3.5(오)로」. full: 영어 이름도 괄호로 (점수표에서 찾아볼 수 있게)
  const ko = l => PA_KO[l] || l, bat = w => (w.charCodeAt(w.length - 1) - 0xac00) % 28 > 0, full = x => `${ko(x.l)}(${x.l})`, ga = l => (bat(ko(l)) ? '이' : '가'), ro = v => `${f1(v)}${v % 1 ? '' : '으'}로`;
  const list = (xs, say) => (xs.length === 2 ? say(xs[0]) + (bat(ko(xs[0].l)) ? '과 ' : '와 ') + say(xs[1]) : xs.map(say).join(', ')) + ga(xs[xs.length - 1].l);
  // [가장 높은 것들, 가장 낮은 것들]. 모두 같으면 낮은 것은 없다
  const ends = xs => { const v = xs.map(x => x.v), hi = Math.max(...v), lo = Math.min(...v); return [xs.filter(x => x.v === hi), hi === lo ? [] : xs.filter(x => x.v === lo)]; };
  const items = d.parts.flatMap(p => p.items).map(([l, s]) => { const m = /^(\d+)\/(\d+) /.exec(s); return m ? { l, ok: +m[1], n: +m[2], v: m[1] / m[2] } : { l, v: +s }; }), qs = items.filter(x => x.n), ts = items.filter(x => !x.n), where = d.T ? d.parts.filter(p => p.items.some(([, s]) => s.includes('/'))).map(p => ko(p.l === 'Writing' ? 'Build a Sentence' : p.l)).join(', ') : '전체';
  const [hi, lo] = ends(d.parts), qLo = ends(qs)[1], [tHi, tLo] = ends(ts), ok = qs.reduce((n, x) => n + x.ok, 0), n = qs.reduce((k, x) => k + x.n, 0), more = [...qLo, ...tLo].map(x => ko(x.l));
  const gap = (h, l, say) => `${list(h, say)} ${ro(h[0].v)} 가장 높고, ${list(l, say)} ${ro(l[0].v)} 가장 낮습니다.`;
  return [
    d.T ? `이번 모의고사 총점은 6.0 만점에 ${f1(d.T)}입니다. ${lo.length ? gap(hi, lo, x => ko(x.l)) : `네 과목 모두 ${f1(hi[0].v)}입니다.`}`
      : d.parts.length > 1 ? `이번 모의고사 점수는 6.0 만점에 ${d.parts.map(p => `${ko(p.l)} ${f1(p.v)}`).join(', ')}입니다.` : `이번 모의고사 ${ko(d.parts[0].l)} 점수는 6.0 만점에 ${f1(d.parts[0].v)}입니다.`,
    n && `${where} ${n}문제${ok === n ? '를 모두 맞혔습니다.' : ` 중 ${ok}문제를 맞혔습니다.`}${qLo.length ? ` 정답률은 ${qLo.map(x => `${full(x)}${ga(x.l)} ${x.n}문제 중 ${x.ok}문제`).join(', ')}로 가장 낮습니다.` : ''}`,
    ts.length && (tLo.length ? `직접 쓰고 말하는 과제에서는 ${gap(tHi, tLo, full)}` : `직접 쓰고 말하는 과제는 모두 ${f1(tHi[0].v)}입니다.`),
    more.length && `다음 시험까지 ${more.join(', ')}${bat(more[more.length - 1]) ? '을' : '를'} 더 연습하면 좋겠습니다.`,
  ].filter(Boolean).join('\n');
}
// 성취표 코멘트에 넣을 글. say: 멘트
const parentText = (d, say) => [d.title, d.date, '', ...(say.trim() ? [say.trim(), ''] : []), ...(d.T ? [`Total: ${f1(d.T)} / 6.0`, ''] : []), ...d.parts.flatMap(p => [`${p.l}: ${f1(p.v)} / 6.0`, ...p.items.map(([l, v]) => `- ${l}: ${v.replace(' correct', '')}`), '']), ...d.foot].join('\n');
// 글에서 멘트 앞(제목·날짜)과 뒤(점수). 화면에서는 이 사이에 멘트 칸이 그대로 들어간다
const parentHead = d => `${d.title}\n${d.date}`, parentTail = d => parentText(d, '').slice(parentHead(d).length).trim();
// 이미 보낸 코멘트에서 이 시험(제목과 날짜가 같은 것)의 지난 결과를 뺀다 (고친 점수로 다시 보낼 때 결과가 두 번 들어가지 않게). 끝줄을 못 찾으면 그대로 둔다: 선생님이 보고 지운다
// rest: 남길 말, sent: 뺀 결과, say: 그 안에 있던 멘트
function parentCut(was, d) {
  // 같은 코멘트에 다른 시험의 결과가 이어질 수 있다: 다음 시험 제목 앞까지만 보고, 그 안의 마지막 끝줄에서 자른다 (멘트에 같은 말이 있을 수 있다)
  const a = was.indexOf(`${d.title}\n${d.date}\n`), rest = was.slice(a + d.title.length), next = rest.search(/^TOEFL Mock Test \d+ Results$/m), L = (a < 0 ? '' : d.title + (next < 0 ? rest : rest.slice(0, next))).split('\n'), b = L.lastIndexOf(d.foot[d.foot.length - 1]);
  if (b < 0) return { rest: was.trim(), sent: '', say: '' };
  const sent = L.slice(0, b + 1).join('\n'), i = L.findIndex(l => /^(Total|Reading): \d\.\d \/ 6\.0$/.test(l));
  return { rest: (was.slice(0, a).trimEnd() + '\n\n' + was.slice(a + sent.length).trimStart()).trim(), sent, say: L.slice(2, Math.max(i, 2)).join('\n').trim() };
}
function parentCard(d) {
  const W = 540, M = 32, H = 148 + (d.T ? 104 : 0) + d.parts.reduce((n, p) => n + 78 + p.items.length * 30, 0) + 28 + d.foot.length * 24, c = document.createElement('canvas'), x = c.getContext('2d');
  c.width = W * 2; c.height = H * 2; x.scale(2, 2);
  const box = (color, l, t, w, h) => { x.fillStyle = color; x.fillRect(l, t, w, h); };
  const say = (s, l, y, size, color, bold, right) => { x.font = `${bold ? 700 : 400} ${size}px "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif`; x.fillStyle = color; x.textAlign = right ? 'right' : 'left'; x.fillText(s, l, y, W - 2 * M); };
  box('#fff', 0, 0, W, H); box('#1d2b3a', 0, 0, W, 148);
  say(d.title, M, 44, 17, '#b9c6d3'); say(d.name, M, 86, 32, '#fff', true); say(d.date, M, 118, 16, '#b9c6d3');
  let y = 148;
  if (d.T) { box('#e3ebf6', 0, y, W, 104); say('Total', M, y + 62, 22, '#18212b', true); say(`${f1(d.T)} / 6.0`, W - M, y + 68, 42, '#22508f', true, true); y += 104; }
  d.parts.forEach(p => {
    say(p.l, M, y + 42, 20, '#18212b', true); say(f1(p.v), W - M, y + 44, 26, '#22508f', true, true);
    box('#dfe5e8', M, y + 56, W - 2 * M, 6); box('#22508f', M, y + 56, (W - 2 * M) * p.v / 6, 6); y += 62;
    p.items.forEach(([l, v]) => { y += 30; say(l, M, y, 16, '#5b6672'); say(v, W - M, y, 16, '#18212b', false, true); }); y += 16;
  });
  d.foot.forEach((s, i) => say(s, M, y + 32 + i * 24, 14, '#5b6672'));
  return c.toDataURL('image/png');
}
// 이 기기에서 그림 파일을 「공유」로 넘길 수 있는지 (카카오톡 안에서 연 화면이나 옛 브라우저는 안 된다)
const parentFile = (url, name) => new File([Uint8Array.from(atob(url.split(',')[1]), ch => ch.charCodeAt(0))], name, { type: 'image/png' });
const canShareFile = file => { try { return !!navigator.canShare && navigator.canShare({ files: [file] }); } catch (e) { return false; } };
// 지금 보내면 안 되는 까닭 (고른 채점이 아직 그림에 없다). 채점을 고를 때는 화면을 다시 그리지 않아서(듣던 녹음이 멈춘다) 글만 바꾼다
const parentWait = () => (S.busy.fg ? '채점을 저장하는 중이에요. 끝나면 새 점수로 보낼 수 있어요.' : S.fg[S.fullSel] ? '고른 채점을 아직 저장하지 않았어요. 아래 「채점 저장」을 누르면 새 점수로 보낼 수 있어요.' : !S.ach || S.ach.fresh ? '' : S.ach.bad ? '채점을 새로 읽지 못해서 보낼 수 없어요. 닫았다가 다시 열어 주세요.' : '채점을 새로 읽는 중이에요. 잠깐만 기다려 주세요.');
function parentSay(text = parentWait(), show) { const m = document.getElementById('pcardMsg'); if (m) { m.textContent = text; m.hidden = !text; if (show) m.scrollIntoView({ block: 'center' }); } }
const achDay = x => { const [, m, d] = x.date.split('-'); return `${+m}월 ${+d}일(${'일월화수목금토'[new Date(x.date + 'T00:00:00').getDay()]})`; };
// 시험마다 선생님이 고친 멘트: 닫았다 다시 열어도 남는다. base: 그때의 결과 (점수가 하나라도 바뀌면 옛 점수로 쓴 멘트는 쓰지 않는다), old: 그래서 빠진 멘트
// achNotes: 이미 보낸 코멘트에서 고친 말. was: 그때 어셔에 있던 코멘트 (그사이 바뀌었으면 쓰지 않는다)
// achTried: 보내다 끊겨서 갔는지 모르는 글. 다시 열 때 어셔에 들어갔는지 보고 알려 준다
const achTyped = {}, achNotes = {}, achTried = {};
// 보내는 칸만 다시 그린다: 화면을 통째로 그리면 듣던 녹음이 멈추고 다른 탭에서 적던 설정이 지워진다
function achShow() { const el = document.getElementById('achBox'); if (el) el.innerHTML = achForm(S.ach.d); }
// 채점과 난이도를 새로 읽는다: 다른 기기에서 고쳤으면 옛 점수가 부모님께 간다. 그사이 저장한 채점은 옛 목록으로 덮지 않는다. 바뀐 것이 있으면 true
async function achGrades() {
  const old = S.fulls, now = () => JSON.stringify([S.fulls, S.autos, PRED.now]), before = now(), j = await call('listScores');
  if (S.fulls === old && !S.busy.fg) { S.fulls = j.fulls; S.autos = j.autos || []; } if (j.diff) PRED.now = j.diff;
  return now() !== before;
}
// 어셔에서 이 학생의 성취표 날짜와 이미 보낸 코멘트를 읽어 온다
async function achLoad(f) {
  const a = S.ach = { k: f.k, name: f.name.trim(), cls: f.cls, busy: true, pick: 0 }; render();
  const list = call('achList', { name: a.name, cls: a.cls }).then(d => { a.days = d.days; }, e => { a.err = e.message; });
  // fresh: 채점을 새로 읽었다. 그 전에는 그림도 보내지 못한다(parentWait)
  let moved; try { moved = await achGrades(); a.fresh = true; } catch (e) { a.bad = e.message; }
  if (!moved) parentSay(); else if (S.tab === 'full') render();
  await list; a.busy = false;
  (a.days || []).forEach((x, i) => { const k = achKey(a, x), t = achTried[k]; if (t == null) return; a.pick = i; a.ok = x.text != null && x.text.replace(/\r\n?/g, '\n') === t; if (a.ok) delete achTried[k];
    a.msg = achDay(x) + (a.ok ? ' 성취표에 들어간 것을 확인했어요.' : ' 성취표에 새 글이 아직 없어요. 2분쯤 뒤에 다시 열어 보고, 그대로면 다시 보내 주세요.'); }); if (S.ach === a) achShow();
}
const achKey = (a, x) => `${a.k}|${x.ce}|${x.date}`;
// 보낼 글 전부: 남길 코멘트 + 이번 결과. 미리보기와 보내기가 같은 것을 쓴다
const achText = a => [a.note.trim(), a.res].filter(Boolean).join('\n\n');
// 부모님이 여는 어셔 성취표의 코멘트 칸을 본떴다. 어셔처럼 6줄짜리 못 고치는 칸(disabled)이라, 여기서 밀어서 보이면 부모님 휴대폰에서도 보인다
const achPrev = (a, x) => fold('achPrev', '성취표 미리보기', `<div class="achpv"><div><p><b>Usher</b><span>${esc(x.name)}님</span></p><p>학부모 성취표<span>${achDay(x)}</span></p>
      <label>담당자 코멘트<textarea id="achPv" rows="6" disabled>${esc(achText(a))}</textarea></label></div></div>
    <p class="note" style="margin:0 0 12px">부모님 화면에서는 이 칸이 처음에 6줄만 보여요. 나머지는 칸 안을 밀어서 봐요.</p>
    ${x.see ? `<div><a class="btn" style="display:inline-block;text-decoration:none" id="achSee" href="${esc(x.see)}" target="_blank" rel="noopener noreferrer">어셔 성취표 열기</a><p class="note" style="margin:8px 0 0">출결과 수업 결과까지 부모님이 보는 그대로 열려요. ${x.text ? '코멘트 칸에는 이미 보낸 글이 보여요.' : '이번 글은 보낸 뒤에 코멘트 칸에 보여요.'}</p></div>` : ''}`, false, 'rvwx achprev');
function achForm(d) {
  const a = S.ach, x = a.days && a.days[a.pick]; a.d = d; if (a.busy) return '<span class="note" role="status">어셔에서 이 학생의 성취표를 찾고 있어요…</span>';
  if (!x || a.bad) return `<div class="banner bad" role="status">${esc(a.bad || a.err)}</div>`;
  // 이미 보낸 글의 결과가 지금과 같으면 그 멘트로 시작한다
  const { rest: had, sent, say } = parentCut((x.text || '').replace(/\r\n?/g, '\n'), d), same = !!sent && parentText(d, say) === sent, base = parentText(d, ''), t = achTyped[a.k], mine = t && t.base === base, nk = achKey(a, x), n = achNotes[nk];
  a.say = mine ? t.text : same ? say : parentNote(d); a.res = parentText(d, a.say); a.note = n && n.was === x.text ? n.text : had;
  // 선생님이 적은 말이 말없이 지워지지 않게, 이번 글에 들어가지 않는 것은 접어서 보여 준다
  const lost = [['achOld', '지난번에 보낸 글 (다시 보내면 새 글로 바뀌어요)', sent !== a.res && sent], ['achLost', '점수가 바뀌어서 빠진 해설', t && (mine ? t.old : t.text)], ['achWas', '코멘트가 바뀌기 전에 적은 말', n && n.was !== x.text && n.text]].filter(l => l[2]);
  const nm = s => s.normalize('NFC').replace(/\(.*?\)|\s+/g, '').toLowerCase(), tel = x.tel ? ` · 부모님 번호 끝자리 ${esc(x.tel)}` : '';
  const on = S.busy.ach, off = on && on.k === a.k ? ' disabled' : '';
  return `<div class="banner ok">어셔에서 찾은 학생: <b>${esc(x.name)}</b>${nm(a.name) === nm(x.name) ? '' : ' (선생님이 아이디를 확인한 학생)'} · ${esc(x.cls)}${tel}</div>
    <label class="field">어느 날 성취표로 보낼까요?<select id="achPick"${off}>${a.days.map((y, i) => `<option value="${i}"${i === a.pick ? ' selected' : ''}>${achDay(y)} · ${y.text == null ? '아직 안 보냄' : '이미 보냄'}${a.days.some(z => z.cls !== y.cls) ? ` · ${esc(y.cls)}` : ''}</option>`).join('')}</select></label>
    ${had || a.note ? `<label class="field">이 날짜에 이미 보낸 코멘트예요. 지우면 부모님 화면에서도 없어져요<textarea id="achNote" rows="4"${off}>${esc(a.note)}</textarea></label>` : ''}
    ${t && !mine ? '<div class="banner warn" role="status">점수가 바뀌어서 해설을 새 점수로 다시 썼어요.</div>' : ''}
    ${lost.map(([id, l, v]) => `<details class="rvwx" id="${id}"><summary>${l}</summary><div style="white-space:pre-wrap;margin-top:10px">${esc(v)}</div></details>`).join('')}
    <div class="stack letter"><b>${had || a.note ? '그 아래에 붙는 결과' : '부모님께 가는 글'}</b>
      <div id="achHead">${esc(parentHead(d))}</div>
      <label class="field"><span class="note">해설 (${mine ? '직접 고친 글이에요' : same ? '지난번에 보낸 글이에요' : '이번 시험 점수로 쓴 초안이에요'}. 여기만 고칠 수 있어요)</span><textarea id="achSay" rows="12"${off}>${esc(a.say)}</textarea></label>
      <div id="achRes">${esc(parentTail(d))}</div></div>
    ${a.msg ? `<div class="banner ${a.ok ? 'ok' : 'bad'}" id="achMsg" role="status">${esc(a.msg)}</div>` : ''}
    ${!x.tel ? '<div class="banner warn">어셔에 부모님 번호가 없어서 성취표로는 보낼 수 없어요. 아래 그림으로 보내 주세요.</div>' : `${achPrev(a, x)}<div><button class="btn primary" id="achBtn" data-act="achAsk"${on ? ' disabled' : ''}>${off ? '보내는 중…' : on ? '앞 학생에게 보내는 중…' : '성취표로 보내기'}</button></div>
    ${x.text == null ? '' : '<span class="note">이 날짜는 이미 보냈어요. 다시 보내면 부모님께 알림이 한 번 더 갈 수 있어요.</span>'}`}`;
}
function parentBox(f) {
  const d = parentData(f), open = S.pcard === f.k;
  if (!d) return `<p class="note" style="margin:0">${f.left.length ? '남은 부분을 다 풀면' : '점수가 다 나오면'} 부모님께 결과를 보낼 수 있어요.</p>`;
  const btn = `<div><button class="btn${open ? '' : ' primary'}" id="pcardBtn" data-act="pcard" aria-expanded="${open}">${open ? '닫기' : '부모님께 결과 보내기'}</button></div>`; if (!open) return btn;
  const url = parentCard(d), file = `${d.name.replace(/[\\/:*?"<>|]/g, '')}_TOEFL_Mock_${f.no}.png`, share = canShareFile(parentFile(url, file));
  return `${btn}<div class="part stack" id="pcard" style="gap:10px"><div class="banner warn" id="pcardMsg" role="status"${parentWait() ? '' : ' hidden'}>${parentWait()}</div>
    ${!f.half && f.n < 4 ? '<span class="note">라이팅·스피킹에 AI가 채점한 점수가 있어요. 보내기 전에 글과 녹음을 한 번 확인해 주세요.</span>' : ''}
    <div class="stack" id="achBox" style="gap:10px">${achForm(d)}</div>
    <details class="rvwx" id="pimg"${S.pimg ? ' open' : ''}><summary>그림으로 보내기 (카톡·문자)</summary><div class="stack" style="gap:10px;margin-top:10px">
      <img src="${url}" alt="${esc(`${d.name} ${d.title}: ${(d.T ? [`Total ${f1(d.T)}`] : []).concat(d.parts.map(p => `${p.l} ${f1(p.v)}`)).join(', ')}`)}" style="width:100%;max-width:360px;border:1px solid var(--line)">
      <div class="toolbar">${share ? `<button class="btn" data-act="pcardShare" data-file="${esc(file)}">카톡·문자로 보내기</button>` : ''}<a class="btn" style="text-decoration:none" data-act="pcardSave" href="${url}" download="${esc(file)}">그림 저장</a></div>
      <span class="note">아이폰 사진 앱에 저장하려면 그림을 길게 누르세요.</span></div></details></div>`;
}
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-act]'); if (!b) return; const act = b.dataset.act;
  if (act === 'pcard') { if (S.pcard === S.fullSel) { S.pcard = null; render(); } else { S.pcard = S.fullSel; achLoad(fullRuns().find(f => f.k === S.fullSel)); } }
  else if (/^(pcardS|achAsk)/.test(act) && parentWait()) { ev.preventDefault(); parentSay(undefined, true); }
  else if (act === 'pcardShare') navigator.share({ files: [parentFile(document.querySelector('#pcard img').src, b.dataset.file)] }).catch(e => { if (e.name !== 'AbortError') parentSay('공유 창을 열지 못했어요. 그림을 길게 눌러 사진 앱에 저장한 다음 보내 주세요.', true); });
  else if (act === 'achAsk') {
    const a = S.ach, base = parentText(a.d, ''), x = a.days[a.pick], text = achText(a); a.msg = '';
    S.confirm = { title: `${x.name} 학생 부모님께 보낼까요?`, text: `${achDay(x)} ${x.cls} 성취표의 코멘트로 넣고, 끝자리 ${x.tel} 번호로 보내요. 보낸 뒤에는 되돌릴 수 없어요.${x.text == null ? '' : ' 이미 보낸 날이라 알림이 한 번 더 갈 수 있어요.'}`, label: '보내기', fn: async () => {
      S.busy.ach = a; render(); let moved, asked;
      try {
        // 화면을 연 뒤에 다른 기기에서 채점을 고쳤을 수 있다
        moved = await achGrades(); const f = fullRuns(true).find(f => f.k === a.k), d = f && parentData(fullScored(f)); if (!d || parentText(d, '') !== base) throw new Error('그사이 점수가 바뀌어서 보내지 않았어요. 새 점수를 확인하고 다시 보내 주세요.');
        asked = true; await call('achSend', { name: a.name, cls: a.cls, ce: x.ce, date: x.date, was: x.text, text }); x.text = text; delete achNotes[achKey(a, x)]; delete achTried[achKey(a, x)]; if (achTyped[a.k]) delete achTyped[a.k].old; a.ok = true; a.msg = `${achDay(x)} 성취표로 보냈어요.`;
      } catch (e) { a.ok = false; const cut = asked && /^서버(에 연결| 응답)|^보냈는지 확인하지/.test(e.message); if (cut) achTried[achKey(a, x)] = text; a.msg = cut ? '보냈는지 확인하지 못했어요. 이미 갔을 수 있으니 다른 날로 보내지 말고, 닫았다가 다시 열어 주세요. 갔는지 알려 드려요.' : e.message; }
      delete S.busy.ach; if (moved && S.tab === 'full') render();
      // 결과는 누른 자리에 보인다. 닫았다가 다시 연 같은 시험이면 어셔에서 새로 읽고, 다른 학생이면 적던 칸은 두고 단추만 푼다
      const box = document.getElementById('achBox'), b = document.getElementById('achBtn'), here = box && S.ach === a, modal = () => document.querySelector('.modal');
      if (here) achShow(); else if (S.ach !== a && S.ach.k === a.k) { if (box) achLoad(fullRuns(true).find(f => f.k === a.k)); else S.pcard = null; } else if (b) { b.disabled = false; b.textContent = '성취표로 보내기'; }
      if (here || a.ok) return;
      // 다른 데로 갔으면 못 보낸 것만 창으로 알린다. 화면을 다시 그리지 않는다: 다른 탭에서 적던 것이 지워진다
      if (modal()) modal().remove(); S.confirm = { title: `${a.name} 학생 성취표를 확인해 주세요`, text: a.msg, label: '확인', info: true, fn: () => modal() && modal().remove() };
      document.getElementById('app').insertAdjacentHTML('beforeend', viewConfirm());
    } }; render();
  }
});
document.addEventListener('input', ev => {
  const a = S.ach, v = ev.target.value; if (ev.target.id === 'achNote') { const x = a.days[a.pick]; a.note = v; achNotes[achKey(a, x)] = { was: x.text, text: v }; }
  if (ev.target.id === 'achSay') { const t = achTyped[a.k], base = parentText(a.d, ''); achTyped[a.k] = { base, text: v, old: t && (t.base === base ? t.old : t.text) }; a.res = parentText(a.d, v); }
  if (/^ach(Note|Say)$/.test(ev.target.id)) { const p = document.getElementById('achPv'); if (p) p.value = achText(a); }
});
document.addEventListener('change', ev => { if (ev.target.id === 'achPick') { S.ach.pick = +ev.target.value; S.ach.msg = ''; render(); } });
document.addEventListener('toggle', ev => { if (ev.target.id === 'pimg') S.pimg = ev.target.open; }, true);
