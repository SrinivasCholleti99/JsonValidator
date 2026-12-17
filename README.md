# JSON Validator AI: Assignment 2 (Gemini-only)

This replaces the earlier English-to-Telugu translator concept with a **JSON validation and AI repair** Chrome extension.

## Features
- Enter raw JSON or malformed JSON plus a target JSON Schema.
- The local backend parses the input and validates it against that schema with Ajv.
- Gemini Flash generates a normalized JSON response while the browser shows streaming response chunks.
- Every complete model response is parsed and independently validated against the **user-supplied schema**. If the first response is invalid, the backend sends precisely **one more request**, including the validation errors. If still invalid, the app reports failure rather than accepting bad output.
- Live status, structured error messages, final validated JSON, copy button, timing, input/output tokens and estimated cost.
- 10 baseline fixtures and an actual-API benchmark script; reports remain pending until tests are run.

## Install on Windows

1. Extract the project directory into `C:\Users\Srini\EAG V4\LangT_Assignment2`. **Back up your existing project first**, then replace its `extension`, `backend`, `tests` and `results` folders with the corresponding folders from this ZIP. Existing translator files are not required.
2. Open PowerShell and change directory:

   ```powershell
   cd "C:\Users\Srini\EAG V4\LangT_Assignment2\backend"
   ```
3. Make sure `node -v` and `npm.cmd -v` both display versions. If npm isn't recognized, reinstall the official Node.js LTS installer and reopen PowerShell.
4. Install dependencies:

   ```powershell
   npm.cmd install
   ```
5. Copy `.env.example` to `.env` and edit it:

   ```powershell
   Copy-Item .env.example .env
   notepad .env
   ```

   Specify `GEMINI_API_KEY=YOUR_NEW_API_KEY`. Never put the secret into the Chrome extension or commit `.env`. Revoke any key already exposed in a chat.
6. Start the local server:

   ```powershell
   npm.cmd start
   ```

   It should print `JSON Validator backend http://127.0.0.1:3000`. To verify, visit `http://127.0.0.1:3000/health`.
7. Open Chrome at `chrome://extensions`, enable Developer mode, click **Load unpacked** and choose `C:\Users\Srini\EAG V4\LangT_Assignment2\extension`.
8. Click the JSON Validator AI icon and use the prefilled JSON and schema. Click **Validate and repair with Gemini**. See input validation, streaming JSON, final output and metrics.

## Baseline measurements

Keep the backend terminal running. Open a second terminal in the backend folder:

```powershell
npm.cmd test
npm.cmd run benchmark
```

Results are written to `results/benchmark.csv` and `results/comparison.md`. These only become authentic measurements when the backend uses a real API key. Gemini calls require an internet connection and may incur cost.

## Video and repository

Show input schema failure, streamed JSON, corrected model output, a retry demonstration if it occurs, the baseline report, and your repository. Do not claim a failed-reply retry occurred if it was not observed. Upload to YouTube and submit the video link via your LMS. A second-model comparison remains incomplete because only Gemini integration was requested.

## Notes

- A syntactically invalid JSON input can be given to Gemini to repair; it is never treated as valid before repair.
- AI repair can introduce inaccuracies. Human review is needed for meaningful values, especially when facts are missing.
- The bundled server binds to local loopback only. It has no authentication. Do not expose it publicly or deploy it unchanged.
- The `estimated_usd` value is a rough estimate using Gemini 3.8 Flash introductory paid token rates of $0.75 per million input and $3.75 per million output tokens. Actual billing, free-tier usage and revised rates may differ.
- The Gemini request uses JSON mode and a prompt containing the user's schema; local Ajv validation is the final authority, because user schemas may contain keywords unsupported by the model API.
