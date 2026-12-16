"""One FruitBasket page shared by the React Native library and Digamma's native player."""

import importlib.util
import os
from pathlib import Path
from shutil import copyfile
import sys
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parent
BUILD = ROOT / "build"
SDK = Path(os.environ.get("FRUITBASKET", BUILD / "fruitbasket")).resolve()
SOURCE = Path(os.environ.get("DIGAMMA", BUILD / "digamma")).resolve()
os.environ["FRUITBASKET"] = str(SDK)
sys.dont_write_bytecode = True
sys.path[:0] = [str(SDK / "sdk/layout"), str(SOURCE)]

from phonekit import App, picture, ui
from phonekit.game import kid
from phonekit.portrait import portrait_hd
from theme_art import PC_STYLES, SKINS, launcher_image, write_art, skin_pieces, skin_lid


def desktop_skins(out):
    """The offline demo has no player. Mirror its 96x171 preview here only."""
    from PIL import Image
    out.mkdir(exist_ok=True)
    for index, (_, name) in enumerate(SKINS):
        image = Image.new("RGB", (96, 171))
        if name == "rayquaza-sp":
            image.paste(skin_lid(name).resize((96, 77), Image.Resampling.BOX))
        for i, tile in enumerate(skin_pieces(name)):
            image.paste(tile.resize((32, 32), Image.Resampling.BOX), (i % 3 * 32, 75 + i // 3 * 32))
        image.save(out / f"{index}.png")


def player_layout():
    # Import the original layout as a module. Its page builders stay on its own App.
    spec = importlib.util.spec_from_file_location("digamma_player_layout", SOURCE / "layout.py")
    original = importlib.util.module_from_spec(spec)
    # The native module writes ./build/vice-pink.png on import. Stage that write
    # so check_app.py's probe can read a stable source without changing its mtime.
    BUILD.mkdir(parents=True, exist_ok=True)
    icon = BUILD / "vice-pink.png"
    cwd = Path.cwd()
    with TemporaryDirectory() as tmp:
        try:
            os.chdir(tmp)
            spec.loader.exec_module(original)
            if not icon.exists() or icon.read_bytes() != Path(original.app.icon_src).read_bytes():
                copyfile(original.app.icon_src, icon)
            original.app.icon_src = str(icon)
        finally:
            os.chdir(cwd)
    return original


class DigammaRNLayout(App):
    def build(self, out):
        super().build(out)
        out = Path(out)
        if len(self.pictures) != 14 or not self.icon_src:
            raise ValueError("Expected 14 shared picture slots and a dedicated launcher")
        # Digamma selects its saved splash once before registering with the phone.
        table = out / "pictures.h"
        source = table.read_text(encoding="ascii")
        still = "static const uint8_t PIC0[65536] ="
        if source.count(still) != 1:
            raise ValueError("Expected a single 256px display still")
        table.write_text(source.replace(still, "static uint8_t PIC0[65536] ="), encoding="ascii")
        write_art(out / "ps5_art.h")
        # Match the order used by launcher_icons in ps5_art.h.
        icons = out / "icons"
        icons.mkdir(exist_ok=True)
        for index, key in enumerate(PC_STYLES):
            launcher_image(key).save(icons / f"{index}.png")
        desktop_skins(out / "skin-previews")


def make_layout(native):
    app = DigammaRNLayout(
        name="Digamma", slug="digammarn", version="0.1.4", author="Bentley734",
        glyph="audio_play", icon=str(native.app.icon_src), header=False,
        description="Play six classic systems on iFruit with a React Native library and independent saves.",
        changes="Preview built-in and custom controller skins in Settings and adjust volume with a visible level bar.",
    )
    # Int 3 belongs to PhoneNav. The native player uses 0/1/5 for tools, 2 for the
    # display mode, and 6 for overlays. The old launch/notice flag 4 now owns Circle.
    app.reserve_int(0, 1, 2, 5, 6)
    app.circle_int()

    # Keep Digamma's texture order and still images. The menu and the game never
    # draw together. Aliases let portrait_hd reference those same textures, so
    # neither the phone's picture count nor the dedicated launcher slot changes.
    app.pictures.extend(native.app.pictures)
    app.pic_slots.update(native.app.pic_slots)
    shared = ["display", *(f"shell{i}" for i in range(9)), "wallpaper", "thumbnail"]
    if [*app.pic_slots] != [*shared, "icons", "lid"] or len(app.pictures) != 14:
        raise ValueError("Digamma picture order changed")
    for i, name in enumerate(shared):
        edge = 256 if i == 0 else 128
        if app.pic_slots[name] != i or picture.POOL[app.pictures[i][0]][:2] != (edge, edge):
            raise ValueError(f"Unexpected texture for {name}")
        app.pic_slots["canvas" if i == 0 else f"hd{i-1}"] = i

    @app.screen
    def viewport():
        # update_layout() sets 100 + shape * 10 + scale once the skin is in.
        # An explicit Visible binding also hides all descendants of the other panel.
        mode = ui.INT(2)
        menu = portrait_hd(app, Path(app.icon_src))
        menu[3].insert(2, ui.bind_if("Visible", mode, 90, "LESS"))
        splash = ui.image("LaunchSplash", native.display, ui.FILL(), fill=True,
                          binding=ui.bind_if("Visible", mode, 90))
        game = native.gameplay_canvas()
        kid(game, "BindingSet")[:] = ui.bind_if("Visible", mode, 100, "GREATER_EQUAL")
        return ui.panel("DigammaViewport", [menu, game, splash],
                        ui.LP(native.PHONE_WIDTH, native.PHONE_HEIGHT, ha="HALIGN_CENTER"))

    return app


if __name__ == "__main__":
    app = make_layout(player_layout())
    app.main()
