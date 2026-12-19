import type { State } from "../../../../../../core/battle/index.js";
import { search } from "../../../../../../core/battle/blocking/index.js";
import * as damage from "../../../../../../core/battle/resource/hp/damage/index.js";
import { ref, type Ref } from "../../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../../core/common/vector.js";
import { Direction } from "../../../../../../core/geometry/direction.js";
import * as projectiles from "../../../../../../core/projectile/index.js";
import { perSecondToPerTick, secondsToTicks } from "../../../../../../core/tick.js";
import type { Unit } from "../../../../../../core/unit/index.js";
import { blocker } from "../../../../../../core/unit/capability/blocking/index.js";
import { resolveAttack } from "../../../../../../core/unit/capability/offense/index.js";
import {
    pull,
    shiftable,
    type Pull,
} from "../../../../../../core/unit/capability/shifting/index.js";
import {
    canReceiveHp,
    type Vitality,
} from "../../../../../../core/unit/capability/vitality/index.js";
import * as projectileEvents from "../../../../../common/projectiles/event.js";
import * as tracking from "../../../../../common/projectiles/tracking.js";
import type { S1 } from "../parameters.js";
import type { Ulpianus } from "../unit.js";
import type { Execution } from "./index.js";

interface Net extends tracking.FlightState {
    readonly source: Ref<Ulpianus>;
    readonly target: Ref<Unit & Vitality>;
    readonly execution: Ref<Execution>;
    readonly attackHit: damage.AttackHit;
    readonly link: {
        readonly pull: Ref<Pull>;
        readonly until: number;
        readonly point: Vec2;
    } | null;
}

function near(source: Ulpianus, target: Unit, point: Vec2) {
    return (
        Vec2.distanceSquared(target.position, point) <= 0.05 ** 2 ||
        Vec2.distanceSquared(target.position, source.position) <=
            blocker.resolveRadius(source.blocker) ** 2 - 0.05
    );
}

function hit(battle: State, self: projectiles.Projectile<Net>, skill: S1) {
    const identity = ref(self);
    const { source, target, attackHit } = self.state;
    battle = projectileEvents.impact(battle, self, target);
    battle = damage.deal(
        battle,
        damage.createRequest({
            source,
            target,
            attackHit,
            applyWay: "RANGED",
            parameters: {
                type: "PHYSICAL",
                attack: {
                    power: resolveAttack(battle, source.get(battle)!),
                    multiplier: skill.scale,
                },
            },
        }),
    ).state;

    if (identity.get(battle)?.lifecycle !== "ACTIVE") {
        return battle;
    }

    const owner = source.get(battle);
    const victim = target.get(battle);
    if (
        owner?.lifecycle !== "ACTIVE" ||
        victim?.lifecycle !== "ACTIVE" ||
        !shiftable.hasShiftable(victim)
    ) {
        return projectiles.remove(battle, identity, "ARRIVED");
    }

    const point = Vec2.add(
        owner.position,
        Vec2.scale(Direction.vector(owner.occupancy.direction ?? owner.facing.direction), 0.5),
    );
    if (near(owner, victim, point)) {
        return projectiles.remove(battle, identity, "ARRIVED");
    }

    const weak = skill.force - shiftable.resolveMassLevel(battle, victim) <= -2;
    const linked = pull.apply(battle, source, ref(victim), {
        scope: identity,
        point: { type: "FIXED", position: point },
        forceLevel: skill.force,
        brake: "ONCE",
        nearStop: [
            (battle) => {
                const current = source.get(battle);
                const unit = target.get(battle);

                return !!current && !!unit && near(current, unit, point);
            },
        ],
    });
    battle = linked.state;

    if (identity.get(battle)?.lifecycle !== "ACTIVE") {
        return battle;
    }
    if (!linked.value) {
        return projectiles.remove(battle, identity, "ARRIVED");
    }

    const link = {
        pull: linked.value,
        until: battle.tick + secondsToTicks(weak ? 0.65 : 1.3),
        point,
    };

    return projectiles.update(battle, identity, { state: { ...self.state, link } });
}

type Capabilities = projectiles.Slowable & projectiles.Eliminatable;

type Definition = projectiles.Definition<Net, Capabilities> &
    projectiles.Eliminatable["definition"];

export function createNet(skill: S1, onStop: (battle: State, execution: Ref<Execution>) => State) {
    const definition: Definition = {
        id: "projectile_chr_ulpia_s1",
        eliminatable: true,
        target: tracking.target,
        onTick(battle, self) {
            const identity = ref(self);
            const { source, target, link } = self.state;
            const owner = source.get(battle);
            if (owner?.lifecycle !== "ACTIVE") {
                return projectiles.remove(battle, identity, "SOURCE_UNAVAILABLE");
            }
            if (!canReceiveHp(battle, target)) {
                return projectiles.remove(battle, identity, "EXPLICIT");
            }
            if (link) {
                const victim = target.get(battle)!;
                if (!link.pull.get(battle) || battle.tick >= link.until) {
                    return projectiles.remove(battle, identity, "EXPIRED");
                }
                if (near(owner, victim, link.point)) {
                    battle = pull.brake(battle, link.pull);

                    return projectiles.remove(battle, identity, "ARRIVED");
                }

                return projectiles.update(battle, identity, { position: victim.position });
            }

            const moved = tracking.advance(
                battle,
                self,
                perSecondToPerTick(10),
                projectiles.resolveMoveScale(self),
                secondsToTicks(1.3),
            );
            battle = projectiles.update(battle, identity, {
                position: moved.position,
                state: {
                    ...self.state,
                    destination: moved.destination,
                    elapsedTicks: moved.elapsedTicks,
                },
            });

            if (moved.reason === "EXPIRED") {
                return projectiles.remove(battle, identity, "EXPIRED");
            }

            return moved.reason === "ARRIVED" ? hit(battle, identity.get(battle)!, skill) : battle;
        },
        onEnd(battle, self) {
            battle = onStop(battle, self.state.execution);

            return search(battle, self.state.source);
        },
    };

    return (
        battle: State,
        source: Ref<Ulpianus>,
        target: Ref<Unit & Vitality>,
        execution: Ref<Execution>,
        attackHit: damage.AttackHit,
    ) => {
        const owner = source.get(battle)!;
        const created = projectiles.initialize<Net, Capabilities, Definition>(battle, {
            definition,
            side: owner.side.value,
            move: { contributions: [] },
            position: owner.position,
            state: {
                source,
                target,
                execution,
                attackHit,
                destination: target.get(battle)!.position,
                elapsedTicks: 0,
                link: null,
            },
        });

        return {
            state: projectileEvents.launch(created.state, created.value, source),
            value: ref(created.value),
        };
    };
}
