# JobFill AI

JobFill AI is a Chrome Manifest V3 extension that helps fill job application forms using saved profile data, uploaded resume files, structured LaTeX resume data, and optional Anthropic Claude answers for custom application questions.

It is built with plain HTML, CSS, and JavaScript. There is no build step, package manager, backend, or framework required.

## Features

- Autofills common job application fields such as name, email, phone, address, links, work authorization, sponsorship, salary, EEO fields, skills, education, and experience.
- Includes dedicated Workday automation for multi-page application flows.
- Provides a generic fallback filler for non-Workday forms.
- Uploads and stores a resume locally for file upload fields.
- Parses supported LaTeX resume macros into structured contact, skills, experience, education, and project data.
- Scans the active page and previews detected fields before filling.
- Stores profile, skills, resume data, and settings in `chrome.storage.local`.
- Optionally calls Anthropic's Messages API from the extension popup to answer custom questions.
- Supports JSON export and local data clearing from the settings tab.

## Repository Name Suggestions

Recommended GitHub repository name:

```text
jobfill-ai-extension
```

Other good options:

- `jobfill-ai`
- `chrome-jobfill-ai`
- `workday-jobfill-extension`

## Project Structure

```text
.
|-- manifest.json       # Chrome MV3 extension manifest
|-- popup.html          # Extension popup UI
|-- popup.css           # Popup styling
|-- popup.js            # Main UI, storage, scanning, AI, and fill logic
|-- background.js       # Service worker and LaTeX resume parser
|-- content.js          # Minimal page navigation observer
|-- content.css         # Styles injected/available to content pages
|-- defaults.json       # Configurable default answer patterns and mappings
|-- icons/              # Extension icons
|-- field.txt           # Field/reference notes
|-- CLAUDE.md           # Developer notes for AI-assisted development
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

The extension can use Anthropic Claude for custom application questions. This is optional.

1. Create an API key at `https://console.anthropic.com`.
2. Open the extension popup.
3. Go to **Settings**.
4. Paste the API key.
5. Choose a model.
6. Save settings.

The API key is stored locally in Chrome extension storage and is used directly from the popup context. There is no backend proxy in this project.

## Data And Privacy

- Profile, skills, resume data, settings, and API key are stored in `chrome.storage.local`.
- Resume uploads are stored locally as base64 data for browser-side form upload automation.
- Basic autofill does not require an external API.
- Anthropic is only contacted when the AI custom-question workflow is used.
- Before publishing this repository publicly, review `popup.js` for any personal default profile values you may want to replace.

## Development

This project uses vanilla browser APIs and Chrome extension APIs.

There is currently:

- no build command
- no test suite
- no linter configuration
- no `package.json`

Common development loop:

1. Edit the HTML, CSS, JavaScript, manifest, or defaults file.
2. Reload the unpacked extension in `chrome://extensions`.
3. Open a target application page.
4. Test scan/fill behavior from the popup.
5. Inspect the extension popup or page console if debugging is needed.

## Notes For Contributors

- `popup.js` contains most of the application logic.
- Form-filling code is injected into the active tab with `chrome.scripting.executeScript`.
- Injected functions must be self-contained because they run in the target page context.
- Workday support relies heavily on `[data-automation-id]` attributes.
- `defaults.json` is the best place to adjust common yes/no answers, dropdown defaults, degree mapping, and Workday field mappings without changing code.

## License

No license has been added yet. Add one before accepting outside contributions or publishing for reuse.
