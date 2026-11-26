# Noise Jammer

Neon-pink Monotron-style analog synth + Noise Maschine character.  
Everything on one screen. Multi-touch ready (play ribbon while twisting knobs). Auto-jam, presets, MIDI, denser controls.

## What’s new in this version

- **Neon pink / cyber** visual theme
- Dense single-screen layout (3-column modules)
- **True multi-touch**: ribbon uses Pointer Events + `setPointerCapture` so one finger can stay on the ribbon while another moves any slider
- Extra FX: **wavefold**, **bitcrush-style**, noise amount, simple reverb
- 6 factory **presets** (Bass, Lead, Drone, Chaos, Pluck, Acid)
- Improved keyboard layout
- Sequencer long-press to change note
- Web MIDI input (cyan dot lights up when a device is connected)
- Stronger noise / chaos character + Auto-Jam modes

## Quick start

1. Open `index.html` in Chrome / Edge / Firefox (or Android Chrome).
2. Tap the **power button**.
3. Play ribbon or keys, load a preset, or hit **START JAM**.

For best mobile experience serve over HTTP(S):

```bash
npx serve .
# or
python3 -m http.server 8080
```

## Packaging for Google Play

### Option A – Fastest (PWA → Play Store)

1. Host the folder on any static HTTPS host (Netlify, Cloudflare Pages, GitHub Pages, Vercel).
2. Go to [PWABuilder.com](https://www.pwabuilder.com/) → enter your URL → Package → Android.
3. Download the generated `.aab` (or the Bubblewrap project).
4. Upload the AAB to Google Play Console.

Alternative CLI: [Bubblewrap](https://github.com/GoogleChromeLabs/bubblewrap)

```bash
npm i -g @bubblewrap/cli
bubblewrap init --manifest https://your-domain.com/manifest.json
bubblewrap build
```

### Option B – Capacitor (more native control)

```bash
npm create @capacitor/app@latest
# choose a name, then copy all Noise Jammer files into the web assets folder (usually www/ or dist/)
npm i @capacitor/android
npx cap add android
npx cap sync
npx cap open android
```

In Android Studio: Build → Generate Signed Bundle / APK → Android App Bundle.

### Store listing tips

- **Title**: Noise Jammer – Neon Synth & Auto-Jam  
- **Short description**: Monotron-style analog synth with noise, drones, sequencer and auto-jam. Neon pink chaos.  
- **Full description** (example):

```
Noise Jammer is a fun, portable analog-style synthesizer inspired by the Korg Monotron and classic noise machines.

• Ribbon controller + keyboard
• Resonant filter, LFO, delay with wild feedback
• Wavefold + crush + noise amount for aggressive textures
• 8-step sequencer
• Auto-Jam mode that generates patterns and modulates parameters
• 6 factory presets (Bass, Lead, Drone, Chaos, Pluck, Acid)
• Web MIDI support
• Fully offline Progressive Web App – install to home screen

Perfect for quick ideas, drones, acid lines, or just making beautiful digital mess.
```

- **Screenshots**: Capture the neon UI with scope glowing, ribbon active, sequencer running, Auto-Jam button lit. Use a dark phone frame. Aim for 5–8 screenshots + a short video (15–30 s) of Auto-Jam + knob twiddling.
- **Category**: Music & Audio
- **Tags / keywords**: synthesizer, monotron, noise, drone, sequencer, analog, experimental, jam, ambient, acid

## Promotion ideas

1. **Short-form video** (TikTok / Reels / Shorts / YouTube Shorts)  
   - Screen record Auto-Jam Chaos mode + heavy filter sweeps.  
   - Caption: “This free neon synth just jams by itself 🔥”

2. **Reddit / Discord**  
   - r/synthesizers, r/WeAreTheMusicMakers, r/electronicmusic, r/noise  
   - Synth Discord servers, Teenage Engineering / Pocket Operator communities

3. **Product Hunt / Indie Hackers**  
   Launch as “Noise Jammer – free neon Monotron-style synth with Auto-Jam”

4. **Hashtags**  
   #synthesizer #webAudio #monotron #noisemusic #electronicmusic #pwapp #androidmusic

5. **GitHub**  
   Put the repo public, add a nice README + GIF/demo video. Stars help discovery.

6. **Cross-promote**  
   Share on X/Twitter with a video, tag synth accounts / web-audio people.

## License

MIT – free to use, modify, sell, whatever. Have fun making noise.
