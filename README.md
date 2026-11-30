<p align="center"><img src="assets/branding/pigeon-bird.png" alt="PIGEON bird mark" width="120"></p>

# PIGEON

A self-hosted AI workspace for chat, agents, research, documents, and daily tools. Connect local models or API providers and keep your workspace on your own machine.

| Workspace | Capabilities |
| --- | --- |
| Chat and agents | Streaming, model comparison, tool approvals, MCP, skills, memory, voice, and uploads |
| Research and writing | Deep Research with sources, a document editor, version history, personal retrieval, and exports |
| Daily tools | Notes and checklists, email, calendar, scheduled tasks, gallery, and image editing |
| Runs | Task creation, approval review, an activity timeline, and verification views with built-in sample data |

The Runs workspace currently uses deterministic fixtures. Its sample approvals and verification views illustrate the interface.

## Getting started

Install Git and Python 3.12. From PowerShell on Windows:

```powershell
git clone https://github.com/Yumekaz/Pigeon.git
cd Pigeon
powershell -ExecutionPolicy Bypass -File .\launch-windows.ps1
```

Open `http://127.0.0.1:7000/` and create a local admin account on first launch. Add your local model server or API provider in **Settings**. Memory and document retrieval require a configured ChromaDB service. See the [Windows setup guide](docs/FRIEND_WINDOWS_SETUP.md).

Keep authentication enabled for network-accessible deployments and keep credentials, runtime data, and uploads out of Git. See [SECURITY.md](SECURITY.md).

## Development

The desktop app uses FastAPI and native JavaScript modules. The [test guide](tests/README.md) documents development dependencies and fixture-based checks. Use a disposable data directory when testing or qualifying migrations.

## License and attribution

PIGEON is distributed under **AGPL-3.0-or-later** and builds on [Odysseus](https://github.com/odysseus-dev/odysseus) and its contributors’ work. The [foundation record](docs/PIGEON_FOUNDATION.md) lists the pinned upstream revision and PIGEON development checkpoints. See [LICENSE](LICENSE), [ACKNOWLEDGMENTS.md](ACKNOWLEDGMENTS.md), and [third-party notices](licenses/). Inter is distributed under the [SIL Open Font License](licenses/Inter-OFL-1.1.txt).
