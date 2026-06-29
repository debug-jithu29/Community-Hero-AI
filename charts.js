// charts.js — Chart.js dashboard visualizations
const CH = window.CH || {};
window.CH = CH;

CH.CHARTS = (() => {
  const chartInstances = {};

  const CHART_DEFAULTS = {
    plugins: {
      legend: { labels: { color: '#cbd5e1', font: { family: 'Inter', size: 12 } } },
      tooltip: {
        backgroundColor: 'rgba(15,20,40,0.95)',
        borderColor: 'rgba(124,58,237,0.4)',
        borderWidth: 1,
        titleColor: '#e2e8f0',
        bodyColor: '#94a3b8',
        cornerRadius: 8,
        padding: 12
      }
    },
    animation: { duration: 900, easing: 'easeOutQuart' }
  };

  function destroyChart(id) {
    if (chartInstances[id]) { chartInstances[id].destroy(); delete chartInstances[id]; }
  }

  function renderCategoryBar(canvasId) {
    destroyChart(canvasId);
    const issues = CH.DATA.getIssues();
    const cats = CH.DATA.CATEGORIES;
    const counts = cats.map(c => issues.filter(i => i.category === c.id).length);
    const ctx = document.getElementById(canvasId)?.getContext('2d');
    if (!ctx) return;

    chartInstances[canvasId] = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: cats.map(c => c.icon + ' ' + c.label.split(' ')[0]),
        datasets: [{
          label: 'Issues Reported',
          data: counts,
          backgroundColor: cats.map(c => c.mapColor + 'bb'),
          borderColor: cats.map(c => c.mapColor),
          borderWidth: 2,
          borderRadius: 8,
          borderSkipped: false,
        }]
      },
      options: {
        ...CHART_DEFAULTS,
        responsive: true, maintainAspectRatio: false,
        scales: {
          x: { ticks: { color: '#94a3b8', font: { family: 'Inter', size: 11 } }, grid: { color: 'rgba(255,255,255,0.05)' } },
          y: { ticks: { color: '#94a3b8', font: { family: 'Inter', size: 11 } }, grid: { color: 'rgba(255,255,255,0.05)' }, beginAtZero: true }
        },
        plugins: { ...CHART_DEFAULTS.plugins, legend: { display: false } }
      }
    });
  }

  function renderStatusDoughnut(canvasId) {
    destroyChart(canvasId);
    const issues = CH.DATA.getIssues();
    const statuses = CH.DATA.STATUSES;
    const counts = statuses.map(s => issues.filter(i => i.status === s.id).length);
    const ctx = document.getElementById(canvasId)?.getContext('2d');
    if (!ctx) return;

    chartInstances[canvasId] = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: statuses.map(s => s.label),
        datasets: [{
          data: counts,
          backgroundColor: statuses.map(s => s.color + 'cc'),
          borderColor: statuses.map(s => s.color),
          borderWidth: 2,
          hoverOffset: 8
        }]
      },
      options: {
        ...CHART_DEFAULTS,
        responsive: true, maintainAspectRatio: false,
        cutout: '65%',
        plugins: {
          ...CHART_DEFAULTS.plugins,
          legend: { position: 'right', labels: { color: '#cbd5e1', font: { family: 'Inter', size: 11 }, padding: 16 } }
        }
      }
    });
  }

  function renderTrendLine(canvasId) {
    destroyChart(canvasId);
    const issues = CH.DATA.getIssues();
    const ctx = document.getElementById(canvasId)?.getContext('2d');
    if (!ctx) return;

    // Generate last 14 days
    const days = Array.from({ length: 14 }, (_, i) => {
      const d = new Date(); d.setDate(d.getDate() - (13 - i));
      return d;
    });
    const labels = days.map(d => d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }));
    const reported = days.map(d => {
      const start = new Date(d); start.setHours(0, 0, 0, 0);
      const end = new Date(d); end.setHours(23, 59, 59, 999);
      return issues.filter(i => i.reportedAt >= start.getTime() && i.reportedAt <= end.getTime()).length;
    });
    const resolved = days.map(d => {
      const start = new Date(d); start.setHours(0, 0, 0, 0);
      const end = new Date(d); end.setHours(23, 59, 59, 999);
      return issues.filter(i => {
        const last = i.timeline?.[i.timeline.length - 1];
        return last && (last.status === 'resolved' || last.status === 'closed') && last.at >= start.getTime() && last.at <= end.getTime();
      }).length;
    });

    chartInstances[canvasId] = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'Reported',
            data: reported,
            borderColor: '#7c3aed',
            backgroundColor: 'rgba(124,58,237,0.15)',
            fill: true, tension: 0.4, pointBackgroundColor: '#7c3aed',
            pointRadius: 4, pointHoverRadius: 7, borderWidth: 2.5
          },
          {
            label: 'Resolved',
            data: resolved,
            borderColor: '#10b981',
            backgroundColor: 'rgba(16,185,129,0.1)',
            fill: true, tension: 0.4, pointBackgroundColor: '#10b981',
            pointRadius: 4, pointHoverRadius: 7, borderWidth: 2.5
          }
        ]
      },
      options: {
        ...CHART_DEFAULTS,
        responsive: true, maintainAspectRatio: false,
        scales: {
          x: { ticks: { color: '#94a3b8', font: { family: 'Inter', size: 10 } }, grid: { color: 'rgba(255,255,255,0.05)' } },
          y: { ticks: { color: '#94a3b8', font: { family: 'Inter', size: 10 } }, grid: { color: 'rgba(255,255,255,0.05)' }, beginAtZero: true }
        }
      }
    });
  }

  function renderSeverityRadar(canvasId) {
    destroyChart(canvasId);
    const issues = CH.DATA.getIssues();
    const cats = CH.DATA.CATEGORIES.filter(c => c.id !== 'other');
    const ctx = document.getElementById(canvasId)?.getContext('2d');
    if (!ctx) return;

    const critCounts = cats.map(c => issues.filter(i => i.category === c.id && i.severity === 'critical').length);
    const highCounts = cats.map(c => issues.filter(i => i.category === c.id && i.severity === 'high').length);

    chartInstances[canvasId] = new Chart(ctx, {
      type: 'radar',
      data: {
        labels: cats.map(c => c.icon + ' ' + c.label.split(' ')[0]),
        datasets: [
          {
            label: 'Critical',
            data: critCounts,
            borderColor: '#ef4444', backgroundColor: 'rgba(239,68,68,0.15)',
            pointBackgroundColor: '#ef4444', borderWidth: 2, pointRadius: 3
          },
          {
            label: 'High',
            data: highCounts,
            borderColor: '#f97316', backgroundColor: 'rgba(249,115,22,0.1)',
            pointBackgroundColor: '#f97316', borderWidth: 2, pointRadius: 3
          }
        ]
      },
      options: {
        ...CHART_DEFAULTS,
        responsive: true, maintainAspectRatio: false,
        scales: {
          r: {
            ticks: { color: '#94a3b8', backdropColor: 'transparent', font: { family: 'Inter', size: 10 } },
            grid: { color: 'rgba(255,255,255,0.08)' },
            pointLabels: { color: '#cbd5e1', font: { family: 'Inter', size: 11 } },
            angleLines: { color: 'rgba(255,255,255,0.08)' }
          }
        }
      }
    });
  }

  return { renderCategoryBar, renderStatusDoughnut, renderTrendLine, renderSeverityRadar, destroyChart };
})();
