import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import { composeEffect, forHost, install, type Definition } from "../../../../core/effect/index.js";
import { healFree } from "../../../../core/effects/protection/index.js";
import { Hooks } from "../../../../core/hook.js";
import { secondsToTicks } from "../../../../core/tick.js";
import type { Unit } from "../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

const mark: Definition<object, Unit> = {
    id: "simulated-thicket/critical-mark",
    group: null,
    initialize: () => ({}),
};

const wound = composeEffect<object, Unit, readonly [typeof healFree]>(
    {
        id: "simulated-thicket/wound",
        group: { id: "accrit[heal-free]", type: "DEFAULT", priority: -1 },
        initialize: () => ({}),
    },
    [healFree],
);

export function marked(battle: BattleState, source: Ref<Unit>, target: Ref<Unit>): boolean {
    return forHost(battle, target).some(
        (effect) =>
            effect.definition === mark && effect.source === source && effect.lifecycle === "ACTIVE",
    );
}

export function criticalHit({ scale, duration }: Parameters): Hooks {
    const ticks = secondsToTicks(duration);

    return Hooks.empty().set(damage.sourceOutput, {
        id: "simulated-thicket/critical-hit",
        priority: 0,
        invoke(battle, { request }, amount) {
            const { source, target } = request;
            if (source === null || request.nature === "LOSS" || marked(battle, source, target)) {
                return { state: battle, value: amount };
            }

            battle = install(battle, target, mark, {
                source,
                scopes: [],
                enabled: true,
                resistable: false,
                durable: true,
                expiration: { type: "INFINITE" },
            }).state;
            battle = install(battle, target, wound, {
                source,
                scopes: [],
                enabled: true,
                resistable: false,
                durable: false,
                expiration: { type: "DEADLINE", tick: battle.tick + ticks },
            }).state;

            return { state: battle, value: amount * scale };
        },
    });
}
