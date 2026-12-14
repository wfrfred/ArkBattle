import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import type { Unit } from "../../../../../core/unit/index.js";
import { blockable } from "../../../../../core/unit/capability/blocking/index.js";
import { resolveAttack, type Offense } from "../../../../../core/unit/capability/offense/index.js";
import type { Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { createRelease } from "../../../../common/actions/attack.js";
import { endActivation } from "../../../../common/actions/paid-cast.js";
import { hasMelee, melee } from "../../../../common/targeting.js";
import { castSlot, clearNormalCooldown, manualCast, type Cast } from "../cast.js";
import type { Parameters } from "./parameters.js";
import type { Degenbrecher } from "./unit.js";
import { skillRequest } from "../module.js";

function strikes(
    source: Ref<Unit & Offense>,
    count: number,
    scale: number,
): effects.Definition<{ readonly remaining: number }, Unit & Vitality> {
    return {
        id: "degenbrecher/s2-strikes",
        group: null,
        initialize: () => ({ remaining: count }),
        onTick(battle, self) {
            const owner = source.get(battle);
            if (owner?.lifecycle !== "ACTIVE") {
                return effects.remove(battle, ref(self));
            }

            const remaining = self.state.remaining - 1;
            battle = effects.setState(battle, ref(self), { remaining });
            battle = damage.deal(
                battle,
                skillRequest(
                    {
                        source,
                        target: self.ref.host,
                        attackHit: null,
                        applyWay: "MELEE",
                        parameters: {
                            type: "PHYSICAL",
                            attack: { power: resolveAttack(battle, owner), multiplier: scale },
                        },
                    },
                    "DURING_SKILL",
                ),
            ).state;

            return remaining === 0 ? effects.remove(battle, ref(self)) : battle;
        },
    };
}

export function createS2(skill: Extract<Parameters["skill"], { type: "S2" }>) {
    const cast = createRelease<object, Cast, Degenbrecher>({
        ...castSlot,
        id: "degenbrecher/s2-cast",
        applyWay: "MELEE",
        prepare(battle, host) {
            const active = host.get(battle)!.skill.activation;
            if (active?.lifecycle !== "ACTIVE") {
                return { state: battle, value: null };
            }

            return {
                state: battle,
                value: {
                    hitType: null,
                    data: { activation: ref(active) },
                    timing: {
                        type: "SCALED",
                        durationTicks: 65,
                        beginTicks: 0,
                        minScale: 0.1,
                        maxScale: null,
                        triggers: [{ type: "RELEASE", offsetTicks: 10 }],
                    },
                },
            };
        },
        output(battle, host, self) {
            const source = host.get(battle)!;
            const targets = melee(
                battle,
                source,
                fromTiles(skill.range, source.occupancy.direction),
                skill.count,
            );

            for (const target of targets) {
                if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }

                const victim = target.get(battle);
                if (victim?.lifecycle !== "ACTIVE") {
                    continue;
                }

                const count =
                    blockable.hasBlockable(victim) && victim.blockable.relation !== null
                        ? skill.blocked
                        : skill.free;
                battle = effects.install(battle, target, strikes(host, count, skill.scale), {
                    source: host,
                    scopes: [host],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    durable: false,
                    resistable: false,
                }).state;
            }

            return battle;
        },
        onEnd: (battle, _host, self, _action, end) =>
            endActivation(battle, self.state.round.data.activation, end),
    });

    return {
        cast,
        skill: manualCast(skill, cast, {
            startup: null,
            onEnd: clearNormalCooldown,
            accepts(battle, host) {
                const source = host.get(battle)!;

                return hasMelee(battle, source, fromTiles(skill.range, source.occupancy.direction));
            },
        }),
    };
}
