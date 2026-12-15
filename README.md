# C Learner

<div align="center">

**A hands-on, browser-based course for learning C programming.**

Lessons, quizzes, coding challenges, hidden tests, progress tracking, and topic unlocking — all in one focused learning experience.

![Node.js](https://img.shields.io/badge/Node.js-18+-339933?logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express-4.x-000000?logo=express&logoColor=white)
![C](https://img.shields.io/badge/C-GCC%20%7C%20MSVC%20%7C%20Judge0-A8B9CC?logo=c&logoColor=black)

</div>

---

## Why C Learner?

C Learner turns C fundamentals into short, practical lessons with immediate feedback. Learners read a topic, complete quizzes or code activities, and unlock the next topic only after meeting the topic's score and required-task rules.

### Features

- 24-topic C curriculum organized into progressive stages
- Markdown lessons with learning objectives
- Quizzes and "predict the output" exercises
- Fix-the-bug, code-writing, and mini-program activities
- Visible and hidden test cases
- Three-level hint system
- Automatic code compilation and grading
- Local C runner or sandboxed Judge0 runner
- Topic unlocking based on points and required activities
- Browser-based progress saved in `localStorage`
- JSON-based curriculum format for easy content expansion

---

## Requirements

### Required

- **Node.js 18 or newer**
- **npm** — included with Node.js
- **Python 3** — used by the curriculum validator
- **A C compiler** — GCC, Clang, or Microsoft MSVC

### Recommended for Windows

- Visual Studio Build Tools 2022/2025 with the **Desktop development with C++** workload
- OR MinGW-w64/MSYS2 with GCC available in `C:\msys64\ucrt64\bin`, `C:\msys64\mingw64\bin`, or `C:\mingw64\bin`

---

## Installation

### 1. Clone the repository

```bash
git clone <repository-url>
cd c-learner-app
```

### 2. Install Node.js dependencies

```bash
npm install
```

### 3. Install a C compiler

#### Windows

Choose **one** of these options.

**Visual Studio Build Tools**

Install Visual Studio Build Tools with the C++ workload. The app automatically discovers compatible MSVC installations.

**MSYS2 or MinGW-w64**

Install GCC and add its `bin` directory to `PATH`, or place GCC in a standard MSYS2/MinGW directory detected automatically by the app.

Verify GCC:

```powershell
gcc --version
```

#### macOS

```bash
xcode-select --install
gcc --version
```

#### Ubuntu/Debian

```bash
sudo apt update
sudo apt install -y gcc python3 nodejs npm
gcc --version
node --version
```

### 4. Create your environment file

The app runs locally without extra configuration. To customize ports or enable Judge0, copy the example file:

```bash
# macOS/Linux
cp .env.example .env

# Windows PowerShell
Copy-Item .env.example .env
```

The app currently reads environment variables directly. Export or set them in your terminal when starting the app.

---

## Running the App

### Local development runner

The local runner compiles submitted C code with GCC/MSVC on the host machine.

```bash
npm start
```

Open **http://localhost:3000**.

> **Security warning:** The local runner executes untrusted code without a sandbox. Use it only on a trusted development machine and never expose it directly to the public internet.

### Development command

```bash
npm run dev
```

The development command also starts `server.js` on port 3000 by default.

### Custom port

#### macOS/Linux

```bash
PORT=8080 npm start
```

#### Windows PowerShell

```powershell
$env:PORT="8080"
npm start
```

---

## Use Judge0 for Safe/Public Execution

Judge0 is the recommended runner for public deployments because it executes submissions in an isolated environment.

1. Start a Judge0 CE instance.
2. Confirm the C language ID from `GET /languages`.
3. Start C Learner with the Judge0 runner.

### macOS/Linux

```bash
RUNNER=judge0 \
JUDGE0_URL=http://your-judge0-host:2358 \
JUDGE0_LANGUAGE_ID=50 \
npm start
```

### Windows PowerShell

```powershell
$env:RUNNER="judge0"
$env:JUDGE0_URL="http://your-judge0-host:2358"
$env:JUDGE0_LANGUAGE_ID="50"
npm start
```

If Judge0 requires authentication:

```text
JUDGE0_AUTH_TOKEN=your-token
```

Language ID `50` is commonly used for C with GCC in Judge0 CE, but verify it against your specific Judge0 instance.

---

## Configuration

| Variable | Default | Description |
|---|---:|---|
| `PORT` | `3000` | HTTP server port |
| `RUNNER` | `local` | `local` or `judge0` |
| `JUDGE0_URL` | `http://localhost:2358` | Judge0 server base URL |
| `JUDGE0_AUTH_TOKEN` | empty | Optional Judge0 authentication token |
| `JUDGE0_LANGUAGE_ID` | `50` | C language ID returned by Judge0 |
| `CC` | `gcc` | Compiler command used outside Windows detection |

---

## How Learning Progress Works

Each topic defines a pass rule, for example:

- Earn at least 80% of the topic's available points
- Pass every required activity
- Optional activities add points but do not block completion

The next topic becomes available after both rules are satisfied.

Progress is stored only in the browser's `localStorage`. Clearing browser site data resets progress.

---

## Curriculum Validation

Validate every reference solution and run all of its tests:

```bash
npm run validate
```

This command runs `validate.py`, which checks activity metadata, hint counts, quiz answers, C compilation, and test output.

You can also run:

```bash
npm run build
```

The build script performs the same curriculum validation.

---

## Project Structure

```text
c-learner-app/
├── content/c/
│   ├── curriculum.json          # Topic order and unlock rules
│   └── <topic-id>/
│       ├── lesson.md            # Markdown lesson
│       ├── topic.json           # Topic metadata and pass rule
│       └── activities/*.json    # Quizzes and coding activities
├── public/
│   ├── index.html               # Front-end page
│   ├── style.css                # Application styling
│   └── app.js                   # Front-end behavior and progress
├── server.js                    # Express API and code runner
├── validate.py                  # Curriculum validator
├── SCHEMA.md                    # Content authoring schema
├── package.json
└── .env.example
```

---

## Adding a Topic

1. Create a folder under `content/c/<topic-id>/`.
2. Add `topic.json`, `lesson.md`, and an `activities/` folder.
3. Add the topic to `content/c/curriculum.json`.
4. Reference earlier topics through `unlock_after`.
5. Run `npm run validate` before committing.

See [SCHEMA.md](SCHEMA.md) for the complete activity and curriculum format.

---

## API Overview

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/curriculum` | Load topics and stages |
| `GET` | `/api/topics/:id` | Load a topic, lesson, and activities |
| `POST` | `/api/run` | Compile and run C code |
| `POST` | `/api/submit` | Run or grade an activity submission |

Reference solutions and hidden-test answers are not returned to the browser.

---

## Troubleshooting

### `gcc` or `cl.exe` was not found

- On Windows, install GCC/MSYS2 or Visual Studio Build Tools with C++ support.
- Restart the terminal after changing `PATH`.
- On macOS, run `xcode-select --install`.
- On Linux, install `gcc` with your package manager.

### Port 3000 is already in use

Set a different port:

```bash
PORT=8080 npm start
```

### Judge0 returns HTTP 502

- Confirm that the Judge0 URL is reachable.
- Remove the trailing slash from `JUDGE0_URL`.
- Verify `JUDGE0_LANGUAGE_ID` with the Judge0 `/languages` endpoint.
- Set `JUDGE0_AUTH_TOKEN` if your instance requires authentication.

### Curriculum validation fails

Review `compile fail`, `test fail`, missing metadata, hint-count, or answer-index messages printed by `npm run validate`.

---

## Production Guidance

For a publicly accessible deployment:

- Use **Judge0** instead of the local runner.
- Serve the app behind HTTPS.
- Add rate limits and request size limits at the proxy or application layer.
- Restrict Judge0 network access and resource usage.
- Use persistent accounts and server-side progress storage before supporting real users at scale.

---

## Contributing

Contributions are welcome. Good contributions include:

- New C topics and lesson material
- Additional quiz and coding activities
- Hidden-test improvements
- UI/accessibility improvements
- Compiler and runner compatibility fixes
- Curriculum validation enhancements

Please run `npm run validate` before submitting changes and keep user-facing content accessible and easy to understand.

---

## License

No license is currently declared in this repository. Add a license file before reusing or distributing the project.
