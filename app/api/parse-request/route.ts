import { NextResponse } from 'next/server';
import { z } from 'zod';
import { parseRequestFallback } from '@/lib/ai/fallbacks';
import { generateGeminiText, isGeminiConfigured } from '@/lib/ai/gemini';
import { checkRateLimit, getClientIp } from '@/lib/ai/rateLimit';
import { SUPPLY_ITEMS } from '@/lib/core/config';
import { InventoryMap, SupplyType, UrgencyLevel } from '@/lib/core/types';
import { SEED_SHELTERS } from '@/lib/data/seed';

const RequestSchema = z.object({
  text: z.string().min(3).max(600),
});

const GeminiOrderSchema = z.object({
  shelterId: z.string(),
  urgency: z.enum(['critical', 'high', 'medium', 'low']),
  items: z.record(z.string(), z.number().min(1).max(300)),
});

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(ip);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsedInput = RequestSchema.safeParse(body);
  if (!parsedInput.success) {
    return NextResponse.json({ error: 'Invalid request text' }, { status: 400 });
  }

  const fallback = parseRequestFallback(parsedInput.data.text, SEED_SHELTERS);

  if (!limit.allowed || !isGeminiConfigured()) {
    return NextResponse.json(fallback);
  }

  const shelterList = SEED_SHELTERS.map((s) => `${s.id}: ${s.name} (${s.kind})`).join('; ');
  const prompt = `Extract a disaster relief order as raw JSON only (no markdown).
Shelters: ${shelterList}
Allowed item keys: ${SUPPLY_ITEMS.join(', ')}
Allowed urgency: critical, high, medium, low
Input: "${parsedInput.data.text}"
JSON format: {"shelterId":"SH-1","urgency":"high","items":{"water":40}}`;

  const raw = await generateGeminiText(prompt, 140);
  if (!raw) {
    return NextResponse.json(fallback);
  }

  try {
    const cleaned = raw.replace(/```json|```/g, '').trim();
    const json = JSON.parse(cleaned) as unknown;
    const validated = GeminiOrderSchema.safeParse(json);
    if (!validated.success) {
      return NextResponse.json(fallback);
    }

    const matchedShelter =
      SEED_SHELTERS.find((s) => s.id === validated.data.shelterId) ?? SEED_SHELTERS[0];
    const cleanItems: Partial<InventoryMap> = {};
    for (const [k, v] of Object.entries(validated.data.items)) {
      if ((SUPPLY_ITEMS as readonly string[]).includes(k)) {
        cleanItems[k as SupplyType] = Math.round(v);
      }
    }

    if (Object.keys(cleanItems).length === 0) {
      return NextResponse.json(fallback);
    }

    return NextResponse.json({
      shelterId: matchedShelter.id,
      shelterName: matchedShelter.name,
      items: cleanItems,
      urgency: validated.data.urgency as UrgencyLevel,
      mode: 'gemini' as const,
    });
  } catch {
    return NextResponse.json(fallback);
  }
}
