import { ENEMY_COMBAT } from "../combat.js";
import { ATTACK_BEHAVIOR } from "../../../core/effects/abnormal/index.js";
import { selectBlocker } from "../targeting.js";
import * as output from "../../common/output.js";
import {
    create as createAttack,
    faceTarget,
    type Attack as BaseAttack,
} from "../../common/actions/attack.js";
import type { Blockable } from "../../../core/unit/capability/blocking/index.js";
import type { Classification } from "../../../core/unit/capability/classification/index.js";
import type { Offense } from "../../../core/unit/capability/offense/index.js";

export type Host = Classification & Blockable & Offense;

export type Attack = BaseAttack<object, object, Host>;

export function create(): Attack {
    return createAttack<Host>({
        id: "normal-attack",
        tags: [ATTACK_BEHAVIOR, ENEMY_COMBAT],
        onStart: faceTarget,
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "ATTACK_SPEED",
            beginTicks: 0,
            durationTicks: 30,
            triggers: [{ type: "RELEASE", offsetTicks: 18 }],
            minScale: 0.1,
            maxScale: 1,
        },
        applyWay: "MELEE",
        select: selectBlocker,
        output: (battle, host, self) =>
            output.normalAttack(battle, {
                source: host,
                target: self.state.targets[0],
                applyWay: "MELEE",
                type: "PHYSICAL",
            }).state,
    });
}
