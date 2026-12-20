import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import { camouflageRestriction } from "../../../../core/effects/visibility.js";
import * as projectiles from "../../../../core/projectile/index.js";
import { perSecondToPerTick, secondsToTicks } from "../../../../core/tick.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import * as projectileEvent from "../../../common/projectiles/event.js";
import * as tracking from "../../../common/projectiles/tracking.js";
import type { Host } from "../../common/attack.js";

interface Bomb extends tracking.FlightState {
    readonly launcher: Unit & Host;
    readonly attackHit: damage.AttackHit;
    readonly power: number;
}

type Capabilities = projectiles.Slowable & projectiles.Eliminatable;

const bomb: projectiles.Definition<Bomb, Capabilities> & projectiles.Eliminatable["definition"] = {
    id: "projectile_bombd",
    eliminatable: true,
    target: tracking.target,
    onTick(battle, self) {
        const identity = ref(self);
        const delta = projectiles.resolveMoveScale(self);
        const falling = secondsToTicks(0.3) - self.state.elapsedTicks;
        if (falling >= delta) {
            return projectiles.update(battle, identity, {
                state: { ...self.state, elapsedTicks: self.state.elapsedTicks + delta },
            });
        }

        const moved = tracking.move(
            battle,
            self,
            perSecondToPerTick(5),
            delta - Math.max(0, falling),
        );
        const elapsedTicks = self.state.elapsedTicks + delta;
        battle = projectiles.update(battle, identity, {
            position: moved.position,
            state: { ...self.state, elapsedTicks, destination: moved.destination },
        });

        if (moved.reached) {
            return projectiles.remove(battle, identity, "ARRIVED");
        }

        return elapsedTicks >= secondsToTicks(10)
            ? projectiles.remove(battle, identity, "EXPIRED")
            : battle;
    },
    onEnd(battle, self, reason) {
        if (reason === "ELIMINATED") {
            return battle;
        }

        battle = projectileEvent.impact(battle, self, null);
        const { launcher, power, attackHit } = self.state;
        const host = ref(launcher);
        const targets = all(battle)
            .filter(
                targeting.damage(
                    host.get(battle) ?? launcher,
                    (rule) => rule === camouflageRestriction,
                )(battle),
            )
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(targeting.inLayers(["GROUND", "AIR"]))
            .filter(
                targeting.inRange(self.position, [
                    { type: "BOX", offset: [0, 0], halfExtents: [1.5, 1.5] },
                ]),
            )
            .map(ref)
            .toArray();

        for (const target of targets) {
            if (!canReceiveHp(battle, target)) {
                continue;
            }

            const source = host.get(battle);
            battle = damage.deal(
                battle,
                damage.createRequest({
                    source: source === undefined ? null : host,
                    killer: host,
                    target,
                    attackHit,
                    attackType: target === self.state.target ? "NORMAL" : "SPLASH",
                    applyWay: "RANGED",
                    parameters: {
                        type: "PHYSICAL",
                        attack: {
                            power: source === undefined ? power : resolveAttack(battle, source),
                        },
                    },
                }),
            ).state;
        }

        return battle;
    },
};

export function launch(
    battle: BattleState,
    launcher: Unit & Host,
    target: Ref<Unit & Vitality>,
    power: number,
    attackHit: damage.AttackHit,
) {
    if (!canReceiveHp(battle, target)) {
        return battle;
    }

    const created = projectiles.initialize<Bomb, Capabilities, typeof bomb>(battle, {
        definition: bomb,
        side: launcher.side.value,
        position: launcher.position,
        move: { contributions: [] },
        state: {
            launcher,
            target,
            power,
            attackHit,
            elapsedTicks: 0,
            destination: target.get(battle)!.position,
        },
    });

    return projectileEvent.launch(created.state, created.value, ref(launcher));
}
