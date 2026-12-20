import { emitContentEvent, type State } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { sample } from "../../../../../core/battle/rng.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { camouflageRestriction } from "../../../../../core/effects/visibility.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import * as projectiles from "../../../../../core/projectile/index.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { all, type Unit } from "../../../../../core/unit/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { resolveAttack, sampleHit } from "../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import * as projectileEvents from "../../../../common/projectiles/event.js";
import { createRelease, roundHit } from "../../../../common/actions/attack.js";
import { skillStageStarted } from "../../../../common/actions/event.js";
import { endActivation } from "../../../../common/actions/paid-cast.js";
import { castSlot, clearNormalCooldown, manualCast, type Cast } from "../cast.js";
import { strike } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Irene } from "./unit.js";
import { skillRequest } from "../module.js";

interface Salvo extends Cast {
    readonly ground: readonly Ref<Unit & Vitality>[];
    readonly shotHit: damage.AttackHit | null;
}

interface Shot {
    readonly source: Ref<Irene>;
    readonly attackHit: damage.AttackHit;
}

function projectile(scale: number): projectiles.Definition<Shot> {
    return {
        id: "projectile_chr_irene_s_3",
        onEnter(battle, self) {
            battle = projectileEvents.impact(battle, self, null);
            const { source, attackHit } = self.state;
            const owner = source.get(battle)!;
            const targets = all(battle)
                .filter(targeting.damage(owner, (r) => r === camouflageRestriction)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(
                    targeting.inRange(self.position, [
                        { type: "CIRCLE", offset: [0, 0], radius: 1.1 },
                    ]),
                )
                .map(ref)
                .toArray();
            const power = resolveAttack(battle, owner);

            for (const target of targets) {
                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                const current = source.get(battle);
                battle = damage.deal(
                    battle,
                    skillRequest(
                        {
                            source,
                            target,
                            attackHit,
                            applyWay: "RANGED",
                            parameters: {
                                type: "PHYSICAL",
                                attack: {
                                    power: current ? resolveAttack(battle, current) : power,
                                    multiplier: scale,
                                },
                            },
                        },
                        "SKILL",
                    ),
                ).state;
            }

            return projectiles.remove(battle, ref(self), "ARRIVED");
        },
    };
}

export function createS3(skill: Extract<Parameters["skill"], { type: "S3" }>) {
    const definition = projectile(skill.shotScale);
    const shots = Array.from({ length: skill.shots - 1 }, (_, index) => ({
        type: "OUTPUT" as const,
        offsetTicks: 8 + secondsToTicks((index + 1) * skill.interval),
    }));

    function candidates(battle: State, source: Irene) {
        return all(battle)
            .filter(targeting.damage(source)(battle))
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(
                targeting.inRange(
                    source.position,
                    fromTiles(skill.range, source.occupancy.direction),
                ),
            );
    }

    const cast = createRelease<object, Salvo, Irene>({
        ...castSlot,
        id: "irene/s3-cast",
        applyWay: "ALL",
        prepare(battle, host) {
            const source = host.get(battle)!;
            const active = source.skill.activation;
            if (active?.lifecycle !== "ACTIVE") {
                return { state: battle, value: null };
            }

            const ground = candidates(battle, source)
                .filter(targeting.inLayers(["GROUND"]))
                .map(ref)
                .toArray();

            return {
                state: battle,
                value: {
                    hitType: "PHYSICAL",
                    data: { activation: ref(active), ground, shotHit: null },
                    timing: {
                        type: "FIXED",
                        durationTicks: 8 + 115,
                        triggers: [
                            { type: "RELEASE", offsetTicks: 4 },
                            { type: "OUTPUT", offsetTicks: 8 },
                            ...shots,
                        ],
                    },
                },
            };
        },
        output(battle, host, self, _action, index) {
            const { round } = self.state;
            const source = host.get(battle)!;
            if (index === 0) {
                return strike(battle, host, ref(self), round.data.ground, {
                    attackHit: roundHit(round),
                    family: "SKILL",
                    scale: skill.scale,
                    levitateTicks: skill.levitateTicks,
                    maxWeight: null,
                });
            }

            let attackHit = round.data.shotHit;
            if (attackHit === null) {
                battle = emitContentEvent(battle, skillStageStarted, {
                    activation: round.data.activation,
                    index: 1,
                });
                const hit = sampleHit(battle, source, "PHYSICAL");
                attackHit = hit.value;
                battle = actions.setExecutionState(hit.state, ref(self), {
                    ...self.state,
                    round: { ...round, data: { ...round.data, shotHit: attackHit } },
                });
            }

            const chosen = sample(
                battle,
                candidates(battle, source).filter(targeting.inLayers(["GROUND", "AIR"])),
                1,
            );
            const center = chosen.value[0];
            if (!center) {
                return chosen.state;
            }

            const created = projectiles.initialize<Shot, object, typeof definition>(chosen.state, {
                definition,
                side: source.side.value,
                position: center.position,
                state: { source: host, attackHit },
            });

            return projectiles.add(created.state, created.value);
        },
        onEnd: (battle, _host, self, _action, end) =>
            endActivation(battle, self.state.round.data.activation, end),
    });

    return {
        cast,
        skill: manualCast(skill, cast, {
            startup: null,
            onEnd: clearNormalCooldown,
            accepts: (battle, host) =>
                candidates(battle, host.get(battle)!).some(targeting.inLayers(["GROUND", "AIR"])),
        }),
    };
}
