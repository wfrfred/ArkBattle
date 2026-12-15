import { resolveAttackPeriod } from "../../../../../core/unit/capability/action/index.js";
import { withFollowUp } from "../../../common/attack.js";
import { createDoubleStrike } from "../attack.js";
import { normalTiming } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Entelechia } from "./unit.js";

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>) {
    return createDoubleStrike<Entelechia>(skill, normalTiming, (source) =>
        withFollowUp(normalTiming, resolveAttackPeriod(source), "RELEASE", 1),
    );
}
