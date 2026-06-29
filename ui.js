// ui.js — DOM rendering helpers, toast, modal, confetti
const CH = window.CH || {};
window.CH = CH;

CH.UI = (() => {

  // ── Toasts ──────────────────────────────────────────────────────────────
  let toastQueue = [];
  let toastShowing = false;

  const TOAST_ICONS = {
    satellite: '🛰️', success: '✅', error: '❌',
    info: 'ℹ️', badge: '🏅', rank: '🎖️', warning: '⚠️', default: '🔔'
  };

  function showToast(message, type = 'default', duration = 4000) {
    toastQueue.push({ message, type, duration });
    if (!toastShowing) processToastQueue();
  }

  function processToastQueue() {
    if (!toastQueue.length) { toastShowing = false; return; }
    toastShowing = true;
    const { message, type, duration } = toastQueue.shift();
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `<span class="toast-icon">${TOAST_ICONS[type] || TOAST_ICONS.default}</span><span class="toast-msg">${message}</span>`;
    container.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add('toast-show'));

    setTimeout(() => {
      toast.classList.remove('toast-show');
      toast.classList.add('toast-hide');
      setTimeout(() => { toast.remove(); processToastQueue(); }, 400);
    }, duration);
  }

  // ── Confetti ─────────────────────────────────────────────────────────────
  function launchConfetti() {
    if (typeof confetti !== 'function') return;
    const end = Date.now() + 2500;
    const colors = ['#7c3aed', '#06b6d4', '#10b981', '#f59e0b', '#f43f5e'];
    (function frame() {
      confetti({ particleCount: 5, angle: 60, spread: 55, origin: { x: 0 }, colors });
      confetti({ particleCount: 5, angle: 120, spread: 55, origin: { x: 1 }, colors });
      if (Date.now() < end) requestAnimationFrame(frame);
    })();
  }

  // ── Time formatting ───────────────────────────────────────────────────────
  function timeAgo(ts) {
    const diff = Date.now() - ts;
    const min  = Math.floor(diff / 60000);
    const hr   = Math.floor(diff / 3600000);
    const day  = Math.floor(diff / 86400000);
    if (diff < 60000)    return 'just now';
    if (min < 60)        return `${min}m ago`;
    if (hr  < 24)        return `${hr}h ago`;
    if (day < 30)        return `${day}d ago`;
    return new Date(ts).toLocaleDateString('en-IN');
  }

  // ── Satellite status badge ────────────────────────────────────────────────
  function satBadgeHTML(issue) {
    if (!issue.satelliteStatus || issue.satelliteStatus === 'none') return '';
    const map = {
      scanning:          { label: '🛰️ Satellite Scanning...', cls: 'scanning' },
      confirmed:         { label: `🛰️ AI Verified ${issue.satelliteConfidence || ''}%`, cls: 'verified' },
      resolved_confirmed:{ label: `✅ Satellite Resolved ${issue.satelliteConfidence || ''}%`, cls: 'resolved' },
    };
    const s = map[issue.satelliteStatus];
    return s ? `<span class="sat-badge sat-${s.cls}">${s.label}</span>` : '';
  }

  // ── Status badge ──────────────────────────────────────────────────────────
  function statusBadgeHTML(statusId) {
    const s = CH.DATA.STATUSES.find(x => x.id === statusId) || { label: statusId, color: '#94a3b8' };
    return `<span class="status-badge" style="background:${s.color}22;color:${s.color};border:1px solid ${s.color}55;">${s.label}</span>`;
  }

  function severityBadgeHTML(sevId) {
    const s = CH.DATA.SEVERITIES.find(x => x.id === sevId) || { label: sevId, color: '#94a3b8' };
    return `<span class="sev-badge" style="background:${s.color}22;color:${s.color};border:1px solid ${s.color}55;">${s.label}</span>`;
  }

  // ── Issue card (feed) ─────────────────────────────────────────────────────
  function renderIssueCard(issue) {
    const cat  = CH.DATA.CATEGORIES.find(c => c.id === issue.category) || CH.DATA.CATEGORIES[CH.DATA.CATEGORIES.length - 1];
    const user = CH.DATA.getUser(issue.reportedBy) || { name: 'Anonymous', avatar: '👤' };
    const voted = !!localStorage.getItem(`ch_voted_${issue.id}`);

    return `
      <div class="issue-card glass" data-id="${issue.id}" id="card-${issue.id}">
        <div class="issue-card-header">
          <div class="issue-cat-pill" style="background:${cat.mapColor}22;border:1px solid ${cat.mapColor}44;">
            <span>${cat.icon}</span> <span style="color:${cat.mapColor}">${cat.label}</span>
          </div>
          <div class="issue-card-meta-right">
            ${severityBadgeHTML(issue.severity)}
            ${statusBadgeHTML(issue.status)}
          </div>
        </div>
        <h3 class="issue-card-title">${issue.title}</h3>
        <p class="issue-card-desc">${issue.description.length > 120 ? issue.description.slice(0, 120) + '…' : issue.description}</p>
        <div class="issue-card-location">📍 ${issue.location.address}</div>
        ${satBadgeHTML(issue)}
        <div class="issue-card-footer">
          <div class="issue-reporter">
            <span class="avatar-sm">${user.avatar}</span>
            <span>${user.name}</span>
            <span class="muted">· ${timeAgo(issue.reportedAt)}</span>
          </div>
          <div class="issue-card-actions">
            <button class="icon-btn ${voted ? 'voted' : ''}" onclick="CH.APP.voteIssue('${issue.id}', this)" title="Upvote">
              👍 <span class="vote-count">${issue.votes || 0}</span>
            </button>
            <button class="icon-btn" onclick="CH.APP.openIssue('${issue.id}')" title="Comments">
              💬 ${(issue.comments || []).length}
            </button>
            <button class="icon-btn" onclick="CH.MAP.flyTo(${issue.location.lat},${issue.location.lng},16);CH.APP.switchTab('map')" title="View on Map">
              🗺️
            </button>
          </div>
        </div>
      </div>
    `;
  }

  // ── Issue detail modal ────────────────────────────────────────────────────
  function renderIssueModal(issue) {
    const cat    = CH.DATA.CATEGORIES.find(c => c.id === issue.category) || CH.DATA.CATEGORIES[CH.DATA.CATEGORIES.length - 1];
    const user   = CH.DATA.getUser(issue.reportedBy) || { name: 'Anonymous', avatar: '👤' };
    const me     = CH.DATA.getCurrentUser();

    const timelineHTML = (issue.timeline || []).map((t, i) => {
      const s = CH.DATA.STATUSES.find(x => x.id === t.status);
      const isLast = i === (issue.timeline.length - 1);
      return `
        <div class="timeline-step ${isLast ? 'active' : 'done'}">
          <div class="timeline-dot" style="border-color:${s?.color || '#94a3b8'};background:${isLast ? s?.color || '#94a3b8' : 'transparent'}"></div>
          <div class="timeline-info">
            <div class="timeline-label" style="color:${s?.color || '#94a3b8'}">${s?.label || t.status}</div>
            <div class="timeline-time muted">${timeAgo(t.at)}${t.by === 'satellite_ai' ? ' · 🛰️ Satellite AI' : ''}</div>
          </div>
        </div>
      `;
    }).join('');

    const commentsHTML = (issue.comments || []).map(c => {
      const cu = CH.DATA.getUser(c.userId) || { name: 'Anonymous', avatar: '👤' };
      return `
        <div class="comment-item">
          <span class="avatar-sm">${cu.avatar}</span>
          <div class="comment-body">
            <div class="comment-name">${cu.name} <span class="muted">· ${timeAgo(c.at)}</span></div>
            <div class="comment-text">${c.text}</div>
          </div>
        </div>
      `;
    }).join('');

    const isAuthority = me?.rank === 'Champion' || me?.rank === 'Hero';
    const statusBtns = isAuthority ? `
      <div class="authority-panel glass">
        <div class="authority-label">🏛️ Authority Actions</div>
        <div class="authority-btns">
          ${CH.DATA.STATUSES.filter(s => !['open','verified'].includes(s.id)).map(s =>
            `<button class="auth-btn" style="border-color:${s.color};color:${s.color}" onclick="CH.APP.updateIssueStatus('${issue.id}','${s.id}')">${s.label}</button>`
          ).join('')}
        </div>
      </div>
    ` : '';

    return `
      <div class="modal-overlay" id="issue-modal" onclick="if(event.target===this)CH.UI.closeModal()">
        <div class="modal-card glass">
          <button class="modal-close" onclick="CH.UI.closeModal()">✕</button>
          <div class="modal-header">
            <div class="issue-cat-pill large" style="background:${cat.mapColor}22;border:1px solid ${cat.mapColor}44;">
              <span>${cat.icon}</span> <span style="color:${cat.mapColor}">${cat.label}</span>
            </div>
            <div class="modal-badges">
              ${severityBadgeHTML(issue.severity)} ${statusBadgeHTML(issue.status)}
            </div>
          </div>
          <h2 class="modal-title">${issue.title}</h2>
          <div class="modal-location">📍 ${issue.location.address}</div>
          ${satBadgeHTML(issue)}
          <p class="modal-desc">${issue.description}</p>
          ${issue.imageUrl ? `<img src="${issue.imageUrl}" class="modal-image" alt="Issue photo">` : ''}

          <div class="modal-sections">
            <div class="modal-section">
              <div class="section-label">📅 Timeline</div>
              <div class="timeline-track">${timelineHTML}</div>
            </div>

            ${statusBtns}

            <div class="modal-section">
              <div class="section-label">💬 Community Discussion (${(issue.comments||[]).length})</div>
              <div class="comments-list">${commentsHTML || '<div class="muted" style="padding:12px 0">No comments yet. Be first!</div>'}</div>
              <div class="comment-form">
                <input type="text" id="comment-input-${issue.id}" class="comment-input" placeholder="Add your comment…" maxlength="300">
                <button class="btn-primary btn-sm" onclick="CH.APP.submitComment('${issue.id}')">Post</button>
              </div>
            </div>

            <div class="modal-section">
              <div class="section-label">📊 Issue Stats</div>
              <div class="modal-stats-row">
                <div class="modal-stat"><div class="modal-stat-val">${issue.votes||0}</div><div class="muted">Upvotes</div></div>
                <div class="modal-stat"><div class="modal-stat-val">${(issue.comments||[]).length}</div><div class="muted">Comments</div></div>
                <div class="modal-stat"><div class="modal-stat-val">${issue.satelliteConfidence||'—'}${issue.satelliteConfidence?'%':''}</div><div class="muted">Sat. Confidence</div></div>
                <div class="modal-stat"><div class="modal-stat-val">${timeAgo(issue.reportedAt)}</div><div class="muted">Reported</div></div>
              </div>
            </div>

            <div class="modal-section reporter-section">
              <div class="section-label">👤 Reported By</div>
              <div class="reporter-row">
                <span class="avatar-lg">${user.avatar}</span>
                <div>
                  <div class="reporter-name">${user.name}</div>
                  <div class="muted">${CH.GAMIFICATION.getRank(user.xp||0).icon} ${CH.GAMIFICATION.getRank(user.xp||0).name} · ${user.xp||0} XP</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function closeModal() {
    const m = document.getElementById('issue-modal');
    if (m) { m.classList.add('modal-closing'); setTimeout(() => m.remove(), 300); }
  }

  // ── Leaderboard card ──────────────────────────────────────────────────────
  function renderLeaderCard(user, rank) {
    const r = user.rankObj || CH.GAMIFICATION.getRank(user.xp || 0);
    const progress = CH.GAMIFICATION.getXPProgress(user.xp || 0);
    const nextRank = CH.GAMIFICATION.getNextRank(user.xp || 0);
    const medals = ['🥇','🥈','🥉'];

    return `
      <div class="leader-card glass ${rank <= 3 ? 'leader-top' : ''}">
        <div class="leader-rank">${rank <= 3 ? medals[rank-1] : `#${rank}`}</div>
        <div class="avatar-xl">${user.avatar}</div>
        <div class="leader-info">
          <div class="leader-name">${user.name}</div>
          <div class="leader-rank-badge" style="color:${r.color}">${r.icon} ${r.name}</div>
          <div class="xp-bar-wrap">
            <div class="xp-bar-track"><div class="xp-bar-fill" style="width:${progress}%;background:${r.color}"></div></div>
            <div class="xp-label muted">${user.xp||0} XP ${nextRank ? `/ ${nextRank.minXP}` : '(MAX)'}</div>
          </div>
          <div class="leader-badges">
            ${(user.badges||[]).map(b => {
              const badge = CH.GAMIFICATION.BADGES[b];
              return badge ? `<span class="badge-pill" title="${badge.desc}">${badge.icon} ${badge.label}</span>` : '';
            }).join('')}
          </div>
          <div class="leader-stats">
            <span>📝 ${user.issuesReported||0} reports</span>
            <span>✅ ${user.issuesValidated||0} validated</span>
          </div>
        </div>
      </div>
    `;
  }

  // ── AI Insight card ───────────────────────────────────────────────────────
  function renderInsightCard(title, value, icon, sub, color) {
    return `
      <div class="insight-card glass">
        <div class="insight-icon" style="background:${color}22;color:${color}">${icon}</div>
        <div class="insight-body">
          <div class="insight-label">${title}</div>
          <div class="insight-value" style="color:${color}">${value}</div>
          ${sub ? `<div class="insight-sub muted">${sub}</div>` : ''}
        </div>
      </div>
    `;
  }

  // ── Satellite scan progress bar ───────────────────────────────────────────
  function showSatelliteScanProgress(issueId, duration) {
    const card = document.getElementById(`card-${issueId}`);
    if (!card) return;
    const bar = document.createElement('div');
    bar.className = 'sat-scan-bar';
    bar.innerHTML = `
      <div class="sat-scan-label">🛰️ Satellite scanning…</div>
      <div class="sat-scan-track"><div class="sat-scan-fill" id="satfill-${issueId}"></div></div>
    `;
    card.appendChild(bar);

    let pct = 0;
    const interval = setInterval(() => {
      pct = Math.min(pct + (100 / (duration / 300)), 95);
      const fill = document.getElementById(`satfill-${issueId}`);
      if (fill) fill.style.width = pct + '%';
      if (pct >= 95) clearInterval(interval);
    }, 300);

    return interval;
  }

  // ── Category picker builder ───────────────────────────────────────────────
  function buildCategoryPicker(containerId, selectedId, onChange) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = CH.DATA.CATEGORIES.map(c => `
      <button type="button" class="cat-pill ${c.id === selectedId ? 'selected' : ''}"
        data-cat="${c.id}"
        style="${c.id === selectedId ? `background:${c.mapColor}33;border-color:${c.mapColor};color:${c.mapColor}` : ''}"
        onclick="CH.UI.selectCatPill('${containerId}','${c.id}')">
        ${c.icon} ${c.label}
      </button>
    `).join('');
  }

  function selectCatPill(containerId, catId) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.querySelectorAll('.cat-pill').forEach(b => {
      b.classList.remove('selected');
      b.removeAttribute('style');
    });
    const btn = container.querySelector(`[data-cat="${catId}"]`);
    if (btn) {
      btn.classList.add('selected');
      const cat = CH.DATA.CATEGORIES.find(c => c.id === catId);
      if (cat) btn.style.cssText = `background:${cat.mapColor}33;border-color:${cat.mapColor};color:${cat.mapColor}`;
    }
    // Dispatch custom event
    container.dispatchEvent(new CustomEvent('catchange', { detail: catId }));
  }

  return { showToast, launchConfetti, timeAgo, satBadgeHTML, statusBadgeHTML, severityBadgeHTML, renderIssueCard, renderIssueModal, closeModal, renderLeaderCard, renderInsightCard, showSatelliteScanProgress, buildCategoryPicker, selectCatPill };
})();
