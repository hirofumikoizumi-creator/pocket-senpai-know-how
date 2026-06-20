# AGENTS.md — Pocket Senpai (ポケット先輩)

> このファイルは Codex / コーディングエージェントが最初に読む指示書です。
> 実装の前提・制約・完成条件をここに集約しています。迷ったらこのファイルが優先。

## 1. What we are building

Pocket Senpai (ポケット先輩) is an **offline, on-device RAG knowledge app** for iPhone.
A user records their company's know-how (text / voice / photo). Later they ask
questions in natural language and a **local LLM answers using only the recorded
know-how**, citing its sources.

Core promise — never break these:

- **Fully on-device.** No user know-how ever leaves the phone in the core flow.
- **Offline.** Recording, search, and answering all work with no network.
- **Free to run.** No per-query server cost; inference is local.
- **Grounded.** Answers come from retrieved notes, with sources shown. The model
  must not invent facts.

This is the product's entire reason to exist. Do not add cloud calls to the core
record→ask path. (Cloud is allowed ONLY as an explicit paid "smart boost" option,
see §7 — and even then it is opt-in and clearly labeled.)

## 2. Target devices

- iPhone 12 / 13 generation and newer (≈4GB RAM).
- Because of the 4GB RAM ceiling, use a **1B-class quantized LLM only**. Do not
  ship a 3B model as the default on-device model — it risks OOM jetsam kills.

## 3. Tech stack (confirmed — do not substitute without asking)

- **Expo** (SDK 54+), **React Native New Architecture** (required by the ML libs).
- **TypeScript**, strict mode.
- **expo-router** for navigation (file-based routes).
- On-device ML (all from Software Mansion):
  - `react-native-executorch` — runs the LLM, text embeddings, and Whisper on device.
  - `react-native-rag` — RAG orchestration: TextSplitter, VectorStore, retrieval, `useRAG`.
  - `@react-native-rag/executorch` — bridge: `ExecuTorchLLM`, `ExecuTorchEmbeddings`.
  - `@react-native-rag/op-sqlite` — **persist the vector store in SQLite** (do NOT
    use `MemoryVectorStore` for real data; memory store is fine only for a throwaway demo).
  - `react-native-executorch-expo-resource-fetcher` — required Expo resource fetcher;
    call `initExecutorch({ resourceFetcher: ExpoResourceFetcher })` at app start.
- Models (out-of-the-box identifiers from `react-native-executorch`):
  - Embeddings: `ALL_MINILM_L6_V2` (+ `ALL_MINILM_L6_V2_TOKENIZER`).
  - LLM: `LLAMA3_2_1B_QLORA` (+ `LLAMA3_2_1B_TOKENIZER`, `LLAMA3_2_TOKENIZER_CONFIG`).
  - Speech-to-text (later milestone): Whisper via `react-native-executorch`.
  - NOTE for Codex: verify the exact exported model constant names and the resource
    fetcher package name against the installed package version's d.ts / docs before
    using them, and pin versions in package.json. APIs here move fast.

### Critical build note
This app **cannot run in Expo Go** — it uses native modules. Use a
**custom dev client**: `npx expo prebuild` then run a dev build (EAS Build or local).
Document the exact commands in README as you set them up.

## 4. Architecture / data flow

Recording (ingestion):

1. User adds a know-how entry (title + body; later: voice→text, photo→OCR).
2. Entry is stored in SQLite (source of truth for display/edit).
3. Text is split into chunks, each chunk embedded, vectors stored in the SQLite
   vector store. Use `rag.splitAddDocument({ document, metadata })` and keep a
   stable link between a chunk's metadata and its source entry id (for citations).

Querying:

1. User asks a question.
2. RAG retrieves the top-k most similar chunks (start with k=3).
3. The chunks + the question are sent to the local LLM with a **grounding system
   prompt** (see §5).
4. The streamed answer is shown, **followed by the source entries** the chunks came from.

## 5. Grounding / anti-hallucination (mandatory)

The 1B model will confabulate if not constrained. The system prompt for answering
MUST enforce, in Japanese:

- Answer **only** using the provided retrieved know-how.
- If the answer is not in the retrieved context, reply exactly that it is not
  recorded (e.g. 「記録にありません」) — do not guess.
- Keep answers concise.
- Always surface the source entries in the UI alongside the answer so the user can verify.

Keep retrieved context small (k=3, short chunks). Cap generation length (~256 tokens).
Long context hurts both quality and memory on a 1B model.

## 6. Memory & performance rules (mandatory)

- **Unload models when leaving the screen that uses them** (executorch crashes if a
  generation is in flight on unmount — interrupt generation before unmounting).
- Cap max generation tokens (~256).
- Limit/slide the context window; never feed unbounded chat history.
- Models are large (Llama 3.2 1B ≈ 1GB). **Do not bundle the model in the binary.**
  Download on first launch with a visible progress UI and explicit user opt-in.
  Persist downloaded models; never re-download if present.
- Show clear "preparing model…" loading and error/retry states. First load is slow.

## 7. Free vs paid (build behind a single entitlement flag)

Implement a simple `entitlement` value (`'free' | 'pro' | 'team'`) read from one
place (e.g. a `useEntitlement()` hook backed by local storage for now; real IAP later).
Gate features off this flag. **Never gate the core offline Q&A or source display** —
those are free forever.

- **free**: full offline record + ask + sources; 1B model; single device; entry cap
  (e.g. `FREE_ENTRY_LIMIT = 100`, defined as a constant); text + basic voice input.
- **pro**: entry cap removed; iCloud backup/sync; optional cloud "smart boost" for
  hard questions (opt-in, labeled); document import (PDF/Word); tags/organization;
  persona customization.
- **team**: shared team knowledge base + sync; roles/permissions; admin.

For the initial milestones, only `free` needs to be fully functional. `pro`/`team`
features can be stubbed behind the flag and the upgrade prompts wired up, but do not
build sync/backend yet unless a task explicitly says so.

## 8. Repo conventions

- `app/` — expo-router routes (screens).
- `src/rag/` — model + RAG setup (singletons, lifecycle, grounding prompt).
- `src/db/` — SQLite schema + entry CRUD.
- `src/features/` — capture, ask, library (list/manage), settings.
- `src/components/` — shared UI.
- `src/config/` — constants (model ids, limits, entitlement).
- TypeScript strict; no `any` without a comment justifying it.
- Keep model/RAG objects as memoized singletons; do not re-instantiate per render.
- Small, reviewable PRs: one milestone (see CODEX_TASKS.md) per PR.

## 9. Definition of done (per milestone)

- App builds and runs on an iOS dev client (and ideally an iPhone 12/13-class device).
- No crash on screen mount/unmount cycles (validates memory rules).
- Lint + typecheck pass.
- The milestone's acceptance criteria in CODEX_TASKS.md are met.
- README updated with any new setup/run steps you introduced.

## 10. Things NOT to do

- Do not send user know-how to any network endpoint in the core flow.
- Do not use `MemoryVectorStore` for real persisted data.
- Do not bundle the model weights into the app binary.
- Do not gate basic offline Q&A or source display behind payment.
- Do not default to a 3B model on 4GB-RAM target devices.
- Do not silently upgrade Expo SDK / library majors; if a version bump is needed,
  call it out and pin it.
