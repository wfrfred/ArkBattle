import {
    applyDamage,
    calculateDamage,
    createRequest,
} from "../../../../../core/battle/resource/hp/damage/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import {
    createPrepared,
    faceTarget,
    roundHit,
    type ScaledAttackTiming,
} from "../../../../common/actions/attack.js";
import { melee } from "../../../../common/targeting.js";
import type { Utage } from "./unit.js";

const timing: ScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    triggers: [{ type: "RELEASE", offsetTicks: 13 }],
    durationTicks: 36,
    minScale: 0.1,
    maxScale: null,
};

type DamageType = "PHYSICAL" | "ARTS";

export interface Swing {
    readonly damageType: DamageType;
}

export function createNormal(damageType: (unit: Utage) => DamageType = () => "PHYSICAL") {
    return createPrepared<object, Swing, Utage>({
        id: "normal-attack",
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const unit = host.get(battle);
            if (unit === undefined) {
                return { state: battle, value: null };
            }

            const type = damageType(unit);

            return {
                state: battle,
                value: {
                    hitType: type,
                    targets: melee(battle, unit, unit.range.tiles, 1),
                    timing,
                    data: { damageType: type },
                },
            };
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
                    type: self.state.round.data.damageType,
                    attack: { power: resolveAttack(battle, source) },
                },
            });

            return applyDamage(request, calculateDamage(battle, request, null), null).state;
        },
    });
}
