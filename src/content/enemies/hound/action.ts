import {
    applyDamage,
    calculateDamage,
    createRequest,
} from "../../../core/battle/resource/hp/damage/index.js";
import { living } from "../../../core/unit/capability/vitality/index.js";
import { ref } from "../../../core/unit/index.js";
import { ENEMY_COMBAT } from "../combat.js";
import { ATTACK_BEHAVIOR } from "../../../core/effects/abnormal/index.js";
import { selectBlocker } from "../targeting.js";
import {
    create as createAttack,
    faceTarget,
    type Attack as BaseAttack,
} from "../../common/actions/attack.js";
import type { Blockable } from "../../../core/unit/capability/blocking/index.js";
import type { Classification } from "../../../core/unit/capability/classification/index.js";
import { resolveAttack, type Offense } from "../../../core/unit/capability/offense/index.js";

export type Host = Classification & Blockable & Offense;

export type Attack = BaseAttack<object, object, Host>;

export function create(): Attack {
    return createAttack<Host>({
        id: "normal-attack",
        tags: [ATTACK_BEHAVIOR, ENEMY_COMBAT],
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
            const receiver = self.state.round.targets[0].get(battle);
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
