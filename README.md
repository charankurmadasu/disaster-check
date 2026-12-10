# AegisSwarm — Autonomous Emergency Response & Supply Chain Logistics Swarm

![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?logo=typescript)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-38bdf8?logo=tailwindcss)
![Vercel](https://img.shields.io/badge/Deployed_on-Vercel-000000?logo=vercel)
![License: MIT](https://img.shields.io/badge/License-MIT-emerald)

**Live Demo:** `https://aegis-swarm.vercel.app` *(replace with your Vercel URL after deploying)*

## Problem Statement

During cyclones, flash floods, and infrastructure collapses, emergency relief supply chains break down because weather telemetry, warehouse inventory, fleet status, and road blockages live in disconnected silos. **AegisSwarm** coordinates essential supply distribution autonomously through a collaborative network of 7 specialized AI agents that monitor live weather and hazards, prioritize shelter and hospital needs, compute hazard-weighted multimodal routes (trucks, vans, boats, drones), and explain every dispatch decision.

## Key Features

- **7-Agent Collaborative Swarm**: Loosely coupled agents communicating over a typed publish/subscribe message bus with live reasoning logs and per-agent on/off toggles.
- **Hazard-Weighted A* Multimodal Routing**: Real-time pathfinding over a 24-node, 46-edge coastal road & waterway graph. Automatically switches to boats on flooded routes and drones for critical medical payloads.
- **Interactive Tactical Map (React-Leaflet + OpenStreetMap)**: Animated vehicles, translucent hazard circles, warehouse/hospital popups, and click-to-block road segments.
- **Gemini AI + Deterministic Fallback**: Natural-language request parsing (`/api/parse-request`), dispatch justifications (`/api/explain`), and markdown SITREPs (`/api/sitrep`) powered by Gemini Flash with zero-crash rule-based fallbacks when `GEMINI_API_KEY` is omitted.
- **Human-in-the-Loop Controls**: Toggle between **Full Autonomous** and **Approval Required** modes, trigger 3 disaster scenarios, or run the scripted **3-Minute Demo**.
- **100% Vercel Serverless Compatible**: Client-side swarm & simulation engine + stateless Next.js App Router API routes.

## Architecture

```mermaid
flowchart LR
  UI["Command Center UI (Zustand + Leaflet)"] --> Engine["Client Simulation Engine"]
  Engine --> Bus["Typed In-Browser Message Bus"]
  Bus --> W["Weather Sentinel"]
  Bus --> F["Fleet Tracker"]
  Bus --> I["Inventory Agent"]
  Bus --> N["Needs Assessment"]
  Bus --> R["Route Planner (A*)"]
  Bus --> D["Dispatch Coordinator"]
  Bus --> Rep["Reporting Agent"]
  W -->|GET /api/weather| OM["Open-Meteo API"]
  N -->|POST /api/parse-request| Gem["Gemini Flash / Fallback"]
  D -->|POST /api/explain| Gem
  Rep -->|POST /api/sitrep| Gem
```

## Swarm Agents

| Agent | Responsibility | Key Messages |
| :--- | :--- | :--- |
| **Weather Sentinel** | Fetches Open-Meteo telemetry, moves cyclone/flood hazards, updates edge severities | `HAZARD_UPDATE` |
| **Fleet Tracker** | Interpolates vehicle positions along routes, detects hazard entry, logs deliveries | `FLEET_UPDATE`, `VEHICLE_ALERT` |
| **Inventory Agent** | Audits warehouse stock, reserves/consumes supplies, proposes rebalancing | `LOW_STOCK`, `REBALANCE_PROPOSED` |
| **Needs Assessment** | Parses free-text shelter/hospital requests and scores priority (0–100) | `NEW_ORDER` |
| **Route Planner** | Runs hazard-weighted A* and re-plans active routes when roads flood or block | `ROUTE_CHANGED` |
| **Dispatch Coordinator** | Matches orders to warehouse + vehicle + route, splits oversized loads, explains | `DISPATCH_DECISION`, `ORDER_STATUS` |
| **Reporting Agent** | Compiles live markdown Situation Reports (SITREPs) | `SITREP_READY` |

## Tech Stack

- **Framework**: Next.js (App Router), React 19, TypeScript (strict)
- **Styling & Icons**: Tailwind CSS v4, `lucide-react`
- **Map & Charts**: `react-leaflet`, `leaflet`, OpenStreetMap tiles, `recharts`
- **State & Validation**: `zustand`, `zod`
- **AI & Weather**: `@google/genai` (`gemini-2.5-flash`), Open-Meteo API
- **Testing**: `vitest`

## Local Setup

```bash
git clone https://github.com/<your-username>/aegis-swarm.git
cd aegis-swarm
npm install
cp .env.example .env.local   # Optional: add GEMINI_API_KEY
npm run dev
```

Open `http://localhost:3000`.

## Environment Variables

| Variable | Required | Description |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | No (optional) | Google Gemini API key for live AI parsing, explanations, and SITREPs. Without it, the app runs in **AI fallback mode** using deterministic rule-based logic. |

## Deploy to Vercel

1. Push this repository to GitHub.
2. Go to [vercel.com/new](https://vercel.com/new) and import your repository.
3. Keep framework preset as **Next.js** and root directory as `./`.
4. *(Optional)* Add `GEMINI_API_KEY` under **Settings → Environment Variables**.
5. Click **Deploy**.

## Demo Walkthrough

1. Click **Launch Command Center** (or **Run 3-Min Guided Demo** from the landing page).
2. Watch **Phase 1 (Cyclone Landfall)** spawn a moving storm hazard and queue coastal shelter orders.
3. Watch **Phase 2 (Drone Medevac)** dispatch a drone to Northgate Trauma Center.
4. Watch **Phase 3 (Flash Flood)** flood coastal roads so **Route Planner** routes boats over waterways.
5. Watch **Phase 4 (Bridge Collapse + Breakdown)** force live re-routing and order re-assignment.
6. Click **SITREP** to generate a live operational briefing.

## Screenshots

- *Landing Hero (`/`)* — *(Add screenshot after deployment)*
- *Command Center Map & Swarm Feed (`/dashboard`)* — *(Add screenshot after deployment)*
- *SITREP Modal & Orders Kanban* — *(Add screenshot after deployment)*

## Future Scope

- Real-time GTFS/traffic feed integration and multi-region switching.
- Persistent multi-operator collaboration via Supabase or Upstash Redis.
- Automated drone battery swap stations and fuel convoy scheduling.

## Team

- **Hackathon Team AegisSwarm** — Full-Stack & Multi-Agent Architecture
