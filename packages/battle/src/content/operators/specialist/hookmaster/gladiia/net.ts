import type { State } from "../../../../../core/battle/index.js";
import { search } from "../../../../../core/battle/blocking/index.js";
import { inLayers } from "../../../../../core/battle/targeting/index.js";
import * as rng from "../../../../../core/battle/rng.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../core/common/vector.js";
import { impact } from "../../../../common/projectiles/event.js";
import * as projectiles from "../../../../../core/projectile/index.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import type { Unit } from "../../../../../core/unit/index.js";
import { pull, shiftable, type Pull } from "../../../../../core/unit/capability/shifting/index.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import * as traction from "../traction.js";
import * as volley from "../volley.js";
import type { Gladiia } from "./unit.js";
import { around } from "./vortex.js";

interface Net {
    readonly source: Ref<Gladiia>;
    readonly target: Ref<Unit & Vitality>;
    readonly execution: Ref<volley.Execution>;
    readonly force: number;
    readonly weak: boolean;
    readonly point: Vec2;
    readonly stage: "GATHER" | "RETURN";
    readonly until: number;
    readonly link: Ref<Pull> | null;
}

function scatter(battle: State, center: Vec2) {
    const angle = rng.next(battle);
    const radius = rng.next(angle.state);
    const radians = angle.value * 2 * Math.PI;

    return {
        state: radius.state,
        value: Vec2.add(
            center,
            Vec2.scale([Math.cos(radians), Math.sin(radians)], 0.3 * Math.sqrt(radius.value)),
        ),
    };
}

export function createNet(forceLevel: number, module: traction.Module) {
    function attach(battle: State, self: projectiles.Projectile<Net>) {
        const identity = ref(self);
        const { source, target, force, stage, point } = self.state;
        const linked = traction.apply(battle, source, target, module, {
            scope: identity,
            point: { type: "FIXED", position: point },
            forceLevel: force,
            brake: "ONCE",
            nearStop: [
                stage === "GATHER"
                    ? pull.withinRadius(0.05)
                    : traction.nearSource(source, target, point),
            ],
        });
        battle = linked.state;

        if (identity.get(battle)?.lifecycle !== "ACTIVE") {
            return battle;
        }

        return linked.value
            ? projectiles.update(battle, identity, { state: { ...self.state, link: linked.value } })
            : projectiles.remove(battle, identity, "ARRIVED");
    }

    const definition: projectiles.Definition<Net> = {
        id: "projectile_chr_glady_s3_3",
        onEnter(battle, self) {
            battle = impact(battle, self, self.state.target);

            return attach(battle, self);
        },
        onTick(battle, self) {
            const identity = ref(self);
            const { source, target, point, stage, until, link, weak } = self.state;
            const owner = source.get(battle);
            if (owner?.lifecycle !== "ACTIVE") {
                return projectiles.remove(battle, identity, "SOURCE_UNAVAILABLE");
            }
            if (!canReceiveHp(battle, target) || !link?.get(battle)) {
                return projectiles.remove(battle, identity, "EXPLICIT");
            }

            const victim = target.get(battle)!;
            if (stage === "RETURN" && traction.near(owner, victim, point)) {
                return projectiles.remove(pull.brake(battle, link), identity, "ARRIVED");
            }

            if (battle.tick < until) {
                return projectiles.update(battle, identity, { position: victim.position });
            }
            if (stage === "RETURN") {
                return projectiles.remove(battle, identity, "EXPIRED");
            }

            battle = projectiles.update(battle, identity, { state: { ...self.state, link: null } });
            battle = traction.stop(battle, link, module);

            if (identity.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const current = source.get(battle);
            if (current?.lifecycle !== "ACTIVE" || !canReceiveHp(battle, target)) {
                return projectiles.remove(battle, identity, "EXPLICIT");
            }

            battle = projectiles.update(battle, identity, {
                state: {
                    ...self.state,
                    link: null,
                    stage: "RETURN",
                    point: traction.front(current),
                    until: battle.tick + secondsToTicks(weak ? 0.5 : 1),
                },
            });

            return attach(battle, identity.get(battle)!);
        },
        onEnd(battle, self) {
            const { link, execution, source } = self.state;
            if (link) {
                battle = traction.stop(battle, link, module);
            }

            return volley.recover(search(battle, source), execution, 35);
        },
    };

    return (
        battle: State,
        source: Ref<Gladiia>,
        execution: Ref<volley.Execution>,
        center: Vec2,
    ) => {
        const targets = around(battle, source.get(battle)!, center, 1);

        for (const target of targets) {
            const owner = source.get(battle);
            if (execution.get(battle)?.lifecycle !== "ACTIVE" || owner?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const victim = target.get(battle);
            if (
                !victim ||
                !shiftable.hasShiftable(victim) ||
                !inLayers(["GROUND"])(victim) ||
                !canReceiveHp(battle, target)
            ) {
                continue;
            }

            const force = traction.forceOnHit(module, forceLevel, owner, victim);
            const weak = force - shiftable.resolveMassLevel(battle, victim) <= -2;
            const point = scatter(battle, center);
            const created = projectiles.initialize<Net, object, typeof definition>(point.state, {
                definition,
                side: owner.side.value,
                position: victim.position,
                state: {
                    source,
                    target,
                    execution,
                    force,
                    weak,
                    point: point.value,
                    stage: "GATHER",
                    until: battle.tick + secondsToTicks(weak ? 0.15 : 0.3),
                    link: null,
                },
            });
            battle = volley.track(created.state, execution, ref(created.value));
            battle = projectiles.add(battle, created.value);
        }

        return volley.recover(battle, execution, 35);
    };
}
