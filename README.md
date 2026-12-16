# Digamma

## Description

Play Game Boy, Game Boy Color, Game Boy Advance, NES, SNES and Genesis games on the iFruit phone. This edition pairs a React Native library with [Digamma's native player](https://github.com/Bentley734/Digamma/tree/f021130026388b0bb7d85c22bce23d11e705c4fd). Choose from eight themes, matching splash screens and launcher icons.

Both editions appear as **Digamma** on iFruit. Each has its own ROM library, saves and Quick Resume. Choose different icons in Settings to tell them apart. Bring your own games.

**[Download Digamma v0.1.4](https://github.com/Bentley734/Digamma-RN/releases/tag/v0.1.4)** for [FruitBasket 0.3.0](https://github.com/hadobedo/FruitBasket/releases/tag/v0.3.0). Browse 17 built-in controller options and your own PNGs in Settings. The preview changes as you scroll, and the volume bar shows your current level.

This edition is experimental. A player tested [v0.1.3](https://github.com/Bentley734/Digamma-RN/releases/tag/v0.1.3) on PS5 with a Game Boy Advance game. Other systems still need console testing. [FruitBasket's React Native notes](https://github.com/hadobedo/FruitBasket/blob/v0.3.0/sdk/react-native/README.md) describe an earlier console panic during a separate hardware experiment.

## Desktop previews

<p>
  <img src="docs/settings.png" alt="GBC Dandelion controls in Vice Pink Dark" width="31%">
  <img src="docs/settings-sp.png" alt="Rayquaza SP lid and controls in Liquid Glass Dark" width="31%">
  <img src="docs/settings-volume.png" alt="Atomic Purple and the volume bar in the iPhone theme" width="31%">
</p>
<p>
  <img src="docs/library.png" alt="Quick Resume and the system library" width="31%">
  <img src="docs/games.png" alt="Game Boy library in Golden Hour" width="31%">
  <img src="docs/icons.png" alt="Automatic and independent launcher icons" width="31%">
</p>

Desktop renders of the React Native menus. The top row shows GBC Dandelion, Rayquaza SP and Atomic Purple. The sample game names are fictional.

## Try the menu

Open the [latest successful build](https://github.com/Bentley734/Digamma-RN/actions/workflows/ps5.yml?query=branch%3Amain+is%3Asuccess) and download **Digamma-RN-preview** from its artifacts. Extract the ZIP and open `Digamma-RN.html` in a browser. You can also [build the preview locally](tools/preview/README.md).

Use the arrow keys to browse, Enter to select, Escape to go back, and Page Up or Page Down to switch between pages of games. In **Settings**, use Left and Right to change a value. Select **App icon** to follow your theme or pin a different icon. The offline demo keeps its sample settings in memory and stops at the game launch prompt.

## On the phone

Choose one installation method with GTA VI closed.

- **FruitBasket** — Use [install-digammarn.elf](https://github.com/Bentley734/Digamma-RN/releases/latest/download/install-digammarn.elf) with FruitBasket.
- **FTP** — Extract the [v0.1.4 FTP ZIP](https://github.com/Bentley734/Digamma-RN/releases/download/v0.1.4/Digamma-RN-0.1.4-FTP.zip) and merge its `data` folder into the PS5 FTP root. Replace the three app files in `/data/fruitbasket/apps/digammarn/` and keep your other files.

Restart FruitBasket to load the new app. No games or saves are bundled.

This edition keeps its own library and progress under `/data/fruitbasket/apps/digammarn/`. Put games in `roms/`. In-game saves live in `saves/`, and manual slots and Quick Resume live in `states/`. The original Digamma keeps its own files under `/data/fruitbasket/apps/digamma/`. Each app can play the same game with independent progress.

**Upgrading from v0.1.1** leaves any shared progress in the original Digamma folder. This edition picks up its own existing files automatically. To bring progress over manually, close both apps, back up the destination folders and copy the matching ROM and saves with their original names and subfolders. Copying `states/recent.bin` also replaces the destination's Quick Resume selection.

New profiles start with Vice Pink Dark and 50% volume.

- The library recognizes the `GB`, `GBC`, `GBA`, `NES`, `SNES` and `Genesis` subfolders under `roms/`. Choose **Refresh** after adding your own cartridges. Up to 256 games can be indexed. The SDK uses printable ASCII for display.
- **Quick Resume** appears at the top when a game is available. Press Cross on a game to start it. Circle goes back in menus. L1 and R1 page through a list.
- **Settings** includes eight menu styles with matching launch art. A saved launcher icon takes effect the next time FruitBasket starts the app process.
- **Controller skin** in Settings shows a live preview. Use Left and Right to browse or Cross to advance. Standard skins show the controls up close, SP shows the full shell, and Plain leaves just the game screen. Add custom PNG files to `/data/fruitbasket/apps/digammarn/skins/` and reopen Settings to refresh the list. The offline demo includes the 17 built-in choices.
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

The Hermes test sends controller events through the Fabric bundle and checks the native command IDs. The host test runs the Game Boy Color core with a generated demo cartridge and simulated phone, renderer and audio devices. It checks that the app keeps its own battery saves, manual slots, Quick Resume and preferences across restarts, including when the original Digamma is installed alongside it. The package check compares the installer contents with the compiled app, manifest and launcher icon. Development builds appear under **Digamma-RN-PS5** in GitHub Actions.

## How it works

[App.jsx](App.jsx) renders a 256 × 455 interface. The [navigation reducer](src/navigation.js) sends small numeric commands through the [Hermes adapter](native/adapter.h). The [native client](native/client.c) checks the selected system and row against its own library. Only the menu runs on the React Native worker. The menu and player take turns using the same 12 picture slots, with a separate launcher slot. Leaving the phone cancels stale menu actions.

During gameplay the native player feeds [FruitBasket's mixer](native/phone_audio.c) at 48 kHz. The player buffers a small reserve, sends up to 512 stereo frames per tick and retains samples if the mixer temporarily refuses a write. This adds a short startup delay. Long stalls can still cause gaps. After playback stops, look for a `Mixer` line in `digammarn.log` if there were late writes, retries or discarded samples.

## Credits

Thanks to [hadobedo](https://github.com/hadobedo) for FruitBasket, its React Native SDK, and [the original controller and mixer work](https://github.com/Bentley734/Digamma/pull/2). The player and themed artwork come from [Digamma](https://github.com/Bentley734/Digamma). Its dependencies include binjgb, mGBA, FCEUmm, LakeSnes, ClownMDEmu, the FruityFish BC7 encoder and stb_image. See the [core notices](https://github.com/Bentley734/Digamma/tree/v0.4.17/cores) and [vendor sources](https://github.com/Bentley734/Digamma/tree/v0.4.17/vendor).

Digamma source is distributed under the [GNU GPL](LICENSE). Third-party artwork, marks and libraries retain their respective rights and licenses.
