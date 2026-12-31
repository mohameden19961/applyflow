import { z } from 'zod';

// Zod compiles schemas with eval when it can. Our Content-Security-Policy forbids eval,
// so skip the attempt. This has to run before any schema is created.
z.config({ jitless: true });
