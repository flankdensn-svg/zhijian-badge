// A4、RGB、没有外部依赖。每款只写入一个已裁切的 JPEG 对象，重复份数复用对象。
(function (root, make) {
  const common = typeof module === 'object' && module.exports;
  const api = make(common ? require('./layout.js') : root.BadgeLayout);
  if (common) module.exports = api;
  else root.BadgePDF = api;
})(typeof window === 'object' ? window : this, function (L) {
  'use strict';
  const encoder = new TextEncoder();
  const pt = 72 / 25.4;
  const fmt = (n) => String(Number(n.toFixed(6)));
  const mm = (n) => fmt(n * pt);
  const pair = (x, y) => mm(x) + ' ' + mm(y);
  function circle(x, y, r) {
    // 8 段三次曲线，半径在轴线处精确落点。与切线共用路径。
    const step = Math.PI / 4,
      k = (4 / 3) * Math.tan(step / 4) * r,
      cmd = [pair(x + r, y) + ' m'];
    for (let i = 0; i < 8; i++) {
      const a = i * step,
        b = (i + 1) * step;
      const x1 = x + r * Math.cos(a),
        y1 = y + r * Math.sin(a);
      const x2 = x + r * Math.cos(b),
        y2 = y + r * Math.sin(b);
      cmd.push(
        pair(x1 - k * Math.sin(a), y1 + k * Math.cos(a)) +
          ' ' +
          pair(x2 + k * Math.sin(b), y2 - k * Math.cos(b)) +
          ' ' +
          pair(x2, y2) +
          ' c',
      );
    }
    return cmd.join('\n') + '\nh';
  }
  function calibration(page, plan) {
    const at = L.scalePosition(page, plan),
      x = at.x,
      y = L.paper.height - at.y;
    return [
      'q 0 G 0 g ' + mm(0.16) + ' w 0 J',
      pair(x, y) + ' m ' + pair(x + 50, y) + ' l',
      pair(x, y - 0.85) + ' m ' + pair(x, y + 0.85) + ' l',
      pair(x + 50, y - 0.85) + ' m ' + pair(x + 50, y + 0.85) + ' l S',
      'BT /H 6 Tf ' + pair(x + 53, y - 0.7) + ' Td (50 mm) Tj ET',
      'Q',
    ].join('\n');
  }
  function draw(plan, page, options) {
    const lines = [],
      d = plan.cut,
      r = d / 2;
    L.inspect(page, plan);
    for (const item of page) {
      const x = item.x,
        y = L.paper.height - item.y;
      const ring = circle(x, y, r);
      lines.push(
        'q',
        ring + ' W n',
        mm(d) + ' 0 0 ' + mm(d) + ' ' + pair(x - r, y - r) + ' cm',
        '/P' + item.design + ' Do',
        'Q',
      );
      if (options.cutLines !== false) {
        lines.push(
          'q 1 G ' + mm(0.16) + ' w',
          ring + ' S',
          '0.16 G [' + pair(1.2, 0.65) + '] 0 d ' + mm(0.12) + ' w',
          ring + ' S',
          'Q',
        );
      }
    }
    if (options.ruler !== false) lines.push(calibration(page, plan));
    return lines.join('\n') + '\n';
  }
  function create(plan, tiles, options = {}) {
    if (!tiles.length || tiles.length !== plan.counts.length) throw new Error('图稿尚未准备好');
    // 序号、数量和坐标只能来自经过校验的排版计划。
    const checked = L.plan(plan, plan.counts);
    if (JSON.stringify(checked.pages) !== JSON.stringify(plan.pages))
      throw new Error('版面已变化，请重新核对');
    const objects = [null],
      offsets = [0],
      chunks = [];
    let length = 0;
    function object(parts) {
      objects.push(parts);
      return objects.length - 1;
    }
    function stream(properties, bytes) {
      return object([
        '<< ' + properties + ' /Length ' + bytes.length + ' >>\nstream\n',
        bytes,
        '\nendstream',
      ]);
    }
    const catalog = object([
      '<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /PrintScaling /None >> >>',
    ]);
    const tree = object([]);
    const images = tiles.map((t) => {
      const { size, bytes } = t;
      if (
        !Number.isInteger(size) ||
        size < 1 ||
        size > 2000 ||
        !(bytes instanceof Uint8Array) ||
        bytes.length < 4 ||
        bytes.length > 8 * 1024 * 1024 ||
        bytes[0] !== 255 ||
        bytes[1] !== 216 ||
        bytes.at(-2) !== 255 ||
        bytes.at(-1) !== 217
      )
        throw new Error('图稿转成打印图片失败');
      return stream(
        '/Type /XObject /Subtype /Image /ColorSpace /DeviceRGB /BitsPerComponent 8 /Width ' +
          size +
          ' /Height ' +
          size +
          ' /Filter /DCTDecode',
        bytes,
      );
    });
    const font =
      options.ruler === false
        ? null
        : object(['<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>']);
    const kids = checked.pages.map((page) => {
      const used = [...new Set(page.map((t) => t.design))];
      const resources = used.map((i) => '/P' + i + ' ' + images[i] + ' 0 R').join(' ');
      const content = stream('', encoder.encode(draw(checked, page, options)));
      return object([
        '<< /Type /Page /Parent ' +
          tree +
          ' 0 R /MediaBox [0 0 ' +
          pair(L.paper.width, L.paper.height) +
          '] /Resources << /XObject << ' +
          resources +
          ' >> ' +
          (font ? '/Font << /H ' + font + ' 0 R >>' : '') +
          ' >> /Contents ' +
          content +
          ' 0 R >>',
      ]);
    });
    objects[tree] = [
      '<< /Type /Pages /Count ' +
        kids.length +
        ' /Kids [' +
        kids.map((i) => i + ' 0 R').join(' ') +
        '] >>',
    ];
    function write(v) {
      const b = typeof v === 'string' ? encoder.encode(v) : v;
      length += b.length;
      chunks.push(b);
    }
    write('%PDF-1.6\n%');
    write(new Uint8Array([225, 227, 207, 211, 10]));
    for (let i = 1; i < objects.length; i++) {
      offsets[i] = length;
      write(i + ' 0 obj\n');
      for (const data of objects[i]) write(data);
      write('\nendobj\n');
    }
    const start = length;
    write('xref\n0 ' + objects.length + '\n0000000000 65535 f \n');
    offsets.slice(1).forEach((n) => write(String(n).padStart(10, '0') + ' 00000 n \n'));
    write(
      'trailer\n<< /Size ' +
        objects.length +
        ' /Root ' +
        catalog +
        ' 0 R >>\nstartxref\n' +
        start +
        '\n%%EOF\n',
    );
    return new Blob(chunks, { type: 'application/pdf' });
  }
  return { create };
});
