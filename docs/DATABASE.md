# Database

The definitions are in `supabase/migrations`. This page explains how they fit together.

## Access model

- Every table in `public` has row level security. `anon` and `authenticated` may only read, and only the rows a policy allows. They have no insert, update or delete rights.
- Every write goes through a function that only `service_role` may call. The first argument, `p_actor`, comes from the verified session on the server, never from the request body. The function checks the person's role and ownership again.
- Identity is a separate table that only its owner can read directly. Employers get it only from `get_authorised_identity`, which checks the grant, returns only the shared fields and records the access in the same transaction.
- An administrator sees sign-in email addresses through `admin_list_users`, to manage accounts. No function gives an administrator the other identity fields.
- An unknown card and a card without access give the same answer, so IDs cannot be tested.

## Tables

### People and organisations

| Table | Contents | Who can read |
|---|---|---|
| `profiles` | Public reference (`XS-...`), headline, language, status | Owner, administrator |
| `candidate_identities` | Name, email, phone, location, college | Owner only |
| `user_roles` | One row per role. Only an administrator can add reviewer or administrator | Owner, administrator |
| `employer_organisations` | Organisation and its confirmation status | Confirmed ones: signed-in users. Others: members, administrator, and candidates they contacted |
| `employer_members` | Who belongs to an organisation | Members, administrator |
| `connected_accounts` | A GitHub account the candidate has proved is theirs: provider, account ID, login, time. No access token | Owner only |

### Sessions and evidence

| Table | Contents | Who can read |
|---|---|---|
| `session_sources` | Where sessions come from, and whether the source is synthetic | Signed-in users |
| `candidate_sessions` | Title, times, status, agreed event types | Owner |
| `session_consents` | Every consent and refusal, with purpose and notice version | Owner |
| `session_events` | Cleaned events: type, time, counts, result. No code, messages or arguments | Owner. Assigned reviewer and permitted employers for linked events |
| `workflow_runs` | Steps and provider of each run, with the investigator's finding and question | Owner |
| `rejected_work` | A coded marker for work that a reviewer rejected, so that deleting and adding it again does not undo the decision | Nobody; server only |
| `workflow_threads` | One saved LangGraph checkpoint per session: what it waits for, the item the source could be asked for, the state and a revision number | Owner, except the state and revision, which only the server reads |

A refused consent writes a consent row and no events.

### Paused workflows and copies

A checkpoint holds only cleaned events that are also in `session_events`. It is replaced at each step and deleted with the session. Only `service_role` may run these functions:

| Function | What it does |
|---|---|
| `save_workflow_thread` | Saves the checkpoint. A resumed workflow is saved only if the revision is unchanged, so two answers cannot overwrite each other |
| `find_similar_session` | Finds the earlier session that shares the most measurements. Returns the matching fingerprints and whether it belongs to the same person, never whose it is. Demo sessions are left out |
| `store_run` | Stores a result and its checkpoint together, or neither |
| `store_workflow_result` | Stores the events, claims and flags of a run. Replaced in migration 6, so that a second run can add the missing item. It refuses to change an event that a current claim uses, and keeps the evidence of reviewed claims |

A session is flagged as a copy when at least three measured events, two of them test runs, and at least 80% of all of them match. The session whose owner gave permission first counts as the original. This compares test durations and edit sizes. Pasted code is not detected, because code is not collected.

### Connected accounts

The server checks the ownership code in a public gist first, then calls one of two functions. Only `service_role` may run them:

| Function | What it does |
|---|---|
| `link_account` | Needs the candidate role. Refuses an account that already supports another candidate. Connecting again replaces the earlier account. Writes `account.connected` to the audit log |
| `unlink_account` | Removes the connection. Sessions already added stay. Writes `account.disconnected` |

The policy `read_own` lets a candidate read their own row. Two unique constraints allow one account per provider for each candidate, and one candidate for each account. The row is deleted with the profile when a person deletes their account. Audit entries name the provider, not the login.

### Claims and review

| Table | Contents |
|---|---|
| `skill_claims` | Claim, English and Marathi summaries, outcome, limitations |
| `claim_evidence_links` | Which event supports which claim, and in what role |
| `authenticity_flags` | Pattern, confidence, innocent explanation, next step |
| `claim_contexts` | What the candidate added, or that they declined |
| `review_cases` | One case per question, with the assigned reviewer |
| `reviewer_decisions` | Decisions with reasons. Cannot be edited |
| `appeals` | Appeals. A different reviewer must decide them |

### Cards

| Table | Contents |
|---|---|
| `skill_cards` | Current state, listing, expiry, revocation |
| `skill_card_versions` | Content, signed payload, hash, signature, key ID |
| `signing_public_keys` | Public keys: active, retired or revoked. Readable by everyone |
| `card_share_links` | Hash of each link token. The token itself is not stored |

### Sharing

| Table | Contents |
|---|---|
| `access_requests` | What an employer asked for and the answer |
| `employer_access_grants` | One employer, one card, the shared fields and an end date |
| `identity_access_events` | Who opened which identity fields, and when |

### Operations

`skill_categories`, `skills`, `notifications`, `audit_logs`, `verification_events`, `system_settings`, `rate_limits`.

## Rules the database enforces

| Rule | How |
|---|---|
| A signed version cannot be changed or deleted | Trigger `guard_version` |
| Audit entries cannot be changed or deleted | Trigger `append_only` |
| Decisions cannot be changed | Trigger `append_only` |
| A public key's value cannot be replaced | Trigger `guard_key` |
| One GitHub account supports one candidate | Unique constraint on provider and account ID |
| Registration gives only the candidate or recruiter role | Trigger `on_auth_user_created` |

A person with full control of the database could switch these triggers off. The signature covers that case: the changed record no longer matches it, and the check reports "Signature invalid". A browser test does exactly this.

## Signing

1. The approved content becomes a JSON payload. It has no identity fields.
2. RFC 8785 gives it one exact text form.
3. SHA-256 gives `payload_hash`.
4. Ed25519 signs the text from step 2 with the server's private key.

A check repeats steps 2 and 3, compares the hash, verifies the signature with the registered public key, then looks at expiry and revocation. If the key or the card's status cannot be read, the page shows "Check incomplete", never a pass.
