import type { State } from "../../../../core/battle/index.js";
import { search } from "../../../../core/battle/blocking/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import * as projectiles from "../../../../core/projectile/index.js";
import { perSecondToPerTick, secondsToTicks } from "../../../../core/tick.js";
import type { Unit } from "../../../../core/unit/index.js";
import type { Execution } from "../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import {
    shiftable,
    type Pull,
    type Shifter,
} from "../../../../core/unit/capability/shifting/index.js";
import { canReceiveHp, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import * as attack from "../../../common/actions/attack.js";
import * as projectileEvents from "../../../common/projectiles/event.js";
import * as tracking from "../../../common/projectiles/tracking.js";
import type { Operator } from "../../common/unit.js";
import * as traction from "./traction.js";
import * as volley from "./volley.js";

type Source = Operator & Shifter;

interface Link {
    readonly pull: Ref<Pull>;
    readonly until: number;
}

interface Harpoon extends tracking.FlightState {
    readonly source: Ref<Source>;
    readonly target: Ref<Unit & Vitality>;
    readonly execution: Ref<volley.Execution>;
    readonly attackHit: damage.AttackHit;
    readonly link: Link | "IMMOVABLE" | null;
}

type Capabilities = projectiles.Slowable & projectiles.Eliminatable;

type Definition = projectiles.Definition<Harpoon, Capabilities> &
    projectiles.Eliminatable["definition"];

export function createHarpoon(
    id: string,
    skill: { readonly scale: number; readonly force: number },
    module: traction.Module,
    recovery: number,
) {
    function hit(battle: State, self: projectiles.Projectile<Harpoon>) {
        const identity = ref(self);
        const { source, target, attackHit } = self.state;
        const owner = source.get(battle)!;
        const force = traction.forceOnHit(module, skill.force, owner, target.get(battle)!);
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
                    attack: { power: resolveAttack(battle, owner), multiplier: skill.scale },
                },
            }),
        ).state;

        if (identity.get(battle)?.lifecycle !== "ACTIVE") {
            return battle;
        }

        const current = source.get(battle);
        const victim = target.get(battle);
        if (
            current?.lifecycle !== "ACTIVE" ||
            victim?.lifecycle !== "ACTIVE" ||
            !canReceiveHp(battle, target)
        ) {
            return projectiles.remove(battle, identity, "ARRIVED");
        }
        if (!shiftable.hasShiftable(victim)) {
            return projectiles.update(battle, identity, {
                state: { ...self.state, link: "IMMOVABLE" },
            });
        }

        const point = traction.front(current);
        const weak = force - shiftable.resolveMassLevel(battle, victim) <= -2;
        const linked = traction.apply(battle, source, target, module, {
            scope: identity,
            point: { type: "FIXED", position: point },
            forceLevel: force,
            brake: "ONCE",
            nearStop: [traction.nearSource(source, target, point)],
        });
        battle = linked.state;

        if (identity.get(battle)?.lifecycle !== "ACTIVE") {
            return battle;
        }
        if (!linked.value) {
            return projectiles.remove(battle, identity, "ARRIVED");
        }

        const link = { pull: linked.value, until: battle.tick + secondsToTicks(weak ? 0.5 : 1) };

        return projectiles.update(battle, identity, { state: { ...self.state, link } });
    }

    const lifetime = secondsToTicks(5);
    const definition: Definition = {
        id,
        eliminatable: true,
        target: tracking.target,
        onTick(battle, self) {
            const identity = ref(self);
            const { source, target, link } = self.state;
            if (source.get(battle)?.lifecycle !== "ACTIVE") {
                return projectiles.remove(battle, identity, "SOURCE_UNAVAILABLE");
            }
            if (!canReceiveHp(battle, target)) {
                return projectiles.remove(battle, identity, "EXPLICIT");
            }

            const rate = projectiles.resolveMoveScale(self);
            if (link) {
                const elapsedTicks = self.state.elapsedTicks + rate;
                if (
                    elapsedTicks >= lifetime ||
                    (link !== "IMMOVABLE" && (!link.pull.get(battle) || battle.tick >= link.until))
                ) {
                    return projectiles.remove(battle, identity, "EXPIRED");
                }

                return projectiles.update(battle, identity, {
                    position: target.get(battle)!.position,
                    state: { ...self.state, elapsedTicks },
                });
            }

            const moved = tracking.advance(battle, self, perSecondToPerTick(10), rate, lifetime);
            if (moved.reason === "EXPIRED") {
                return projectiles.remove(battle, identity, "EXPIRED");
            }

            battle = projectiles.update(battle, identity, {
                position: moved.position,
                state: {
                    ...self.state,
                    destination: moved.destination,
                    elapsedTicks: moved.elapsedTicks,
                },
            });

            return moved.reason === "ARRIVED" ? hit(battle, identity.get(battle)!) : battle;
        },
        onEnd(battle, self) {
            const { source, link, execution } = self.state;
            if (link && link !== "IMMOVABLE") {
                battle = traction.stop(battle, link.pull, module);
            }

            return volley.recover(search(battle, source), execution, recovery);
        },
    };

    return (battle: State, source: Ref<Source>, self: Execution<attack.State<volley.Volley>>) => {
        const execution = ref(self);
        const owner = source.get(battle)!;
        const { round } = self.state;

        for (const target of round.targets) {
            if (!canReceiveHp(battle, target)) {
                continue;
            }

            const created = projectiles.initialize<Harpoon, Capabilities, Definition>(battle, {
                definition,
                side: owner.side.value,
                move: { contributions: [] },
                position: owner.position,
                state: {
                    source,
                    target,
                    execution,
                    attackHit: attack.roundHit(round),
                    destination: target.get(battle)!.position,
                    elapsedTicks: 0,
                    link: null,
                },
            });
            battle = volley.track(created.state, execution, ref(created.value));
            battle = projectileEvents.launch(battle, created.value, source);
        }

        return volley.recover(battle, execution, recovery);
    };
}
