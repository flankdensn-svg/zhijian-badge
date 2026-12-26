// 只处理用户选择的本机文件。图像头检查沿用 MIT 许可的纸间画框与纸间分送。
(function (root) {
  'use strict';
  const limit = { file: 16 * 1024 ** 2, pixels: 40000000 };
  const types = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
  // Inspect dimensions before allocating a full-resolution raster. Reject animations.
  function dimensions(bytes) {
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength),
      n = bytes.length;
    const word = (p) => v.getUint16(p),
      u32 = (p) => v.getUint32(p),
      le = (p) => v.getUint32(p, true);
    const tag = (p) => String.fromCharCode(...bytes.subarray(p, p + 4));
    if (n < 24) throw Error('图片文件太短或已损坏');
    let w = 0,
      h = 0,
      ext;
    if (u32(0) === 0x89504e47 && u32(4) === 0x0d0a1a0a && tag(12) === 'IHDR') {
      ext = 'png';
      w = u32(16);
      h = u32(20);
      for (let p = 8; p + 8 <= n; p += u32(p) + 12) {
        if (tag(p + 4) === 'acTL') throw Error('请先将动图转为静态图片');
        if (tag(p + 4) === 'IDAT') break;
      }
    } else if (word(0) === 0xffd8) {
      ext = 'jpg';
      let p = 2;
      while (p + 9 < n && bytes[p] === 255) {
        while (p < n && bytes[p] === 255) p++;
        const m = bytes[p++];
        if (m === 0xda || m === 0xd9 || p + 7 > n) break;
        if ([192, 193, 194, 195, 197, 198, 199, 201, 202, 203, 205, 206, 207].includes(m)) {
          h = word(p + 3);
          w = word(p + 5);
          break;
        }
        const length = word(p);
        if (length < 2) break;
        p += length;
      }
    } else if (n >= 30 && tag(0) === 'RIFF' && tag(8) === 'WEBP') {
      ext = 'webp';
      if (tag(12) === 'VP8X') {
        if (bytes[20] & 2) throw Error('请先将动图转为静态图片');
        w = (le(24) & 0xffffff) + 1;
        h = bytes[27] + bytes[28] * 256 + bytes[29] * 65536 + 1;
      } else if (tag(12) === 'VP8 ') {
        w = v.getUint16(26, true) & 16383;
        h = v.getUint16(28, true) & 16383;
      } else if (tag(12) === 'VP8L') {
        w = (le(21) & 16383) + 1;
        h = ((le(21) >>> 14) & 16383) + 1;
      }
    } else throw Error('仅支持静态 JPG、PNG 和 WebP');
    if (!w || !h) throw Error('无法识别画面尺寸，请重新保存图片');
    if (w * h > limit.pixels || Math.max(w, h) > 12000)
      throw Error('超过 4000 万像素或单边超过 12000，请先缩小');
    return { w, h, ext };
  }
  function surface(w, h) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    if (!canvas.getContext('2d')) throw Error('画布内存不足，请缩小图片');
    return canvas;
  }
  async function decode(file) {
    const url = URL.createObjectURL(file),
      image = new Image();
    try {
      image.src = url;
      await image.decode();
      if (!image.naturalWidth || !image.naturalHeight) throw Error();
      return image;
    } catch {
      throw Error('浏览器无法解码，请检查文件或转换为 JPG');
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  async function prepare(file, edge = 920) {
    if (!file.size) throw Error('空文件');
    if (file.size > limit.file) throw Error('单张不能超过 16 MiB');
    const bytes = new Uint8Array(await file.arrayBuffer());
    const { ext } = dimensions(bytes);
    const blob = file.slice(0, file.size, types[ext]);
    const image = await decode(blob),
      w = image.naturalWidth,
      h = image.naturalHeight;
    if (w * h > limit.pixels || Math.max(w, h) > 12000) throw Error('解码后尺寸过大');
    const ratio = Math.min(1, edge / Math.max(w, h));
    const small = surface(Math.max(1, Math.round(w * ratio)), Math.max(1, Math.round(h * ratio)));
    small.getContext('2d').drawImage(image, 0, 0, small.width, small.height);
    image.removeAttribute('src');
    return { name: file.name, blob, w, h, preview: small };
  }
  function encode(c, ext, q = 0.94) {
    return new Promise((resolve, reject) =>
      c.toBlob(
        (b) => {
          if (!b || b.type !== types[ext])
            reject(Error('浏览器无法生成这种格式，请换用其他浏览器'));
          else resolve(b);
        },
        types[ext],
        q,
      ),
    );
  }
  function save(blob, name) {
    const link = document.createElement('a');
    link.download = name;
    link.href = URL.createObjectURL(blob);
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  }
  const api = { dimensions, surface, prepare, decode, encode, save };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BadgeIO = api;
})(globalThis);
