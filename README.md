# Noir ASCII Portrait

The **noir edition** of the animated ASCII portrait, styled like a modern ASCII-art reference. The person is cut out of the photo and drawn in crisp, vivid characters (`0 O o = - .`) in tight rows on a **black background**, with only a faint grey ghost of the original scene. The framing is a close-up, so the face is large, bright and detailed. It opens with a **drone light show**: thousands of glowing drones fly in from every direction, pack into one bright circle in the middle of the screen, then spread out and build the portrait, every character placed by its own drone. Natural eye blinking, the "Tap to begin" screen and the looping background music are all included.

**Face, scarf and dress keep their exact shape from the photo.** Every character sits exactly where that part of the photo is. The style changes only colour intensity, shading contrast and which characters are used, never shapes, proportions or positions. It is built with plain HTML, CSS and JavaScript (no frameworks, libraries, build tools or server code), so you can host it for free on **GitHub Pages**.

---

## Main features

**Noir look**
- **Person cut out with a mask.** `images/portrait-mask.png` marks the person: face, scarf, tikka, dress, shoulders and clutch. Everything else becomes black.
- **Crisp characters on black:** dots, dashes, equals signs and zeros (`. - : = + o O 0`), with clear black gaps between rows, like the reference.
- **Vivid colours:** the same hues as the photo, but richer and brighter.
- **Detail boost:** local contrast makes the eyes, glasses, nose, lips and fabric folds pick distinct characters.
- **Face-first brightness:** the character scale is set from the face, so the face gets the full range and the most detail.
- **Close-up framing:** head and shoulders fill the screen, with the face in focus.
- **Ghost background:** a faint grey `. -` texture of the original stage, like the reference's subtle backdrop.

**Everything from the original project**

- **The whole photo, background included.** The entire photograph (stage, flowers, chairs, decoration) is converted to ASCII and fills the screen edge to edge. On each screen shape, only the edges of the photo are trimmed, and the face always stays in view. Nothing is ever stretched.
- **Tiny characters, clear face.** Each character is only about 3 px wide (a little bigger than two dots), so there are tens of thousands of them on a computer screen. Each one is drawn in that spot's original colour and chosen by brightness, so the face is clearly recognisable on phones and large screens alike. It is never reshaped or retouched (see [How the face is protected](#how-the-face-is-protected)).
- **Bright, true colours.** A wash of each cell's own colour sits under the characters, and the characters are slightly brightened (same hue), so the portrait looks bright and close to the photo rather than dark.
- **Natural eye blinking.** Blinks happen at irregular intervals (about 2–7 seconds apart), sometimes as a double blink. Each blink lasts roughly 0.25 seconds. Only the cells over the eyes change: the upper lid comes down, the lower lid rises slightly, then both open again.
- **Touch and mouse waves.** Move the mouse, or slide a finger, over the portrait and water-like ripples spread out from that spot through the characters, with a soft light on the wave crests. A tap or click makes a single ring. Faster strokes make slightly stronger waves. The waves fade within about a second and the picture settles back exactly as it was. They use the graphics card (WebGL) for smooth, per-pixel waves; on the rare browser without WebGL, a simpler version moves whole characters instead. Waves start once the opening has finished, and are switched off if the device asks for reduced motion.
- **Drone light-show opening (about 9 seconds, 4 stages).**
  - **1 – Convergence.** Thousands of glowing LED drones enter from every direction (top, bottom, left, right and all four corners), each on its own smooth curved path toward the centre.
  - **2 – Circular cluster.** They pack into one perfectly round, dense cluster at the exact centre of the screen. Its diameter is exactly 50% of the screen width (on very wide, short screens it is capped so it stays fully visible). It glows brightly and holds briefly.
  - **3 – Outward expansion.** Every drone leaves the circle on its own smooth path to its exact spot. The portrait is built only by the drones landing: a character appears the moment its drone arrives. There are no rings, spirals or other shapes, and no fade-in or morphing.
  - **4 – Final reveal.** When every drone has landed, the portrait lights up brightly and stays still for a few seconds, then the normal animation (blinking, sparkles) continues.
  - One drone per character (on very large screens one drone carries a small group of 2 or 4 characters, to stay smooth).
- **Alternative opening `drone`: 3D drone-camera flight (about 2.4 seconds).**
  - The camera starts high, far away and banked, looking across the portrait like a drone over a landscape. It sweeps in from the side, descends and levels out into the normal front view.
  - During the flight the picture becomes a 3D relief: the faint background stays at ground level, the scarf and dress rise by brightness, and the face rides on top **as one rigid piece**, so its features never separate.
  - The characters materialise from the outside in, with the face last. The relief flattens back exactly into the final image as the camera lands.
  - It is rendered in true perspective by the browser's graphics chip, so it stays smooth on phones.
  - Set `intro.style: 'flyin'` to get the previous opening back (below).
- **Alternative opening `flyin` (about 1 second, fast-forward style).**
  - Black letterbox bars frame the screen.
  - Thousands of characters stream in from every direction, leaving light trails, and a few drop in from the "camera". Each one lands on its own spot.
  - The picture assembles cell by cell, the background first and the face last, while the view slowly pulls back.
  - A soft bloom of light and a light sweep finish the shot, then the bars slide away.
- **Gentle animation afterwards.**
  - A band of light sweeps across now and then, and the colours slowly breathe (these effects only brighten).
  - Star-like twinkles appear on the bright parts of the background (lights and gold decoration), and occasional characters sparkle.
  - Small light specks float upward across the picture.
  - The portrait has a very slight breathing scale.
  - None of these effects ever touch the face.
- **Colours from the photo.** The background, glow and button colours are extracted from the photograph at runtime.
- **Fully responsive.** The page works on desktop, laptop, tablet, Android and iPhone, in portrait and landscape. It never scrolls sideways, and the number of characters adapts to the screen.
- **Background music.** `audio/anik.mp3` tries to play the moment the page opens. It loops at 50% volume, and a small control lets visitors pause, resume and mute it. See [Automatic music](#automatic-music-what-is-possible) for when browsers allow it to start without a tap.
- **Installable as an app.** Visitors can add the site to their home screen or install it as an app. When opened that way, Chrome and Edge let the music start automatically with sound.
- **Efficient.** The still portrait is drawn once and reused every frame. The number of characters and the canvas resolution are capped on very large screens, animation is limited to 30 fps (24 fps on low-power devices), it pauses automatically in background tabs, and it respects "reduce motion" settings.
- **Graceful errors.** If the photo or the music file is missing, the page explains what to do and everything else keeps working.

## Technologies used

- **HTML5**: page structure, `<canvas>` and `<audio>`
- **CSS3**: custom properties, Grid, Flexbox, media queries, keyframe animations and `backdrop-filter`
- **Vanilla JavaScript (ES2017+)**: Canvas 2D rendering, `requestAnimationFrame` and the HTML Audio API

No React, Angular, Vue, Node.js, PHP or backend is needed.

## Project structure

```text
ascii-noir-portrait/
│
├── index.html                  ← the page (must stay in the top folder)
├── style.css                   ← all styles
├── script.js                   ← ASCII engine, animation, blinking, music
├── manifest.webmanifest        ← makes the site installable as an app
├── sw.js                       ← service worker (needed for installing; network-first)
├── README.md                   ← this file
├── GITHUB_PAGES_GUIDE.md       ← step-by-step hosting guide for beginners
│
├── images/
│   ├── portrait.jpg            ← the photograph
│   ├── icon-192.png            ← app icon (home screen)
│   ├── icon-512.png            ← app icon (large)
│   └── portrait-embedded.js    ← optional copy of the photo, only for double-click viewing
│
├── audio/
│   └── anik.mp3                ← YOUR music file (add it yourself, see below)
│
└── tools/
    └── embed-portrait.html     ← regenerates portrait-embedded.js after changing the photo
```

> **Add your music:** `anik.mp3` is not included. Copy your file into the `audio` folder and name it exactly `anik.mp3` (all lowercase). You can delete `audio/README.txt`.

## Run it locally

**Option A: double-click `index.html`.** This works in most browsers, but in Chrome and Edge the black background may not appear (they block reading the mask from a folder). Use Option B to see the noir look exactly as it will be online. Chrome and Edge do not let pages opened from a folder read image pixels, so the script then uses `images/portrait-embedded.js` automatically.

**Option B: run a tiny local server (recommended, and closest to GitHub Pages).**

1. Open a terminal or command prompt in the project folder.
2. Run **one** of these:
   - Python 3: `python -m http.server 8000` (on macOS/Linux you may need `python3`)
   - Node.js: `npx serve .`
3. Open <http://localhost:8000> in your browser.

**Option C: Visual Studio Code.** Install the *Live Server* extension, right-click `index.html` and choose **Open with Live Server**.

## Replace the portrait photograph

**This edition also needs a mask of the person** (step 4 below).

The blinking needs to know where the eyes are, so changing the photo takes four steps:

1. **Replace the file.** Save your new photo as `images/portrait.jpg`, replacing the old one. Use a clear, front-facing photo with both eyes visible; about 800–2000 px wide is plenty.
2. **Mark the eyes.** Start a local server (Option B above) and open <http://localhost:8000/?calibrate>.
   - Click the centre of the eye on the **left side of the picture**, then the eye on the **right side**.
   - Check the green ellipses and the yellow crop frame, then click **Copy settings**.
   - Open `script.js` and find the `eyes: { … },` block near the top (inside `CONFIG`). Replace that whole block with the copied text, then save.
3. **Make the person mask.** Remove the background from your new photo with any tool:
   - remove.bg, Canva (**Edit photo → BG Remover**), Photoshop (**Remove Background**) or Photopea.
   - Save it as a **PNG at the same size as `portrait.jpg`**, named `images/portrait-mask.png`.
   - Either kind works: a transparent "background removed" PNG, or a black-and-white mask (white = person).
   - Make sure the scarf and the whole dress are included. If the mask is missing, the whole photo is drawn instead.
4. **Update the double-click copy (optional).** If you open the site by double-clicking `index.html`, open `tools/embed-portrait.html`, choose your new photo, and save the downloaded `portrait-embedded.js` into `images/`. If you only use a local server or GitHub Pages, you can delete `images/portrait-embedded.js` instead.

Then reload the page. Add `?debug` to the address to see outlines of the eye and face areas, and press **B** to trigger a blink.

How the photo fills the screen is set by `fit` in `CONFIG`:
- `'cover'` (default): the photo fills the whole screen. Edges are trimmed to the screen's shape around the face. `focusY` sets where the eyes sit vertically (0 = top, 1 = bottom).
- `'contain'`: the entire photo is always shown, centred, with a small margin.

## Replace the background music

1. Name your file exactly **`anik.mp3`** (lowercase) and put it in the `audio` folder, replacing any old one.
2. To use a different name, change the `src` of the `<audio id="bgm">` tag in `index.html`.
3. Keep the file under 25 MB if you upload through the GitHub website. A 128–192 kbps MP3 sounds good and loads quickly on phones.
4. To change the starting volume, edit `audio: { volume: 0.5 }` in `CONFIG` (0 = silent, 1 = full).

## Useful settings (`CONFIG` at the top of `script.js`)

| Setting | What it does |
|---|---|
| `fit`, `focusY` | Fill the screen (`'cover'`) or show the whole photo (`'contain'`); eye height on screen |
| `grid.targetCellPx` | Character size in CSS pixels (default `3.4`; try `4`–`6` for bigger, more visible characters) |
| `grid.maxCells`, `maxCanvasPixels` | Speed limits for very large screens |
| `cellFill` | Strength of the colour wash under the characters (0 = characters only; higher = brighter, more photo-like) |
| `glyphBoost` | How much the characters are brightened (1 = original brightness) |
| `gradientTint` | Strength of the artistic gradient outside the face (0 = off) |
| `edgeChars`, `edgeThreshold` | Use `- / \| \` along strong edges for crisper detail |
| `blink.minGap`, `maxGap`, `close`, `hold`, `open` | Blink timing in milliseconds |
| `enterScreen` | Show the "Tap to begin" screen when the browser blocks music (`true`/`false`) |
| `closeUp` | How close the framing is (smaller = closer; `0` = whole photo) |
| `vivid.saturation`, `brightness`, `contrast`, `detail` | Colour richness, brightness, contrast and feature detail of the person |
| `vivid.fabricDetail` | Extra texture for scarf and dress folds (`0` = off; the face is never affected) |
| `ghost.opacity`, `ghost.chars` | Visibility of the faint background (`0` = pure black) and its characters |
| `image.mask` | Path of the person mask |
| `intro.style` | `'lightshow'` (4-stage drone light show, default), `'drone'` (3D drone-camera flight) or `'flyin'` (characters fly in from all sides) |
| `lightshow.enter`, `cluster`, `build`, `final` | Seconds for stage 1 (fly in), stage 2 (circle holds), stage 3 (build the portrait) and stage 4 (final glow); all divided by `intro.speed` |
| `lightshow.diameter` | Circle diameter as a fraction of the screen width (`0.5` = exactly 50%) |
| `lightshow.maxDrones`, `lowPowerMaxDrones` | Most drones used on normal and on low-power devices; above this one drone carries 2 or 4 characters |
| `lightshow.ledColor`, `clusterColor`, `glow` | Drone light colour in flight, colour of the circle (RGB), and strength of the glow |
| `drone.duration`, `tilt`, `bank`, `yaw`, `slide`, `distance` | Length of the flight and the drone's starting angle, roll, side angle, side offset and distance |
| `drone.rise`, `drone.layers`, `drone.reveal` | Height of the 3D relief, number of relief layers, how long the picture takes to materialise |
| `ripple.enabled` | `true` = touch/mouse waves on, `false` = off |
| `ripple.amplitude`, `wavelength`, `speed`, `life` | How far the characters are pushed, distance between crests, how fast the rings spread (all CSS px) and how long one ring lasts (seconds) |
| `ripple.spacing`, `highlight`, `maxRings` | A new ring every N px of movement, brightness of the crests (`0` = none), most rings at once |
| `intro.speed` | Speed of the cinematic opening: `1` ≈ 1 second, `1.5` faster, `0.7` slower |
| `intro.duration`, `firstArrival`, `assemble`, `travel`, `zoom`, `flyers` | Fine-tuning of the opening |
| `shimmer`, `sparkle`, `glints`, `particles` | Light sweep, character sparkle, background twinkles, floating specks |
| `fps`, `lowPowerFps` | Frame-rate caps |

## How the face is protected

- The photo is only ever *trimmed* to fit the screen's shape, never stretched. The character grid covers the trimmed area exactly, so proportions stay identical on every screen.
- Characters are sampled directly from the photo's pixels. No features are redrawn, smoothed or "beautified".
- **Noir edition:** the mask only decides what is shown (the person) and what becomes black; it never moves or reshapes anything. The vivid colour, face-based brightness scale and detail boost change only tones, not geometry.
- A face mask, worked out from the eye positions, keeps the shimmer, colour wash, gradient tint, sparkles, twinkles and floating specks off the face.
- Blinking changes only the cells over the measured eye openings, using eyelid colours taken from the skin just above and below each eye. Eye position, spacing and every other feature stay exactly as they are.

## Set it up on GitHub (summary)

**Option A — as a new repository** (your other sites stay as they are):
1. Unzip `ascii-noir-portrait.zip`. Copy your `anik.mp3` into its `audio` folder.
2. On GitHub, click **+ → New repository**. Name it `ascii-noir-portrait`, choose **Public**, leave "Add a README" unticked, and click **Create repository**.
3. Click **uploading an existing file**. Select **everything inside** the unzipped folder (not the folder itself), drag it in, and click **Commit changes**.
4. Go to **Settings → Pages**. Choose **Deploy from a branch**, then **main** and **/ (root)**, and click **Save**.
5. After 1–2 minutes it is live at `https://YOUR-USERNAME.github.io/ascii-noir-portrait/`.

**Option B — replace the look of an existing portrait repository:**
1. Upload `index.html`, `style.css`, `script.js`, `manifest.webmanifest`, `sw.js` and `README.md` to the top level of that repository.
2. Upload `portrait-mask.png` into its **images** folder.
3. Commit, wait 1–2 minutes, and hard-refresh (`Ctrl + F5` / `Cmd + Shift + R`).

## Deploy to GitHub Pages (summary)

1. Create a **public** repository, for example `ascii-noir-portrait`.
2. Upload everything **inside** this folder so that `index.html` is in the repository's top level.
3. Go to **Settings → Pages → Build and deployment**. Choose **Deploy from a branch**, then **main** and **/ (root)**, and click **Save**.
4. After a minute or two, your site is at `https://YOUR-USERNAME.github.io/ascii-noir-portrait/`.

For the full beginner walkthrough with troubleshooting, see **[GITHUB_PAGES_GUIDE.md](GITHUB_PAGES_GUIDE.md)**.

## Automatic music: what is possible

The page calls `play()` the instant it opens. Whether the sound actually starts is decided by the **visitor's browser, not by the website**. Every major browser blocks sound on a first visit until the visitor interacts with the page, so no website can force it for everyone. This project never tries to trick or bypass that protection.

**When the music starts by itself, with no tap**
- **Installed app or home-screen icon (Chrome and Edge, on Android and computers).** Chrome allows sound when the site has been added to the home screen on mobile or installed as an app on desktop. This is the most reliable way:
  - **Android (Chrome):** open the site, tap **⋮ → Add to Home screen** (or **Install app**), then open it from the new icon.
  - **Computer (Chrome or Edge):** click the **install icon** at the right of the address bar, or the ⬇ button in the music control, then open the installed app.
  - The ⬇ install button appears in the music control only in browsers that support installing.
- **Returning visitors on Chrome or Edge desktop.** Once someone has listened on the site a few times, Chrome's media engagement score usually lets it autoplay.
- **Firefox:** click the icon left of the address bar, then **Permissions → Autoplay → Allow Audio and Video**.
- **Safari on Mac:** go to **Safari → Settings for this website → Auto-Play → Allow All Auto-Play**.

**When a tap is still needed**
- **First visits in a normal browser tab**, on any browser.
- **iPhone and iPad (all browsers).** Apple always requires a tap for sound, even from the home screen.

In those cases a cinematic **"Tap to begin"** screen appears (a glowing play button on a dark screen). One tap starts the music and the opening together. The screen is skipped automatically whenever the browser allows autoplay, and also if `audio/anik.mp3` is missing. To never show it, set `enterScreen: false` in `CONFIG`; the music then starts on the first tap anywhere, and a small hint is shown instead.

**Other notes**
- iPhone and iPad ignore volume set by a web page, so the 50% starting volume applies on computers and Android. iPhone visitors use the hardware volume buttons, and the mute button still works.
- Pausing the music never stops the animation, and the animation never interrupts the music.

## Testing on desktop and mobile

**Desktop**
1. Open the site in Chrome, Edge, Firefox and (on a Mac) Safari.
2. Resize the window from very wide to very narrow. The picture should always fill the window, keep the face in view, keep its proportions, and never cause sideways scrolling.
3. Reload and watch the cinematic opening, then wait about 20 seconds. You should see irregular blinks; press **B** to blink on demand.
4. Check the music control: play/pause, mute and the volume slider. For a first-visit test, open a private window, where autoplay is usually blocked. You should see the hint, and a click anywhere starts the music.
5. Move the mouse over the portrait and click on it: ripples should spread from the pointer and fade within about a second.

**Phone and tablet layouts on a computer**
- In Chrome or Edge, press `F12`, then `Ctrl + Shift + M` (`Cmd + Shift + M` on Mac). Pick devices such as iPhone 12/13/14, Pixel 7 or iPad, and use the rotate button to try landscape.

**Real phones and tablets**
1. After publishing, open your GitHub Pages address on each device.
2. Try both portrait and landscape.
3. Tap anywhere to start the music if it did not start, then try pause and mute.
4. Slide a finger across the portrait: waves should follow your finger, and the page should not scroll or zoom.
5. To test before publishing, run the local server on your computer and open `http://YOUR-COMPUTER-IP:8000` on a phone connected to the same Wi-Fi. If the phone cannot reach it, allow Python through your computer's firewall.

**Checklist**
- [ ] The face looks like the photo, with no distortion, and the photo's background fills the screen.
- [ ] The colours match the photo.
- [ ] Blinks look natural and irregular.
- [ ] Mouse and finger movements make waves that settle back to the exact picture.
- [ ] There is no horizontal scrolling.
- [ ] The music loops, and pause, resume and mute work.
- [ ] The autoplay hint appears when the browser blocks sound.

## Privacy

Everything in a **public** GitHub repository, including `portrait.jpg`, `portrait-embedded.js` and `anik.mp3`, can be viewed and downloaded by anyone, and the published website is public too. Only upload photos you have the subject's permission to publish, and music you have the right to share.

## Troubleshooting (quick)

| Problem | Fix |
|---|---|
| "The portrait photo could not be found" | The file must be exactly `images/portrait.jpg` (lowercase; not `.JPG` or `.jpeg`). |
| The page says the browser blocks reading the photo | You opened it by double-clicking after changing the photo. Use a local server or regenerate `portrait-embedded.js`. |
| The music control is greyed out | `audio/anik.mp3` is missing or misnamed. |
| Music does not start | This is normal autoplay protection. Tap or click anywhere once, or open the site from the installed app or home-screen icon (Chrome/Edge). |
| The site still looks old after an update | Hard-refresh (`Ctrl + F5` / `Cmd + Shift + R`). An installed app picks up the update the next time it is opened while online. |
| The blink appears beside the eyes | Run `?calibrate` again and paste the new `eyes` settings. |

## Changelog

**Noir edition 1.7**
- New **touch and mouse waves**: moving the mouse or a finger over the portrait sends water-like ripples through the characters under it, with light on the crests. A tap makes one ring. Drawn on the graphics card (WebGL), with a simpler fallback.
- Finger moves on the portrait no longer scroll or zoom the page (so the waves follow the finger).
- New `ripple` settings in `CONFIG`.

**Noir edition 1.6**
- The drone light show is rebuilt in 4 stages: drones enter from every side and corner → one dense glowing circle at the centre, exactly 50% of the screen width → each drone flies out to its exact spot and the portrait is built only by these landings → the finished portrait glows and holds.
- The ring/portal of 1.5 is gone: no rings, spirals or extra shapes, and no fade-in or morphing.
- `sw.js` now always checks the network for new files, so updates show up sooner.

**Noir edition 1.5**
- New default opening: a **drone light show**. Hundreds of glowing drones fly in from all directions on coordinated circular paths and build a perfect ring progressively. The ring glows, holds, then opens like a portal to reveal the portrait.
- The 3D drone-camera flight (`'drone'`) and the fly-in (`'flyin'`) remain available through `intro.style`.
- Files to replace: `script.js`, `style.css`, `README.md`, and `images/portrait-mask.png` (the 1.3 shoulder fix, in case it is not uploaded yet).

**Noir edition 1.4**
- New **3D drone-view opening**: a perspective camera flight with banking, a side sweep and a gentle landing, and a brightness relief that flattens into the final image. The face stays rigid throughout.
- The previous opening is still available with `intro.style: 'flyin'`.
- Includes the 1.3 shoulder fix (`images/portrait-mask.png`).
- Files to replace: `script.js`, `style.css`, `README.md`, and `images/portrait-mask.png`.

**Noir edition 1.3**
- Natural shoulders: the cut-out mask now has smooth, rounded slopes on both shoulders (no sharp corner on the right, no boxy edge on the left).
- Bright areas roll off softly instead of turning flat white, so the dress and scarf keep more of their folds and embroidery (`vivid.fabricDetail`, never applied to the face).
- Files to replace: `script.js`, `README.md`, and `images/portrait-mask.png`.

**Noir edition 1.2**
- Smallest characters (about 2.6 px), so the picture shows through in much more detail on phones and large screens.
- To change the size, edit `targetCellPx` in `script.js` (for example `3.5` for larger characters).
- Files to replace: `script.js`, `README.md`.

**Noir edition 1.1**
- Maximum brightness and contrast: brighter characters, stronger glow and deeper blacks, while every colour keeps its true hue (skin tone stays natural).
- Tune it with `vivid.brightness`, `vivid.contrast`, `glyphBoost` and `cellFill` in `script.js`.
- Files to replace: `script.js`, `README.md`.

**Noir edition 1.0**
- Made from the original Animated ASCII Portrait (version 3.3), restyled to match the reference ASCII design: cut-out person, black background, crisp `0 O o = - .` characters, vivid colours, detail boost, close-up framing and a ghost background.
- Includes `images/portrait-mask.png`, the cut-out of the person, made with an AI background-removal model and hand-corrected so the right dress sleeve is included.
- Uses its own app name and storage cache, so it can be installed alongside your other portrait sites.
