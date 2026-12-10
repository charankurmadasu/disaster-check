import 'server-only';
import { GoogleGenAI } from '@google/genai';
import { GEMINI_MODEL } from '../core/config';

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0);
}

export async function generateGeminiText(
  prompt: string,
  maxOutputTokens = 220
): Promise<string | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  try {
    const ai = new GoogleGenAI({ apiKey });
    const timeoutPromise = new Promise<null>((resolve) => {
      setTimeout(() => resolve(null), 6000);
    });

    const callPromise = ai.models
      .generateContent({
        model: GEMINI_MODEL,
        contents: prompt,
        config: {
          maxOutputTokens,
          temperature: 0.2,
        },
      })
      .then((res) => res.text?.trim() ?? null);

    return await Promise.race([callPromise, timeoutPromise]);
  } catch {
    return null;
  }
}
