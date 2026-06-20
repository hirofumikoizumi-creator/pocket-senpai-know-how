# Pocket Senpai (ポケット先輩)

Offline, on-device RAG knowledge app for iPhone, built with Expo, React Native New Architecture, and TypeScript.

## Requirements

- Node.js 24+
- npm 11+
- Xcode with iOS Simulator or an Apple Developer setup for a physical iPhone
- This app cannot run in Expo Go because it uses native modules. Use a custom dev client.

## Setup

```sh
npm install
```

## iOS Dev Client

Local iOS prebuilds require macOS or Linux tooling. On Windows, use EAS Build for
the iOS dev client.

Generate native projects:

```sh
npm run prebuild
```

Build and install the iOS dev client locally:

```sh
npm run ios
```

Start Metro for the custom dev client:

```sh
npm run start
```

For a cloud/device build, use EAS with the same custom dev-client requirement:

```sh
npx eas build --profile development --platform ios
npm run start
```

## Verification

```sh
npm run check
```

`npm run check` runs ESLint and TypeScript strict type checking.

## Model Setup

On first launch, the onboarding screen explains that Pocket Senpai is offline,
on-device, and source-grounded. The home screen asks before downloading the
embeddings model and the 1B LLM. Downloaded model files are stored by the Expo
ExecuTorch resource fetcher and reused on later launches. Use the on-screen debug
action to load the LLM, run one local prompt, and unload the models.

## Local Persistence

Know-how entries are stored in the on-device SQLite database
`pocket-senpai.db`. Embedding chunks are stored separately in the persisted
OP-SQLite vector database `pocket-senpai-vectors.db`, with each chunk metadata
linked back to its source entry id.

## Capture

Use the in-app `ノウハウを記録` screen to save a text entry. Saving stores the
entry in SQLite and ingests the body into the persisted vector store with source
entry metadata for later citations.

## Ask

Use the in-app `質問する` screen to retrieve the top three local chunks, answer
with the on-device 1B LLM using the Japanese grounding prompt, and show the
source entries below the streamed answer.

## Library

Use the in-app `ライブラリを見る` screen to search entries by title, body, or tag,
filter by tag, open source entries, edit text/tags, and delete entries. Edits
rebuild the persisted vector chunks for that entry; deletes remove the entry's
chunks before deleting the SQLite source row, so later RAG answers do not cite
stale know-how.

## Entitlement Debug Toggle

Use the in-app `設定` screen to switch the local entitlement value between
`free`, `pro`, and `team`. The value is stored in the on-device SQLite
`app_settings` table. `free` can create up to `FREE_ENTRY_LIMIT` entries; `pro`
and `team` remove that capture limit. Core offline Q&A and source display are not
gated by entitlement.

## Voice And Photo Import

The `ノウハウを記録` screen can capture microphone PCM locally with
`expo-audio`, transcribe it on-device with `react-native-executorch` Whisper
(`WHISPER_TINY`), and place the resulting Japanese text into the capture form.
The same screen can select a local image with `expo-image-picker`, run
`OCR_JAPANESE` on-device, and place the recognized text into the form. Saving then
uses the same SQLite + vector-store ingestion path as typed text.

## Memory And Stability Notes

- Target iPhone 12/13-class devices have about 4GB RAM, so the default LLM remains
  `LLAMA3_2_1B_QLORA`; do not replace it with a 3B-class model.
- Model weights are not bundled in the binary. Users explicitly prepare them on
  first use, and downloaded files are reused.
- Ask screen cleanup interrupts generation and unloads the LLM on unmount.
- Capture and library cleanup unload vector/media models after indexing,
  transcription, OCR, or navigation away.
- Keep retrieved context at top-k=3 and generation capped by `MAX_GENERATION_TOKENS`.

Recommended device pass before release:

```sh
npm run check
npm run prebuild
npm run ios
```

Then on an iPhone dev client, repeatedly navigate through onboarding, model setup,
capture, ask, library, edit, delete, voice transcription, and photo OCR. Watch for
jetsam kills or growing memory after leaving model-heavy screens.
