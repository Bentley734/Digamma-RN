#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Compile the original PS5 emulator sources using Digamma's per-core source lists."""

import argparse
from concurrent.futures import ThreadPoolExecutor
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory


def sources(root):
    # Keep the pinned checkout read-only, including when importing the build scripts.
    sys.dont_write_bytecode = True
    sys.path.insert(0, str(root))
    import build_ps5 as ps5

    # The SDK compiles the RN app and registration. Use RN's mixer-only
    # output in place of the original app's multi-route audio backend.
    replaced = {"app.c", "ps5_runtime.c", "audio.c"}
    if not replaced.issubset(ps5.APP_SOURCES):
        raise ValueError("Unexpected Digamma build inputs")
    # The RN runtime also has stb_image. Keep the skin reader private so
    # neither decoder inherits the other one's format or allocation limits.
    units = [(p, ("-DSTB_IMAGE_STATIC",) if p == "ps5_skins.c" else ())
             for p in ps5.APP_SOURCES if p not in replaced]
    units.append((Path(__file__).resolve().parents[1] / "native/phone_audio.c", ()))
    for core in (ps5.gba, ps5.nes, ps5.snes, ps5.genesis):
        units.extend(core.sources())
    for path, _ in units:
        if not (root / path).is_file():
            raise FileNotFoundError(root / path)
    return units


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--digamma", type=Path, default=Path("build/digamma"))
    parser.add_argument("--runtime", type=Path, default=Path("build/fruitbasket/sdk/runtime"))
    parser.add_argument("--output", type=Path, default=Path("build/digamma-cores.a"))
    parser.add_argument("--cc", default="prospero-clang")
    parser.add_argument("--ar", default="prospero-ar")
    parser.add_argument("--check", action="store_true", help="check the source list without compiling")
    parser.add_argument("flags", nargs="*")
    args = parser.parse_args()
    root, output = args.digamma.resolve(), args.output.resolve()
    units = sources(root)
    print(f"Digamma supplies {len(units)} native source files", flush=True)
    if args.check:
        return

    flags = [args.cc, "-target", "x86_64-sie-ps5", "-std=gnu11", "-O2",
             "-fno-stack-protector", "-fno-plt", "-femulated-tls",
             "-fvisibility-nodllstorageclass=default",
             "-I", root, "-I", output.parent, "-I", args.runtime.resolve(), *args.flags]
    output.parent.mkdir(exist_ok=True, parents=True)
    with TemporaryDirectory(dir=output.parent) as tmp:
        def compile_one(item):
            index, (path, extra) = item
            obj = Path(tmp) / f"core-{index}.o"
            # Digamma's include paths and forced headers are relative to its checkout.
            subprocess.run([*flags, *extra, "-c", path, "-o", obj], cwd=root, check=True)
            return obj

        with ThreadPoolExecutor(max_workers=min(os.cpu_count() or 1, 8)) as pool:
            objects = list(pool.map(compile_one, enumerate(units)))
        archive = Path(tmp) / output.name
        subprocess.run([args.ar, "rcs", archive, *objects], check=True)
        archive.replace(output)


if __name__ == "__main__":
    main()
