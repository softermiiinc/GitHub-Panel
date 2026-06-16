# Security Policy

GitPanel manages access to a GitHub organization using an owner's Personal Access
Token, so we take security reports seriously.

## Reporting a Vulnerability

**Please do not open a public issue for security vulnerabilities.**

Report privately via GitHub's built-in
[private vulnerability reporting](https://docs.github.com/en/code-security/security-advisories/guidance-on-reporting-and-writing-information-about-vulnerabilities/privately-reporting-a-security-vulnerability):

1. Go to the repository's **Security** tab.
2. Click **Report a vulnerability**.
3. Describe the issue, affected versions, and steps to reproduce.

We aim to acknowledge reports within a few business days and will keep you
updated on remediation progress.

## Scope

GitPanel is self-hosted: each operator runs their own instance with their own
GitHub PAT, OAuth app, and database. Reports are most useful when they concern
the application code in this repository — for example:

- Authentication / authorization bypass (RBAC, the `ALLOWED_GITHUB_USERS` gate,
  session revocation)
- Bypassing the safety constraints in `src/lib/safety.ts`
- Leakage of the GitHub PAT (logs, error messages, client responses)
- Audit-log evasion, CSRF/origin-validation gaps, injection, or rate-limit bypass

Issues in your own deployment environment (your server, network, Cloudflare, or
cloud account) are out of scope here — secure those per your provider's guidance.

## Handling Secrets

Never include real secrets (PATs, OAuth secrets, `AUTH_SECRET`, webhook URLs) in
issues, PRs, or reports. If a secret is ever exposed, rotate it immediately.

## Supported Versions

This project is developed on the `main` branch. Security fixes are applied to
`main`; please run a recent build.
