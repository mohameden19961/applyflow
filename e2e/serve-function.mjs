import { createServer } from 'node:http';
import handler from '../api/index.js';

// Vercel calls the function with Node's request and response objects. So does this.
createServer(handler).listen(Number(process.env.PORT));
