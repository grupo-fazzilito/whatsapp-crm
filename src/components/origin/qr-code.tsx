'use client';

import { useMemo } from 'react';
import { encodeQr, qrSvgPath } from '@/lib/origin/qr';

const MARGIN = 4;

/** QR code of `value` as an inline SVG (black on white, 4-module quiet zone). */
export function QrCode({ value, size = 220, label, id }: { value: string; size?: number; label: string; id?: string }) {
  const qr = useMemo(() => encodeQr(value), [value]);
  const dim = qr.size + MARGIN * 2;
  return (
    <svg id={id} role="img" aria-label={label} width={size} height={size} viewBox={`0 0 ${dim} ${dim}`} shapeRendering="crispEdges" xmlns="http://www.w3.org/2000/svg">
      <rect width={dim} height={dim} fill="#ffffff" />
      <path d={qrSvgPath(qr, MARGIN)} fill="#000000" />
    </svg>
  );
}

function save(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Downloads the QR of `value` as SVG. */
export function downloadQrSvg(value: string, fileName: string) {
  const qr = encodeQr(value);
  const dim = qr.size + MARGIN * 2;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dim} ${dim}" width="${dim * 10}" height="${dim * 10}" shape-rendering="crispEdges"><rect width="${dim}" height="${dim}" fill="#fff"/><path d="${qrSvgPath(qr, MARGIN)}" fill="#000"/></svg>`;
  save(new Blob([svg], { type: 'image/svg+xml' }), `${fileName}.svg`);
}

/** Downloads the QR of `value` as a PNG (~1000 px, good for print). */
export function downloadQrPng(value: string, fileName: string) {
  const qr = encodeQr(value);
  const dim = qr.size + MARGIN * 2;
  const scale = Math.max(4, Math.floor(1000 / dim));
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = dim * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#000';
  for (let y = 0; y < qr.size; y++) for (let x = 0; x < qr.size; x++) if (qr.modules[y][x]) ctx.fillRect((x + MARGIN) * scale, (y + MARGIN) * scale, scale, scale);
  canvas.toBlob((b) => b && save(b, `${fileName}.png`), 'image/png');
}
