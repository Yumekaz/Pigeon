# PIGEON Windows setup and verification

Use Git and Python 3.12. Node.js 22 is needed for JavaScript and browser tests.
Clone the PIGEON repository into a short path outside OneDrive and start it
from PowerShell:

    git clone https://github.com/Yumekaz/Pigeon.git
    cd Pigeon
    .\launch-windows.ps1

Open http://127.0.0.1:7000/ and create a new local account. The native launcher
prepares the application dependencies. Keep authentication enabled. Use your
own provider credentials and keep them in local Settings.

ChromaDB for memory and retrieval runs as a separate service. Point the app at
that service using the configuration in the [setup guide](../website/setup.md).
Speech, OCR, and other optional features have their own requirements. Install
only the components you intend to use. They may download their own models on
first launch.

For verification, start with disposable data. Confirm login, chat persistence
after restart, document save and reopen, and a note revision conflict. Check
memory only when ChromaDB is configured. The Runs workspace uses deterministic
fixtures. See [foundation provenance](PIGEON_FOUNDATION.md) for the tested
checkpoint and migration boundaries.
