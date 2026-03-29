// Math solver — calls OpenRouter REST API directly with fetch.
// The @openrouter/sdk validates messages with Zod and REJECTS
// image_url content parts. So we bypass the SDK entirely.

import type { SolutionStep } from './types';

export interface SolveResult {
  expressionText: string;
  steps: SolutionStep[];
  finalAnswer: string;
}

function getApiKey(): string {
  const key = import.meta.env.INK_OPENROUTER_API_KEY;
  if (!key) throw new Error('INK_OPENROUTER_API_KEY not set');
  return key;
}

const SYSTEM_PROMPT = `You are a math tutor with excellent handwriting recognition.
The user will send you an image of handwritten math.

Your job:
1. Read the handwritten expression/equation from the image
2. Solve it step by step

You MUST respond with ONLY valid JSON, no markdown, no backticks, no extra text.
Use this exact structure:
{"expressionText":"the expression you read","steps":[{"label":"step name","expression":"math here"}],"finalAnswer":"result"}

Rules:
- Read the handwriting carefully
- Keep steps concise (2-6 steps)
- Use plain text math: *, ^, sqrt(), etc
- If just arithmetic like 2+3, compute it
- If an equation, solve for the variable`;

export async function solveFromImage(imageDataUrl: string): Promise<SolveResult> {
  const apiKey = getApiKey();

  const body = {
    model: 'google/gemini-2.5-flash',
    temperature: 0.1,
    max_tokens: 800,
    messages: [
      {
        role: 'system',
        content: SYSTEM_PROMPT,
      },
      {
        role: 'user',
        content: [
          { type: 'text', text: 'Read and solve this handwritten math. Respond with JSON only.' },
          { type: 'image_url', image_url: { url: imageDataUrl } },
        ],
      },
    ],
  };

  console.log('[MathSolver] Sending request to OpenRouter...');

  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': window.location.origin,
      'X-Title': 'Ink Playground Math Solver',
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error('[MathSolver] API error:', response.status, errorText);
    throw new Error(`OpenRouter API error (${response.status}): ${errorText.slice(0, 200)}`);
  }

  const data = await response.json();
  const raw = data.choices?.[0]?.message?.content ?? '';
  console.log('[MathSolver] Raw response:', raw);

  return parseResponse(raw);
}

export async function solveFromText(expression: string): Promise<SolveResult> {
  const apiKey = getApiKey();

  const body = {
    model: 'google/gemini-2.5-flash',
    temperature: 0.1,
    max_tokens: 800,
    messages: [
      {
        role: 'system',
        content: `You are a math tutor. Solve step by step. Respond with ONLY JSON: {"expressionText":"...","steps":[{"label":"...","expression":"..."}],"finalAnswer":"..."}`,
      },
      {
        role: 'user',
        content: expression,
      },
    ],
  };

  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': window.location.origin,
      'X-Title': 'Ink Playground Math Solver',
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`OpenRouter API error (${response.status}): ${errorText.slice(0, 200)}`);
  }

  const data = await response.json();
  const raw = data.choices?.[0]?.message?.content ?? '';
  return parseResponse(raw, expression);
}

function parseResponse(raw: string, fallbackExpression?: string): SolveResult {
  const cleaned = raw.replace(/```json\s*/g, '').replace(/```\s*/g, '').trim();

  try {
    const result = JSON.parse(cleaned) as SolveResult;
    return {
      expressionText: result.expressionText || fallbackExpression || '?',
      steps: result.steps || [],
      finalAnswer: result.finalAnswer || 'No solution',
    };
  } catch {
    console.warn('[MathSolver] Failed to parse JSON:', raw);
    return {
      expressionText: fallbackExpression || '?',
      steps: [],
      finalAnswer: raw.slice(0, 100) || 'Could not parse response',
    };
  }
}