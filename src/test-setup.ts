// Must come first: this setup file's own import of lib/exercises (below) pulls in lib/db.ts,
// which reads globalThis.indexedDB at Dexie-construction time — the polyfill has to be installed
// before that happens, not just before each individual *.test.ts file's own (now redundant, but
// harmless) `import 'fake-indexeddb/auto'`.
import 'fake-indexeddb/auto';
import { ensureExercisesLoaded } from './lib/exercises';

// BUILT_IN is populated via a dynamic import, not a static one, to keep it out of the main bundle
// (ROADMAP M2.15 #2) — tests that read BUILT_IN at module-eval time (e.g. a `describe` block's own
// top-level code) need it already loaded before their file runs, same as App.tsx holds rendering
// on this for the real app.
await ensureExercisesLoaded();
