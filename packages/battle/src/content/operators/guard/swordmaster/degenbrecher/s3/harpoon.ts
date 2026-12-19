import type { State } from "../../../../../../core/battle/index.js";
import { search } from "../../../../../../core/battle/blocking/index.js";
import * as damage from "../../../../../../core/battle/resource/hp/damage/index.js";
import { ref, type Ref } from "../../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../../core/common/vector.js";
import { Direction } from "../../../../../../core/geometry/direction.js";
import * as projectiles from "../../../../../../core/projectile/index.js";
import { TICKS_PER_SECOND } from "../../../../../../core/tick.js";
import type { Unit } from "../../../../../../core/unit/index.js";
import { blocker } from "../../../../../../core/unit/capability/blocking/index.js";
import { resolveAttack } from "../../../../../../core/unit/capability/offense/index.js";
import {
    pull,
    shiftable,
    type Pull,
} from "../../../../../../core/unit/capability/shifting/index.js";
import type { Vitality } from "../../../../../../core/unit/capability/vitality/index.js";
import { impact } from "../../../../../common/projectiles/event.js";
import type { Degenbrecher } from "../unit.js";
import { skillRequest } from "../../module.js";

interface Harpoon {
    readonly source: Ref<Degenbrecher>;
    readonly target: Ref<Unit & Vitality>;
    readonly attackHit: damage.AttackHit;
    readonly link: {
        readonly pull: Ref<Pull>;
        readonly until: number;
        readonly point: Vec2;
    } | null;
}

function near(source: Degenbrecher, target: Unit, point: Vec2) {
    return (
        Vec2.distanceSquared(target.position, point) <= 0.05 ** 2 ||
        Vec2.distanceSquared(target.position, source.position) <=
            blocker.resolveRadius(source.blocker) ** 2 - 0.05
    );
}

export function createHarpoon(id: string, force: number, scale: number) {
    const definition: projectiles.Definition<Harpoon> = {
        id,
        onEnter(battle, self) {
            const identity = ref(self);
            const { source, target, attackHit } = self.state;
            battle = impact(battle, self, target);
            // Even the pull-only projectile enters the physical formula and reception pipeline.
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
                                power: resolveAttack(battle, source.get(battle)!),
                                multiplier: scale,
                            },
                        },
                    },
                    "SKILL",
                ),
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
                Vec2.scale(
                    Direction.vector(owner.occupancy.direction ?? owner.facing.direction),
                    0.5,
                ),
            );
            if (near(owner, victim, point)) {
                return projectiles.remove(battle, identity, "ARRIVED");
            }

            const weak = force - shiftable.resolveMassLevel(battle, victim) <= -2;
            const until = battle.tick + TICKS_PER_SECOND * (weak ? 0.5 : 1);
            const linked = pull.apply(battle, source, ref(victim), {
                scope: identity,
                point: { type: "FIXED", position: point },
                forceLevel: force,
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

            return projectiles.update(battle, identity, {
                state: { ...self.state, link: { pull: linked.value, point, until } },
            });
        },
        onEnd: (battle, self) => search(battle, self.state.source),
        onTick(battle, self) {
            const { source, target, link } = self.state;
            const owner = source.get(battle);
            const victim = target.get(battle);
            if (owner?.lifecycle !== "ACTIVE") {
                return projectiles.remove(battle, ref(self), "SOURCE_UNAVAILABLE");
            }
            if (
                victim?.lifecycle !== "ACTIVE" ||
                !link?.pull.get(battle) ||
                battle.tick >= link.until
            ) {
                return projectiles.remove(battle, ref(self), "EXPIRED");
            }
            if (near(owner, victim, link.point)) {
                battle = pull.brake(battle, link.pull);

                return projectiles.remove(battle, ref(self), "ARRIVED");
            }

            return projectiles.update(battle, ref(self), { position: victim.position });
        },
    };

    return (
        battle: State,
        source: Ref<Degenbrecher>,
        target: Ref<Unit & Vitality>,
        attackHit: damage.AttackHit,
    ) => {
        const created = projectiles.initialize<Harpoon, object, typeof definition>(battle, {
            definition,
            side: source.get(battle)!.side.value,
            position: target.get(battle)!.position,
            state: { source, target, attackHit, link: null },
        });

        return projectiles.add(created.state, created.value);
    };
}
