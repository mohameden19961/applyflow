// The Vercel Function that serves every /api/* request (see vercel.json).
// It loads the bundle that `npm run build` creates from apps/api/src/handler.ts.
export { default } from '../apps/api/dist/index.js';
