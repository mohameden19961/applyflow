import { createApp } from './app';
import { env } from './env';

// Local development only; Vercel uses handler.ts.
createApp().listen(env.PORT, () => {
  console.log(`API listening on http://localhost:${env.PORT}`);
});
