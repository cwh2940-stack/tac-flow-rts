// Team integration seam: replace this adapter later, not the simulation/store/UI.
// The shipped adapter performs no network requests.
import { generateMap } from "./localGenerator.ts";
import { buildOptions } from "./localAdvisor.ts";
import { createReview } from "./review.ts";
export const localAI = {
  generateMap,
  analyze: buildOptions,
  review: createReview,
};
export type AIProvider = typeof localAI;
