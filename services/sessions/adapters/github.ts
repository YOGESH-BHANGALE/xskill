import { gitHubClient, gitHubLoginFor } from "@/services/github/connection";
import { CHECK_ID, fetchGitHubEvents, listGitHubSessions } from "@/services/github/sessions";
import type { SessionSourceAdapter } from "./types";

export const githubAdapter: SessionSourceAdapter = {
  id: "github",
  connection: () => ({ state: "connected", detail: "Reads public repositories you own. No GitHub password or token is needed." }),
  listSessions: async (candidateId) => listGitHubSessions(gitHubClient(), await gitHubLoginFor(candidateId)),
  getTask: async () => ({ issueCode: "failing_check", targetTestId: CHECK_ID }),
  fetchEvents: async (ref, types, candidateId) => fetchGitHubEvents(gitHubClient(), await gitHubLoginFor(candidateId), ref, types),
};
