import { create as modifier } from "../../../../../core/common/modifier.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { setTiles } from "../../../../../core/unit/capability/range/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import { createMeleeAttack } from "../../../common/attack.js";
import { timing } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Nearl } from "./unit.js";

export function createS1(
    { id, cost, sp, attack, speed, range }: Extract<Parameters["skill"], { type: "S1" }>,
    normal: string,
) {
    const action = createMeleeAttack({
        id: "nearl-the-radiant-knight/s1-attack",
        damageType: "PHYSICAL",
        timing: timing(14),
    });
    const start = compose(
        setTiles(range),
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: attack })],
        }),
        actions.setSpeedContribution({ id, group: null, value: [modifier({ addition: speed })] }),
    );
    const skill: Definition<object, object, Nearl> = {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "AUTO",
            startup: null,
            cost,
            requirement: cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            onStart: (battle, host) => resetAttack(update(battle, host, start), host, action),
            onEnd(battle, host) {
                const end = compose(
                    setTiles(host.get(battle)!.definition.range.tiles),
                    offense.removeAttackContribution(id),
                    actions.removeSpeedContribution(id),
                );

                return resetAttack(update(battle, host, end), host, normal);
            },
        },
    };

    return { skill, action };
}
