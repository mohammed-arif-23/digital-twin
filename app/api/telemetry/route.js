import { start } from "../../../lib/road.mjs";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// One short-lived latest sample per drive. Never replay another driver's data.
const rooms = (globalThis.oneTwinRooms ??= new Map());
const valid = (id) => /^[A-F0-9]{8}$/.test(id);
const schema = { ...start(), angle: 0 };
const headers = { "Cache-Control": "no-store, no-transform" };
function roomFor(id) {
  const now = Date.now();
  for (const [key, r] of rooms)
    if (!r.clients.size && now - r.updated > 30000) rooms.delete(key);
  if (!rooms.has(id) && rooms.size < 512)
    rooms.set(id, { clients: new Set(), updated: now, seq: -1 });
  return rooms.get(id);
}
export async function POST(req) {
  if (
    !req.headers.get("content-type")?.startsWith("application/json") ||
    Number(req.headers.get("content-length")) > 8192
  )
    return new Response(null, { status: 400 });
  const body = await req.json().catch(() => null);
  if (
    !body ||
    !valid(body.id) ||
    typeof body.id !== "string" ||
    !Number.isSafeInteger(body.seq) ||
    typeof body.paused !== "boolean" ||
    !body.car
  )
    return new Response(null, { status: 400 });
  const car = {};
  for (const [k, initial] of Object.entries(schema)) {
    const v = body.car[k] ?? (k === "angle" ? 0 : undefined);
    if (
      typeof v !== typeof initial ||
      (typeof v === "number" && (!Number.isFinite(v) || Math.abs(v) > 1e11)) ||
      (k === "mode" && !/^[PRND1-7]$/.test(v))
    )
      return new Response(null, { status: 400 });
    car[k] = v;
  }
  const room = roomFor(body.id);
  if (!room) return new Response(null, { status: 503 });
  if (body.seq > room.seq) {
    room.updated = Date.now();
    room.seq = body.seq;
    room.event =
      "data: " +
      JSON.stringify({ id: body.id, seq: body.seq, paused: body.paused, car }) +
      "\n\n";
    for (const send of room.clients) send(room.event);
  }
  return new Response(null, { status: 204 });
}
export function GET(request) {
  const id = new URL(request.url).searchParams.get("id");
  if (!valid(id)) return new Response(null, { status: 400 });
  const room = roomFor(id);
  if (!room || room.clients.size >= 16)
    return new Response(null, { status: 503 });
  const enc = new TextEncoder();
  let cleanup;
  const stream = new ReadableStream(
    {
      start(controller) {
        const send = (msg) => {
          try {
            if (controller.desiredSize > 0) controller.enqueue(enc.encode(msg));
          } catch {
            cleanup();
          }
        };
        const heartbeat = setInterval(() => send(": heartbeat\n\n"), 8000);
        cleanup = () => {
          clearInterval(heartbeat);
          room.clients.delete(send);
          request.signal.removeEventListener("abort", cleanup);
          try {
            controller.close();
          } catch {}
        };
        request.signal.addEventListener("abort", cleanup, { once: true });
        room.clients.add(send);
        send("retry: 1000\n\n");
        if (room.event && Date.now() - room.updated < 2500) send(room.event);
      },
      cancel() {
        cleanup();
      },
    },
    { highWaterMark: 8 },
  );
  return new Response(stream, {
    headers: {
      ...headers,
      "Content-Type": "text/event-stream",
      "X-Accel-Buffering": "no",
    },
  });
}
