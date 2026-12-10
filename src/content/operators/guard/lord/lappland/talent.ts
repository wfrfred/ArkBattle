import type { State as BattleState } from "../../../../../core/battle/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { install } from "../../../../../core/effect/index.js";
import { silence } from "../../../../../core/effects/abnormal/index.js";
import { fragile } from "../../../../../core/effects/protection.js";
import { isAlive, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

export function createTalent({
    silenceTicks,
    fragile: weakness,
}: Pick<Parameters, "silenceTicks" | "fragile">) {
    const effects = [
        ...(silenceTicks === 0 ? [] : [{ definition: silence, ticks: silenceTicks }]),
        ...(weakness === null
            ? []
            : [{ definition: fragile("GENERAL", weakness.ratio), ticks: weakness.durationTicks }]),
    ];

    return (battle: BattleState, host: Ref<Unit>, target: Ref<Unit & Vitality>) => {
        for (const { definition, ticks } of effects) {
            const receiver = target.get(battle);
            if (receiver?.lifecycle !== "ACTIVE" || !isAlive(receiver)) {
                return battle;
            }

            battle = install(battle, target, definition, {
                source: host.get(battle) === undefined ? null : host,
                scopes: [],
                resistable: false,
                durable: false,
                expiration: { type: "DEADLINE", tick: battle.tick + ticks },
                enabled: true,
            }).state;
        }

        return battle;
    };
}

export type Talent = ReturnType<typeof createTalent>;
