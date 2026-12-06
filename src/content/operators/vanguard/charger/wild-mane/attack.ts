import {
    applyDamage,
    calculateDamage,
    createRequest,
} from "../../../../../core/battle/resource/hp/damage/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { living } from "../../../../../core/unit/capability/vitality/index.js";
import { ref } from "../../../../../core/unit/index.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { ATTACK_BEHAVIOR } from "../../../../../core/effects/abnormal/index.js";
import { create as createAttack, faceTarget } from "../../../../common/actions/attack.js";
import { selectNormalMeleeTargets } from "../../../common/targeting.js";
import type { WildMane } from "./unit.js";

export function select(battle: BattleState, host: Ref<WildMane>) {
    const source = host.get(battle)!;

    return {
        state: battle,
        value: selectNormalMeleeTargets(battle, source, source.range.tiles, 1),
    };
}

export function createNormal() {
    return createAttack<WildMane>({
        id: "normal-attack",
        tags: [ATTACK_BEHAVIOR],
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        timing: {
            type: "ATTACK_SPEED",
            beginTicks: 0,
            durationTicks: 30,
            triggers: [{ type: "RELEASE", offsetTicks: 9 }],
            minScale: 0.1,
            maxScale: 2,
        },
        onStart: faceTarget,
        select,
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
