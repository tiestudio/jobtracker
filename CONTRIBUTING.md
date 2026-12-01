# Contributing to Job Tracker

Thanks for helping out. Job Tracker is a small project maintained in spare time, so replies may
take a while.

## Reporting a bug

Open an issue with:

- what you did, what you expected and what happened instead
- your Chrome version and whether you use browser storage or Google Sheets
- for "Fill from this page" problems: the link to the job posting (if it is public) and which
  fields were wrong or missing

Please don't paste personal data, access tokens or the contents of your sheet.

## Pull requests

1. Keep changes focused: one fix or feature per pull request.
2. Run `npm run build` and test the change by loading `dist` as an unpacked extension.
3. Describe what you changed and how you tested it.

A few ground rules for the extension itself:

- **No data leaves the user's browser** except to Google Sheets when the user has connected it.
  No analytics, tracking, ads or third-party requests.
- **No new permissions** without a strong reason. Every permission has to be justified in the
  Chrome Web Store review.
- Page reading stays on request only (the "Fill from this page" button), never in the background.

## License

By contributing, you agree that your contributions are licensed under the
[GNU General Public License v3.0](LICENSE), the same license as the project.
