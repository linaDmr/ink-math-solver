// MathSolver creator — uses vision model to read + solve handwritten math.
// NO dependency on the handwriting recognition API.

import type { Stroke } from '../../types';
import type { MathSolverElement } from './types';
import { generateId, IDENTITY_MATRIX } from '../../types/primitives';
import type { CreationContext, CreationResult } from '../registry/ElementPlugin';
import type { HandwritingRecognitionResult } from '../../recognition/RecognitionService';
import { isOpenRouterConfigured } from '../../ai/OpenRouterService';
import { rasterizeStrokes } from './rasterize';
import { solveFromImage } from './solver';
import { debugLog } from '../../debug/DebugLogger';

const MIN_STROKES = 1;
const MIN_POINTS = 3;

export function canCreate(strokes: Stroke[]): boolean {
  if (strokes.length < MIN_STROKES) return false;
  const validStrokes = strokes.filter(s => s.inputs.inputs.length >= MIN_POINTS);
  return validStrokes.length >= MIN_STROKES;
}

export async function createFromInk(
  strokes: Stroke[],
  _context: CreationContext,
  recognitionResult?: HandwritingRecognitionResult
): Promise<CreationResult | null> {
  debugLog.info('MathSolver.createFromInk', { strokeCount: strokes.length });

  // If we have recognition text AND it looks like math, use it for confidence
  // But we DON'T depend on recognition — we always offer as an alternative
  const recognizedText = recognitionResult?.rawText?.trim() ?? '';
  const looksLikeMath = recognizedText ? hasMathSignals(recognizedText) : false;

  debugLog.info('MathSolver: recognition check', {
    recognizedText: recognizedText || '(none)',
    looksLikeMath,
    hasOpenRouter: isOpenRouterConfigured(),
  });

  if (!isOpenRouterConfigured()) {
    debugLog.warn('MathSolver: no OpenRouter API key');
    // Still return as alternative so user sees it in disambiguation
    return {
      elements: [buildElement(strokes, '', 'error', 'Set INK_OPENROUTER_API_KEY in .env')],
      consumedStrokes: strokes,
      confidence: 0.30,
      alternativeCandidates: [{
        label: 'Math Solver (needs API key)',
        elementType: 'mathSolver',
        confidence: 0.30,
      }],
    };
  }

  // If recognition says it's math → high confidence, solve immediately
  if (looksLikeMath) {
    debugLog.info('MathSolver: recognized text looks like math, solving via vision');
    return await solveAndReturn(strokes, 0.95);
  }

  // No recognition result or doesn't look like math → offer as disambiguation
  // with moderate confidence. The vision model will figure out what it is.
  const confidence = recognizedText ? 0.45 : 0.50;
  return {
    elements: [buildElement(strokes, '', 'idle')],
    consumedStrokes: strokes,
    confidence,
    alternativeCandidates: [{
      label: 'Solve as math',
      elementType: 'mathSolver',
      confidence,
    }],
  };
}

async function solveAndReturn(strokes: Stroke[], confidence: number): Promise<CreationResult> {
  try {
    const imageDataUrl = rasterizeStrokes(strokes);
    if (!imageDataUrl) {
      return {
        elements: [buildElement(strokes, '', 'error', 'Could not rasterize strokes')],
        consumedStrokes: strokes,
        confidence: 0.30,
      };
    }

    const result = await solveFromImage(imageDataUrl);

    return {
      elements: [buildElement(strokes, result.expressionText, 'solved', undefined, result.steps, result.finalAnswer)],
      consumedStrokes: strokes,
      confidence,
    };
  } catch (error) {
    debugLog.error('MathSolver: vision solve failed', error);
    return {
      elements: [buildElement(strokes, '', 'error', error instanceof Error ? error.message : 'Solve failed')],
      consumedStrokes: strokes,
      confidence: 0.30,
    };
  }
}

function hasMathSignals(text: string): boolean {
  // Quick check for math-like patterns in recognized text
  if (/\d+\s*[+\-*/^=]\s*\d+/.test(text)) return true;
  if (/[xyz]\s*[+\-*/^=]/i.test(text)) return true;
  if (/\d+\s*[xyz]/i.test(text)) return true;
  if (/sin|cos|tan|log|sqrt|solve|factor|deriv|integr/i.test(text)) return true;
  if (/[+\-*/=^]/.test(text) && /\d/.test(text)) return true;
  return false;
}

function buildElement(
  strokes: Stroke[],
  expressionText: string,
  status: MathSolverElement['status'],
  errorMessage?: string,
  steps?: MathSolverElement['steps'],
  finalAnswer?: string,
): MathSolverElement {
  return {
    type: 'mathSolver',
    id: generateId(),
    transform: IDENTITY_MATRIX,
    expressionText,
    sourceStrokes: strokes,
    status,
    steps: steps ?? [],
    finalAnswer: finalAnswer ?? '',
    errorMessage,
    width: 300,
    height: 200,
  };
}
