# Running on Windows without Docker

## What you need

- **PostgreSQL** (any recent version) installed and running, and the password of its `postgres` user
- **Git** (to clone the repository)
- Internet access the first time (the setup downloads uv, bun, Python 3.14 and the packages)

You do **not** need to install Python, Node.js or Docker. The setup installs [uv](https://docs.astral.sh/uv/) and [bun](https://bun.sh) into a `_tools` folder next to the project, so very little goes onto drive C:.

## First time

1. Double-click **`setup-local.bat`**.
2. Type your PostgreSQL password when asked. Nothing shows while you type; that is normal.
3. Wait a few minutes. The setup:
   - creates the databases `job_tracker` (your data) and `job_tracker_test` (used only by tests)
   - writes **`.env.local`** with the database connection and a random `SECRET_KEY` (git ignores this file, so your password is never committed)
   - installs uv, bun, Python 3.14 and all packages
   - runs the database migrations and creates the first admin user
   - runs the 85 backend tests against the test database
   - starts the backend and frontend in two windows and opens <http://localhost:5173>

Everything it prints is also saved in `setup-log.txt`.

## Every time after that

Double-click **`start-app.bat`**. Close the two server windows to stop the app.

## Logging in

- Admin: `admin@example.com` / `changethis` (from `.env`; change it for anything beyond local use)
- Or click **Sign up** to create your own account

## Running the end-to-end tests

The Playwright tests need the app running (`start-app.bat`). Then, in a new PowerShell window in the `frontend` folder:

```powershell
$env:Path = "..\..\_tools\bun\bin;" + $env:Path
bunx playwright install chromium   # first time only
bunx playwright test
```

The two password-reset tests need [Mailpit](https://mailpit.axllent.org/) to catch emails; they run in CI through Docker Compose and are expected to fail locally without it.

## Troubleshooting

| Problem | Fix |
|---|---|
| "No PostgreSQL service found" | Install PostgreSQL, or start its service (Win+R → `services.msc`) |
| Password rejected | Use the password of the `postgres` user from when PostgreSQL was installed |
| Port 8000 or 5173 already in use | Close the other program, or the earlier server windows |
| Blank page or network errors in the browser | Check the backend window for errors; it must show "Application startup complete" |
