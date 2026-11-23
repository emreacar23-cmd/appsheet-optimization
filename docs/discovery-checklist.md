# AppSheet Discovery Checklist

## App identity and users
- [ ] App purpose and primary business process documented.
- [ ] User roles and access levels documented (role names only).
- [ ] Devices and usage context documented (phone, tablet, desktop; online/offline).
- [ ] Most frequent user journeys and pain points documented.

## AppSheet definition
Export sanitized AppSheet app documentation and capture:
- [ ] Views, view types, navigation order and display names.
- [ ] Tables, slices, columns, key/label definitions and types.
- [ ] Required, Valid_If, Initial value and App formula settings.
- [ ] Ref relationships and IsPartOf behavior.
- [ ] Actions and grouped actions.
- [ ] Bots, events, processes, tasks and schedules.
- [ ] Security filters, sign-in and user settings.
- [ ] Format rules, dashboards, forms and detail views.
- [ ] Expressions, virtual columns and spreadsheet formulas.
- [ ] Integrations and file/image handling.

## Google Sheets schema
For each spreadsheet, record:
- [ ] Worksheet/tab names and column headers.
- [ ] Data types, formula-derived fields and validation.
- [ ] Primary keys, uniqueness and reference columns.
- [ ] Approximate row counts (ranges are sufficient).
- [ ] Named ranges, triggers and sharing/dependency model.

Use schema-only exports and synthetic records. Do not commit production row data.

## UX and workflows
For each important workflow:
- [ ] Starting point and total taps recorded.
- [ ] Required fields, defaults, autofill and validation assessed.
- [ ] Error and confirmation messages reviewed.
- [ ] Mobile layout, navigation and search assessed.
- [ ] Offline and sync behavior assessed.
- [ ] Screenshots redacted.

## Non-functional requirements
- [ ] User count and peak concurrency.
- [ ] Data growth and attachment volume.
- [ ] Acceptable sync/page-load times.
- [ ] Availability, backup and recovery requirements.
- [ ] Audit trail and retention requirements.
- [ ] Budget and hosting preferences.
- [ ] Required integrations and notifications.

## Migration assessment
Compare:
1. Keep AppSheet and improve configuration/UX.
2. Hybrid: retain Sheets initially, replace selected workflows.
3. Full replacement: web app/API/database.

Score usability, feature parity, security, operating cost, maintenance, migration risk and reversibility.

## Go-live gates
- [ ] Data mapping and migration scripts reviewed.
- [ ] Synthetic-data test environment prepared.
- [ ] Acceptance tests pass.
- [ ] Backup and restore tested.
- [ ] Rollback plan rehearsed.
- [ ] User acceptance completed.
- [ ] Explicit production cutover approval received.
