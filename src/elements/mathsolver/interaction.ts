import type { Stroke, BoundingBox } from '../../types';
import type { MathSolverElement } from './types';
import type { InteractionResult } from '../registry/ElementPlugin';
import type { HandwritingRecognitionResult } from '../../recognition/RecognitionService';
import { isOpenRouterConfigured } from '../../ai/OpenRouterService';
import { rasterizeStrokes } from './rasterize';
import { solveFromImage } from './solver';

const WAIT_FOR_MORE_STROKES_MS = 2000;

const pendingStrokesByElement = new Map<string, Stroke[]>();
const generationByElement = new Map<string, number>();

export function isInterestedIn(
  _element: MathSolverElement,
  _strokes: Stroke[],
  _strokeBounds: BoundingBox
): boolean {
  return true;
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export async function acceptInk(
  element: MathSolverElement,
  strokes: Stroke[],
  _recognitionResult?: HandwritingRecognitionResult
): Promise<InteractionResult> {
  if (strokes.length === 0) {
    return { element, consumed: false, strokesConsumed: [] };
  }

  const buffered = pendingStrokesByElement.get(element.id) ?? element.sourceStrokes;
  const mergedStrokes = [...buffered, ...strokes];
  pendingStrokesByElement.set(element.id, mergedStrokes);

  const myGeneration = (generationByElement.get(element.id) ?? 0) + 1;
  generationByElement.set(element.id, myGeneration);

  if (!isOpenRouterConfigured()) {
    return {
      element: {
        ...element,
        sourceStrokes: mergedStrokes,
        status: 'error',
        errorMessage: 'Set INK_OPENROUTER_API_KEY in .env',
      },
      consumed: true,
      strokesConsumed: strokes,
    };
  }

  await sleep(WAIT_FOR_MORE_STROKES_MS);

  const currentGeneration = generationByElement.get(element.id);
  const latestStrokes = pendingStrokesByElement.get(element.id) ?? mergedStrokes;

  if (currentGeneration !== myGeneration) {
  return {
    element,
    consumed: true,
    strokesConsumed: strokes,
  };
}

  try {
    const imageDataUrl = rasterizeStrokes(latestStrokes);
    if (!imageDataUrl) {
      pendingStrokesByElement.delete(element.id);
      generationByElement.delete(element.id);
      return {
        element: { ...element, sourceStrokes: latestStrokes },
        consumed: true,
        strokesConsumed: strokes,
      };
    }

    const result = await solveFromImage(imageDataUrl);

    pendingStrokesByElement.delete(element.id);
    generationByElement.delete(element.id);

    return {
      element: {
        ...element,
        expressionText: result.expressionText,
        sourceStrokes: latestStrokes,
        status: 'solved',
        steps: result.steps,
        finalAnswer: result.finalAnswer,
        errorMessage: undefined,
      },
      consumed: true,
      strokesConsumed: strokes,
    };
  } catch (error) {
    pendingStrokesByElement.delete(element.id);
    generationByElement.delete(element.id);

    return {
      element: {
        ...element,
        sourceStrokes: latestStrokes,
        status: 'error',
        errorMessage: error instanceof Error ? error.message : 'Solve failed',
      },
      consumed: true,
      strokesConsumed: strokes,
    };
  }
}