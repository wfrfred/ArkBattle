import type { State } from "../../../../../../core/battle/index.js";
import { ref, type Ref } from "../../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../../core/common/vector.js";
import type { WorldPosition } from "../../../../../../core/geometry/coordinate.js";
import * as projectiles from "../../../../../../core/projectile/index.js";
import { secondsToTicks, perSecondToPerTick } from "../../../../../../core/tick.js";
import {
    pull,
    shiftable,
    type Pull,
} from "../../../../../../core/unit/capability/shifting/index.js";
import { canReceiveHp } from "../../../../../../core/unit/capability/vitality/index.js";
import * as projectileEvents from "../../../../../common/projectiles/event.js";
import * as tracking from "../../../../../common/projectiles/tracking.js";
import { strike, type Snapshot, type Target } from "../action.js";
import type { Parameters } from "../parameters.js";
import type { Astgenne } from "../unit.js";

interface Harpoon extends tracking.FlightState {
    readonly source: Ref<Astgenne>;
    readonly target: Ref<Target>;
    readonly point: WorldPosition;
    readonly snapshot: Snapshot;
    readonly link: { readonly until: number; readonly pull: Ref<Pull> } | null;
}

type Capabilities = projectiles.Slowable & projectiles.Eliminatable;

export function harpoon(skill: Extract<Parameters["skill"], { type: "S2" }>) {
    const definition: projectiles.Definition<Harpoon, Capabilities> &
        projectiles.Eliminatable["definition"] = {
        id: "projectile_chr_halo2_s2_link",
        eliminatable: true,
        target: tracking.target,
        onTick(battle, self) {
            const identity = ref(self);
            const { source, target, point, snapshot, link } = self.state;
            if (link) {
                const victim = target.get(battle);
                if (!victim || !link.pull.get(battle) || battle.tick >= link.until) {
                    return projectiles.remove(battle, identity, "EXPIRED");
                }
                if (Vec2.distanceSquared(victim.position, point) <= 0.05 ** 2) {
                    battle = pull.brake(battle, link.pull);

                    return projectiles.remove(battle, identity, "ARRIVED");
                }

                return projectiles.update(battle, identity, { position: victim.position });
            }

            const progress = tracking.advance(
                battle,
                self,
                perSecondToPerTick(1000),
                projectiles.resolveMoveScale(self),
                secondsToTicks(5),
            );
            if (progress.reason === "EXPIRED") {
                return projectiles.remove(battle, identity, "EXPIRED");
            }

            const state = {
                ...self.state,
                destination: progress.destination,
                elapsedTicks: progress.elapsedTicks,
            };
            battle = projectiles.update(battle, identity, { position: progress.position, state });

            if (!progress.reason) {
                return battle;
            }

            if (canReceiveHp(battle, target)) {
                battle = projectileEvents.impact(battle, self, target, progress.position);
            }

            battle = strike(
                battle,
                source,
                target,
                snapshot,
                skill.slowTicks,
                skill.linkScale,
                "NONE",
            );

            if (identity.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const victim = target.get(battle);
            if (
                victim?.lifecycle !== "ACTIVE" ||
                !shiftable.hasShiftable(victim) ||
                Vec2.distanceSquared(victim.position, point) <= 0.05 ** 2
            ) {
                return projectiles.remove(battle, identity, "ARRIVED");
            }

            const applied = pull.apply(battle, source, ref(victim), {
                scope: identity,
                point: { type: "FIXED", position: point },
                forceLevel: skill.force,
                nearStop: [pull.withinRadius(0.05)],
                brake: "ONCE",
            });
            battle = applied.state;

            if (identity.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            return applied.value
                ? projectiles.update(battle, identity, {
                      state: {
                          ...state,
                          link: { pull: applied.value, until: battle.tick + secondsToTicks(1) },
                      },
                  })
                : projectiles.remove(battle, identity, "ARRIVED");
        },
    };

    return (
        battle: State,
        source: Ref<Astgenne>,
        target: Ref<Target>,
        point: WorldPosition,
        snapshot: Snapshot,
    ) => {
        const owner = source.get(battle);
        const victim = target.get(battle);
        if (owner?.lifecycle !== "ACTIVE" || victim?.lifecycle !== "ACTIVE") {
            return battle;
        }

        const created = projectiles.initialize<Harpoon, Capabilities, typeof definition>(battle, {
            definition,
            move: { contributions: [] },
            side: owner.side.value,
            position: point,
            state: {
                source,
                target,
                point,
                snapshot,
                link: null,
                elapsedTicks: 0,
                destination: victim.position,
            },
        });

        return projectileEvents.launch(created.state, created.value, source);
    };
}
