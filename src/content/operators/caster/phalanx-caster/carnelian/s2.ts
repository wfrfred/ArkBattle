import { create as modifier } from "../../../../../core/common/modifier.js";
import * as effects from "../../../../../core/effect/index.js";
import { bind, sluggish } from "../../../../../core/effects/abnormal/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import { createAttack } from "./attack.js";
import { mode } from "./mode.js";
import type { Parameters } from "./parameters.js";

export function createS2(
    parameters: Parameters,
    skill: Extract<Parameters["skill"], { type: "S2" }>,
) {
    const id = "carnelian/shackles";
    const attack = createAttack(id, (battle, source, target, _active, charged) => {
        return effects.install(battle, target, charged ? bind : sluggish, {
            source,
            scopes: [],
            expiration: effects.duration(charged ? skill.bindTicks : skill.slowTicks),
            enabled: true,
            resistable: true,
            durable: false,
        }).state;
    });
    const interval = actions.setIntervalContribution({
        id,
        group: null,
        value: [modifier({ addition: skill.interval })],
    });
    const bonus = offense.setAttackContribution({
        id,
        group: null,
        value: [modifier({ multiplier: skill.attack })],
    });
    const definition = mode(parameters, id, {
        onStart: (battle, host, self) =>
            update(battle, host, self.state.charged ? compose(interval, bonus) : interval),
        onEnd: (battle, host) =>
            update(
                battle,
                host,
                compose(
                    actions.removeIntervalContribution(id),
                    offense.removeAttackContribution(id),
                ),
            ),
    });

    return { attack, definition };
}
