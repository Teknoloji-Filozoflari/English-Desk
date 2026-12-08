import { join } from "node:path";
import { fileURLToPath } from "node:url";

// Where personal data lives. The project's data/ folder by default; the
// desktop app points ENGLISH_DESK_DATA_DIR at the user's app-data folder.
export function dataDirectory(env = process.env) {
  return env.ENGLISH_DESK_DATA_DIR
    ? join(env.ENGLISH_DESK_DATA_DIR, "/")
    : fileURLToPath(new URL("../data/", import.meta.url));
}
