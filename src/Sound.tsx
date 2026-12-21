import { Html5Audio, Sequence, interpolate, staticFile, useVideoConfig } from "remotion";
import SOUNDS from "../public/sound/sounds.json";

export type Sound = Exclude<keyof typeof SOUNDS, "bed">;

/** A sound, and the frame its hit lands on (the swell ends there). */
export interface Cue {
  at: number;
  sound: Sound;
}

/** Mix levels in dB. sound/make.mjs writes every file at a -1 dBFS peak. */
const LEVEL: Record<Sound | "bed", number> = { bed: -11, bloom: -1.5, cascade: -10, swell: -8, think: -12 };
const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
/** Everything 6 dB under the dashboard teaser's mix, so this one sits quieter. */
const MASTER_DB = -6;
const gain = (db: number) => 10 ** ((db + MASTER_DB) / 20);

/**
 * The bed under everything, and each cue on its frame. The bed fades in with the picture,
 * steps back for the reveal, and everything fades out with the last frames.
 */
export const Soundtrack = ({ cues, reveal, total }: { cues: Cue[]; reveal: number; total: number }) => {
  const { fps } = useVideoConfig();
  const out = (frame: number) => interpolate(frame, [total - 24, total], [1, 0], CLAMP);
  return (
    <>
      <Html5Audio
        src={staticFile(`sound/${SOUNDS.bed.files[0]}`)}
        volume={(f) => gain(LEVEL.bed) * interpolate(f, [0, 75, reveal - 8, reveal + 24], [0, 1, 1, 0.45], CLAMP) * out(f)}
      />
      {cues.map((c, i) => {
        const { files, hit } = SOUNDS[c.sound];
        const from = c.at - Math.round(hit * fps);
        const nth = cues.slice(0, i).filter((x) => x.sound === c.sound).length;
        return (
          <Sequence from={from} key={`${c.sound}-${c.at}`} layout="none">
            <Html5Audio src={staticFile(`sound/${files[nth % files.length]}`)} volume={(f) => gain(LEVEL[c.sound]) * out(from + f)} />
          </Sequence>
        );
      })}
    </>
  );
};
