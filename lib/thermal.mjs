// Illustrative lumped thermal network. Conductances in kW/K, capacities in kJ/K.
// These are demo parameters, not measured Koenigsegg calibration data.
const limit = (x) => Math.min(1, Math.max(0, x));
export const thermalStart = (ambient = 24) => ({
  ambient,
  temp: ambient,
  oil: ambient,
  block: ambient,
  fan: false,
  valve: 0,
  fault: false,
  flow: 0,
  pressure: 0,
  heat: 0,
  rejection: 0,
  load: 0,
  throttle: 0,
  torque: 0,
  fuelRate: 0,
  runTime: 0,
  distance: 0,
  brakeTemp: ambient,
  acceleration: 0,
  boost: 0,
  voltage: 12.6,
});
export function thermal(c, dt) {
  const running = c.on ? 1 : 0;
  if (c.temp >= 96) c.fan = true;
  if (c.temp <= 90 || !running) c.fan = false;
  c.valve = limit((c.temp - 82) / 11);
  const pump =
    running * (0.35 + 0.65 * limit(c.rpm / 5500)) * (c.fault ? 0.075 : 1);
  c.flow = pump * 205;
  c.heat = running * (8.8 + 0.002 * c.rpm + 0.41 * c.power);
  const toWater = (0.09 + pump * 9) * (c.block - c.temp);
  const toOil = (0.09 + running * 0.38) * (c.block - c.oil);
  const air = c.bench ? 42 : Math.abs(c.v);
  c.rejection =
    (c.temp - c.ambient) *
    (0.024 +
      c.valve * Math.min(pump * 7, 0.027 + (c.fan ? 0.24 : 0) + air * 0.079));
  const oilCooler =
    (c.oil - c.ambient) *
    (0.015 + running * air * 0.004 * limit((c.oil - 86) / 14));
  c.block +=
    (dt * (c.heat * 0.94 - toWater - toOil - 0.025 * (c.block - c.ambient))) /
    89;
  c.temp += (dt * (toWater - c.rejection)) / 53;
  c.oil += (dt * (c.heat * 0.06 + toOil - oilCooler)) / 40;
  c.pressure =
    running *
    Math.min(6.4, (0.95 + c.rpm * 0.00086) * Math.exp((95 - c.oil) * 0.013));
  c.voltage = running ? (c.fan ? 13.8 : 14.2) : 12.6;
  c.boost = running * c.load * 1.8 * limit((c.rpm - 1300) / 2700);
  c.brakeTemp +=
    (dt *
      (Number(c.brake) * Math.min(14 * air * 1.36, 1600) * 0.62 -
        (0.055 + air * 0.004) * (c.brakeTemp - c.ambient))) /
    29;
}
export function stage(c) {
  if (c.temp >= 110 || c.oil >= 135 || c.block >= 140) return "Overheating";
  if (!c.on) return "Engine off";
  if (c.temp >= 102 || c.oil >= 125 || c.block >= 130)
    return "High temperature";
  if (c.temp < 50) return "Cold start";
  if (c.oil < 75 || c.temp < 80) return "Warming up";
  return "At temperature";
}
export function forecast(c) {
  const f = { ...c },
    future = [{ ...c }];
  let warning = null,
    warm = null;
  for (let i = 0; i <= 120; i++) {
    if (i && i % 5 === 0) future.push({ ...f });
    if (warning === null && stage(f) === "Overheating") warning = i;
    if (warm === null && stage(f) === "At temperature") warm = i;
    if (i < 120) for (let j = 0; j < 4; j++) thermal(f, 0.25);
  }
  return { future, warning, warm };
}
