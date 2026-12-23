// ===== 统计页 =====
async function renderStats() {
  if (!SUBJECTS.length) await loadSubjects();
  const box = document.getElementById('statsContent');
  box.innerHTML = '加载中...';

  let totalAnswered = 0, totalCorrect = 0;
  let rows = '';

  for (const s of SUBJECTS) {
    const stats = getStats(s.id);
    const wrong = getWrong(s.id);
    const wrongIds = Object.keys(wrong);
    const openWrong = wrongIds.filter(id => !wrong[id].corrected).length;
    const doneWrong = wrongIds.length - openWrong;

    totalAnswered += stats.totalAnswered || 0;
    totalCorrect += stats.totalCorrect || 0;

    const rate = stats.totalAnswered ? Math.round(stats.totalCorrect / stats.totalAnswered * 100) + '%' : '—';
    rows += `
      <div class="item">
        <div class="stem">${s.name}</div>
        <div class="sub">答题数：${stats.totalAnswered || 0} · 正确率：${rate} · 已完成轮次：${stats.completedRounds || 0}</div>
        <div class="sub">错题：未订正 ${openWrong} · 已订正 ${doneWrong}</div>
      </div>`;
  }

  const totalRate = totalAnswered ? Math.round(totalCorrect / totalAnswered * 100) + '%' : '—';
  box.innerHTML = `
    <div class="item" style="margin-bottom:12px">
      <div class="stem">总览</div>
      <div class="sub">总答题数：${totalAnswered} · 总正确率：${totalRate}</div>
    </div>
    ${rows || '<div class="empty">暂无数据</div>'}`;
}