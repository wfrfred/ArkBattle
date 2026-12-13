import { decrease } from "../../../../../core/battle/resource/hp/index.js";
import * as effects from "../../../../../core/effect/index.js";
import {
    hasImmunity,
    isTrembling,
    trembleImmunity,
} from "../../../../../core/effects/abnormal/index.js";
import { Hooks } from "../../../../../core/hook.js";
import { rank, side } from "../../../../../core/unit/capability/classification/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import { applyTremble } from "../../../../common/effects/tremble.js";
import type { Parameters } from "./parameters.js";

const mark: effects.Definition<object, Unit> = {
    id: "vina-victoria/first-hit",
    group: null,
    initialize: () => ({}),
};
const enemy = side("ENEMY");
const elite = rank(["ELITE", "BOSS"]);

export function firstHit(ticks: Parameters["trembleTicks"]) {
    if (ticks === null) {
        return Hooks.empty();
    }

    return Hooks.empty().set(decrease.settling, {
        id: "vina-victoria/tremble",
        priority: 0,
        accepts: (_battle, _context, pending) => pending.type !== "CANCELLED",
        invoke(battle, { request: { source, target } }, pending) {
            const current = target.get(battle);
            if (
                source?.get(battle)?.lifecycle !== "ACTIVE" ||
                current?.lifecycle !== "ACTIVE" ||
                !enemy(current) ||
                hasImmunity(battle, target, trembleImmunity) ||
                effects
                    .forHost(battle, target)
                    .some(
                        (effect) =>
                            effect.definition === mark &&
                            effect.source === source &&
                            effect.lifecycle !== "ENDING",
                    )
            ) {
                return { state: battle, value: pending };
            }

            // Interrupting a combat action can synchronously cause another hit.
            battle = effects.install(battle, target, mark, {
                source,
                scopes: [source],
                expiration: { type: "INFINITE" },
                enabled: true,
                resistable: false,
                durable: false,
            }).state;

            const duration = elite(current) ? ticks.elite : ticks.normal;

            return {
                state: applyTremble(battle, source, target, duration),
                value: pending,
            };
        },
    });
}

export function trembleBonus(scale: number) {
    if (scale === 1) {
        return Hooks.empty();
    }

    return Hooks.empty().set(decrease.settling, {
        id: "vina-victoria/tremble-bonus",
        priority: -1000,
        accepts: (battle, { request }, pending) =>
            pending.type === "NORMAL" && isTrembling(battle, request.target),
        invoke: (battle, _context, pending) => ({
            state: battle,
            value: { ...pending, amount: pending.amount * scale },
        }),
    });
}
