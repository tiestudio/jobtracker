# Chrome Web Store submission: Job Tracker 1.0.0

Everything needed to fill in the Chrome Web Store developer dashboard, tab by tab.
Copy the text inside each block as it is. The store shows plain text, so the bullets are "•"
characters, not Markdown.

---

## 1. Package tab

- Upload: `release/job-tracker-1.0.0.zip` (built with `npm run build`, store OAuth client).

---

## 2. Store listing tab

### Title and summary
These come from the manifest and can't be edited in the dashboard:
- **Title:** Job Tracker
- **Summary:** Track your job applications: save postings from the side panel in one click and manage them in a private dashboard.

### Description

```
Job Tracker is a free, private way to keep track of every job you apply for, right inside Chrome.

Open a job posting, click the Job Tracker icon and the side panel opens next to the page. Press “Fill from this page” and Job Tracker reads the posting and fills in the company, role, job description and link for you. Check the fields, then save. That’s it.

All your applications then live in a clean dashboard where you can follow each one from Applied to Offer.

WHAT YOU CAN DO
• Fill from this page: one click reads the job posting and fills in the form. It does its best, so give the fields a quick check.
• “Already applied” warning: Job Tracker tells you when you have applied to the same company before, for which role and when.
• Dashboard: see every application at a glance, edit any field in place, add notes, and set the status (Applied, Interview, Offer, Rejected, No answer).
• Filter, search and sort: click a status card to filter, search by company, role or note, and sort by date.
• Undo: deleted an application by mistake? Undo it right away.
• Export to CSV: download your applications for Excel, Numbers or Google Sheets at any time.
• Light and dark mode.

YOUR DATA STAYS YOURS
• No account needed. Out of the box, everything is saved in your browser.
• Optional Google Sheets: connect Google Drive and Job Tracker saves your applications to a “Job Tracker” spreadsheet in your own Drive. It can only access the spreadsheet it creates, never your other files. You can also reconnect an existing Job Tracker sheet by pasting its link.
• No servers, no analytics, no ads. Your applications are never sent to us.
• Pages are only read when you press “Fill from this page”, never in the background.
• Open source: the code is public on GitHub, so anyone can check what the extension does.

FREE
Job Tracker is free, with no paid plans or limits. It’s made by TIES. If it helps your job search, you can support it with a coffee on Ko-fi, entirely optional.

Website: https://jobtracker.ties.digital
Source code: https://github.com/tiestudio/jobtracker
Support: support@ties.digital
```

### Category and language
- **Category:** Productivity › Workflow & Planning
- **Language:** English

### Graphic assets
| Field | File |
|---|---|
| Store icon (128×128) | `public/icons/icon128.png` |
| Global promo video | `https://youtu.be/EDuzcAv81hA` |
| Screenshot 1 | `store-assets/store-1-hero.png` |
| Screenshot 2 | `store-assets/store-2-dashboard.png` |
| Screenshot 3 | `store-assets/store-3-dup.png` |
| Screenshot 4 | `store-assets/store-4-storage.png` |
| Screenshot 5 | `store-assets/store-5-dark.png` |
| Small promo tile (440×280) | `store-assets/promo-small-440x280.png` |
| Marquee promo tile (1400×560) | `store-assets/promo-marquee-1400x560.png` |

### Additional fields
- **Official URL:** `https://jobtracker.ties.digital`. The dropdown only offers it after the domain is verified in Google Search Console with the same Google account as the developer account. Otherwise leave it as "None".
- **Homepage URL:** `https://jobtracker.ties.digital`
- **Support URL:** `https://github.com/tiestudio/jobtracker/issues`. Alternatively use `mailto:support@ties.digital`, if the field accepts it.
- **Mature content:** No

---

## 3. Privacy tab

### Single purpose description

```
Job Tracker helps users keep track of the jobs they apply for. From the side panel, the user saves a job application (company, role, job description, link, status and notes), optionally filling the form from the job posting open in the current tab, and manages all saved applications in a dashboard. Applications are stored in the browser or, if the user chooses, in a Google Sheet in their own Google Drive.
```

### Permission justifications

**storage**
```
Saves the user’s job applications, the application currently being filled in, and settings (theme, and which Google Sheet is connected, if any) in chrome.storage.local, so the side panel and the dashboard share the same data. Nothing is sent to the developer.
```

**unlimitedStorage**
```
Each application stores the full text of the job description, which can be several thousand characters. Users who track hundreds of applications in browser storage (the default mode, used without a Google account) could exceed the default 10 MB storage quota, which would make saving fail. This permission keeps saving reliable. The data stays on the user’s device.
```

**sidePanel**
```
The extension’s main interface is a side panel, so the user can fill in a job application while looking at the job posting in the same tab. Clicking the toolbar icon opens the side panel, and the dashboard has a button to reopen it.
```

**identity**
```
Used only if the user chooses “Connect Google Drive” to save applications to Google Sheets. chrome.identity.getAuthToken obtains an OAuth token with the drive.file scope, which only gives access to the spreadsheet the extension creates. The token is used only for requests to the Google Sheets API. The extension does not read the user’s email address or profile.
```

**scripting**
```
When the user clicks “Fill from this page” in the side panel, chrome.scripting.executeScript runs a single function in the active tab that reads the job posting (page title, schema.org JobPosting structured data, headings and URL) and returns the company, role and description to fill in the form. It only runs on that explicit click, never automatically. No code is loaded from outside the extension package.
```

**Host permissions** (`https://sheets.googleapis.com/*` required; `http://*/*` and `https://*/*` optional)
```
https://sheets.googleapis.com/* is needed to create the user’s Job Tracker spreadsheet and to read and write applications in it, only when the user has connected Google Sheets.

http://*/* and https://*/* are optional host permissions, not granted at install. They are requested at runtime the first time the user clicks “Fill from this page”, with Chrome’s permission prompt, and are needed so the extension can read the job posting in the active tab. Job postings are on thousands of different domains (company career sites and many applicant-tracking systems), so a fixed list of sites is not possible. activeTab doesn’t work here because a click inside the side panel is not an activeTab gesture. The page is only read when the user clicks the button, and the content is only used to fill in the form. Users can decline and fill the form by hand, or revoke the permission at any time.
```

### Remote code
- **Are you using remote code?** No, I am not using remote code.

### Data usage
Tick only this box:
- ☑ **Website content.** When the user clicks “Fill from this page”, the job posting's text is read. If Google Sheets is connected, it is saved to the user’s own spreadsheet.

Leave the rest unticked: personally identifiable information, health, financial and payment, authentication information, personal communications, location, web history and user activity.

Then tick all three certifications:
- ☑ I do not sell or transfer user data to third parties, outside of the approved use cases
- ☑ I do not use or transfer user data for purposes that are unrelated to my item's single purpose
- ☑ I do not use or transfer user data to determine creditworthiness or for lending purposes

### Privacy policy URL
```
https://jobtracker.ties.digital/privacy.html
```

---

## 4. Distribution tab
- **Payments:** Free of charge
- **Visibility:** Public. Optionally choose "Unlisted" for a first test round and switch to Public later.
- **Regions:** All regions

---

## 5. Test instructions tab (for the reviewer)

Leave the username and password empty. For **Additional instructions**:

```
No account or login is needed. Everything works in the default browser-storage mode.

1. Open any job posting, for example a company careers page or a Greenhouse / Lever / LinkedIn job page.
2. Click the Job Tracker toolbar icon: the side panel opens.
3. Click “Fill from this page”. The first time, Chrome asks for permission to read sites; this optional permission is only used for this button. The company, role, description and link are filled in.
4. Click “Save & start new”.
5. Open the dashboard with the grid icon at the top of the side panel to view, edit, filter, export (CSV) or delete applications.

Optional: in the side panel settings (sliders icon), “Connect Google Drive” saves applications to a new “Job Tracker” spreadsheet in the tester’s own Google Drive using the drive.file scope.
```

---

## 6. Account tab (one time)
- **Developer name (publisher):** TIES
- **Contact email:** support@ties.digital. You must verify it.
- **Trader status:**
  - *Non-trader:* Job Tracker is a free hobby project outside your business.
  - *Trader:* it is part of your TIES business. Traders must publish an address, phone and email on the listing (EU Digital Services Act).

---

## Before pressing "Submit for review"
- [ ] Website live at https://jobtracker.ties.digital with SSL, postal address filled in (privacy policy and Impressum)
- [ ] OAuth consent screen: app name "Job Tracker", logo, support email, homepage and privacy policy links, authorized domain `ties.digital`, then **Publish app** (Production)
- [ ] Latest `release/job-tracker-1.0.0.zip` uploaded (store OAuth client)
- [ ] Tested in a fresh Chrome profile on a few real job sites
