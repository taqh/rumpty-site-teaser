import { Composition } from "remotion";

import { Teaser, TEASER_FRAMES } from "./Teaser";
import type { TeaserProps } from "./Teaser";

/** The cuts. `npm run render` renders each to out/rumpty-site-teaser-<id>.mp4. */
const CUTS: ({ id: string } & TeaserProps)[] = [
  { id: "plain-sound", sound: true },
  { id: "plain", sound: false },
];

export const Root = () => (
  <>
    {CUTS.map(({ id, ...props }) => (
      <Composition component={Teaser} defaultProps={props} durationInFrames={TEASER_FRAMES} fps={30} height={1080} id={id} key={id} width={1920} />
    ))}
  </>
);
