export interface DetectedJobInfo {
  role?: string;
  company?: string;
  jobDescription?: string;
  pageUrl?: string;
}

// Passed directly to chrome.scripting.executeScript's `func` option, which
// serializes and runs only this one function inside the target page's
// isolated world — it can't reach sibling module-level helpers, so
// everything (including small helpers) has to live nested in here rather
// than split into separate exports like the original this was ported from
// (Submitted/src/content/detection/structuredData.ts).
export function detectJobInfo(): DetectedJobInfo {
  // A blank/whitespace-only value (e.g. some sites ship <meta property="og:title"
  // content="">) must count as "not found", not as a real value — otherwise it
  // wins the ?? fallback chain below and blocks weaker sources (like the <h1>
  // fallback) from ever getting a chance to run.
  function nonEmpty(value: string | null | undefined): string | undefined {
    const trimmed = value?.trim();
    return trimmed ? trimmed : undefined;
  }

  function readHiringOrganizationName(value: unknown): string | undefined {
    if (typeof value === 'string') return nonEmpty(value);
    if (value && typeof value === 'object' && 'name' in value) {
      const name = (value as { name?: unknown }).name;
      return typeof name === 'string' ? nonEmpty(name) : undefined;
    }
    return undefined;
  }

  // schema.org JobPosting's "description" is commonly HTML-formatted (e.g.
  // "<p>...</p><ul><li>...</li></ul>"). Parsing it via a detached element
  // reads out plain text using the browser's own HTML parser — safe since
  // the element is never attached to the live document (embedded <script>
  // tags in innerHTML never execute regardless, but this avoids ever
  // rendering it too).
  function htmlToPlainText(html: string): string {
    const div = document.createElement('div');
    div.innerHTML = html;
    return (div.textContent ?? '').replace(/\s+/g, ' ').trim();
  }

  function fromJsonLd(): { role?: string; company?: string; jobDescription?: string } {
    const scripts = document.querySelectorAll('script[type="application/ld+json"]');
    for (const script of scripts) {
      let data: unknown;
      try {
        data = JSON.parse(script.textContent ?? '');
      } catch {
        continue; // malformed JSON-LD — skip, not fatal
      }
      const candidates = Array.isArray(data) ? data : [data];
      for (const item of candidates) {
        if (!item || typeof item !== 'object') continue;
        const types = (item as { '@type'?: unknown })['@type'];
        const isJobPosting =
          types === 'JobPosting' || (Array.isArray(types) && types.includes('JobPosting'));
        if (!isJobPosting) continue;
        // Real-world JobPosting markup is inconsistent about which property
        // carries the title — schema.org says "title", but "name" (inherited
        // from Thing) is a common substitute in the wild.
        const rawTitle =
          (item as { title?: unknown; name?: unknown }).title ?? (item as { name?: unknown }).name;
        const role = typeof rawTitle === 'string' ? nonEmpty(rawTitle) : undefined;
        const company = readHiringOrganizationName(
          (item as { hiringOrganization?: unknown }).hiringOrganization
        );
        const rawDescription = (item as { description?: unknown }).description;
        const jobDescription =
          typeof rawDescription === 'string' ? nonEmpty(htmlToPlainText(rawDescription)) : undefined;
        if (role || company || jobDescription) return { role, company, jobDescription };
      }
    }
    return {};
  }

  // og:description is deliberately NOT used as a jobDescription source: on
  // many ATS platforms (confirmed on Teamtailor) it's a generated boilerplate
  // string like "Apply for <title> at <company>", not real page content — a
  // confidently-wrong auto-fill is worse than leaving the field empty for
  // manual paste, same reasoning as not guessing company from the domain.
  function fromOpenGraph(): { role?: string; company?: string } {
    const ogTitle = document.querySelector('meta[property="og:title"]')?.getAttribute('content');
    const ogSiteName = document
      .querySelector('meta[property="og:site_name"]')
      ?.getAttribute('content');
    return { role: nonEmpty(ogTitle), company: nonEmpty(ogSiteName) };
  }

  // querySelector doesn't pierce shadow boundaries, and modern ATS frontends
  // often render their whole page inside one or more open shadow roots —
  // walk manually rather than assume the heading lives in the light DOM.
  function findFirstHeadingIncludingShadow(root: ParentNode): Element | undefined {
    const direct = root.querySelector('h1');
    if (direct) return direct;
    for (const el of root.querySelectorAll('*')) {
      if (el.shadowRoot) {
        const found = findFirstHeadingIncludingShadow(el.shadowRoot);
        if (found) return found;
      }
    }
    return undefined;
  }

  // Unlike JSON-LD/Open Graph (structured markup specifically meant for job
  // data), a bare <h1> carries no signal about whether the page is even
  // job-related — gate it behind a URL hint so it only fires on pages that
  // look like a job/career page in the first place.
  const JOB_URL_HINT = /\b(jobs?|careers?|vacanc(y|ies)|posting|stelle|bewerbung|position)\b/i;

  function fromHeading(): { role?: string } {
    if (!JOB_URL_HINT.test(window.location.href)) return {};
    const text = findFirstHeadingIncludingShadow(document)?.textContent?.trim();
    return { role: text || undefined };
  }

  const jsonLd = fromJsonLd();
  const og = fromOpenGraph();
  const heading = fromHeading();

  return {
    role: jsonLd.role ?? og.role ?? heading.role,
    company: jsonLd.company ?? og.company,
    jobDescription: jsonLd.jobDescription,
    pageUrl: window.location.href,
  };
}
