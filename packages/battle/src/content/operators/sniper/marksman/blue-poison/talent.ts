import { create as poison } from "../../../../common/effects/poison.js";
import type { Parameters } from "./parameters.js";

export function createTalent(talent: Parameters["talent"], scale: number) {
    return talent === null
        ? null
        : poison("blue-poison/poison", talent.damage * scale, talent.durationTicks);
}
