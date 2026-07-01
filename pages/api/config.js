// ============================================================================
//  GET /api/config  —  non-secret data the UI needs (models, directives).
//  Safe to call before login; contains nothing sensitive.
// ============================================================================

import { listModels, DEFAULT_MODEL } from "../../lib/models";
import { DIRECTIVES, PLAYBOOK_VERSION } from "../../lib/promptLibrary";

export default function handler(req, res) {
  res.status(200).json({
    models: listModels().map(({ key, label, durations, blurb }) => ({
      key,
      label,
      durations,
      blurb,
    })),
    defaultModel: DEFAULT_MODEL,
    directives: DIRECTIVES,
    playbookVersion: PLAYBOOK_VERSION,
  });
}
