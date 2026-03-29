import type { MathSolverElement } from './types';
import type { ElementPlugin } from '../registry/ElementPlugin';
import { registerPlugin } from '../registry/ElementRegistry';
import { registerPaletteEntry } from '../../palette/PaletteRegistry';
import { MathSolverIcon } from './icon';
import { canCreate, createFromInk } from './creator';
import { isInterestedIn, acceptInk } from './interaction';
import { render, getBounds } from './renderer';
import { generateId } from '../../types/primitives';

console.log('[MathSolver] ✅ index.ts module loading...');

const mathSolverPlugin: ElementPlugin<MathSolverElement> = {
  elementType: 'mathSolver',
  name: 'Math Solver',

  canCreate,
  createFromInk,

  triesEagerInteractions: true,

  isInterestedIn,
  acceptInk,

  render,
  getBounds,
};

registerPlugin(mathSolverPlugin);
console.log('[MathSolver] ✅ Plugin registered with triesEagerInteractions=true');

registerPaletteEntry({
  id: 'mathSolver',
  label: 'Math Solver',
  Icon: MathSolverIcon,
  category: 'content',
  onSelect: async (bounds, consumeStrokes) => {
    console.log('[MathSolver] 📦 Palette onSelect called, bounds:', bounds);
    consumeStrokes();
    const el = {
      type: 'mathSolver' as const,
      id: generateId(),
      transform: {
        values: [1, 0, 0, 0, 1, 0, bounds.left, bounds.top, 1] as [
          number, number, number, number, number, number, number, number, number
        ],
      },
      expressionText: '',
      sourceStrokes: [],
      status: 'idle' as const,
      steps: [],
      finalAnswer: '',
      width: bounds.right - bounds.left,
      height: bounds.bottom - bounds.top,
    };
    console.log('[MathSolver] 📦 Created element:', el.id, 'at', bounds.left, bounds.top, 'size', el.width, 'x', el.height);
    return el;
  },
});

console.log('[MathSolver] ✅ Palette entry registered');

export { mathSolverPlugin };
