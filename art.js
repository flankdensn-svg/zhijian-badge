// 三张内置画稿都由下列几何图形现场绘制。
(function (root, make) {
  const common = typeof module === 'object' && module.exports;
  const api = make(common ? require('./layout.js') : root.BadgeLayout);
  if (common) module.exports = api;
  else root.BadgeArt = api;
})(typeof window === 'object' ? window : this, function (L) {
  'use strict';
  const names = ['山间电车', '海风灯塔', '星夜露营'];
  const tau = 2 * Math.PI;
  function sample(i, createCanvas, size = 1180) {
    if (!Number.isInteger(i) || !names[i]) throw new RangeError('无此示例');
    const cv = createCanvas(size, size),
      c = cv.getContext('2d');
    c.scale(size / 800, size / 800);
    const ivory = '#fff1c8',
      ink = '#183d40',
      red = '#df4d2b',
      yellow = '#ffc047';
    c.lineJoin = 'round';
    c.lineCap = 'round';
    function box(x, y, w, h, color, r = 0) {
      if (!r) {
        c.fillStyle = color;
        c.fillRect(x, y, w, h);
        return;
      }
      c.beginPath();
      c.roundRect(x, y, w, h, r);
      c.fillStyle = color;
      c.fill();
    }
    function circle(x, y, r, color) {
      c.beginPath();
      c.arc(x, y, r, 0, tau);
      c.fillStyle = color;
      c.fill();
    }
    function shape(color, ...a) {
      c.beginPath();
      c.moveTo(a[0], a[1]);
      for (let z = 2; z < a.length; z += 2) c.lineTo(a[z], a[z + 1]);
      c.closePath();
      c.fillStyle = color;
      c.fill();
    }
    function stroke(color, w, ...a) {
      c.beginPath();
      c.moveTo(a[0], a[1]);
      for (let z = 2; z < a.length; z += 2) c.lineTo(a[z], a[z + 1]);
      c.lineWidth = w;
      c.strokeStyle = color;
      c.stroke();
    }
    function hill(color, y, x, h) {
      c.beginPath();
      c.moveTo(-10, 800);
      c.lineTo(-10, y);
      c.quadraticCurveTo(x, h, 810, y + 30);
      c.lineTo(810, 800);
      c.fillStyle = color;
      c.fill();
    }
    function pine(x, y, s, col) {
      c.save();
      c.translate(x, y);
      c.scale(s, s);
      box(-4, -19, 8, 25, col);
      shape(
        col,
        0,
        -152,
        32,
        -89,
        18,
        -89,
        44,
        -42,
        30,
        -45,
        55,
        -5,
        -55,
        -5,
        -30,
        -45,
        -44,
        -42,
        -18,
        -89,
        -32,
        -89,
      );
      c.restore();
    }
    function cloud(x, y, s, color = ivory) {
      c.save();
      c.translate(x, y);
      c.scale(s, s);
      box(-61, -10, 133, 18, color, 9);
      circle(-27, -12, 20, color);
      circle(3, -25, 29, color);
      circle(33, -11, 17, color);
      c.restore();
    }
    function bird(x, y, s, col = ink) {
      c.beginPath();
      c.moveTo(x - s, y);
      c.quadraticCurveTo(x - 5, y, x, y + s * 0.4);
      c.quadraticCurveTo(x + s * 0.25, y - s * 0.25, x + s, y - s * 0.16);
      c.lineWidth = 4;
      c.strokeStyle = col;
      c.stroke();
    }
    function star(x, y, r, col = ivory) {
      const v = [];
      for (let k = 0; k < 8; k++) {
        const a = (k * tau) / 8,
          m = k % 2 ? r * 0.25 : r;
        v.push(x + m * Math.cos(a), y + m * Math.sin(a));
      }
      shape(col, ...v);
    }
    if (i === 0) {
      box(0, 0, 800, 800, '#ffd89c');
      circle(322, 211, 110, '#f59347');
      cloud(207, 244, 1.2);
      cloud(511, 160, 0.8);
      cloud(670, 282, 1.35);
      shape(
        '#91bd9f',
        0,
        313,
        153,
        215,
        270,
        343,
        465,
        253,
        575,
        331,
        691,
        205,
        800,
        260,
        800,
        650,
        0,
        650,
      );
      shape('#4c9175', 0, 300, 150, 359, 338, 503, 555, 365, 710, 333, 800, 244, 800, 648, 0, 648);
      hill('#2d725d', 375, 462, 656);
      for (let k = 0; k < 12; k++)
        pine(9 + k * 80, 571 + 8 * (k % 3), 0.8 + ((k * 5) % 9) / 7, k % 2 ? '#1d5950' : '#357658');
      hill('#7f9c51', 566, 400, 533);
      shape(ink, 290, 579, 503, 579, 680, 800, 105, 800);
      for (let z = 0; z < 4; z++)
        stroke('#7e7155', 15 + z, 235 - z * 28, 630 + z * 44, 560 + z * 28, 630 + z * 44);
      stroke('#efd59b', 14, 325, 589, 197, 800);
      stroke('#efd59b', 14, 473, 589, 600, 800);
      for (const x of [167, 652]) {
        stroke(ink, 11, x, 558, x, 263);
        stroke(ink, 8, x - 41, 284, x + 41, 284);
      }
      stroke(ink, 4, 0, 243, 167, 280, 398, 292, 652, 280, 800, 243);
      stroke(ink, 9, 328, 326, 401, 255, 468, 326);
      stroke(ink, 6, 354, 254, 450, 254);
      box(262, 532, 276, 83, ink, 22);
      box(288, 576, 224, 20, '#527273', 7);
      box(232, 302, 336, 278, ink, 52);
      box(241, 311, 318, 260, '#ea5f2a', 47);
      box(241, 338, 318, 147, ivory, 25);
      box(250, 365, 300, 94, ink, 14);
      for (const x of [259, 406]) {
        box(x, 374, 135, 76, '#609e9e', 9);
        shape('#88c1ae', x + 14, 448, x + 73, 376, x + 115, 376, x + 56, 448);
      }
      box(336, 322, 128, 33, ink, 7);
      box(348, 332, 52, 11, ivory, 3);
      box(408, 332, 32, 11, yellow, 3);
      box(340, 492, 120, 55, red, 9);
      for (const y of [500, 514, 528]) box(351, y, 97, 5, '#823825', 2);
      for (const x of [285, 515]) {
        circle(x, 518, 26, '#a43820');
        circle(x, 518, 21, ivory);
        circle(x, 518, 14, yellow);
      }
      box(281, 559, 238, 10, '#ffd17e', 5);
      for (const x of [110, 173, 615, 656]) {
        circle(x, 619 - (x % 49), 12, yellow);
        circle(x + 17, 642 - (x % 49), 8, ivory);
      }
      bird(451, 219, 20);
      bird(487, 201, 13);
    } else if (i === 1) {
      box(0, 0, 800, 800, '#8bd1d6');
      circle(525, 235, 105, '#ffbe52');
      cloud(180, 247, 1.26);
      cloud(593, 311, 1.36);
      cloud(387, 146, 0.6);
      bird(286, 212, 21);
      bird(241, 187, 15);
      bird(323, 171, 16);
      shape('#59abb6', 0, 390, 152, 363, 310, 429, 470, 378, 678, 333, 800, 363, 800, 532, 0, 532);
      box(0, 431, 800, 369, '#237994');
      for (let k = 0; k < 18; k++) {
        const x = 20 + ((k * 239) % 750),
          y = 457 + ((k * 31) % 199);
        stroke(k % 3 ? '#8bd1d6' : ivory, 5, x, y, x + 29 + (k % 3) * 21, y);
      }
      shape(
        '#133e53',
        45,
        800,
        20,
        637,
        188,
        590,
        277,
        501,
        451,
        518,
        549,
        589,
        597,
        638,
        801,
        729,
        800,
        800,
      );
      shape('#29605b', 0, 800, 121, 689, 246, 578, 536, 613, 588, 687, 710, 800);
      shape('#7eac62', 101, 606, 282, 490, 456, 497, 562, 585, 409, 561, 315, 589);
      // 条纹塔身
      shape('#c63b2c', 302, 523, 353, 287, 451, 287, 493, 523);
      shape(ivory, 311, 478, 322, 429, 467, 370, 477, 416);
      shape(ivory, 332, 381, 343, 332, 440, 293, 457, 330);
      shape('#ad3d31', 446, 294, 452, 294, 493, 523, 464, 523);
      box(331, 282, 143, 18, ink, 6);
      box(353, 212, 99, 69, ink, 5);
      box(362, 217, 81, 58, ivory);
      box(383, 217, 6, 58, ink);
      box(418, 217, 6, 58, ink);
      shape(red, 333, 216, 402, 169, 471, 216);
      stroke(ink, 5, 402, 173, 402, 142);
      circle(402, 141, 6, red);
      box(327, 267, 147, 8, ink, 4);
      for (let k = 0; k < 7; k++) box(331 + 22 * k, 267, 5, 28, ink);
      box(377, 450, 38, 73, ink, 14);
      box(377, 494, 38, 29, ink);
      circle(395, 344, 11, ink);
      box(231, 480, 94, 64, ivory);
      shape(red, 208, 485, 278, 444, 348, 485);
      box(263, 506, 24, 38, ink);
      shape(ivory, 591, 447, 622, 370, 622, 447);
      shape('#ffe6ab', 629, 447, 629, 398, 660, 447);
      shape(red, 582, 454, 674, 454, 650, 471, 599, 471);
      for (let k = 0; k < 4; k++) {
        c.beginPath();
        c.moveTo(-5, 663 + 40 * k);
        for (let j = 0; j < 10; j++)
          c.quadraticCurveTo(40 + 90 * j, 620 + 40 * k, 85 + 90 * j, 663 + 40 * k);
        c.lineTo(809, 810);
        c.lineTo(0, 810);
        c.fillStyle = ['#b4efe5', '#2a90a0', '#23718b', '#16465a'][k];
        c.fill();
      }
    } else {
      box(0, 0, 800, 800, '#173c62');
      for (let n = 0; n < 66; n++)
        circle((n * 173 + 103) % 800, (n * 269 + 97) % 394, 1 + (n % 3), n % 5 ? '#a6d3d5' : ivory);
      circle(452, 205, 76, '#ffe494');
      circle(488, 178, 68, '#173c62');
      for (const [x, y, r] of [
        [241, 271, 14],
        [541, 108, 12],
        [309, 185, 20],
        [612, 293, 13],
        [162, 199, 8],
      ])
        star(x, y, r);
      shape(
        '#386883',
        0,
        417,
        125,
        341,
        192,
        384,
        331,
        268,
        482,
        412,
        586,
        311,
        800,
        420,
        800,
        610,
        0,
        610,
      );
      shape('#92c6ca', 266, 322, 331, 268, 397, 331, 350, 316, 317, 340, 307, 313);
      hill('#215566', 374, 432, 578);
      for (let k = 0; k < 12; k++)
        pine(k * 71, 549, 0.71 + ((k * 5) % 7) / 8, k % 2 ? '#164450' : '#173950');
      box(0, 535, 800, 280, '#76abba');
      hill('#194e48', 590, 471, 483);
      for (const [x, y, s] of [
        [108, 592, 2],
        [197, 598, 2.11],
        [641, 570, 1.98],
        [710, 570, 1.38],
        [581, 552, 1.6],
      ])
        pine(x, y, s, '#0e3636');
      shape('#102f33', 168, 628, 231, 601, 550, 585, 639, 617, 352, 655);
      shape('#e26332', 204, 610, 341, 389, 494, 383, 615, 588, 440, 624);
      shape(yellow, 204, 610, 341, 389, 448, 622);
      shape('#a94228', 260, 611, 333, 447, 395, 617);
      shape(ink, 285, 612, 333, 458, 334, 615);
      shape('#fc9151', 341, 389, 494, 383, 517, 419, 363, 429);
      stroke('#ffe39b', 4, 159, 624, 339, 385, 496, 380, 659, 599);
      box(486, 475, 47, 39, '#ffd576', 5);
      stroke('#bb492c', 4, 510, 475, 510, 514);
      stroke('#bb492c', 4, 486, 493, 533, 493);
      for (let k = 0; k < 13; k++)
        circle(
          127 + ((k * 61) % 556),
          639 + ((k * 23) % 99),
          3 + (k % 2),
          k % 4 ? '#83ab6e' : '#ffe2a2',
        );
      for (const [x, y] of [
        [189, 538],
        [488, 679],
        [588, 560],
        [247, 411],
      ])
        star(x, y, 9, yellow);
    }
    return cv;
  }
  // 始终从图稿中取正方形，不拉伸也不越界。打印前先把圈外像素全部涂白。
  function paint(c, img, view, x, y, d) {
    const box = L.crop(img.width, img.height, view);
    c.save();
    c.beginPath();
    c.arc(x, y, d / 2, 0, tau);
    c.clip();
    c.fillStyle = '#fff';
    c.fillRect(x - d / 2, y - d / 2, d, d);
    c.drawImage(img, box.left, box.top, box.side, box.side, x - d / 2, y - d / 2, d, d);
    c.restore();
  }
  function tile(img, view, cut, createCanvas) {
    const pixels = Math.max(
      1,
      Math.min(Math.round(L.crop(img.width, img.height, view).side), Math.ceil((360 * cut) / 25.4)),
    );
    const cv = createCanvas(pixels, pixels),
      c = cv.getContext('2d');
    c.fillStyle = 'white';
    c.fillRect(0, 0, pixels, pixels);
    c.imageSmoothingQuality = 'high';
    paint(c, img, view, pixels / 2, pixels / 2, pixels);
    return cv;
  }
  return { sample, names, paint, tile };
});
