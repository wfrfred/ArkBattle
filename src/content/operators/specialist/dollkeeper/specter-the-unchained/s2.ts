import { install } from "../../../../../core/effect/index.js";
import { undead } from "../../../../../core/effects/protection/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { createQuickAttack } from "../../../common/skills.js";
import { enterDoll } from "../trait.js";
import type { Parameters } from "./parameters.js";
import type { Specter } from "./unit.js";

export function createS2(
    parameters: Extract<Parameters["skill"], { type: "S2" }>,
): skills.Definition<object, object, Specter> {
    const base = createQuickAttack(parameters);

    return {
        ...base,
        activation: {
            ...base.activation,
            onStart(battle, host, self) {
                battle = base.activation.onStart(battle, host);

                return install(battle, host, undead, {
                    source: host,
                    scopes: [skills.ref(self)],
                    enabled: true,
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                }).state;
            },
            onEnd(battle, host, _self, _skill, end) {
                battle = base.activation.onEnd(battle, host);

                return end.type === "FINISHED" ? enterDoll(battle, host) : battle;
            },
        },
    };
}
