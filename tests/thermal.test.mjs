import test from "node:test";
import assert from "node:assert/strict";
import { tick, start } from "../lib/road.mjs";
import { stage, forecast } from "../lib/thermal.mjs";
function run(c, seconds, inputs = {}) {
  for (let i = 0; i < seconds * 25; i++) tick(c, inputs, 0.04);
}
test("cold idle warms gradually, oil lags, thermostat opens and fan cycles", () => {
  const c = start();
  assert.equal(c.temp, c.ambient);
  run(c, 60);
  assert.ok(c.temp > 24 && c.temp < 35 && c.oil < c.temp && c.valve === 0);
  const fast = c.rpm;
  run(c, 1400);
  assert.ok(c.rpm < fast && c.valve > 0);
  assert.equal(stage(c), "At temperature");
  let cycled = false;
  for (let i = 0; i < 1800; i++) {
    run(c, 1);
    cycled ||= c.fan;
  }
  assert.ok(cycled && c.temp < 100);
});
test("reduced pump flow forecasts a limit, load cuts out and cooling recovers", () => {
  const c = { ...start(), bench: true, mode: "P" };
  run(c, 300);
  assert.equal(forecast(c).warning, null);
  const flow = c.flow;
  c.fault = true;
  run(c, 1);
  const before = { ...c },
    eta = forecast(c).warning;
  assert.deepEqual(c, before);
  assert.ok(c.flow < flow * 0.1 && eta > 10 && eta < 100 && c.temp < 95);
  run(c, eta + 1);
  assert.ok(c.protection && !c.bench);
  c.fault = false;
  run(c, 300);
  assert.ok(!c.protection && c.block < 115);
});
test("ignition off stops fuel and oil pressure, retained heat dissipates", () => {
  const c = start();
  run(c, 1200);
  const fuel = c.fuel,
    temp = c.temp;
  c.on = false;
  run(c, 1800);
  assert.ok(c.fuel === fuel && c.pressure === 0 && c.rpm < 1 && c.temp < temp);
});
test("wheel rpm follows road speed, braking adds heat", () => {
  const c = start();
  run(c, 4, { up: true });
  assert.ok(
    c.power > 0 &&
      c.gear > 1 &&
      Math.abs(c.wheel - (c.v * 60) / (2 * Math.PI * 0.363)) < 0.01,
  );
  run(c, 4, { down: true });
  assert.ok(c.brakeTemp > 24 && c.v === 0);
});
