import { Live } from './live.ts';
import { readConfig } from './machine.ts';

const live = new Live(readConfig);
const { app, server } = live;
console.log(`${app.store.settings.name} is on ${app.config.origin} (port ${server.port})`);
if (!app.auth.passkeys() && !app.auth.passwords()) console.log(`Sign in within ten minutes: ${app.auth.makeLink()}`);

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    live.close();
    process.exit(0);
  });
}
