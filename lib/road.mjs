import { thermalStart, thermal } from "./thermal.mjs";
const R = 145,
  L = 730,
  B = Math.PI * R;
export const length = 2 * (L + B);
export const bendDistance = (s) => L - (((s % (L + B)) + (L + B)) % (L + B));
export function track(distance, x = 0) {
  let s = ((distance % length) + length) % length;
  const back = s >= L + B;
  if (back) s -= L + B;
  const a = Math.max(0, s - L) / R;
  const u = R - (R - x) * Math.cos(a),
    v = -Math.min(s, L) - (R - x) * Math.sin(a);
  return back ? [2 * R - u, -L - v, a + Math.PI] : [u, v, a];
}
export const start = () => ({
  s: 45,
  x: 0,
  yaw: 0,
  v: 0,
  rpm: 900,
  wheel: 0,
  front: 0,
  rear: 0,
  steer: 0,
  gear: 1,
  mode: "D",
  on: true,
  ...thermalStart(),
  bench: false,
  protection: false,
  fuel: 74,
  brake: false,
  shift: 0,
  lap: 0,
  clock: 0,
  power: 0,
});
const ratios = [12.2, 8.4, 6.2, 4.8, 3.9, 3.14, 2.58];
const clamp = (x, n, m) => Math.max(n, Math.min(m, x));
export function select(c, m) {
  if (
    (m === "P" || m === "R" || (c.v < -0.3 && m !== "N")) &&
    Math.abs(c.v) > 0.3
  )
    return;
  if (+m && c.wheel * ratios[m - 1] > 8250) return;
  c.mode = m;
  if (+m) c.gear = +m;
  if (m === "P") c.v = 0;
}
export function tick(c, k, dt) {
  if (c.temp >= 110 || c.block >= 140 || c.oil >= 135) {
    c.protection = true;
    c.bench = false;
  }
  if (c.temp < 98 && c.block < 115 && c.oil < 115 && !c.fault)
    c.protection = false;
  const gas = !c.protection && !k.down && k.up && c.on && c.fuel > 0 ? 1 : 0,
    dir = c.mode === "R" ? -1 : c.mode === "N" || c.mode === "P" ? 0 : 1;
  c.brake = !!k.down;
  const speed = Math.abs(c.v);
  c.steer +=
    (Number(!!k.right) - Number(!!k.left) - c.steer) * (1 - Math.exp(-dt * 6));
  const turn =
    c.steer * Math.min(0.51, Math.atan((2.655 * 13) / (speed * speed + 1)));
  c.angle = turn;
  c.shift = Math.max(0, c.shift - dt);
  if (c.mode === "D" && !c.shift) {
    const rpm = c.wheel * ratios[c.gear - 1];
    if (rpm > (gas ? 7850 : 5100) && c.gear < 7) {
      c.gear++;
      c.shift = 0.13;
    } else if (rpm < 2600 && c.gear > 1) {
      c.gear--;
      c.shift = 0.1;
    }
  }
  const ratio = dir < 0 ? 13 : ratios[c.gear - 1];
  const idle = 900 + 450 * Math.max(0, Math.min(1, (65 - c.temp) / 41));
  const desired = c.bench
    ? 4500
    : dir
      ? Math.max(idle + gas * 1750, c.wheel * ratio)
      : idle + gas * (8200 - idle);
  c.rpm +=
    ((c.on ? Math.min(8250, desired) : 0) - c.rpm) * (1 - Math.exp(-dt * 13));
  const torque = clamp(
    1371 - Math.abs(c.rpm - 6000) * 0.16,
    450,
    9550000 / Math.max(1, c.rpm),
  );
  const load =
    c.bench && c.on
      ? 0.48
      : gas && !c.shift && desired < 8250
        ? dir
          ? 1
          : 0.08
        : 0;
  c.load = load;
  c.throttle = c.bench && c.on ? 0.48 : gas;
  c.torque = load * torque;
  c.power = (load * torque * c.rpm) / 9550;
  const force =
    Math.min(11.2, (torque * ratio * 0.9) / (1360 * 0.363)) * dir * load;
  const loss =
    0.15 +
    0.00031 * speed * speed +
    (dir && !load ? 0.55 : 0) +
    (k.down ? 14 : 0);
  const next = c.v + force * dt;
  c.v =
    dir || c.mode === "N"
      ? Math.sign(next) * Math.max(0, Math.abs(next) - loss * dt)
      : 0;
  const ds = c.v * dt;
  const advance =
    (ds * Math.cos(c.yaw)) / (bendDistance(c.s) < 0 ? 1 - c.x / R : 1);
  const delta = track(c.s + advance)[2] - track(c.s)[2];
  c.yaw = clamp(
    c.yaw +
      (ds * Math.tan(turn)) / 2.655 -
      Math.atan2(Math.sin(delta), Math.cos(delta)),
    -1.4,
    1.4,
  );
  c.s += advance;
  c.x += ds * Math.sin(c.yaw);
  if (Math.abs(c.x) > 6.8) {
    c.x = Math.sign(c.x) * 6.8;
    c.v *= Math.max(0.3, Math.cos(c.yaw) * 0.985);
    c.yaw = 0;
  }
  c.front += ds / (0.337 * Math.cos(turn));
  c.rear += ds / 0.363;
  c.wheel = (Math.abs(c.v) * 60) / (2 * Math.PI * 0.363);
  c.acceleration = (Math.abs(c.v) - speed) / dt;
  c.distance += Math.abs(ds);
  c.runTime += c.on ? dt : 0;
  c.fuelRate = c.on ? 1.35 + c.rpm * 0.00062 + c.power * 0.33 : 0;
  c.fuel = Math.max(0, c.fuel - (c.fuelRate * dt) / 3600);
  thermal(c, dt);
  if (!c.fuel) c.on = false;
  c.clock += dt;
  c.lap = Math.max(c.lap, Math.floor((c.s - 45) / length));
}
