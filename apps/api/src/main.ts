import 'dotenv/config';
import { loadConfig } from './config/config.ts';
import { createApp } from './bootstrap.ts';

async function main() {
  const config = loadConfig();
  const app = await createApp(config);
  await app.listen(config.PORT);
  console.log(`Evenly API listening on :${config.PORT}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
