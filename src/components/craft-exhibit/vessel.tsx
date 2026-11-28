import { useEffect, useMemo, useRef } from "react";
import { extend, useThree } from "@react-three/fiber";
import type { MotionValue } from "motion/react";
import {
  CatmullRomCurve3,
  DataTexture,
  DirectionalLight,
  Group,
  HemisphereLight,
  LatheGeometry,
  LinearFilter,
  Mesh,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  TubeGeometry,
  Vector2,
  Vector3,
} from "three";

extend({
  DirectionalLight,
  Group,
  HemisphereLight,
  LatheGeometry,
  Mesh,
  MeshStandardMaterial,
  TubeGeometry,
});

const body = [
  [0.02, -1.18],
  [0.29, -1.18],
  [0.42, -1.13],
  [0.52, -1.03],
  [0.65, -0.86],
  [0.77, -0.65],
  [0.83, -0.46],
  [0.82, -0.34],
  [0.78, -0.22],
  [0.68, -0.08],
  [0.51, 0.03],
  [0.34, 0.15],
  [0.23, 0.29],
  [0.18, 0.46],
  [0.16, 0.68],
  [0.16, 0.87],
  [0.18, 0.98],
  [0.225, 1.03],
  [0.23, 1.07],
  [0.195, 1.1],
  [0.155, 1.075],
  [0.145, 0.96],
].map(([radius, height]) => new Vector2(radius, height));

const spout = [
  [0.19, 0],
  [0.18, 0.13],
  [0.14, 0.34],
  [0.105, 0.63],
  [0.107, 0.94],
  [0.135, 0.99],
  [0.138, 1.02],
  [0.115, 1.045],
  [0.079, 1.02],
  [0.068, 0.84],
].map(([radius, height]) => new Vector2(radius, height));

const stopper = [
  [0.03, 0.99],
  [0.153, 1.01],
  [0.173, 1.07],
  [0.17, 1.12],
  [0.125, 1.15],
  [0.077, 1.2],
  [0.053, 1.26],
  [0.019, 1.31],
  [0.001, 1.32],
].map(([radius, height]) => new Vector2(radius, height));
const handle = new CatmullRomCurve3([
  new Vector3(-0.18, 0.72, 0),
  new Vector3(-0.56, 0.68, -0.025),
  new Vector3(-0.85, 0.42, -0.036),
  new Vector3(-0.98, 0.07, -0.036),
  new Vector3(-0.94, -0.24, -0.012),
  new Vector3(-0.78, -0.46, 0),
]);
const fullTurn = Math.PI * 2;

function surfaceTexture() {
  const width = 768,
    height = 384;
  const pixels = new Uint8Array(width * height * 4);
  let seed = 712;
  for (let y = 0; y < height; y++) {
    const v = y / (height - 1);
    for (let x = 0; x < width; x++) {
      const u = x / width;
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const grain = ((seed >>> 24) / 255 - 0.5) * 10;
      const hand = Math.sin(u * fullTurn * 3 + Math.cos(v * 19)) * 2.5;
      const stripe = Math.cos(
        (v * 74 + 0.14 * Math.sin(u * fullTurn * 2)) * fullTurn,
      );
      let mark = 0;
      // The hand-scored belt wraps once around the pot's widest shoulder.
      if (v > 0.26 && v < 0.42) {
        const row = (v - 0.26) / 0.16;
        const diamond =
          Math.abs(((u * 18) % 1) - 0.5) * 2 + Math.abs(row - 0.5) * 2;
        if (Math.abs(diamond - 0.79) < 0.1 || Math.abs(diamond - 0.38) < 0.08)
          mark = 36;
        if (row < 0.06 || row > 0.94) mark = 26;
      }
      const offset = (y * width + x) * 4;
      const tone = grain + hand + stripe * 2 + mark;
      pixels[offset] = 72 + tone;
      pixels[offset + 1] = 49 + tone * 0.83;
      pixels[offset + 2] = 37 + tone * 0.59;
      pixels[offset + 3] = 255;
    }
  }
  const texture = new DataTexture(pixels, width, height);
  texture.wrapS = RepeatWrapping;
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export function Vessel({ angle }: { angle: MotionValue<number> }) {
  const pot = useRef<Group>(null);
  const invalidate = useThree((state) => state.invalidate);
  const surface = useMemo(() => surfaceTexture(), []);
  useEffect(() => () => surface.dispose(), [surface]);
  useEffect(
    () =>
      angle.on("change", (next) => {
        if (pot.current) pot.current.rotation.y = next;
        invalidate();
      }),
    [angle, invalidate],
  );

  return (
    <>
      <hemisphereLight args={["#fff4de", "#b58366", 1.8]} />
      <directionalLight
        color="#fff5e2"
        intensity={3.7}
        position={[-3.6, 4.5, 4]}
      />
      <directionalLight
        color="#ffd3a0"
        intensity={2.3}
        position={[3, 2.7, -2]}
      />
      <directionalLight color="#eae6da" intensity={0.75} position={[2, 1, 4]} />
      <group ref={pot} rotation={[0, angle.get(), 0]}>
        <mesh>
          <latheGeometry args={[body, 88]} />
          <meshStandardMaterial
            map={surface}
            roughness={0.61}
            metalness={0.06}
          />
        </mesh>
        <mesh position={[0.61, -0.53, 0]} rotation={[0, 0, -0.6]}>
          <latheGeometry args={[spout, 52]} />
          <meshStandardMaterial color="#53392b" roughness={0.62} />
        </mesh>
        <mesh>
          <tubeGeometry args={[handle, 54, 0.078, 14, false]} />
          <meshStandardMaterial color="#52382b" roughness={0.6} />
        </mesh>
        <mesh>
          <latheGeometry args={[stopper, 44]} />
          <meshStandardMaterial color="#453123" roughness={0.56} />
        </mesh>
      </group>
    </>
  );
}
