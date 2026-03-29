import type { BoundingBox } from '../../types';
import type { MathSolverElement } from './types';
import { renderStrokes } from '../../canvas/StrokeRenderer';
import type { RenderOptions } from '../registry/ElementPlugin';

const PADDING = 16;
const STEP_LINE_HEIGHT = 28;
const LABEL_FONT = 'bold 14px sans-serif';
const EXPR_FONT = '16px monospace';
const ANSWER_FONT = 'bold 18px monospace';
const PROMPT_FONT = 'italic 16px sans-serif';
const DIVIDER_HEIGHT = 12;
const STATUS_HEIGHT = 32;
const MIN_WIDTH = 300;
const MIN_HEIGHT = 80;

const BG_COLOR = 'rgba(255, 255, 255, 0.92)';
const BORDER_COLOR = 'rgba(0, 0, 0, 0.15)';
const STEP_LABEL_COLOR = '#6366f1';
const STEP_EXPR_COLOR = '#1e293b';
const ANSWER_COLOR = '#059669';
const ERROR_COLOR = '#dc2626';
const SPINNER_COLOR = '#6366f1';
const PROMPT_COLOR = '#94a3b8';
const ACCENT_COLOR = '#6366f1';

function isPaletteCreated(el: MathSolverElement): boolean {
  return el.sourceStrokes.length === 0;
}

function origin(el: MathSolverElement) {
  return { x: el.transform.values[6], y: el.transform.values[7] };
}

function solutionHeight(el: MathSolverElement): number {
  if (el.status === 'idle') return 0;
  if (el.status === 'solving') return STATUS_HEIGHT + PADDING * 2;
  if (el.status === 'error') return STATUS_HEIGHT + PADDING * 2;
  return PADDING + el.steps.length * STEP_LINE_HEIGHT + DIVIDER_HEIGHT + STEP_LINE_HEIGHT + 8 + PADDING;
}

function strokesBounds(el: MathSolverElement): BoundingBox | null {
  if (el.sourceStrokes.length === 0) return null;
  let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
  for (const s of el.sourceStrokes) {
    for (const i of s.inputs.inputs) {
      l = Math.min(l, i.x); t = Math.min(t, i.y);
      r = Math.max(r, i.x); b = Math.max(b, i.y);
    }
    const h = s.brush.size / 2;
    l -= h; t -= h; r += h; b += h;
  }
  return isFinite(l) ? { left: l, top: t, right: r, bottom: b } : null;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, rad: number) {
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawSolution(ctx: CanvasRenderingContext2D, el: MathSolverElement, cx: number, cy: number, pw: number) {
  if (el.status === 'solving') {
    ctx.fillStyle = SPINNER_COLOR;
    ctx.font = LABEL_FONT;
    ctx.textBaseline = 'top';
    ctx.fillText(`Solving${'.'.repeat((Math.floor(Date.now() / 400) % 3) + 1)}`, cx, cy);
    return;
  }
  if (el.status === 'error') {
    ctx.fillStyle = ERROR_COLOR;
    ctx.font = LABEL_FONT;
    ctx.textBaseline = 'top';
    ctx.fillText(el.errorMessage || 'Could not solve', cx, cy);
    return;
  }
  ctx.textBaseline = 'top';
  let y = cy;
  for (const step of el.steps) {
    ctx.fillStyle = STEP_LABEL_COLOR; ctx.font = LABEL_FONT;
    ctx.fillText(step.label + ':', cx, y);
    const lw = ctx.measureText(step.label + ': ').width;
    ctx.fillStyle = STEP_EXPR_COLOR; ctx.font = EXPR_FONT;
    ctx.fillText(step.expression, cx + lw, y);
    y += STEP_LINE_HEIGHT;
  }
  y += 2;
  ctx.strokeStyle = BORDER_COLOR; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(cx, y); ctx.lineTo(cx + pw - PADDING * 2, y); ctx.stroke();
  y += DIVIDER_HEIGHT;
  ctx.fillStyle = ANSWER_COLOR; ctx.font = ANSWER_FONT;
  ctx.fillText(el.finalAnswer, cx, y);
}

export function render(ctx: CanvasRenderingContext2D, el: MathSolverElement, opts?: RenderOptions): void {
  if (isPaletteCreated(el)) {
    renderPalette(ctx, el);
  } else {
    renderInk(ctx, el, opts);
  }
}

function renderPalette(ctx: CanvasRenderingContext2D, el: MathSolverElement) {
  const o = origin(el);
  const w = Math.max(MIN_WIDTH, el.width);
  const sh = solutionHeight(el);
  const baseH = el.expressionText ? STEP_LINE_HEIGHT + 8 : 0;
  const h = Math.max(MIN_HEIGHT, el.height, PADDING * 2 + baseH + sh);

  ctx.save();
  ctx.fillStyle = BG_COLOR; ctx.strokeStyle = ACCENT_COLOR;
  ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
  roundRect(ctx, o.x, o.y, w, h, 10);
  ctx.fill(); ctx.stroke(); ctx.setLineDash([]);

  if (el.status === 'idle' && !el.expressionText) {
    ctx.fillStyle = PROMPT_COLOR; ctx.font = PROMPT_FONT;
    ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
    ctx.fillText('Write a math expression here', o.x + w / 2, o.y + h / 2);
    ctx.textAlign = 'left';
  } else if (el.status !== 'idle') {
    if (el.expressionText) {
      ctx.fillStyle = STEP_EXPR_COLOR; ctx.font = EXPR_FONT; ctx.textBaseline = 'top';
      ctx.fillText(el.expressionText, o.x + PADDING, o.y + PADDING);
    }
    drawSolution(ctx, el, o.x + PADDING, o.y + PADDING + STEP_LINE_HEIGHT + 8, w);
  } else if (el.expressionText) {
    ctx.fillStyle = STEP_EXPR_COLOR; ctx.font = EXPR_FONT; ctx.textBaseline = 'top';
    ctx.fillText(el.expressionText, o.x + PADDING, o.y + PADDING);
  }
  ctx.restore();
}

function renderInk(ctx: CanvasRenderingContext2D, el: MathSolverElement, opts?: RenderOptions) {
  renderStrokes(ctx, el.sourceStrokes, opts?.strokeOptions);
  if (el.status === 'idle') return;

  const sb = strokesBounds(el);
  if (!sb) return;

  const pw = Math.max(MIN_WIDTH, sb.right - sb.left + PADDING * 2);
  const ph = solutionHeight(el);
  const px = sb.left - PADDING;
  const py = sb.bottom + 12;

  ctx.save();
  ctx.fillStyle = BG_COLOR; ctx.strokeStyle = BORDER_COLOR; ctx.lineWidth = 1;
  roundRect(ctx, px, py, pw, ph, 10);
  ctx.fill(); ctx.stroke();
  drawSolution(ctx, el, px + PADDING, py + PADDING, pw);
  ctx.restore();
}

export function getBounds(el: MathSolverElement): BoundingBox | null {
  if (isPaletteCreated(el)) {
    const o = origin(el);
    const w = Math.max(MIN_WIDTH, el.width);
    const sh = solutionHeight(el);
    const baseH = el.expressionText ? STEP_LINE_HEIGHT + 8 : 0;
    const h = Math.max(MIN_HEIGHT, el.height, PADDING * 2 + baseH + sh);
    return { left: o.x, top: o.y, right: o.x + w, bottom: o.y + h };
  }

  const sb = strokesBounds(el);
  if (!sb) return null;
  const ph = solutionHeight(el);
  const pw = Math.max(MIN_WIDTH, sb.right - sb.left + PADDING * 2);
  return {
    left: sb.left - PADDING,
    top: sb.top,
    right: Math.max(sb.right, sb.left - PADDING + pw),
    bottom: ph > 0 ? sb.bottom + 12 + ph : sb.bottom,
  };
}
