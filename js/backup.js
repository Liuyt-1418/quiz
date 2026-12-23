// ===== 导出/导入 =====
function exportAllData() {
  const dump = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k.startsWith('quiz_stats_') || k.startsWith('quiz_wrong_') || k.startsWith('quiz_progress_')) {
      dump[k] = localStorage.getItem(k);
    }
  }
  const now = new Date();
  const date = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
  const blob = new Blob([JSON.stringify(dump, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `quiz-backup-${date}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}

function importAllData(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      if (!confirm('导入将覆盖当前所有学科数据，确定继续？')) return;
      // 清除现有 quiz_ 键
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i);
        if (k.startsWith('quiz_stats_') || k.startsWith('quiz_wrong_') || k.startsWith('quiz_progress_')) {
          localStorage.removeItem(k);
        }
      }
      Object.keys(data).forEach(k => {
        if (k.startsWith('quiz_stats_') || k.startsWith('quiz_wrong_') || k.startsWith('quiz_progress_')) {
          localStorage.setItem(k, data[k]);
        }
      });
      alert('导入成功');
      renderHome();
      renderStats();
      renderWrongList();
    } catch (e) {
      alert('导入失败：' + e.message);
    }
  };
  reader.readAsText(file);
}