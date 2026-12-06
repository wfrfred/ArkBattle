import {
    applyDamage,
    calculateDamage,
    createRequest,
} from "../../../../../core/battle/resource/hp/damage/index.js";
import { living } from "../../../../../core/unit/capability/vitality/index.js";
import { ref } from "../../../../../core/unit/index.js";
import { selectNormalMeleeTargets } from "../../../common/targeting.js";
import type { AttackSpeedTiming } from "../../../../common/actions/timing.js";
import {
    create as createAttack,
    faceTarget,
    type Attack,
} from "../../../../common/actions/attack.js";
import { resolveAttack, type Offense } from "../../../../../core/unit/capability/offense/index.js";
import type { Classification } from "../../../../../core/unit/capability/classification/index.js";

import { type Blocker } from "../../../../../core/unit/capability/blocking/index.js";
import type { Occupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import type { Range } from "../../../../../core/unit/capability/range/index.js";

import { ATTACK_BEHAVIOR } from "../../../../../core/effects/abnormal/index.js";

export type AttackHost = Classification & Occupancy & Blocker & Offense & Range;

const timing = {
    type: "ATTACK_SPEED",
    beginTicks: 0,
    durationTicks: 48,
    triggers: [{ type: "RELEASE", offsetTicks: 19 }],
    minScale: 0.1,
    maxScale: 1,
} satisfies AttackSpeedTiming;

export function createNormal(): Attack<object, object, AttackHost> {
    return createAttack<AttackHost>({
        id: "normal-attack",
        tags: [ATTACK_BEHAVIOR],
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
                value: selectNormalMeleeTargets(battle, self, self.range.tiles, 1),
            };
        },
        output: (battle, host, self) => {
            const receiver = self.state.targets[0].get(battle);
            if (receiver === undefined || !living(receiver)) {
                return battle;
            }

            const source = host.get(battle)!;
            const request = createRequest({
                source: host,
                target: ref(receiver),
                applyWay: "MELEE",
                parameters: { type: "PHYSICAL", attack: { power: resolveAttack(battle, source) } },
            });

            return applyDamage(request, calculateDamage(battle, request, null), null).state;
        },
    });
}
