# Preview the menu on a computer

The preview runs FruitBasket's production React Native bundle, sends controller events to `App.jsx`, and draws Fabric's committed view tree with Yoga and Canvas. The sample library comes from `src/demo.js`. All settings stay in memory. Starting a sample cartridge shows a message. Emulation, audio, save files, phone integration and texture compression need the PS5 build.

## Setup

Use Node 24. Run commands from the repository root. If you've already built Digamma RN, keep the same `FRUITBASKET` and `RNPS5` environment variables and skip to the preview commands.

For a desktop-only build, use the two source checkouts pinned in [the PS5 workflow](../../.github/workflows/ps5.yml) at `build/fruitbasket` and `build/digamma`. You'll need Python 3 with NumPy, Pillow and the DejaVu fonts for the SDK's layout step. The commands below use Bash. They install the SDK's JavaScript dependencies and generate the app's icons without compiling the console toolchain.

```sh
mkdir -p build/codegen
cp build/fruitbasket/sdk/react-native/toolchain/package{,-lock}.json build/codegen/
npm ci --ignore-scripts --prefix build/codegen
python3 layout.py build
```

## Preview commands

```sh
npm ci --ignore-scripts --prefix tools/preview
node --test tools/preview/themes.test.mjs
node tools/preview/html.mjs
node tools/preview.mjs library
node tools/preview.mjs games down cross
node tools/preview.mjs settings up cross
node tools/preview.mjs icons up cross down cross
```

Open `build/previews/Digamma-RN.html` locally in a recent browser. It works offline. Use the onscreen controls or press the arrow keys, Enter and Escape. Page Up and Page Down send L1 and R1. Reset restores the original sample settings. Rerun the HTML command after editing the app.

The PNG commands open the app, send each listed button in order, and save the final menu in `build/previews`. Each PNG is 512 × 910 pixels, twice the logical phone dimensions. Text and edges may differ slightly from the console.

The theme test checks the SDK's eight image slots across every cold start, the icon picker and the return to the library. To regenerate the checked-in skyline artwork and symbol strips, run `node tools/preview/art.mjs` and `node tools/preview/symbols.mjs`.

For custom screenshots, import `renderPreview` from `tools/preview.mjs` and pass a snapshot with the same shape as `demo`. Supply explicit snapshots to model replies from the native player.

```js
import {renderPreview} from './tools/preview.mjs';
import {demo} from './src/demo.js';

await renderPreview({
  name: 'library-light',
  data: {...demo, style: 0, values: ['iPhone', ...demo.values.slice(1)]},
  keys: ['open'],
});
```
