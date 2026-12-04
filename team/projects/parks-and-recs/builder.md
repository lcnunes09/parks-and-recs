# Parks & Recs add-on for the Builder

- TypeScript everywhere. Server: Node 22, Fastify, SQLite, WebSockets. Client: React Three Fiber + drei, Vite.
- Tests: Vitest for units, Playwright for the browser. Life-simulation logic must use an injected, seeded random generator.
- The server binds to localhost only and requires the OFFICE_TOKEN shared secret.
