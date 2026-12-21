import type { State } from "../../../../../core/battle/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import type { Activation } from "../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import {
    createPrepared,
    type SingleScaledAttackTiming,
} from "../../../../common/actions/attack.js";
import { enemies, hit, selectPrimary, type Target } from "../attack.js";
import type { Carnelian } from "./unit.js";

const timing: SingleScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 32,
    minScale: 0.1,
    maxScale: 1,
    triggers: [{ type: "RELEASE", offsetTicks: 10 }],
};

export function isCharged(active: Activation) {
    return "charged" in active.state && active.state.charged === true;
}

export function createAttack(
    id: string,
    attachment?: (
        battle: State,
        host: Ref<Unit>,
        target: Target,
        active: Activation,
        charged: boolean,
    ) => State,
) {
    return createPrepared<object, object, Carnelian>({
        id,
        normalAttack: true,
        applyWay: "MELEE",
        period: { type: "ATTACK_SPEED" },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const active = host.get(battle)!.skill.activation;
            const selected = selectPrimary(battle, host);

            return {
                state: selected.state,
                value: {
                    timing,
                    targets: selected.value,
                    hitType: "ARTS",
                    data: {},
                    ...(active && isCharged(active) && { variant: "CHARGED" }),
                },
            };
        },
        output(battle, host, self) {
            const caster = host.get(battle)!;
            const active = caster.skill.activation;
            if (active?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const charged = isCharged(active);
            const targets = enemies(battle, caster).map(ref).toArray();
            const execution = ref(self);

            for (const target of targets) {
                if (execution.get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }
                if (!canReceiveHp(battle, target)) {
                    continue;
                }
                if (attachment) {
                    battle = attachment(battle, host, target, active, charged);

                    if (execution.get(battle)?.lifecycle !== "ACTIVE") {
                        break;
                    }
                }

                battle = hit(battle, host, execution, target, self.state.round, 1);
            }

            return battle;
        },
    });
}
