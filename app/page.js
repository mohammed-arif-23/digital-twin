"use client";

import { useTwin } from "./Twin";
import { stage } from "../lib/thermal.mjs";
import dynamic from "next/dynamic";
import { useRef, useEffect, useState } from "react";
import {
  Pause,
  Play,
  Camera,
  RotateCcw,
  Power,
  Info,
  ChevronLeft,
  ChevronRight,
  Gauge,
  Fuel,
  Thermometer,
  Disc3,
  X,
} from "lucide-react";
import { start, select, length, bendDistance } from "../lib/road.mjs";
import "./studio.css";
const Studio = dynamic(() => import("./Studio"), { ssr: false });
const directions = {
  w: "up",
  arrowup: "up",
  s: "down",
  arrowdown: "down",
  a: "left",
  arrowleft: "left",
  d: "right",
  arrowright: "right",
  " ": "down",
};
const views = ["Chase", "Hood", "Quarter", "Engine"];
export default function Home() {
  const { game, keys, log, sample: c, report, code, relay } = useTwin();
  const audio = useRef();
  const [info, show] = useState(false),
    [, draw] = useState(0);
  const g = game.current;
  function sound() {
    if (audio.current || !window.AudioContext) return;
    const ctx = new AudioContext(),
      gain = ctx.createGain(),
      osc = ctx.createOscillator(),
      filter = ctx.createBiquadFilter();
    osc.type = "sawtooth";
    filter.frequency.value = 420;
    gain.gain.value = 0;
    osc.connect(filter).connect(gain).connect(ctx.destination);
    osc.start();
    audio.current = { ctx, osc, gain };
  }
  function action(k) {
    sound();
    if (k === "help") {
      g.info = !g.info;
      show(g.info);
      if (g.info) g.oldPause = g.paused;
      g.paused = g.info || g.oldPause;
    } else if (g.info) return;
    else if (k === "pause") g.paused = !g.paused;
    else if (k === "reset") {
      g.car = start();
      log.current = [];
      g.paused = false;
      g.view = 0;
      g.eye = g.prev = null;
    } else if (k === "power") {
      if (g.car.fuel) g.car.on = !g.car.on;
    } else if (k === "camera") g.view = (g.view + 1) % 4;
    else select(g.car, k);
    if (g.paused || k === "reset" || k === "power") keys.current = {};
    report({ ...g.car });
    draw((n) => n + 1);
  }
  useEffect(() => {
    const press = (e) => {
      const k = e.key.toLowerCase();
      if (k === "escape" && g.info) {
        action("help");
        return;
      }
      if (g.info || e.ctrlKey || e.altKey || e.metaKey) return;
      if (directions[k]) {
        e.preventDefault();
        sound();
        keys.current[directions[k]] = true;
      } else if (!e.repeat) {
        const act = {
          e: "power",
          r: "reset",
          c: "camera",
          p: "P",
          n: "N",
          f: "D",
          b: "R",
          enter: "pause",
        }[k];
        if (act || /^[1-7]$/.test(k)) {
          e.preventDefault();
          action(act || k);
        }
      }
    };
    const release = (e) => delete keys.current[directions[e.key.toLowerCase()]];
    const blur = () => {
      keys.current = {};
      draw((n) => n + 1);
    };
    window.addEventListener("keydown", press);
    window.addEventListener("keyup", release);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", press);
      window.removeEventListener("keyup", release);
      window.removeEventListener("blur", blur);
      audio.current?.ctx.close();
      audio.current = null;
    };
  }, []);
  useEffect(() => {
    const a = audio.current;
    if (a) {
      a.osc.frequency.setTargetAtTime(c.rpm / 30, a.ctx.currentTime, 0.045);
      a.gain.gain.setTargetAtTime(
        c.on && !g.paused ? 0.014 + c.power * 0.00004 : 0,
        a.ctx.currentTime,
        0.05,
      );
    }
  }, [c, g.paused]);
  const pedal = (id, label) => (
    <button
      aria-label={id}
      className={id}
      onPointerDown={(e) => {
        sound();
        e.currentTarget.setPointerCapture(e.pointerId);
        keys.current[id] = true;
      }}
      onLostPointerCapture={() => delete keys.current[id]}
      onPointerUp={() => delete keys.current[id]}
      onPointerCancel={() => delete keys.current[id]}
    >
      {label}
    </button>
  );
  const bend = bendDistance(c.s);
  const p = ((((c.s - 45) % length) + length) % length) / length;
  return (
    <main className="race" onContextMenu={(e) => e.preventDefault()}>
      <div className="scene">
        <Studio game={game} keys={keys} report={report} />
      </div>
      <header>
        <div>
          <small>KOENIGSEGG</small>
          <h1>
            ONE<span>:</span>1
          </h1>
        </div>
        <div className="actions">
          {[
            ["power", Power],
            ["camera", Camera],
            ["reset", RotateCcw],
            ["pause", g.paused ? Play : Pause],
            ["help", Info],
          ].map(([k, I]) => (
            <button
              key={k}
              title={k === "camera" ? views[g.view] + " · Change camera" : k}
              aria-label={k}
              onClick={() => action(k)}
              className={k === "power" && c.on ? "lit" : ""}
            >
              <I />
            </button>
          ))}
        </div>
      </header>
      <div className="course">
        <small>
          {bend < 0
            ? "TURN RIGHT ↱"
            : bend < 350
              ? "↱ RIGHT " + Math.ceil(bend) + " m"
              : "ALPINE CIRCUIT"}
          　 /　 LAP {String(c.lap + 1).padStart(2, "0")}
        </small>
        <div>
          <i style={{ width: p * 100 + "%" }} />
        </div>
      </div>
      <div className="stats">
        {[
          [Gauge, Math.round(c.power), "kW"],
          [Disc3, Math.round(c.wheel), "wheel rpm"],
          [Thermometer, c.temp.toFixed(1), "°C"],
          [Fuel, c.fuel.toFixed(1), "L"],
        ].map(([Icon, v, u]) => (
          <div key={u}>
            <Icon
              style={
                u === "°C"
                  ? {
                      color:
                        "hsl(" +
                        Math.max(0, 200 - (c.temp - 80) * 8) +
                        " 95% 63%)",
                    }
                  : {}
              }
            />
            <b>{v}</b>
            <small>{u}</small>
          </div>
        ))}
      </div>
      <a
        target="_blank"
        rel="noopener"
        href={code ? "/metrics?id=" + code : "/metrics"}
        className="twLink"
      >
        Live metrics ↗ <span>{c.protection ? "Load cut off" : stage(c)}</span>
        <span className="pairCode">
          {relay === "offline" ? "Tab only" : code}
        </span>
      </a>
      <section className="cluster">
        <div>
          <em>{c.mode === "D" ? "D" + c.gear : c.mode}</em>
          <strong>
            {String(Math.round(Math.abs(c.v) * 3.6)).padStart(3, "0")}
          </strong>
          <small>KM/H</small>
        </div>
        <div className="rpm">
          <i style={{ width: c.rpm / 82.5 + "%" }} />
        </div>
        <small>
          {Math.round(c.rpm)} RPM　 /　 {views[g.view].toUpperCase()}
        </small>
      </section>
      <div className="gears">
        {["P", "R", "N", "D", "1", "2", "3", "4", "5", "6", "7"].map((k) => (
          <button
            key={k}
            className={c.mode === k ? "selected" : ""}
            onClick={() => action(k)}
          >
            {k}
          </button>
        ))}
      </div>
      <div className="leftPad">
        {pedal("left", <ChevronLeft />)}
        {pedal("right", <ChevronRight />)}
      </div>
      <div className="rightPad">
        {pedal("down", "BRAKE")}
        {pedal("up", "GAS")}
      </div>
      <div className="hint">
        WASD / Arrows　 Drive　　 C　 Camera　　 R　 Reset
      </div>
      {!info && (g.paused || !c.on || g.view === 3) && (
        <button
          className="status"
          onClick={() =>
            action(
              g.paused
                ? "pause"
                : !c.fuel
                  ? "reset"
                  : !c.on
                    ? "power"
                    : "camera",
            )
          }
        >
          {g.paused
            ? "Resume drive"
            : !c.fuel
              ? "Reset to refuel"
              : !c.on
                ? "Start engine"
                : "Engine block · " + c.block.toFixed(1) + "°C"}
        </button>
      )}
      {info && (
        <div className="overlay">
          <section>
            <button aria-label="Close" onClick={() => action("help")}>
              <X />
            </button>
            <h2>Koenigsegg One:1</h2>
            <p>
              5.0 L twin-turbo V8 · 1,000 kW at 7,500 rpm · 1,371 Nm · 7-speed
              dual clutch
            </p>
            <p>
              Drive with WASD, arrow keys or the touch pedals. Brake before the
              bends. Stop before selecting reverse or park. D shifts
              automatically. Use 1–7 for manual gears.
            </p>
            <p>
              E engine · B reverse · F drive · P park · N neutral · C camera · R
              reset · Enter pause
            </p>
            <p>
              Engine view overlays eight simulated cylinders. It uses blue for
              cool and red for hot. Wheel RPM reads the rear axle. Telemetry,
              sound and handling are simulated.
            </p>
            <a href="https://www.koenigsegg.com/index.php/technical-specifications-one1">
              Vehicle specifications
            </a>
            <p>
              <a href="https://sketchfab.com/3d-models/2014-koenigsegg-one-1-d21c0d3ee5094938889a26d7215b91e5">
                2014 Koenigsegg One-1 by Ddiaz Design
              </a>
              . Rescaled, regrouped and recoloured under{" "}
              <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/">
                CC BY-NC-SA 4.0
              </a>
              .
            </p>
          </section>
        </div>
      )}
    </main>
  );
}
