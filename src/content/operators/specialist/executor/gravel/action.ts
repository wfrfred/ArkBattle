import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { ATTACK_BEHAVIOR } from "../../../../../core/effects/control.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { hasVitality, isAlive } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import { createWithState, faceTarget } from "../../../../common/actions/attack.js";
import type { AttackSpeedTiming } from "../../../../common/actions/timing.js";
import { selectNormalMeleeTargets } from "../../../targeting.js";
import type { Parameters } from "./parameters.js";
import type { Gravel } from "./unit.js";

const attackTiming: AttackSpeedTiming = {
    type: "ATTACK_SPEED",
    beginTicks: 0,
    durationTicks: 29,
    releaseTicks: 12,
    minScale: 0.1,
    maxScale: 1.1,
};

interface Hits {
    readonly firstHit: boolean;
}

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

export function create(parameters: Parameters) {
    return createWithState<object, Hits, Gravel>({
        id: "normal-attack",
        tags: [ATTACK_BEHAVIOR],
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        timing: attackTiming,
        onStart: faceTarget,
        initialize: (battle) => ({ state: battle, value: {} }),
        select(battle, host) {
            const unit = host.get(battle);

            return {
                state: battle,
                value:
                    unit === undefined
                        ? []
                        : selectNormalMeleeTargets(battle, unit, parameters.range, 1),
            };
        },
        prepare: (battle) => ({ state: battle, value: { firstHit: true } }),
        output: (battle, host, self) =>
            hit(battle, host, self.state.targets[0], self.state.data.firstHit),
        afterOutput(battle, _host, self) {
            if (!self.state.data.firstHit) {
                return battle;
            }

            // The second hit is the second OnAttack event of the same animation.
            const timing = self.state.timing;

            return actions.setExecutionState(battle, actions.ref(self), {
                ...self.state,
                released: false,
                timing: {
                    ...timing,
                    releaseAtTick: self.startedAtTick + (timing.durationTicks * 18) / 29,
                },
                data: { firstHit: false },
            });
        },
    });
}
