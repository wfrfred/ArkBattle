import type { State } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { heal } from "../../../../../core/battle/resource/hp/healing/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../core/common/vector.js";
import * as effects from "../../../../../core/effect/index.js";
import { camouflageRestriction } from "../../../../../core/effects/visibility.js";
import * as projectiles from "../../../../../core/projectile/index.js";
import { perSecondToPerTick, secondsToTicks } from "../../../../../core/tick.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import { all, type Unit } from "../../../../../core/unit/index.js";
import * as projectileEvents from "../../../../common/projectiles/event.js";
import { initial, otherOperator, type Bard } from "../trait.js";
import type { Parameters } from "./parameters.js";

type Dust = Parameters["dust"];

type Orbit = {
    readonly count: number;
    readonly radius: number;
    readonly destination: number;
    readonly speed: number;
    readonly cooldown: number;
} & ({ readonly type: "NORMAL" | "S1" | "S3" } | { readonly type: "S2"; readonly scale: number });

interface Motion {
    readonly angle: number;
    readonly radius: number;
    readonly ready: number;
}

const mark: effects.Definition<object, Unit> = {
    id: "civilight-eterna/trait-up",
    group: {
        id: "civilight-eterna/trait-up",
        type: "UNIQUE",
        partition: (_battle, source) => source,
    },
    initialize: () => ({}),
};

export function enhanced(battle: State, host: Ref<Bard>, target: Ref<Unit>) {
    return effects
        .forHost(battle, target)
        .some(
            (effect) =>
                effect.definition === mark &&
                effect.source === host &&
                effect.lifecycle === "ACTIVE",
        );
}

function point(center: Vec2, angle: number, radius: number) {
    return Vec2.add(center, [radius * Math.cos(angle), radius * Math.sin(angle)]);
}

const collider = [{ type: "CIRCLE", offset: [0, 0], radius: 0.4 }] as const;
const key = "projectile_chr_cetsyr_talent";

function projectile(host: Ref<Bard>, dust: Dust, orbit: Orbit): projectiles.Definition<Motion> {
    const id = orbit.type === "NORMAL" ? key : key + "_" + orbit.type.toLowerCase();

    return {
        id,
        onTick(battle, self) {
            const source = host.get(battle);
            if (source?.lifecycle !== "ACTIVE") {
                return projectiles.remove(battle, ref(self), "SOURCE_UNAVAILABLE");
            }

            const angle = self.state.angle + perSecondToPerTick(orbit.speed);
            const radius =
                self.state.radius +
                Math.max(-0.01, Math.min(0.01, orbit.destination - self.state.radius));
            const position = point(source.position, angle, radius);
            const motion = { angle, radius, ready: self.state.ready };
            battle = projectiles.update(battle, ref(self), { position, state: motion });

            if (battle.tick < motion.ready || !isPresent(source)) {
                return battle;
            }

            const contacts = all(battle)
                .filter(targeting.inRange(position, collider))
                .filter(targeting.inLayers(["GROUND", "AIR"]));
            const ready = battle.tick + orbit.cooldown;
            if (orbit.type === "S2") {
                const target = contacts
                    .filter(targeting.inCategories(["DEFAULT"]))
                    .find(
                        targeting.damage(
                            source,
                            (restriction) => restriction === camouflageRestriction,
                        )(battle),
                    );
                if (!target) {
                    return battle;
                }

                battle = projectiles.update(battle, ref(self), { state: { angle, radius, ready } });

                battle = projectileEvents.impact(battle, self, ref(target), position);

                return damage.deal(
                    battle,
                    damage.createRequest({
                        source: host,
                        target: ref(target),
                        attackHit: null,
                        applyWay: "RANGED",
                        parameters: {
                            type: "TRUE",
                            attack: {
                                power: resolveAttack(battle, source),
                                multiplier: orbit.scale,
                            },
                        },
                    }),
                ).state;
            }
            for (const contact of contacts) {
                const current = host.get(battle);
                if (
                    current?.lifecycle !== "ACTIVE" ||
                    ref(self).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }

                const target = ref(contact).get(battle);
                if (
                    !target ||
                    !otherOperator(battle, current, target) ||
                    enhanced(battle, host, ref(target))
                ) {
                    continue;
                }
                if (orbit.type !== "S3") {
                    battle = projectiles.update(battle, ref(self), {
                        state: { angle, radius, ready },
                    });
                }

                battle = projectileEvents.impact(battle, self, ref(target), position);
                const applied = effects.install(battle, ref(target), mark, {
                    ...initial(host, []),
                    expiration: effects.duration(dust.durationTicks),
                });
                battle = applied.state;

                const healer = host.get(battle);
                const ally = ref(target).get(battle);
                if (
                    dust.heal !== null &&
                    applied.value?.get(battle)?.lifecycle === "ACTIVE" &&
                    healer?.lifecycle === "ACTIVE" &&
                    ally &&
                    targeting.healing(healer)(battle)(ally)
                ) {
                    battle = heal(battle, {
                        source: host,
                        target: ref(ally),
                        parameters: {
                            power: resolveAttack(battle, healer),
                            multiplier: dust.heal,
                        },
                    }).state;
                }

                if (orbit.type !== "S3") {
                    break;
                }
            }

            return battle;
        },
    };
}

const orbitId = "civilight-eterna/orbit";

interface Swarm {
    readonly particles: readonly Ref<projectiles.Projectile>[];
}

export function launch(battle: State, host: Ref<Bard>, dust: Dust, orbit: Orbit) {
    if (host.get(battle)?.lifecycle !== "ACTIVE") {
        return battle;
    }

    battle = effects.removeMatching(battle, host, (e) => e.definition.id === orbitId, "REPLACED");
    const definition = projectile(host, dust, orbit);
    const swarm: effects.Definition<Swarm, Bard> = {
        id: orbitId,
        group: null,
        initialize: () => ({ particles: [] }),
        onEnable(state, self) {
            const center = host.get(state)!.position;
            const particles: Ref<projectiles.Projectile>[] = [];

            for (let i = 0; i < orbit.count; i++) {
                const angle = (i * 2 * Math.PI) / orbit.count;
                const particle = projectiles.initialize(state, {
                    definition,
                    position: point(center, angle, orbit.radius),
                    side: "ALLY",
                    state: { angle, radius: orbit.radius, ready: state.tick },
                });
                state = projectileEvents.launch(particle.state, particle.value, host);
                particles.push(ref(particle.value));
            }

            return effects.setState(state, ref(self), { particles });
        },
        onDisable(state, self) {
            for (const particle of self.state.particles) {
                if (particle.get(state)?.lifecycle === "ACTIVE") {
                    state = projectiles.remove(state, particle, "EXPLICIT");
                }
            }

            return state;
        },
    };

    return effects.install(battle, host, swarm, initial(host, [])).state;
}

export function ordinary(dust: Dust): Orbit {
    return {
        type: "NORMAL",
        count: dust.count,
        radius: dust.radius,
        destination: dust.radius,
        speed: dust.speed,
        cooldown: dust.cooldown,
    };
}

export function offensive(skill: Extract<Parameters["skill"], { type: "S2" }>): Orbit {
    return {
        type: "S2",
        count: skill.count,
        radius: 1,
        destination: skill.radius,
        speed: skill.speed,
        cooldown: secondsToTicks(2),
        scale: skill.scale,
    };
}
