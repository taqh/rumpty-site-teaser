# Rumpty site teaser

A launch teaser (25.6 seconds) for the redesigned RumptyCloud marketing site, made with Remotion from real captures of `moonlight-ng/rumpty`. It follows the dashboard teaser (`taqh/rumpty-dashboard-teaser`): the same camera, fades, end card and generated sound.

## Render

The captures are committed in `public/rec/`, so rendering needs no recapture. Remotion downloads its own headless browser on first render.

```bash
npm install
npm run studio        # preview and scrub in the browser
npm run render        # writes out/rumpty-site-teaser-plain-sound.mp4 and -plain.mp4 (1920x1080, 30 fps, CRF 14)
```

## Cuts (src/Root.tsx)

- `plain-sound`: no captions, with sound (the dashboard teaser's posted cut).
- `plain`: no captions, no sound.

## Scenes (src/Teaser.tsx)

1. The hero from the first paint: "The eco friendly cloud for everyone" blurs in, the underline draws, the sprout grows out of the "o" on its own and the butterfly lands on it. The camera starts on the whole line and settles close on "eco".
2. The hero demo terminal: `rumpty login`, `rumpty vm start warm-jollof`, `rumpty expose`, and the LAGOS-1 panel filling (played at 1.7x).
3. The building blocks: the product cards run their loops (deploy pipeline, VM boot, queries, buckets, AI inference, Kubernetes).
4. Closer to your users: the Lagos latency bars.
5. Sun by day, batteries by night: the power mix chart rises and splits, recorded at 0.4x so it plays slower than on the live site (`speed` in `capture/record.mjs`).
6. The NDPC registration badge in the footer.
7. The logomark and RumptyCloud wordmark.

## The hero heading

The live site types through "for all", "built for developers" and so on. The teaser uses the heading from before that change (commit `b593614`, "The eco friendly cloud for everyone"), with the sprout growing on its own as it does now. This was a local edit to `src/components/home/hero-heading.tsx` for the capture only: drop the `TypedWord` and write "friendly cloud for everyone". It is saved as `capture/hero-heading.patch` (made against `moonlight-ng/rumpty` at `362791c`). The site repo is unchanged.

## Recapturing (capture/)

1. Clone `moonlight-ng/rumpty`, apply the hero edit (`git apply ../rumpty-site-teaser/capture/hero-heading.patch`), then `pnpm install && pnpm build && pnpm start -p 3100`. Don't commit or push that edit.
2. `npm run capture` (or `node capture/record.mjs hero terminal` for some shots) writes every shot to `capture/output/<shot>/`. Copy them to `public/rec/` (the footer's single frame goes to `public/rec/footer.png`).

The page runs on a fake clock: Playwright's `page.clock` fakes timers, `requestAnimationFrame` and `performance.now`, and every Web Animation is held at that same time, so each capture is exactly 1/30 s after the last and motion's springs, the typing and the charts play at their real speed. Requests to rumptycloud.com are blocked during capture.

Settings, all optional, as environment variables (see `capture/config.mjs`):

- `CHROME_PATH`: a Chrome or Chromium binary. Unset uses Playwright's own (`npx playwright install chromium`).
- `SITE_URL`: where the site build is served. Default `http://localhost:3100`.
- `OUT_DIR`: where captures go. Default `capture/output`.

## Sound (sound/, src/Sound.tsx)

The same generated sounds as the dashboard teaser (`sound/make.mjs`, `npm run sound`): the warm bed under everything, the shimmer as the sprout grows, and the swell and felt-piano bloom on the logo. The whole mix sits 6 dB under the dashboard teaser's (`MASTER_DB` in `src/Sound.tsx`). The mallet cascade is generated but not used here.
