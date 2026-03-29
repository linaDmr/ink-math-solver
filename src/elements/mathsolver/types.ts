import type { TransformableElement } from '../../types/primitives';
import type { Stroke } from '../../types/brush';

export type MathSolverStatus = 'idle' | 'solving' | 'solved' | 'error';

export interface SolutionStep {
  label: string;
  expression: string;
}

export interface MathSolverElement extends TransformableElement {
  type: 'mathSolver';
  expressionText: string;
  sourceStrokes: Stroke[];
  status: MathSolverStatus;
  steps: SolutionStep[];
  finalAnswer: string;
  errorMessage?: string;
  width: number;
  height: number;
}
