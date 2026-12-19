import type { State as BattleState } from "../../../../../../core/battle/index.js";
import * as damage from "../../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../../core/battle/targeting/index.js";
import { sort } from "../../../../../../core/common/collection/order.js";
import type { Ref } from "../../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../../core/common/vector.js";
import * as effects from "../../../../../../core/effect/index.js";
import { fragile } from "../../../../../../core/effects/damage.js";
import { camouflageRestriction } from "../../../../../../core/effects/visibility.js";
import { Direction } from "../../../../../../core/geometry/direction.js";
import { sweep } from "../../../../../../core/geometry/intersection.js";
import * as projectiles from "../../../../../../core/projectile/index.js";
import { perSecondToPerTick, secondsToTicks } from "../../../../../../core/tick.js";
import { hasHitbox } from "../../../../../../core/unit/capability/hitbox/capability.js";
import type { Occupancy } from "../../../../../../core/unit/capability/occupancy/index.js";
import { resolveAttack } from "../../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../../../core/unit/index.js";
import * as projectileEvents from "../../../../../common/projectiles/event.js";
import type { Parameters } from "../parameters.js";
import type { SilverAsh } from "../unit.js";

interface Flight {
    readonly source: SilverAsh;
    readonly power: number;
    readonly attackHit: damage.AttackHit | null;
    readonly direction: Vec2;
    readonly elapsed: number;
    readonly hit: readonly Ref<Unit>[];
}

const shape = { type: "CIRCLE", offset: [0, 0], radius: 0.8 } as const;
const speed = perSecondToPerTick(10);
const lifetime = secondsToTicks(0.3);

export function launcher(skill: Extract<Parameters["skill"], { type: "S3" }>, id: string) {
    const weakness = fragile("GENERAL", skill.fragile);
    const definition: projectiles.Definition<Flight, projectiles.Slowable> & {
        eliminatable: true;
    } = {
        id,
        eliminatable: true,
        onTick(battle, self) {
            const identity = projectiles.ref(self);
            const { source, direction, attackHit, hit } = self.state;
            const delta = Math.min(
                lifetime - self.state.elapsed,
                projectiles.resolveMoveScale(self),
            );
            const elapsed = self.state.elapsed + delta;
            const position = Vec2.add(self.position, Vec2.scale(direction, speed * delta));
            const candidates = all(battle)
                .filter(
                    targeting.damage(
                        ref(source).get(battle) ?? source,
                        (r) => r === camouflageRestriction,
                    )(battle),
                )
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(hasHitbox)
                .filter((unit) => !hit.includes(ref(unit)))
                .flatMap((unit) => {
                    const distance = sweep(
                        shape,
                        self.position,
                        position,
                        unit.definition.hitbox.shape,
                        unit.position,
                    );

                    return distance === null ? [] : [{ target: ref(unit), distance }];
                });
            const contacts = sort(candidates, (a, b) => a.distance - b.distance);
            battle = projectiles.update(battle, identity, {
                position,
                state: { ...self.state, elapsed, hit: [...hit, ...contacts.map((c) => c.target)] },
            });

            for (const { target, distance } of contacts) {
                if (identity.get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }
                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                battle = projectileEvents.impact(
                    battle,
                    self,
                    target,
                    Vec2.lerp(self.position, position, distance),
                );
                const current = ref(source).get(battle);
                const request = damage.createRequest({
                    source: current ? ref(current) : null,
                    target,
                    attackHit,
                    applyWay: "MELEE",
                    parameters: {
                        type: "PHYSICAL",
                        attack: {
                            power: current ? resolveAttack(battle, current) : self.state.power,
                            multiplier: skill.scale,
                        },
                    },
                });
                const prepared = damage.output(damage.formula(battle, request, request.source));
                battle = prepared.state;

                if (prepared.value !== undefined && canReceiveHp(battle, target)) {
                    battle = effects.install(battle, target, weakness, {
                        source: request.source,
                        scopes: [],
                        enabled: true,
                        resistable: false,
                        durable: false,
                        expiration: effects.duration(skill.fragileTicks),
                    }).state;
                }

                battle = damage.apply({ ...prepared, state: battle }).state;
            }

            return elapsed >= lifetime && identity.get(battle)?.lifecycle === "ACTIVE"
                ? projectiles.remove(battle, identity, "EXPIRED")
                : battle;
        },
    };

    return (
        battle: BattleState,
        source: SilverAsh,
        origin: Unit & Occupancy,
        attackHit: damage.AttackHit | null,
    ) => {
        const direction = origin.occupancy.direction;
        if (direction === null) {
            return battle;
        }

        const flight = projectiles.initialize(battle, {
            definition,
            side: source.side.value,
            position: origin.position,
            move: { contributions: [] },
            state: {
                source,
                power: resolveAttack(battle, source),
                attackHit,
                direction: Direction.vector(direction),
                elapsed: 0,
                hit: [],
            },
        });

        return projectileEvents.launch(flight.state, flight.value, ref(origin));
    };
}
