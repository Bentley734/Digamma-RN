# Digamma RN

A PS5 experiment for the iFruit phone on [FruitBasket 0.3.0](https://github.com/hadobedo/FruitBasket/releases/tag/v0.3.0). React Native draws the library, game lists, settings and icon picker. [Digamma v0.4.17](https://github.com/Bentley734/Digamma/tree/f021130026388b0bb7d85c22bce23d11e705c4fd) handles gameplay, controls, audio and saves.

**Start with the desktop preview.** This project has not been verified on PS5 hardware. [FruitBasket's React Native notes](https://github.com/hadobedo/FruitBasket/blob/v0.3.0/sdk/react-native/README.md) describe an earlier console panic during a separate hardware experiment.

| Library | Game selection | Settings | App icon |
| --- | --- | --- | --- |
| ![Quick Resume and the library](docs/library.png) | ![Game Boy games](docs/games.png) | ![Grouped settings](docs/settings.png) | ![Icon selection](docs/icons.png) |

Desktop renders of the React Native menus in Vice Pink Dark. The sample game names are fictional.

## Try the menu

Open the [latest successful build](https://github.com/Bentley734/Digamma-RN/actions/workflows/ps5.yml?query=branch%3Amain+is%3Asuccess) and download **Digamma-RN-preview** from its artifacts. Extract the ZIP and open `Digamma-RN.html` in a browser. You can also [build the preview locally](tools/preview/README.md).

Use the arrow keys to browse, Enter to select, Escape to go back, and Page Up or Page Down to switch between pages of games. In **Settings**, use Left and Right to change a value. Select **App icon** to follow your theme or pin a different icon. The offline demo keeps its sample settings in memory and stops at the game launch prompt.

## On the phone

Download **Digamma-RN-FTP** from a successful build, extract it and merge its `data` folder into the PS5 FTP root. The package updates only `/data/fruitbasket/apps/digammarn/`. Restart FruitBasket to load the new app. No games or saves are bundled.

Digamma RN keeps its own library and progress under `/data/fruitbasket/apps/digammarn/`. Put games in `roms/`. In-game saves live in `saves/`, and manual slots and Quick Resume live in `states/`. The original Digamma keeps its own files under `/data/fruitbasket/apps/digamma/`. Each app can play the same game with independent progress.

**Upgrading from v0.1.1** leaves any shared progress in the original Digamma folder. RN picks up its own existing files automatically. To bring progress over manually, close both apps, back up the destination folders and copy the matching ROM and saves with their original names and subfolders. Copying `states/recent.bin` also replaces the destination's Quick Resume selection.

New profiles start with Vice Pink Dark and 50% volume.

- The library recognizes the `GB`, `GBC`, `GBA`, `NES`, `SNES` and `Genesis` subfolders under `roms/`. Choose **Refresh** after adding your own cartridges. Up to 256 games can be indexed. The SDK uses printable ASCII for display.
- **Quick Resume** appears at the top when a game is available. Press Cross on a game to start it. Circle goes back in menus. L1 and R1 page through a list.
- **Settings** includes eight menu styles with matching launch art. A saved launcher icon takes effect the next time FruitBasket starts the app process.
- During play, hold L1 for controls, use L3 for fast-forward and press R3 to open Game tools. Press and release L1 + R3 to return to the menu. R2 stays with GTA. See [Digamma's player controls](https://github.com/Bentley734/Digamma/tree/v0.4.17#controls-on-official-fruitbasket).

## Build and test

The [Linux workflow](.github/workflows/ps5.yml) pins both upstream repositories and the PS5 SDK. For a local build, use its Ubuntu 24.04 dependencies and put the two clean source checkouts at `build/fruitbasket` and `build/digamma`. Set `PS5_PAYLOAD_SDK`, `TMPDIR` and `RNPS5` as described in the [SDK instructions](https://github.com/hadobedo/FruitBasket/blob/v0.3.0/sdk/react-native/README.md). Then run these commands from the project root.

```sh
bash build/fruitbasket/sdk/react-native/bootstrap.sh
node --test tests/navigation.test.mjs
make test check
python3 tests/host_test.py
make verify
```

The Hermes test sends controller events through the Fabric bundle and checks the native command IDs. The host test runs the Game Boy Color core with a generated demo cartridge and simulated phone, renderer and audio devices. It checks that RN keeps its own battery saves, manual slots, Quick Resume and preferences across restarts, including when the original Digamma is installed alongside it. The package check compares the installer contents with the compiled app, manifest and launcher icon. Development builds appear under **Digamma-RN-PS5** in GitHub Actions.

## How it works

[App.jsx](App.jsx) renders a 256 × 455 interface. The [navigation reducer](src/navigation.js) sends small numeric commands through the [Hermes adapter](native/adapter.h). The [native client](native/client.c) checks the selected system and row against its own library. Only the menu runs on the RN worker. The menu and player take turns using the same 12 picture slots, with a separate launcher slot. Leaving the phone cancels stale menu actions.

## Credits

Thanks to [hadobedo](https://github.com/hadobedo) for FruitBasket, its React Native SDK, and [the original controller and mixer work](https://github.com/Bentley734/Digamma/pull/2). The player and themed artwork come from [Digamma](https://github.com/Bentley734/Digamma). Its dependencies include binjgb, mGBA, FCEUmm, LakeSnes, ClownMDEmu, the FruityFish BC7 encoder and stb_image. See the [core notices](https://github.com/Bentley734/Digamma/tree/v0.4.17/cores) and [vendor sources](https://github.com/Bentley734/Digamma/tree/v0.4.17/vendor).

Digamma RN source is distributed under the [GNU GPL](LICENSE). Third-party artwork, marks and libraries retain their respective rights and licenses.
