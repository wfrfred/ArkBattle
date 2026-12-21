import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import * as projectiles from "../../../../core/projectile/index.js";
import { perSecondToPerTick, secondsToTicks } from "../../../../core/tick.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import { roundHit, type AttackDefinition } from "../../../common/actions/attack.js";
import { selectPreferUnvisited } from "../../../common/chain.js";
import * as event from "../../../common/projectiles/event.js";
import * as tracking from "../../../common/projectiles/tracking.js";
import type { Enhanced } from "./parameters.js";
import type { SimulatedMachine } from "./unit.js";

type Target = Ref<Unit & Vitality>;

type Capabilities = projectiles.Slowable & projectiles.Eliminatable;

interface Flight extends tracking.FlightState {
    readonly launcher: SimulatedMachine;
    readonly target: Target;
    readonly power: number;
    readonly attackHit: damage.AttackHit;
    readonly history: readonly Target[];
}

export function bounce({
    hits,
    attenuation,
}: Enhanced): AttackDefinition<SimulatedMachine>["output"] {
    const definition: projectiles.Definition<Flight, Capabilities> &
        projectiles.Eliminatable["definition"] = {
        id: "projectile_enemy_acfnc_2",
        eliminatable: true,
        target: tracking.target,
        onTick(battle, self) {
            const identity = ref(self);
            const { launcher, target, history } = self.state;
            const { position, destination, elapsedTicks, reason } = tracking.advance(
                battle,
                self,
                perSecondToPerTick(4),
                projectiles.resolveMoveScale(self),
                secondsToTicks(10),
            );
            const state = { ...self.state, destination, elapsedTicks };
            battle = projectiles.update(battle, identity, { position, state });

            if (reason === null) {
                return battle;
            }
            if (reason === "EXPIRED" || !canReceiveHp(battle, target)) {
                return projectiles.remove(battle, identity, reason);
            }

            battle = event.impact(battle, self, target, position);
            const host = ref(launcher);
            const current = host.get(battle);
            const source = current?.lifecycle === "ACTIVE" ? current : null;
            const power = source ? resolveAttack(battle, source) : state.power;
            const request = damage.createRequest({
                source: source ? host : null,
                killer: host,
                attackHit: state.attackHit,
                target,
                applyWay: "RANGED",
                parameters: {
                    type: "PHYSICAL",
                    attack: { power, multiplier: attenuation ** history.length },
                },
            });
            battle = damage.deal(battle, request).state;

            if (identity.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const visited = [...history, target];
            if (visited.length >= hits) {
                return projectiles.remove(battle, identity, "ARRIVED");
            }

            const candidates = all(battle)
                .filter(targeting.damage(host.get(battle) ?? launcher)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND"]))
                .filter(
                    targeting.inRange(position, [{ type: "CIRCLE", offset: [0, 0], radius: 1.7 }]),
                );
            const next = selectPreferUnvisited(candidates, targeting.distance(position), visited);

            return next === undefined
                ? projectiles.remove(battle, identity, "ARRIVED")
                : projectiles.update(battle, identity, {
                      position,
                      state: {
                          ...state,
                          target: ref(next),
                          destination: next.position,
                          history: visited,
                      },
                  });
        },
    };

    return (battle, host, self) => {
        const { round } = self.state;
        const target = round.targets[0];
        const launcher = host.get(battle);
        if (!launcher || !canReceiveHp(battle, target)) {
            return battle;
        }

        const created = projectiles.initialize<Flight, Capabilities, typeof definition>(battle, {
            definition,
            side: launcher.side.value,
            position: launcher.position,
            move: { contributions: [] },
            state: {
                launcher,
                target,
                power: resolveAttack(battle, launcher),
                attackHit: roundHit(round),
                destination: target.get(battle)!.position,
                elapsedTicks: 0,
                history: [],
            },
        });

        return event.launch(created.state, created.value, host);
    };
}
