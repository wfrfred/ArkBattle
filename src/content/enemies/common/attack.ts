import { createRequest, deal } from "../../../core/battle/resource/hp/damage/index.js";
import type { Blockable } from "../../../core/unit/capability/blocking/index.js";
import type { Sided } from "../../../core/unit/capability/classification/index.js";
import { resolveAttack, type Offense } from "../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../core/unit/capability/vitality/index.js";
import {
    create as createAttack,
    faceTarget,
    roundHit,
    type Attack as BaseAttack,
    type AttackDefinition,
} from "../../common/actions/attack.js";
import { selectBlocker } from "./targeting.js";

export type Host = Sided & Blockable & Offense;

export type Attack = BaseAttack<object, object, Host>;

export interface MeleeTiming {
    readonly durationTicks: number;
    readonly releaseTicks: number;
    readonly maxScale: number | null;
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
            maxScale: timing.maxScale,
        },
        applyWay: "MELEE",
        select(battle, source) {
            const self = source.get(battle);

            return { state: battle, value: self === undefined ? [] : selectBlocker(battle, self) };
        },
        output: strikeBlocker,
    });
}

export const strikeBlocker: AttackDefinition<Host>["output"] = (battle, host, self) => {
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
};
