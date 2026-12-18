"use client";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { start, tick, select } from "../lib/road.mjs";
const Context = createContext(null);
export const useTwin = () => useContext(Context);
export default function Twin({ children }) {
  const path = usePathname();
  const game = useRef({ car: start(), view: 0, paused: false, rate: 1 }),
    keys = useRef({}),
    log = useRef([]),
    [sample, report] = useState(start),
    [stream, setStream] = useState("local");
  const watch = path === "/metrics";
  useEffect(() => {
    const g = game.current;
    keys.current = {};
    if (!watch) {
      g.rate = 1;
      if (g.car.bench) {
        g.car.bench = false;
        select(g.car, "D");
      }
    }
    g.info = false;
    g.eye = g.prev = null;
    let ch =
      typeof BroadcastChannel !== "undefined"
        ? new BroadcastChannel("one-twin-v1")
        : null;
    let last = performance.now(),
      shown = -1,
      heard = 0,
      source = "",
      state = "local";
    const change = (s) => {
      state = s;
      setStream(s);
    };
    change("local");
    if (!g.id) g.id = Math.random().toString(36).slice(2);
    const record = (c) => {
      const rows = log.current;
      if (rows.at(-1)?.clock > c.clock) rows.length = 0;
      if (!rows.length || c.clock - rows.at(-1).clock >= 0.999) {
        rows.push({ ...c });
        if (rows.length > 1801) rows.shift();
      }
    };
    if (watch && ch)
      ch.onmessage = ({ data }) => {
        if (
          !data?.id ||
          data.id === g.id ||
          !data.car ||
          (source && source !== data.id && state === "live")
        )
          return;
        if (source !== data.id) log.current = [];
        source = data.id;
        heard = performance.now();
        change("live");
        g.car = data.car;
        g.paused = data.paused;
        g.rate = 1;
        record(g.car);
        report({ ...g.car });
      };
    const timer = setInterval(() => {
      const now = performance.now(),
        dt = Math.min(0.5, (now - last) / 1000);
      last = now;
      if (watch && source) {
        if (now - heard > 3200 && state !== "stale") {
          change("stale");
          g.paused = true;
          report({ ...g.car });
        }
        if (g.detach) {
          g.detach = false;
          source = "";
          change("local");
          g.paused = false;
          ch?.close();
          ch = null;
        } else return;
      }
      const c = g.car;
      if (!g.paused) {
        let rest = dt * g.rate;
        while (rest > 0) {
          let h = Math.min(rest, g.rate === 1 ? 1 / 120 : 0.04);
          tick(c, keys.current, h);
          rest -= h;
          record(c);
        }
      }
      if (now - shown >= (watch ? 200 : 100)) {
        shown = now;
        report({ ...c });
        if (path === "/")
          ch?.postMessage({ id: g.id, car: c, paused: g.paused });
      }
    }, 20);
    return () => {
      clearInterval(timer);
      ch?.close();
      keys.current = {};
    };
  }, [path, watch]);
  return (
    <Context.Provider value={{ game, keys, log, sample, report, stream }}>
      {children}
    </Context.Provider>
  );
}
