# AegisSwarm Architecture

## Why the Swarm Runs Client-Side (Vercel Serverless Design)

Vercel deploys Next.js API routes as stateless, short-lived serverless functions with read-only ephemeral filesystems and no persistent background workers or WebSocket servers. To guarantee reliable real-time multi-agent execution on Vercel:

1. **Client-Side Swarm & Tick Loop**: The `SwarmSimulationEngine` (`lib/simulation/engine.ts`), `MessageBus` (`lib/core/messageBus.ts`), all 7 agents (`lib/agents/*.ts`), and the Zustand store (`lib/core/store.ts`) execute in the browser. Simulation state persists to `localStorage` (wrapped in `try/catch`).
2. **Stateless Server Route Handlers (`app/api/**/route.ts`)**: Used strictly for:
   - Calling the Google Gemini API (`lib/ai/gemini.ts`, marked `import 'server-only'`) so `GEMINI_API_KEY` is never exposed to the client.
   - Proxying and caching Open-Meteo weather telemetry (`next: { revalidate: 600 }`).
   - Enforcing Zod input validation, short outbound timeouts, and per-IP in-memory rate limiting (`lib/ai/rateLimit.ts`).

## Message Flow

Every message on `MessageBus` follows:
```ts
{ id, type, sender, recipients, payload, timestamp, correlationId, reasoning }
```
1. `WeatherSentinelAgent` updates hazard zones & edge severities → emits `HAZARD_UPDATE` to `['route', 'dispatch', 'fleet', 'reporting']`.
2. `RoutePlannerAgent` inspects all `en_route` vehicles on `HAZARD_UPDATE` or `OPERATOR_ACTION`; if an upcoming edge is blocked, it runs A* and emits `ROUTE_CHANGED` (or `VEHICLE_ALERT` if no safe route exists).
3. `NeedsAssessmentAgent` scores pending orders (0–100) from urgency, shelter population, medical priority, hazard proximity, and wait time → emits `NEW_ORDER`.
4. `DispatchCoordinatorAgent` matches pending orders to `(warehouse, vehicle, route)`, splits oversized orders if needed, reserves inventory, and emits `DISPATCH_DECISION` (or sets `awaiting_approval` in Approval Required mode).
5. `FleetTrackerAgent` interpolates vehicle coordinates along `routeNodeIds` each tick, emits `VEHICLE_ALERT` on hazard entry, and emits `ORDER_STATUS` (`delivered`) upon arrival.
6. `InventoryAgent` audits available stock (`inventory - reserved`) and emits `LOW_STOCK` / `REBALANCE_PROPOSED`.
7. `ReportingAgent` compiles telemetry snapshots into a markdown SITREP via `/api/sitrep`.

## Routing Hazard-Weighting Formula

For each traversable edge `e` and vehicle type `v`:

$$\text{cost}(e, v) = d_e \times (1 + s_e \times 4.5)$$

where $d_e$ is edge distance in km and $s_e \in [0, 1]$ is the maximum distance-attenuated severity from active hazard zones (amplified by $1.25\times$ on `floodProne` roads during floods).

- **Ground vehicles (`truck`, `van`)**: Blocked if `e.blockedByOperator` is true, `e.roadType === 'waterway'`, or $s_e \ge 0.78$.
- **Boats (`boat`)**: Traverse `waterway` edges and flooded `floodProne` coastal/arterial roads ($0.35 \le s_e < 0.92$).
- **Drones (`drone`)**: Bypass ground blockages and fly direct point-to-point unless extreme storm severity ($s_e \ge 0.95$).

## Dispatch Scoring Formula

For each candidate `(warehouse, vehicle, route)` capable of fulfilling the order:

$$\text{score} = 100 + \text{capacityFitBonus} + 0.15 \times \text{fuelPct} - 3.5 \times \text{ETA}_{\text{ticks}} - 2.0 \times (\text{routeCost} - \text{routeDistKm})$$

- `capacityFitBonus`: `+28` for drones on small ($\le 25$ units) critical orders, `+22` for boats on water routes, `+12` for standard fit.
