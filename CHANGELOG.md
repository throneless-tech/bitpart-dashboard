## 1.3.0 (2026-12-10)

### Feat

- Add additional placeholder languages.
- Add maintenance mode switch to admin panel, update placeholder language content.
- Add language tabs to the bot create and edit forms.
- Save bot languages and their translated fields.
- Generate a language picker and a flow per language for multi-language bots.
- Add bot languages, default language and translations.
- Translate bot templates from csml.po catalogs.
- Translate country names and bot form validation.
- Translate page metadata.
- Translate server action and validation messages.
- Translate the text in the dashboard's components.
- Use logical properties and mirror arrows in right-to-left layouts.
- Send emails in the recipient's language.
- Add a language setting for users.
- Add Lingui with locale resolution, User.locale and RTL direction.
- Move the public pages to the website and link to them from env.
- Add bulk actions to the admin bots and templates tabs.
- Add a clear button to the admin search boxes.
- Add a page size selector to the admin tables.
- Add additional admin management tabs.
- Add admin panel.

### Fix

- Close websocket normally.
- Receive chosen language from queryparams or cookie.
- Mark placeholder language catalogs as fuzzy.
- Improve readability and fix some bot language tab state issues. Also make sure you can always get back to the language picker.
- Load language options as props instead of fetching them after page load.
- Make language keyword work properly across flows, template out picker.
- Update language strings.
- Change the way the language picker handles bot state.
- Update language strings.
- Stop infinite loop in component render during language selection.
- Update catalogs.
- Properly handle multiple languages in bot workflow selector.
- Better support for RTL languages.
- Compile test es catalog and update tests.
- Compile test es catalog and update tests.
- Remove trailing blank line from the Spanish catalog.
- Import getI18n in the layouts.
- Add missing manageTabs.js
- Don't export MANAGE_TABS from a client component.

## 1.2.0 (2026-11-13)

### Feat

- Add OpenTelemetry support.
- Add MFA and passkeys.
- Migrate to Better Auth.

### Fix

- Unreadable button on MFA code page.
- **ci**: package-lock fix.
- **ci**: Downgrade package-lock.json for npm 10.x
- Update packages for non-breaking security updates.
- Fix changelog generation for releases.

## 1.1.0 (2026-11-06)

### Feat

- Add email alerts and raise minimum password length to 15 in accordance with NIST 2026 guidelines.
- Enable email verification and password reset workflows, remove invite codes.
- Expose Signal link status and allow relinking bots.
- Add expire timer and profile name to settings.

### Fix

- Close bitpart socket after sending message.
- Add temporary resave-bots script.
- Add attachment handling to csml templates.
- Miscellaneous fixes from release testing.
- Only write to bot alert table if the status has changed.
- Print QR code URI on re-link flow.
- Abstract websocket connection into its own file.
- Bump dependencies and add additional checks around bot deletions and empty environment variables.

## 1.0.10 (2026-03-03)

### Fix

- Update dependencies for security fixes.

## 1.0.9 (2025-09-29)

### Fix

- remove extraneous console logs
- add escape characters to prevent erroring on double quotes

## 1.0.8 (2025-09-05)

### Fix

- prevent extraneous re-render on submit bot creation
- refactor edit flow to allow for correct csv parsing
- remove seo indexing from robots
- update readme
- update size of qr box in dark mode
- fix update function after refactor of create/update transactions, csml fixes for vpn

## 1.0.7 (2025-09-05)

### Fix

- csv upload fixes for esim and vpn
- more updates to FAQs text
- more updates FAQ page text
- update FAQ page text

## 1.0.6 (2025-09-05)

### Fix

- ensure bot creation with null lastInstance

## 1.0.5 (2025-09-05)

### Fix

- #34 handle rejected files as well
- #34 add better file upload UX for bot creators

## 1.0.4 (2025-09-04)

### Fix

- add data migration scripts

## 1.0.3 (2025-09-04)

### Fix

- update data migrations for instances specifically.

## 1.0.2 (2025-09-04)

### Fix

- update migrations

## 1.0.1 (2025-09-04)

### Fix

- Use npx for running seed command.

## 1.0.0 (2025-09-04)

### BREAKING CHANGE

- #109 #123 syncronizing bot deletion and adding flexibilty to connect to different server instances

### Fix

- update text across public pages and metadata
- update privacy policy language
- remove unnecessary fields from bot summary page
- design and ux updates
- #123 ensure bot deletion from server with bitpart bot id
- #109 allow for only one instance in hosts list
- responsive sizes for footer art
- #109 allow for dashboard to connect to different instances of server; refactor create transaction

## 0.4.1 (2025-09-02)

### Fix

- add metadatabase url for image

## 0.4.0 (2025-09-02)

### Feat

- seo updates including sitemap, robots.txt and manifest

## 0.3.0 (2025-09-02)

### Feat

- seo updates

### Fix

- buggy sessions returning to server side auth; more reskin
- #11 #52 #61 and general reskin updates

## 0.2.0 (2025-08-29)

### Feat

- website reskin

## 0.1.11 (2025-06-16)

### Fix

- #74 update language on FAQ page
- #25 UX for showing bot phone number is an optional field
- #48 update text for tipline contact method
- related to #26, update confirmation page langauge
- #39 update langauge for emergency support contact in helpdesk form

## 0.1.10 (2025-06-12)

### Fix

- #28 add user ids to bitpart ids for more bot id variability

## 0.1.9 (2025-05-16)

### Fix

- #22 keep qr code in light mode no matter the mode for the rest of the page

## 0.1.8 (2025-05-13)

### Fix

- #18 refactor ems calls

## 0.1.7 (2025-05-13)

### Fix

- Remove duplicated step in eSIM CSML template

## 0.1.6 (2025-05-12)

### Fix

- #15 add universal delete language and commands in csml

## 0.1.5 (2025-05-09)

### Fix

- console log for testing and delete syntax error fix

## 0.1.4 (2025-05-09)

### Fix

- extra check on phone number field

## 0.1.3 (2025-05-09)

### Fix

- enable sourceMaps on production builds

## 0.1.2 (2025-05-09)

### Fix

- Remove extra NextAuth declaration that was causing authentication to fail

## 0.1.1 (2025-05-05)

### Fix

- Removed old changelog
- Merge branch 'develop'
