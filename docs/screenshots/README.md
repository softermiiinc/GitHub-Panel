# Screenshots

These images are referenced by the root README and already live in this folder.
To **refresh or replace** them, capture against a populated demo/sandbox org (so
no real member data is exposed) and save with these exact names.

| File | Screen | Notes |
|------|--------|-------|
| `hero.gif` | Dashboard → Approval flow | **Highest impact.** A short (8–15s) screen recording: land on the dashboard, open the approval queue, approve an item. Export as an optimized GIF (≤ ~5 MB) or MP4. |
| `dashboard.png` | `/dashboard` | Stat cards, activity charts, a few widgets visible. |
| `2fa-compliance.png` | `/security` | 2FA compliance percentage + non-compliant members list. |
| `audit-log.png` | `/audit` | Filterable audit log with a few rows and the filter bar. |
| `offboarding.png` | `/offboarding` | The one-click offboarding workflow. |

## Tips

- **Use a demo org and dummy users.** Blur or fake real usernames/emails/avatars.
- Capture in **both light and dark**? Pick the one that looks best per shot; the
  dashboard usually pops in dark mode.
- Target a consistent viewport (e.g. 1440×900) and 2× DPI for crisp images.
- Keep PNGs reasonably sized; run them through an optimizer (`pngquant`, `oxipng`)
  before committing.
- For the hero GIF, tools like Kap, LICEcap, or `ffmpeg` (from a screen recording)
  work well. Trim dead time so it loops cleanly.

Replacing a file here updates the root `README.md` automatically — no path
changes needed.
