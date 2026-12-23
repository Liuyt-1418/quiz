// ===== 全局学科列表 =====
let SUBJECTS = [];

async function loadSubjects() {
  try {
    const res = await fetch('data/subjects.json');
    const data = await res.json();
    SUBJECTS = data.subjects || [];
  } catch (e) {
    console.error('加载学科列表失败：', e);
  }
}

// 读本地统计
function getStats(id) {
  try {
    return JSON.parse(localStorage.getItem('quiz_stats_' + id)) || { totalAnswered: 0, totalCorrect: 0, completedRounds: 0 };
  } catch { return { totalAnswered: 0, totalCorrect: 0, completedRounds: 0 }; }
}

// 渲染主页卡片
async function renderHome() {
  const grid = document.getElementById('subjectGrid');
  grid.innerHTML = '加载中...';
  if (!SUBJECTS.length) await loadSubjects();

  grid.innerHTML = '';
  if (!SUBJECTS.length) {
    grid.innerHTML = '<div class="empty">暂无学科（请检查 data/subjects.json）</div>';
    return;
  }

  for (const s of SUBJECTS) {
    const stats = getStats(s.id);
    let count = '?';
    try {
      const r = await fetch(s.file);
      const d = await r.json();
      count = d.questions.length;
    } catch (e) {
      console.warn('读取题库失败:', s.file);
    }

    const rate = stats.totalAnswered ? Math.round(stats.totalCorrect / stats.totalAnswered * 100) + '%' : '—';
    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <div class="name">${s.name}</div>
      <div class="meta">
        题量：${count}<br>
        累计答题：${stats.totalAnswered}<br>
        正确率：${rate}
      </div>`;
    card.onclick = () => {
      localStorage.setItem('quiz_current_subject', s.id);
      switchPage('quiz');
      renderQuiz(s);
    };
    grid.appendChild(card);
  }
}

// 导航切换
function switchPage(name) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav button').forEach(b => b.classList.remove('active'));
  const pageEl = document.getElementById(name);
  if (pageEl) pageEl.classList.add('active');
  const btn = document.querySelector(`.nav button[data-page="${name}"]`);
  if (btn) btn.classList.add('active');
}

// 导航按钮绑定
document.querySelectorAll('.nav button').forEach(b => {
  b.onclick = () => {
    const page = b.dataset.page;
    switchPage(page);
    if (page === 'home') renderHome();
    if (page === 'wrong') { initWrongPage(); renderWrongList(); }
    if (page === 'stats') renderStats();
  };
});

// 导出/导入按钮绑定
window.addEventListener('DOMContentLoaded', () => {
  const eb = document.getElementById('exportBtn');
  const ib = document.getElementById('importBtn');
  const fi = document.getElementById('importFile');
  if (eb) eb.onclick = exportAllData;
  if (ib) ib.onclick = () => fi.click();
  if (fi) fi.onchange = e => { if (e.target.files[0]) importAllData(e.target.files[0]); };
});

// 启动
(async function start() {
  await loadSubjects();
  await renderHome();
})();