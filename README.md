# JobFill AI

JobFill AI is a Chrome Manifest V3 extension for speeding up job applications. It combines saved profile data, resume uploads, structured LaTeX resume parsing, form scanning, Workday-specific automation, generic browser autofill logic, and optional Anthropic Claude support for custom application questions.

The project is intentionally lightweight: plain HTML, CSS, and JavaScript with no build step, no backend, and no package manager.

## What It Does

- Fills job application forms from a saved candidate profile.
- Uploads a stored resume into supported file inputs.
- Parses supported `.tex` resume files into structured experience, education, skills, projects, and contact data.
- Extracts skills from parsed resume content.
- Scans the active page before filling and previews detected fields.
- Handles common Workday application pages, including personal info, experience, education, skills, voluntary disclosure, self-identification, and signature pages.
- Falls back to generic form filling for non-Workday job forms.
- Uses configurable default answers for common yes/no, dropdown, and text questions.
- Optionally asks Anthropic Claude to answer custom free-response questions.
- Stores all profile, resume, skill, API, and settings data locally in Chrome extension storage.

## Resume Features

JobFill AI is designed around resume-driven applications.

- Resume upload supports browser-side storage of PDF, DOC, DOCX, and TXT files from the popup.
- Uploaded resumes are saved as base64 data in `chrome.storage.local` so the extension can reuse them for application file upload fields.
- LaTeX resume loading supports structured extraction through `background.js`.
- Parsed `.tex` data can populate:
  - contact information
  - skills
  - work experience
  - education
  - projects
  - summary text
- Work experience and education entries are converted into date-aware structures for multi-page Workday forms.
- Skills can be saved manually or extracted from the loaded LaTeX resume.

## AI Features

AI is optional. The basic autofill workflow works without any external API.

When enabled, JobFill AI can use Anthropic Claude through the Messages API to help with application-specific questions that are not covered by profile fields or default mappings.

AI-powered flow:

1. The extension scans the active job application page.
2. It collects visible custom questions.
3. It builds a candidate context from saved profile, skills, resume, education, and experience data.
4. It sends the prompt to Anthropic using the user's API key.
5. It displays the returned answers in the popup.
6. The user can apply those answers back to the page.

The API key is stored locally in Chrome extension storage. There is no proxy server in this project.

## AI Tools And Coding Agents

This repository is friendly to AI-assisted development and coding agents.

- `CLAUDE.md` documents the project architecture, constraints, and development workflow for Claude Code and other coding assistants.
- The project can be edited with coding agents such as Codex, Claude Code, or similar AI development tools.
- The codebase includes local configuration support for code-review graph tooling through MCP, while local MCP/database files are ignored from git.
- The extension design keeps most behavior in plain JavaScript, making it easy for AI agents to inspect, modify, and reason about the project without a build system.
- `popup.js` is the main implementation surface for agents working on UI, storage, scanning, AI questions, and fill automation.
- `defaults.json` gives AI agents and developers a low-risk place to improve answer mappings without touching the fill engine.

Suggested agent workflow:

1. Read `manifest.json` to understand Chrome permissions and entry points.
2. Read `popup.html`, `popup.css`, and `popup.js` for the extension UI and behavior.
3. Read `background.js` for LaTeX resume parsing.
4. Update `defaults.json` for common field-answer behavior.
5. Reload the unpacked extension in Chrome and test on real application forms.

## Supported Application Workflows

JobFill AI has dedicated logic for Workday-style forms and a generic fallback for other sites.

Workday support includes:

- candidate personal information
- address and phone fields
- source/referral fields
- previous employment questions
- work experience sections
- education sections
- skill multiselect fields
- LinkedIn and portfolio fields
- resume upload fields
- primary/custom questions
- EEO and voluntary disclosure fields
- self-identification and signature pages

Generic support includes:

- text inputs
- email inputs
- phone inputs
- textareas
- basic label/placeholder/name matching

## Repository Name

Recommended GitHub repository name:

```text
jobfill-ai-extension
```

Other good options:

- `jobfill-ai`
- `chrome-jobfill-ai`
- `workday-jobfill-extension`
- `resume-jobfill-ai`

## Project Structure

```text
.
|-- manifest.json       # Chrome MV3 extension manifest
|-- popup.html          # Extension popup UI
|-- popup.css           # Popup styling
|-- popup.js            # UI, storage, scanning, AI, and fill automation
|-- background.js       # Service worker and LaTeX resume parser
|-- content.js          # Minimal SPA navigation observer
|-- content.css         # Content-page style resource
|-- defaults.json       # Default answer patterns and mappings
|-- icons/              # Extension icons
|-- field.txt           # Field/reference notes
|-- CLAUDE.md           # AI coding-agent development notes
`-- README.md
```

## Installation

1. Open Chrome and go to `chrome://extensions`.
2. Enable **Developer mode**.
3. Click **Load unpacked**.
4. Select this project folder.
5. Pin the extension from the Chrome toolbar if desired.

After editing files, reload the extension from `chrome://extensions` and reopen the popup.

## Usage

1. Open a job application page.
2. Open the JobFill AI extension popup.
3. Fill or confirm your profile information in the **Profile** tab.
4. Add skills manually or load a `.tex` resume and extract skills in the **Skills** tab.
5. Upload your resume in the **Fill** tab if the application requires a file upload.
6. Click **Scan** to preview detected fields.
7. Click **Fill This Page** to autofill the active page.
8. For custom free-response questions, add an Anthropic API key in **Settings**, then use **Ask AI for Custom Questions**.

## Anthropic Setup

1. Create an API key at `https://console.anthropic.com`.
2. Open the extension popup.
3. Go to **Settings**.
4. Paste the API key.
5. Choose a model.
6. Save settings.

The current UI includes model options for Claude Haiku, Sonnet, and Opus variants. Update `popup.html` and `popup.js` together if model names or defaults change.

## Data And Privacy

- Profile data is stored locally in `chrome.storage.local`.
- Skills are stored locally in `chrome.storage.local`.
- Resume files are stored locally as base64 data for browser-side upload automation.
- Parsed resume structures are stored locally with the resume data.
- Anthropic API keys are stored locally in Chrome extension storage.
- Basic autofill does not call any external API.
- Anthropic is only contacted when the custom-question AI workflow is used.
- Before publishing publicly, review `popup.js` for any personal default profile values you may want to replace.

## Development

There is currently:

- no build command
- no test suite
- no linter configuration
- no `package.json`
- no backend service

Common development loop:

1. Edit the HTML, CSS, JavaScript, manifest, or defaults file.
2. Reload the unpacked extension in `chrome://extensions`.
3. Open a target application page.
4. Test scan/fill behavior from the popup.
5. Inspect the extension popup console or page console if debugging is needed.

## Architecture Notes

- `popup.js` contains most application logic.
- Form-filling code is injected into the active tab with `chrome.scripting.executeScript`.
- Injected functions must be self-contained because they run inside the target page context.
- `content.js` stays intentionally small and only observes SPA URL changes.
- `background.js` handles messages for structured LaTeX parsing.
- Workday support relies heavily on `[data-automation-id]` attributes.
- `defaults.json` is the best place to adjust common answers, dropdown defaults, degree mapping, and Workday field mappings.

## Permissions

The extension uses these Chrome permissions:

- `activeTab`: read and interact with the active job application tab after user action.
- `scripting`: inject scan and fill logic into the active page.
- `storage`: save profile, settings, resume, and skills locally.
- `tabs`: read active tab metadata such as the current URL/hostname.

Host permissions are set for `http://*/*` and `https://*/*` so the extension can work across job application domains.

## License

No license has been added yet. Add one before accepting outside contributions or publishing for reuse.
