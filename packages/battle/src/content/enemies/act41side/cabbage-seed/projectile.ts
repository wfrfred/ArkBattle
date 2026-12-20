import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { camouflageRestriction } from "../../../../core/effects/visibility.js";
import * as projectiles from "../../../../core/projectile/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { hasSide, type Sided } from "../../../../core/unit/capability/classification/index.js";
import { hasOffense, resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../core/unit/capability/vitality/index.js";
import {
    all,
    ref,
    setHook,
    type RemovingHook,
    type Unit,
    removing,
} from "../../../../core/unit/index.js";
import * as projectileEvent from "../../../common/projectiles/event.js";

interface Blast {
    readonly selector: Unit & Sided;
    readonly power: number;
    readonly expiresAt: number;
}

const onFireId = "cabbage-seed/on-fire";

export function isOnFire(self: Unit) {
    return self.hooks.find(removing, onFireId) !== undefined;
}

export function onFire(multiplier: number) {
    const definition: projectiles.Definition<Blast> = {
        id: "projectile_enemy_ftzlc",
        onTick: (battle, self) =>
            battle.tick >= self.state.expiresAt
                ? projectiles.remove(battle, ref(self), "EXPIRED")
                : battle,
        onEnd(battle, self, reason) {
            if (reason !== "EXPIRED") {
                return battle;
            }

            battle = projectileEvent.impact(battle, self, null);
            const { selector, power } = self.state;
            const targets = all(battle)
                .filter(
                    targeting.damage(selector, (rule) => rule === camouflageRestriction)(battle),
                )
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND"]))
                .filter(
                    targeting.inRange(self.position, [
                        { type: "CIRCLE", offset: [0, 0], radius: 1.25 },
                    ]),
                )
                .map(ref)
                .toArray();

            for (const target of targets) {
                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                battle = damage.deal(
                    battle,
                    damage.createRequest({
                        source: null,
                        killer: ref(selector),
                        target,
                        attackType: "SPLASH",
                        attackHit: null,
                        applyWay: "NONE",
                        parameters: { type: "ARTS", attack: { power, multiplier } },
                    }),
                ).state;
            }

            return battle;
        },
    };
    const hook: RemovingHook = {
        id: onFireId,
        priority: 0,
        invoke(battle, { unit, reason }) {
            if (reason === "DEATH" && hasSide(unit) && hasOffense(unit)) {
                const created = projectiles.initialize(battle, {
                    definition,
                    position: unit.position,
                    side: unit.side.value,
                    state: {
                        selector: unit,
                        power: resolveAttack(battle, unit),
                        expiresAt: battle.tick + secondsToTicks(0.4),
                    },
                });
                battle = projectiles.add(created.state, created.value);
            }

            return { state: battle, value: undefined };
        },
    };

    return setHook(removing, hook);
}
