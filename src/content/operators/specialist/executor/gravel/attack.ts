import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { ATTACK_BEHAVIOR } from "../../../../../core/effects/abnormal/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { hasVitality, isAlive } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import { create as createAttack, faceTarget } from "../../../../common/actions/attack.js";
import type { AttackSpeedTiming } from "../../../../common/actions/timing.js";
import { selectNormalMeleeTargets } from "../../../common/targeting.js";
import type { Gravel } from "./unit.js";

const attackTiming: AttackSpeedTiming = {
    type: "ATTACK_SPEED",
    beginTicks: 0,
    durationTicks: 29,
    triggers: [
        { type: "RELEASE", offsetTicks: 12 },
        { type: "RELEASE", offsetTicks: 18 },
    ],
    minScale: 0.1,
    maxScale: 1.1,
};

function hit(
    battle: BattleState,
    host: Ref<Gravel>,
    target: Ref<Unit>,
    hitRecovery: boolean,
): BattleState {
    const source = host.get(battle);
    const receiver = target.get(battle);
    if (
        source?.lifecycle !== "ACTIVE" ||
        !isAlive(source) ||
        receiver?.lifecycle !== "ACTIVE" ||
        !hasVitality(receiver) ||
        !isAlive(receiver)
    ) {
        return battle;
    }

    const request: damage.Request = {
        source: host,
        killer: host,
        target: actions.ref(receiver),
        attackType: "NORMAL",
        nature: "DAMAGE",
        applyWay: "MELEE",
        hitRecovery,
        parameters: {
            type: "PHYSICAL",
            attack: { power: resolveAttack(battle, source), multiplier: 1, addition: 0 },
            penetration: { fixed: 0, proportional: 0 },
        },
    };
    const calculated = damage.calculateDamage(battle, request, null);

    // MultiMeleeAttack splits each calculated damage, not the input attack.
    return damage.applyDamage(
        request,
        {
            state: calculated.state,
            value:
                calculated.value === undefined
                    ? undefined
                    : { ...calculated.value, amount: calculated.value.amount * 0.5 },
        },
        null,
    ).state;
}

export function createNormal() {
    return createAttack<Gravel>({
        id: "normal-attack",
        tags: [ATTACK_BEHAVIOR],
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        timing: attackTiming,
        onStart: faceTarget,
        select(battle, host) {
            const unit = host.get(battle);

            return {
                state: battle,
                value:
                    unit === undefined
                        ? []
                        : selectNormalMeleeTargets(battle, unit, unit.range.tiles, 1),
            };
        },
        output: (battle, host, self, _action, segmentIndex) =>
            hit(battle, host, self.state.targets[0], segmentIndex === 0),
    });
}
