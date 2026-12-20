import { hitCount } from "../../../common/effects/hit-count.js";
import { createCompanion, type Companion } from "../../mechanics/waregeist/companion.js";
import type { Parameters } from "./parameters.js";

export type Definition = Companion["definition"];

export function create(parameters: Parameters): Definition {
    return createCompanion(parameters, hitCount);
}
