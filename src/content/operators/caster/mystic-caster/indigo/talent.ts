import { bind } from "../../../../../core/effects/abnormal/index.js";
import type { Parameters } from "./parameters.js";

export function control(talent: Parameters["talent"]) {
    return talent === null
        ? null
        : {
              effect: bind,
              resistable: false,
              durationTicks: talent.durationTicks,
              chance: talent.chance,
          };
}
