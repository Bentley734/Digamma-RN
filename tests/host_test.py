"""Run after layout.py. CC selects a desktop C compiler, e.g. LLVM-MinGW on Windows."""

import os
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]
BUILD = ROOT / "build"
PLAYER = Path(os.environ.get("DIGAMMA", BUILD / "digamma")).resolve()
SDK = Path(os.environ.get("FRUITBASKET", BUILD / "fruitbasket")).resolve() / "sdk"


def snapshot(folder):
    return {p.relative_to(folder): p.read_bytes() if p.is_file() else None
            for p in folder.rglob("*")}


def exercise(exe, root, fixture=None):
    app = root / "digammarn"
    original = root / "digamma"
    (app / "skins").mkdir(parents=True)
    (app / "skins/RN.png").write_bytes((BUILD / "vice-pink.png").read_bytes())
    (app / "saves").mkdir()
    save = app / "saves/Demo.gbc.sav"
    # The demo writes 0x6d at address zero on Cross. The last byte proves
    # that it first read the existing 8 KiB battery rather than replacing it.
    save.write_bytes(bytes(8191) + b"\xa5")
    if fixture:
        # Reuse valid states and Quick Resume for the exact same cartridge.
        # The extra game and different battery distinguish the two libraries.
        shutil.copytree(fixture, original)
        (original / "volume").write_text("3")
        (original / "saves/Demo.gbc.sav").write_bytes(bytes(8191) + b"\x5a")
        shutil.copyfile(original / "roms/GBC/Demo.gbc", original / "roms/GBC/Original.gbc")
        before = snapshot(original)
    subprocess.run([sys.executable, PLAYER / "tests/make_demo_rom.py", "--battery",
                    app / "roms/GBC/Demo.gbc"], check=True, cwd=root)
    command = [exe, app]
    subprocess.run(command, check=True, cwd=root)
    assert save.read_bytes() == b"\x6d" + bytes(8190) + b"\xa5"
    assert (app / "states/recent.bin").is_file()
    for slot in (0, 1):
        assert len(list((app / "states").glob(f"*-{slot}.dgs"))) == 1
    subprocess.run([*command, "restart"], check=True, cwd=root)
    assert (app / "volume").read_text() == "11"
    assert (app / "app-icon").read_text() == "6"
    if fixture:
        assert snapshot(original) == before
    else:
        assert not original.exists()
    return app


def main():
    # Exercise the real GB/GBC core. No optional cores, console or user's files needed.
    sources = (
        "emulation.c", "frame.c", "gb_core.c", "rom_library.c", "save_file.c",
        "ps5_states.c", "ps5_skins.c", "tests/presentation_sync.c",
        "vendor/binjgb/common.c", "vendor/binjgb/emulator.c", "vendor/binjgb/memory.c",
    )
    with TemporaryDirectory(dir=BUILD) as tmp:
        exe = Path(tmp) / ("test.exe" if os.name == "nt" else "test")
        flags = [
            os.environ.get("CC", "cc"), "-std=gnu11", "-O1",
            "-DPHONE_LIVE_PAGE=0", "-DPHONE_LIVE_PAD=1", "-DPHONE_LIVE_TILES=1",
            "-DPHONE_LIVE_OPTIONS=1", f"-I{BUILD}", f"-I{PLAYER}",
            f"-I{SDK / 'runtime'}", f"-I{SDK / 'react-native'}",
        ]
        for test in ("audio_test.c", "registration_test.c"):
            subprocess.run([*flags, ROOT / "tests" / test, "-o", exe], check=True, cwd=tmp)
            subprocess.run([exe], check=True, cwd=tmp)
        subprocess.run([*flags, ROOT / "tests/host_test.c", *(PLAYER / s for s in sources),
                        "-lm", "-o", exe], check=True, cwd=tmp)
        fixture = exercise(exe, Path(tmp) / "standalone")
        exercise(exe, Path(tmp) / "side-by-side", fixture)


if __name__ == "__main__":
    main()
