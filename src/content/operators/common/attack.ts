import {
    applyDamage,
    calculateDamage,
    createRequest,
} from "../../../core/battle/resource/hp/damage/index.js";
import type { Blocker } from "../../../core/unit/capability/blocking/index.js";
import type { Sided } from "../../../core/unit/capability/classification/index.js";
import type { Occupancy } from "../../../core/unit/capability/occupancy/index.js";
import { resolveAttack, type Offense } from "../../../core/unit/capability/offense/index.js";
import { resolveRange, type Range } from "../../../core/unit/capability/range/index.js";
import { canReceiveHp } from "../../../core/unit/capability/vitality/index.js";
import {
    roundHit,
    create,
    faceTarget,
    type SingleAttackTiming,
} from "../../common/actions/attack.js";
import { melee } from "../../common/targeting.js";

type AttackHost = Sided & Occupancy & Blocker & Offense & Range;

export function createMeleeAttack({
    id,
    damageType,
    timing,
}: {
    id: string;
    damageType: "PHYSICAL" | "ARTS" | "TRUE";
    timing: SingleAttackTiming;
}) {
    return create<AttackHost>({
        id,
        hitType: damageType === "TRUE" ? null : damageType,
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        timing,
        onStart: faceTarget,
        select(battle, host) {
            const source = host.get(battle)!;

            return { state: battle, value: melee(battle, source, resolveRange(source), 1) };
        },
        output(battle, host, self) {
            const target = self.state.round.targets[0];
            if (!canReceiveHp(battle, target)) {
                return battle;
            }

            const source = host.get(battle)!;
            const request = createRequest({
                attackHit: roundHit(self.state.round),
                source: host,
                target,
                applyWay: "MELEE",
                parameters: { type: damageType, attack: { power: resolveAttack(battle, source) } },
            });

            return applyDamage(request, calculateDamage(battle, request, null), null).state;
        },
    });
}
