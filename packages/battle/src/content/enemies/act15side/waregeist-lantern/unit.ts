import { canStart, hasExecution } from "../../../../core/unit/capability/action/index.js";
import { ref } from "../../../../core/unit/index.js";
import { actionAttributes } from "../../../common/capabilities.js";
import { createBlockerAttack } from "../../common/attack.js";
import { initialCooldown } from "../../common/hook.js";
import { body, deathSpawn, type Waregeist } from "../../mechanics/waregeist/body.js";
import { createShield } from "./shield.js";
import type { Parameters } from "./parameters.js";

export type Definition = Waregeist["definition"];

export function create(parameters: Parameters): Definition {
    const attack = createBlockerAttack("normal-attack", "ARTS", {
        durationTicks: 30,
        releaseTicks: 16,
        maxScale: 1,
    });
    const shield = createShield(parameters);

    return {
        ...body(
            parameters,
            deathSpawn(parameters).merge(initialCooldown(shield.id, parameters.initialTicks)),
        ),
        action: {
            engagementAttack: attack.id,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [shield, attack],
            select(battle, self) {
                if (hasExecution(battle, ref(self), null)) {
                    return { state: battle, value: [] };
                }

                const ready = canStart(battle, ref(self.action.actions.get(shield)!));

                return { state: battle, value: [ready ? shield.id : attack.id] };
            },
        },
    };
}
