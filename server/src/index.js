import { createServer } from 'node:http';
import app from './app.js';
import { config } from './config.js';

const server = createServer(app);

server.listen(config.port, () => {
  console.log(`[server] listening on http://localhost:${config.port} (${config.env})`);
});
