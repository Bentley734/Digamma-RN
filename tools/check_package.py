#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Stamp the app manifest, then check the installed bytes against the release files."""

import argparse
import hashlib
import json
import os
from pathlib import Path
import sys


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--stamp", action="store_true")
    mode.add_argument("--verify", action="store_true")
    parser.add_argument("build", type=Path)
    args = parser.parse_args()
    build = args.build
    app = (build / "digammarn.elf").read_bytes()
    icon = (build / "icon.bc7").read_bytes()
    manifest = build / "app.json"
    info = json.loads(manifest.read_bytes())
    if info.get("name") != "Digamma" or info.get("slug") != "digammarn" or info.get("sdk") != "0.3.0":
        parser.error("Expected Digamma with its separate digammarn install folder for FruitBasket 0.3.0")
    if not app.startswith(b"\x7fELF") or len(icon) != 128 * 128:
        parser.error("Invalid PS5 executable or launcher icon")
    digest = hashlib.sha256(app).hexdigest()
    if args.stamp:
        for requirement in info.get("requires", []):
            if requirement["name"].startswith("FruitBasket "):
                requirement["name"] = "FruitBasket 0.3.0"
        info.update(size=len(app), sha256=digest)
        manifest.write_text(json.dumps(info, indent=2) + "\n", encoding="utf-8")
        return

    if info.get("size") != len(app) or info.get("sha256") != digest:
        parser.error("The manifest does not match digammarn.elf")
    source = Path(os.environ.get("FRUITBASKET", "build/fruitbasket"))
    sys.path.insert(0, str(source.resolve() / "sdk/tools"))
    from repo import extract_installer

    parts = extract_installer((build / "install-digammarn.elf").read_bytes())
    if parts != {"APP_ELF": app, "APP_JSON": manifest.read_bytes(), "APP_ICON": icon}:
        parser.error("Installer contents differ from the application, manifest or icon")
    print(f"Verified Digamma {info['version']} and installer (app SHA-256 {digest})")


if __name__ == "__main__":
    main()
