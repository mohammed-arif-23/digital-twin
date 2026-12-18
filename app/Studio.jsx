import * as T from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Lightformer, useGLTF, Html } from "@react-three/drei";
import { useMemo, Suspense, useRef } from "react";
import { track, length, tick } from "../lib/road.mjs";
function landscape() {
  const world = new T.Group();
  let seed = 812;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const foliage = document.createElement("canvas");
  foliage.width = 256;
  foliage.height = 512;
  const brush = foliage.getContext("2d");
  brush.fillStyle = "#34272b";
  brush.fillRect(124, 32, 8, 480);
  for (let i = 0; i < 215; i++) {
    const t = 1 - i / 215,
      y = 390 * t + 6,
      side = i % 2 ? 1 : -1,
      w = (9 + 105 * t) * side * (0.45 + rand() * 0.6);
    brush.strokeStyle = ["#213233", "#213e38", "#30433a", "#142f32", "#283e37"][
      i % 5
    ];
    brush.beginPath();
    for (let j = 0; j < 60; j++) {
      const u = j / 60,
        px = 128 + u * w,
        py = y + (Math.sin(u * 1.9) * 42 + u * 6) * (0.25 + t);
      brush.moveTo(128, y);
      brush.lineTo(px, py);
      brush.lineTo(
        px + side * rand() * 18 * (t + 0.3),
        py + (0.55 - rand()) * 40 * (t + 0.25),
      );
    }
    brush.lineWidth = 2;
    brush.stroke();
  }
  const pineMap = new T.CanvasTexture(foliage);
  pineMap.colorSpace = T.SRGBColorSpace;
  const asphalt = document.createElement("canvas");
  asphalt.width = asphalt.height = 512;
  const ctx = asphalt.getContext("2d");
  ctx.fillStyle = "#494750";
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 70000; i++) {
    ctx.fillStyle = rand() < 0.5 ? "#ffffff15" : "#080b1588";
    ctx.fillRect(rand() * 512, rand() * 512, 1, rand() * 3);
  }
  for (let x of [76, 170, 342, 436])
    for (let i = 0; i < 220; i++) {
      ctx.fillStyle = "#0a0c1306";
      ctx.fillRect(x + rand() * 30, rand() * 512, 2, 90);
    }
  const map = new T.CanvasTexture(asphalt);
  map.wrapT = map.wrapS = T.RepeatWrapping;
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  function strip(a, b, y, h, color, texture) {
    const pos = [],
      uv = [],
      ids = [];
    for (let i = 0; i <= 1200; i++) {
      const s = (i * length) / 1200;
      for (let j of [0, 1]) {
        const [x, z] = track(s, j ? b : a);
        pos.push(x, j ? h : y, z);
        uv.push(j, i * 0.125);
      }
      let n = 2 * i;
      if (i) ids.push(n - 2, n - 1, n, n, n - 1, n + 1);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(ids);
    world.add(
      new T.Mesh(
        geo,
        new T.MeshBasicMaterial({
          side: T.DoubleSide,
          color,
          map: texture || null,
        }),
      ),
    );
  }
  strip(-8, 8, 0, 0, "white", map);
  const batches = {};
  function add(key, x, y, z, a, w, h, d) {
    (batches[key] ??= []).push([x, y, z, a, w, h, d]);
  }
  for (let side of [-1, 1]) {
    strip(side * 7, side * 7.16, 0.016, 0.016, "#fff1ce");
    strip(side * 8, side * 8, 0, 0.75, "#535868");
    strip(side * 8, side * 8.3, 0.76, 0.76, "#e9dacf");
    strip(side * 7.98, side * 7.98, 0.54, 0.58, "#ffb169");
    for (let s = 0; s < length; s += 4) {
      let [x, z, a] = track(s, 7.55 * side);
      add(s % 8 ? "red" : "white", x, 0.02, z, -a, 0.72, 0.04, 4.04);
      if (s % 16 === 0) {
        let [u, v] = track(s, side * 8);
        add("post", u, 0.68, v, -a, 0.16, 1.15, 0.18);
        add("gold", u, 1.2, v, -a, 0.2, 0.18, 0.2);
      }
      if (s % 8 === 0) {
        let [u, v] = track(s, side * 2.5);
        add("white", u, 0.012, v, -a, 0.115, 0.01, 3);
      }
      for (let n = 0; n < 3; n++) {
        let [u, v] = track(s + rand() * 4, side * (13 + rand() * 67)),
          h = 3 + rand() * 14;

        for (let j = 0; j < 2; j++)
          add(
            n % 2 ? "pine" : "fir",
            u,
            h * 0.49,
            v,
            (j * Math.PI) / 2,
            h * 0.54,
            h,
            1,
          );
      }
    }
  }
  for (let i = 0; i < 140; i++) {
    let a = rand() * Math.PI * 2;
    add(
      "peak",
      145 + 610 * Math.cos(a),
      -25,
      -365 + 860 * Math.sin(a),
      a,
      110 + rand() * 160,
      135 + rand() * 280,
      160,
    );
  }
  for (let j = 0; j < 30; j++)
    for (let i = 0; i < 2; i++)
      add(
        (i + j) % 2 ? "white" : "post",
        j * 0.5 - 7.25,
        0.024,
        -45 - i * 0.5,
        0,
        0.5,
        0.02,
        0.5,
      );
  for (let [key, rows] of Object.entries(batches)) {
    const colors = {
      red: "#f55b34",
      white: "#fff8e7",
      gold: "#ffbe62",
      post: "#292735",
      pine: "#203939",
      fir: "#162b31",
      peak: "#645874",
    };
    const tree = key === "pine" || key === "fir";
    const geo = tree
      ? new T.PlaneGeometry()
      : key === "peak"
        ? new T.ConeGeometry(1, 1, 7)
        : new T.BoxGeometry();
    const mesh = new T.InstancedMesh(
      geo,
      tree
        ? new T.MeshBasicMaterial({
            map: pineMap,
            color: key === "pine" ? 0xffffff : 0xb0b6cc,
            alphaTest: 0.45,
            side: T.DoubleSide,
          })
        : new T.MeshStandardMaterial({ color: colors[key], flatShading: true }),
      rows.length,
    );
    const o = new T.Object3D();
    rows.forEach(([x, y, z, a, w, h, d], i) => {
      o.position.set(x, y, z);
      o.rotation.y = a;
      o.scale.set(w, h, d);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    });
    world.add(mesh);
  }
  return world;
}
function Race({ game, keys, report }) {
  const { scene } = useGLTF("/one.glb");
  const world = useMemo(landscape, []);
  const rig = useRef(),
    sky = useRef(),
    elapsed = useRef(0);
  const car = useMemo(() => {
    const root = scene.clone(),
      wheels = [];
    root.traverse((o) => {
      if (!o.isMesh) return;
      o.material = o.material.clone();
      if (/^(Front|Rear)/.test(o.name)) wheels.push(o);
      if (o.name === "Body_Paint")
        o.material = new T.MeshPhysicalMaterial({
          color: "#ff6317",
          metalness: 0.48,
          clearcoat: 1,
          roughness: 0.23,
        });
      if (o.name === "Body_Window")
        o.material = new T.MeshStandardMaterial({
          color: "#16232e",
          transparent: true,
          opacity: 0.78,
          roughness: 0.19,
          metalness: 0.68,
        });
    });
    return {
      root,
      wheels,
      engine: root.getObjectByName("Body_EngineA").material,
      tail: root.getObjectByName("Body_red").material,
    };
  }, [scene]);
  const thermal = useRef();
  useFrame(({ camera, size }, dt) => {
    const g = game.current,
      c = g.car;
    if (!g.paused) {
      let rest = Math.min(dt, 0.15);
      while (rest > 0) {
        const h = Math.min(rest, 1 / 120);
        tick(c, keys.current, h);
        rest -= h;
      }
    }
    const [x, z, a] = track(c.s, c.x),
      heading = a + c.yaw;
    rig.current.position.set(x, 0.015, z);
    rig.current.rotation.y = -heading;
    car.wheels.forEach((o) => {
      const front = o.name.startsWith("Front");
      o.rotation.set(
        front ? c.front : c.rear,
        Math.PI - (front ? c.angle || 0 : 0),
        0,
        "YXZ",
      );
    });
    const heat = T.MathUtils.clamp((c.temp - 80) / 24, 0, 1);
    car.engine.emissive.setHSL(0.54 * (1 - heat), 1, 0.48);
    thermal.current.visible = g.view === 3;
    thermal.current.children.forEach((bank, i) => {
      bank.material.color.copy(car.engine.emissive);
      bank.material.opacity =
        0.58 + 0.24 * Math.sin(c.rear * 0.6 + i * Math.PI * 0.75);
    });
    car.engine.emissiveIntensity = g.view === 3 ? 0.8 : 0.03;
    car.root.getObjectByName("Body_Window").material.opacity =
      g.view === 3 ? 0.1 : 0.78;
    car.tail.emissive.set("#ff1403");
    car.tail.emissiveIntensity = c.brake ? 3 : 0.42;
    const mobile = size.width / size.height < 1;
    const [side, y, back, focus, fy] = [
      [0, 2.35, mobile ? 7.6 : 6.45, -4, mobile ? 0.16 : 0.46],
      [0, 1.24, -0.73, -15, 1],
      [mobile ? 6.2 : 4.7, 1.65, mobile ? 6.8 : 4.7, 0, 0.55],
      [0, 3.4, 2.3, 1, 0.73],
    ][g.view];
    const dest = new T.Vector3(side, y, back)
      .applyAxisAngle(new T.Vector3(0, 1, 0), -heading)
      .add(rig.current.position);
    const target = new T.Vector3(
      -Math.sin(heading) * focus,
      fy,
      Math.cos(heading) * focus,
    ).add(rig.current.position);
    if (!g.eye) {
      g.eye = target.clone();
      camera.position.copy(dest);
    }
    const blend = 1 - Math.exp(-dt * 5);
    if (g.prev) camera.position.add(rig.current.position.clone().sub(g.prev));
    if (g.prev) g.eye.add(rig.current.position.clone().sub(g.prev));
    g.prev = rig.current.position.clone();
    camera.position.lerp(dest, blend);
    g.eye.lerp(target, blend);
    camera.lookAt(g.eye);
    camera.fov = 55 + Math.min(14, Math.abs(c.v) * 0.16);
    camera.updateProjectionMatrix();
    sky.current.position.copy(camera.position);
    elapsed.current += dt;
    if (elapsed.current > 0.08) {
      elapsed.current = 0;
      report({ ...c });
    }
  });
  return (
    <>
      <primitive object={world} />
      <mesh ref={sky}>
        <sphereGeometry args={[1450, 40, 32]} />
        <shaderMaterial
          side={T.BackSide}
          depthWrite={false}
          vertexShader={
            "varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"
          }
          fragmentShader={`varying vec3 dir;void main(){vec3 d=normalize(dir);float t=max(0.,d.y);vec3 col=mix(vec3(1.,.63,.39),vec3(.29,.36,.57),smoothstep(0.,.42,t));col=mix(col,vec3(.045,.12,.26),smoothstep(.27,.92,t));float r=distance(d,normalize(vec3(.24,.162,-1.)));col+=vec3(1.,.68,.28)*(.17*exp(-r*4.)+.43*exp(-r*14.)+1.-smoothstep(.043,.045,r));gl_FragColor=vec4(col,1.);}`}
        />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.055}>
        <planeGeometry args={[3000, 3000]} />
        <meshStandardMaterial color="#242b24" />
      </mesh>
      <group ref={rig}>
        <primitive object={car.root} />
        <group ref={thermal} position={[0, 0.85, 0.94]} rotation-x={0.22}>
          {Array.from({ length: 8 }, (_, i) => (
            <mesh
              key={i}
              position={[
                (i % 2 ? 1 : -1) * 0.158,
                0,
                (Math.floor(i / 2) - 1.5) * 0.16,
              ]}
              rotation-z={i % 2 ? -0.6 : 0.6}
              renderOrder={10}
            >
              <cylinderGeometry args={[0.067, 0.06, 0.2, 24]} />
              <meshBasicMaterial
                transparent
                depthTest={false}
                depthWrite={false}
                toneMapped={false}
              />
            </mesh>
          ))}
        </group>
        <mesh
          rotation-x={-Math.PI / 2}
          scale={[1.13, 2.36, 1]}
          position-y={0.024}
        >
          <circleGeometry args={[1, 48]} />
          <meshBasicMaterial color="#070914" transparent opacity={0.72} />
        </mesh>
      </group>
    </>
  );
}
export default function Studio(props) {
  return (
    <Canvas
      dpr={[1, 1.25]}
      camera={{ far: 1600, near: 0.05 }}
      gl={{ antialias: true }}
    >
      <fogExp2 attach="fog" args={["#ffb48c", 0.00215]} />
      <hemisphereLight args={["#fff1e5", "#aca7be", 1.65]} />
      <directionalLight
        position={[35, 27, -60]}
        intensity={3.1}
        color="#ffd5a1"
      />
      <Environment resolution={128}>
        <color attach="background" args={["#7586a0"]} />
        <Lightformer
          intensity={4}
          position={[0, 5, 0]}
          rotation-x={Math.PI / 2}
          scale={[9, 6, 1]}
        />
        <Lightformer
          position={[0, 2, -5]}
          intensity={5}
          color="#ffba74"
          scale={[10, 2, 1]}
        />
      </Environment>
      <Suspense
        fallback={
          <Html center>
            <div style={{ whiteSpace: "nowrap" }}>Loading One:1…</div>
          </Html>
        }
      >
        <Race {...props} />
      </Suspense>
    </Canvas>
  );
}
