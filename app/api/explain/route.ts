import { NextResponse } from 'next/server';
import { z } from 'zod';
import { explainDispatchFallback } from '@/lib/ai/fallbacks';
import { generateGeminiText, isGeminiConfigured } from '@/lib/ai/gemini';
import { checkRateLimit, getClientIp } from '@/lib/ai/rateLimit';

const ExplainSchema = z.object({
  orderId: z.string(),
  shelterName: z.string(),
  urgency: z.enum(['critical', 'high', 'medium', 'low']),
  items: z.record(z.string(), z.number()),
  vehicleCallsign: z.string(),
  vehicleType: z.string(),
  warehouseName: z.string(),
  etaTicks: z.number().min(1),
  routeMode: z.enum(['road', 'water', 'air']),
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

  const parsed = ExplainSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid dispatch payload' }, { status: 400 });
  }

  const d = parsed.data;
  const fallbackText = explainDispatchFallback({
    order: {
      id: d.orderId,
      shelterId: '',
      shelterName: d.shelterName,
      items: d.items,
      urgency: d.urgency,
      priorityScore: 80,
      status: 'in_transit',
      createdAtTick: 0,
    },
    vehicleCallsign: d.vehicleCallsign,
    vehicleType: d.vehicleType,
    warehouseName: d.warehouseName,
    etaTicks: d.etaTicks,
  });

  if (!limit.allowed || !isGeminiConfigured()) {
    return NextResponse.json({ explanation: fallbackText, mode: 'fallback' });
  }

  const prompt = `Write a concise 1-2 sentence disaster logistics dispatch justification.
Order ${d.orderId} (${d.urgency}) to ${d.shelterName}. Vehicle: ${d.vehicleCallsign} (${d.vehicleType}) via ${d.routeMode} from ${d.warehouseName}, ETA ${d.etaTicks} ticks.`;

  const text = await generateGeminiText(prompt, 90);
  if (!text) {
    return NextResponse.json({ explanation: fallbackText, mode: 'fallback' });
  }

  return NextResponse.json({ explanation: text, mode: 'gemini' });
}
