"""Run after layout.py. CC selects a desktop C compiler, e.g. LLVM-MinGW on Windows."""

import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]
BUILD = ROOT / "build"
PLAYER = Path(os.environ.get("DIGAMMA", BUILD / "digamma")).resolve()
SDK = Path(os.environ.get("FRUITBASKET", BUILD / "fruitbasket")).resolve() / "sdk"


def main():
    # Exercise the real GB/GBC core. No optional cores, console or user's files needed.
    sources = (
        "emulation.c", "frame.c", "gb_core.c", "rom_library.c", "save_file.c",
        "ps5_states.c", "ps5_skins.c", "tests/presentation_sync.c",
        "vendor/binjgb/common.c", "vendor/binjgb/emulator.c", "vendor/binjgb/memory.c",
    )
    with TemporaryDirectory(dir=BUILD) as tmp:
        exe = Path(tmp) / ("test.exe" if os.name == "nt" else "test")
        app = Path(tmp) / "app"
        subprocess.run([
            os.environ.get("CC", "cc"), "-std=gnu11", "-O1",
            "-DPHONE_LIVE_PAGE=0", "-DPHONE_LIVE_PAD=1", "-DPHONE_LIVE_TILES=1",
            "-DPHONE_LIVE_OPTIONS=1", f"-I{BUILD}", f"-I{PLAYER}",
            f"-I{SDK / 'runtime'}", f"-I{SDK / 'react-native'}",
            ROOT / "tests/host_test.c", *(PLAYER / s for s in sources),
            "-lm", "-o", exe,
        ], check=True, cwd=tmp)
        subprocess.run([sys.executable, PLAYER / "tests/make_demo_rom.py",
                        app / "roms/GBC/Demo.gbc"], check=True, cwd=tmp)
        subprocess.run([exe, app], check=True, cwd=tmp)
        subprocess.run([exe, app, "restart"], check=True, cwd=tmp)


if __name__ == "__main__":
    main()
