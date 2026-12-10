import { describe, expect, it } from 'vitest';
import { canFulfillItems, getAvailableStock } from '@/lib/agents/inventoryAgent';
import { scoreCandidateDispatch } from '@/lib/agents/dispatchAgent';
import { parseRequestFallback } from '@/lib/ai/fallbacks';
import { SEED_EDGES, SEED_NODES, SEED_SHELTERS, SEED_VEHICLES, SEED_WAREHOUSES } from '@/lib/data/seed';
import { findRoute } from '@/lib/routing/astar';

describe('Inventory & Dispatch & Fallback Parser', () => {
  it('accurately checks available stock after reservation', () => {
    const wh = structuredClone(SEED_WAREHOUSES[0]);
    wh.reserved.medicine = 170; // 180 - 170 = 10 available
    expect(getAvailableStock(wh, 'medicine')).toBe(10);
    expect(canFulfillItems(wh, { medicine: 10 })).toBe(true);
    expect(canFulfillItems(wh, { medicine: 15 })).toBe(false);
  });

  it('scores drone higher than truck for small critical medical loads', () => {
    const order = {
      id: 'ORD-T1',
      shelterId: 'SH-3',
      shelterName: 'St. Jude General Hospital',
      items: { medicine: 15 },
      urgency: 'critical' as const,
      priorityScore: 95,
      status: 'pending' as const,
      createdAtTick: 0,
    };
    const truck = SEED_VEHICLES.find((v) => v.type === 'truck')!;
    const drone = SEED_VEHICLES.find((v) => v.type === 'drone')!;
    const truckRoute = findRoute(SEED_NODES, SEED_EDGES, 'N-WH1', 'N-SH3', 'truck')!;
    const droneRoute = findRoute(SEED_NODES, SEED_EDGES, 'N-WH1', 'N-SH3', 'drone')!;

    const truckScore = scoreCandidateDispatch({ order, vehicle: truck, route: truckRoute, units: 15 });
    const droneScore = scoreCandidateDispatch({ order, vehicle: drone, route: droneRoute, units: 15 });
    expect(droneScore).toBeGreaterThan(truckScore);
  });

  it('parses free-text relief request deterministically in fallback mode', () => {
    const parsed = parseRequestFallback(
      'Urgent critical trauma at St. Jude General Hospital: send 30 medicine and 45 water immediately!',
      SEED_SHELTERS
    );
    expect(parsed.shelterId).toBe('SH-3');
    expect(parsed.urgency).toBe('critical');
    expect(parsed.items.medicine).toBe(30);
    expect(parsed.items.water).toBe(45);
    expect(parsed.mode).toBe('fallback');
  });
});
