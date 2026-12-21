import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { sort, topK } from "../../../../core/common/collection/order.js";
import { untargetableRestriction } from "../../../../core/effects/visibility.js";
import { resetCooldown } from "../../../../core/unit/capability/action/index.js";
import { hasProfession } from "../../../../core/unit/capability/classification/index.js";
import { hasOffense, resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { all, ref } from "../../../../core/unit/index.js";
import { createRelease, roundHit } from "../../../common/actions/attack.js";
import * as timed from "../../../common/actions/timed.js";
import { hatred } from "../../../common/targeting.js";
import type { Parameters } from "./parameters.js";
import type { ArmorHand } from "./unit.js";

export function entry(parameters: Parameters, returning: boolean) {
    const durationTicks = returning ? 35 : 133;

    return timed.create<{ returning: boolean }, object, ArmorHand, "READY">({
        id: "BornAnim",
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: parameters.entryCooldownTicks },
        initialize: (state) => ({ state, value: { returning } }),
        scalePeriod: null,
        prepare: (state) => ({
            state,
            value: {
                round: {},
                timing: {
                    type: "FIXED",
                    durationTicks,
                    triggers: [{ type: "READY", offsetTicks: durationTicks }],
                },
            },
        }),
        onStart: timed.reportStart,
        onTrigger: (battle) => battle,
        onEnd: (battle, _host, _self, action) => resetCooldown(battle, action),
    });
}

function candidates(battle: BattleState, source: ArmorHand, ignoreTargetFree: boolean) {
    return all(battle)
        .filter(
            targeting.damage(
                source,
                (rule) => ignoreTargetFree && rule === untargetableRestriction,
            )(battle),
        )
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]));
}

export function hasOperator(battle: BattleState, source: ArmorHand) {
    return candidates(battle, source, false)
        .filter(hasProfession)
        .some(
            (unit) =>
                unit.definition.profession.base !== "TRAP" &&
                unit.definition.profession.base !== "TOKEN",
        );
}

export function destination(battle: BattleState, source: ArmorHand) {
    const fallback = hatred(battle);
    const [target] = topK(
        candidates(battle, source, true).filter(hasOffense),
        1,
        (a, b) => resolveAttack(battle, a) - resolveAttack(battle, b) || fallback(a, b),
    );

    return target?.position;
}

export function attack({ radius, releaseTicks, maxScale, attackScale }: Parameters) {
    return createRelease<object, object, ArmorHand>({
        id: "normal-attack",
        normalAttack: true,
        applyWay: "MELEE",
        period: { type: "ATTACK_SPEED" },
        initialize: (state) => ({ state, value: {} }),
        prepare: (state, host) => ({
            state,
            value: candidates(state, host.get(state)!, false).some(() => true)
                ? {
                      data: {},
                      hitType: "PHYSICAL",
                      timing: {
                          type: "SCALED",
                          beginTicks: 0,
                          durationTicks: 43,
                          minScale: 0.1,
                          maxScale,
                          triggers: [{ type: "RELEASE", offsetTicks: releaseTicks }],
                      },
                  }
                : null,
        }),
        output(battle, host, self) {
            const source = host.get(battle)!;
            const targets = candidates(battle, source, false)
                .filter(targeting.inLayers(["GROUND"]))
                .filter(
                    targeting.inRange(source.position, [
                        { type: "CIRCLE", offset: [0, 0], radius },
                    ]),
                );

            for (const target of sort(targets, hatred(battle)).map(ref)) {
                const current = host.get(battle);
                if (
                    current?.lifecycle !== "ACTIVE" ||
                    ref(self).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }

                battle = damage.deal(
                    battle,
                    damage.createRequest({
                        source: host,
                        target,
                        attackHit: roundHit(self.state.round),
                        applyWay: "MELEE",
                        parameters: {
                            type: "PHYSICAL",
                            attack: {
                                power: resolveAttack(battle, current),
                                multiplier: attackScale,
                            },
                        },
                    }),
                ).state;
            }

            return battle;
        },
    });
}
