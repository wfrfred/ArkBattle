import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import * as projectiles from "../../../../core/projectile/index.js";
import { secondsToTicks, perSecondToPerTick } from "../../../../core/tick.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { ref, type Unit } from "../../../../core/unit/index.js";
import * as projectileEvent from "../../../common/projectiles/event.js";
import * as tracking from "../../../common/projectiles/tracking.js";
import type { Host } from "../../common/attack.js";

interface Link extends tracking.FlightState {
    readonly source: Ref<Unit & Host>;
    readonly power: number;
    readonly target: Ref<Unit & Vitality>;
    readonly attackHit: damage.AttackHit;
    readonly detachAt: number | null;
}

type Capabilities = projectiles.Slowable & projectiles.Eliminatable;

const tether: projectiles.Definition<Link, Capabilities> & projectiles.Eliminatable["definition"] =
    {
        id: "projectile_enemy_sgrobh_1",
        eliminatable: true,
        target: tracking.target,
        onTick(battle, self) {
            const { source, target, power, attackHit, detachAt } = self.state;
            if (!canReceiveHp(battle, target)) {
                return projectiles.remove(battle, ref(self), "EXPLICIT");
            }
            if (detachAt !== null) {
                return battle.tick >= detachAt
                    ? projectiles.remove(battle, ref(self), "ARRIVED")
                    : projectiles.update(battle, ref(self), {
                          position: target.get(battle)!.position,
                      });
            }

            const progress = tracking.advance(
                battle,
                self,
                perSecondToPerTick(30),
                projectiles.resolveMoveScale(self),
                secondsToTicks(1.5),
            );
            const { destination, elapsedTicks, position, reason } = progress;
            if (reason === "EXPIRED") {
                return projectiles.remove(battle, ref(self), reason);
            }

            battle = projectiles.update(battle, ref(self), {
                position,
                state: {
                    ...self.state,
                    destination,
                    elapsedTicks,
                    detachAt: reason === "ARRIVED" ? battle.tick + secondsToTicks(0.2) : null,
                },
            });

            if (reason === null) {
                return battle;
            }

            battle = projectileEvent.impact(battle, self, target, position);
            const owner = source.get(battle);

            return damage.deal(
                battle,
                damage.createRequest({
                    source: owner === undefined ? null : source,
                    killer: source,
                    target,
                    attackHit,
                    applyWay: "RANGED",
                    parameters: {
                        type: "ARTS",
                        attack: {
                            power: owner === undefined ? power : resolveAttack(battle, owner),
                        },
                    },
                }),
            ).state;
        },
    };

export function launch(
    battle: BattleState,
    source: Unit & Host,
    target: Ref<Unit & Vitality>,
    attackHit: damage.AttackHit,
) {
    const created = projectiles.initialize<Link, Capabilities, typeof tether>(battle, {
        definition: tether,
        move: { contributions: [] },
        side: source.side.value,
        position: source.position,
        state: {
            source: ref(source),
            target,
            attackHit,
            power: resolveAttack(battle, source),
            elapsedTicks: 0,
            detachAt: null,
            destination: target.get(battle)!.position,
        },
    });

    return {
        state: projectileEvent.launch(created.state, created.value, ref(source)),
        value: ref(created.value),
    };
}
