import { dp } from "../../../../../core/battle/deployment/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import type { Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { isSluggish, sluggish, stun } from "../../../../../core/effects/abnormal/index.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../../core/unit/index.js";
import { createRelease, roundHit } from "../../../../common/actions/attack.js";
import * as paidCast from "../../../../common/actions/paid-cast.js";
import { hatred } from "../../../../common/targeting.js";
import type { Parameters } from "./parameters.js";
import type { Vulpisfoglia } from "./unit.js";

interface Cast {
    readonly activation: skills.ActivationRef;
    readonly targets: readonly Ref<Unit & Vitality>[];
}

export function createS2(skill: Extract<Parameters["skill"], { type: "S2" }>, normal: string) {
    const cast = createRelease<object, Cast, Vulpisfoglia>({
        id: "vulpisfoglia/s2-cast",
        normalAttack: false,
        applyWay: "MELEE",
        period: { type: "FIXED", ticks: 0 },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const source = host.get(battle)!;
            const active = source.skill.activation;
            if (active?.lifecycle !== "ACTIVE") {
                return { state: battle, value: null };
            }

            const candidates = all(battle)
                .filter(targeting.damage(source)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(
                    targeting.inRange(
                        source.position,
                        fromTiles(skill.range, source.occupancy.direction),
                    ),
                );

            return {
                state: battle,
                value: {
                    hitType: "ARTS",
                    timing: {
                        type: "FIXED",
                        durationTicks: 36,
                        triggers: [{ type: "RELEASE", offsetTicks: 3 }],
                    },
                    data: {
                        activation: ref(active),
                        targets: topK(candidates, skill.maxTargets, hatred(battle)).map(ref),
                    },
                },
            };
        },
        output(battle, host, self) {
            const execution = ref(self);

            for (const target of self.state.round.data.targets) {
                if (
                    execution.get(battle)?.lifecycle !== "ACTIVE" ||
                    host.get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }
                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                const wasSluggish = isSluggish(battle, target);
                battle = effects.install(battle, target, sluggish, {
                    source: host,
                    scopes: [],
                    enabled: true,
                    resistable: false,
                    durable: false,
                    expiration: effects.duration(skill.sluggishTicks),
                }).state;

                if (
                    execution.get(battle)?.lifecycle !== "ACTIVE" ||
                    host.get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }
                if (wasSluggish && canReceiveHp(battle, target)) {
                    battle = effects.install(battle, target, stun, {
                        source: host,
                        scopes: [],
                        enabled: true,
                        resistable: true,
                        durable: false,
                        expiration: effects.duration(skill.stunTicks),
                    }).state;
                }

                const source = host.get(battle);
                if (
                    execution.get(battle)?.lifecycle !== "ACTIVE" ||
                    source?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }
                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                const request = damage.createRequest({
                    source: host,
                    target,
                    attackHit: roundHit(self.state.round),
                    applyWay: "MELEE",
                    parameters: {
                        type: "ARTS",
                        attack: {
                            power: resolveAttack(battle, source),
                            multiplier: skill.damageScale,
                        },
                    },
                });
                battle = damage.applyDamage(
                    request,
                    damage.calculateDamage(battle, request, null),
                    null,
                ).state;
            }

            return battle;
        },
        onEnd(battle, _host, self, _action, end) {
            return paidCast.endActivation(battle, self.state.round.data.activation, end);
        },
    });

    const definition: skills.Definition<object, object, Vulpisfoglia> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            onStart(battle, host, active) {
                battle = actions.cancelForUnit(battle, host, "INTERRUPTED");

                battle = paidCast.start(battle, host, ref(active), cast, "INTERRUPTED");

                return ref(active).get(battle)?.lifecycle === "ACTIVE"
                    ? dp.modify(battle, skill.dp)
                    : battle;
            },
            onEnd(battle, host, active) {
                battle = paidCast.cancel(
                    battle,
                    host,
                    ref(active),
                    cast,
                    (state) => state.round.data.activation,
                    "INTERRUPTED",
                );
                const source = host.get(battle);

                return source?.lifecycle === "ACTIVE"
                    ? actions.clearCooldown(battle, ref(source.action.actions.get(normal)!))
                    : battle;
            },
        },
    };

    return { cast, skill: definition };
}
