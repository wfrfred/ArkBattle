import { meleeWaregeist, type Waregeist } from "../../mechanics/waregeist/body.js";
import type { Parameters } from "./parameters.js";

export type Definition = Waregeist["definition"];

export function create(parameters: Parameters): Definition {
    return meleeWaregeist(parameters, {
        durationTicks: 54,
        releaseTicks: 13,
        maxScale: 1,
    });
}
