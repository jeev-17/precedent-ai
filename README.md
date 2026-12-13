# Precedent AI (Phase 1-2 scaffold)

Organizational decision memory for Jira + Confluence, built on Atlassian Forge.

## First deploy (PowerShell)
1. `npm install -g @forge/cli` then `forge login`
2. In an empty folder: `forge create` (any Custom UI template). Copy the generated `app: id` into this project's `manifest.yml`.
3. `npm install` (root) then `npm run build:ui`
4. `forge lint` then `forge deploy` then `forge install` (choose Jira, then run again for Confluence)
5. Open any Jira issue: the **Precedent** panel appears. Open **Apps > Precedent** for the workspace.
6. First run: Overview > **Load demo organization**, then open an issue mentioning "Redis caching for payments".

## AI (optional, falls back to keyword matching)
`forge variables set --encrypt OPENAI_API_KEY <key>` then `forge deploy`.
To use another provider, change `src/services/ai.service.js` and the domain under `permissions.external` in the manifest.

## After code changes
Backend only: `forge deploy`. UI changes: `npm run build:ui` first. New scopes or modules: `forge install --upgrade`.

## Tests
`npm test` (8 pure-logic tests: retrieval, heuristics, evidence checks).

## Privacy and terms

**What Precedent stores.** Decision records (decision text, reasoning, rejected alternatives, a short source quote, source links, review status and a search embedding) are kept in Forge hosted storage inside the installing Atlassian site. Nothing is copied to a database run by the developer.

**What it reads.** Only Jira issues and Confluence pages that a user asks it to check or import, and only content that user can already open. The Rovo agent and MCP tools are read-only.

**AI processing.** When an AI key is configured, issue or page text and decision text are sent to the Google Gemini API to extract decisions, build search embeddings and explain conflicts. On the free tier Google may use submitted content to improve its products, so please use the demo data and do not import confidential content. Without an AI key, Precedent uses local keyword matching and sends nothing out.

**Terms.** Precedent is an experimental hackathon prototype provided "as is", without warranty. AI findings are suggestions for human review, not legal, security or compliance advice. You can stop using it at any time by uninstalling it. Questions: open an issue on this repository.
