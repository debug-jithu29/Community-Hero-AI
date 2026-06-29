// data.js — localStorage data layer
const CH = window.CH || {};
window.CH = CH;

CH.DATA = (() => {
  const KEYS = { issues: 'ch_issues', users: 'ch_users', currentUser: 'ch_current_user', meta: 'ch_meta' };

  const CATEGORIES = [
    { id: 'pothole',      label: 'Pothole / Road Damage', icon: '🕳️',  color: '#f59e0b', mapColor: '#f59e0b' },
    { id: 'water',        label: 'Water & Drainage',       icon: '💧',  color: '#06b6d4', mapColor: '#06b6d4' },
    { id: 'streetlight',  label: 'Street Lighting',        icon: '💡',  color: '#a78bfa', mapColor: '#a78bfa' },
    { id: 'waste',        label: 'Waste & Sanitation',     icon: '🗑️',  color: '#10b981', mapColor: '#10b981' },
    { id: 'footpath',     label: 'Footpath / Pavement',    icon: '🚶',  color: '#fb923c', mapColor: '#fb923c' },
    { id: 'tree',         label: 'Tree / Environment',     icon: '🌳',  color: '#34d399', mapColor: '#34d399' },
    { id: 'encroachment', label: 'Encroachment',           icon: '🚧',  color: '#f43f5e', mapColor: '#f43f5e' },
    { id: 'traffic',      label: 'Traffic & Signals',      icon: '🚦',  color: '#facc15', mapColor: '#facc15' },
    { id: 'other',        label: 'Other',                  icon: '📌',  color: '#94a3b8', mapColor: '#94a3b8' },
  ];

  const STATUSES = [
    { id: 'open',        label: 'Open',        color: '#f59e0b' },
    { id: 'verified',    label: 'Verified',    color: '#06b6d4' },
    { id: 'assigned',    label: 'Assigned',    color: '#a78bfa' },
    { id: 'in_progress', label: 'In Progress', color: '#3b82f6' },
    { id: 'resolved',    label: 'Resolved',    color: '#10b981' },
    { id: 'closed',      label: 'Closed',      color: '#6b7280' },
  ];

  const SEVERITIES = [
    { id: 'low',      label: 'Low',      color: '#10b981', score: 1 },
    { id: 'medium',   label: 'Medium',   color: '#f59e0b', score: 2 },
    { id: 'high',     label: 'High',     color: '#f97316', score: 3 },
    { id: 'critical', label: 'Critical', color: '#ef4444', score: 4 },
  ];

  // Seed data — realistic Indian city issues
  const SEED_ISSUES = [
    {
      id: 'issue_seed_1',
      title: 'Large pothole on main road near City Junction',
      description: 'A massive pothole has formed after recent rains. Vehicles are swerving dangerously. Two-wheelers have already had accidents.',
      category: 'pothole', severity: 'critical',
      location: { lat: 12.9716, lng: 77.5946, address: 'MG Road, Bengaluru' },
      imageUrl: null, reportedBy: 'user_2', reportedAt: Date.now() - 86400000 * 3,
      status: 'in_progress',
      satelliteStatus: 'confirmed', satelliteConfidence: 94, satelliteAt: Date.now() - 86400000 * 2,
      votes: 47, comments: [
        { id: 'c1', userId: 'user_3', text: 'I almost fell here yesterday!', at: Date.now() - 86400000 * 2 },
        { id: 'c2', userId: 'user_4', text: 'Corporation should fix this immediately.', at: Date.now() - 86400000 }
      ],
      tags: ['road', 'pothole', 'accident-prone'], timeline: [
        { status: 'open', at: Date.now() - 86400000 * 3 },
        { status: 'verified', at: Date.now() - 86400000 * 2 },
        { status: 'assigned', at: Date.now() - 86400000 * 1.5 },
        { status: 'in_progress', at: Date.now() - 86400000 }
      ]
    },
    {
      id: 'issue_seed_2',
      title: 'Water pipe burst — road flooding',
      description: 'Underground pipe burst is causing water to gush out near the park entrance. Road is flooded and vehicles cannot pass.',
      category: 'water', severity: 'critical',
      location: { lat: 12.9352, lng: 77.6245, address: 'Koramangala 5th Block, Bengaluru' },
      imageUrl: null, reportedBy: 'user_3', reportedAt: Date.now() - 86400000 * 1.5,
      status: 'verified',
      satelliteStatus: 'confirmed', satelliteConfidence: 91, satelliteAt: Date.now() - 86400000,
      votes: 32, comments: [
        { id: 'c3', userId: 'user_1', text: 'My basement is flooded too.', at: Date.now() - 86400000 }
      ],
      tags: ['water', 'flooding', 'pipe-burst'], timeline: [
        { status: 'open', at: Date.now() - 86400000 * 1.5 },
        { status: 'verified', at: Date.now() - 86400000 }
      ]
    },
    {
      id: 'issue_seed_3',
      title: 'Street light out for 2 weeks — dark stretch',
      description: 'Four consecutive streetlights are non-functional on this road. The area is pitch dark at night and feels unsafe for pedestrians.',
      category: 'streetlight', severity: 'high',
      location: { lat: 12.9784, lng: 77.6408, address: 'Indiranagar 12th Main, Bengaluru' },
      imageUrl: null, reportedBy: 'user_1', reportedAt: Date.now() - 86400000 * 7,
      status: 'resolved',
      satelliteStatus: 'resolved_confirmed', satelliteConfidence: 96, satelliteAt: Date.now() - 86400000 * 0.5,
      votes: 28, comments: [], tags: ['lighting', 'safety', 'dark'],
      timeline: [
        { status: 'open', at: Date.now() - 86400000 * 7 },
        { status: 'verified', at: Date.now() - 86400000 * 6 },
        { status: 'assigned', at: Date.now() - 86400000 * 4 },
        { status: 'in_progress', at: Date.now() - 86400000 * 2 },
        { status: 'resolved', at: Date.now() - 86400000 * 0.5 }
      ]
    },
    {
      id: 'issue_seed_4',
      title: 'Garbage pile not collected for 5 days',
      description: 'The municipal garbage collection has been irregular. A large pile has built up causing stench and attracting animals.',
      category: 'waste', severity: 'high',
      location: { lat: 12.9082, lng: 77.5786, address: 'JP Nagar 7th Phase, Bengaluru' },
      imageUrl: null, reportedBy: 'user_4', reportedAt: Date.now() - 86400000 * 5,
      status: 'assigned',
      satelliteStatus: 'confirmed', satelliteConfidence: 88, satelliteAt: Date.now() - 86400000 * 4,
      votes: 23, comments: [
        { id: 'c4', userId: 'user_2', text: 'Health hazard. Children play here.', at: Date.now() - 86400000 * 3 }
      ],
      tags: ['garbage', 'sanitation', 'health-hazard'],
      timeline: [
        { status: 'open', at: Date.now() - 86400000 * 5 },
        { status: 'verified', at: Date.now() - 86400000 * 4 },
        { status: 'assigned', at: Date.now() - 86400000 * 2 }
      ]
    },
    {
      id: 'issue_seed_5',
      title: 'Broken footpath tiles — trip hazard for elderly',
      description: 'Multiple footpath tiles have cracked and uprooted. Senior citizens and school children are at high risk.',
      category: 'footpath', severity: 'medium',
      location: { lat: 12.9592, lng: 77.6974, address: 'Whitefield Main Road, Bengaluru' },
      imageUrl: null, reportedBy: 'user_5', reportedAt: Date.now() - 86400000 * 2,
      status: 'open',
      satelliteStatus: 'confirmed', satelliteConfidence: 82, satelliteAt: Date.now() - 86400000 * 1.5,
      votes: 15, comments: [], tags: ['footpath', 'safety', 'elderly'],
      timeline: [{ status: 'open', at: Date.now() - 86400000 * 2 }, { status: 'verified', at: Date.now() - 86400000 * 1.5 }]
    },
    {
      id: 'issue_seed_6',
      title: 'Large tree fallen blocking road after storm',
      description: 'A tree fell during last night\'s storm and is blocking 60% of the road. Traffic is severely disrupted.',
      category: 'tree', severity: 'high',
      location: { lat: 12.9121, lng: 77.6446, address: 'Banashankari 3rd Stage, Bengaluru' },
      imageUrl: null, reportedBy: 'user_6', reportedAt: Date.now() - 86400000 * 0.5,
      status: 'verified',
      satelliteStatus: 'confirmed', satelliteConfidence: 97, satelliteAt: Date.now() - 86400000 * 0.3,
      votes: 41, comments: [
        { id: 'c5', userId: 'user_1', text: 'Ambulances can\'t pass. URGENT!', at: Date.now() - 86400000 * 0.4 }
      ],
      tags: ['tree', 'blocking', 'emergency'],
      timeline: [
        { status: 'open', at: Date.now() - 86400000 * 0.5 },
        { status: 'verified', at: Date.now() - 86400000 * 0.3 }
      ]
    },
    {
      id: 'issue_seed_7',
      title: 'Illegal encroachment on public footpath',
      description: 'A shop has extended into the public footpath with a permanent structure, blocking pedestrian movement completely.',
      category: 'encroachment', severity: 'medium',
      location: { lat: 13.0047, lng: 77.5921, address: 'Malleshwaram 18th Cross, Bengaluru' },
      imageUrl: null, reportedBy: 'user_7', reportedAt: Date.now() - 86400000 * 10,
      status: 'open',
      satelliteStatus: 'confirmed', satelliteConfidence: 79, satelliteAt: Date.now() - 86400000 * 9,
      votes: 19, comments: [], tags: ['encroachment', 'footpath'],
      timeline: [{ status: 'open', at: Date.now() - 86400000 * 10 }, { status: 'verified', at: Date.now() - 86400000 * 9 }]
    },
    {
      id: 'issue_seed_8',
      title: 'Traffic signal malfunctioning — causing chaos',
      description: 'The signal at this busy intersection has been stuck on red for 3 days. Traffic police needed urgently.',
      category: 'traffic', severity: 'high',
      location: { lat: 12.9910, lng: 77.5630, address: 'Hebbal Flyover Junction, Bengaluru' },
      imageUrl: null, reportedBy: 'user_8', reportedAt: Date.now() - 86400000 * 3,
      status: 'resolved',
      satelliteStatus: 'resolved_confirmed', satelliteConfidence: 93, satelliteAt: Date.now() - 86400000 * 1,
      votes: 56, comments: [
        { id: 'c6', userId: 'user_2', text: 'Fixed finally! Great response this time.', at: Date.now() - 86400000 }
      ],
      tags: ['traffic', 'signal', 'junction'],
      timeline: [
        { status: 'open', at: Date.now() - 86400000 * 3 },
        { status: 'verified', at: Date.now() - 86400000 * 2.5 },
        { status: 'assigned', at: Date.now() - 86400000 * 2 },
        { status: 'in_progress', at: Date.now() - 86400000 * 1.5 },
        { status: 'resolved', at: Date.now() - 86400000 }
      ]
    }
  ];

  const SEED_USERS = [
    { id: 'user_1', name: 'Priya Sharma',    avatar: '👩', xp: 1240, rank: 'Champion',  badges: ['first_report','streak','top_validator'], issuesReported: 12, issuesValidated: 34 },
    { id: 'user_2', name: 'Rahul Mehta',     avatar: '👨', xp: 980,  rank: 'Validator', badges: ['first_report','streak'], issuesReported: 9, issuesValidated: 28 },
    { id: 'user_3', name: 'Anita Desai',     avatar: '👩', xp: 750,  rank: 'Reporter',  badges: ['first_report'], issuesReported: 7, issuesValidated: 15 },
    { id: 'user_4', name: 'Suresh Patel',    avatar: '👨', xp: 620,  rank: 'Reporter',  badges: ['first_report'], issuesReported: 6, issuesValidated: 12 },
    { id: 'user_5', name: 'Kavitha Nair',    avatar: '👩', xp: 490,  rank: 'Reporter',  badges: ['first_report'], issuesReported: 5, issuesValidated: 8  },
    { id: 'user_6', name: 'Vikram Rao',      avatar: '👨', xp: 320,  rank: 'Newcomer',  badges: ['first_report'], issuesReported: 3, issuesValidated: 4  },
    { id: 'user_7', name: 'Meena Krishnan',  avatar: '👩', xp: 210,  rank: 'Newcomer',  badges: [], issuesReported: 2, issuesValidated: 3 },
    { id: 'user_8', name: 'Arjun Bhat',      avatar: '👨', xp: 150,  rank: 'Newcomer',  badges: [], issuesReported: 1, issuesValidated: 2 },
  ];

  function init() {
    if (!localStorage.getItem(KEYS.issues)) {
      localStorage.setItem(KEYS.issues, JSON.stringify(SEED_ISSUES));
    }
    if (!localStorage.getItem(KEYS.users)) {
      localStorage.setItem(KEYS.users, JSON.stringify(SEED_USERS));
    }
    if (!localStorage.getItem(KEYS.currentUser)) {
      // Default: first user as "me"
      localStorage.setItem(KEYS.currentUser, 'user_1');
    }
    if (!localStorage.getItem(KEYS.meta)) {
      localStorage.setItem(KEYS.meta, JSON.stringify({ lastScan: null }));
    }
  }

  function getIssues() {
    return JSON.parse(localStorage.getItem(KEYS.issues) || '[]');
  }

  function getIssue(id) {
    return getIssues().find(i => i.id === id);
  }

  function saveIssues(issues) {
    localStorage.setItem(KEYS.issues, JSON.stringify(issues));
  }

  function addIssue(issue) {
    const issues = getIssues();
    issues.unshift(issue);
    saveIssues(issues);
    return issue;
  }

  function updateIssue(id, updates) {
    const issues = getIssues();
    const idx = issues.findIndex(i => i.id === id);
    if (idx !== -1) {
      issues[idx] = { ...issues[idx], ...updates };
      saveIssues(issues);
      return issues[idx];
    }
    return null;
  }

  function getUsers() {
    return JSON.parse(localStorage.getItem(KEYS.users) || '[]');
  }

  function getUser(id) {
    return getUsers().find(u => u.id === id);
  }

  function getCurrentUser() {
    const id = localStorage.getItem(KEYS.currentUser);
    return getUser(id);
  }

  function updateUser(id, updates) {
    const users = getUsers();
    const idx = users.findIndex(u => u.id === id);
    if (idx !== -1) {
      users[idx] = { ...users[idx], ...updates };
      localStorage.setItem(KEYS.users, JSON.stringify(users));
      return users[idx];
    }
    return null;
  }

  function voteIssue(issueId) {
    const key = `ch_voted_${issueId}`;
    if (localStorage.getItem(key)) return false;
    const issue = getIssue(issueId);
    if (!issue) return false;
    updateIssue(issueId, { votes: (issue.votes || 0) + 1 });
    localStorage.setItem(key, '1');
    return true;
  }

  function addComment(issueId, text) {
    const issue = getIssue(issueId);
    if (!issue) return null;
    const user = getCurrentUser();
    const comment = { id: 'c_' + Date.now(), userId: user.id, text, at: Date.now() };
    const comments = [...(issue.comments || []), comment];
    updateIssue(issueId, { comments });
    return comment;
  }

  function generateId() {
    return 'issue_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
  }

  return { init, getIssues, getIssue, saveIssues, addIssue, updateIssue, getUsers, getUser, getCurrentUser, updateUser, voteIssue, addComment, generateId, CATEGORIES, STATUSES, SEVERITIES };
})();
