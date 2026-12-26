// 单位都是毫米。只枚举网格和行列交错，不把有限枚举称为最优解。
(function (root, make) {
  const api = make();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BadgeLayout = api;
})(typeof window === 'object' ? window : this, function () {
  'use strict';
  const paper = Object.freeze({ width: 210, height: 297 });
  const limits = Object.freeze({ designs: 24, copies: 99, total: 240 });
  const sizes = Object.freeze({
    face: ['正面直径', 10, 100],
    cut: ['裁切直径', 20, 110],
    edge: ['四边留白', 5, 30],
    gap: ['圆间净距', 0.5, 12],
  });
  const eps = 1e-8;
  const below = (x) => Math.floor(x + eps);
  function decimal(value, field) {
    const [name, min, max] = sizes[field],
      s = String(value).trim();
    if (!/^(?:\d+|\d*\.\d)$/.test(s) || Number(s) < min || Number(s) > max)
      throw new RangeError(name + '请填 ' + min + ' 到 ' + max + ' 毫米，最多一位小数');
    return Number(s);
  }
  function dimensions(values) {
    const result = {};
    for (const k of Object.keys(sizes)) result[k] = decimal(values[k], k);
    if (result.face >= result.cut) throw new RangeError('裁切直径需大于正面直径，给包边留出空间');
    return result;
  }
  function quantities(values) {
    if (!Array.isArray(values) || values.length < 1) throw new RangeError('请先添加图稿');
    if (values.length > limits.designs)
      throw new RangeError('一次最多 ' + limits.designs + ' 款图稿');
    let sum = 0;
    return Array.from(values, (v, i) => {
      const s = String(v).trim();
      if (!/^\d+$/.test(s) || Number(s) < 1 || Number(s) > limits.copies)
        throw new RangeError('第 ' + (i + 1) + ' 款的份数请填 1 到 ' + limits.copies + ' 的整数');
      sum += Number(s);
      if (sum > limits.total)
        throw new RangeError('一次合计最多 ' + limits.total + ' 枚，请减少份数或拆成几批');
      return Number(s);
    });
  }
  function inspect(points, { cut, edge, gap }) {
    if (!points.length) throw new Error('没有可用位置');
    let margin = Infinity,
      distance = Infinity;
    for (let i = 0; i < points.length; i++) {
      const { x, y } = points[i];
      if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error('圆心坐标无效');
      margin = Math.min(margin, Math.min(x, paper.width - x, y, paper.height - y) - cut / 2);
      for (let j = 0; j < i; j++) {
        distance = Math.min(distance, Math.hypot(x - points[j].x, y - points[j].y) - cut);
      }
    }
    if (margin + eps < edge || distance + eps < gap)
      throw new Error('位置校验未通过，请检查边距和间距');
    return { margin, distance };
  }
  // 长行 n 个，短行 n 或 n−1 个。可用长度只量中心之间，圆本身未缩小。
  function candidates({ cut, edge, gap }) {
    const p = cut + gap,
      regular = (Math.sqrt(3) * p) / 2;
    const best = { grid: null, normal: null, auto: null };
    for (const turn of [false, true]) {
      const w = (turn ? paper.height : paper.width) - cut - 2 * edge;
      const h = (turn ? paper.width : paper.height) - cut - 2 * edge;
      const cols = below(w / p) + 1;
      function consider(kind, n, short, shift, dx, dy) {
        const rows = below(h / dy) + 1;
        const total = rows * n - Math.floor(rows / 2) * short;
        const width = (n - 1) * dx + (!short && rows > 1 ? shift : 0);
        if (width > w + eps || (kind !== 'grid' && rows < 2)) return;
        const plan = {
          kind,
          turn,
          n,
          short,
          shift,
          dx,
          dy,
          rows,
          total,
          width,
          height: (rows - 1) * dy,
        };
        for (const k of kind === 'grid'
          ? ['grid', 'normal', 'auto']
          : kind === 'normal'
            ? ['normal', 'auto']
            : ['auto']) {
          const prev = best[k];
          if (
            !prev ||
            total > prev.total ||
            (total === prev.total && order(kind) < order(prev.kind))
          )
            best[k] = plan;
        }
      }
      consider('grid', cols, 0, 0, p, p);
      for (let n = 1; n <= cols; n++)
        for (let short = 0; short <= 1 && short < n; short++) {
          // 正三角形。隔行少一枚时，同一行的间距保持不变。
          consider('normal', n, short, p / 2, p, regular);
          // 最大可用横向错位，换取更小的行距。偏移量不能大于横向节距的一半。
          const shift = Math.min(
            regular,
            short ? w / (2 * (n - 1)) : Math.min(w / (2 * n - 1), w - (n - 1) * p),
          );
          if (shift <= eps) continue;
          const dx = Math.max(2 * shift, p);
          // 同行相邻、隔行同列和斜相邻的中心距分别不小于 p。
          const dy = Math.max(p / 2, Math.sqrt(p * p - shift * shift));
          consider('adjusted', n, short, shift, dx, dy);
        }
    }
    return best;
  }
  function order(kind) {
    return { grid: 0, normal: 1, adjusted: 2 }[kind];
  }
  function coordinates(p) {
    const pts = [];
    for (let row = 0; row < p.rows; row++) {
      for (let col = 0; col < p.n - (row % 2) * p.short; col++) {
        const x = col * p.dx + (row % 2) * p.shift - p.width / 2;
        const y = row * p.dy - p.height / 2;
        pts.push({ x: paper.width / 2 + (p.turn ? y : x), y: paper.height / 2 + (p.turn ? x : y) });
      }
    }
    // 先上后下，同排从左到右，屏幕和导出共用同一顺序。
    return pts.sort((a, b) => (Math.abs(a.y - b.y) < eps ? a.x - b.x : a.y - b.y));
  }
  function plan(settings, counts) {
    const d = dimensions(settings);
    const values = quantities(counts),
      layouts = candidates(d);
    const mode = settings.mode ?? 'auto';
    if (!['grid', 'auto'].includes(mode)) throw new Error('请选择紧凑或网格');
    let current = layouts[mode];
    // 如容量不减，给线宽和坐标取整留一点余地。用户填写的都是最小值。
    for (const extra of [0.25, 0.1]) {
      const inset = candidates({ ...d, edge: d.edge + extra, gap: d.gap + extra })[mode];
      if (inset.total === current.total) {
        current = inset;
        break;
      }
    }
    const pos = coordinates(current);
    const actual = inspect(pos, d);
    const pages = [];
    let total = 0;
    for (let i = 0; i < values.length; i++) {
      for (let k = 0; k < values[i]; k++) {
        const slot = total % pos.length;
        if (!slot) pages.push([]);
        pages.at(-1).push({ ...pos[slot], design: i, copy: k + 1 });
        total++;
      }
    }
    return {
      ...d,
      mode,
      kind: current.kind,
      capacity: pos.length,
      grid: layouts.grid.total,
      normal: layouts.normal.total,
      auto: layouts.auto.total,
      saved: Math.ceil(total / layouts.grid.total) - pages.length,
      actual,
      total,
      counts: values,
      pages,
    };
  }
  function crop(width, height, view = {}) {
    const { zoom = 1, x = 0, y = 0 } = view;
    if (
      ![width, height, x, y, zoom].every(Number.isFinite) ||
      Math.min(width, height) <= 0 ||
      zoom < 1 ||
      zoom > 3 ||
      Math.abs(x) > 1 ||
      Math.abs(y) > 1
    )
      throw new RangeError('构图参数无效');
    const side = Math.min(width, height) / zoom;
    return { left: ((width - side) * (1 + x)) / 2, top: ((height - side) * (1 + y)) / 2, side };
  }
  // 标尺和说明文字尽量放在可打印范围内，不占用圆片。版面极密时只能退到纸边。
  function scalePosition(page, { cut, edge }) {
    const left = edge + 1,
      right = paper.width - edge - 62;
    for (const y of [paper.height - edge - 2, edge + 2]) {
      for (const x of [80, left, right]) {
        const clear = page.every((p) => {
          const dx = Math.max(0, x - 0.5 - p.x, p.x - x - 61);
          const dy = Math.max(0, Math.abs(y - p.y) - 1.5);
          return Math.hypot(dx, dy) >= cut / 2 + 0.3;
        });
        if (clear) return { x, y, outer: false };
      }
    }
    return { x: 80, y: paper.height - edge / 2, outer: true };
  }
  return { paper, limits, sizes, plan, dimensions, quantities, inspect, crop, scalePosition };
});
