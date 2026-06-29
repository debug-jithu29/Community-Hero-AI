// ai.js — AI categorization engine + satellite verification simulation
const CH = window.CH || {};
window.CH = CH;

CH.AI = (() => {
  // Keyword → category mapping
  const CATEGORY_RULES = [
    { category: 'pothole',      keywords: ['pothole','hole','crack','road','damage','broken road','asphalt','rough','uneven','tarmac','macadam','crater'] },
    { category: 'water',        keywords: ['water','flood','leak','pipe','drain','sewage','overflow','waterlog','puddle','puddle','burst','sewer','drainage','sewerage','stagnant'] },
    { category: 'streetlight',  keywords: ['light','dark','lamp','bulb','street light','streetlight','illuminate','bright','power','electric','night','visibility','lantern'] },
    { category: 'waste',        keywords: ['garbage','trash','waste','litter','dump','disposal','bin','smell','stench','rubbish','debris','cleanliness','sanitation','bio','medical waste'] },
    { category: 'footpath',     keywords: ['footpath','pavement','walkway','sidewalk','tile','step','trip','slip','pedestrian','path','pathway','broken tile','curb','kerb'] },
    { category: 'tree',         keywords: ['tree','branch','fallen','plant','roots','overgrown','vegetation','shrub','bush','trimming','leaves','blockage','storm','fallen tree'] },
    { category: 'encroachment', keywords: ['encroachment','illegal','obstruct','block','parking','shop','vendor','hawker','stall','construction','footpath block','public land'] },
    { category: 'traffic',      keywords: ['traffic','signal','congestion','accident','jam','road block','divider','sign','speed','crossing','zebra','junction','intersection','overtake'] },
  ];

  // Severity scoring based on keywords
  const SEVERITY_KEYWORDS = {
    critical: ['emergency','urgent','ambulance','accident','death','fatal','collapse','burst','flood','danger','hazard','fire','chemical','toxic','immediate','critical','severe'],
    high:     ['broken','blocked','dark','unsafe','large','major','significant','serious','deep','multiple','several','week','days','growing','widespread'],
    medium:   ['partial','moderate','medium','some','occasional','minor damage','intermittent','irregular','sometimes'],
    low:      ['small','minor','tiny','slight','cosmetic','aesthetic','nuisance','inconvenience','low priority']
  };

  function categorize(title, description) {
    const text = (title + ' ' + description).toLowerCase();
    let bestCategory = 'other';
    let bestScore = 0;

    for (const rule of CATEGORY_RULES) {
      let score = 0;
      for (const kw of rule.keywords) {
        if (text.includes(kw)) score += (title.toLowerCase().includes(kw) ? 3 : 1);
      }
      if (score > bestScore) { bestScore = score; bestCategory = rule.category; }
    }

    return bestCategory;
  }

  function estimateSeverity(title, description) {
    const text = (title + ' ' + description).toLowerCase();
    for (const [sev, keywords] of Object.entries(SEVERITY_KEYWORDS)) {
      for (const kw of keywords) {
        if (text.includes(kw)) return sev;
      }
    }
    return 'medium';
  }

  function suggestTags(title, description, category) {
    const text = (title + ' ' + description).toLowerCase();
    const allKws = CATEGORY_RULES.flatMap(r => r.keywords);
    const tags = new Set();
    if (category) tags.add(category.replace('_', '-'));
    for (const kw of allKws) {
      if (text.includes(kw) && kw.length > 3) tags.add(kw.replace(' ', '-'));
    }
    return [...tags].slice(0, 5);
  }

  // Satellite verification simulation
  // Phases: scanning → confirmed (verifies issue exists) → resolved_confirmed (verifies resolution)
  function startSatelliteScan(issueId, onVerified) {
    const delay = 12000 + Math.random() * 18000; // 12–30 seconds
    const confidence = Math.floor(78 + Math.random() * 20); // 78–97%

    return setTimeout(() => {
      const issue = CH.DATA.getIssue(issueId);
      if (!issue) return;
      if (issue.satelliteStatus === 'scanning') {
        const updated = CH.DATA.updateIssue(issueId, {
          satelliteStatus: 'confirmed',
          satelliteConfidence: confidence,
          satelliteAt: Date.now(),
          status: issue.status === 'open' ? 'verified' : issue.status,
          timeline: [...(issue.timeline || []), { status: 'verified', at: Date.now(), by: 'satellite_ai' }]
        });
        if (onVerified) onVerified(updated);
        CH.UI.showToast(
          `🛰️ Satellite Scan Complete — Issue verified with ${confidence}% confidence`,
          'satellite'
        );
      }
    }, delay);
  }

  function startResolutionConfirmScan(issueId, onConfirmed) {
    const delay = 15000 + Math.random() * 20000; // 15–35 seconds
    const confidence = Math.floor(85 + Math.random() * 14);

    return setTimeout(() => {
      const issue = CH.DATA.getIssue(issueId);
      if (!issue) return;
      if (issue.status === 'resolved' && issue.satelliteStatus !== 'resolved_confirmed') {
        const updated = CH.DATA.updateIssue(issueId, {
          satelliteStatus: 'resolved_confirmed',
          satelliteConfidence: confidence,
          satelliteAt: Date.now(),
        });
        if (onConfirmed) onConfirmed(updated);
        CH.UI.showToast(
          `✅ Satellite Confirmed — Issue resolved verified with ${confidence}% confidence`,
          'success'
        );
      }
    }, delay);
  }

  // AI Insights generation
  function generateInsights() {
    const issues = CH.DATA.getIssues();
    const now = Date.now();
    const week = 7 * 86400000;

    // Category distribution
    const catCounts = {};
    CH.DATA.CATEGORIES.forEach(c => catCounts[c.id] = 0);
    issues.forEach(i => { catCounts[i.category] = (catCounts[i.category] || 0) + 1; });

    // Hottest category
    const hottestCat = Object.entries(catCounts).sort((a, b) => b[1] - a[1])[0];
    const catLabel = CH.DATA.CATEGORIES.find(c => c.id === hottestCat[0])?.label || hottestCat[0];

    // Resolution rate
    const resolved = issues.filter(i => i.status === 'resolved' || i.status === 'closed').length;
    const resRate = issues.length > 0 ? Math.round((resolved / issues.length) * 100) : 0;

    // Avg resolution time (mock)
    const avgResTime = 4.2; // days

    // Hot zone (most common area based on location clusters)
    const openCritical = issues.filter(i => i.status === 'open' && i.severity === 'critical').length;

    // Trend (issues last 7 days vs prior 7 days)
    const recent = issues.filter(i => now - i.reportedAt < week).length;
    const prior  = issues.filter(i => now - i.reportedAt >= week && now - i.reportedAt < 2 * week).length;
    const trend  = prior > 0 ? Math.round(((recent - prior) / prior) * 100) : (recent > 0 ? 100 : 0);

    return {
      catCounts,
      hottestCat: catLabel,
      resolutionRate: resRate,
      avgResolutionDays: avgResTime,
      openCriticalCount: openCritical,
      recentTrend: trend,
      communityHealthScore: Math.max(10, Math.min(100, resRate + 20 - openCritical * 5)),
      totalIssues: issues.length,
      aiSummary: generateNLSummary(catLabel, resRate, trend, openCritical, issues.length)
    };
  }

  function generateNLSummary(hottestCat, resRate, trend, criticalOpen, total) {
    const trendStr = trend > 0 ? `📈 Reports increased by ${trend}% this week.` : trend < 0 ? `📉 Reports decreased by ${Math.abs(trend)}% this week.` : `📊 Reporting activity is stable this week.`;
    const resStr = resRate > 70 ? 'excellent resolution rate' : resRate > 40 ? 'moderate resolution rate' : 'low resolution rate';
    const critStr = criticalOpen > 0 ? `⚠️ ${criticalOpen} critical issue${criticalOpen > 1 ? 's' : ''} still need urgent attention.` : '✅ No critical issues are currently unaddressed.';
    return `Your community has reported ${total} issues so far with an ${resStr} of ${resRate}%. The most common problem type is <strong>${hottestCat}</strong>. ${trendStr} ${critStr}`;
  }

  // Predictive hot zones based on coordinates
  function getPredictiveHotZones() {
    const issues = CH.DATA.getIssues();
    const zones = [];
    const processed = new Set();

    issues.forEach(issue => {
      if (processed.has(issue.id)) return;
      const nearby = issues.filter(other =>
        other.id !== issue.id &&
        !processed.has(other.id) &&
        Math.abs(other.location.lat - issue.location.lat) < 0.015 &&
        Math.abs(other.location.lng - issue.location.lng) < 0.015
      );
      if (nearby.length >= 1) {
        const allInZone = [issue, ...nearby];
        allInZone.forEach(i => processed.add(i.id));
        const avgLat = allInZone.reduce((s, i) => s + i.location.lat, 0) / allInZone.length;
        const avgLng = allInZone.reduce((s, i) => s + i.location.lng, 0) / allInZone.length;
        zones.push({
          lat: avgLat, lng: avgLng,
          count: allInZone.length,
          categories: [...new Set(allInZone.map(i => i.category))],
          riskLevel: allInZone.some(i => i.severity === 'critical') ? 'high' : 'medium',
          address: issue.location.address
        });
      }
    });

    return zones.sort((a, b) => b.count - a.count).slice(0, 5);
  }

  return { categorize, estimateSeverity, suggestTags, startSatelliteScan, startResolutionConfirmScan, generateInsights, getPredictiveHotZones };
})();
