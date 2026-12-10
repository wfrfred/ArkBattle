import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import type { Unit } from "../../../../../core/unit/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import {
    createPrepared,
    faceTarget,
    roundHit,
    type PreparedAttackDefinition,
    type SingleScaledAttackTiming,
} from "../../../../common/actions/attack.js";
import { melee } from "../../../../common/targeting.js";
import type { Vulpisfoglia } from "./unit.js";

const normalTiming: SingleScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 45,
    triggers: [{ type: "RELEASE", offsetTicks: 15 }],
    minScale: 0.1,
    maxScale: 1,
};

export const slot = {
    id: "normal-attack",
    normalAttack: true,
    period: { type: "ATTACK_SPEED" as const },
    applyWay: "MELEE" as const,
    initialize: (battle: BattleState) => ({ state: battle, value: {} }),
};

export function strike(
    battle: BattleState,
    host: Ref<Vulpisfoglia>,
    target: Ref<Unit & Vitality>,
    attackHit: damage.AttackHit,
) {
    const source = host.get(battle);
    if (source?.lifecycle !== "ACTIVE" || !canReceiveHp(battle, target)) {
        return battle;
    }

    const request = damage.createRequest({
        source: host,
        target,
        attackHit,
        applyWay: "MELEE",
        parameters: { type: "PHYSICAL", attack: { power: resolveAttack(battle, source) } },
    });

    return damage.applyDamage(request, damage.calculateDamage(battle, request, null), null).state;
}

export const normal = {
    prepare(battle, host) {
        const source = host.get(battle)!;

        return {
            state: battle,
            value: {
                timing: normalTiming,
                targets: melee(battle, source, resolveRange(source), 1),
                hitType: "PHYSICAL",
                data: {},
            },
        };
    },
    onStart: faceTarget,
    output: (battle, host, self) =>
        strike(battle, host, self.state.round.targets[0], roundHit(self.state.round)),
} satisfies Pick<
    PreparedAttackDefinition<object, object, Vulpisfoglia>,
    "prepare" | "onStart" | "output"
>;

export function createNormal() {
    return createPrepared<object, object, Vulpisfoglia>({ ...slot, ...normal });
}
