# Contributing to GitPanel

Thanks for your interest in improving GitPanel! This guide covers how to get set
up and what we look for in contributions.

## Getting Started

See the [How-To Guide](docs/how-to.md#local-development-setup) for full setup.
The short version:

```bash
git clone https://github.com/softermiiinc/GitHub-Panel.git
cd GitHub-Panel
npm ci
cp .env.local.example .env.local   # fill in your values
npx prisma generate
npx prisma migrate dev
npm run dev
```

You'll need a GitHub OAuth App and a classic PAT (`admin:org`, `repo`, `read:org`)
for a test/sandbox organization. **Never use a production org or commit real
credentials.**

## Development Workflow

1. Fork the repo and create a branch off `main` (`feat/…`, `fix/…`, `docs/…`).
2. Make your change with tests where it makes sense.
3. Run the full check suite locally (everything must pass):

   ```bash
   npm run lint          # ESLint
   npm run typecheck     # tsc --noEmit
   npm test              # Vitest
   npm run build         # production build
   ```

4. Open a pull request against `main` and fill in the PR template.

CI runs lint, type check, tests, and build on every PR.

## Project Conventions

- **TypeScript**, Next.js 16 App Router, Prisma/SQLite, Tailwind v4.
- **Safety first:** changes must respect `src/lib/safety.ts` (no promoting to
  owner, no admin grants by non-owners, no removing the org owner) and must not
  bypass RBAC (`src/lib/roles.ts`, `src/lib/session.ts`).
- **Audit everything:** state-changing actions should be logged via
  `src/lib/audit.ts`.
- **Protect the PAT:** never log, return, or embed the GitHub PAT in errors. Use
  the `safeGitHubCall` wrapper in `src/lib/github.ts`.
- Match the style of the surrounding code; keep diffs focused.

## Reporting Bugs & Requesting Features

Use the issue templates under **Issues → New issue**. For **security
vulnerabilities, do not open a public issue** — see [SECURITY.md](SECURITY.md).

## Code of Conduct

By participating you agree to abide by our
[Code of Conduct](CODE_OF_CONDUCT.md).

## License

By contributing, you agree that your contributions are licensed under the
project's [MIT License](LICENSE).
