import { AppError } from "@/lib/errors";
import type { SessionSourceAdapter } from "./types";

const NOT_CONNECTED = "Rings is not connected. The event format and access method have not been supplied yet.";
const unavailable = async (): Promise<never> => {
  throw new AppError(501, "source_not_connected", NOT_CONNECTED);
};

/**
 * Placeholder with an honest failure mode. When the Rings format is known,
 * replace the three methods. It never returns sample data, so nothing can be
 * mistaken for a live connection.
 */
export const ringsAdapter: SessionSourceAdapter = {
  id: "rings",
  connection: () => ({ state: "not_connected", detail: NOT_CONNECTED }),
  listSessions: unavailable,
  getTask: unavailable,
  fetchEvents: unavailable,
};
