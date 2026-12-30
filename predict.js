// 예상 점수: 최근 60일에 이 사이트에서 푼 모의고사와, 선생님이 적은 학원 모의고사·실제 점수로 다음 실제 TOEFL 점수(과목마다 1.0–6.0)를 예상한다. 관리자 페이지와 서버(Code.gs 끝에 이 파일을 그대로 붙여 둔다)가 같이 쓴다. 고치면 두 곳을 함께 고친다 (predict_check.js가 같은지 본다).
// 실제 시험 206번(학생 160여 명)의 평균과 공분산으로 만든 식이다: 아는 칸만 놓고 모르는 네 과목을 채운다. 표에는 학생 정보가 없다.
const PRED = {
  v: 5,  // 식을 바꾸면 올린다 (저장한 예상과 실제 점수를 견줄 때 어느 식인지 알게)
  // 모듈 난이도 (클수록 어렵다): 어셔 기록 7,449줄과 이 사이트 기록 154줄을 한 자에 놓고 구했다. 없는 모듈은 b0 (Module 1, 2의 평균)
  b: {
    R: {"1-0":-0.47,"1-1":0.15,"2-0":-0.19,"2-1":-0.83,"3-0":-0.35,"3-1":-0.24,"4-0":-0.71,"4-1":-0.33,"5-0":-0.4,"5-1":-0.16,"6-0":-0.04,"6-1":-0.57,"7-0":-0.42,"7-1":-0.13,"8-0":-0.71,"8-1":-0.46,"9-0":-0.23,"9-1":-0.57,"10-0":-0.63,"10-1":-0.6,"12-0":-0.47,"16-0":-0.6,"16-1":0.22,"20-1":-0.54,"26-0":-0.84,"26-1":-0.84,"27-0":-0.56,"27-1":0.04,"28-0":-0.46,"28-1":0.43,"29-0":-0.67,"29-1":-0.44,"30-0":-0.66,"30-1":-0.72,"31-0":-1.02,"31-1":-0.31,"32-0":-1.01,"32-1":-0.93,"33-0":-1.06,"33-1":-0.68,"34-0":-0.6,"34-1":-0.65,"37-0":-0.61,"37-1":0.5,"38-0":-0.89,"38-1":-0.52,"39-0":-0.7,"39-1":0.07,"40-0":-0.54,"40-1":-0.73,"41-0":-0.59,"41-1":-0.73,"42-0":-0.54,"42-1":0.32,"43-0":-0.45,"43-1":-0.11,"44-0":-0.62,"44-1":-0.53,"45-0":-0.74,"45-1":-0.32,"46-0":-1.13,"46-1":-1.07,"48-0":-0.35,"49-0":-0.74,"49-1":-0.28,"50-0":-0.56,"50-1":-0.43,"51-0":-0.44,"51-1":-0.15},
    L: {"new-1-0":-0.32,"new-1-1":0.71,"new-2-0":0.06,"new-2-1":-0.02,"new-3-0":-0.3,"new-3-1":-0.69,"new-4-0":-0.23,"new-4-1":-0.13,"new-5-0":-0.31,"new-5-1":-0.42,"new-6-0":-0.18,"new-6-1":-0.52,"new-7-0":-0.36,"new-7-1":0.1,"new-8-0":-0.67,"new-8-1":0.04,"new-9-0":-0.7,"new-9-1":-0.44,"new-12-0":-0.3,"new-12-1":0.09,"new-17-0":-0.05,"new-20-0":-0.13,"new-20-1":0.2},
    W: {"3":-0.5,"4":-1.48,"6":-0.91,"7":-0.25,"8":-1.72,"9":-2.15,"10":-1.04,"11":-0.54,"13":-1.06,"14":-0.87,"15":-2.35,"16":-1.37,"17":-0.22,"18":-1.57,"19":-1.76,"20":-2.17,"21":-0.85,"22":-1.41,"24":-1.07,"26":-0.1,"30":-0.92,"32":-0.9,"37":-0.29,"38":-0.87,"39":-0.87,"40":-0.1,"41":-0.65,"44":-2.58,"45":-2.44,"46":-2.02,"47":-0.83} },
  b0: {"R":[-0.6,-0.36],"L":[-0.29,-0.1],"W":[-1.16]},
  // b에 없는 세트의 난이도: now(푼 학생들로 measure가 잰 값. 서버가 저장해 두고 넣는다) → est(문제를 읽고 어림한 값) → b0. 난이도를 아는 모듈을 가려 놓고 재 보니 어림은 Module 2에서만 b0보다 나았다 (오차 0.40 → 0.35)
  now: { R: {}, L: {}, n: {} },
  est: { R: {"54-1":-0.3,"55-1":-0.21,"56-1":-0.37}, L: {"new-40-1":-0.34,"new-41-1":-0.05,"new-42-1":0.1} },
  // measure에 쓰는 분산: tau 처음 값이 틀리는 정도(크게 틀린 시험도 푼 학생들을 따라가게 어셔 책 사이의 차이보다 넉넉히), day 학생이 그날 그 세트에서 따로 흔들리는 정도
  tau: { R: .12, L: .1 }, day: { R: .21, L: .036 },
  mu: {"R":0.184,"L":0.514,"W":0.108},
  // 적게 풀수록 학원 평균(m) 쪽으로 당긴다: k문제를 풀면 절반만 믿는다. t2 학생마다 실력이 다른 정도(분산), nm 식을 만든 학생들이 푼 문제 수의 가운데값
  m: { R: .8, L: .52, W: .41 }, k: { R: 100, L: 50, W: 40 }, t2: { R: 0.259, L: 0.277, W: 0.378 }, nm: { R: 459, L: 226, W: 130 },
  // 어셔 학생이 세트를 풀고 60일 안에 실제 시험을 본 짝(리딩 609, 리스닝 394)으로 그 학생을 빼고 재서 정한 두 식. 가운데로만 몰리지 않게 넓힌다
  // one 이 세트만 보는 점수(학생에게 보인다) = a + b × 그 과목 실력: 0.5점 안이 리딩 73 · 리스닝 71, 1.0점 안이 92 · 94 (100번 중)
  // set 전에 푼 세트와 학원 점수까지 보는 예상(선생님만) = a + b × 큰 식의 과목 점수: 0.5점 안이 79 · 76
  one: { R: [3.024, 2.353], L: [3.596, 1.744] }, set: { R: [-3.827, 1.874], L: [-2.656, 1.533] },
  // 풀 모의고사에서 푼 리딩·리스닝은 반올림하기 전에 이만큼 뺀다. 아래 실제 시험 85번에서 총점이 높게 나와서다: 평균 차이 0.29 → 0.26, 실제 총점이 4.0 이하인 33번의 치우침 +0.36 → +0.24. 이 시험만 보는 점수는 0.5점 안이 88 → 91번, 치우침 +0.56 → +0.50. 평소 세트는 치우치지 않아서 빼지 않는다
  cut: .15,
  // 칸 순서: 실제 점수 R L S W, 실력 R L 재배열, 모의고사 R L S W, 이전 실제 점수 R L S W. cov는 아래 삼각형
  mean: [4.728,4.834,4.229,4.434,.805,.509,.406,5.022,4.914,3.695,3.795,4.513,4.551,3.941,3.748],
  cov: [[.4883],[.2519,.639],[.1733,.2535,.5777],[.1691,.2519,.2651,.7783],[.1374,.1214,.1254,.1148,.1437],[.1246,.166,.1238,.1186,.0887,.181],[.1125,.1132,.0844,.125,.0716,.0811,.1588],[.1418,.1846,.1547,.1602,.0781,.0903,.0676,.3546],[.1699,.2237,.1748,.1782,.0979,.1297,.0916,.1684,.5261],[.1959,.297,.3436,.284,.1265,.1648,.1038,.1347,.1759,1.1687],[.1295,.1702,.107,.1676,.0566,.0739,.1074,.1301,.197,-.0493,.8263],[.1311,.1576,.1308,.1172,.0674,.0854,.0482,.0938,.1253,.1614,.0607,.4169],[.1926,.3015,.225,.2439,.0966,.1421,.1014,.1557,.1989,.264,.1684,.1527,1.068],[.0979,.1569,.1913,.1575,.0605,.0765,.0494,.1025,.1306,.1807,.1019,.0716,.1652,.5926],[.1433,.2004,.208,.2538,.092,.1188,.1007,.112,.1376,.2127,.1252,.1018,.216,.1354,1.1673]],
  // 풀 모의고사의 스피킹·라이팅에만 쓰는 표: 위 칸 뒤에 채점 네 칸(이메일 토론 인터뷰 따라 말하기, 6.0 만점)을 더했다. 어셔의 AI 채점으로 만들어서, 선생님 채점이 그보다 후하거나 짜면 그만큼 어긋난다
  // 라이팅은 글 채점만, 스피킹은 말 채점만 본다. 식만 쓰면 글을 2.0으로 채점해도 3.5쯤 나와서, 라이팅은 채점을 lam만큼 바로 섞는다 (정확도는 그대로다)
  // 네 과목을 다 풀고 60일 안에 본 실제 시험 85번(학생 73명)에서 그 학생을 빼고 잰 0.5점 안: 스피킹 81 · 라이팅 73 · 총점 93, 학원 점수가 없으면 79 · 72 · 88 (100번 중)
  // 그 85번 가운데 실제 라이팅이 3.5 이하인 26번은 평균 1점쯤 높게 나왔다. 그 학생들도 연습 글 채점은 낮지 않아서 (실제 3.0인 학생 4.7, 5.0인 학생 4.65) 식을 바꿔도 줄지 않는다
  lam: .3,
  full: { mean: [4.7353,4.8598,4.2353,4.4741,.8141,.5148,.4128,5.031,4.8992,3.7402,3.8587,4.5611,4.4736,3.9434,3.7963,4.7165,4.445,4.6526,4.6538],
    cov: [[.4947],[.2581,.6428],[.1929,.2664,.5959],[.1937,.276,.2873,.7796],[.1287,.1109,.1143,.1047,.1433],[.1134,.1498,.1073,.1072,.0865,.178],[.1097,.1098,.0812,.1238,.0676,.0767,.1561],[.1657,.1976,.1828,.1843,.0915,.0913,.0779,.3977],[.1657,.2084,.1598,.1646,.0823,.1111,.0808,.1462,.4261],[.2323,.3241,.3575,.2924,.1323,.1521,.1005,.1648,.1481,1.2231],[.1765,.2007,.1646,.2223,.0811,.0867,.1166,.1836,.2026,.0268,.9049],[.1336,.1534,.1302,.1195,.0614,.0755,.0465,.0943,.11,.1623,.0839,.3919],[.2075,.2858,.2354,.2616,.106,.1346,.1091,.1795,.1767,.2683,.2085,.1682,1.0501],[.1219,.1803,.2195,.1958,.0736,.0821,.0572,.1396,.1298,.2034,.1524,.0842,.1769,.669],[.1522,.219,.2409,.2623,.097,.1111,.1063,.1702,.1401,.2246,.1889,.0927,.2757,.2133,1.2347],[.0829,.0706,.1551,.199,.0948,.0491,.0578,.1433,.0567,.1022,.1589,.0297,.1439,.1375,.1535,.6048],[.1083,.1153,.1155,.1793,.0889,.0556,.0829,.1451,.1063,.1627,.1078,.084,.1093,.1074,.1844,.1421,.9395],[.0499,.052,.0749,.0923,.0452,.035,.0352,.0699,.0302,.0823,.0544,.0299,.08,.0574,.0867,.0909,.0714,.1512],[.1529,.1418,.1665,.0534,.1041,.0666,.0541,.1176,.1051,.3248,.0484,.0929,.1055,.0717,.1095,.0491,.3135,.074,1.0816]] },
  // 유형별 평균 정답률(%): 실제 그 과목 점수가 4.0 이하, 4.5, 5.0, 5.5 이상인 학생
  ref: {"w":[73,77,78,85],"r":[68,72,73,81],"response":[79,82,84,88],"conversation":[76,77,81,85],"announcement":[66,67,70,76],"talk":[68,71,75,82]}
};
const DAY = 864e5, sig = x => 1 / (1 + Math.exp(-x)), base = (x, mi) => PRED.b0[x][mi] || PRED.b0[x][0], diffOf = (x, k, mi) => PRED.b[x][k] ?? (PRED.now[x] || {})[k] ?? (PRED.est[x] || {})[k] ?? base(x, mi);
// 한 회차를 다 푼 기록만 쓴다: 모듈마다 처음 제대로 푼(70% 이상 답한) 기록 하나(full: 지금 점수를 내는 풀 모의고사 ID. 그 시험만은 비운 것도 틀린 것으로 센다), 리딩·리스닝은 두 모듈이 다 있어야 한다. 모아 풀기·일부만 푼 기록·예전 형식(TPO)은 뺀다
// shortcut: 모아 풀기에서 먼저 본 빈칸도 그 세트에서 그대로 센다 (정답률이 7%p쯤 높지만 총점은 0.1도 안 달라진다). 모아 풀기를 훨씬 많이 하게 되면 그 문항을 뺀다
function predMods(runs, now, days = 60, full = '') {
  const m = new Map(), both = {};
  [...runs].sort((a, b) => a.finishedAt - b.finishedAt).forEach(a => {
    if (a.practice || a.voc || a.sp || !a.rows || (a.secs && a.secs.length)) return;
    const x = a.wr ? 'W' : a.lc ? (/^new-/.test(a.lc.id) ? 'L' : '') : a.testId <= 1000 ? 'R' : '', id = a.wr ? a.wr.id : a.lc ? a.lc.id : a.testId, by = {};
    if (!x) return;
    a.rows.forEach(r => { const k = x === 'W' ? id : id + '-' + r.mi; if (x !== 'W' || r.kind === 'b') (by[k] = by[k] || []).push(r); });
    Object.entries(by).forEach(([k, rows]) => { if (!m.has(x + k) && ((full && a.full === full) || rows.filter(r => r.given).length >= rows.length * .7))
      m.set(x + k, { x, set: x + id, full: a.full || '', rows, at: a.finishedAt, n: rows.length, ok: rows.filter(r => r.ok).length, key: k, b: diffOf(x, k, rows[0].mi) }); });
  });
  const ms = [...m.values()].filter(v => v.at >= now - days * DAY); ms.forEach(v => { both[v.set] = (both[v.set] || 0) + 1; });
  return ms.filter(v => v.x === 'W' || both[v.set] === 2);
}
// 난이도를 뺀 실력: 0이 학원 평균 (정답 수를 가장 잘 설명하는 값, 자료가 적으면 0 쪽으로 당긴다)
function ability(ms, mu) {
  let t = 0;
  // 한 번에 1 넘게 움직이지 않는다 (거의 다 맞거나 틀린 기록에서 튀지 않게)
  for (let i = 0; i < 30; i++) { let g = -t / 1.44, h = 1 / 1.44; ms.forEach(m => { const p = sig(mu + t - m.b); g += m.ok - m.n * p; h += m.n * p * (1 - p); }); t += Math.max(-1, Math.min(1, g / h)); }
  return t;
}
// 거의 비운 시험(q가 1 아래)은 전에 잘한 기록이 점수를 받쳐 주지 못하게 1.0까지 내린다. q는 찍어도 나올 만큼(정답률 28%)이나 채점 3.0에 견준 비율
const empty = (v, q) => (q < 1 ? Math.min(v, 1 + 2.5 * q) : v);
const half = v => Math.floor(Math.min(6, Math.max(1, v)) * 2 + .5) / 2;  // 0.5 단위, 딱 가운데는 올림 (ETS 총점 규칙)
// 아는 칸 x({ 칸 번호: 값 })로 모르는 네 과목을 채운다: { p: [R, L, S, W], v: 네 과목 평균의 분산, g: { 칸 번호: 그 칸이 1 오를 때 평균이 오르는 만큼 } }
function condition(x, P = PRED) {
  const C = (i, j) => P.cov[Math.max(i, j)][Math.min(i, j)], o = Object.keys(x).map(Number), n = o.length;
  // A·K = B 를 푼다 (A: 아는 칸끼리, B: 아는 칸과 네 과목)
  const A = o.map(i => [...o.map(j => C(i, j)), ...[0, 1, 2, 3].map(j => C(i, j))]);
  for (let c = 0; c < n; c++) {
    let b = c; for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[b][c])) b = r;
    [A[c], A[b]] = [A[b], A[c]];
    for (let r = 0; r < n; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let q = c; q < n + 4; q++) A[r][q] -= f * A[c][q]; }
  }
  const K = o.map((_, r) => [0, 1, 2, 3].map(j => A[r][n + j] / A[r][r])), g = {}; let v = 0;
  o.forEach((i, r) => { g[i] = K[r].reduce((s, k) => s + k, 0) / 4; });
  for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) v += (C(a, b) - o.reduce((s, i, r) => s + K[r][a] * C(i, b), 0)) / 16;
  return { p: [0, 1, 2, 3].map(j => P.mean[j] + o.reduce((s, i, r) => s + K[r][j] * (x[i] - P.mean[i]), 0)), v, g };
}
const dayMs = d => Date.parse(d + 'T00:00:00+09:00'), total4 = s => half((s.R + s.L + s.S + s.W) / 4), COLS = ['R', 'L', 'S', 'W'];
// 학원 평균 쪽으로 당긴 실력 (n: 문제 수)
const pull = (s, ms, n) => PRED.m[s] + (ability(ms, PRED.mu[s]) - PRED.m[s]) * n / (n + PRED.k[s]);
// 난이도를 모르는 세트(PRED.b에 없는 것)를 끝까지 푼 학생 모두로 잰다: 앞뒤 90일에 푼 다른 세트의 실력으로(없으면 학원 평균으로 보고 덜 믿는다) 예상한 것보다 덜 맞았으면 그만큼 어렵다. 적게 풀었을수록 처음 값(est, 없으면 b0) 쪽에 머문다
// people: 학생마다 그 학생의 기록 전부. 낸 값 { R: { '54-0': … }, L, n: { 'R54': 난이도를 잰 학생 수 } }을 PRED.now에 넣어 쓴다
// 실제 시험 85번에서 난이도를 가리고 12명으로 재 보니 (모의고사 점수가 0.5점 안인 비율): 처음 값이 맞으면 91번 그대로, 리딩·리스닝이 둘 다 0.5만큼 더 쉬우면 80 → 88번 (전에는 다른 세트도 푼 학생만 셌다). 본인 기록은 넣으나 빼나 같아서 넣는다
// shortcut: 다른 세트를 안 푼 학생을 모두 평균으로 본다. 한 반만 푼 시험은 그 반이 약하면 어렵게, 잘하면 쉽게 잡힌다 (12명의 평균 실력이 0.5~0.8 다르면 난이도가 0.2~0.5 어긋나고, 리딩·리스닝 점수의 30~70%가 0.5점 움직인다). 다른 반도 풀면 줄어든다
function measure(people) {
  const by = {}, out = { R: {}, L: {}, n: {} };
  people.forEach(runs => {
    const all = predMods(runs, Date.now(), Infinity).filter(m => m.x !== 'W').map(m => ({ ...m, b: PRED.b[m.x][m.key] ?? PRED.est[m.x][m.key] ?? base(m.x, m.rows[0].mi) }));
    new Set(all.map(m => m.set)).forEach(k => {
      const own = all.filter(m => m.set === k && !(m.key in PRED.b[m.x])); if (!own.length) return;
      const x = own[0].x, ms = all.filter(m => m.x === x && m.set !== k && Math.abs(m.at - own[0].at) <= 90 * DAY), n = ms.reduce((a, m) => a + m.n, 0);
      const t = PRED.mu[x] + pull(x, ms, n);
      let e = 0, v = 0; own.forEach(m => { const p = sig(t - m.b); e += m.n * p - m.ok; v += m.n * p * (1 - p); });
      const w = 1 / (1 / v + PRED.t2[x] * PRED.k[x] / (n + PRED.k[x]) + PRED.day[x]), s = by[k] = by[k] || { x, w: 0, d: 0, n: 0, own };
      s.w += w; s.d += w * Math.max(-1, Math.min(1, e / v)); s.n++;  // 대충 푼 한 명이 난이도를 끌고 가지 않게 ±1까지만
    });
  });
  Object.entries(by).forEach(([k, s]) => { out.n[k] = s.n; s.own.forEach(m => { out[s.x][m.key] = Math.round((m.b + s.d / (s.w + 1 / PRED.tau[s.x])) * 100) / 100; }); });
  return out;
}
// 그날(at)까지 나온 점수를 x에 넣는다: 모의고사는 60일 안의 평균, 실제 점수는 180일 안의 가장 최근 것 (식을 만든 자료가 그 안이다)
function known(scores, at, x) {
  const since = (kind, d) => scores.filter(s => s.kind === kind && dayMs(s.date) <= at && dayMs(s.date) >= at - d * DAY), mock = since('mock', 60), prev = since('real', 180).sort((a, b) => dayMs(b.date) - dayMs(a.date))[0] || null;
  COLS.forEach((c, i) => { if (mock.length) x[7 + i] = mock.reduce((s, m) => s + m[c], 0) / mock.length; if (prev) x[11 + i] = prev[c]; });
  return { mock, prev };
}
// 세트(own: 그 모듈들)를 다 푼 때의 칸 x (more: 함께 본 다른 세트 수. 같은 풀 모의고사의 다른 과목은 빼고 센다): 이 세트를 가장 크게 보고, 그 전 90일에 푼 다른 세트는 반만(30일마다 다시 반), 그때까지 나온 학원 점수도 넣는다. 나중에 푼 것은 안 봐서 점수가 뒤에 바뀌지 않는다 (다른 세트는 두 모듈을 다 그 전에 푼 것만)
function seen(all, own, scores, at = Math.max(...own.map(m => m.at))) {
  const x = {}, more = new Set(), full = own.length ? own[0].full : '';
  ['R', 'L'].forEach((t, i) => {
    const ms = all.filter(m => m.x === t && (own.includes(m) || (m.at > at - 90 * DAY && all.every(o => o.set !== m.set || o.at <= at)))).map(m => { const w = own.includes(m) ? 1 : .5 ** (1 + (at - m.at) / DAY / 30); if (w < 1 && !(full && m.full === full)) more.add(m.set); return { b: m.b, ok: m.ok * w, n: m.n * w }; });
    if (ms.length) x[4 + i] = pull(t, ms, ms.reduce((a, m) => a + m.n, 0));
  });
  const e = known(scores, at, x);
  return { x, at, more: more.size, known: !!(e.mock.length || e.prev) };
}
// 두 모듈을 다 푼 세트마다 그 과목 점수: { 'R45': { score, ok, n, full 풀 모의고사에서 푼 세트면 그 ID }, 'Lnew-9': … }
// scores가 null이면 그 세트에서 푼 것만 본다: 학생에게는 이 점수만 보인다. 아니면 전에 푼 세트와 학원 점수까지 본 예상(선생님만)이고, 더 볼 것이 없으면 둘이 같다
function setScores(runs, scores = [], full = '') {
  const all = predMods(runs, Date.now(), Infinity, full).filter(m => m.x !== 'W'), out = {};
  new Set(all.map(m => m.set)).forEach(k => {
    const own = all.filter(m => m.set === k), s = own[0].x, sum = f => own[0][f] + own[1][f], mock = own[0].full || own[1].full, e = scores && seen(all, own, scores);
    const [[a, b], v] = e && (e.more || e.known) ? [PRED.set[s], condition(e.x).p[s === 'R' ? 0 : 1]] : [PRED.one[s], pull(s, own, sum('n'))];
    out[k] = { score: half(empty(a - (mock ? PRED.cut : 0) + b * v, sum('ok') / sum('n') / .28)), ok: sum('ok'), n: sum('n'), full: mock };
  });
  return out;
}
// 그때(at)까지 60일 동안 푼 재배열을 x에 더한다
function withBuild(x, ms, at) {
  const w = ms.filter(m => m.x === 'W' && m.at <= at && m.at > at - 60 * DAY);
  if (w.length) x[6] = pull('W', w, w.reduce((s, m) => s + m.n, 0));
  return x;
}
// 채점 두 개로 낸 라이팅(W: a 이메일, b 토론) 또는 스피킹(S: a 인터뷰, b 따라 말하기) 점수. 하나라도 없으면 null
function taskScore(s, a, b, x) {
  if (!a || !b) return null;
  const [i, j, lam] = s === 'W' ? [15, 3, PRED.lam] : [17, 2, 0], M = PRED.full.mean;
  return half(empty((1 - lam) * condition({ ...x, [i]: a, [i + 1]: b }, PRED.full).p[j] + lam * (M[j] + (a + b - M[i] - M[i + 1]) / 2), ((a + b) / 2 - 1) / 2));
}
// 평소에 통째로 푼 라이팅·스피킹 한 회차(at에 냄)의 점수. runs에 그 기록만 넣으면 그 회차만 본 점수(학생에게 보인다), 다 넣으면 그때까지 푼 다른 과목과 학원 점수까지 본 예상(선생님만)
function essayScore(s, a, b, at, runs, scores = []) { const ms = predMods(runs, Date.now(), Infinity); return taskScore(s, a, b, withBuild(seen(ms, [], scores, at).x, ms, at)); }
// 풀 모의고사 ID에는 과목마다 푸는 회차가 들어 있다: 'f리딩_리스닝_라이팅_스피킹-…'은 네 과목(다섯 부분), 'h리딩_리스닝-…'은 두 과목(세 부분), 'r리딩-…'은 리딩만(두 부분). 이름은 리딩 번호로 부른다
const fullNos = id => id.slice(1).split('-')[0].split('_'), fullNo = id => fullNos(id)[0], fullLen = id => ({ r: 2, h: 3 }[id[0]] || 5);
// 그 시험의 채점: 선생님이 적은 것이 먼저, 빈 칸은 AI 채점(wr·sp: 그 시험에서 낸 기록의 { a, b })
const gradesFor = (g, wr, sp) => ({ E: (g && g.E) || (wr && wr.a), D: (g && g.D) || (wr && wr.b), I: (g && g.I) || (sp && sp.a), N: (g && g.N) || (sp && sp.b) });
// 풀 모의고사 하나의 6.0 만점 점수 { R, L, S, W, T }: 채점이 안 된 과목, 보지 않은 과목과 총점은 null. 고른 시험의 리딩이나 리스닝이 덜 됐으면 null
// scores가 null이면 그 시험에서 푼 것만으로 낸 「모의고사 점수」: 학생에게는 이것만 보인다 (실제 총점과 0.5점 안이 100번 중 91번). 아니면 전에 푼 것과 학원·실제 점수까지 본 「예상 점수」: 선생님만 본다 (93번)
// runs: 그 학생 기록 전부 (full: 풀 모의고사 ID), g: 채점 { E 이메일, D 토론, I 인터뷰, N 따라 말하기 }. 전에 풀어 본 회차여도 이 시험에서 낸 답으로 센다
function fullScore(id, runs, scores = [], g = {}) {
  const [r, l, w] = fullNos(id), key = r => (r.lc ? r.lc.id : r.wr ? 'W' + r.wr.id : r.testId), own = runs.filter(r => r.full === id), mine = new Set(own.map(key));
  const all = scores ? [...own, ...runs.filter(r => r.full !== id && !mine.has(key(r)))] : own, ms = predMods(all, Date.now(), Infinity, id), sets = setScores(all, scores, id), R = sets['R' + r], L = sets['Lnew-' + l];
  if (!R || (l && !L)) return null;
  const { x, at } = seen(ms, ms.filter(m => ['R' + r, 'Lnew-' + l, 'W' + w].includes(m.set)), scores || []); withBuild(x, ms, at);
  const out = { R: R.score, L: L ? L.score : null, S: taskScore('S', g.I, g.N, x), W: taskScore('W', g.E, g.D, x) };
  return Object.assign(out, { T: out.S && out.W ? total4(out) : null });
}
// scores: 선생님이 적은 점수 [{ kind: 'mock'(학원 모의고사) | 'real'(실제 시험), date: 'YYYY-MM-DD', R, L, S, W }]
// { n: 과목별 문항 수, sets: 과목별로 다 푼 회차 수, mock: 쓴 모의고사 수, prev: 쓴 이전 실제 점수, score: { T, R, L, W, S, raw 반올림 전 총점, lo, hi 범위, w 범위 반폭, weak 자료가 적음 } 또는 null(자료 부족), types: 유형별 정답률 (20문제 이상 푼 유형만) }
function predict(runs, now, scores = []) {
  const ms = predMods(runs, now), of = x => ms.filter(m => m.x === x), n = {}, sets = {}, x = {}, cols = COLS;
  ['R', 'L', 'W'].forEach((s, i) => { n[s] = of(s).reduce((a, m) => a + m.n, 0); sets[s] = of(s).length / (s === 'W' ? 1 : 2); if (n[s]) x[4 + i] = pull(s, of(s), n[s]); });
  const { mock, prev } = known(scores, now, x);
  const q = condition(x), raw = q.p.reduce((s, v) => s + v, 0) / 4;
  // 80% 범위. 적게 풀수록 실력을 덜 믿을 수 있는 만큼 넓힌다. 0.5 단위로 맞춘 범위(lo~hi)에는 지난 시험에서 열에 아홉이 들었다
  const w = 1.2816 * Math.sqrt(q.v + ['R', 'L', 'W'].reduce((s, c, i) => s + (4 + i in x ? q.g[4 + i] ** 2 * PRED.t2[c] * Math.max(0, PRED.k[c] / (n[c] + PRED.k[c]) - PRED.k[c] / (PRED.nm[c] + PRED.k[c])) : 0), 0));
  // 아무것도 모를 때가 ±0.73이다. 재배열만 푼 학생은 평균으로 찍는 것과 같아서 내지 않는다. 리딩·리스닝 한 회차만 풀어도 아직 큰 차이는 없어서 weak로 알린다
  const score = !sets.R && !sets.L && !mock.length && !prev ? null : { T: half(raw), raw, lo: half(raw - w), hi: half(raw + w), w, weak: w > .62 }; if (score) cols.forEach((c, i) => { score[c] = half(q.p[i]); });
  // 같은 문제를 5.5 이상 학생이 풀었을 때의 정답률과 견준다 (모듈 난이도만큼 옮겨서)
  const ty = {}; ms.forEach(m => m.x !== 'W' && m.rows.forEach(r => { const k = r.kind === 'l' ? r.type : r.kind, e = PRED.ref[k]; if (!e) return;
    const t = ty[k] = ty[k] || { k, n: 0, ok: 0, top: 0 }, p = e[3] / 100; t.n++; t.ok += r.ok ? 1 : 0; t.top += sig(Math.log(p / (1 - p)) - (m.b - (base(m.x, 0) + base(m.x, 1)) / 2)); }));
  const types = Object.values(ty).filter(t => t.n >= 20).map(t => ({ k: t.k, n: t.n, me: Math.round(t.ok / t.n * 100), top: Math.round(t.top / t.n * 100) })).sort((a, b) => (b.top - b.me) - (a.top - a.me));
  return { n, sets, mock: mock.length, prev, score, types };
}
