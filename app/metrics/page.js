"use client";
import Link from "next/link";
import { useState } from "react";
import {
  Activity,
  ArrowLeft,
  Download,
  Power,
  RotateCcw,
  Pause,
  Play,
  TriangleAlert,
  Wind,
  Settings2,
} from "lucide-react";
import { useTwin } from "../Twin";
import { stage, forecast } from "../../lib/thermal.mjs";
import { start, select } from "../../lib/road.mjs";
import "./metrics.css";
const channels = [
  ["temp", "Coolant", "#6ce2ff"],
  ["oil", "Engine oil", "#ffb767"],
  ["block", "Engine block", "#ac96ff"],
];
const fmt = (v, n = 1) => Number(v).toFixed(n);
const clock = (t) =>
  [Math.floor(t / 3600), Math.floor(t / 60) % 60, Math.floor(t) % 60]
    .map((x) => String(x).padStart(2, "0"))
    .join(":");
function download(rows) {
  const fields = Object.keys(rows.at(-1));
  const content = [
    fields.join(","),
    ...rows.map((r) =>
      fields
        .map((f) => (typeof r[f] === "number" ? +r[f].toFixed(4) : r[f]))
        .join(","),
    ),
  ].join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type: "text/csv" }));
  a.download = "one1-telemetry.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function Plot({ c, rows, future }) {
  const top = Math.max(
    160,
    Math.ceil(
      Math.max(
        ...[...rows, ...future].map((r) => Math.max(r.temp, r.block, r.oil)),
      ) / 40,
    ) * 40,
  );
  const y = (v) => 180 - (v / top) * 168;
  const history = [...rows.filter((r) => r.clock >= c.clock - 180), c];
  return (
    <div className="plot">
      <svg
        viewBox="0 0 600 200"
        preserveAspectRatio="none"
        role="img"
        aria-label="Three minutes of temperature history with a two minute forecast"
      >
        <rect x="360" width="240" height="180" fill="#b4ceff08" />
        {[0, 1, 2, 3, 4].map((i) => (
          <path
            key={i}
            d={"M0 " + y((i * top) / 4) + "h600"}
            stroke="#293442"
          />
        ))}
        <path d="M360 0v180" stroke="#98aabb" strokeDasharray="3 4" />
        {channels.map(([key, , color]) => (
          <g
            key={key}
            stroke={color}
            fill="none"
            strokeWidth="2.5"
            strokeLinejoin="round"
          >
            <polyline
              points={history
                .map((r) => 360 + (r.clock - c.clock) * 2 + "," + y(r[key]))
                .join(" ")}
            />
            <polyline
              points={future
                .map((r, i) => 360 + i * 10 + "," + y(r[key]))
                .join(" ")}
              strokeDasharray="5 5"
              opacity=".8"
            />
            <circle cx="360" cy={y(c[key])} r="3.5" fill={color} />
          </g>
        ))}
      </svg>
      {[0, 1, 2, 3, 4].map((i) => (
        <small key={i} style={{ top: y((i * top) / 4) / 2 + "%" }}>
          {(i * top) / 4}°
        </small>
      ))}
      <footer>
        <span>−3 min</span>
        <span>Now</span>
        <span>+2 min</span>
      </footer>
    </div>
  );
}
function Panel({ name, items }) {
  return (
    <section>
      <h2>{name}</h2>
      {items.map(([label, value, unit]) => (
        <div className="reading" key={label}>
          <span>{label}</span>
          <b>
            {value} <small>{unit}</small>
          </b>
        </div>
      ))}
    </section>
  );
}
export default function Metrics() {
  const { game, sample: c, report, log, stream, code } = useTwin(),
    g = game.current;
  const [range, rangeSet] = useState("thermal");
  const { future, warning, warm } = forecast(c);
  const waiting = stream === "waiting",
    local = stream === "local",
    rolling = Math.abs(c.v) > 0.3,
    hot = warning !== null,
    problem = c.fault || hot || stage(c) === "High temperature";
  const rows = log.current;
  function run(op) {
    const m = g.car;
    if (op === "reset") {
      g.car = start();
      g.rate = 1;
      g.paused = false;
      log.current = [];
    }
    if (op === "pause") g.paused = !g.paused;
    if (op === "power") {
      m.on = !m.on && m.fuel > 0;
      m.bench = false;
    }
    if (op === "bench" && Math.abs(m.v) <= 0.3) {
      select(m, "P");
      m.bench = !m.bench && !m.protection;
      g.rate = 1;
      g.paused = false;
    }
    if (op === "pump") {
      m.fault = !m.fault;
      g.rate = 1;
    }
    if (typeof op === "number") g.rate = op;
    report({ ...g.car });
  }
  const state = c.protection ? "Load cut off" : stage(c);
  return (
    <main className="twinDash">
      <header>
        <Link href="/">
          <ArrowLeft /> Drive
        </Link>
        <strong>
          ONE:1 <span>/</span> DIGITAL TWIN
        </strong>
        <button
          disabled={waiting}
          title="Download telemetry CSV"
          onClick={() => download([...rows, c])}
        >
          <Download /> CSV
        </button>
      </header>
      <div className="wrap">
        <div className="intro">
          <div>
            <small className="eyebrow">
              <i />{" "}
              {waiting
                ? "WAITING FOR DRIVE"
                : stream === "stale"
                  ? "SIGNAL LOST"
                  : g.paused
                    ? "PAUSED"
                    : local
                      ? "LOCAL SIMULATION"
                      : "LIVE FROM DRIVE"}{" "}
              · {clock(c.clock)}
            </small>
            <h1>Vehicle telemetry</h1>
          </div>
          <div className="tabs">
            {["thermal", "systems"].map((v, i) => (
              <button
                key={v}
                className={range === v ? "chosen" : ""}
                onClick={() => rangeSet(v)}
              >
                {i ? <Settings2 /> : <Activity />}
                {i ? "All systems" : "Thermal"}
              </button>
            ))}
          </div>
        </div>
        <form className="pair" action="/metrics" method="get">
          <label htmlFor="pairid">Drive code</label>
          <input
            key={code}
            id="pairid"
            name="id"
            required
            pattern="[a-fA-F0-9]{8}"
            maxLength={8}
            placeholder="8 characters"
            autoComplete="off"
            defaultValue={code}
          />
          <button type="submit">Connect</button>
          {!local && <a href="/metrics?mode=local">Run standalone test</a>}
          {local && <a href="/metrics">Monitor Drive</a>}
        </form>
        {waiting ? (
          <section className="waiting">
            <h2>Waiting for live telemetry</h2>
            <p>
              {code
                ? "Listening for " +
                  code +
                  ". Keep Drive open and check the code if no readings arrive."
                : "Open Drive in another tab, or enter the code shown under Live metrics on the driving screen."}
            </p>
            <a target="_blank" rel="noopener" href="/">
              Open Drive ↗
            </a>
          </section>
        ) : (
          <>
            <div className="motion">
              {[
                ["Speed", fmt(Math.abs(c.v) * 3.6), "km/h"],
                ["Engine", fmt(c.rpm, 0), "rpm"],
                ["Gear", c.mode === "D" ? "D" + c.gear : c.mode, ""],
                ["Throttle", fmt(c.throttle * 100, 0), "%"],
                ["Brake", c.brake ? "ON" : "OFF", ""],
                ["Power", fmt(c.power, 0), "kW"],
              ].map(([label, value, unit]) => (
                <div key={label}>
                  <small>{label}</small>
                  <div>
                    {value} <small>{unit}</small>
                  </div>
                </div>
              ))}
            </div>
            {local ? (
              <div className="controls">
                <button onClick={() => run("power")} title="Toggle ignition">
                  <Power />
                  {c.on ? "Engine on" : "Engine off"}
                </button>
                <button onClick={() => run("pause")}>
                  {g.paused ? <Play /> : <Pause />}
                  {g.paused ? "Resume" : "Pause"}
                </button>
                {[1, 10, 60].map((n) => (
                  <button
                    disabled={rolling && n !== 1}
                    className={n === g.rate ? "chosen" : ""}
                    key={n}
                    onClick={() => run(n)}
                  >
                    {n}×
                  </button>
                ))}
                <button onClick={() => run("reset")}>
                  <RotateCcw /> Cold start
                </button>
              </div>
            ) : (
              <p>
                {stream === "live" ? (
                  "Live telemetry from Drive. Controls stay with the driver."
                ) : (
                  <>
                    Last sample frozen.{" "}
                    <a href="/metrics?mode=local">Start a standalone test</a>
                  </>
                )}
              </p>
            )}
            <div className="kpis">
              {channels.map(([k, label, color]) => (
                <article key={k} style={{ "--accent": color }}>
                  <small>{label}</small>
                  <div>
                    {fmt(c[k])}
                    <sup>°C</sup>
                  </div>
                  <div className="bar">
                    <i style={{ width: Math.min(100, c[k] / 1.5) + "%" }} />
                  </div>
                </article>
              ))}
            </div>
            {range === "thermal" ? (
              <div className="matrix">
                <section>
                  <div className="line">
                    <h2>Temperature history</h2>
                    <small>┄ Forecast</small>
                  </div>
                  <Plot c={c} rows={rows} future={future} />
                  <p>
                    Dashed lines project 120 seconds at the current load, speed
                    and cooling settings, before protective action.
                  </p>
                </section>
                <section className={problem ? "risk" : "normal"}>
                  <div className="line">
                    <h2>Engine condition</h2>
                    {problem ? <TriangleAlert /> : <Activity />}
                  </div>
                  <h3>{state}</h3>
                  <p aria-live="polite">
                    {c.protection
                      ? "Thermal protection active. Restore pump flow and allow the model to cool."
                      : hot
                        ? warning === 0
                          ? "Thermal limit reached. Stop the load test and restore cooling."
                          : "Thermal limit forecast in " +
                            warning +
                            " s. Reduce load and check pump flow."
                        : !c.on
                          ? "Heat continues to move from the block into the coolant and oil after shutdown."
                          : warm === 0
                            ? "Oil and coolant have reached the operating band."
                            : warm !== null
                              ? "Operating temperature expected in " +
                                warm +
                                " s."
                              : "Oil and coolant are still warming. No thermal limit forecast within two minutes."}
                  </p>
                  <p>
                    {c.fault
                      ? "Pump fault active. Flow reduced by 92.5%."
                      : c.bench
                        ? "Stationary test · 4,500 rpm with forced airflow."
                        : rolling
                          ? "Vehicle coasting. Bench controls unlock when stopped."
                          : "Start a stationary load test, then reduce pump flow to test the warning."}
                  </p>
                  {local && (
                    <div className="controls">
                      <button
                        disabled={rolling || !c.on || c.protection}
                        onClick={() => run("bench")}
                      >
                        {c.bench ? "End load test" : "Load test"}
                      </button>
                      <button onClick={() => run("pump")}>
                        {c.fault ? "Restore flow" : "Reduce flow"}
                      </button>
                    </div>
                  )}
                </section>
                <Panel
                  name="Cooling circuit"
                  items={[
                    ["Ambient air", c.ambient, "°C"],
                    ["Thermostat opening", fmt(100 * c.valve, 0), "%"],
                    ["Radiator fan", c.fan ? "On" : "Off"],
                    ["Coolant flow", fmt(c.flow), "L/min"],
                    ["Heat rejected", fmt(c.rejection), "kW"],
                  ]}
                />
                <Panel
                  name="Lubrication & heat"
                  items={[
                    ["Oil pressure", fmt(c.pressure, 2), "bar"],
                    ["Heat input", fmt(c.heat), "kW"],
                    ["Block − coolant", fmt(c.block - c.temp), "°C"],
                    ["Engine run time", clock(c.runTime)],
                    ["Engine speed", fmt(c.rpm, 0), "rpm"],
                  ]}
                />
              </div>
            ) : (
              <div className="matrix systems">
                <Panel
                  name="Powertrain"
                  items={[
                    ["Engine speed", fmt(c.rpm, 0), "rpm"],
                    ["Engine load", fmt(c.load * 100, 0), "%"],
                    ["Throttle", fmt(c.throttle * 100, 0), "%"],
                    ["Torque", fmt(c.torque), "Nm"],
                    ["Power", fmt(c.power), "kW"],
                    ["Turbo boost", fmt(c.boost, 2), "bar"],
                    ["Oil pressure", fmt(c.pressure, 2), "bar"],
                  ]}
                />
                <Panel
                  name="Drivetrain & chassis"
                  items={[
                    ["Speed", fmt(Math.abs(c.v) * 3.6), "km/h"],
                    ["Gear", c.mode === "D" ? "D" + c.gear : c.mode],
                    ["Rear wheels", fmt(c.wheel, 0), "rpm"],
                    [
                      "Front wheels",
                      fmt(
                        (c.wheel * 0.363) / 0.337 / Math.cos(c.angle || 0),
                        0,
                      ),
                      "rpm",
                    ],
                    ["Acceleration", fmt(c.acceleration, 2), "m/s²"],
                    [
                      "Steering angle",
                      fmt(((c.angle || 0) * 180) / Math.PI),
                      "°",
                    ],
                    ["Brake", c.brake ? "Applied" : "Released"],
                    ["Brake temperature", fmt(c.brakeTemp), "°C"],
                  ]}
                />
                <Panel
                  name="Fuel & electrical"
                  items={[
                    ["Fuel remaining", fmt(c.fuel, 2), "L"],
                    ["Fuel used", fmt(74 - c.fuel, 2), "L"],
                    ["Fuel rate", fmt(c.fuelRate, 2), "L/h"],
                    [
                      "Consumption",
                      Math.abs(c.v) > 1
                        ? fmt((c.fuelRate * 100) / (Math.abs(c.v) * 3.6))
                        : "—",
                      "L/100 km",
                    ],
                    ["System voltage", fmt(c.voltage), "V"],
                    ["Trip distance", fmt(c.distance / 1000, 2), "km"],
                  ]}
                />
              </div>
            )}
          </>
        )}
        <details>
          <summary>Simulation model & limits</summary>
          <p>
            All channels are estimates from a software model. No physical
            sensors or ECU are connected. The thermal model exchanges heat
            between the block, coolant, oil and air. It uses estimated heat
            capacities and flow rates. Operating temperature starts at 80°C
            coolant and 75°C oil. Demo limits are 110°C coolant, 135°C oil and
            140°C block. These are illustrative thresholds, not manufacturer
            specifications.
          </p>
          <p>
            Use 60× to watch an idle warm-up. Load test and pump changes return
            to 1×. Enter the code from the driving screen to monitor Drive. CSV
            includes up to 1,801 samples at roughly one-second simulation
            intervals. Time is in seconds, distance in metres, speed in m/s,
            temperature in °C and pressure in bar.
          </p>
        </details>
      </div>
    </main>
  );
}
