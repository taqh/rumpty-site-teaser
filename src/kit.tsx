import type { CSSProperties, ReactNode } from "react";
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

export const BG = "#050505";

export const FONTS = `
@font-face { font-family: 'Host Grotesk'; src: url('${staticFile("fonts/host-grotesk-latin-wght-normal.woff2")}') format('woff2'); font-weight: 300 800; }
@font-face { font-family: 'Inter'; src: url('${staticFile("fonts/inter-latin-wght-normal.woff2")}') format('woff2'); font-weight: 100 900; }
@font-face { font-family: 'Geist Mono'; src: url('${staticFile("fonts/geist-mono-latin-wght-normal.woff2")}') format('woff2'); font-weight: 100 900; }
`;
export const DISPLAY = "'Host Grotesk', 'Inter', sans-serif";

export const ease = Easing.bezier(0.45, 0, 0.2, 1);

/** Interpolates over `[from, to]` frames with the house easing, clamped. */
export const tween = (
  frame: number,
  [from, to]: [number, number],
  [a, b]: [number, number],
  easing = ease
) =>
  interpolate(frame, [from, to], [a, b], {
    easing,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

/** Several keyframes at once: `keys` are frames, `values` the value at each. */
export const path = (frame: number, keys: number[], values: number[]) =>
  interpolate(frame, keys, values, {
    easing: ease,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

export interface Camera {
  /** Point on the plane, in its CSS pixels, that sits at the centre of the frame. */
  fx: number;
  fy: number;
  scale: number;
  rx: number;
  ry?: number;
  rz: number;
}

/**
 * A flat capture laid in 3D and filmed close, Autumn-style: the focus point
 * is sharp, everything away from it falls into blur.
 */
export const Plane = ({
  cam,
  width,
  height,
  children,
  focusRadius = 520,
  blur = 7,
}: {
  cam: Camera;
  width: number;
  height: number;
  children: ReactNode;
  focusRadius?: number;
  blur?: number;
}) => {
  const { width: W, height: H } = useVideoConfig();
  const transform = `translate(${W / 2}px, ${H / 2}px) rotateX(${cam.rx}deg) rotateY(${cam.ry ?? 0}deg) rotateZ(${cam.rz}deg) scale(${cam.scale}) translate(${-cam.fx}px, ${-cam.fy}px)`;
  const layer: CSSProperties = {
    height,
    left: 0,
    position: "absolute",
    top: 0,
    transform,
    transformOrigin: "0 0",
    width,
  };
  const mask = `radial-gradient(ellipse ${focusRadius * 1.35}px ${focusRadius}px at ${cam.fx}px ${cam.fy}px, #000 35%, transparent 100%)`;

  return (
    <AbsoluteFill style={{ perspective: 1700, perspectiveOrigin: "50% 45%" }}>
      <div style={{ ...layer, filter: `blur(${blur}px) brightness(0.7)` }}>{children}</div>
      <div style={{ ...layer, WebkitMaskImage: mask, maskImage: mask }}>{children}</div>
    </AbsoluteFill>
  );
};

/** A 2x capture shown at its CSS size. */
export const Shot = ({ src, width, height, style }: { src: string; width: number; height: number; style?: CSSProperties }) => (
  <Img src={staticFile(src)} style={{ display: "block", height, width, borderRadius: 14, ...style }} />
);

export interface SeqFrame {
  f: string;
  t: number;
  tag?: string;
}

/** The capture in a recorded sequence that was on screen at `ms`. */
export const SeqImage = ({ dir, frames, ms, width, height }: { dir: string; frames: SeqFrame[]; ms: number; width: number; height: number }) => {
  let pick = frames[0];
  for (const fr of frames) {
    if (fr.t <= ms) pick = fr;
    else break;
  }
  return <Shot height={height} src={`${dir}/${pick.f}`} width={width} />;
};

/** The pointer, drawn on the plane so it tilts with it. `press` 0–1 squeezes it on a click. */
export const Cursor = ({ x, y, press = 0, opacity = 1 }: { x: number; y: number; press?: number; opacity?: number }) => (
  <svg
    height={30}
    style={{ left: x, opacity, position: "absolute", top: y, transform: `scale(${1 - press * 0.18})`, transformOrigin: "4px 4px", filter: "drop-shadow(0 4px 10px rgba(0,0,0,0.6))" }}
    viewBox="0 0 24 30"
    width={24}
  >
    <path d="M3 2 L3 24 L8.5 18.5 L12.5 27.5 L16 26 L12 17 L20 17 Z" fill="#fff" stroke="#111" strokeLinejoin="round" strokeWidth={1.6} />
  </svg>
);

/** A soft ring where a click lands. */
export const ClickRing = ({ x, y, t }: { x: number; y: number; t: number }) =>
  t <= 0 || t >= 1 ? null : (
    <div
      style={{
        border: "2px solid rgba(255,255,255,0.7)",
        borderRadius: 999,
        height: 44,
        left: x - 22,
        opacity: 1 - t,
        position: "absolute",
        top: y - 22,
        transform: `scale(${0.4 + t * 1.2})`,
        width: 44,
      }}
    />
  );

/** Fades a scene in and out through a little blur, so cuts feel like a lens. */
export const SceneFade = ({ children, duration, inFrames = 10, outFrames = 10 }: { children: ReactNode; duration: number; inFrames?: number; outFrames?: number }) => {
  const frame = useCurrentFrame();
  const opacity = Math.min(tween(frame, [0, inFrames], [0, 1]), tween(frame, [duration - outFrames, duration], [1, 0]));
  const blur = (1 - opacity) * 14;
  return <AbsoluteFill style={{ filter: blur > 0.1 ? `blur(${blur}px)` : undefined, opacity }}>{children}</AbsoluteFill>;
};

/** Dark edges, like the reference. */
export const Vignette = () => (
  <AbsoluteFill style={{ background: "radial-gradient(ellipse 75% 70% at 50% 48%, transparent 45%, rgba(0,0,0,0.85) 100%)", pointerEvents: "none" }} />
);

/** A short line that blurs into place word by word and, from `end`, blurs away whole. */
export const Caption = ({ text, start, end, style }: { text: string; start: number; end?: number; style?: CSSProperties }) => {
  const frame = useCurrentFrame();
  const words = text.split(" ");
  const out = end === undefined ? 1 : tween(frame, [end, end + 12], [1, 0]);
  return (
    <div style={{ color: "#f4f4f4", filter: out < 1 ? `blur(${(1 - out) * 10}px)` : undefined, fontFamily: DISPLAY, fontSize: 46, fontWeight: 500, letterSpacing: "-0.02em", opacity: out, position: "absolute", ...style }}>
      {words.map((w, i) => {
        const p = tween(frame, [start + i * 3, start + i * 3 + 14], [0, 1]);
        return (
          <span key={`${w}-${i}`} style={{ display: "inline-block", filter: `blur(${(1 - p) * 10}px)`, marginRight: "0.26em", opacity: p, transform: `translateY(${(1 - p) * 14}px)` }}>
            {w}
          </span>
        );
      })}
    </div>
  );
};

export interface FlowFrame {
  f: string;
  vt: number;
  x: number;
  y: number;
}

/** Where a recorded flow is at video frame `frame`: its capture, and the pointer eased between captures. */
export const flowAt = (frames: FlowFrame[], frame: number) => {
  let i = 0;
  while (i + 1 < frames.length && frames[i + 1].vt <= frame) i++;
  const a = frames[i];
  const b = frames[i + 1] ?? a;
  const t = b.vt > a.vt ? Math.min(1, Math.max(0, (frame - a.vt) / (b.vt - a.vt))) : 0;
  return { f: a.f, x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
};

/** A slow, even move between two camera positions: the steady-cam default. */
export const glide = (frame: number, duration: number, from: Camera, to: Camera): Camera => {
  const t = interpolate(frame, [0, duration], [0, 1], { easing: Easing.inOut(Easing.sin), extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const mix = (a: number, b: number) => a + (b - a) * t;
  return { fx: mix(from.fx, to.fx), fy: mix(from.fy, to.fy), rx: mix(from.rx, to.rx), ry: mix(from.ry ?? 0, to.ry ?? 0), rz: mix(from.rz, to.rz), scale: mix(from.scale, to.scale) };
};

/** Camera stops at each key and glides between them, never faster than the gap allows. */
export const track = (frame: number, keys: [number, Camera][]): Camera => {
  if (frame <= keys[0][0]) return keys[0][1];
  for (let i = 0; i + 1 < keys.length; i++) {
    const [f0, c0] = keys[i];
    const [f1, c1] = keys[i + 1];
    if (frame <= f1) return glide(frame - f0, f1 - f0, c0, c1);
  }
  return keys[keys.length - 1][1];
};
