import { NextResponse } from 'next/server';
import { isGeminiConfigured } from '@/lib/ai/gemini';
import { GEMINI_MODEL } from '@/lib/core/config';

export async function GET() {
  const aiActive = isGeminiConfigured();
  return NextResponse.json({
    status: 'ok',
    aiMode: aiActive ? 'gemini' : 'fallback',
    model: aiActive ? GEMINI_MODEL : 'rule-based-fallback',
    timestamp: Date.now(),
  });
}
