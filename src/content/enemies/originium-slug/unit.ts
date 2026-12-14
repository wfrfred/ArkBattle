import { createMeleeWalker, type MeleeWalker } from "../common/walking.js";
import type { Parameters } from "./parameters.js";

export type OriginiumSlug = MeleeWalker;

export type Definition = OriginiumSlug["definition"];

export function create(parameters: Parameters): Definition {
    return createMeleeWalker(parameters, { durationTicks: 23, releaseTicks: 10 });
}
