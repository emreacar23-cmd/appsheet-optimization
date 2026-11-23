# First Upload Guide

## AppSheet
1. Open the app in the AppSheet editor.
2. Find the app documentation/export feature (the exact menu label may vary).
3. Generate the documentation.
4. Review and sanitize it: remove email addresses, phone numbers, account identifiers, private URLs, API keys, tokens, and real records.
5. Put the sanitized file in `inventory/app-documentation/`.

Capture redacted screenshots of the home screen, navigation, most-used form, and a typical list/detail view.

## Google Sheets
For each source spreadsheet provide a schema-only representation:
- sheet/tab names;
- column headers and data types;
- key and reference fields;
- formula columns (only if they contain no private identifiers or secrets);
- approximate row counts.

Use synthetic examples such as `USER_001` and `ITEM_001`. Do not upload a live production workbook or full data export.

## First review package
1. Sanitized AppSheet app documentation.
2. Google Sheets tab names and column headers.
3. Redacted screenshots of key screens.
4. A short description of the three most common tasks and the main usability problems.

The review begins with an inventory and risk register. No production changes are made during discovery.
