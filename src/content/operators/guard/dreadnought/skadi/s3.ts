import { create as modifier } from "../../../../../core/common/modifier.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { ref, type Definition } from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import { createNormal } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Skadi } from "./unit.js";

export function createS3(
    parameters: Extract<Parameters["skill"], { type: "S3" }>,
    normal: ReturnType<typeof createNormal>,
) {
    const { id, sp, cost, attack, defense, maxHp, durationTicks } = parameters;
    const mode = createNormal("skadi/s3-attack");
    const start = compose(
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: attack })],
        }),
        vitality.setContribution("defense", {
            id,
            group: null,
            value: [modifier({ multiplier: defense })],
        }),
        vitality.setMaxHpContribution({
            id,
            group: null,
            value: [modifier({ multiplier: maxHp })],
        }),
    );
    const end = compose(
        offense.removeAttackContribution(id),
        vitality.removeContribution("defense", id),
        vitality.removeMaxHpContribution(id),
    );
    const skill: Definition<object, object, Skadi> = {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            ignoreRestrictions: [],
            cost,
            requirement: cost,
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks } }),
            onStart(battle, host, self) {
                battle = update(battle, host, start);

                return ref(self).get(battle)?.lifecycle === "ACTIVE"
                    ? mode.restart(battle, host)
                    : battle;
            },
            onEnd: (battle, host) => normal.restart(update(battle, host, end), host),
        },
    };

    return { mode, skill };
}
