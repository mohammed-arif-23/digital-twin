"use client";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { start, tick, select } from "../lib/road.mjs";
const Context = createContext(null);
export const useTwin = () => useContext(Context);
export default function Twin({ children }) {
  const path = usePathname(),
    watch = path === "/metrics";
  const game = useRef({ car: start(), view: 0, paused: false, rate: 1 }),
    keys = useRef({}),
    log = useRef([]);
  const [sample, report] = useState(start),
    [stream, setStream] = useState("waiting"),
    [code, setCode] = useState(""),
    [relay, setRelay] = useState("connecting");
  useEffect(() => {
    const g = game.current;
    keys.current = {};
    if (path !== "/" && !watch) return;
    const query = new URLSearchParams(location.search);
    const requested = (query.get("id") || "").toUpperCase();
    const local = watch && query.get("mode") === "local";
    const id = watch
      ? requested
      : Array.from(crypto.getRandomValues(new Uint8Array(4)), (n) =>
          n.toString(16).padStart(2, "0"),
        )
          .join("")
          .toUpperCase();
    let state = local ? "local" : watch ? "waiting" : "drive",
      source = id,
      lastSeq = -1,
      seq = 0,
      heard = 0,
      busy = false,
      nextPost = 0,
      alive = true;
    setStream(state);
    setCode(id);
    setRelay("connecting");
    g.paused = false;
    g.rate = 1;
    g.eye = g.prev = null;
    g.info = false;
    if (!watch && g.car.bench) {
      g.car.bench = false;
      select(g.car, "D");
    }
    const record = (c) => {
      const rows = log.current;
      if (rows.at(-1)?.clock > c.clock) rows.length = 0;
      if (!rows.length || c.clock - rows.at(-1).clock >= 0.999) {
        rows.push({ ...c });
        if (rows.length > 1801) rows.shift();
      }
    };
    const ch =
      !local && typeof BroadcastChannel !== "undefined"
        ? new BroadcastChannel("one-twin-v2")
        : null;
    const accept = (data) => {
      if (
        !alive ||
        !data?.car ||
        !data.id ||
        (source && source !== data.id) ||
        data.seq <= lastSeq
      )
        return;
      if (lastSeq === -1) {
        log.current = [];
        setCode(data.id);
      }
      source = data.id;
      lastSeq = data.seq;
      heard = performance.now();
      state = "live";
      setStream(state);
      g.car = data.car;
      g.paused = data.paused;
      record(g.car);
      report({ ...g.car });
    };
    let feed;
    if (watch && !local) {
      if (ch) ch.onmessage = (e) => accept(e.data);
      if (/^[A-F0-9]{8}$/.test(id) && typeof EventSource !== "undefined") {
        feed = new EventSource("/api/telemetry?id=" + id);
        feed.onmessage = (e) => accept(JSON.parse(e.data));
      }
    }
    let last = performance.now(),
      shown = -1;
    const timer = setInterval(() => {
      const now = performance.now(),
        dt = Math.min(0.5, (now - last) / 1000);
      last = now;
      if (watch && !local) {
        if (state === "live" && now - heard > 3200) {
          state = "stale";
          setStream(state);
          g.paused = true;
          report({ ...g.car });
        }
        return;
      }
      const c = g.car;
      if (!g.paused) {
        let rest = dt * g.rate;
        while (rest > 0) {
          const h = Math.min(rest, g.rate === 1 ? 1 / 120 : 0.04);
          tick(c, keys.current, h);
          rest -= h;
          record(c);
        }
      }
      if (now - shown < (watch ? 200 : 100)) return;
      shown = now;
      report({ ...c });
      if (watch) return;
      const packet = { id, seq: ++seq, paused: g.paused, car: c };
      ch?.postMessage(packet);
      // Drop superseded network samples instead of queuing them behind slow requests.
      if (busy || now < nextPost) return;
      busy = true;
      nextPost = now + 190;
      const abort = new AbortController(),
        timeout = setTimeout(() => abort.abort(), 2600);
      fetch("/api/telemetry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(packet),
        signal: abort.signal,
      })
        .then((r) => {
          if (!r.ok) throw Error();
          if (alive) setRelay("online");
        })
        .catch(() => {
          nextPost = performance.now() + 1200;
          if (alive) setRelay("offline");
        })
        .finally(() => {
          clearTimeout(timeout);
          busy = false;
        });
    }, 20);
    return () => {
      alive = false;
      clearInterval(timer);
      ch?.close();
      feed?.close();
      keys.current = {};
    };
  }, [path, watch]);
  return (
    <Context.Provider
      value={{ game, keys, log, sample, report, stream, code, relay }}
    >
      {children}
    </Context.Provider>
  );
}
