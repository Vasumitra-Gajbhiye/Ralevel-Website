/**
 * Register the bot's slash commands by hand: `pnpm --filter @ralevel/applications-bot
 * register-commands`. The live bot does this itself whenever it starts.
 */
import "./loadEnv.js";
import { registerCommands } from "./lib/commands.js";

registerCommands()
  .then((names) => {
    console.log(`Registered ${names.length} slash commands:`);
    for (const name of names) console.log(`- /${name}`);
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
