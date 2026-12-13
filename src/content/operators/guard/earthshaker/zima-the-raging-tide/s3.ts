import { topK } from "../../../../../core/common/collection/order.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { Vec2 } from "../../../../../core/common/vector.js";
import { Direction } from "../../../../../core/geometry/direction.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type * as skills from "../../../../../core/unit/capability/skill/index.js";
import { ref, update } from "../../../../../core/unit/index.js";
import { createRelease } from "../../../../common/actions/attack.js";
import * as paidCast from "../../../../common/actions/paid-cast.js";
import { hatred } from "../../../../common/targeting.js";
import { castTargets, ground, strike } from "../attack.js";
import { highlands, propagate } from "./highland.js";
import { furyDamage } from "./talent.js";
import type { Parameters } from "./parameters.js";
import type { Zima } from "./unit.js";

interface Cast {
    readonly activation: skills.ActivationRef;
    readonly count: number;
}

export function createS3(
    count: (source: Zima) => number,
    skill: Extract<Parameters["skill"], { type: "S3" }>,
    trait: Parameters["trait"],
    fury: NonNullable<Parameters["fury"]>,
) {
    const { id, cost, sp } = skill;
    const bonus = (index: number) =>
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.attack + index * skill.step })],
        });
    const cast = createRelease<object, Cast, Zima>({
        id: "zima-the-raging-tide/s3-cast",
        normalAttack: false,
        applyWay: "MELEE",
        period: { type: "FIXED", ticks: 0 },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const active = host.get(battle)!.skill.activation;
            if (active?.lifecycle !== "ACTIVE") {
                return { state: battle, value: null };
            }

            return {
                state: battle,
                value: {
                    hitType: "PHYSICAL",
                    data: { activation: ref(active), count: 0 },
                    timing: {
                        type: "FIXED",
                        durationTicks: 277,
                        triggers: [
                            { type: "RELEASE", offsetTicks: 33 },
                            { type: "RELEASE", offsetTicks: 84 },
                            { type: "RELEASE", offsetTicks: 133 },
                            { type: "RELEASE", offsetTicks: 182 },
                            { type: "RELEASE", offsetTicks: 233 },
                        ],
                    },
                },
            };
        },
        output(battle, host, self, _action, index) {
            battle = update(battle, host, bonus(index));
            const source = host.get(battle)!;
            const direction = source.occupancy.direction;
            if (direction === null) {
                return battle;
            }

            const center = Vec2.add(source.position, Direction.vector(direction));
            const candidates = ground(
                battle,
                source,
                source.position,
                fromTiles(skill.range, direction),
            );
            const primary = topK(candidates, 1, hatred(battle)).map(ref)[0] ?? null;
            const targets = castTargets(battle, source, primary, center, 1.5);
            const execution = ref(self);
            const { round } = self.state;
            battle = actions.setExecutionState(battle, execution, {
                ...self.state,
                round: { ...round, data: { ...round.data, count: targets.length } },
            });
            battle = propagate(battle, host, highlands(battle, center, trait.radius), {
                trait,
                fury,
                scale: skill.highlandScale,
                bindTicks: skill.bindTicks,
                layers: index,
                count,
            });

            return strike(battle, host, execution, round, {
                trait,
                primary,
                targets,
                scale: skill.scale,
                dealSplash: furyDamage(host, self.id, fury.damageScale),
            });
        },
        onEnd: (battle, _host, self, _action, end) =>
            paidCast.endActivation(battle, self.state.round.data.activation, end),
    });
    const definition: skills.Definition<object, object, Zima> = {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost,
            requirement: cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            onStart(battle, host, self) {
                battle = actions.cancelForUnit(battle, host, "INTERRUPTED");

                if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                battle = update(battle, host, bonus(0));

                return paidCast.start(battle, host, ref(self), cast, "INTERRUPTED");
            },
            onEnd(battle, host, self) {
                battle = paidCast.cancel(
                    battle,
                    host,
                    ref(self),
                    cast,
                    (state) => state.round.data.activation,
                    "INTERRUPTED",
                );
                battle = update(battle, host, offense.removeAttackContribution(id));
                const source = host.get(battle)!;

                return source.lifecycle === "ACTIVE"
                    ? actions.clearCooldown(
                          battle,
                          ref(source.action.actions.get("normal-attack")!),
                      )
                    : battle;
            },
        },
    };

    return { cast, skill: definition };
}
