import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { ref } from "../../../../core/common/ref.js";
import { advance, periodic, type PeriodicTimer } from "../../../../core/common/timer.js";
import { setState, type Definition, type Effect } from "../../../../core/effect/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import type { Vitality } from "../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../core/unit/index.js";
import { installContact, type ContactEffect } from "./alchemy-unit.js";

export interface DotState {
    readonly timer: PeriodicTimer;
}

export type DotEffect = Effect<DotState, Unit & Vitality>;

export type DotDefinition = Definition<DotState, Unit & Vitality>;

export function createDot(id: string, power: number, interval: number): DotDefinition {
    return {
        id,
        group: null,
        initialize: () => ({ timer: periodic(interval, secondsToTicks(0.9)) }),
        onTick(battle, self) {
            const { timer, triggered } = advance(self.state.timer, 1);
            battle = setState(battle, ref(self), { timer });

            if (!triggered) {
                return battle;
            }

            const request = damage.createRequest({
                attackHit: null,
                source: null,
                killer: self.source,
                target: self.ref.host,
                applyWay: "NONE",
                attackType: "BUFF",
                parameters: { type: "ARTS", attack: { power } },
            });

            return damage.deal(battle, request).state;
        },
    };
}

export function dotContact(id: string, scale: number, interval: number): ContactEffect {
    return (battle, field, target) =>
        installContact(battle, field, target, createDot(id, field.state.attack * scale, interval));
}
