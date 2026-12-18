"use client";
import dynamic from "next/dynamic";
import { useState, useEffect } from "react";
import {
  Activity,
  Orbit,
  Lightbulb,
  Scan,
  Pause,
  Play,
  Thermometer,
  Fuel,
  Gauge,
  ArrowUpRight,
  AudioLines,
  RotateCcw,
} from "lucide-react";
import "./studio.css";
const Studio = dynamic(() => import("./Studio"), { ssr: false });
const initial = {
  time: 0,
  data: Array.from(
    { length: 61 },
    (_, i) => 88 + Math.sin((i - 60) / 6) * 0.45,
  ),
  fault: false,
};
export default function Twin() {
  const [sim, set] = useState(initial),
    [pause, stop] = useState(false),
    [lights, light] = useState(true),
    [pins, pin] = useState(false),
    [view, cam] = useState({ i: 0 });
  useEffect(() => {
    if (pause) return;
    const id = setInterval(
      () =>
        set((s) => {
          const t = s.time + 1,
            v = s.data.at(-1);
          const next = s.fault
            ? Math.min(114, v + 0.48 + 0.06 * Math.sin(t))
            : v + (88 - v) * 0.12 + 0.074 * Math.cos(t / 6);
          return { ...s, time: t, data: [...s.data.slice(1), next] };
        }),
      500,
    );
    return () => clearInterval(id);
  }, [pause]);
  const { data, time, fault } = sim,
    temp = data.at(-1),
    rate = (temp - data[55]) / 5,
    eta = Math.ceil((110 - temp) / rate),
    risk = rate > 0.16 && eta <= 60,
    hot = temp >= 110,
    speed = Math.round(124 + 6 * Math.sin(time / 7)),
    alert = hot || risk;
  const points = data
    .map((v, i) => i * 6 + "," + (120 - (v - 80) * 3))
    .join(" ");
  return (
    <main
      className="twin"
      style={{ "--signal": alert ? "#ffab56" : "#c2fa55" }}
    >
      <header>
        <strong>
          <em>///</em> VECTOR
        </strong>
        <span>Digital Twin</span>
        <b>●　SIMULATION {pause ? "PAUSED" : "LIVE"}</b>
        <a href="/drive">
          Drive <ArrowUpRight />
        </a>
      </header>
      <section className="stage">
        <div className="world">
          <Studio
            {...{ lights, pins, view }}
            temp={temp.toFixed(1)}
            speed={pause ? 0 : speed}
          />
        </div>
        <aside>
          <small>VEHICLE　/　01</small>
          <h1>
            Ferrari <i>458</i>
          </h1>
          <p>Italia　 ·　 4.5L V8</p>
          <h2>{speed}</h2>
          <small>
            KM/H　　<span>D 4</span>
          </small>
          <div className="ticks" style={{ width: speed * 0.95 }} />
        </aside>
        <article>
          {[
            [Gauge, "Engine speed", speed * 31, "rpm"],
            [Thermometer, "Coolant", temp.toFixed(1), "°C"],
            [
              Fuel,
              "Fuel level",
              Math.max(0, 72 - time * 0.004).toFixed(1),
              "%",
            ],
          ].map(([Icon, label, value, unit]) => (
            <div key={label}>
              <small>
                <Icon />
                {label}
              </small>
              <h3>
                {value} <sub>{unit}</sub>
              </h3>
            </div>
          ))}
        </article>
        <nav>
          <Orbit />{" "}
          {["Orbit", "Front", "Side", "Rear"].map((s, i) => (
            <button
              key={s}
              className={view.i === i ? "on" : ""}
              onClick={() => cam({ i })}
            >
              {s}
            </button>
          ))}
          <button
            title="Headlights"
            aria-pressed={lights}
            onClick={() => light(!lights)}
          >
            <Lightbulb />
          </button>
          <button
            title="Component labels"
            aria-pressed={pins}
            onClick={() => pin(!pins)}
          >
            <Scan />
          </button>
          <button
            title={pause ? "Resume" : "Pause"}
            onClick={() => stop(!pause)}
          >
            {pause ? <Play /> : <Pause />}
          </button>
        </nav>
      </section>
      <footer>
        <div className="analysis">
          <small>
            <Activity /> PREDICTIVE MAINTENANCE
          </small>
          <h4>
            {hot
              ? "Temperature limit reached"
              : risk
                ? "Overheating in ~" + eta + "s"
                : fault
                  ? "Sampling temperature"
                  : temp > 89
                    ? "Cooling down"
                    : "Cooling system stable"}
          </h4>
          <p>
            {hot
              ? "110°C limit exceeded. " +
                (fault ? "Restore cooling." : "Cooling restored.")
              : risk
                ? "Rising " +
                  rate.toFixed(2) +
                  "°C/s. Check pump flow before 110°C."
                : fault
                  ? "Coolant flow reduced. Checking the trend…"
                  : "No overheating predicted in the next 60 seconds."}
          </p>
          <button
            className="action"
            onClick={() => {
              stop(false);
              set((s) => ({ ...s, fault: !s.fault }));
            }}
          >
            {fault ? <RotateCcw /> : <AudioLines />}
            {fault ? "Restore cooling" : "Simulate cooling fault"}
          </button>
        </div>
        <div className="graph">
          <small>
            Coolant temperature <span>━　Actual　　 ┄　Forecast</span>
          </small>
          <svg viewBox="0 0 720 120" preserveAspectRatio="none">
            <defs>
              <linearGradient id="fill" x2="0" y2="1">
                <stop stopColor="#c2fa55" stopOpacity=".23" />
                <stop offset="1" stopColor="#c2fa55" stopOpacity="0" />
              </linearGradient>
            </defs>
            {[30, 60, 90, 120].map((y) => (
              <path
                key={y}
                d={"M0 " + y + "h720"}
                stroke={y === 30 ? "#a65842" : "#303842"}
                strokeDasharray={y === 30 ? "6 5" : ""}
              />
            ))}
            <polygon
              points={"0,120 " + points + " 360,120"}
              fill="url(#fill)"
            />
            <polyline
              points={points}
              fill="none"
              stroke="#c2fa55"
              strokeWidth="2.5"
            />
            <path d="M360 0v120" stroke="#67707e" strokeDasharray="3 4" />
            <polyline
              points={Array.from(
                { length: 61 },
                (_, i) =>
                  360 +
                  i * 6 +
                  "," +
                  (120 -
                    (Math.min(
                      118,
                      Math.max(temp > 88 ? 88 : 80, temp + rate * i),
                    ) -
                      80) *
                      3),
              ).join(" ")}
              stroke="var(--signal)"
              strokeDasharray="7 5"
              strokeWidth="2.5"
              fill="none"
            />
            <circle cx="360" cy={120 - (temp - 80) * 3} r="5" fill="white" />
          </svg>
          <label>110°C</label>
          <div>
            −60s<span>NOW</span>+60s
          </div>
        </div>
      </footer>
      <address>
        2× simulated time　 /　 5s linear trend　 ·　{" "}
        <a href="https://sketchfab.com/models/57bf6cc56931426e87494f554df1dab6">
          Model by vicent091036 via Three.js
        </a>
      </address>
    </main>
  );
}
