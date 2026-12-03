# Job Tracker

A free Chrome extension that keeps track of the jobs you apply for. Save a job from the side
panel in a couple of clicks, then follow every application in a dashboard: status, notes, search,
and CSV export. Your data stays in your browser, or in a Google Sheet in your own Drive.

![Job Tracker side panel next to a job posting](site/assets/shot-hero.webp)

- **Chrome Web Store:** https://chromewebstore.google.com/detail/job-tracker/ckiioolhdphmaljdiageneahdmgphpal
- **Website:** https://jobtracker.ties.digital
- **Source code:** https://github.com/tiestudio/jobtracker
- **Privacy policy:** https://jobtracker.ties.digital/privacy.html

## Features

- **Side panel**: fill in company, role, job description and link while you look at the posting.
- **Fill from this page**: reads the open job posting on request and fills the form for you.
  It can make mistakes, so give the fields a quick check.
- **Dashboard**: edit everything inline, add and delete applications (with undo), filter by
  status, search, sort and export to CSV.
- **Two storage options**: in your browser (default), or in a Google Sheet that the extension
  creates in your own Drive. You can reconnect an existing Job Tracker sheet by pasting its link.
- **Light and dark mode.**

## Privacy

Job Tracker has no servers, no accounts, no analytics and no ads. Nothing is sent to the
developer. With Google Sheets connected, your browser talks directly to Google using the
`drive.file` scope, which only gives access to the spreadsheet the extension created.
See the full [privacy policy](site/privacy.html).

## Build it yourself

Requirements: Node.js 20.19 or newer.

```sh
npm install
npm run build
```

Then open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and pick
the `dist` folder. `npm run dev` starts a watch build with hot reload.

`npm run build` makes the Chrome Web Store build; `npm run build:dev` uses the OAuth client of the unpacked dev build instead.

### Google Sheets in your own build

Local storage works out of the box. Google Sheets sign-in only works for the extension ID the
OAuth client was created for, so a build loaded from source needs its own client:

1. In [Google Cloud Console](https://console.cloud.google.com/), create a project and enable
   the **Google Sheets API**.
2. Set up the OAuth consent screen with the scope
   `https://www.googleapis.com/auth/drive.file`, and add yourself as a test user.
3. Create an OAuth client of type **Chrome Extension** with your unpacked extension's ID
   (shown on `chrome://extensions`).
4. Put the client ID in `oauth2.client_id` in [manifest.config.ts](manifest.config.ts) and
   rebuild.

## Project structure

```
manifest.config.ts   Extension manifest (MV3)
src/sidepanel/       Side panel: the form and "Fill from this page"
src/dashboard/       Dashboard page: table, drawer, CSV export
src/shared/          Storage (browser / Google Sheets), detection, theme, icons, styles
site/                Landing page and privacy policy (static, no build step)
scripts/             Icon generation
```

Built with [Preact](https://preactjs.com/), [Vite](https://vite.dev/) and
[CRXJS](https://crxjs.dev/).

## Contributing

Bug reports and pull requests are welcome, especially for job sites where "Fill from this page"
gets things wrong. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Support

Job Tracker is free and made by TIES. If it helps your job search, you can
[buy me a coffee](https://ko-fi.com/tiesdigital).

## License

Copyright © 2026 TIES.

The source code is licensed under the [GNU General Public License v3.0](LICENSE). You may use,
study, change and share it. If you distribute a modified version, it must also be released under
GPL-3.0 with its source code.

**Name and logo:** the license covers the code only. The name "Job Tracker by TIES", the TIES
name and the Job Tracker logo and icons are not licensed for use in other products. If you
publish your own version, give it a different name and icon, and don't present it as the
official extension.
