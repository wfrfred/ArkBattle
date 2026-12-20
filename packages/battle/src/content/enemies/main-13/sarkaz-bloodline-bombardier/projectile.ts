import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { ref } from "../../../../core/common/ref.js";
import * as projectiles from "../../../../core/projectile/index.js";
import { perSecondToPerTick, secondsToTicks } from "../../../../core/tick.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../core/unit/capability/vitality/index.js";
import { all, type Unit } from "../../../../core/unit/index.js";
import { roundHit, type AttackDefinition } from "../../../common/actions/attack.js";
import * as projectileEvent from "../../../common/projectiles/event.js";
import * as tracking from "../../../common/projectiles/tracking.js";
import type { Host } from "../../common/attack.js";
import type { Parameters } from "./parameters.js";

interface Shell extends tracking.FlightState {
    readonly source: Unit & Host;
    readonly power: number;
    readonly attackHit: damage.AttackHit;
    readonly detonateAt: number | null;
}

type Capabilities = projectiles.Slowable & projectiles.Eliminatable;

export function bombardment({ delayTicks, radius }: Parameters): AttackDefinition<Host>["output"] {
    const definition: projectiles.Definition<Shell, Capabilities> &
        projectiles.Eliminatable["definition"] = {
        id: "projectile_enemy_dthrow",
        eliminatable: true,
        target: (_battle, self) => (self.state.detonateAt === null ? self.state.target : null),
        onTick(battle, self) {
            const identity = ref(self);
            if (self.state.detonateAt !== null) {
                return battle.tick >= self.state.detonateAt
                    ? projectiles.remove(battle, identity, "ARRIVED")
                    : battle;
            }

            const flight = tracking.advance(
                battle,
                self,
                perSecondToPerTick(8),
                projectiles.resolveMoveScale(self),
                secondsToTicks(10),
            );
            battle = projectiles.update(battle, identity, {
                position: flight.position,
                state: {
                    ...self.state,
                    elapsedTicks: flight.elapsedTicks,
                    destination: flight.destination,
                    detonateAt: flight.reason === "ARRIVED" ? battle.tick + delayTicks : null,
                },
            });

            return flight.reason === "EXPIRED"
                ? projectiles.remove(battle, identity, flight.reason)
                : battle;
        },
        onEnd(battle, self, reason) {
            if (reason !== "ARRIVED" && reason !== "EXPIRED") {
                return battle;
            }

            battle = projectileEvent.impact(battle, self, null);
            const { source, power, attackHit } = self.state;
            const host = ref(source);
            const targets = all(battle)
                .filter(targeting.damage(host.get(battle) ?? source)(battle))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(
                    targeting.inRange(self.position, [{ type: "CIRCLE", offset: [0, 0], radius }]),
                )
                .map(ref)
                .toArray();

            for (const target of targets) {
                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                const current = host.get(battle);
                battle = damage.deal(
                    battle,
                    damage.createRequest({
                        source: current === undefined ? null : host,
                        killer: host,
                        target,
                        attackHit,
                        applyWay: "RANGED",
                        attackType: "SPLASH",
                        parameters: {
                            type: "PHYSICAL",
                            attack: {
                                power:
                                    current === undefined ? power : resolveAttack(battle, current),
                            },
                        },
                    }),
                ).state;
            }

            return battle;
        },
    };

    return (battle, host, self) => {
        const { round } = self.state;
        const target = round.targets[0];
        if (!canReceiveHp(battle, target)) {
            return battle;
        }

        const source = host.get(battle)!;
        const created = projectiles.initialize<Shell, Capabilities, typeof definition>(battle, {
            definition,
            side: source.side.value,
            move: { contributions: [] },
            position: source.position,
            state: {
                target,
                destination: target.get(battle)!.position,
                elapsedTicks: 0,
                detonateAt: null,
                source,
                power: resolveAttack(battle, source),
                attackHit: roundHit(round),
            },
        });

        return projectileEvent.launch(created.state, created.value, host);
    };
}
