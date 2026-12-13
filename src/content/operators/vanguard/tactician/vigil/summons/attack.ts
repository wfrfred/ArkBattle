import type { Result, State as BattleState } from "../../../../../../core/battle/index.js";
import type { AttackHit } from "../../../../../../core/battle/resource/damage.js";
import * as damage from "../../../../../../core/battle/resource/hp/damage/index.js";
import type { Ref } from "../../../../../../core/common/ref.js";
import type { ExecutionRef } from "../../../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../../core/unit/capability/offense/index.js";
import { resolveRange } from "../../../../../../core/unit/capability/range/index.js";
import {
    canReceiveHp,
    type Vitality,
} from "../../../../../../core/unit/capability/vitality/index.js";
import { ref, type Unit } from "../../../../../../core/unit/index.js";
import {
    create as createAttack,
    faceTarget,
    roundHit,
} from "../../../../../common/actions/attack.js";
import { melee } from "../../../../../common/targeting.js";
import type { Pack } from "./pack.js";
import type { Wolf } from "./unit.js";

export interface WolfAttack {
    readonly onCast?: (
        battle: BattleState,
        host: Ref<Wolf>,
        execution: ExecutionRef,
        target: Ref<Unit>,
    ) => Result<number>;
    readonly beforeHit?: (
        battle: BattleState,
        host: Ref<Wolf>,
        execution: ExecutionRef,
        target: Ref<Unit & Vitality>,
        attackHit: AttackHit,
        count: number,
    ) => BattleState;
    readonly onEnd?: (battle: BattleState, host: Ref<Wolf>, execution: ExecutionRef) => BattleState;
}

export function createNormal(pack: Pack, skill: WolfAttack) {
    return createAttack<Wolf>({
        id: "normal-attack",
        hitType: "PHYSICAL",
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 38,
            minScale: 0.1,
            maxScale: null,
            triggers: [{ type: "RELEASE", offsetTicks: 14 }],
        },
        select(battle, host) {
            const source = host.get(battle)!;

            return { state: battle, value: melee(battle, source, resolveRange(source), 1) };
        },
        onStart: faceTarget,
        output(battle, host, self) {
            const target = self.state.round.targets[0];
            if (!canReceiveHp(battle, target)) {
                return battle;
            }

            const execution = ref(self);
            const attackHit = roundHit(self.state.round);
            if (skill.beforeHit) {
                battle = skill.beforeHit(
                    battle,
                    host,
                    execution,
                    target,
                    attackHit,
                    pack.count(battle, host),
                );
            }

            const cast = skill.onCast?.(battle, host, execution, target);
            battle = cast?.state ?? battle;

            function strike(battle: BattleState) {
                const source = host.get(battle);
                if (
                    source?.lifecycle !== "ACTIVE" ||
                    execution.get(battle)?.lifecycle !== "ACTIVE" ||
                    !canReceiveHp(battle, target)
                ) {
                    return battle;
                }

                const request = damage.createRequest({
                    source: host,
                    target,
                    attackHit,
                    applyWay: "MELEE",
                    parameters: {
                        type: "PHYSICAL",
                        attack: {
                            power: resolveAttack(battle, source),
                            multiplier: cast?.value ?? 1,
                        },
                    },
                });

                return damage.deal(battle, request).state;
            }

            battle = strike(battle);
            const extraHits = pack.count(battle, host) - 1;

            for (let i = 0; i < extraHits; i++) {
                battle = strike(battle);
            }

            return battle;
        },
        onEnd: (battle, host, self) => skill.onEnd?.(battle, host, ref(self)) ?? battle,
    });
}
