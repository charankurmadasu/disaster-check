import { NextResponse } from 'next/server';
import { z } from 'zod';
import { generateSitrepFallback } from '@/lib/ai/fallbacks';
import { generateGeminiText, isGeminiConfigured } from '@/lib/ai/gemini';
import { checkRateLimit, getClientIp } from '@/lib/ai/rateLimit';

const SitrepSchema = z.object({
  tick: z.number(),
  deliveriesCompleted: z.number(),
  peopleServed: z.number(),
  pendingOrders: z.number(),
  inTransitOrders: z.number(),
  activeHazards: z.array(
    z.object({
      label: z.string(),
      type: z.string(),
      severity: z.number(),
    })
  ),
  lowStockWarehouses: z.array(z.string()),
  weather: z.object({
    temperatureC: z.number(),
    windSpeedKmh: z.number(),
    precipitationMm: z.number(),
    condition: z.string(),
    source: z.enum(['open-meteo', 'simulated-fallback']),
    updatedAt: z.number(),
  }),
});

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(ip);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = SitrepSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid state snapshot' }, { status: 400 });
  }

  const fallbackMd = generateSitrepFallback(parsed.data);

  if (!limit.allowed || !isGeminiConfigured()) {
    return NextResponse.json({ markdown: fallbackMd, mode: 'fallback' });
  }

  const prompt = `You are an emergency operations officer. Write a crisp markdown SITREP (max 150 words) from this telemetry:
Tick: ${parsed.data.tick}, Delivered: ${parsed.data.deliveriesCompleted}, People served: ${parsed.data.peopleServed}, Pending: ${parsed.data.pendingOrders}, In transit: ${parsed.data.inTransitOrders}.
Weather: ${parsed.data.weather.condition}, Wind ${parsed.data.weather.windSpeedKmh} km/h.
Active hazards: ${JSON.stringify(parsed.data.activeHazards)}.
Low stock warehouses: ${parsed.data.lowStockWarehouses.join(', ') || 'None'}.`;

  const text = await generateGeminiText(prompt, 240);
  if (!text) {
    return NextResponse.json({ markdown: fallbackMd, mode: 'fallback' });
  }

  return NextResponse.json({ markdown: text, mode: 'gemini' });
}
