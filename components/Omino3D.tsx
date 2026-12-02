"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Omino bianco in 3D (stile render di Blender, materiale opaco tipo argilla).
 * Arriva correndo dal buio, si ferma e saluta con la mano.
 * three.js viene caricato solo qui, quando serve. Senza WebGL mostra `fallback`.
 */
export function Omino3D({ width = 300, height = 330, fallback }: { width?: number; height?: number; fallback: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let stop = () => {};
    let alive = true;
    (async () => {
      try {
        const THREE = await import("three");
        const { RoomEnvironment } = await import("three/examples/jsm/environments/RoomEnvironment.js");
        if (!alive || !box.current) return;

        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.setSize(width, height);
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.05;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        box.current.appendChild(renderer.domElement);

        const scene = new THREE.Scene();
        scene.fog = new THREE.Fog(0x000000, 9, 34);
        const pmrem = new THREE.PMREMGenerator(renderer);
        scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
        scene.environmentIntensity = 0.55;

        const camera = new THREE.PerspectiveCamera(30, width / height, 0.1, 100);
        camera.position.set(0, 1.2, 5.5);
        camera.lookAt(0, 0.95, 0);

        // Luci: chiave morbida dall'alto a sinistra, controluce per staccare dal nero.
        scene.add(new THREE.HemisphereLight(0xffffff, 0x111111, 0.3));
        const key = new THREE.DirectionalLight(0xffffff, 2.6);
        key.position.set(-3, 6, 4);
        key.castShadow = true;
        key.shadow.mapSize.set(1024, 1024);
        key.shadow.radius = 6;
        key.shadow.camera.left = -3;
        key.shadow.camera.right = 3;
        key.shadow.camera.top = 3;
        key.shadow.camera.bottom = -3;
        key.shadow.camera.far = 60;
        scene.add(key);
        const rim = new THREE.DirectionalLight(0xffffff, 1.4);
        rim.position.set(3, 3, -4);
        scene.add(rim);

        // Pavimento invisibile che riceve solo l'ombra.
        const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: 0.45 }));
        floor.rotation.x = -Math.PI / 2;
        floor.receiveShadow = true;
        scene.add(floor);

        // ---- L'omino: capsule e sfere con articolazioni ----
        const mat = new THREE.MeshStandardMaterial({ color: 0xf4f4f6, roughness: 0.6, metalness: 0 });
        const mesh = (g: import("three").BufferGeometry, parent: InstanceType<typeof THREE.Object3D>, y = 0) => {
          const m = new THREE.Mesh(g, mat);
          m.position.y = y;
          m.castShadow = true;
          m.receiveShadow = true;
          parent.add(m);
          return m;
        };
        const joint = (parent: InstanceType<typeof THREE.Object3D>, x: number, y: number, z = 0) => {
          const j = new THREE.Group();
          j.position.set(x, y, z);
          parent.add(j);
          return j;
        };
        const limb = (len: number, r: number) => new THREE.CapsuleGeometry(r, len - 2 * r, 8, 20);

        const man = new THREE.Group();
        scene.add(man);
        const hips = joint(man, 0, 0.98);
        const pelvis = mesh(new THREE.SphereGeometry(0.21, 32, 24), hips, 0.04);
        pelvis.scale.set(1.2, 0.95, 0.9);
        const spine = joint(hips, 0, 0.05);
        const torso = mesh(new THREE.CapsuleGeometry(0.23, 0.32, 10, 28), spine, 0.3);
        torso.scale.set(1.15, 1, 0.85);
        const neck = joint(spine, 0, 0.66);
        mesh(limb(0.2, 0.075), neck, 0.02);
        const head = mesh(new THREE.SphereGeometry(0.2, 40, 32), neck, 0.25);
        head.scale.set(0.95, 1.06, 1);

        const arm = (side: 1 | -1) => {
          const shoulder = joint(spine, side * 0.3, 0.55);
          mesh(new THREE.SphereGeometry(0.1, 24, 16), shoulder);
          mesh(limb(0.36, 0.088), shoulder, -0.16);
          const elbow = joint(shoulder, 0, -0.32);
          mesh(new THREE.SphereGeometry(0.08, 24, 16), elbow);
          mesh(limb(0.32, 0.075), elbow, -0.15);
          const hand = mesh(new THREE.SphereGeometry(0.085, 24, 16), elbow, -0.33);
          hand.scale.set(0.85, 1.15, 0.7);
          return { shoulder, elbow };
        };
        const leg = (side: 1 | -1) => {
          const hip = joint(hips, side * 0.12, -0.02);
          mesh(limb(0.48, 0.12), hip, -0.22);
          const knee = joint(hip, 0, -0.45);
          mesh(new THREE.SphereGeometry(0.1, 24, 16), knee);
          mesh(limb(0.46, 0.098), knee, -0.21);
          const ankle = joint(knee, 0, -0.44);
          const foot = mesh(new THREE.CapsuleGeometry(0.075, 0.14, 6, 16), ankle, -0.02);
          foot.rotation.x = Math.PI / 2;
          foot.position.z = 0.06;
          return { hip, knee };
        };
        const L = arm(1);
        const R = arm(-1);
        const LL = leg(1);
        const RL = leg(-1);
        // In scena l'omino guarda la camera: il suo braccio "destro" è a sinistra dello schermo.

        // ---- Animazione ----
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const RUN = 1.6; // secondi di corsa verso di noi
        const STOP = 0.45; // frenata
        const START_Z = -26;
        const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
        const ease = (t: number) => 1 - Math.pow(1 - Math.min(Math.max(t, 0), 1), 3);

        const t0 = performance.now();
        let raf = 0;
        const frame = () => {
          const t = reduce ? 10 : (performance.now() - t0) / 1000;
          const run = t < RUN + STOP ? 1 - ease((t - RUN) / STOP) : 0; // 1 = corsa, 0 = fermo
          const phase = t * 11;

          man.position.z = lerp(START_Z, 0, ease(t / RUN));
          man.position.y = run * Math.abs(Math.sin(phase)) * 0.07;
          spine.rotation.x = run * 0.18;
          man.rotation.y = 0;

          const s = Math.sin(phase);
          LL.hip.rotation.x = run * s * 0.75;
          RL.hip.rotation.x = -run * s * 0.75;
          LL.knee.rotation.x = run * Math.max(0, -s) * 1.1 + run * 0.25;
          RL.knee.rotation.x = run * Math.max(0, s) * 1.1 + run * 0.25;

          // braccia: in corsa oscillano; poi una lungo il fianco e l'altra saluta
          const wave = 1 - run;
          const w = ease((t - RUN - 0.1) / 0.5);
          L.shoulder.rotation.x = -run * s * 0.7;
          L.elbow.rotation.x = -run * 1.3;
          L.shoulder.rotation.z = wave * 0.12;
          R.shoulder.rotation.x = run * s * 0.7;
          R.elbow.rotation.x = -run * 1.3;
          R.shoulder.rotation.z = lerp(0, -2.5, w);
          R.elbow.rotation.z = w * (-0.35 + Math.sin(t * 7) * 0.45);

          // respiro e testa leggermente inclinata quando saluta
          spine.scale.y = 1 + wave * Math.sin(t * 2.4) * 0.008;
          neck.rotation.z = w * 0.12;
          neck.rotation.x = -run * 0.1;

          renderer.render(scene, camera);
          raf = requestAnimationFrame(frame);
        };
        frame();

        stop = () => {
          cancelAnimationFrame(raf);
          renderer.dispose();
          pmrem.dispose();
          renderer.domElement.remove();
        };
      } catch {
        if (alive) setFailed(true);
      }
    })();
    return () => {
      alive = false;
      stop();
    };
  }, [width, height]);

  if (failed) return <>{fallback}</>;
  return <div ref={box} className="omino3d" style={{ width, height }} aria-hidden />;
}
