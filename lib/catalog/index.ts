import { anthropicModels } from "./anthropic";
import type { ModelEntry } from "./types";

export const models: readonly ModelEntry[] = [...anthropicModels];
