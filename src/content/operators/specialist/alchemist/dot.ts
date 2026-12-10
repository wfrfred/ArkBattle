import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { ref } from "../../../../core/common/ref.js";
import { setState, type Definition } from "../../../../core/effect/index.js";
import { nextPeriodicTick, secondsToTicks } from "../../../../core/tick.js";
import type { Vitality } from "../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../core/unit/index.js";
import { installContact, type ContactEffect } from "./alchemy-unit.js";

type Recipient = Unit & Vitality;

export function createDot(
    id: string,
    power: number,
    interval: number,
): Definition<{ readonly next: number }, Recipient> {
    return {
        id,
        group: null,
        initialize: (battle) => ({ next: battle.tick + secondsToTicks(0.9) }),
        onTick(battle, self) {
            if (battle.tick < self.state.next) {
                return battle;
            }

            battle = setState(battle, ref(self), {
                next: nextPeriodicTick(self.state.next, battle.tick, interval),
            });

            const request = damage.createRequest({
                attackHit: null,
                source: null,
                killer: self.source,
                target: self.ref.host,
                applyWay: "NONE",
                attackType: "BUFF",
                parameters: { type: "ARTS", attack: { power } },
            });

            return damage.applyDamage(request, damage.calculateDamage(battle, request, null), null)
                .state;
        },
    };
}

export function dotContact(id: string, scale: number, interval: number): ContactEffect {
    return (battle, field, target) =>
        installContact(battle, field, target, createDot(id, field.state.attack * scale, interval));
}
