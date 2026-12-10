import {
    applyDamage,
    calculateDamage,
    createRequest,
} from "../../../../../core/battle/resource/hp/damage/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import {
    create,
    faceTarget,
    roundHit,
    type SingleScaledAttackTiming,
} from "../../../../common/actions/attack.js";
import { melee } from "../../../../common/targeting.js";
import type { Utage } from "./unit.js";

const timing: SingleScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    triggers: [{ type: "RELEASE", offsetTicks: 13 }],
    durationTicks: 36,
    minScale: 0.1,
    maxScale: null,
};

type DamageType = "PHYSICAL" | "ARTS";

export function createNormal() {
    return createAttack("normal-attack", "PHYSICAL");
}

export function createAttack(id: string, damageType: DamageType) {
    return create<Utage>({
        id,
        hitType: damageType,
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        timing,
        select(battle, host) {
            const unit = host.get(battle)!;

            return { state: battle, value: melee(battle, unit, resolveRange(unit), 1) };
        },
        onStart: faceTarget,
        output(battle, host, self) {
            const target = self.state.round.targets[0];
            if (!canReceiveHp(battle, target)) {
                return battle;
            }

            const source = host.get(battle)!;
            const request = createRequest({
                source: host,
                target,
                attackHit: roundHit(self.state.round),
                applyWay: "MELEE",
                parameters: {
                    type: damageType,
                    attack: { power: resolveAttack(battle, source) },
                },
            });

            return applyDamage(request, calculateDamage(battle, request, null), null).state;
        },
    });
}
