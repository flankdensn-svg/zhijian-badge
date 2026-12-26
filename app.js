(function () {
  'use strict';
  const L = window.BadgeLayout,
    A = window.BadgeArt,
    IO = window.BadgeIO,
    P = window.BadgePDF;
  const $ = (id) => document.getElementById(id);
  const specs = Object.keys(L.sizes);
  let items = [],
    demo = false,
    busy = false,
    layout = null,
    mode = 'auto',
    page = 0;
  let editor = null,
    drag = null,
    importFailed = false;
  const pct = (x) => Math.max(-100, Math.min(100, Math.round(x)));
  const view = () => ({ x: 0, y: 0, zoom: 1 });
  const copyNo = (i) => String(i + 1).padStart(2, '0');
  const density = (item, frame, d) => ((Math.min(item.w, item.h) / frame.zoom) * 25.4) / d;
  function feedback(id, msg = '', kind = 'ok') {
    $(id).textContent = msg;
    $(id).dataset.type = kind;
  }
  function hint(reading, num) {
    const n = Math.floor(reading);
    return n >= 300
      ? '约 ' + n + ' PPI，输出上限约 360 PPI'
      : (num ? '第 ' + num + ' 款' : '当前构图') +
          '约 ' +
          n +
          ' PPI，低于 300，建议减少放大或用更清晰的图，再试印。';
  }
  function read() {
    const values = { mode };
    for (const k of specs) values[k] = $(k).value;
    return L.dimensions(values);
  }
  function cover(ctx, row, x, y, r) {
    const d = ctx.canvas.width;
    ctx.clearRect(0, 0, d, d);
    A.paint(ctx, row.preview, row.frame, x, y, r);
  }
  function face(ctx, x, y, d, shadow = false) {
    const inside = (d * layout.face) / layout.cut / 2;
    ctx.save();
    if (shadow) {
      ctx.beginPath();
      ctx.arc(x, y, d / 2, 0, Math.PI * 2);
      ctx.moveTo(x + inside, y);
      ctx.arc(x, y, inside, 0, Math.PI * 2);
      ctx.fillStyle = '#102f3975';
      ctx.fill('evenodd');
    }
    ctx.beginPath();
    ctx.arc(x, y, inside, 0, Math.PI * 2);
    const thick = shadow ? 3 : 0.32;
    ctx.lineWidth = thick * 1.5;
    ctx.strokeStyle = 'rgba(12,39,34,.69)';
    ctx.stroke();
    ctx.lineWidth = thick;
    ctx.setLineDash([thick * 5, thick * 3]);
    ctx.strokeStyle = 'white';
    ctx.stroke();
    ctx.restore();
  }
  function preview() {
    const cv = $('preview'),
      ctx = cv.getContext('2d');
    const positions = layout.pages[page];
    ctx.save();
    ctx.scale(cv.width / 210, cv.height / 297);
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, 210, 297);
    ctx.imageSmoothingQuality = 'high';
    for (const { x, y, design } of positions) {
      const row = items[design],
        d = layout.cut;
      A.paint(ctx, row.preview, row.frame, x, y, d);
      if ($('cutLines').checked) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, d / 2, 0, 2 * Math.PI);
        ctx.lineWidth = 0.16;
        ctx.strokeStyle = '#fff';
        ctx.stroke();
        ctx.lineWidth = 0.12;
        ctx.strokeStyle = '#292929';
        ctx.setLineDash([1.2, 0.65]);
        ctx.stroke();
        ctx.restore();
      }
      if ($('showFace').checked) face(ctx, x, y, d);
    }
    if ($('ruler').checked) {
      const at = L.scalePosition(positions, layout),
        y = at.y;
      ctx.strokeStyle = '#1b1b1b';
      ctx.lineWidth = 0.16;
      ctx.beginPath();
      ctx.moveTo(at.x, y);
      ctx.lineTo(at.x + 50, y);
      for (const x of [at.x, at.x + 50]) {
        ctx.moveTo(x, y - 0.85);
        ctx.lineTo(x, y + 0.85);
      }
      ctx.stroke();
      ctx.font = '2.12px Arial';
      ctx.fillStyle = '#111';
      ctx.fillText('50 mm', at.x + 53, y + 0.7);
    }
    ctx.restore();
    $('pageLabel').textContent = page + 1 + ' / ' + layout.pages.length;
    $('pageTotal').textContent = '本页 ' + positions.length + ' 枚';
    $('guideHint').textContent = $('showFace').checked
      ? '内圈只供构图参考，不会打印'
      : '点击纸上的图案可以单独调整构图';
    $('prev').disabled = page === 0 || busy;
    $('next').disabled = page + 1 >= layout.pages.length || busy;
  }
  function update(resetPage = false) {
    if (resetPage) page = 0;
    feedback('error');
    feedback('result');
    feedback('quality');
    $('exampleTag').hidden = !demo;
    $('summary').textContent = '共 ' + items.length + ' 款';
    $('restore').hidden = items.length !== 0;
    $('clearBtn').hidden = items.length === 0;
    $('importCaption').textContent = demo ? '换成我的图片' : items.length ? '添加图片' : '导入图片';
    $('artNote').textContent = demo
      ? '已放入 3 款示例，首次导入会全部替换。'
      : items.length
        ? '点击缩略图调整构图。再导入会追加，每次导入都会增加新条目。'
        : '先导入图片，或用示例试排一张。';
    $('auto').setAttribute('aria-pressed', String(mode === 'auto'));
    $('matrix').setAttribute('aria-pressed', String(mode === 'grid'));
    $('sizeNote').textContent = '成品和裁切请按模具与刀具说明填写';
    $('guideHint').textContent = '';
    document
      .querySelectorAll('input[aria-invalid]')
      .forEach((e) => e.removeAttribute('aria-invalid'));
    layout = null;
    try {
      const d = read();
      $('sizeNote').textContent =
        '单边包边 ' + Number(((d.cut - d.face) / 2).toFixed(2)) + ' mm，请核对模具和裁刀';
      if (items.length)
        layout = L.plan(
          { ...d, mode },
          items.map((it) => it.count),
        );
    } catch (e) {
      feedback('error', e.message);
      for (const k of specs)
        if (!$(k).value || !$(k).validity.valid) $(k).setAttribute('aria-invalid', 'true');
      if (Number($('face').value) >= Number($('cut').value))
        $('cut').setAttribute('aria-invalid', 'true');
      items.forEach((it) => {
        if (
          !/^\d+$/.test(String(it.count)) ||
          Number(it.count) < 1 ||
          Number(it.count) > L.limits.copies
        )
          it.input.setAttribute('aria-invalid', 'true');
      });
    }
    $('download').disabled = !layout || busy || importFailed;
    $('keep').hidden = !items.length || !importFailed;
    if (importFailed && items.length)
      feedback('error', '导入失败，请重新选图或确认继续使用原有图稿。');
    $('scaleNote').hidden =
      !layout ||
      !$('ruler').checked ||
      !layout.pages.some((pg) => L.scalePosition(pg, layout).outer);
    $('large').disabled = !layout || busy;
    $('preview').hidden = !layout;
    $('blank').hidden = !!layout;
    document.querySelector('.report').hidden = !layout;
    document.querySelector('.pager').hidden = !layout;
    for (const e of document.querySelectorAll('.edit,.thumb')) e.disabled = !layout || busy;
    if (!layout) {
      $('blank').textContent = $('error').textContent || '导入图片后可预览版面';
      $('totalLabel').textContent = items.length ? '检查数值' : '等待图稿';
      $('pageCount').textContent = '—';
      return;
    }
    page = Math.min(page, layout.pages.length - 1);
    const { capacity, total, grid, auto, pages, saved } = layout;
    $('summary').textContent = '共 ' + items.length + ' 款 · ' + total + ' 枚';
    $('totalLabel').textContent = '合计 ' + total + ' 枚';
    $('pageCount').textContent = pages.length + ' 张 A4';
    $('cap').textContent = '每页可排 ' + capacity + ' 枚';
    const alt = pages.length - Math.ceil(total / auto);
    $('compare').textContent =
      mode === 'auto'
        ? auto === grid
          ? '网格已足够，保留整齐行列'
          : saved
            ? '网格每页 ' + grid + ' 枚，这一批少用 ' + saved + ' 张纸'
            : '网格每页 ' + grid + ' 枚，这一批用纸相同'
        : alt
          ? '改用紧凑可少用 ' + alt + ' 张纸'
          : '紧凑每页 ' + auto + ' 枚，这一批用纸相同';
    const ppis = items.map((it) => density(it, it.frame, layout.cut));
    const low = Math.min(...ppis);
    if (low < 300) feedback('quality', hint(low, ppis.indexOf(low) + 1));
    preview();
  }
  function countChange(i, v, typed) {
    const row = items[i];
    row.count = v;
    if (!typed) row.input.value = v;
    row.plus.disabled = Number(v) >= L.limits.copies;
    row.minus.disabled = Number(v) <= 1 && String(v) === '1';
    update();
  }
  function renderList(jump = false) {
    const list = $('artList'),
      old = list.scrollTop;
    list.replaceChildren();
    items.forEach((row, i) => {
      const node = $('artRow').content.firstElementChild.cloneNode(true);
      const q = (s) => node.querySelector('.' + s);
      const name = '第 ' + (i + 1) + ' 款 ' + row.name;
      q('name').textContent = row.name;
      q('name').title = name;
      row.thumb = q('thumb').querySelector('canvas');
      cover(row.thumb.getContext('2d'), row, 84, 84, 168);
      for (const [c, title] of [
        ['edit', '调整构图'],
        ['thumb', '查看图稿'],
        ['less', '减少'],
        ['more', '增加'],
        ['remove', '移除'],
      ])
        q(c).setAttribute('aria-label', title + ' · ' + name);
      q('edit').onclick = q('thumb').onclick = () => showCrop(i);
      q('remove').onclick = () => {
        if (busy) return;
        const [removed] = items.splice(i, 1);
        release(removed);
        if (!items.length) {
          demo = false;
          importFailed = false;
        }
        feedback('importMessage');
        renderList();
      };
      row.input = q('copies');
      row.input.value = String(row.count);
      row.input.setAttribute('aria-label', name + ' 的份数');
      row.input.oninput = () => countChange(i, row.input.value, true);
      row.minus = q('less');
      row.plus = q('more');
      function shift(by) {
        let n = Number(row.count);
        if (!Number.isSafeInteger(n) || n < 1 || n > 99) n = by > 0 ? 0 : 2;
        countChange(i, Math.max(1, Math.min(99, n + by)), false);
      }
      row.minus.disabled = Number(row.count) === 1;
      row.plus.disabled = Number(row.count) >= 99;
      row.minus.onclick = () => shift(-1);
      row.plus.onclick = () => shift(1);
      row.input.onkeydown = (e) => {
        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
          e.preventDefault();
          shift(e.key === 'ArrowUp' ? 1 : -1);
        }
      };
      list.append(node);
    });
    list.scrollTop = jump ? list.scrollHeight : old;
    update();
  }
  function release(it) {
    it.preview.width = it.preview.height = 1;
  }
  function samples() {
    if (items.length || busy) return;
    demo = true;
    importFailed = false;
    items = A.names.map((name, i) => {
      const preview = A.sample(i, IO.surface);
      return {
        name,
        w: preview.width,
        h: preview.height,
        preview,
        count: [5, 3, 1][i],
        frame: view(),
      };
    });
    for (const [k, v] of Object.entries({ face: 58, cut: 70, edge: 10, gap: 2 }))
      $(k).value = String(v);
    mode = 'auto';
    page = 0;
    $('cutLines').checked = $('ruler').checked = true;
    $('showFace').checked = false;
    feedback('importMessage');
    renderList();
  }
  function busyState(value) {
    busy = value;
    for (const node of document.querySelectorAll('#artPanel,#measure,.bench')) node.inert = value;
    $('download').disabled = busy || !layout || importFailed;
    $('downloadLabel').textContent = value ? '处理中…' : '下载 A4 PDF';
  }
  async function importBatch(files) {
    if (busy || !files.length || document.querySelector('dialog[open]')) return;
    const old = demo ? 0 : items.length;
    if (old + files.length > L.limits.designs) {
      importFailed = true;
      feedback('importMessage', '一次最多 24 款，这一批没有导入。', 'error');
      update();
      return;
    }
    busyState(true);
    feedback('result');
    const added = [];
    try {
      for (const file of files) {
        feedback('importMessage', '检查图稿 ' + (added.length + 1) + ' / ' + files.length);
        const result = await IO.prepare(file);
        added.push({ ...result, count: 1, frame: view() });
      }
      if (demo) {
        items.forEach(release);
        items = [];
      }
      demo = false;
      importFailed = false;
      items.push(...added);
      page = 0;
      busyState(false);
      renderList(true);
      if (layout && old > 0) {
        page = layout.pages.findIndex((list) => list.some((p) => p.design >= old));
        preview();
      }
      feedback('importMessage', '本次导入 ' + added.length + ' 款图稿。');
    } catch (e) {
      importFailed = true;
      update();
      added.filter((r) => !items.includes(r)).forEach(release);
      feedback(
        'importMessage',
        '第 ' + (added.length + 1) + ' 张未能导入，' + e.message + '。本批未添加，原有图稿保留。',
        'error',
      );
    } finally {
      busyState(false);
    }
  }
  function refreshCrop() {
    const v = editor.frame,
      row = items[editor.i];
    const cv = $('cropView'),
      ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, cv.width, cv.height);
    A.paint(ctx, row.preview, v, 384, 384, 768);
    face(ctx, 384, 384, 768, true);
    $('zoom').value = Math.round(100 * v.zoom);
    $('zoomValue').textContent = $('zoom').value + '%';
    const crop = L.crop(row.w, row.h, v);
    for (const [id, side, axis] of [
      ['cx', row.w, 'x'],
      ['cy', row.h, 'y'],
    ]) {
      $(id).disabled = crop.side >= side;
      $(id).value = -Math.round(v[axis] * 100);
    }
    $('cropQuality').textContent = hint(density(row, v, layout.cut));
    $('cropInfo').textContent = '虚线内是 ' + layout.face + ' mm 正面，暗部用于包边。可拖动图片。';
  }
  function showCrop(i) {
    if (!layout || busy) return;
    editor = { i, frame: { ...items[i].frame } };
    $('cropTitle').textContent = '调整第 ' + (i + 1) + ' 款构图';
    refreshCrop();
    $('cropDialog').showModal();
  }
  for (const [id, name] of [
    ['cx', 'x'],
    ['cy', 'y'],
    ['zoom', 'zoom'],
  ])
    $(id).oninput = () => {
      editor.frame[name] = $(id).value / (id === 'zoom' ? 100 : -100);
      refreshCrop();
    };
  $('center').onclick = () => {
    editor.frame = view();
    refreshCrop();
  };
  $('closeCrop').onclick = () => $('cropDialog').close();
  $('cropDialog').onclose = () => {
    drag = null;
    editor = null;
  };
  $('applyCrop').onclick = () => {
    const row = items[editor.i];
    row.frame = { ...editor.frame };
    cover(row.thumb.getContext('2d'), row, 84, 84, 168);
    $('cropDialog').close();
    update();
  };
  const area = $('cropView');
  area.onpointerdown = (e) => {
    if (!editor || drag || e.button !== 0) return;
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId, frame: { ...editor.frame } };
    area.setPointerCapture(e.pointerId);
  };
  area.onpointermove = (e) => {
    if (!drag || drag.id !== e.pointerId || !editor) return;
    const item = items[editor.i],
      src = L.crop(item.w, item.h, drag.frame),
      k = src.side / area.getBoundingClientRect().width;
    const move = (delta, w, start) =>
      w <= src.side ? 0 : pct((start - (2 * delta * k) / (w - src.side)) * 100) / 100;
    editor.frame.x = move(e.clientX - drag.x, item.w, drag.frame.x);
    editor.frame.y = move(e.clientY - drag.y, item.h, drag.frame.y);
    refreshCrop();
  };
  area.onlostpointercapture =
    area.onpointercancel =
    area.onpointerup =
      () => {
        drag = null;
      };
  $('preview').onclick = (e) => {
    if (!layout || busy) return;
    const r = $('preview').getBoundingClientRect(),
      x = ((e.clientX - r.left) * 210) / r.width,
      y = ((e.clientY - r.top) * 297) / r.height;
    const hit = layout.pages[page].find((o) => Math.hypot(o.x - x, o.y - y) <= layout.cut / 2);
    if (hit) showCrop(hit.design);
  };
  $('large').onclick = () => {
    if (!layout) return;
    $('magnified').getContext('2d').drawImage($('preview'), 0, 0);
    $('largeTitle').textContent = '第 ' + (page + 1) + ' 页 · ' + layout.pages[page].length + ' 枚';
    const counts = items.map(() => 0);
    for (const p of layout.pages[page]) counts[p.design]++;
    $('proofNames').textContent = counts
      .map((n, i) => (n ? copyNo(i) + ' ' + items[i].name + ' × ' + n : ''))
      .filter(Boolean)
      .join('　');
    $('zoomDialog').showModal();
    $('magnified').parentElement.scrollTop = 0;
    $('magnified').parentElement.scrollLeft = 0;
  };
  $('closeLarge').onclick = () => $('zoomDialog').close();
  $('prev').onclick = () => {
    if (layout && page > 0) {
      page--;
      preview();
    }
  };
  $('next').onclick = () => {
    if (layout && page + 1 < layout.pages.length) {
      page++;
      preview();
    }
  };
  $('helpBtn').onclick = () => $('helpDialog').showModal();
  $('closeHelp').onclick = $('understood').onclick = () => $('helpDialog').close();
  $('restore').onclick = samples;
  $('clearBtn').onclick = () => {
    if (!busy) $('resetDialog').showModal();
  };
  $('cancelReset').onclick = () => $('resetDialog').close();
  $('confirmReset').onclick = () => {
    items.forEach(release);
    items = [];
    page = 0;
    demo = false;
    importFailed = false;
    feedback('importMessage');
    renderList();
    $('resetDialog').close();
  };
  $('keep').onclick = () => {
    if (!busy) {
      importFailed = false;
      feedback('importMessage', '已确认使用原有图稿。');
      update();
    }
  };
  $('choose').onclick = () => {
    if (!busy) $('picker').click();
  };
  $('picker').onchange = (e) => {
    const files = Array.from(e.target.files);
    e.target.value = '';
    importBatch(files);
  };
  window.addEventListener('dragover', (e) => {
    e.preventDefault();
    if (Array.from(e.dataTransfer.types).includes('Files') && !busy)
      document.body.classList.add('drag');
  });
  window.addEventListener('dragleave', (e) => {
    if (!e.relatedTarget) document.body.classList.remove('drag');
  });
  window.addEventListener('drop', (e) => {
    e.preventDefault();
    document.body.classList.remove('drag');
    importBatch(Array.from(e.dataTransfer.files));
  });
  for (const k of specs) $(k).oninput = () => update();
  for (const k of ['cutLines', 'ruler', 'showFace']) $(k).onchange = () => update();
  $('matrix').onclick = () => {
    mode = 'grid';
    update(true);
  };
  $('auto').onclick = () => {
    mode = 'auto';
    update(true);
  };
  async function imageTile(it, d) {
    const image = it.blob ? await IO.decode(it.blob) : it.preview;
    let tile;
    try {
      if (image.width !== it.w || image.height !== it.h)
        throw new Error('图稿尺寸变化，请重新导入');
      tile = A.tile(image, it.frame, d, IO.surface);
      const blob = await IO.encode(tile, 'jpg', 0.97);
      return { bytes: new Uint8Array(await blob.arrayBuffer()), size: tile.width };
    } finally {
      if (it.blob) image.removeAttribute('src');
      if (tile) tile.width = tile.height = 1;
    }
  }
  async function exportPdf() {
    if (busy || !layout || importFailed) return;
    update();
    if (!layout) return;
    const plan = layout,
      options = { ruler: $('ruler').checked, cutLines: $('cutLines').checked };
    busyState(true);
    try {
      const tiles = [];
      for (const it of items) {
        $('downloadLabel').textContent = '处理图稿 ' + (tiles.length + 1) + ' / ' + items.length;
        tiles.push(await imageTile(it, plan.cut));
      }
      const blob = P.create(plan, tiles, options);
      IO.save(blob, '圆章-' + plan.cut + 'mm-' + plan.total + '枚-' + plan.pages.length + '页.pdf');
      feedback(
        'result',
        options.ruler
          ? '已请求下载。请先按 100% 试印，量两端刻线应为 50 mm。'
          : '已请求下载。打印请选择实际大小，先试印核对尺寸。',
      );
    } catch (e) {
      feedback('result', '没有生成 PDF。' + e.message, 'error');
    } finally {
      busyState(false);
    }
  }
  $('download').onclick = exportPdf;
  samples();
})();
