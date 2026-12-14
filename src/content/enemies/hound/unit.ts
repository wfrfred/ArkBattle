import { createMeleeWalker, type MeleeWalker } from "../common/walking.js";
import type { Parameters } from "./parameters.js";

export type Hound = MeleeWalker;

export type Definition = Hound["definition"];

export function create(parameters: Parameters): Definition {
    return createMeleeWalker(parameters, { durationTicks: 30, releaseTicks: 18 });
}
