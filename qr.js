"use strict";

// QR Model 2, version 1-L, byte mode and mask 0. Limited to short ASCII reservation IDs.
window.greenAirQr = function greenAirQr(canvas, value) {
  if (!/^[\x20-\x7E]{1,17}$/.test(value)) throw new Error("Invalid QR payload");

  const size = 21;
  const bits = [];
  const append = (number, width) => {
    for (let i = width - 1; i >= 0; i--) bits.push((number >>> i) & 1);
  };
  append(4, 4);
  append(value.length, 8);
  for (const char of value) append(char.charCodeAt(0), 8);
  append(0, Math.min(4, 152 - bits.length));
  while (bits.length % 8) bits.push(0);

  const bytes = [];
  for (let offset = 0; offset < bits.length; offset += 8) {
    bytes.push(bits.slice(offset, offset + 8).reduce((byte, bit) => (byte << 1) | bit, 0));
  }
  for (let i = 0; bytes.length < 19; i++) bytes.push(i % 2 ? 17 : 236);

  function multiply(a, b) {
    let result = 0;
    while (b) {
      if (b & 1) result ^= a;
      a = (a << 1) ^ (a & 128 ? 285 : 0);
      b >>>= 1;
    }
    return result;
  }

  let generator = [1];
  let root = 1;
  for (let degree = 0; degree < 7; degree++) {
    const next = Array(generator.length + 1).fill(0);
    generator.forEach((coefficient, i) => {
      next[i] ^= coefficient;
      next[i + 1] ^= multiply(coefficient, root);
    });
    generator = next;
    root = multiply(root, 2);
  }
  const dividend = [...bytes, ...Array(7).fill(0)];
  for (let i = 0; i < bytes.length; i++) {
    const coefficient = dividend[i];
    generator.forEach((factor, j) => { dividend[i + j] ^= multiply(factor, coefficient); });
  }
  bytes.push(...dividend.slice(19));

  const modules = Array.from({ length: size }, () => Array(size).fill(null));
  const write = (x, y, color) => {
    if (x >= 0 && x < size && y >= 0 && y < size) modules[y][x] = Boolean(color);
  };
  for (const [cx, cy] of [[3, 3], [17, 3], [3, 17]]) {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const distance = Math.max(Math.abs(dx), Math.abs(dy));
        write(cx + dx, cy + dy, distance !== 2 && distance !== 4);
      }
    }
  }
  for (let i = 8; i <= 12; i++) {
    write(i, 6, i % 2 === 0);
    write(6, i, i % 2 === 0);
  }

  const formatBit = (i) => (0x77c4 >>> i) & 1;
  for (let i = 0; i < 6; i++) write(8, i, formatBit(i));
  write(8, 7, formatBit(6));
  write(8, 8, formatBit(7));
  write(7, 8, formatBit(8));
  for (let i = 9; i < 15; i++) write(14 - i, 8, formatBit(i));
  for (let i = 0; i < 8; i++) write(size - 1 - i, 8, formatBit(i));
  for (let i = 8; i < 15; i++) write(8, size - 15 + i, formatBit(i));
  write(8, size - 8, true);

  let bitIndex = 0;
  for (let right = size - 1; right > 0; right -= 2) {
    if (right === 6) right--;
    for (let offset = 0; offset < size; offset++) {
      const y = ((right + 1) & 2) === 0 ? size - 1 - offset : offset;
      for (let x = right; x >= right - 1; x--) {
        if (modules[y][x] !== null) continue;
        const bit = (bytes[bitIndex >>> 3] >>> (7 - (bitIndex & 7))) & 1;
        write(x, y, Boolean(bit) !== ((x + y) % 2 === 0));
        bitIndex++;
      }
    }
  }

  const scale = 7;
  const quiet = 4;
  canvas.width = canvas.height = (size + quiet * 2) * scale;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#000";
  modules.forEach((row, y) => row.forEach((dark, x) => {
    if (dark) ctx.fillRect((x + quiet) * scale, (y + quiet) * scale, scale, scale);
  }));
};
