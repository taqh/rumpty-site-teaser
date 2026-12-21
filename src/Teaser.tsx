import type { ComponentType } from "react";
import { AbsoluteFill, Sequence, useCurrentFrame } from "remotion";
import { BG, DISPLAY, FONTS, Plane, SceneFade, Shot, Vignette, track, tween } from "./kit";
import type { Camera } from "./kit";
import { Logomark } from "./Logo";
import { Soundtrack } from "./Sound";
import type { Cue } from "./Sound";

const W = 1440;
const cam = (fx: number, fy: number, scale: number, rx = 28, rz = -9, ry = 0): Camera => ({ fx, fy, rx, ry, rz, scale });

/** Frame counts of each recording in public/rec (capture/record.mjs, 30 fps on the page's own clock). */
const REC = { energy: 170, hero: 230, lagos: 120, products: 240, terminal: 360 } as const;

/** One frame of a recording: `at` is the recording frame, clamped to what was captured. */
const Rec = ({ name, at, height, ext = "jpg" }: { name: keyof typeof REC; at: number; height: number; ext?: string }) => {
  const i = Math.max(0, Math.min(REC[name] - 1, Math.floor(at)));
  return <Shot height={height} src={`rec/${name}/${String(i).padStart(4, "0")}.${ext}`} style={{ borderRadius: 0 }} width={W} />;
};

// 1. The hero, from the first paint: the heading blurs in, the underline draws, the sprout
// grows out of the "o" and the butterfly lands on it. The camera starts on the whole line
// and settles close on "eco". Heading box: x 104–841, y 196–246; "eco" centre (235, 221).
const HERO_FRAMES = 214;
/** The recording frame where the stem starts to grow. */
const SPROUT_AT = 70;
/** Recording frames skipped at the start, while only the header is on screen. */
const HERO_LEAD = 4;
const Hero = () => {
  const f = useCurrentFrame();
  const camera = track(f, [
    [0, cam(480, 224, 2.3, 22, -6)],
    [44, cam(430, 222, 2.45, 22, -6)],
    [100, cam(256, 214, 3.7, 21, -6)],
    [HERO_FRAMES, cam(224, 206, 4.4, 20, -5)],
  ]);
  return (
    <AbsoluteFill>
      <Plane blur={6} cam={camera} focusRadius={300} height={620} width={W}>
        <Rec at={HERO_LEAD + f} ext="png" height={620} name="hero" />
      </Plane>
      <Vignette />
    </AbsoluteFill>
  );
};

// 2. The hero demo: the terminal signs in, starts a VM and exposes it, and the
// LAGOS-1 panel fills. Played at 1.7x from the second command.
const TERMINAL_FRAMES = 122;
const Terminal = () => {
  const f = useCurrentFrame();
  const camera = track(f, [
    [0, cam(440, 480, 2.05, 28, -9)],
    [TERMINAL_FRAMES, cam(960, 460, 2.0, 28, -9)],
  ]);
  return (
    <AbsoluteFill>
      <Plane cam={camera} focusRadius={560} height={900} width={W}>
        <Rec at={150 + f * 1.7} height={900} name="terminal" />
      </Plane>
      <Vignette />
    </AbsoluteFill>
  );
};

// 3. The building blocks: the product cards run their loops as the camera crosses them.
const PRODUCTS_FRAMES = 112;
const Products = () => {
  const f = useCurrentFrame();
  const camera = track(f, [
    [0, cam(300, 440, 1.95, 30, -10)],
    [70, cam(860, 470, 1.85, 30, -10)],
    [PRODUCTS_FRAMES, cam(1000, 640, 1.8, 30, -10)],
  ]);
  return (
    <AbsoluteFill>
      <Plane cam={camera} focusRadius={520} height={1300} width={W}>
        <Rec at={12 + f * 1.2} height={1300} name="products" />
      </Plane>
      <Vignette />
    </AbsoluteFill>
  );
};

// 4. Closer to your users: the latency bars fill.
const LAGOS_FRAMES = 72;
const Lagos = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill>
      <Plane cam={track(f, [[0, cam(430, 400, 1.8, 30, -10)], [LAGOS_FRAMES, cam(820, 420, 1.72, 30, -10)]])} focusRadius={520} height={900} width={W}>
        <Rec at={4 + f} height={900} name="lagos" />
      </Plane>
      <Vignette />
    </AbsoluteFill>
  );
};

// 5. Sun by day, batteries by night: the power mix rises and splits, recorded at 0.4x
// (capture/record.mjs) so it reads slower than on the live site.
const ENERGY_FRAMES = 150;
const Energy = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill>
      <Plane cam={track(f, [[0, cam(420, 400, 1.65, 32, -11)], [ENERGY_FRAMES, cam(980, 410, 1.6, 32, -11)]])} focusRadius={560} height={900} width={W}>
        <Rec at={f} height={900} name="energy" />
      </Plane>
      <Vignette />
    </AbsoluteFill>
  );
};

// 6. The NDPC registration in the footer.
const NDPC_FRAMES = 68;
const Ndpc = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill>
      <Plane cam={track(f, [[0, cam(330, 750, 2.25, 26, -8)], [NDPC_FRAMES, cam(420, 752, 2.15, 26, -8)]])} focusRadius={440} height={900} width={W}>
        <Shot height={900} src="rec/footer.png" style={{ borderRadius: 0 }} width={W} />
      </Plane>
      <Vignette />
    </AbsoluteFill>
  );
};

// End card: the mark and the wordmark, as in the dashboard teaser.
const End = () => {
  const f = useCurrentFrame();
  const word = tween(f, [10, 28], [0, 1]);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div style={{ alignItems: "center", display: "flex", gap: 28 }}>
        <Logomark size={110} start={0} />
        <div style={{ color: "#f4f4f4", filter: `blur(${(1 - word) * 12}px)`, fontFamily: DISPLAY, fontSize: 92, fontWeight: 600, letterSpacing: "-0.03em", opacity: word, transform: `translateX(${(1 - word) * -20}px)` }}>
          RumptyCloud
        </div>
      </div>
    </AbsoluteFill>
  );
};

const OVERLAP = 8;
/** The end card's frame where the mark's first piece springs in: the swell stops and the reveal sounds. */
const REVEAL = 3;
/** Each scene, with its sounds on frames counted from the scene's start. */
const SCENES: { c: ComponentType; d: number; cues?: Cue[] }[] = [
  { c: Hero, cues: [{ at: SPROUT_AT - HERO_LEAD - 2, sound: "think" }], d: HERO_FRAMES },
  { c: Terminal, d: TERMINAL_FRAMES },
  { c: Products, d: PRODUCTS_FRAMES },
  { c: Lagos, d: LAGOS_FRAMES },
  { c: Energy, d: ENERGY_FRAMES },
  { c: Ndpc, d: NDPC_FRAMES },
  { c: End, cues: [{ at: REVEAL, sound: "swell" }, { at: REVEAL, sound: "bloom" }], d: 78 },
];
const starts = SCENES.reduce<number[]>((acc, s, i) => [...acc, i === 0 ? 0 : acc[i - 1] + SCENES[i - 1].d - OVERLAP], []);
export const TEASER_FRAMES = starts.at(-1)! + SCENES.at(-1)!.d;
const CUES = SCENES.flatMap(({ cues = [] }, i) => cues.map((c) => ({ ...c, at: starts[i] + c.at })));

/** One cut of the teaser, with or without sound. A type, not an interface, so Remotion's props accept it. */
export type TeaserProps = { sound: boolean };

export const Teaser = ({ sound }: TeaserProps) => (
  <AbsoluteFill style={{ backgroundColor: BG }}>
    <style>{FONTS}</style>
    {SCENES.map(({ c: Scene, d }, i) => (
      <Sequence durationInFrames={d} from={starts[i]} key={i}>
        <SceneFade duration={d} inFrames={i === 0 ? 18 : OVERLAP + 2} outFrames={i === SCENES.length - 1 ? 16 : OVERLAP + 2}>
          <Scene />
        </SceneFade>
      </Sequence>
    ))}
    {sound ? <Soundtrack cues={CUES} reveal={starts.at(-1)! + REVEAL} total={TEASER_FRAMES} /> : null}
  </AbsoluteFill>
);
