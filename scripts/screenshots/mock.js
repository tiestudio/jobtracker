// Stand-in for the chrome.* APIs so the built pages render with sample data.
(() => {
  const params = new URLSearchParams(location.search);
  const scene = params.get('scene') || 'filled';
  localStorage.setItem('theme', params.get('theme') || 'light');

  const app = (id, date, company, role, status, note = '', url = '') => ({
    id, date, company, role, status, note,
    pageUrl: url || `https://careers.${company.toLowerCase().replace(/[^a-z]/g, '')}.example/jobs/${id}`,
    jobDescription: `${role} at ${company}. Full job description saved from the posting.`,
  });

  const applications = [
    app('a1', '28/11/2026', 'Northwind Labs', 'Product Designer', 'Interview', 'Portfolio review on Thursday'),
    app('a2', '27/11/2026', 'Lumen Health', 'Senior UX Designer', 'Applied'),
    app('a3', '25/11/2026', 'Fernhill Studio', 'Design Lead', 'Applied', 'Referred by Sam'),
    app('a4', '24/11/2026', 'Orbit Payments', 'Product Designer', 'No answer'),
    app('a5', '21/11/2026', 'Tidepool', 'UX Researcher', 'Rejected', 'Asked for feedback'),
    app('a6', '19/11/2026', 'Copperleaf', 'Senior Product Designer', 'Offer', 'Offer call 3 Dec, negotiate start date'),
    app('a7', '18/11/2026', 'Bluebird Travel', 'UI Designer', 'Applied'),
    app('a8', '14/11/2026', 'Maple & Moss', 'Brand Designer', 'Interview', '2nd round with the CEO'),
    app('a9', '12/11/2026', 'Quanta Robotics', 'Product Designer', 'No answer'),
    app('a10', '10/11/2026', 'Harbor Analytics', 'Design Systems Designer', 'Rejected'),
    app('a11', '6/11/2026', 'Pinecrest Bank', 'Senior UX Designer', 'Applied'),
    app('a12', '3/11/2026', 'Solace Audio', 'Interaction Designer', 'No answer'),
  ];

  const jd = `About the role
Brightwave is looking for a Senior Product Designer to shape how thousands of small teams plan their week. You'll own end-to-end flows, from research to polished UI, and work closely with product and engineering.

What you'll do
• Lead design for our planning and scheduling features
• Run discovery with customers and turn insights into prototypes
• Contribute to and grow our design system`;

  const current = {
    filled: {
      id: 'cur', date: '01/12/2026', company: 'Brightwave', role: 'Senior Product Designer',
      jobDescription: jd, pageUrl: 'https://careers.brightwave.example/jobs/senior-product-designer',
      status: 'Applied', note: '',
    },
    dup: {
      id: 'cur', date: '01/12/2026', company: 'Lumen Health', role: 'Senior UX Designer',
      jobDescription: `About Lumen Health\nWe build tools that help clinics spend less time on paperwork and more time with patients.\n\nThe role\nAs a Senior UX Designer you'll own the patient check-in experience across web and mobile.`,
      pageUrl: 'https://jobs.lumenhealth.example/senior-ux-designer',
      status: 'Applied', note: '',
    },
    empty: {
      id: 'cur', date: '01/12/2026', company: '', role: '', jobDescription: '', pageUrl: '', status: 'Applied', note: '',
    },
  };

  const store = {
    applications,
    currentEntry: current[scene] || current.filled,
  };
  const listeners = [];
  const pick = (keys) => {
    if (keys == null) return { ...store };
    const list = typeof keys === 'string' ? [keys] : Array.isArray(keys) ? keys : Object.keys(keys);
    const out = {};
    for (const k of list) if (k in store) out[k] = store[k];
    return out;
  };
  const fire = (changes) => listeners.forEach((l) => l(changes, 'local'));
  const noop = () => {};
  const tab = { id: 1, windowId: 1, url: store.currentEntry.pageUrl, title: 'Job posting' };

  window.chrome = {
    storage: {
      local: {
        get: async (k) => pick(k),
        set: async (obj) => {
          const ch = {};
          for (const [k, v] of Object.entries(obj)) { ch[k] = { oldValue: store[k], newValue: v }; store[k] = v; }
          fire(ch);
        },
        remove: async (k) => {
          const ch = {};
          for (const key of [].concat(k)) { ch[key] = { oldValue: store[key] }; delete store[key]; }
          fire(ch);
        },
      },
      onChanged: { addListener: (f) => listeners.push(f), removeListener: noop },
    },
    runtime: { getURL: (p) => '/' + p.replace(/^\//, ''), onInstalled: { addListener: noop }, id: 'mock' },
    tabs: { query: async () => [tab], create: async () => tab },
    windows: { getCurrent: async () => ({ id: 1 }) },
    sidePanel: { open: async () => {}, setPanelBehavior: async () => {} },
    permissions: { contains: async () => true, request: async () => true },
    scripting: { executeScript: async () => [{ result: null }] },
    identity: { getAuthToken: async () => { throw new Error('offline'); }, removeCachedAuthToken: async () => {} },
  };

  // Optional: click something once the app has rendered (?click=css-selector).
  const click = params.get('click');
  if (click) {
    const tryClick = (n) => {
      const el = document.querySelector(click);
      if (el) el.click(); else if (n > 0) setTimeout(() => tryClick(n - 1), 100);
    };
    window.addEventListener('load', () => setTimeout(() => tryClick(30), 300));
  }
})();
