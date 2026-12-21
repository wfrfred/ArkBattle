import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import * as effects from "../../../../core/effect/index.js";
import { stun } from "../../../../core/effects/abnormal/index.js";
import { World } from "../../../../core/geometry/coordinate.js";
import { TICKS_PER_SECOND } from "../../../../core/tick.js";
import type { Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";
import type { ArmorHand } from "./unit.js";

export function impact({ id, dotDamage, dotTicks, stunTicks }: Parameters) {
    function hit(battle: BattleState, target: Ref<Unit & Vitality>) {
        return damage.deal(
            battle,
            damage.createRequest({
                source: null,
                target,
                attackHit: null,
                applyWay: "NONE",
                parameters: { type: "PHYSICAL", attack: { power: dotDamage } },
            }),
        ).state;
    }

    const name = `armor-hand/${id}/impact`;
    const dot: effects.Definition<{ nextTick: number }, Unit & Vitality> = {
        id: name,
        group: { type: "DEFAULT", id: name, priority: 0 },
        initialize: (battle) => ({ nextTick: battle.tick + TICKS_PER_SECOND }),
        onInstall(battle, self) {
            const target = self.ref.host;
            battle = effects.install(battle, target, stun, {
                source: self.source,
                scopes: [],
                enabled: true,
                expiration: effects.duration(stunTicks),
                resistable: true,
                durable: false,
            }).state;

            return hit(battle, target);
        },
        onTick(battle, self) {
            const { nextTick } = self.state;
            if (
                battle.tick < nextTick ||
                (self.expiration.type === "DEADLINE" && battle.tick >= self.expiration.tick)
            ) {
                return battle;
            }

            battle = effects.setState(battle, ref(self), { nextTick: nextTick + TICKS_PER_SECOND });

            return hit(battle, self.ref.host);
        },
    };

    return (battle: BattleState, hand: ArmorHand) => {
        const targets = all(battle)
            .filter(targeting.damage(hand)(battle))
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(targeting.inLayers(["GROUND", "AIR"]))
            .filter(
                targeting.inRange(World.toTile(hand.position), [
                    { type: "BOX", offset: [0, 0], halfExtents: [1.5, 1.5] },
                ]),
            )
            .map(ref)
            .toArray();

        for (const target of targets) {
            battle = effects.install(battle, target, dot, {
                source: ref(hand),
                scopes: [],
                enabled: true,
                expiration: { type: "DEADLINE", tick: battle.tick + dotTicks },
                resistable: false,
                durable: false,
            }).state;
        }

        return battle;
    };
}
