import { Canvas, useFrame } from "@react-three/fiber";
import {
  Environment,
  Lightformer,
  useGLTF,
  Html,
  ContactShadows,
} from "@react-three/drei";
import { Suspense, useMemo, useRef } from "react";
import * as T from "three";

function Model({ lights, pins, speed, view, temp }) {
  const { scene } = useGLTF("/car.glb", "/draco/");
  const [car, mirror, wheels] = useMemo(() => {
    const car = scene.clone();
    car.traverse((o) => {
      if (!o.isMesh) return;
      const m = (o.material = o.material.clone());
      if (o.name === "body" || m.name === "Body_Color")
        o.material = new T.MeshPhysicalMaterial({
          color: "#c9d4de",
          metalness: 0.82,
          roughness: 0.24,
          clearcoat: 1,
        });
      if (o.name === "glass" || m.name === "Glass_Gray") {
        m.color.set("#19232b");
        m.transparent = true;
        m.opacity = 0.87;
      }
      if (m.name === "Taillight_Glass") m.emissive.set("#a00000");
    });
    const mirror = car.clone();
    mirror.scale.y *= -1;
    mirror.position.y = -0.24;
    return [
      car,
      mirror,
      [car, mirror].flatMap((c) =>
        ["fl", "fr", "rl", "rr"].map((k) => c.getObjectByName("wheel_" + k)),
      ),
    ];
  }, [scene]);
  const angle = useRef(-0.92),
    height = useRef(0.31),
    drag = useRef(null),
    last = useRef(null),
    bulbs = useRef([]);
  useFrame(({ camera, size, gl, clock, scene: world }, dt) => {
    if (last.current !== view) {
      last.current = view;
      angle.current = [-0.92, 0, -Math.PI / 2, -Math.PI][view.i];
      height.current = view.i === 0 ? 0.31 : 0.19;
    }
    const el = gl.domElement;
    el.onpointerdown = (e) => {
      el.setPointerCapture(e.pointerId);
      drag.current = [e.clientX, e.clientY];
    };
    el.onpointermove = (e) => {
      if (drag.current) {
        angle.current -= (e.clientX - drag.current[0]) * 0.009;
        height.current = T.MathUtils.clamp(
          height.current + (e.clientY - drag.current[1]) * 0.005,
          0.08,
          1.18,
        );
        drag.current = [e.clientX, e.clientY];
      }
    };
    el.onlostpointercapture =
      el.onpointercancel =
      el.onpointerup =
        () => (drag.current = null);
    const r =
      Math.max(6.3, (9.7 * size.height) / size.width) *
      (view.i === 1 ? 0.8 : 1);
    world.fog.near = r + 2;
    world.fog.far = r + 10;
    const a = angle.current,
      h = height.current;
    camera.position.lerp(
      new T.Vector3(
        r * Math.sin(a) * Math.cos(h),
        0.56 + r * Math.sin(h),
        0.16 - r * Math.cos(a) * Math.cos(h),
      ),
      1 - Math.exp(-6 * dt),
    );
    camera.lookAt(0, 0.32, 0.16);
    wheels.forEach((w) => {
      if (w) w.rotation.x -= (dt * speed) / 25;
    });
    bulbs.current.forEach((b) => {
      if (b)
        b.material.opacity = T.MathUtils.damp(
          b.material.opacity,
          lights
            ? (0.84 + 0.12 * Math.sin(clock.elapsedTime * 3)) *
                T.MathUtils.smoothstep(
                  -camera.position.z -
                    camera.position.x * (b.position.x > 0 ? -0.5 : 0.5),
                  0,
                  2,
                )
            : 0,
          6,
          dt,
        );
    });
  });
  const glow = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const ctx = c.getContext("2d"),
      g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    ["white", "#d6faffcc", "#9ddcff33", "#8accff00"].forEach((s, i) =>
      g.addColorStop([0, 0.09, 0.32, 1][i], s),
    );
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    return new T.CanvasTexture(c);
  }, []);
  return (
    <>
      <primitive object={car} />
      <primitive object={mirror} />
      <mesh rotation-x={-Math.PI / 2} position-y={-0.12}>
        <planeGeometry args={[100, 100]} />
        <meshBasicMaterial
          transparent
          opacity={0.87}
          color="#171d25"
          depthWrite={false}
        />
      </mesh>
      <ContactShadows
        position-y={-0.116}
        scale={7}
        blur={2.4}
        far={2}
        opacity={0.95}
        frames={1}
      />
      {[1, -1].map((s, i) => (
        <sprite
          key={s}
          ref={(b) => (bulbs.current[i] = b)}
          position={[s * 0.8, 0.64, -1.86]}
          scale={[1.05, 0.42, 1]}
        >
          <spriteMaterial
            map={glow}
            transparent
            depthTest={false}
            depthWrite={false}
            blending={T.AdditiveBlending}
          />
        </sprite>
      ))}
      {pins &&
        [
          [-0.58, 0.79, -1.43, "Radiator · " + temp + "°C"],
          [-0.55, 1, 1.15, "V8 engine"],
          [-0.96, 0.37, 1.48, "Rear axle"],
        ].map(([x, y, z, l], i) => (
          <Html key={i} position={[x, y, z]} center zIndexRange={[4, 1]}>
            <div className={"pin p" + i}>{l}</div>
          </Html>
        ))}
    </>
  );
}
export default function Studio(props) {
  return (
    <Canvas
      camera={{ position: [-4, 2.3, -3], fov: 33 }}
      dpr={[1, 1.4]}
      gl={{ antialias: true }}
    >
      <fog attach="fog" args={["#101720", 6, 15]} />
      <ambientLight intensity={0.6} />
      <Environment resolution={256}>
        <color attach="background" args={["#4a5261"]} />
        <Lightformer
          intensity={5}
          position={[0, 5, 0]}
          rotation-x={Math.PI / 2}
          scale={[9, 4, 1]}
        />
        {[-1, 1].map((s) => (
          <Lightformer
            key={s}
            intensity={4}
            position={[s * 5, 2, 0]}
            rotation-y={Math.PI / 2}
            scale={[9, 1, 1]}
          />
        ))}
        <Lightformer position={[0, 1, -5]} intensity={3} scale={[10, 0.5, 1]} />
      </Environment>
      <Suspense fallback={<Html center>Loading…</Html>}>
        <Model {...props} />
      </Suspense>
    </Canvas>
  );
}
