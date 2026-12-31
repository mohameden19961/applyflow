import { createApp } from './app';

// The entry point of the Vercel Function. An Express app is itself a (req, res)
// handler, so there is no server to start and nothing is assumed to stay running.
export default createApp();
