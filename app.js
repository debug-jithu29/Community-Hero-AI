// app.js — Main application router, tab management, event handlers
const CH = window.CH || {};
window.CH = CH;

CH.APP = (() => {
  let currentTab = 'home';
  let userLat = 12.9716, userLng = 77.5946; // fallback: Bengaluru
  let reportStep = 1;
  let reportData = { title: '', description: '', category: '', severity: 'medium', location: null, imageUrl: null };
  let feedFilters = { category: 'all', status: 'all', severity: 'all', search: '' };
  let mapFilters  = { category: 'all', status: 'all', severity: 'all' };
  let satelliteTimers = {};

  // ── Boot ─────────────────────────────────────────────────────────────────
  async function init() {
    CH.DATA.init();
    buildNav();
    renderUserHUD();
    switchTab('home');          // Show content immediately
    resumePendingScans();
    setInterval(renderUserHUD, 10000);
    detectGeolocation();        // Detect location in background (non-blocking)
  }

  function detectGeolocation() {
    return new Promise(resolve => {
      if (!navigator.geolocation) { resolve(); return; }
      navigator.geolocation.getCurrentPosition(
        pos => {
          userLat = pos.coords.latitude;
          userLng = pos.coords.longitude;
          CH.UI.showToast('📍 Location detected — map updated', 'success', 2500);
          // If map tab is currently active, re-center it
          if (currentTab === 'map') renderMap();
          resolve();
        },
        () => {
          resolve(); // Silently fall back to default location
        },
        { timeout: 8000, enableHighAccuracy: false }
      );
    });
  }

  // Resume any open/scanning issues that need satellite scans
  function resumePendingScans() {
    const issues = CH.DATA.getIssues();
    issues.forEach(issue => {
      if (issue.satelliteStatus === 'scanning') {
        const timer = CH.AI.startSatelliteScan(issue.id, () => {
          refreshFeedCard(issue.id);
          delete satelliteTimers[issue.id];
        });
        satelliteTimers[issue.id] = timer;
      }
    });
  }

  // ── Navigation ────────────────────────────────────────────────────────────
  function buildNav() {
    const tabs = [
      { id: 'home',        icon: '🏠', label: 'Home' },
      { id: 'report',      icon: '📋', label: 'Report' },
      { id: 'map',         icon: '🗺️',  label: 'Live Map' },
      { id: 'feed',        icon: '📰', label: 'Feed' },
      { id: 'dashboard',   icon: '📊', label: 'Dashboard' },
      { id: 'leaderboard', icon: '🏆', label: 'Leaders' },
      { id: 'insights',    icon: '🤖', label: 'AI Insights' },
    ];
    const nav = document.getElementById('main-nav');
    if (!nav) return;
    nav.innerHTML = tabs.map(t => `
      <button class="nav-tab" id="nav-${t.id}" onclick="CH.APP.switchTab('${t.id}')">
        <span class="nav-icon">${t.icon}</span>
        <span class="nav-label">${t.label}</span>
      </button>
    `).join('');
  }

  function switchTab(tab) {
    currentTab = tab;
    document.querySelectorAll('.nav-tab').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    const navBtn = document.getElementById(`nav-${tab}`);
    if (navBtn) navBtn.classList.add('active');
    const view = document.getElementById(`view-${tab}`);
    if (view) view.classList.add('active');
    renderTab(tab);
  }

  function renderTab(tab) {
    switch (tab) {
      case 'home':        renderHome();        break;
      case 'report':      renderReport();      break;
      case 'map':         renderMap();         break;
      case 'feed':        renderFeed();        break;
      case 'dashboard':   renderDashboard();   break;
      case 'leaderboard': renderLeaderboard(); break;
      case 'insights':    renderInsights();    break;
    }
  }

  function renderUserHUD() {
    const user = CH.DATA.getCurrentUser();
    if (!user) return;
    const rank = CH.GAMIFICATION.getRank(user.xp || 0);
    const hud = document.getElementById('user-hud');
    if (hud) {
      hud.innerHTML = `
        <span class="hud-avatar">${user.avatar}</span>
        <div class="hud-info">
          <div class="hud-name">${user.name}</div>
          <div class="hud-rank" style="color:${rank.color}">${rank.icon} ${rank.name} · ${user.xp} XP</div>
        </div>
      `;
    }
  }

  // ── HOME ─────────────────────────────────────────────────────────────────
  function renderHome() {
    const issues   = CH.DATA.getIssues();
    const resolved = issues.filter(i => i.status === 'resolved' || i.status === 'closed').length;
    const users    = CH.DATA.getUsers();
    const recent   = issues.slice(0, 3);

    document.getElementById('stat-reported').textContent = issues.length;
    document.getElementById('stat-resolved').textContent = resolved;
    document.getElementById('stat-heroes').textContent   = users.length;
    document.getElementById('stat-verified').textContent = issues.filter(i => i.satelliteStatus === 'confirmed' || i.satelliteStatus === 'resolved_confirmed').length;

    const feed = document.getElementById('home-recent-feed');
    if (feed) feed.innerHTML = recent.map(i => CH.UI.renderIssueCard(i)).join('');
  }

  // ── REPORT (multi-step) ───────────────────────────────────────────────────
  function renderReport() {
    reportStep = 1;
    reportData = { title: '', description: '', category: 'pothole', severity: 'medium', location: null, imageUrl: null };
    showReportStep(1);
  }

  function showReportStep(step) {
    reportStep = step;
    document.querySelectorAll('.report-step').forEach((el, i) => {
      el.classList.toggle('active', i + 1 === step);
    });
    document.querySelectorAll('.step-indicator').forEach((el, i) => {
      el.classList.toggle('done',    i + 1 < step);
      el.classList.toggle('current', i + 1 === step);
      el.classList.toggle('pending', i + 1 > step);
    });

    if (step === 1) initStep1();
    if (step === 2) initStep2();
    if (step === 3) initStep3();
  }

  function initStep1() {
    const titleInput = document.getElementById('report-title');
    const descInput  = document.getElementById('report-desc');
    if (titleInput) {
      titleInput.value = reportData.title;
      titleInput.addEventListener('input', debounce(() => {
        reportData.title = titleInput.value;
        autoClassify();
      }, 400));
    }
    if (descInput) {
      descInput.value = reportData.description;
      descInput.addEventListener('input', debounce(() => {
        reportData.description = descInput.value;
        autoClassify();
      }, 400));
    }
    CH.UI.buildCategoryPicker('cat-picker', reportData.category);
    const picker = document.getElementById('cat-picker');
    if (picker) picker.addEventListener('catchange', e => { reportData.category = e.detail; });
    updateSeveritySelector(reportData.severity);
    if (reportData.title) autoClassify();
  }

  function autoClassify() {
    if (!reportData.title) return;
    const cat = CH.AI.categorize(reportData.title, reportData.description);
    const sev = CH.AI.estimateSeverity(reportData.title, reportData.description);
    reportData.category = cat;
    reportData.severity  = sev;
    CH.UI.buildCategoryPicker('cat-picker', cat);
    const picker = document.getElementById('cat-picker');
    if (picker) picker.addEventListener('catchange', e => { reportData.category = e.detail; });
    updateSeveritySelector(sev);
    const aiHint = document.getElementById('ai-hint');
    if (aiHint) {
      const catObj = CH.DATA.CATEGORIES.find(c => c.id === cat);
      const sevObj = CH.DATA.SEVERITIES.find(s => s.id === sev);
      aiHint.innerHTML = `🤖 AI detected: <strong style="color:${catObj?.mapColor}">${catObj?.icon} ${catObj?.label}</strong> · Severity: <strong style="color:${sevObj?.color}">${sevObj?.label}</strong>`;
      aiHint.style.display = 'flex';
    }
  }

  function updateSeveritySelector(sevId) {
    document.querySelectorAll('.sev-btn').forEach(b => {
      const s = CH.DATA.SEVERITIES.find(x => x.id === b.dataset.sev);
      b.classList.toggle('selected', b.dataset.sev === sevId);
      if (b.dataset.sev === sevId && s) {
        b.style.cssText = `background:${s.color}33;border-color:${s.color};color:${s.color}`;
      } else {
        b.style.cssText = '';
      }
    });
  }

  function initStep2() {
    const imgInput = document.getElementById('report-img-input');
    if (imgInput) {
      imgInput.onchange = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
          reportData.imageUrl = ev.target.result;
          const preview = document.getElementById('img-preview');
          if (preview) { preview.src = ev.target.result; preview.style.display = 'block'; }
          document.getElementById('img-placeholder')?.style && (document.getElementById('img-placeholder').style.display = 'none');
        };
        reader.readAsDataURL(file);
      };
    }
  }

  function initStep3() {
    // Initialize mini report map
    setTimeout(() => {
      const existingMap = CH.MAP.getMap();
      let reportMap;
      try {
        reportMap = CH.MAP.initMap('report-map', userLat, userLng);
      } catch(e) {
        console.warn('Map init:', e);
      }

      document.getElementById('report-location-display').innerHTML =
        '<span class="muted">Click "Drop Pin" then click on the map</span>';

      const autoBtn = document.getElementById('auto-locate-btn');
      if (autoBtn) {
        autoBtn.onclick = () => {
          if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(pos => {
              const { latitude: lat, longitude: lng } = pos.coords;
              CH.MAP.flyTo(lat, lng, 16);
              CH.MAP.enableReportPick(({ lat, lng, address }) => {
                reportData.location = { lat, lng, address };
                document.getElementById('report-location-display').innerHTML =
                  `📍 <strong>${address}</strong> <span class="muted">(${lat.toFixed(4)}, ${lng.toFixed(4)})</span>`;
              });
            });
          }
        };
      }

      const pinBtn = document.getElementById('drop-pin-btn');
      if (pinBtn) {
        pinBtn.onclick = () => {
          CH.MAP.enableReportPick(({ lat, lng, address }) => {
            reportData.location = { lat, lng, address };
            document.getElementById('report-location-display').innerHTML =
              `📍 <strong>${address}</strong> <span class="muted">(${lat.toFixed(4)}, ${lng.toFixed(4)})</span>`;
          });
        };
      }
    }, 100);
  }

  function nextReportStep() {
    if (reportStep === 1) {
      if (!reportData.title.trim()) { CH.UI.showToast('Please enter an issue title', 'warning'); return; }
      if (reportData.title.trim().length < 10) { CH.UI.showToast('Title too short — be more descriptive', 'warning'); return; }
    }
    if (reportStep === 3) { submitReport(); return; }
    showReportStep(reportStep + 1);
  }

  function prevReportStep() {
    if (reportStep > 1) showReportStep(reportStep - 1);
  }

  function submitReport() {
    if (!reportData.location) { CH.UI.showToast('Please drop a pin on the map first', 'warning'); return; }

    const me = CH.DATA.getCurrentUser();
    const issue = {
      id: CH.DATA.generateId(),
      title: reportData.title,
      description: reportData.description,
      category: reportData.category || 'other',
      severity: reportData.severity || 'medium',
      location: reportData.location,
      imageUrl: reportData.imageUrl,
      reportedBy: me.id,
      reportedAt: Date.now(),
      status: 'open',
      satelliteStatus: 'scanning',
      satelliteConfidence: null,
      satelliteAt: null,
      votes: 0,
      comments: [],
      tags: CH.AI.suggestTags(reportData.title, reportData.description, reportData.category),
      timeline: [{ status: 'open', at: Date.now() }]
    };

    CH.DATA.addIssue(issue);
    CH.GAMIFICATION.awardXP(me.id, 'report_issue');

    // Start satellite scan
    const timer = CH.AI.startSatelliteScan(issue.id, (updated) => {
      refreshFeedCard(updated.id);
      delete satelliteTimers[issue.id];
    });
    satelliteTimers[issue.id] = timer;

    // Show success
    CH.UI.launchConfetti();
    CH.UI.showToast('✅ Issue reported! 🛰️ Satellite scan initiated…', 'success', 4500);

    document.getElementById('report-success-title').textContent = issue.title;
    document.getElementById('report-success-id').textContent = issue.id;
    document.getElementById('report-success-sat').textContent = 'Satellite scan in progress… (auto-verify in ~20 sec)';

    document.querySelectorAll('.report-step').forEach(el => el.classList.remove('active'));
    document.getElementById('report-success').classList.add('active');
  }

  function resetReport() { renderReport(); }

  // ── MAP ───────────────────────────────────────────────────────────────────
  function renderMap() {
    setTimeout(() => {
      CH.MAP.initMap('main-map', userLat, userLng);
      CH.MAP.renderMarkers(mapFilters);
      updateMapFilterUI();
    }, 100);
  }

  function toggleMapTile() {
    const current = CH.MAP.toggleTile();
    const btn = document.getElementById('tile-toggle-btn');
    if (btn) btn.innerHTML = current === 'satellite' ? '🗺️ Street View' : '🛰️ Satellite View';
  }

  function toggleHeatmap() {
    const on = CH.MAP.toggleHeatmap();
    const btn = document.getElementById('heatmap-toggle-btn');
    if (btn) btn.classList.toggle('active', on);
  }

  function setMapFilter(type, value) {
    mapFilters[type] = value;
    CH.MAP.renderMarkers(mapFilters);
    updateMapFilterUI();
  }

  function updateMapFilterUI() {
    document.querySelectorAll('[data-map-filter]').forEach(el => {
      const [type, val] = el.dataset.mapFilter.split(':');
      el.classList.toggle('active', mapFilters[type] === val);
    });
  }

  // ── FEED ──────────────────────────────────────────────────────────────────
  function renderFeed() {
    applyFeedFilters();
  }

  function applyFeedFilters() {
    let issues = CH.DATA.getIssues();
    if (feedFilters.category !== 'all') issues = issues.filter(i => i.category === feedFilters.category);
    if (feedFilters.status   !== 'all') issues = issues.filter(i => i.status   === feedFilters.status);
    if (feedFilters.severity !== 'all') issues = issues.filter(i => i.severity === feedFilters.severity);
    if (feedFilters.search) {
      const q = feedFilters.search.toLowerCase();
      issues = issues.filter(i => i.title.toLowerCase().includes(q) || i.description.toLowerCase().includes(q) || i.location.address.toLowerCase().includes(q));
    }
    const container = document.getElementById('feed-grid');
    if (container) {
      container.innerHTML = issues.length
        ? issues.map(i => CH.UI.renderIssueCard(i)).join('')
        : '<div class="empty-state"><div class="empty-icon">🔍</div><div>No issues match your filters</div></div>';
    }
  }

  function setFeedFilter(type, value) {
    feedFilters[type] = value;
    applyFeedFilters();
    document.querySelectorAll(`[data-feed-filter-type="${type}"]`).forEach(el => {
      el.classList.toggle('active', el.dataset.feedFilterVal === value);
    });
  }

  function refreshFeedCard(issueId) {
    const issue = CH.DATA.getIssue(issueId);
    if (!issue) return;
    const card = document.getElementById(`card-${issueId}`);
    if (card) {
      const tmp = document.createElement('div');
      tmp.innerHTML = CH.UI.renderIssueCard(issue);
      card.replaceWith(tmp.firstElementChild);
    }
  }

  // ── DASHBOARD ─────────────────────────────────────────────────────────────
  function renderDashboard() {
    const issues = CH.DATA.getIssues();
    const resolved = issues.filter(i => i.status === 'resolved' || i.status === 'closed').length;
    const me = CH.DATA.getCurrentUser();
    const myIssues = issues.filter(i => i.reportedBy === me.id);

    document.getElementById('dash-total').textContent   = issues.length;
    document.getElementById('dash-resolved').textContent = resolved;
    document.getElementById('dash-rate').textContent    = issues.length ? Math.round(resolved / issues.length * 100) + '%' : '0%';
    document.getElementById('dash-mine').textContent    = myIssues.length;

    setTimeout(() => {
      CH.CHARTS.renderCategoryBar('chart-category');
      CH.CHARTS.renderStatusDoughnut('chart-status');
      CH.CHARTS.renderTrendLine('chart-trend');
      CH.CHARTS.renderSeverityRadar('chart-severity');
    }, 100);
  }

  // ── LEADERBOARD ───────────────────────────────────────────────────────────
  function renderLeaderboard() {
    const leaders = CH.GAMIFICATION.getLeaderboard();
    const container = document.getElementById('leaderboard-list');
    if (container) container.innerHTML = leaders.map((u, i) => CH.UI.renderLeaderCard(u, i + 1)).join('');
  }

  // ── AI INSIGHTS ───────────────────────────────────────────────────────────
  function renderInsights() {
    const ins = CH.AI.generateInsights();
    const hotZones = CH.AI.getPredictiveHotZones();

    const statsEl = document.getElementById('insights-stats');
    if (statsEl) {
      statsEl.innerHTML = [
        CH.UI.renderInsightCard('Community Health Score', `${ins.communityHealthScore}/100`, '❤️', ins.communityHealthScore > 60 ? 'Good' : 'Needs attention', ins.communityHealthScore > 60 ? '#10b981' : '#f59e0b'),
        CH.UI.renderInsightCard('Resolution Rate', `${ins.resolutionRate}%`, '✅', `${ins.totalIssues} total issues`, '#06b6d4'),
        CH.UI.renderInsightCard('Top Issue Type', ins.hottestCat, '📌', 'Most reported category', '#a78bfa'),
        CH.UI.renderInsightCard('Avg. Resolution', `${ins.avgResolutionDays} days`, '⏱️', 'From report to resolved', '#f59e0b'),
        CH.UI.renderInsightCard('Weekly Trend', `${ins.recentTrend > 0 ? '+' : ''}${ins.recentTrend}%`, ins.recentTrend > 0 ? '📈' : '📉', 'vs previous week', ins.recentTrend > 0 ? '#ef4444' : '#10b981'),
        CH.UI.renderInsightCard('Critical Open', ins.openCriticalCount, '🚨', 'Need immediate action', ins.openCriticalCount > 0 ? '#ef4444' : '#10b981'),
      ].join('');
    }

    const summaryEl = document.getElementById('ai-summary');
    if (summaryEl) summaryEl.innerHTML = ins.aiSummary;

    const zonesEl = document.getElementById('hot-zones-list');
    if (zonesEl) {
      zonesEl.innerHTML = hotZones.length ? hotZones.map(z => `
        <div class="hot-zone-card glass">
          <div class="hz-risk ${z.riskLevel}">${z.riskLevel === 'high' ? '🔴 High Risk' : '🟡 Medium Risk'}</div>
          <div class="hz-address">📍 ${z.address}</div>
          <div class="hz-details">${z.count} issues · ${z.categories.map(c => CH.DATA.CATEGORIES.find(x => x.id === c)?.icon || '').join(' ')}</div>
          <button class="btn-secondary btn-sm" onclick="CH.MAP.flyTo(${z.lat},${z.lng},14);CH.APP.switchTab('map')">View on Map →</button>
        </div>
      `).join('') : '<div class="muted">No hot zones detected yet.</div>';
    }

    // Satellite auto-scan summary
    const satEl = document.getElementById('satellite-summary');
    if (satEl) {
      const allIssues = CH.DATA.getIssues();
      const satVerified = allIssues.filter(i => i.satelliteStatus === 'confirmed').length;
      const satResolved = allIssues.filter(i => i.satelliteStatus === 'resolved_confirmed').length;
      const scanning    = allIssues.filter(i => i.satelliteStatus === 'scanning').length;
      satEl.innerHTML = `
        <div class="sat-summary-grid">
          <div class="sat-stat"><div class="sat-stat-val" style="color:#06b6d4">${satVerified}</div><div class="muted">AI Verified</div></div>
          <div class="sat-stat"><div class="sat-stat-val" style="color:#10b981">${satResolved}</div><div class="muted">Resolution Confirmed</div></div>
          <div class="sat-stat"><div class="sat-stat-val" style="color:#f59e0b">${scanning}</div><div class="muted">Scanning Now</div></div>
          <div class="sat-stat"><div class="sat-stat-val" style="color:#a78bfa">${Math.round(allIssues.reduce((s,i) => s + (i.satelliteConfidence||0), 0) / (allIssues.filter(i=>i.satelliteConfidence).length||1))}%</div><div class="muted">Avg. Confidence</div></div>
        </div>
      `;
    }
  }

  // ── Issue actions ─────────────────────────────────────────────────────────
  function openIssue(issueId) {
    const issue = CH.DATA.getIssue(issueId);
    if (!issue) return;
    const html = CH.UI.renderIssueModal(issue);
    document.body.insertAdjacentHTML('beforeend', html);
    requestAnimationFrame(() => document.getElementById('issue-modal')?.classList.add('open'));
  }

  function voteIssue(issueId, btn) {
    const success = CH.DATA.voteIssue(issueId);
    if (!success) { CH.UI.showToast('You already voted on this issue', 'info'); return; }
    const me = CH.DATA.getCurrentUser();
    CH.GAMIFICATION.awardXP(me.id, 'validate_issue');
    if (btn) {
      btn.classList.add('voted');
      const count = btn.querySelector('.vote-count');
      if (count) count.textContent = parseInt(count.textContent) + 1;
    }
    CH.UI.showToast('👍 Voted! +20 XP', 'success', 2000);
    renderUserHUD();
  }

  function submitComment(issueId) {
    const input = document.getElementById(`comment-input-${issueId}`);
    if (!input || !input.value.trim()) return;
    const comment = CH.DATA.addComment(issueId, input.value.trim());
    if (!comment) return;
    const me = CH.DATA.getCurrentUser();
    CH.GAMIFICATION.awardXP(me.id, 'comment');
    input.value = '';
    // Refresh modal
    CH.UI.closeModal();
    setTimeout(() => openIssue(issueId), 320);
    CH.UI.showToast('💬 Comment posted! +10 XP', 'success', 2000);
    renderUserHUD();
  }

  function updateIssueStatus(issueId, newStatus) {
    const issue = CH.DATA.getIssue(issueId);
    if (!issue) return;
    const timeline = [...(issue.timeline || []), { status: newStatus, at: Date.now() }];
    CH.DATA.updateIssue(issueId, { status: newStatus, timeline });

    if (newStatus === 'resolved') {
      CH.AI.startResolutionConfirmScan(issueId, (updated) => {
        refreshFeedCard(updated.id);
        CH.UI.showToast(`🛰️ Satellite confirmed resolution of: ${issue.title.slice(0, 40)}…`, 'satellite');
      });
      CH.UI.showToast('🛰️ Resolution logged — initiating satellite confirmation scan…', 'info');
    }

    CH.UI.closeModal();
    setTimeout(() => openIssue(issueId), 320);
    refreshFeedCard(issueId);
  }

  // ── Severity button handler ────────────────────────────────────────────────
  function selectSeverity(sevId) {
    reportData.severity = sevId;
    updateSeveritySelector(sevId);
  }

  // ── Utility ───────────────────────────────────────────────────────────────
  function debounce(fn, delay) {
    let t;
    return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), delay); };
  }

  return {
    init, switchTab, toggleMapTile, toggleHeatmap, setMapFilter,
    setFeedFilter, renderFeed, applyFeedFilters, openIssue, voteIssue,
    submitComment, updateIssueStatus, nextReportStep, prevReportStep,
    resetReport, selectSeverity, refreshFeedCard
  };
})();

window.addEventListener('DOMContentLoaded', () => CH.APP.init());
