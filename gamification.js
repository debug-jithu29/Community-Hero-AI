// gamification.js — XP, badges, rank system
const CH = window.CH || {};
window.CH = CH;

CH.GAMIFICATION = (() => {
  const XP_REWARDS = {
    report_issue: 50,
    validate_issue: 20,
    comment: 10,
    issue_resolved: 100,
    streak_bonus: 25
  };

  const RANKS = [
    { name: 'Newcomer',  minXP: 0,    icon: '🌱', color: '#94a3b8' },
    { name: 'Reporter',  minXP: 200,  icon: '📝', color: '#10b981' },
    { name: 'Validator', minXP: 500,  icon: '🔍', color: '#06b6d4' },
    { name: 'Champion',  minXP: 1000, icon: '⚡', color: '#a78bfa' },
    { name: 'Hero',      minXP: 2000, icon: '🦸', color: '#f59e0b' },
  ];

  const BADGES = {
    first_report:   { id: 'first_report',   label: 'First Report',     icon: '🚀', desc: 'Submitted your first issue' },
    streak:         { id: 'streak',          label: 'Streak Reporter',  icon: '🔥', desc: 'Reported issues 3 days in a row' },
    top_validator:  { id: 'top_validator',   label: 'Top Validator',    icon: '✅', desc: 'Validated 25+ issues' },
    local_legend:   { id: 'local_legend',    label: 'Local Legend',     icon: '🌟', desc: 'Earned 1000+ XP' },
    quick_reporter: { id: 'quick_reporter',  label: 'Quick Reporter',   icon: '⚡', desc: 'Report resolved in under 48h' },
    community_hero: { id: 'community_hero',  label: 'Community Hero',   icon: '🦸', desc: 'Reached Hero rank' },
  };

  function getRank(xp) {
    let rank = RANKS[0];
    for (const r of RANKS) {
      if (xp >= r.minXP) rank = r;
    }
    return rank;
  }

  function getNextRank(xp) {
    for (const r of RANKS) {
      if (xp < r.minXP) return r;
    }
    return null;
  }

  function getXPProgress(xp) {
    const current = getRank(xp);
    const next = getNextRank(xp);
    if (!next) return 100;
    const range = next.minXP - current.minXP;
    const progress = xp - current.minXP;
    return Math.round((progress / range) * 100);
  }

  function awardXP(userId, action, amount) {
    const user = CH.DATA.getUser(userId);
    if (!user) return;
    const xpAmount = amount || XP_REWARDS[action] || 10;
    const newXP = (user.xp || 0) + xpAmount;
    const oldRank = getRank(user.xp || 0);
    const newRank = getRank(newXP);
    const updates = { xp: newXP, rank: newRank.name };

    // Check for new badges
    const earnedBadges = [...(user.badges || [])];
    if (action === 'report_issue' && !earnedBadges.includes('first_report') && (user.issuesReported || 0) === 0) {
      earnedBadges.push('first_report');
      CH.UI.showToast('🏅 Badge Earned: First Report!', 'badge');
    }
    if ((user.issuesValidated || 0) + (action === 'validate_issue' ? 1 : 0) >= 25 && !earnedBadges.includes('top_validator')) {
      earnedBadges.push('top_validator');
      CH.UI.showToast('🏅 Badge Earned: Top Validator!', 'badge');
    }
    if (newXP >= 1000 && !earnedBadges.includes('local_legend')) {
      earnedBadges.push('local_legend');
      CH.UI.showToast('🏅 Badge Earned: Local Legend!', 'badge');
    }
    if (newRank.name === 'Hero' && !earnedBadges.includes('community_hero')) {
      earnedBadges.push('community_hero');
      CH.UI.showToast('🦸 You reached HERO rank!', 'badge');
    }

    updates.badges = earnedBadges;

    if (action === 'report_issue')   updates.issuesReported  = (user.issuesReported  || 0) + 1;
    if (action === 'validate_issue') updates.issuesValidated = (user.issuesValidated || 0) + 1;

    CH.DATA.updateUser(userId, updates);

    // Show XP animation if rank changed
    if (oldRank.name !== newRank.name) {
      CH.UI.showToast(`🎉 Rank Up! You are now a ${newRank.icon} ${newRank.name}!`, 'rank');
    }

    return { xpAmount, newXP, newRank, rankUp: oldRank.name !== newRank.name };
  }

  function getLeaderboard() {
    return CH.DATA.getUsers()
      .map(u => ({ ...u, rankObj: getRank(u.xp || 0) }))
      .sort((a, b) => (b.xp || 0) - (a.xp || 0));
  }

  return { RANKS, BADGES, XP_REWARDS, getRank, getNextRank, getXPProgress, awardXP, getLeaderboard };
})();
