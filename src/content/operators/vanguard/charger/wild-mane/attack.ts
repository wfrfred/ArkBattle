import {
    applyDamage,
    calculateDamage,
    createRequest,
} from "../../../../../core/battle/resource/hp/damage/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { roundHit, create as createAttack, faceTarget } from "../../../../common/actions/attack.js";
import { melee } from "../../../../common/targeting.js";
import type { WildMane } from "./unit.js";

export function select(battle: BattleState, host: Ref<WildMane>) {
    const source = host.get(battle)!;

    return {
        state: battle,
        value: melee(battle, source, source.range.tiles, 1),
    };
}

export function createNormal() {
    return createAttack<WildMane>({
        id: "normal-attack",
        hitType: "PHYSICAL",
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 30,
            triggers: [{ type: "RELEASE", offsetTicks: 9 }],
            minScale: 0.1,
            maxScale: null,
        },
        onStart: faceTarget,
        select,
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
