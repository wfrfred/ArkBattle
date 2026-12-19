import * as targeting from "../../../../../core/battle/targeting/index.js";
import { chain } from "../../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as projectiles from "../../../../../core/projectile/index.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import * as projectileEvent from "../../../../common/projectiles/event.js";
import * as replacement from "../../../../common/actions/replacement.js";
import { selectPreferUnvisited } from "../../../../common/chain.js";
import { hatred } from "../../../../common/targeting.js";
import { behavior, slot, timing } from "../attack.js";
import * as flight from "../projectile.js";
import { eligible } from "../targeting.js";
import type { Parameters } from "./parameters.js";
import type { Brigid } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S1" }>;

interface Bounce extends flight.Flight {
    readonly phase: "BOUNCE" | "RETURN";
    readonly history: readonly Ref<flight.Target>[];
    readonly remaining: number;
}

function launcher(skill: Skill) {
    const definition: flight.Definition<Bounce> = {
        id: "projectile_chr_brigid_s1",
        eliminatable: true,
        target: (_battle, { state }) => (state.phase === "RETURN" ? state.source : state.target),
        onTick(battle, self) {
            const identity = ref(self);
            battle = flight.advanceAge(battle, self, secondsToTicks(25));
            const current = identity.get(battle);
            if (current?.lifecycle !== "ACTIVE") {
                return battle;
            }

            if (current.state.phase === "RETURN") {
                return flight.returnToSource(battle, current);
            }

            const progress = flight.fly(
                battle,
                current,
                current.state.history.length === 0 ? flight.outboundSpeed : 6,
            );
            battle = progress.state;

            if (!progress.reached) {
                return battle;
            }

            const arrived = identity.get(battle)!;
            const previous = arrived.state.target;
            const history = [...arrived.state.history, previous];
            const remaining = arrived.state.remaining - 1;
            // Commit the consumed attempt before synchronous damage hooks can end this shot.
            battle = projectiles.update(battle, identity, {
                state: { ...arrived.state, phase: "RETURN", history, remaining },
            });

            const source = arrived.state.source.get(battle) ?? arrived.state.selectionSource;
            if (eligible(battle, source).some((target) => ref(target) === previous)) {
                battle = projectileEvent.impact(battle, arrived, previous);
                battle = flight.output(
                    battle,
                    arrived.state,
                    previous,
                    skill.scale,
                    arrived.state.attackHit,
                );
            }

            const after = identity.get(battle);
            if (after?.lifecycle !== "ACTIVE" || remaining <= 0) {
                return battle;
            }

            const owner = after.state.source.get(battle) ?? after.state.selectionSource;
            const candidates = eligible(battle, owner).filter(
                targeting.inRange(after.position, [
                    { type: "CIRCLE", radius: 1.7, offset: [0, 0] },
                ]),
            );
            const compare = chain(targeting.distance(after.position), hatred(battle));
            const next = selectPreferUnvisited(candidates, compare, history);
            if (next === undefined) {
                return battle;
            }

            return projectiles.update(battle, identity, {
                state: {
                    ...after.state,
                    phase: "BOUNCE",
                    target: ref(next),
                    destination: next.position,
                },
            });
        },
        onEnd: flight.release,
    };

    return flight.launch<Bounce>(definition, (base) => ({
        ...base,
        phase: "BOUNCE",
        history: [],
        remaining: skill.times,
    }));
}

export function createS1(skill: Skill) {
    return replacement.create<object, object, Brigid>({
        ...slot,
        skill,
        normal: behavior<Brigid>(
            timing(12),
            flight.normalProjectile("projectile_chr_brigid"),
            "LOCKED",
        ),
        enhanced: behavior<Brigid>(timing(12), launcher(skill), "LOCKED"),
    });
}
