import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import type { ExecutionRef } from "../../../../../core/unit/capability/action/index.js";
import { resolveAttack, type Offense } from "../../../../../core/unit/capability/offense/index.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import {
    createPrepared,
    faceTarget,
    roundHit,
    type ReleaseRound,
} from "../../../../common/actions/attack.js";
import { hatred, melee } from "../../../../common/targeting.js";
import { normalMeleeSlot } from "../../../common/attack.js";
import { selectByBlockCapacity } from "../../../common/group-attack.js";
import type { createTalent } from "./talent.js";
import type { Talulah } from "./unit.js";

export function strike(
    battle: BattleState,
    host: Ref<Unit & Offense>,
    execution: ExecutionRef,
    round: ReleaseRound<object>,
    targets: Iterable<Ref<Unit & Vitality>>,
    scale: number,
    deal: (battle: BattleState, request: damage.Request) => BattleState,
) {
    for (const target of targets) {
        const source = host.get(battle);
        if (source?.lifecycle !== "ACTIVE" || execution.get(battle)?.lifecycle !== "ACTIVE") {
            break;
        }
        if (!canReceiveHp(battle, target)) {
            continue;
        }

        battle = deal(
            battle,
            damage.createRequest({
                source: host,
                target,
                applyWay: "MELEE",
                attackHit: roundHit(round),
                parameters: {
                    type: "ARTS",
                    attack: { power: resolveAttack(battle, source), multiplier: scale },
                },
            }),
        );
    }

    return battle;
}

export interface BuffedAttack {
    readonly scale: number;
    readonly active: (battle: BattleState, host: Ref<Unit>) => boolean;
}

export function createNormal(
    completed: ReturnType<typeof createTalent>["completed"],
    buffed: BuffedAttack | null,
) {
    return createPrepared<object, { readonly scale: number }, Talulah>({
        ...normalMeleeSlot,
        prepare(battle, host) {
            const source = host.get(battle)!;
            const enhanced = buffed?.active(battle, host) ? buffed : null;

            return {
                state: battle,
                value: {
                    hitType: "ARTS",
                    targets: enhanced
                        ? selectByBlockCapacity(battle, source, hatred(battle))
                        : melee(battle, source, resolveRange(source), 1),
                    timing: {
                        type: "SCALED",
                        beginTicks: 0,
                        durationTicks: 36,
                        triggers: [{ type: "RELEASE", offsetTicks: 11 }],
                        minScale: 0.1,
                        maxScale: null,
                    },
                    data: { scale: enhanced?.scale ?? 1 },
                },
            };
        },
        onStart: faceTarget,
        output(battle, host, self) {
            const { round } = self.state;

            return strike(
                battle,
                host,
                ref(self),
                round,
                round.targets,
                round.data.scale,
                (state, request) => damage.deal(state, request).state,
            );
        },
        onEnd(battle, host, _self, _action, end) {
            return end.type === "FINISHED" ? (completed?.(battle, host) ?? battle) : battle;
        },
    });
}
