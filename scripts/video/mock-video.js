// Stand-in for the chrome.* APIs for the explainer video. Same idea as
// scripts/screenshots/mock.js, but the store lives on the top window so the
// side panel and the dashboard frames share it: a job saved in the panel
// really shows up in the dashboard. All companies are fictional.
(() => {
  const T = window.top;
  const clone = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));

  if (!T.__jt) {
    const app = (id, date, company, role, status, note = '') => ({
      id, date, company, role, status, note,
      pageUrl: `https://careers.${company.toLowerCase().replace(/[^a-z]/g, '')}.example/jobs/${id}`,
      jobDescription: `${role} at ${company}. Full job description saved from the posting.`,
    });
    T.__jt = {
      store: {
        applications: [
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
        ],
      },
      listeners: [],
      // What "Fill from this page" finds; the stage switches it with the tab.
      posting: 'brightwave',
      postings: {
        brightwave: {
          company: 'Brightwave',
          role: 'Senior Product Designer',
          pageUrl: 'https://careers.brightwave.example/jobs/senior-product-designer',
          jobDescription: `About the role
Brightwave is looking for a Senior Product Designer to shape how thousands of small teams plan their week. You'll own end-to-end flows, from research to polished UI, and work closely with product and engineering.

What you'll do
• Lead design for our planning and scheduling features
• Run discovery with customers and turn insights into prototypes
• Contribute to and grow our design system`,
        },
        lumen: {
          company: 'Lumen Health',
          role: 'Senior UX Designer',
          pageUrl: 'https://jobs.lumenhealth.example/senior-ux-designer',
          jobDescription: `About Lumen Health
We build tools that help clinics spend less time on paperwork and more time with patients.

The role
As a Senior UX Designer you'll own the patient check-in experience across web and mobile.`,
        },
      },
      onOpenDashboard: null,
    };
  }
  const J = T.__jt;

  const params = new URLSearchParams(location.search);
  if (params.get('theme')) localStorage.setItem('theme', params.get('theme'));

  const pick = (keys) => {
    if (keys == null) return clone(J.store);
    const list = typeof keys === 'string' ? [keys] : Array.isArray(keys) ? keys : Object.keys(keys);
    const out = {};
    for (const k of list) if (k in J.store) out[k] = clone(J.store[k]);
    return out;
  };
  const fire = (changes) => J.listeners.forEach((l) => l(clone(changes), 'local'));
  const noop = () => {};
  const tab = { id: 1, windowId: 1, url: 'https://example.com', title: 'Job posting' };

  window.chrome = {
    storage: {
      local: {
        get: async (k) => pick(k),
        set: async (obj) => {
          const ch = {};
          for (const [k, v] of Object.entries(obj)) {
            ch[k] = { oldValue: J.store[k], newValue: clone(v) };
            J.store[k] = clone(v);
          }
          fire(ch);
        },
        remove: async (k) => {
          const ch = {};
          for (const key of [].concat(k)) { ch[key] = { oldValue: J.store[key] }; delete J.store[key]; }
          fire(ch);
        },
      },
      onChanged: {
        addListener: (f) => J.listeners.push(f),
        removeListener: (f) => { const i = J.listeners.indexOf(f); if (i >= 0) J.listeners.splice(i, 1); },
      },
    },
    runtime: { getURL: (p) => '/' + p.replace(/^\//, ''), onInstalled: { addListener: noop }, id: 'mock' },
    tabs: {
      query: async () => [tab],
      create: async () => { if (J.onOpenDashboard) J.onOpenDashboard(); return tab; },
    },
    windows: { getCurrent: async () => ({ id: 1 }) },
    sidePanel: { open: async () => {}, setPanelBehavior: async () => {} },
    permissions: { contains: async () => true, request: async () => true },
    scripting: {
      executeScript: async () => {
        await new Promise((r) => setTimeout(r, 900)); // "Reading this page…"
        return [{ result: clone(J.postings[J.posting]) }];
      },
    },
    identity: { getAuthToken: async () => { throw new Error('offline'); }, removeCachedAuthToken: async () => {} },
  };
})();
