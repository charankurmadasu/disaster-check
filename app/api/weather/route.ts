import { NextResponse } from 'next/server';
import { z } from 'zod';
import { REGION_CENTER } from '@/lib/core/config';
import { WeatherSnapshot } from '@/lib/core/types';

const QuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90).default(REGION_CENTER.lat),
  lng: z.coerce.number().min(-180).max(180).default(REGION_CENTER.lng),
});

function weatherCodeToLabel(code: number): string {
  if (code >= 95) return 'Severe Thunderstorm';
  if (code >= 80) return 'Heavy Rain Showers';
  if (code >= 61) return 'Coastal Rain';
  if (code >= 45) return 'Dense Mist / Squall';
  if (code >= 1) return 'Partly Cloudy';
  return 'Clear Coastal Sky';
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const parsed = QuerySchema.safeParse({
    lat: searchParams.get('lat') ?? REGION_CENTER.lat,
    lng: searchParams.get('lng') ?? REGION_CENTER.lng,
  });

  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid coordinates' }, { status: 400 });
  }

  const { lat, lng } = parsed.data;
  const fallback: WeatherSnapshot = {
    temperatureC: 29.2,
    windSpeedKmh: 28,
    precipitationMm: 2.4,
    condition: 'Coastal Squall (Simulated)',
    source: 'simulated-fallback',
    updatedAt: Date.now(),
  };

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);

    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,precipitation,wind_speed_10m,weather_code`;
    const res = await fetch(url, {
      signal: controller.signal,
      next: { revalidate: 600 },
    });
    clearTimeout(timer);

    if (!res.ok) {
      return NextResponse.json(fallback);
    }

    const data = (await res.json()) as {
      current?: {
        temperature_2m?: number;
        precipitation?: number;
        wind_speed_10m?: number;
        weather_code?: number;
      };
    };

    if (!data.current) {
      return NextResponse.json(fallback);
    }

    const snapshot: WeatherSnapshot = {
      temperatureC: data.current.temperature_2m ?? 29,
      windSpeedKmh: data.current.wind_speed_10m ?? 20,
      precipitationMm: data.current.precipitation ?? 0,
      condition: weatherCodeToLabel(data.current.weather_code ?? 2),
      source: 'open-meteo',
      updatedAt: Date.now(),
    };
    return NextResponse.json(snapshot);
  } catch {
    return NextResponse.json(fallback);
  }
}
