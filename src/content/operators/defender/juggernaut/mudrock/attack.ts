import {
    applyDamage,
    calculateDamage,
    createRequest,
} from "../../../../../core/battle/resource/hp/damage/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { melee } from "../../../../common/targeting.js";
import {
    roundHit,
    type ScaledAttackTiming,
    create as createAttack,
    faceTarget,
    type Attack,
} from "../../../../common/actions/attack.js";

import { resolveAttack, type Offense } from "../../../../../core/unit/capability/offense/index.js";
import type { Sided } from "../../../../../core/unit/capability/classification/index.js";

import { type Blocker } from "../../../../../core/unit/capability/blocking/index.js";
import type { Occupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import type { Range } from "../../../../../core/unit/capability/range/index.js";

export type AttackHost = Sided & Occupancy & Blocker & Offense & Range;

const timing = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 48,
    triggers: [{ type: "RELEASE", offsetTicks: 19 }],
    minScale: 0.1,
    maxScale: 1,
} satisfies ScaledAttackTiming;

export function createNormal(): Attack<object, object, AttackHost> {
    return createAttack<AttackHost>({
        id: "normal-attack",
        hitType: "PHYSICAL",
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        timing,
        onStart: faceTarget,
        applyWay: "MELEE",
        select(battle, source) {
            const self = source.get(battle);
            if (self === undefined) {
                return { state: battle, value: [] };
            }

            return {
                state: battle,
                value: melee(battle, self, self.range.tiles, 1),
            };
        },
        output: (battle, host, self) => {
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
                parameters: { type: "PHYSICAL", attack: { power: resolveAttack(battle, source) } },
            });

            return applyDamage(request, calculateDamage(battle, request, null), null).state;
        },
    });
}
