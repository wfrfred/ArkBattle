import type { State as BattleState } from "../../../core/battle/index.js";
import { createRequest, deal } from "../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../core/battle/targeting/index.js";
import type { Ref } from "../../../core/common/ref.js";
import * as units from "../../../core/unit/index.js";
import type { Blockable } from "../../../core/unit/capability/blocking/index.js";
import type { Sided } from "../../../core/unit/capability/classification/index.js";
import { resolveAttack, type Offense } from "../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../core/unit/capability/vitality/index.js";
import {
    create as createAttack,
    faceTarget,
    roundHit,
    type Attack as BaseAttack,
} from "../../common/actions/attack.js";

export type Host = Sided & Blockable & Offense;

export type Attack = BaseAttack<object, object, Host>;

export interface MeleeTiming {
    readonly durationTicks: number;
    readonly releaseTicks: number;
}

function selectBlocker(battle: BattleState, source: Ref<units.Unit & Host>) {
    const self = source.get(battle);
    const target = self?.blockable.relation?.blocker.get(battle);
    if (self === undefined || target === undefined) {
        return { state: battle, value: [] };
    }

    const eligible = targeting.damage(self, () => true)(battle);

    return {
        state: battle,
        value: eligible(target) ? [units.ref(target)] : [],
    };
}

export function createBlockerAttack(id: string, timing: MeleeTiming): Attack {
    return createAttack<Host>({
        id,
        normalAttack: true,
        hitType: "PHYSICAL",
        onStart: faceTarget,
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: timing.durationTicks,
            triggers: [{ type: "RELEASE", offsetTicks: timing.releaseTicks }],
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

            return deal(battle, request).state;
        },
    });
}
