// Mirror FruitBasket v0.3.0's sdk/react-native/{tree,paint}.h on desktop.
// Only properties supported by the phone painter should affect these previews.
import Yoga from 'yoga-layout';

const scale = 2, width = 256, height = 455;

function styleNode(node, style) {
  for (const dim of ['Width', 'Height', 'MaxWidth', 'MaxHeight', 'MinWidth', 'MinHeight',
                     'Flex', 'FlexGrow', 'FlexShrink']) {
    const n = style[dim[0].toLowerCase() + dim.slice(1)];
    if (n !== undefined) node['set' + dim](n);
  }
  if (style.flexDirection === 'row') node.setFlexDirection(Yoga.FLEX_DIRECTION_ROW);
  if (style.flexWrap === 'wrap') node.setFlexWrap(Yoga.WRAP_WRAP);
  if (style.position === 'absolute') node.setPositionType(Yoga.POSITION_TYPE_ABSOLUTE);
  if (style.alignSelf === 'center') node.setAlignSelf(Yoga.ALIGN_CENTER);
  const align = {'center':Yoga.ALIGN_CENTER, 'flex-start':Yoga.ALIGN_FLEX_START,
                 'flex-end':Yoga.ALIGN_FLEX_END};
  const justify = {'center':Yoga.JUSTIFY_CENTER, 'flex-end':Yoga.JUSTIFY_FLEX_END,
                   'space-between':Yoga.JUSTIFY_SPACE_BETWEEN,
                   'space-around':Yoga.JUSTIFY_SPACE_AROUND};
  if (style.alignItems in align) node.setAlignItems(align[style.alignItems]);
  if (style.justifyContent in justify) node.setJustifyContent(justify[style.justifyContent]);
  for (const edge of ['All','Horizontal','Vertical','Left','Top','Right','Bottom']) {
    const side = Yoga['EDGE_' + edge.toUpperCase()];
    const pos = style[edge === 'All' ? 'inset' : edge.toLowerCase()];
    if (Number.isFinite(pos)) node.setPosition(side, pos);
    const suffix = edge === 'All' ? '' : edge;
    const pad = style['padding' + suffix], margin = style['margin' + suffix];
    if (Number.isFinite(pad)) node.setPadding(side, pad);
    if (Number.isFinite(margin)) node.setMargin(side, margin);
  }
  node.setGap(Yoga.GUTTER_ALL, style.gap ?? 0);
}

function content(node) {
  return node.name === 'RCTRawText' ? node.props.text : node.children.map(content).join('');
}

function labelFor(raw, s, measure) {
  const size = Math.max(10, Math.min(28, Math.trunc(s.fontSize ?? 14)));
  const lineHeight = Math.trunc(s.lineHeight ?? size + 4);
  const bold = s.fontWeight === 'bold' || Number(s.fontWeight) >= 600;
  const font = size * scale + 'px ' + (bold ? 'DGHeavy' : 'DGBook');
  const text = content(raw).replace(/[^\x20-\x7e\n]/g, '?');
  measure.font = font;
  const ascent = Math.ceil(measure.measureText('M').fontBoundingBoxAscent);
  const advances = new Map([...new Set(text + '.')].map(ch => [ch, Math.round(measure.measureText(ch).width)]));
  const advance = line => [...line].reduce((w, ch) => w + advances.get(ch), 0);
  function lines(max) {
    const result = [];
    let line = '', n = 0;
    for (const ch of text) {
      if (ch === '\n') { result.push(line); line = ''; n = 0; continue; }
      if (line && n + advances.get(ch) > max * scale) {
        const at = ch === ' ' ? -1 : line.lastIndexOf(' ');
        result.push(at === -1 ? line : line.slice(0, at));
        line = at === -1 ? '' : line.slice(at + 1);
        n = advance(line);
        if (ch === ' ') continue;
      }
      line += ch;
      n += advances.get(ch);
    }
    result.push(line);
    if (s.numberOfLines > 0 && result.length > s.numberOfLines) {
      result.length = s.numberOfLines;
      let last = result.pop();
      while (last && advance(last + '...') > max * scale) last = last.slice(0, -1);
      result.push(last + '...');
    }
    return result;
  }
  return {font, advances, advance, lines, lineHeight, ascent};
}

function layout(app, measure) {
  for (let pass = 0; pass < 8; pass++) {
    let count = 0;
    function build(raw, depth) {
      if (depth > 32 || ++count > 513) throw Error('FruitBasket view tree limit exceeded');
      const node = Yoga.Node.create(), style = raw.props.style;
      styleNode(node, style);
      const scroll = raw.name === 'RCTScrollView';
      if (scroll) node.setOverflow(Yoga.OVERFLOW_SCROLL);
      const label = raw.name === 'RCTText' && labelFor(raw, style, measure);
      if (label) node.setMeasureFunc((w, mode) => {
        const lines = label.lines(mode === Yoga.MEASURE_MODE_UNDEFINED ? Infinity : Math.trunc(w));
        return {width: Math.ceil(Math.max(...lines.map(label.advance)) / scale),
                height: lines.length * label.lineHeight};
      });
      const children = label ? [] : raw.children.map((item, index) => {
        const child = build(item, depth + 1);
        node.insertChild(child.node, index);
        return child;
      });
      return {node, style, raw, scroll, label, children};
    }
    const root = build({props:{style:{}}, children:app.tree}, 0);
    root.node.calculateLayout(width, height, Yoga.DIRECTION_LTR);
    function report({node, raw, children}, x, y) {
      const r = node.getComputedLayout();
      if (raw.tag) app.layoutEvent(raw.tag, r.left, r.top, r.width, r.height,
                                   x + r.left, y + r.top, raw.props.onLayout);
      for (const child of children) report(child, x + r.left, y + r.top);
    }
    report(root, 0, 0);
    if (!app.finishLayout()) return root;
    root.node.freeRecursive();
  }
  throw Error('Layout did not stabilize after eight passes');
}

export function drawTree(app, images, offset, canvas) {
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  function draw({node, style:s, children, label, scroll}) {
    const r = node.getComputedLayout(), w = r.width * scale, h = r.height * scale;
    if (s.opacity === 0) return;
    ctx.save();
    ctx.translate(r.left * scale, r.top * scale);
    ctx.globalAlpha *= s.opacity ?? 1;
    ctx.beginPath();
    ctx.roundRect(0, 0, w, h, Math.max(0, (s.borderRadius || 0) * scale));
    if (s.overflow === 'hidden' || scroll) ctx.clip();
    if (/^#[\da-f]{6}$/i.test(s.backgroundColor)) {
      ctx.fillStyle = s.backgroundColor;
      ctx.fill();
    }
    const img = images[s.thumbnail];
    if (img && w && h) {
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();
      const ratio = (s.resizeMode === 'cover' ? Math.max : Math.min)(w / img.width, h / img.height);
      const dw = s.resizeMode === 'stretch' ? w : img.width * ratio;
      const dh = s.resizeMode === 'stretch' ? h : img.height * ratio;
      ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
      ctx.restore();
    }
    if (label) {
      ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();
      const left = node.getComputedPadding(Yoga.EDGE_LEFT) * scale;
      const span = w - left - node.getComputedPadding(Yoga.EDGE_RIGHT) * scale;
      let y = node.getComputedPadding(Yoga.EDGE_TOP) * scale + label.ascent;
      ctx.font = label.font;
      ctx.fillStyle = s.color || '#ffffff';
      for (const line of label.lines(span / scale)) {
        const extra = span - label.advance(line);
        let x = left + (s.textAlign === 'center' ? Math.trunc(extra / 2) : s.textAlign === 'right' ? extra : 0);
        for (const ch of line) {
          ctx.fillText(ch, x, y);
          x += label.advances.get(ch);
        }
        y += label.lineHeight * scale;
      }
    }
    if (scroll) {
      const end = Math.max(0, ...children.map(({node:n}) => n.getComputedTop() + n.getComputedHeight()));
      offset = Math.max(0, Math.min(offset, end - r.height));
      ctx.translate(0, -offset * scale);
    }
    children.forEach(draw);
    ctx.restore();
  }
  const root = layout(app, ctx);
  try { draw(root); } finally { root.node.freeRecursive(); }
  return offset;
}
