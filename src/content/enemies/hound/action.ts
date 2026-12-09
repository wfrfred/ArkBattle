import {
    applyDamage,
    calculateDamage,
    createRequest,
} from "../../../core/battle/resource/hp/damage/index.js";
import { canReceiveHp } from "../../../core/unit/capability/vitality/index.js";
import { selectBlocker } from "../targeting.js";
import {
    create as createAttack,
    faceTarget,
    roundHit,
    type Attack as BaseAttack,
} from "../../common/actions/attack.js";
import type { Blockable } from "../../../core/unit/capability/blocking/index.js";
import type { Sided } from "../../../core/unit/capability/classification/index.js";
import { resolveAttack, type Offense } from "../../../core/unit/capability/offense/index.js";

export type Host = Sided & Blockable & Offense;

export type Attack = BaseAttack<object, object, Host>;

export function create(): Attack {
    return createAttack<Host>({
        id: "normal-attack",
        normalAttack: true,
        hitType: "PHYSICAL",
        onStart: faceTarget,
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 30,
            triggers: [{ type: "RELEASE", offsetTicks: 18 }],
            minScale: 0.1,
            maxScale: 1,
        },
        applyWay: "MELEE",
        select: selectBlocker,
        output: (battle, host, self) => {
            const target = self.state.round.targets[0];
            if (!canReceiveHp(battle, target)) {
                return battle;
            }

            const source = host.get(battle)!;
            const request = createRequest({
                source: host,
                target,
                applyWay: "MELEE",
                attackHit: roundHit(self.state.round),
                parameters: { type: "PHYSICAL", attack: { power: resolveAttack(battle, source) } },
            });

            return applyDamage(request, calculateDamage(battle, request, null), null).state;
        },
    });
}
