import {
  InventoryMap,
  ReliefOrder,
  Shelter,
  SupplyType,
  UrgencyLevel,
  WeatherSnapshot,
} from '../core/types';

export interface ParsedRequestResult {
  shelterId: string;
  shelterName: string;
  items: Partial<InventoryMap>;
  urgency: UrgencyLevel;
  mode: 'gemini' | 'fallback';
}

const ITEM_KEYWORDS: Record<SupplyType, string[]> = {
  water: ['water', 'hydration', 'drinking', 'bottled'],
  food: ['food', 'rations', 'meals', 'rice', 'biscuits'],
  medicine: ['medicine', 'medical', 'antibiotics', 'insulin', 'drugs', 'pharma'],
  first_aid: ['first-aid', 'first aid', 'bandages', 'trauma', 'kits'],
  blankets: ['blanket', 'blankets', 'warmth', 'sheets'],
  tents: ['tent', 'tents', 'tarps', 'shelter'],
  fuel: ['fuel', 'diesel', 'petrol', 'generator'],
};

export function parseRequestFallback(
  rawText: string,
  shelters: Shelter[]
): ParsedRequestResult {
  const lower = rawText.toLowerCase();

  // Match shelter by name tokens
  let matchedShelter = shelters[0];
  let bestScore = 0;
  for (const s of shelters) {
    const tokens = s.name.toLowerCase().split(/\s+/).filter((t) => t.length > 3);
    const hits = tokens.filter((t) => lower.includes(t)).length;
    if (hits > bestScore) {
      bestScore = hits;
      matchedShelter = s;
    }
  }

  // Extract items & quantities
  const items: Partial<InventoryMap> = {};
  for (const [supply, keywords] of Object.entries(ITEM_KEYWORDS) as [SupplyType, string[]][]) {
    for (const kw of keywords) {
      const regex = new RegExp(`(\\d+)\\s*(?:units|packs|kits|boxes|liters|of)?\\s*${kw}`, 'i');
      const match = lower.match(regex);
      if (match) {
        const qty = Math.min(200, Math.max(5, parseInt(match[1], 10)));
        items[supply] = (items[supply] ?? 0) + qty;
        break;
      } else if (lower.includes(kw)) {
        items[supply] = items[supply] ?? (supply === 'medicine' || supply === 'first_aid' ? 20 : 40);
        break;
      }
    }
  }

  if (Object.keys(items).length === 0) {
    items.water = 40;
    items.food = 30;
  }

  let urgency: UrgencyLevel = 'medium';
  if (/(critical|emergency|stat|life-threatening|dying|trauma|urgent|immediately)/i.test(lower)) {
    urgency = matchedShelter.kind === 'hospital' || /critical|trauma|life/i.test(lower) ? 'critical' : 'high';
  } else if (/(soon|priority|needed|low)/i.test(lower)) {
    urgency = 'high';
  }

  return {
    shelterId: matchedShelter.id,
    shelterName: matchedShelter.name,
    items,
    urgency,
    mode: 'fallback',
  };
}

export function explainDispatchFallback(params: {
  order: ReliefOrder;
  vehicleCallsign: string;
  vehicleType: string;
  warehouseName: string;
  etaTicks: number;
}): string {
  const itemSummary = Object.entries(params.order.items)
    .map(([k, v]) => `${v} ${k.replace('_', ' ')}`)
    .join(', ');
  return `Dispatched ${params.vehicleCallsign} (${params.vehicleType}) from ${params.warehouseName} with ${itemSummary} to ${params.order.shelterName} (${params.order.urgency.toUpperCase()} priority, ETA ~${params.etaTicks} ticks) along the safest hazard-weighted route.`;
}

export function generateSitrepFallback(snapshot: {
  tick: number;
  deliveriesCompleted: number;
  peopleServed: number;
  pendingOrders: number;
  inTransitOrders: number;
  activeHazards: Array<{ label: string; type: string; severity: number }>;
  lowStockWarehouses: string[];
  weather: WeatherSnapshot;
}): string {
  const hazardLines =
    snapshot.activeHazards.length > 0
      ? snapshot.activeHazards
          .map((h) => `- **${h.label}** (${h.type}, severity ${(h.severity * 100).toFixed(0)}%)`)
          .join('\n')
      : '- No critical hazards currently active.';

  const stockNote =
    snapshot.lowStockWarehouses.length > 0
      ? `Low-stock alerts at: ${snapshot.lowStockWarehouses.join(', ')}.`
      : 'All regional warehouses maintain adequate reserve levels.';

  return [
    `### Situation Report — Tick ${snapshot.tick}`,
    `**Weather:** ${snapshot.weather.condition} (${snapshot.weather.temperatureC}°C, Wind ${snapshot.weather.windSpeedKmh} km/h, Precip ${snapshot.weather.precipitationMm} mm)`,
    '',
    `**Operations Summary:**`,
    `- Deliveries Completed: **${snapshot.deliveriesCompleted}** (~**${snapshot.peopleServed}** people served)`,
    `- Active Orders: **${snapshot.inTransitOrders}** in transit, **${snapshot.pendingOrders}** pending`,
    '',
    `**Active Hazards:**`,
    hazardLines,
    '',
    `**Logistics Readiness:**`,
    `- ${stockNote}`,
  ].join('\n');
}
