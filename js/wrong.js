// ===== 错题本页 =====
let WRONG_SUBJECTS = [];
let wrongPageInited = false;

async function initWrongPage() {
  if (!SUBJECTS.length) await loadSubjects();
  const sel = document.getElementById('wrongSubject');
  // 防止重复初始化覆盖当前选择
  if (wrongPageInited) return;
  sel.innerHTML = '<option value="all">全部学科</option>';
  SUBJECTS.forEach(s => {
    const opt = document.createElement('option');
    opt.value = s.id; opt.textContent = s.name;
    sel.appendChild(opt);
  });
  sel.onchange = renderWrongList;
  document.getElementById('wrongFilter').onchange = renderWrongList;
  wrongPageInited = true;
}

async function renderWrongList() {
  if (!SUBJECTS.length) await loadSubjects();
  const subjectId = document.getElementById('wrongSubject').value || 'all';
  const filter = document.getElementById('wrongFilter').value || 'all';
  const list = document.getElementById('wrongList');
  list.innerHTML = '加载中...';

  const subjectsToScan = subjectId === 'all' ? SUBJECTS : SUBJECTS.filter(s => s.id === subjectId);
  let html = '';

  for (const s of subjectsToScan) {
    const wrong = getWrong(s.id);
    const ids = Object.keys(wrong);
    if (!ids.length) continue;

    let qMap = {};
    try {
      const res = await fetch(s.file);
      const data = await res.json();
      data.questions.forEach(q => qMap[q.id] = q);
    } catch { continue; }

    for (const id of ids) {
      const rec = wrong[id];
      if (filter === 'open' && rec.corrected) continue;
      if (filter === 'done' && !rec.corrected) continue;
      const q = qMap[id];
      if (!q) continue;

      const stemShort = q.stem.length > 40 ? q.stem.slice(0, 40) + '...' : q.stem;
      const errs = (rec.recentErrors || []).map(e => `${e.time} · 选 ${e.userAnswer}`).join('<br>');
      html += `
        <div class="item">
          <div class="stem">${stemShort}
            <span class="tag ${rec.corrected ? 'green' : 'red'}">${rec.corrected ? '已订正' : '未订正'}</span>
          </div>
          <div class="sub">${s.name} · 错 ${rec.wrongCount} 次</div>
          <div class="sub" style="margin-top:4px">${errs}</div>
          <div style="margin-top:8px">
            <button class="btn light" data-act="retry" data-sid="${s.id}" data-qid="${id}">重练该题</button>
            <button class="btn danger" data-act="remove" data-sid="${s.id}" data-qid="${id}">移出</button>
          </div>
        </div>`;
    }
  }

  list.innerHTML = html || '<div class="empty">暂无错题</div>';

  list.querySelectorAll('button[data-act]').forEach(btn => {
    btn.onclick = () => {
      const { act, sid, qid } = btn.dataset;
      if (act === 'remove') {
        const w = getWrong(sid);
        delete w[qid];
        setWrong(sid, w);
        renderWrongList();
      } else if (act === 'retry') {
        const s = SUBJECTS.find(x => x.id === sid);
        localStorage.setItem('quiz_current_subject', sid);
        switchPage('quiz');
        retrySingleQuestion(s, qid);
      }
    };
  });
}

// 重练单题
async function retrySingleQuestion(subject, qid) {
  const box = document.getElementById('quizContent');
  box.className = '';
  try {
    const res = await fetch(subject.file);
    const data = await res.json();
    QUIZ.subject = subject;
    QUIZ.questions = data.questions;
    QUIZ.qMap = {};
    data.questions.forEach(q => QUIZ.qMap[q.id] = q);
  } catch (e) { box.innerHTML = '题库加载失败'; return; }
  QUIZ.roundIds = [qid];
  QUIZ.index = 0;
  QUIZ.answered = 0;
  QUIZ.correct = 0;
  QUIZ.isRetry = true;
  renderQuestion();
}