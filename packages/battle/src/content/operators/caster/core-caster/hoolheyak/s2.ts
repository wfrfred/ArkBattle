import { chance } from "../../../../../core/battle/rng.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as projectiles from "../../../../../core/projectile/index.js";
import { perSecondToPerTick, TICKS_PER_SECOND } from "../../../../../core/tick.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import * as projectileEvent from "../../../../common/projectiles/event.js";
import * as tracking from "../../../../common/projectiles/tracking.js";
import { createRandomVolley } from "../attack.js";
import { impact, type Snapshot } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Hoolheyak } from "./unit.js";

interface Flight extends tracking.FlightState, Snapshot {
    readonly source: Ref<Hoolheyak>;
    readonly target: Ref<Unit & Vitality>;
}

type Capabilities = projectiles.Slowable & projectiles.Eliminatable;

const warmup = 0.05 * TICKS_PER_SECOND;
const speed = perSecondToPerTick(11);

export function createS2(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    silenceTicks: number,
) {
    const projectile: projectiles.Definition<Flight, Capabilities> &
        projectiles.Eliminatable["definition"] = {
        id: "projectile_chr_heyak_s2",
        eliminatable: true,
        target: tracking.target,
        onTick(battle, self) {
            const delta = projectiles.resolveMoveScale(self);
            const elapsedTicks = self.state.elapsedTicks + delta;
            if (elapsedTicks >= 10 * TICKS_PER_SECOND) {
                return projectiles.remove(battle, ref(self), "EXPIRED");
            }
            if (elapsedTicks <= warmup) {
                return projectiles.update(battle, ref(self), {
                    state: { ...self.state, elapsedTicks },
                });
            }

            const moved = tracking.move(
                battle,
                self,
                speed,
                Math.min(delta, elapsedTicks - warmup),
            );
            battle = projectiles.update(battle, ref(self), {
                position: moved.position,
                state: { ...self.state, elapsedTicks, destination: moved.destination },
            });

            return moved.reached ? projectiles.remove(battle, ref(self), "ARRIVED") : battle;
        },
        onEnd(battle, self, reason) {
            const { source, target } = self.state;
            if (reason === "ELIMINATED" || !canReceiveHp(battle, target)) {
                return battle;
            }

            battle = projectileEvent.impact(battle, self, target);
            const rolled = chance(battle, skill.probability);

            return impact(
                rolled.state,
                source,
                target,
                self.state,
                skill.scale,
                rolled.value ? skill.levitateTicks : 0,
                silenceTicks,
            );
        },
    };

    return createRandomVolley<Hoolheyak>({
        id: "hoolheyak/s2",
        delaySeconds: 0.5,
        intervalSeconds: 0.05,
        shots: 9,
        launch(battle, host, target, hit) {
            const source = host.get(battle)!;
            const shot = projectiles.initialize<Flight, Capabilities, typeof projectile>(battle, {
                definition: projectile,
                position: source.position,
                side: source.side.value,
                move: { contributions: [] },
                state: {
                    source: host,
                    target,
                    hit,
                    power: resolveAttack(battle, source),
                    elapsedTicks: 0,
                    destination: target.get(battle)!.position,
                },
            });

            return projectileEvent.launch(shot.state, shot.value, host);
        },
    });
}
