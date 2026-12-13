import { create as modifier } from "../../../../../core/common/modifier.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import { createAttack } from "./attack.js";
import { mode } from "./mode.js";
import type { Parameters } from "./parameters.js";

export function createS1(
    parameters: Parameters,
    skill: Extract<Parameters["skill"], { type: "S1" }>,
) {
    const id = "carnelian/sandstorm";
    const attack = createAttack(id);
    const start = compose(
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        vitality.setContribution("defense", {
            id,
            group: null,
            value: [modifier({ multiplier: skill.defense })],
        }),
    );
    const stop = compose(
        offense.removeAttackContribution(id),
        vitality.removeContribution("defense", id),
    );
    const definition = mode(parameters, id, {
        onStart: (battle, host) => update(battle, host, start),
        onEnd: (battle, host) => update(battle, host, stop),
    });

    return { attack, definition };
}
