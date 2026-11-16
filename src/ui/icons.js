// Small line icons, drawn in the current text colour. Shapes are plain geometry.
const SHAPES = {
  web: [['rect', { x: 2, y: 3, width: 16, height: 14, rx: 2 }], ['path', { d: 'M2 7h16' }], ['path', { d: 'M5 5h.01M7.5 5h.01' }]],
  desktop: [['rect', { x: 2, y: 3, width: 16, height: 11, rx: 1.5 }], ['path', { d: 'M7 17h6M10 14v3' }]],
  cli: [['rect', { x: 2, y: 3, width: 16, height: 14, rx: 2 }], ['path', { d: 'M5.5 8l2.5 2-2.5 2M10 12.5h4' }]],
  tui: [['rect', { x: 2, y: 3, width: 16, height: 14, rx: 2 }], ['path', { d: 'M2 7h16M8 7v10M10.5 10h4M10.5 13h3' }]],
  mobile: [['rect', { x: 5.5, y: 2, width: 9, height: 16, rx: 2 }], ['path', { d: 'M9.5 15h1' }]],
  local: [['rect', { x: 3, y: 4, width: 14, height: 9, rx: 1.5 }], ['path', { d: 'M1.5 16h17' }]],
  lan: [['circle', { cx: 10, cy: 4, r: 2 }], ['circle', { cx: 4, cy: 16, r: 2 }], ['circle', { cx: 16, cy: 16, r: 2 }], ['path', { d: 'M10 6v4M4 14v-2h12v2' }]],
  internet: [['circle', { cx: 10, cy: 10, r: 8 }], ['path', { d: 'M2 10h16M10 2c2.5 2.5 2.5 13.5 0 16M10 2c-2.5 2.5-2.5 13.5 0 16' }]],
};

export function icon(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  for (const [k, v] of Object.entries({ class: 'icon', viewBox: '0 0 20 20', width: 18, height: 18, 'aria-hidden': 'true', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })) svg.setAttribute(k, v);
  for (const [tag, attrs] of SHAPES[name] ?? []) {
    const el = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    svg.append(el);
  }
  return svg;
}
