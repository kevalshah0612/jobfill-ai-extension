# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

JobFill AI is a Chrome Extension (Manifest V3) that autofills job application forms on sites like Workday, Greenhouse, and Lever using resume data and optionally the Anthropic Claude API for custom questions.

## Development Setup

No build step — plain vanilla JS/HTML/CSS loaded directly by Chrome.

**Load the extension:**
1. Open `chrome://extensions`
2. Enable **Developer mode**
3. Click **Load unpacked** and select this directory

**Reload after changes:** Click the refresh icon on the extension card in `chrome://extensions`, then close and reopen the popup.

There are no tests, no linter config, and no package.json.

## Architecture

### Files
- [manifest.json](manifest.json) — MV3 config; permissions: `activeTab`, `scripting`, `storage`, `tabs`
- [popup.html](popup.html) / [popup.css](popup.css) / [popup.js](popup.js) — Extension popup UI (380×600px), 4 tabs: Fill, Profile, Skills, Settings
- [background.js](background.js) — Service worker; handles `PARSE_PDF` messages with a raw BT/ET stream parser
- [content.js](content.js) — Minimal content script; only detects SPA URL changes and notifies the background

### Critical architectural pattern: fill logic is injected

The actual form-filling code (`injectFill` in [popup.js:440](popup.js#L440)) runs **inside the target page** via `chrome.scripting.executeScript`. It is NOT run from `content.js`. This means:
- Functions referenced inside `injectFill` must be self-contained (no closures over popup scope)
- The fill map is serialized and passed as an argument (`args: [merged, opts]`)
- `content.js` stays intentionally minimal

### Data flow

1. User uploads resume → parsed by `background.js` (PDF) or FileReader (text) → stored as `resumeData` in `chrome.storage.local`
2. User fills Profile tab → stored as `profile` in `chrome.storage.local`
3. On "Fill This Page": `buildFillMap()` constructs a flat label→value dictionary from `profile` + regex extractors on resume text
4. Optional: `askAI()` calls `https://api.anthropic.com/v1/messages` directly from popup context with the user's API key for custom/unknown questions
5. `injectFill` is injected into the active tab with the merged fill map; it handles inputs, textareas, selects, radio groups, Workday custom dropdowns, and skill typing

### Field matching

`matchValue()` / `mapFieldValue()` use case-insensitive substring matching against the fill map keys. The fill map in `buildFillMap()` ([popup.js:339](popup.js#L339)) is the authoritative source of which labels map to which values — adding new field support means adding keys there.

### Workday support

Workday uses `[data-automation-id]` attributes instead of standard labels. Both `scanAllFields()` and `injectFill` have dedicated Workday branches that query `[data-automation-id*="label"]` for labels and `[data-automation-id*="dropdown"]` for custom dropdowns.

### Skills typing

When `typeSkills` is enabled, skills fields are detected by keyword matching (`isSkillField`), then each skill is typed character-by-character with 25ms delays and a dropdown-click attempt after each skill — simulating real user input for autocomplete widgets.

### Storage schema

`chrome.storage.local` keys: `resumeData` `{filename, text, ts}`, `profile` `{first, last, email, phone, ...}`, `skills` `string[]`, `settings` `{apiKey, model, highlight, typeSkills, aiQ, eeo}`

### Theme

Light/dark mode is toggled via `data-theme` on `<html>`, persisted in `sessionStorage` (not `chrome.storage`), and initialized from `prefers-color-scheme`.

## Key Constraints

- The extension popup is fixed at 380px wide, max 600px tall — keep UI additions within these bounds
- `injectFill` runs in page context so it cannot access Chrome APIs or popup variables directly
- The Anthropic API is called directly from popup.js with the user's own API key — no proxy, no backend
- PDF parsing is intentionally simple (BT/ET stream extraction with latin1 decode); complex PDFs may not parse well — the fallback is to recommend `.txt`

<!-- code-review-graph MCP tools -->
## MCP Tools: code-review-graph

**IMPORTANT: This project has a knowledge graph. ALWAYS use the
code-review-graph MCP tools BEFORE using Grep/Glob/Read to explore
the codebase.** The graph is faster, cheaper (fewer tokens), and gives
you structural context (callers, dependents, test coverage) that file
scanning cannot.

### When to use graph tools FIRST

- **Exploring code**: `semantic_search_nodes` or `query_graph` instead of Grep
- **Understanding impact**: `get_impact_radius` instead of manually tracing imports
- **Code review**: `detect_changes` + `get_review_context` instead of reading entire files
- **Finding relationships**: `query_graph` with callers_of/callees_of/imports_of/tests_for
- **Architecture questions**: `get_architecture_overview` + `list_communities`

Fall back to Grep/Glob/Read **only** when the graph doesn't cover what you need.

### Key Tools

| Tool | Use when |
|------|----------|
| `detect_changes` | Reviewing code changes — gives risk-scored analysis |
| `get_review_context` | Need source snippets for review — token-efficient |
| `get_impact_radius` | Understanding blast radius of a change |
| `get_affected_flows` | Finding which execution paths are impacted |
| `query_graph` | Tracing callers, callees, imports, tests, dependencies |
| `semantic_search_nodes` | Finding functions/classes by name or keyword |
| `get_architecture_overview` | Understanding high-level codebase structure |
| `refactor_tool` | Planning renames, finding dead code |

### Workflow

1. The graph auto-updates on file changes (via hooks).
2. Use `detect_changes` for code review.
3. Use `get_affected_flows` to understand impact.
4. Use `query_graph` pattern="tests_for" to check coverage.
