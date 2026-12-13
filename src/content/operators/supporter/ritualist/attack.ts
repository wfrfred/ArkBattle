import type { State } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import type { Ref } from "../../../../core/common/ref.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { resolveRange } from "../../../../core/unit/capability/range/index.js";
import type { Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import * as attack from "../../../common/actions/attack.js";
import { hatred } from "../../../common/targeting.js";
import type { Operator } from "../../common/unit.js";

export type Target = Unit & Vitality;

export function enemies(battle: State, source: Operator) {
    return all(battle)
        .filter(targeting.damage(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(targeting.inRange(source.position, resolveRange(source)));
}

export function selectTargets(battle: State, source: Operator) {
    return topK(enemies(battle, source), 1, hatred(battle)).map(ref);
}

export function strike(
    battle: State,
    host: Ref<Operator>,
    target: Ref<Target>,
    attackHit: damage.AttackHit,
    multiplier: number,
) {
    const source = host.get(battle);

    return source?.lifecycle === "ACTIVE"
        ? damage.deal(
              battle,
              damage.createRequest({
                  source: host,
                  target,
                  attackHit,
                  applyWay: "MELEE",
                  parameters: {
                      type: "ARTS",
                      attack: { power: resolveAttack(battle, source), multiplier },
                  },
              }),
          ).state
        : battle;
}

type Attachment = (battle: State, host: Ref<Operator>, target: Ref<Target>) => State;

export function normalBehavior(timing: attack.SingleScaledAttackTiming, beforeHit: Attachment) {
    return {
        prepare: (battle, host) => ({
            state: battle,
            value: {
                targets: selectTargets(battle, host.get(battle)!),
                timing,
                data: {},
                hitType: "ARTS" as const,
            },
        }),
        onStart: attack.faceTarget,
        output(battle, host, { state: { round } }) {
            const target = round.targets[0];

            return strike(beforeHit(battle, host, target), host, target, attack.roundHit(round), 1);
        },
    } satisfies Pick<
        attack.PreparedAttackDefinition<object, object, Operator>,
        "prepare" | "onStart" | "output"
    >;
}

export function createNormal(timing: attack.SingleScaledAttackTiming, beforeHit: Attachment) {
    return attack.createPrepared<object, object, Operator>({
        id: "normal-attack",
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        initialize: (state) => ({ state, value: {} }),
        ...normalBehavior(timing, beforeHit),
    });
}
