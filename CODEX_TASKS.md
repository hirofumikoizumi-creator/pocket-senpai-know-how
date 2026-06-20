# CODEX_TASKS.md — build plan for Pocket Senpai

How to use this file: feed Codex **one milestone at a time**, in order. Each block
is a self-contained prompt you can paste. After Codex finishes a milestone, run it,
confirm the acceptance criteria, merge, then move to the next. Codex should read
`AGENTS.md` first — every task assumes those constraints.

Tip: paste a task prompt prefixed with: "Read AGENTS.md, then do the following.
Open a PR. Update README with any new run/setup steps."

---

## M0 — Scaffold & native build

**Prompt to Codex:**
> Create a new Expo app (SDK 54+, TypeScript, expo-router, React Native New
> Architecture enabled). Set up the repo structure from AGENTS.md §8. Install and
> pin: `react-native-executorch`, `react-native-rag`, `@react-native-rag/executorch`,
> `@react-native-rag/op-sqlite`, and the Expo resource fetcher package. Configure a
> custom dev client (`expo prebuild`) since this app cannot run in Expo Go. Add
> `initExecutorch({ resourceFetcher: ExpoResourceFetcher })` at app startup. Add
> ESLint + TypeScript strict config and an npm script for lint+typecheck. Document
> the exact dev-build run commands in README.

**Acceptance:** App boots to a placeholder screen on an iOS dev client. Lint and
typecheck pass. README explains how to build/run the dev client. No model code yet.

---

## M1 — Model bootstrap (download, load, lifecycle)

**Prompt to Codex:**
> Build a "model setup" flow. On first launch, prompt the user to download the
> required models (embeddings + 1B LLM) with a visible progress bar and explicit
> opt-in (per AGENTS.md §6). Persist downloaded models; skip download if present.
> Create `src/rag/` singletons for `ExecuTorchEmbeddings` (ALL_MINILM_L6_V2) and
> `ExecuTorchLLM` (LLAMA3_2_1B_QLORA), memoized, with load and **unload** lifecycle
> helpers. Add clear loading and error/retry UI. Verify the exact model constant
> and package names against installed versions before coding; pin versions.

**Acceptance:** Fresh install downloads models once with progress UI; subsequent
launches skip download. A debug screen can load the LLM, run one hardcoded prompt,
show the streamed output, and unload without crashing on navigate-away.

---

## M2 — Data model & persistence

**Prompt to Codex:**
> In `src/db/`, define the know-how entry schema (id, title, body, createdAt,
> updatedAt, optional tags, source type) and CRUD over SQLite. Wire up the RAG
> vector store using `@react-native-rag/op-sqlite` (persisted, NOT MemoryVectorStore).
> Ensure each embedded chunk's metadata stores the source entry id so answers can
> cite the originating entry. Add a migration/init step run at startup.

**Acceptance:** Entries persist across app restarts. Vectors persist in SQLite.
Unit-level check: adding an entry creates retrievable chunks linked to that entry id.

---

## M3 — Capture screen (text) + ingestion

**Prompt to Codex:**
> Build the capture screen: a form to add a know-how entry (title + body). On save,
> store the entry (M2) and ingest it into the RAG store via `rag.splitAddDocument`
> with metadata linking to the entry id. Show success/failure feedback. Keep the
> RAG/model objects as the shared singletons from M1 — do not re-instantiate.

**Acceptance:** User can add several entries; they appear persisted and are indexed
for retrieval. Re-opening the app keeps them.

---

## M4 — Ask screen (grounded RAG answering) — core feature

**Prompt to Codex:**
> Build the ask screen. User types a question → retrieve top-k=3 chunks → call the
> local LLM with the **Japanese grounding system prompt** from AGENTS.md §5 (answer
> only from retrieved know-how; if absent, reply 「記録にありません」; concise) →
> stream the answer into the UI → below the answer, render the **source entries**
> the chunks came from (tappable to open the full entry). Cap generation at ~256
> tokens. Interrupt generation and unload appropriately on unmount (AGENTS.md §6).

**Acceptance:** Asking about recorded know-how returns a grounded answer plus
correct source entries. Asking about something NOT recorded returns the
"not recorded" reply instead of a hallucination. No crash on repeated ask/navigate.

---

## M5 — Library (list, view, edit, delete) + tags

**Prompt to Codex:**
> Build a library screen listing all entries (search/filter by text and tag).
> Support viewing, editing, and deleting an entry. On edit/delete, keep the vector
> store in sync (re-index on edit, remove chunks on delete). Add simple tagging.

**Acceptance:** Edits and deletes are reflected in both the list and in subsequent
RAG answers (no stale chunks for deleted entries).

---

## M6 — Entitlement flag & free-tier limit

**Prompt to Codex:**
> Add `src/config/` constants (`FREE_ENTRY_LIMIT = 100`, model ids) and a
> `useEntitlement()` hook (`'free' | 'pro' | 'team'`, backed by local storage for
> now). Enforce the free entry cap on the capture flow with a non-punitive upgrade
> prompt when reached. Stub `pro`/`team` screens behind the flag. **Do not** gate
> core ask/answer/sources. No real IAP or backend yet.

**Acceptance:** At the cap, adding is blocked with an upgrade prompt; flipping the
flag to `pro` (debug toggle) removes the cap. Core Q&A always works regardless of tier.

---

## M7 — Voice input (Whisper) and photo OCR

**Prompt to Codex:**
> Add voice capture: record audio and transcribe on-device with Whisper via
> `react-native-executorch`, feeding the text into the capture flow. Add photo →
> OCR import for know-how (use an on-device OCR path; verify availability). Keep all
> of it offline and apply the same memory rules (unload, interrupt on unmount).

**Acceptance:** A spoken note becomes a saved, indexed entry. A photo of text becomes
editable entry text. Audio/images never leave the device.

---

## M8 — Polish & hardening

**Prompt to Codex:**
> Add empty/loading/error states across screens, memory profiling notes, and a
> first-run onboarding that explains the offline/private value. Verify mount/unmount
> cycles don't leak or crash on a 4GB-RAM-class device. Tighten the grounding prompt
> if hallucinations appear. Finalize README.

**Acceptance:** Clean cold-start onboarding; stable under repeated navigation; no
obvious memory growth; README is complete enough for a new dev to build and run.

---

## Suggested order summary

M0 scaffold → M1 models → M2 persistence → M3 capture → M4 ask (the magic) →
M5 library → M6 tiers → M7 voice/OCR → M8 polish.

Ship M0–M4 first; that is a usable offline "ポケット先輩" demo. Everything after is
breadth and monetization.
