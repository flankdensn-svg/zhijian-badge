'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('./layout.js'),
  PDF = require('./pdf.js'),
  IO = require('./io.js'),
  A = require('./art.js');
const sample = { face: 58, cut: 70, edge: 10, gap: 2 };
const close = (x, y, tolerance = 1e-6) => assert.ok(Math.abs(x - y) < tolerance, x + ' ≠ ' + y);
function prove(job) {
  assert.equal(job.pages.flat().length, job.total);
  const wanted = job.counts.flatMap((n, i) => Array.from({ length: n }, (_, k) => [i, k + 1]));
  assert.deepEqual(
    job.pages.flat().map((p) => [p.design, p.copy]),
    wanted,
  );
  for (const page of job.pages) {
    assert.ok(page.length > 0 && page.length <= job.capacity);
    const scale = L.scalePosition(page, job);
    assert.ok(scale.x >= 0 && scale.x + 61 <= 210 && scale.y >= 1.5 && scale.y <= 295.5);
    const prev = [];
    for (const { x, y } of page) {
      const limit = job.edge + job.cut / 2;
      assert.ok(Math.min(x, y, 210 - x, 297 - y) >= limit - 1e-7);
      const xNear = Math.max(scale.x - 0.5, Math.min(scale.x + 61, x)),
        yNear = Math.max(scale.y - 1.5, Math.min(scale.y + 1.5, y));
      assert.ok(Math.hypot(xNear - x, yNear - y) > job.cut / 2);
      for (const [xx, yy] of prev)
        assert.ok((xx - x) ** 2 + (yy - y) ** 2 >= (job.cut + job.gap) ** 2 - 1e-6);
      prev.push([x, y]);
    }
  }
}
test('5、3、1 三款，A4 保留十毫米，九枚不缩径', () => {
  const p = L.plan(sample, [5, 3, 1]);
  assert.deepEqual(
    [p.capacity, p.normal, p.grid, p.saved, p.total, p.pages.length],
    [9, 8, 6, 1, 9, 1],
  );
  assert.equal(p.cut, 70);
  assert.equal(p.kind, 'adjusted');
  assert.ok(!L.scalePosition(p.pages[0], p).outer);
  prove(p);
});
test('网格只排六个，末页不复制填满', () => {
  const p = L.plan({ ...sample, mode: 'grid' }, [5, 3, 1]);
  assert.deepEqual(
    p.pages.map((a) => a.length),
    [6, 3],
  );
  assert.deepEqual(
    p.pages[1].map((o) => o.design),
    [1, 1, 2],
  );
  assert.equal(p.saved, 0);
  prove(p);
});
test('小批不夸大节纸收益，能用网格时不降容量', () => {
  const p = L.plan(sample, [2]);
  assert.equal(p.saved, 0);
  const q = L.plan({ ...sample, edge: 5 }, [11]);
  assert.equal(q.capacity, 11);
  prove(q);
  const z = L.plan({ face: 75, cut: 86, edge: 8, gap: 2 }, [6]);
  assert.equal(z.kind, 'grid');
  assert.equal(z.saved, 0);
});
test('五个样例直径，边距 8 和 10，间隔 2', () => {
  const combos = [
    [25, 35, 42, 36],
    [32, 44, 25, 24],
    [44, 54, 16, 15],
    [58, 70, 9, 9],
    [75, 86, 6, 6],
  ];
  for (const [face, cut, a, b] of combos)
    for (const [edge, total] of [
      [8, a],
      [10, b],
    ]) {
      const p = L.plan({ face, cut, edge, gap: 2 }, [total]);
      assert.equal(p.capacity, total);
      prove(p);
    }
});
test('成品、裁切、边距、间距不静默修正', () => {
  for (const change of [
    { cut: 58 },
    { cut: 37 },
    { gap: 0 },
    { face: 0 },
    { face: '' },
    { face: NaN },
    { face: Infinity },
    { edge: '12a' },
    { cut: '1e2' },
    { edge: '5.05' },
    { cut: 110.1 },
    { gap: 12.1 },
    { edge: 4.9 },
    { edge: 30.1 },
    { mode: 'other' },
  ])
    assert.throws(() => L.plan({ ...sample, ...change }, [1]));
  const d = L.dimensions({ face: '44.5', cut: '54.1', edge: '5.0', gap: '.5' });
  assert.deepEqual(d, { face: 44.5, cut: 54.1, edge: 5, gap: 0.5 });
});
test('最多二十四款、每款一至九十九、合计不超二百四十', () => {
  for (const orders of [
    [1, 0],
    [-1],
    [1.2],
    ['x'],
    [''],
    [],
    [100],
    [99, 99, 43],
    Array(25).fill(1),
    ['1e1'],
  ])
    assert.throws(() => L.plan(sample, orders));
  prove(L.plan(sample, Array(24).fill(10)));
  assert.equal(L.plan(sample, [99, 99, 42]).total, 240);
});
test('极小、极大和小数毫米，所有位置符合尺寸和间隔', () => {
  for (const cut of [20, 22.6, 45, 69.9, 70, 84.2, 110])
    for (const edge of [5, 9.9, 14, 30])
      for (const gap of [0.5, 2, 5.5, 12])
        for (const mode of ['grid', 'auto']) {
          const p = L.plan({ face: 15, cut, edge, gap, mode }, [99, 99, 42]);
          assert.ok(p.auto >= p.normal && p.normal >= p.grid && p.saved >= 0);
          prove(p);
        }
});
test('二次检查拦截重叠和越过纸边的圆片', () => {
  for (const bad of [
    [],
    [{ x: 50, y: 43 }],
    [{ x: 105, y: 271 }],
    [
      { x: 50, y: 70 },
      { x: 121, y: 70 },
    ],
    [{ x: NaN, y: 1 }],
  ])
    assert.throws(() => L.inspect(bad, sample));
});
test('横图、竖图与 3 倍放大，始终在源图内', () => {
  assert.deepEqual(L.crop(1000, 600), { left: 200, top: 0, side: 600 });
  assert.deepEqual(L.crop(600, 1000, { x: 1, y: 1, zoom: 3 }), { left: 400, top: 800, side: 200 });
  for (const [w, h] of [
    [1, 1],
    [700, 400],
    [1000, 1001],
    [300, 1000],
  ])
    for (const x of [-1, 0, 0.7, 1])
      for (const z of [1, 1.12, 3]) {
        const f = L.crop(w, h, { x, y: -x, zoom: z });
        assert.ok(
          f.left >= 0 && f.top >= 0 && f.left + f.side <= w + 1e-8 && f.top + f.side <= h + 1e-8,
        );
      }
  for (const bad of [{ x: 2 }, { y: -1.1 }, { zoom: 0 }, { zoom: 3.1 }, { zoom: Infinity }])
    assert.throws(() => L.crop(100, 200, bad));
});
test('打印图按正方形采样，小图不放大，圈外先填白', () => {
  const calls = [];
  const context = new Proxy(
    {},
    {
      get:
        (_, s) =>
        (...args) =>
          calls.push([s, ...args]),
    },
  );
  const canvas = (width, height) => ({ width, height, getContext: () => context });
  const tile = A.tile({ width: 2400, height: 1800 }, {}, 70, canvas);
  assert.equal(tile.width, 993);
  assert.equal(tile.height, 993);
  assert.equal(calls[0][0], 'fillRect');
  assert.ok(calls.findIndex((r) => r[0] === 'clip') < calls.findIndex((r) => r[0] === 'drawImage'));
  assert.equal(A.tile({ width: 80, height: 60 }, { zoom: 3 }, 70, canvas).width, 20);
});
// 16 × 16 白色 JPEG，测试二进制 PDF 偏移量，不涉及外部素材。
const bytes = Buffer.from(
  '/9j/4AAQSkZJRgABAQAAAQABAAD/4gHYSUNDX1BST0ZJTEUAAQEAAAHIAAAAAAQwAABtbnRyUkdCIFhZWiAH4AABAAEAAAAAAABhY3NwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAA9tYAAQAAAADTLQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAlkZXNjAAAA8AAAACRyWFlaAAABFAAAABRnWFlaAAABKAAAABRiWFlaAAABPAAAABR3dHB0AAABUAAAABRyVFJDAAABZAAAAChnVFJDAAABZAAAAChiVFJDAAABZAAAAChjcHJ0AAABjAAAADxtbHVjAAAAAAAAAAEAAAAMZW5VUwAAAAgAAAAcAHMAUgBHAEJYWVogAAAAAAAAb6IAADj1AAADkFhZWiAAAAAAAABimQAAt4UAABjaWFlaIAAAAAAAACSgAAAPhAAAts9YWVogAAAAAAAA9tYAAQAAAADTLXBhcmEAAAAAAAQAAAACZmYAAPKnAAANWQAAE9AAAApbAAAAAAAAAABtbHVjAAAAAAAAAAEAAAAMZW5VUwAAACAAAAAcAEcAbwBvAGcAbABlACAASQBuAGMALgAgADIAMAAxADb/2wBDAAEBAQEBAQEBAQEBAQECAgMCAgICAgQDAwIDBQQFBQUEBAQFBgcGBQUHBgQEBgkGBwgICAgIBQYJCgkICgcICAj/2wBDAQEBAQICAgQCAgQIBQQFCAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAj/wAARCAAQABADASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAr/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFAEBAAAAAAAAAAAAAAAAAAAAAP/EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/AL+AAf/Z',
  'base64',
);
const tile = { size: 16, bytes };
async function file(plan, opts = {}) {
  const blob = PDF.create(
    plan,
    plan.counts.map(() => tile),
    opts,
  );
  assert.equal(blob.type, 'application/pdf');
  return Buffer.from(await blob.arrayBuffer()).toString('latin1');
}
test('图像头检查照片尺寸与错误格式', () => {
  assert.deepEqual(IO.dimensions(bytes), { w: 16, h: 16, ext: 'jpg' });
  for (const invalid of [
    Buffer.from('x'),
    Buffer.alloc(45),
    Buffer.from('<svg>plain text, not an image here</svg>'),
  ])
    assert.throws(() => IO.dimensions(invalid));
});
test('超大图、动画 PNG 和动画 WebP 拒绝导入', () => {
  const header = Buffer.alloc(64);
  header.set([137, 80, 78, 71, 13, 10, 26, 10]);
  header.writeUInt32BE(13, 8);
  header.write('IHDR', 12);
  header.writeUInt32BE(12001, 16);
  header.writeUInt32BE(100, 20);
  assert.throws(() => IO.dimensions(header), /12000/);
  header.writeUInt32BE(10000, 16);
  header.writeUInt32BE(5000, 20);
  assert.throws(() => IO.dimensions(header), /4000/);
  header.write('acTL', 37);
  assert.throws(() => IO.dimensions(header), /动图/);
  const web = Buffer.alloc(36);
  web.write('RIFF');
  web.write('WEBPVP8X', 8);
  web[20] = 2;
  assert.throws(() => IO.dimensions(web), /动图/);
});
test('PDF 的交叉引用、流长度与页面数有效', async () => {
  const p = L.plan(sample, [5, 6, 1]),
    s = await file(p);
  assert.ok(s.startsWith('%PDF-1.6') && s.endsWith('%%EOF\n'));
  const pos = Number(s.match(/startxref\n(\d+)/)[1]);
  assert.equal(s.slice(pos, pos + 4), 'xref');
  const lines = s.slice(pos).split('\n'),
    n = Number(lines[1].split(' ')[1]);
  assert.equal(n, 1 + [...s.matchAll(/^\d+ 0 obj$/gm)].length);
  for (let i = 1; i < n; i++) {
    const p = Number(lines[i + 2].slice(0, 10));
    assert.ok(s.startsWith(i + ' 0 obj\n', p));
  }
  for (const match of s.matchAll(/\/Length (\d+) >>\nstream\n/g))
    assert.ok(s.startsWith('\nendstream', match.index + match[0].length + Number(match[1])));
  assert.equal(s.match(/\/Type \/Page /g).length, 2);
  assert.ok(s.includes('/PrintScaling /None'));
  const [, width, height] = s.match(/\/MediaBox \[0 0 ([0-9.]+) ([0-9.]+)\]/);
  close((width * 25.4) / 72, 210);
  close((height * 25.4) / 72, 297);
});
test('每款只嵌入一次，顺序与页数一致，没有图稿名', async () => {
  const p = L.plan({ ...sample, mode: 'grid' }, [5, 3, 1]);
  const s = await file(p);
  assert.equal(s.match(/\/Subtype \/Image/g).length, 3);
  assert.deepEqual(
    Array.from(s.matchAll(/\/P(\d+) Do/g), (v) => Number(v[1])),
    [0, 0, 0, 0, 0, 1, 1, 1, 2],
  );
  assert.equal(s.match(/\(50 mm\)/g).length, 2);
  assert.ok(!s.includes('EXIF') && !s.includes('/URI') && !s.includes('/JavaScript'));
});
test('标尺与刀线可各自关闭，正面参考不进 PDF', async () => {
  const p = L.plan(sample, [2]);
  for (const cutLines of [false, true])
    for (const ruler of [false, true]) {
      const s = await file(p, { ruler, cutLines });
      assert.equal(s.includes('(50 mm)'), ruler);
      assert.equal(s.includes('] 0 d'), cutLines);
      assert.equal(s, await file(L.plan({ ...sample, face: 61 }, [2]), { ruler, cutLines }));
    }
});
test('拒绝过期排版、无效编码和缺少图稿', () => {
  const p = L.plan(sample, [5, 3, 1]);
  assert.throws(() => PDF.create(p, [tile, tile]));
  assert.throws(() => PDF.create(p, [tile, tile, { size: 1, bytes: Buffer.alloc(6) }]));
  p.pages[0][0].x += 20;
  assert.throws(() => PDF.create(p, [tile, tile, tile]));
});
