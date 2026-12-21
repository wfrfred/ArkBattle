import type { State } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import type { WorldPosition } from "../../../../../core/geometry/coordinate.js";
import * as projectiles from "../../../../../core/projectile/index.js";
import { all, update, type Unit } from "../../../../../core/unit/index.js";
import * as locomotion from "../../../../../core/unit/capability/locomotion/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { pull, shiftable, type Pull } from "../../../../../core/unit/capability/shifting/index.js";
import type { ActivationRef } from "../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import type { GroundArea } from "../../../../common/projectiles/area.js";
import * as traction from "../traction.js";
import type { S3 } from "./parameters.js";
import type { Gladiia } from "./unit.js";

export interface Vortex {
    readonly source: Ref<Gladiia>;
    readonly activation: ActivationRef;
    readonly attackHit: damage.AttackHit;
    readonly nextTick: number;
    readonly groundArea: GroundArea;
}

export function around(battle: State, source: Gladiia, center: WorldPosition, radius: number) {
    return all(battle)
        .filter(targeting.damage(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(targeting.inRange(center, [{ type: "CIRCLE", offset: [0, 0], radius }]))
        .map(ref)
        .toArray();
}

export function createVortex(skill: S3, module: traction.Module): projectiles.Definition<Vortex> {
    const slow: effects.Definition<object, Unit & locomotion.Locomotion> = {
        id: "gladiia/slow",
        group: { type: "UNIQUE", id: "gladiia/slow", partition: (_battle, source) => source },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                locomotion.setSpeedContribution({
                    id: `@effect/${self.id}/slow`,
                    group: null,
                    value: [modifier({ multiplier: skill.slow })],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                locomotion.removeSpeedContribution(`@effect/${self.id}/slow`),
            ),
    };

    // The seventh pull outlives the last damaging pulse and the field itself.
    const draw: effects.Definition<object, Pull> = {
        id: "gladiia/draw",
        group: null,
        initialize: () => ({}),
        onEnd(battle, self) {
            const link = self.ref.host;

            return traction.stop(pull.brake(battle, link), link, module);
        },
    };

    function pulse(battle: State, self: projectiles.Projectile<Vortex>) {
        const identity = ref(self);
        const { source, activation, attackHit, groundArea } = self.state;
        const last = battle.tick >= groundArea.startsAtTick + skill.vortexTicks;
        battle = projectiles.update(battle, identity, {
            state: { ...self.state, nextTick: battle.tick + skill.intervalTicks },
        });
        const targets = around(battle, source.get(battle)!, self.position, 1.5);

        for (const target of targets) {
            if (
                identity.get(battle)?.lifecycle !== "ACTIVE" ||
                activation.get(battle)?.lifecycle !== "ACTIVE"
            ) {
                return battle;
            }

            const victim = target.get(battle);
            if (!victim || !canReceiveHp(battle, target)) {
                continue;
            }
            if (!last) {
                if (locomotion.hasLocomotion(victim)) {
                    battle = effects.install(battle, ref(victim), slow, {
                        source,
                        scopes: [identity],
                        expiration: { type: "DEADLINE", tick: battle.tick + skill.intervalTicks },
                        enabled: true,
                        durable: false,
                        resistable: false,
                    }).state;
                }

                if (
                    identity.get(battle)?.lifecycle !== "ACTIVE" ||
                    activation.get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    return battle;
                }

                const hit = damage.deal(
                    battle,
                    damage.createRequest({
                        source,
                        target,
                        attackHit,
                        applyWay: "RANGED",
                        parameters: {
                            type: "ARTS",
                            attack: {
                                power: resolveAttack(battle, source.get(battle)!),
                                multiplier: skill.scale,
                            },
                        },
                    }),
                );
                battle = hit.state;

                if (hit.value.type !== "APPLIED") {
                    continue;
                }
            }

            const current = target.get(battle);
            if (
                !current ||
                !shiftable.hasShiftable(current) ||
                !targeting.inLayers(["GROUND"])(current) ||
                identity.get(battle)?.lifecycle !== "ACTIVE"
            ) {
                continue;
            }

            const linked = traction.apply(battle, source, target, module, {
                scope: activation,
                point: { type: "FIXED", position: self.position },
                forceLevel: skill.force,
                brake: "WHILE_NEAR",
                nearStop: [pull.withinRadius(0.05)],
            });
            battle = linked.state;
            const link = linked.value;
            if (link) {
                const timer = effects.install(battle, link, draw, {
                    source,
                    scopes: [],
                    expiration: { type: "DEADLINE", tick: battle.tick + 15 },
                    enabled: true,
                    durable: false,
                    resistable: false,
                });
                battle = timer.value ? timer.state : traction.stop(timer.state, link, module);
            }
        }

        return last ? projectiles.remove(battle, identity, "EXPIRED") : battle;
    }

    return {
        id: "projectile_chr_glady_s3_2",
        onEnter: pulse,
        onTick(battle, self) {
            if (self.state.activation.get(battle)?.lifecycle !== "ACTIVE") {
                return projectiles.remove(battle, ref(self), "SOURCE_UNAVAILABLE");
            }

            return battle.tick >= self.state.nextTick ? pulse(battle, self) : battle;
        },
    };
}
