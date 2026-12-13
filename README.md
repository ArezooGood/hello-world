# Abby the Abacus 🧮

Talk out loud with **Abby**, a cute 3D abacus who lives on an office desk.
Abby listens and answers in real time with OpenAI's speech-to-speech Realtime API,
and her face reacts while she talks: heart eyes when you compliment her, sparkles when
she's excited, a little frown when you're sad, and beads that slide to show numbers.

- **3D**: three.js. Abby and the office are built in code, with no image assets.
- **Voice**: OpenAI Realtime over WebRTC (`gpt-realtime-2.1` by default), using a cute voice and persona.
- **Emotions**: the model calls a `set_emotion` tool, and compliments also trigger an instant local reaction.
- **Lip sync**: Abby's mouth follows the loudness of her own voice.
- **UI**: minimal glassy discs. Tap the mic to talk, use the slider disc for settings (voice, speed, model, captions).

## Run it

You need [Node.js](https://nodejs.org) (`brew install node`) and an OpenAI API key with Realtime access.

```bash
npm install
cp .env.example .env      # then paste your key into .env
npm run dev               # open http://localhost:5173
```

Your API key stays on the server (`server/realtime.js`) and is never sent to the browser.
`.env` is git-ignored.

Production build: `npm run build && npm start` (serves on http://localhost:3000).

## Things to try

- Say "You're so cute!" to see heart eyes and floating hearts.
- Ask "What's 3 plus 4?" and Abby slides 7 beads.
- Tap a bead to count by hand, or tap Abby's face 🙂

## Project layout

| Path | What it does |
| --- | --- |
| `src/scene/abacus.js` | Abby: model, face, emotions, lip sync, beads, particles |
| `src/scene/office.js` | Office background |
| `src/realtime.js` | WebRTC connection, events and tool calls |
| `src/ui.js`, `src/style.css` | Glass UI |
| `server/realtime.js` | `/api/session`: forwards the WebRTC offer to OpenAI with your key |
| `server/persona.js` | Abby's personality and tools |
