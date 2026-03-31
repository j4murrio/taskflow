import 'dotenv/config';
import http from 'http';
import app from './app';
import { initMonitoring } from './services/monitoring.service';
import { runStartupMaintenance, verifySchemaIntegrity } from './services/schema.service';
import { initSocket } from './sockets/index';

const PORT = process.env.PORT || 3000;

const server = http.createServer(app);

async function start() {
  // Verify database schema integrity before accepting requests
  await verifySchemaIntegrity();

  // Run maintenance tasks (partition upkeep, token cleanup)
  await runStartupMaintenance();

  initSocket(server);

  // Start machine monitoring polling for enabled machines
  await initMonitoring();

  server.listen(PORT, () => {
    console.log(`[TaskFlow] Server running on port ${PORT}`);
  });
}

start().catch((err) => {
  console.error('[TaskFlow] Failed to start:', err);
  process.exit(1);
});
