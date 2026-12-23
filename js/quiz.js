// ===== 刷题页 =====
let QUIZ = {
  subject: null,        // {id, name, file}
  questions: [],        // 全部题
  qMap: {},             // id -> question
  roundIds: [],         // 本轮抽出的题目 id 顺序
  index: 0,             // 当前第几题
  answered: 0,          // 本轮已答
  correct: 0,           // 本轮答对
  selected: new Set(),  // 当前选中选项
  submitted: false,     // 当前题是否已提交
  curQ: null,
  isRetry: false        // 是否单题重练
};

const LS = {
  statsKey: id => 'quiz_stats_' + id,
  wrongKey: id => 'quiz_wrong_' + id,
  progKey: id => 'quiz_progress_' + id,
  get(k, def) { try { return JSON.parse(localStorage.getItem(k)) || def; } catch { return def; } },
  set(k, v) { localStorage.setItem(k, JSON.stringify(v)); }
};

function getWrong(id) { return LS.get(LS.wrongKey(id), {}); }
function setWrong(id, w) { LS.set(LS.wrongKey(id), w); }
function getStats(id) { return LS.get(LS.statsKey(id), { totalAnswered: 0, totalCorrect: 0, completedRounds: 0 }); }
function setStats(id, s) { LS.set(LS.statsKey(id), s); }

// 错题优先抽题：未订正错题优先，其余随机
function buildRoundIds(subjectId, questions) {
  const wrong = getWrong(subjectId);
  const ids = questions.map(q => q.id);
  const unCorrected = ids.filter(id => wrong[id] && !wrong[id].corrected);
  const rest = ids.filter(id => !(wrong[id] && !wrong[id].corrected));
  shuffle(unCorrected);
  shuffle(rest);
  return [...unCorrected, ...rest];
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}

// 渲染刷题页
async function renderQuiz(subject) {
  const box = document.getElementById('quizContent');
  box.className = '';
  box.innerHTML = '加载中...';

  try {
    const res = await fetch(subject.file);
    const data = await res.json();
    QUIZ.subject = subject;
    QUIZ.questions = data.questions;
    QUIZ.qMap = {};
    data.questions.forEach(q => QUIZ.qMap[q.id] = q);
  } catch (e) {
    box.innerHTML = '题库加载失败：' + e.message;
    return;
  }

  // 检查未完成进度
  const prog = LS.get(LS.progKey(subject.id), null);
  if (prog && prog.roundIds && prog.index < prog.roundIds.length) {
    const goOn = confirm('检测到未完成的本轮进度，是否继续？\n（取消 = 重新开始新一轮）');
    if (goOn) {
      QUIZ.roundIds = prog.roundIds;
      QUIZ.index = prog.index;
      QUIZ.answered = prog.answered || 0;
      QUIZ.correct = prog.correct || 0;
      QUIZ.isRetry = false;
    } else {
      startNewRound();
    }
  } else {
    startNewRound();
  }
  renderQuestion();
}

function startNewRound() {
  QUIZ.roundIds = buildRoundIds(QUIZ.subject.id, QUIZ.questions);
  QUIZ.index = 0;
  QUIZ.answered = 0;
  QUIZ.correct = 0;
  QUIZ.isRetry = false;
  saveProgress();
}

function saveProgress() {
  if (QUIZ.isRetry) return; // 单题重练不覆盖整轮进度
  LS.set(LS.progKey(QUIZ.subject.id), {
    roundIds: QUIZ.roundIds,
    index: QUIZ.index,
    answered: QUIZ.answered,
    correct: QUIZ.correct
  });
}

function clearProgress() {
  if (QUIZ.isRetry) return;
  localStorage.removeItem(LS.progKey(QUIZ.subject.id));
}

function renderQuestion() {
  const box = document.getElementById('quizContent');
  if (QUIZ.index >= QUIZ.roundIds.length) {
    // 本轮结束
    clearProgress();
    if (!QUIZ.isRetry) {
      const stats = getStats(QUIZ.subject.id);
      stats.completedRounds = (stats.completedRounds || 0) + 1;
      setStats(QUIZ.subject.id, stats);
    }
    const title = QUIZ.isRetry
      ? `重练完成！${QUIZ.correct ? '回答正确，已标记为已订正' : '仍然答错，继续保持未订正'}`
      : `本轮已完成！答对 ${QUIZ.correct} / ${QUIZ.answered}`;
    box.innerHTML = `
      <div class="item">
        <div class="stem">${title}</div>
        <div style="margin-top:10px">
          <button class="btn" id="newRoundBtn">开始新一轮</button>
          <button class="btn light" id="wrongBtn">去错题本</button>
          <button class="btn light" id="backHomeBtn">返回主页</button>
        </div>
      </div>`;
    document.getElementById('newRoundBtn').onclick = () => { startNewRound(); renderQuestion(); };
    document.getElementById('wrongBtn').onclick = () => {
      switchPage('wrong');
      initWrongPage();
      renderWrongList();
    };
    document.getElementById('backHomeBtn').onclick = () => switchPage('home');
    return;
  }

  const qid = QUIZ.roundIds[QUIZ.index];
  const q = QUIZ.qMap[qid];
  QUIZ.curQ = q;
  QUIZ.selected = new Set();
  QUIZ.submitted = false;

  const rate = QUIZ.answered ? Math.round(QUIZ.correct / QUIZ.answered * 100) + '%' : '—';
  const typeName = { single: '单选', multiple: '多选', judge: '判断' }[q.type] || '';

  box.innerHTML = `
    <div class="item" style="margin-bottom:12px">
      <div style="font-size:12px;color:#888;margin-bottom:6px">
        ${QUIZ.subject.name} · ${typeName} · 第 ${QUIZ.index + 1} / ${QUIZ.roundIds.length} 题 ·
        已答 ${QUIZ.answered} · 本轮正确率 ${rate}
      </div>
      <div class="stem">${q.stem}</div>
      <div id="optionsBox" style="margin-top:10px"></div>
      <div id="feedback" style="margin-top:10px"></div>
      <div style="margin-top:12px">
        <button class="btn" id="submitBtn">提交</button>
        <button class="btn light" id="nextBtn" style="display:none">下一题</button>
        <button class="btn light" id="quitBtn">退出</button>
      </div>
    </div>`;

  const optBox = document.getElementById('optionsBox');
  q.options.forEach((opt, i) => {
    const letter = opt.charAt(0);
    const div = document.createElement('div');
    div.className = 'opt';
    div.style.cssText = 'padding:10px 12px;border:1px solid #ddd;border-radius:8px;margin-bottom:8px;cursor:pointer;font-size:14px;line-height:1.5';
    div.textContent = opt;
    div.onclick = () => {
      if (QUIZ.submitted) return;
      if (q.type === 'multiple') {
        if (QUIZ.selected.has(letter)) QUIZ.selected.delete(letter);
        else QUIZ.selected.add(letter);
      } else {
        QUIZ.selected = new Set([letter]);
      }
      updateOptionStyles();
    };
    div.dataset.letter = letter;
    optBox.appendChild(div);
  });

  document.getElementById('submitBtn').onclick = submitAnswer;
  document.getElementById('nextBtn').onclick = nextQuestion;
  document.getElementById('quitBtn').onclick = () => { saveProgress(); switchPage('home'); };
}

function updateOptionStyles() {
  document.querySelectorAll('#optionsBox .opt').forEach(div => {
    const on = QUIZ.selected.has(div.dataset.letter);
    div.style.background = on ? '#e8f0fe' : '#fff';
    div.style.borderColor = on ? '#1a73e8' : '#ddd';
  });
}

function submitAnswer() {
  if (QUIZ.submitted) return;
  const q = QUIZ.curQ;
  if (QUIZ.selected.size === 0) { alert('请先选择答案'); return; }

  QUIZ.submitted = true;
  const userAns = [...QUIZ.selected].sort();
  const correctAns = [...q.answer].sort();
  const isCorrect = userAns.length === correctAns.length && userAns.every((v, i) => v === correctAns[i]);

  // 统计
  const stats = getStats(QUIZ.subject.id);
  stats.totalAnswered = (stats.totalAnswered || 0) + 1;
  if (isCorrect) stats.totalCorrect = (stats.totalCorrect || 0) + 1;
  setStats(QUIZ.subject.id, stats);

  QUIZ.answered++;
  if (isCorrect) QUIZ.correct++;

  // 错题本
  const wrong = getWrong(QUIZ.subject.id);
  if (!isCorrect) {
    const rec = wrong[q.id] || { wrongCount: 0, recentErrors: [], corrected: false };
    rec.wrongCount++;
    rec.recentErrors.push({ time: new Date().toLocaleString(), userAnswer: userAns.join('、') });
    if (rec.recentErrors.length > 2) rec.recentErrors = rec.recentErrors.slice(-2);
    rec.corrected = false;
    wrong[q.id] = rec;
    setWrong(QUIZ.subject.id, wrong);
  } else if (wrong[q.id]) {
    wrong[q.id].corrected = true;
    setWrong(QUIZ.subject.id, wrong);
  }

  // 反馈
  const fb = document.getElementById('feedback');
  fb.innerHTML = `
    <div style="color:${isCorrect ? '#188038' : '#d93025'};font-weight:600;margin-bottom:4px">
      ${isCorrect ? '✓ 回答正确' : '✗ 回答错误'}
    </div>
    <div style="font-size:13px;color:#555">正确答案：${correctAns.join('、')}</div>
    <div style="font-size:13px;color:#555;margin-top:4px">解析：${q.explanation || '暂无解析'}</div>`;

  // 标出选项对错
  document.querySelectorAll('#optionsBox .opt').forEach(div => {
    const l = div.dataset.letter;
    if (correctAns.includes(l)) { div.style.borderColor = '#188038'; div.style.background = '#e6f4ea'; }
    else if (userAns.includes(l)) { div.style.borderColor = '#d93025'; div.style.background = '#fdecea'; }
  });

  document.getElementById('submitBtn').style.display = 'none';
  document.getElementById('nextBtn').style.display = 'inline-block';
  saveProgress();
}

function nextQuestion() {
  QUIZ.index++;
  saveProgress();
  renderQuestion();
}