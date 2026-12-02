# Daymark Calendar & Notes

An open calendar, quick note, and meeting minutes app. This Git version has **no login or workspace password**. Notes are stored in a local Cloudflare D1 database when run on your computer. Anyone who can reach a deployment of this version can read and edit its notes, so choose the deployment audience accordingly.

This folder is separate from the published private Daymark Site. Its source manifest has no project ID, and running it locally does not modify the published Site or copy its live notes.

## Run from VS Code on Windows

1. Install [Node.js 22.13 or newer](https://nodejs.org/) if needed.
2. In VS Code, choose **File → Open Folder** and open this folder.
3. Open **Terminal → New Terminal** and run:

   ```powershell
   & '.\Run Daymark Local.cmd'
   ```

4. Open **http://127.0.0.1:5173/desk** in your browser. Leave the terminal open while using Daymark. Press **Ctrl+C** in that terminal to stop it.

The run file installs dependencies on the first run, prepares the local database, and starts the server. Later runs reuse those files. The local database is saved under `.wrangler/state/`, which Git ignores. The app stores notes on the local server, not in browser localStorage. Your selected device folder can hold an additional backup while the app is open.

## Check the code

```powershell
npm run build
npx tsc --noEmit
```

The editor is in `app/desk/index.html`, the notes API is in `app/api/notes/route.ts`, and the database schema is in `drizzle/0000_strange_reaper.sql`.

## Put it on GitHub

The folder is already initialized as a local Git repository. If Git has not been configured on your computer, set your author identity, then commit and push:

```powershell
git config user.name "Your Name"
git config user.email "you@example.com"
git add .
git commit -m "Add open Daymark app"
git remote add origin https://github.com/YOUR-ACCOUNT/YOUR-REPOSITORY.git
git push -u origin main
```

Create the GitHub repository first and replace the example remote URL. This repository contains code only. The local database, live Site notes, dependencies, and build output are excluded from Git.
