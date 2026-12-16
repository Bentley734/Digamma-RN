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


def exercise(exe, root, shared):
    app = root / "digammarn"
    original = root / "digamma"
    library = original if shared else app
    (app / "skins").mkdir(parents=True)
    (app / "skins/RN.png").write_bytes((BUILD / "vice-pink.png").read_bytes())
    (library / "saves").mkdir(parents=True)
    save = library / "saves/Demo.gbc.sav"
    # The demo writes 0x6d at address zero on Cross. The last byte proves
    # that it first read the existing 8 KiB battery rather than replacing it.
    save.write_bytes(bytes(8191) + b"\xa5")
    if shared:
        (original / "volume").write_text("3")
        (app / "roms/GBC").mkdir(parents=True)
        (app / "roms/GBC/Private.gbc").write_bytes(b"not a shared cartridge")
        (app / "saves").mkdir()
        (app / "saves/Demo.gbc.sav").write_bytes(b"private")
    subprocess.run([sys.executable, PLAYER / "tests/make_demo_rom.py", "--battery",
                    library / "roms/GBC/Demo.gbc"], check=True, cwd=root)
    command = [exe, app, "shared" if shared else "standalone"]
    subprocess.run(command, check=True, cwd=root)
    assert save.read_bytes() == b"\x6d" + bytes(8190) + b"\xa5"
    assert (library / "states/recent.bin").is_file()
    for slot in (0, 1):
        assert len(list((library / "states").glob(f"*-{slot}.dgs"))) == 1
    subprocess.run([*command, "restart"], check=True, cwd=root)
    assert (app / "volume").read_text() == "11"
    assert (app / "app-icon").read_text() == "6"
    if shared:
        assert (original / "volume").read_text() == "3"
        assert not (original / "app-icon").exists()
        assert not (original / "skins").exists()
        assert not (app / "states/recent.bin").exists()
        assert not list((app / "states").glob("*.dgs"))
        assert (app / "saves/Demo.gbc.sav").read_bytes() == b"private"
    else:
        assert not original.exists()


def main():
    # Exercise the real GB/GBC core. No optional cores, console or user's files needed.
    sources = (
        "emulation.c", "frame.c", "gb_core.c", "rom_library.c", "save_file.c",
        "ps5_states.c", "ps5_skins.c", "tests/presentation_sync.c",
        "vendor/binjgb/common.c", "vendor/binjgb/emulator.c", "vendor/binjgb/memory.c",
    )
    with TemporaryDirectory(dir=BUILD) as tmp:
        exe = Path(tmp) / ("test.exe" if os.name == "nt" else "test")
        subprocess.run([
            os.environ.get("CC", "cc"), "-std=gnu11", "-O1",
            "-DPHONE_LIVE_PAGE=0", "-DPHONE_LIVE_PAD=1", "-DPHONE_LIVE_TILES=1",
            "-DPHONE_LIVE_OPTIONS=1", f"-I{BUILD}", f"-I{PLAYER}",
            f"-I{SDK / 'runtime'}", f"-I{SDK / 'react-native'}",
            ROOT / "tests/host_test.c", *(PLAYER / s for s in sources),
            "-lm", "-o", exe,
        ], check=True, cwd=tmp)
        exercise(exe, Path(tmp) / "standalone", False)
        exercise(exe, Path(tmp) / "shared", True)


if __name__ == "__main__":
    main()
