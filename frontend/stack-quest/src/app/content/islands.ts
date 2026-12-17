import { CodexPage, Island, Item, validateItem } from './model';
import ComponentGroveItems from '../../content/islands/component-grove/items.json';
import ComponentGroveCodex from '../../content/islands/component-grove/codex.json';
import SignalSpireItems from '../../content/islands/signal-spire/items.json';
import SignalSpireCodex from '../../content/islands/signal-spire/codex.json';
import RxjsRiverItems from '../../content/islands/rxjs-river/items.json';
import RxjsRiverCodex from '../../content/islands/rxjs-river/codex.json';
import RouterRuinsItems from '../../content/islands/router-ruins/items.json';
import RouterRuinsCodex from '../../content/islands/router-ruins/codex.json';
import DotnetForgeItems from '../../content/islands/dotnet-forge/items.json';
import DotnetForgeCodex from '../../content/islands/dotnet-forge/codex.json';
import DataDepthsItems from '../../content/islands/data-depths/items.json';
import DataDepthsCodex from '../../content/islands/data-depths/codex.json';
import BridgeOfRequestsItems from '../../content/islands/bridge-of-requests/items.json';
import BridgeOfRequestsCodex from '../../content/islands/bridge-of-requests/codex.json';
import SkyTowerItems from '../../content/islands/sky-tower/items.json';
import SkyTowerCodex from '../../content/islands/sky-tower/codex.json';
import HallOfVoicesItems from '../../content/islands/hall-of-voices/items.json';
import HallOfVoicesCodex from '../../content/islands/hall-of-voices/codex.json';

const std = (n1: string, n2: string, n3: string): Island['levels'] => [
  { n: 1, name: n1, kind: 'normal' },
  { n: 2, name: n2, kind: 'normal' },
  { n: 3, name: n3, kind: 'normal' },
  { n: 4, name: 'Code Forge', kind: 'forge' },
  { n: 5, name: 'The Rift', kind: 'rift' },
];

export const ISLANDS: Island[] = [
  { id: 'component-grove', num: 1, name: 'Component Grove', theme: 'green forest of glowing tree-nodes', topics: 'TS fundamentals, components, templates, binding, control flow, inputs/outputs, standalone', color: 0x4f9d5d, accent: 0xb8f28a, requires: [], levels: std('Roots of TypeScript', 'Template Canopy', 'Inputs & Outputs'), story: 'The Grove was the first thing the Bug Swarm touched. Its tree-nodes once grew perfect components; now their roots are tangled and their templates won\'t render. Learn the roots (TypeScript), then the canopy (templates), and the trees will glow again.' },
  { id: 'signal-spire', num: 2, name: 'Signal Spire', theme: 'crystal tower with pulses between nodes', topics: 'signals, computed, effect, linkedSignal, zoneless, OnPush, lifecycle', color: 0x6b7fd6, accent: 0xc8d4ff, requires: ['component-grove'], levels: std('First Pulse', 'Derived Crystals', 'Zoneless Summit'), story: 'Up here, every crystal used to pulse the moment its neighbour changed. The Swarm cut the threads, so values go stale and nobody knows. Signals are those threads. Re-link them, and the Spire lights up without anyone shaking the whole tower.' },
  { id: 'rxjs-river', num: 3, name: 'RxJS River', theme: 'streams merging and splitting', topics: 'Observables, Subjects, flattening operators, errors, toSignal, HttpClient, interceptors, leaks', color: 0x2f8fb0, accent: 0x9be7ff, requires: ['signal-spire'], levels: std('Headwaters', 'Rapids of Flattening', 'Leaky Delta'), story: 'The River carries every event in the Citadel: clicks, timers, HTTP replies. Bugs have dammed some streams and flooded others. You\'ll learn to merge, split and switch currents, and to close the taps you open, or the delta leaks.' },
  { id: 'router-ruins', num: 4, name: 'Router Ruins', theme: 'ancient paths and gates', topics: 'routing, lazy loading, guards, resolvers, DI hierarchy, tokens, defer, SSR', color: 0xa38a5f, accent: 0xf2dca2, requires: ['rxjs-river'], levels: std('Old Roads', 'Gatekeepers', 'Injector Vaults'), story: 'These roads once led every traveller to the right gate. Now paths loop and guards let anyone through. Rebuild the routes, post honest gatekeepers, and wake the injector vaults that hand each district the tools it needs.' },
  { id: 'dotnet-forge', num: 5, name: '.NET Forge', theme: 'volcanic forge and anvils', topics: 'C#, async/await, LINQ, generics, records, DI lifetimes, middleware, minimal APIs', color: 0xb0482f, accent: 0xffb067, requires: ['signal-spire'], levels: std('Anvil of C#', 'Async Embers', 'Pipeline Bellows'), story: 'Across the sea, the Forge makes everything the Citadel\'s servers run on. Its fires sputter: async calls block, services live too long or too short. Hammer out clean C#, keep the pipeline flowing, and the anvils ring again.' },
  { id: 'data-depths', num: 6, name: 'Data Depths', theme: 'cavern of table crystals', topics: 'EF Core, migrations, tracking, N+1, joins, indexes, transactions', color: 0x5a4a8a, accent: 0xd0a8ff, requires: ['signal-spire'], levels: std('Entity Caves', 'Query Tunnels', 'Transaction Core'), story: 'Deep below, the crystals hold every record the Citadel ever saved. The Swarm makes them answer slowly, one row at a time. Learn how EF Core talks to the database and the Depths will answer in a single breath.' },
  { id: 'bridge-of-requests', num: 7, name: 'Bridge of Requests', theme: 'a long bridge between two shores', topics: 'REST, status codes, CORS, JWT, validation, SignalR, error contracts, versioning', color: 0x7a7f88, accent: 0xe6eef7, requires: ['signal-spire'], levels: std('Toll of Verbs', 'Guarded Span', 'Live Wires'), story: 'This Bridge joins the browser shore to the server shore. Every request crosses it. Bugs forge passes, mumble the wrong status codes and block honest travellers. Teach the Bridge to speak HTTP clearly and check every pass.' },
  { id: 'sky-tower', num: 8, name: "Sky Architect's Tower", theme: 'cloud tower and blueprints', topics: 'caching, pagination, rate limiting, queues, scaling, Nx, testing strategy', color: 0x8fb7d9, accent: 0xffffff, requires: ['router-ruins', 'bridge-of-requests'], levels: std('Blueprint Hall', 'Scaling Stairs', 'Queue Rooftop'), story: 'From the Tower, the architects plan for a Citadel ten times its size. Caches, queues and limits are their tools. Here you stop asking \'does it work?\' and start asking \'does it still work when everyone arrives at once?\'' },
  { id: 'hall-of-voices', num: 9, name: 'Hall of Voices', theme: 'amphitheatre', topics: 'STAR stories, hard bugs, migrations, project storytelling', color: 0xc98bb0, accent: 0xffd6ec, requires: ['sky-tower'], levels: std('The STAR Stage', 'Echo of Bugs', 'Migration Tales'), story: 'Knowing is half of an interview. Telling is the other half. In the Hall, your past projects become stories: situation, task, action, result. Speak them aloud until they come out clear and calm.' },
  { id: 'final-panel', num: 10, name: 'The Final Panel', theme: 'throne room', topics: '45-minute mixed mock interview across every island', color: 0xd4af37, accent: 0xfff1b0, requires: ['component-grove', 'signal-spire', 'rxjs-river', 'router-ruins', 'dotnet-forge', 'data-depths', 'bridge-of-requests', 'sky-tower', 'hall-of-voices'], levels: [], story: 'The Panel waits in the throne room: forty-five minutes, every island at once. No new lessons here. Only what you have truly remembered. When you\'re ready, the doors will open.' },
];

export const ITEMS: Item[] = [...(ComponentGroveItems as Item[]), ...(SignalSpireItems as Item[]), ...(RxjsRiverItems as Item[]), ...(RouterRuinsItems as Item[]), ...(DotnetForgeItems as Item[]), ...(DataDepthsItems as Item[]), ...(BridgeOfRequestsItems as Item[]), ...(SkyTowerItems as Item[]), ...(HallOfVoicesItems as Item[])];
export const CODEX: CodexPage[] = [...(ComponentGroveCodex as CodexPage[]), ...(SignalSpireCodex as CodexPage[]), ...(RxjsRiverCodex as CodexPage[]), ...(RouterRuinsCodex as CodexPage[]), ...(DotnetForgeCodex as CodexPage[]), ...(DataDepthsCodex as CodexPage[]), ...(BridgeOfRequestsCodex as CodexPage[]), ...(SkyTowerCodex as CodexPage[]), ...(HallOfVoicesCodex as CodexPage[])];

const problems = ITEMS.flatMap(validateItem);
if (problems.length) console.error('Content problems:', problems);

export const islandById = (id: string) => ISLANDS.find((i) => i.id === id);
export const itemById = (id: string) => ITEMS.find((i) => i.id === id);
export const codexById = (id: string) => CODEX.find((c) => c.id === id);
export const itemsFor = (island: string, level?: number) =>
  ITEMS.filter((i) => i.island === island && (level === undefined || i.level === level));
