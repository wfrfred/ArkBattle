import type { State } from "../../../../../../core/battle/index.js";
import * as rng from "../../../../../../core/battle/rng.js";
import { distance } from "../../../../../../core/battle/targeting/index.js";
import { chain, topK } from "../../../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../../core/common/vector.js";
import { Direction } from "../../../../../../core/geometry/direction.js";
import * as projectiles from "../../../../../../core/projectile/index.js";
import { perSecondToPerTick } from "../../../../../../core/tick.js";
import type { Action } from "../../../../../../core/unit/capability/action/index.js";
import {
    setActivationState,
    type Activation,
} from "../../../../../../core/unit/capability/skill/index.js";
import type { Unit } from "../../../../../../core/unit/index.js";
import * as projectileEvent from "../../../../../common/projectiles/event.js";
import { createLocks } from "../../remote.js";
import { candidates, droneHit, eligible, frighten, type Slots } from "../attack.js";
import type { Parameters } from "../parameters.js";
import { extraSlot, stacks } from "../talent.js";
import type { Lappland } from "../unit.js";

export type Skill = Extract<Parameters["skill"], { type: "S3" }>;

type Flight =
    | { readonly type: "SCATTER"; readonly until: number; readonly speed: number }
    | { readonly type: "ORBIT" }
    | {
          readonly type: "CHASE";
          readonly target: Ref<Unit>;
          readonly speed: number;
          readonly velocity: Vec2;
      }
    | { readonly type: "ATTACHED"; readonly target: Ref<Unit> };

interface Wolf {
    readonly host: Ref<Lappland>;
    readonly action: Ref<Action<Slots>>;
    readonly activation: Ref<Activation>;
    readonly slot: number;
    readonly angle: number;
    readonly flight: Flight;
}

export interface Pack {
    readonly wolves: readonly Ref<projectiles.Projectile<Wolf>>[];
}

function vector(angle: number): Vec2 {
    return [Math.cos(angle), Math.sin(angle)];
}

export function createPack(parameters: Parameters, skill: Skill) {
    const ids = Array.from(
        { length: skill.slots + 1 },
        (_, slot) => `projectile_chr_whitw2_funnel_s3_${slot + 1}`,
    );
    const { initialize, acquire } = createLocks<Lappland>(
        (battle, host) => stacks(battle, host, parameters),
        ids.map((id) => id + "_attach"),
        droneHit(parameters),
        eligible,
    );

    function move(battle: State, self: projectiles.Projectile<Wolf>) {
        const { host, action, activation, slot, angle, flight } = self.state;
        const unit = host.get(battle);
        if (unit?.lifecycle !== "ACTIVE" || activation.get(battle)?.lifecycle !== "ACTIVE") {
            return projectiles.remove(battle, ref(self), "SOURCE_UNAVAILABLE");
        }
        function advance(position: Vec2, heading: number, next: Flight) {
            return projectiles.update(battle, ref(self), {
                position,
                state: { ...self.state, angle: heading, flight: next },
            });
        }

        let position = self.position;
        if (flight.type === "SCATTER" && battle.tick <= flight.until) {
            const speed = Math.min(2, flight.speed + perSecondToPerTick(1.9));

            return advance(
                Vec2.add(position, Vec2.scale(vector(angle), perSecondToPerTick(speed))),
                angle,
                { ...flight, speed },
            );
        }
        if (flight.type === "ATTACHED") {
            const victim = eligible(battle, unit, flight.target);
            if (victim) {
                return projectiles.update(battle, ref(self), { position: victim.position });
            }

            const x = rng.next(battle);
            const y = rng.next(x.state);
            battle = y.state;
            position = Vec2.add(flight.target.get(battle)?.position ?? position, [
                (x.value - 0.5) * 1.5,
                (y.value - 0.5) * 1.5,
            ]);
        }

        const previous =
            flight.type === "CHASE" ? eligible(battle, unit, flight.target) : undefined;
        const target =
            previous ??
            topK(
                candidates(battle, unit),
                1,
                chain(distance(position), distance(unit.position)),
            )[0];
        if (!target) {
            const heading = angle + perSecondToPerTick(skill.orbitSpeed) / skill.radius;
            const center = Vec2.add(
                position,
                Vec2.scale(vector(angle + Math.PI / 2), skill.radius),
            );

            return advance(
                Vec2.sub(center, Vec2.scale(vector(heading + Math.PI / 2), skill.radius)),
                heading,
                { type: "ORBIT" },
            );
        }

        const speed =
            flight.type === "CHASE" && previous
                ? Math.min(4, flight.speed + perSecondToPerTick(1))
                : 2;
        const delta = Vec2.sub(target.position, position);
        const step = perSecondToPerTick(speed);
        const victim = ref(target);
        const distanceToTarget = Vec2.length(delta);
        if (distanceToTarget > step) {
            // Preserve the reduction in speed during a turn so close targets cannot become stable orbits.
            const incoming =
                flight.type === "CHASE" && previous
                    ? flight.velocity
                    : Vec2.scale(vector(angle), speed);
            const velocity = Vec2.lerp(
                incoming,
                Vec2.scale(delta, speed / distanceToTarget),
                perSecondToPerTick(skill.turnSpeed),
            );
            const heading = Math.atan2(velocity[1], velocity[0]);

            return advance(
                Vec2.add(position, Vec2.scale(velocity, perSecondToPerTick(1))),
                heading,
                { type: "CHASE", target: victim, speed, velocity },
            );
        }

        battle = advance(target.position, angle, { type: "ATTACHED", target: victim });
        battle = projectileEvent.impact(battle, self, victim, target.position);
        battle = frighten(battle, host, victim, skill.fearTicks, 1);

        return ref(self).get(battle)?.lifecycle === "ACTIVE"
            ? acquire(battle, host, action, activation, slot, (state) => ({ state, value: victim }))
            : battle;
    }

    const definitions = ids.map((id) => ({
        id,
        target(_battle: State, self: projectiles.Projectile<Wolf>) {
            const { flight } = self.state;

            return flight.type === "CHASE" || flight.type === "ATTACHED" ? flight.target : null;
        },
        onTick: move,
    }));

    function disperse(
        battle: State,
        unit: Lappland,
        action: Ref<Action<Slots>>,
        self: Activation<Pack>,
    ) {
        const host = ref(unit);
        const count = skill.slots + extraSlot(battle, host, parameters);
        if (self.state.wolves.length >= count) {
            return battle;
        }

        const forward = Direction.vector(unit.occupancy.direction!);
        const wolves = [...self.state.wolves];

        for (let slot = wolves.length; slot < count; slot++) {
            const definition = definitions[slot]!;
            const angle = Math.atan2(forward[1], forward[0]) + (2 * Math.PI * slot) / count;
            const created = projectiles.initialize<Wolf, object, typeof definition>(battle, {
                definition,
                side: unit.side.value,
                position: Vec2.add(unit.position, Vec2.scale(vector(angle), 0.5)),
                state: {
                    host,
                    action,
                    activation: ref(self),
                    slot,
                    angle,
                    flight: {
                        type: "SCATTER",
                        until: battle.tick + skill.scatterTicks,
                        speed: 0.1,
                    },
                },
            });
            wolves.push(ref(created.value));
            battle = projectileEvent.launch(created.state, created.value, host);
        }

        return setActivationState(battle, ref(self), { wolves });
    }

    return { initialize, disperse };
}
