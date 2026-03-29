// Rasterize strokes to a PNG data URL for sending to vision models.
// This avoids any dependency on the handwriting recognition API.

import type { Stroke } from '../../types';
import { renderStrokes } from '../../canvas/StrokeRenderer';

const RASTER_SIZE = 512;
const PADDING = 30;

/**
 * Rasterize strokes onto a white canvas and return as a data URL.
 * Strokes are translated/scaled to fill the canvas with padding.
 */
export function rasterizeStrokes(strokes: Stroke[]): string {
  if (strokes.length === 0) return '';

  // Find bounding box
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const stroke of strokes) {
    for (const input of stroke.inputs.inputs) {
      minX = Math.min(minX, input.x);
      minY = Math.min(minY, input.y);
      maxX = Math.max(maxX, input.x);
      maxY = Math.max(maxY, input.y);
    }
  }

  const strokeWidth = maxX - minX;
  const strokeHeight = maxY - minY;
  if (strokeWidth <= 0 || strokeHeight <= 0) return '';

  // Scale to fit canvas with padding
  const availableSize = RASTER_SIZE - PADDING * 2;
  const scale = Math.min(availableSize / strokeWidth, availableSize / strokeHeight, 3);
  const offsetX = PADDING + (availableSize - strokeWidth * scale) / 2 - minX * scale;
  const offsetY = PADDING + (availableSize - strokeHeight * scale) / 2 - minY * scale;

  const canvas = document.createElement('canvas');
  canvas.width = RASTER_SIZE;
  canvas.height = RASTER_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // White background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, RASTER_SIZE, RASTER_SIZE);

  // Transform and render
  ctx.save();
  ctx.translate(offsetX, offsetY);
  ctx.scale(scale, scale);
  renderStrokes(ctx, strokes);
  ctx.restore();

  return canvas.toDataURL('image/png');
}
