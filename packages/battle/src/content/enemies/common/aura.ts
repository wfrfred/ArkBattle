import type { State as BattleState } from "../../../core/battle/index.js";
import * as targeting from "../../../core/battle/targeting/index.js";
import { install } from "../../../core/effect/index.js";
import { Hooks } from "../../../core/hook.js";
import { hasSide, type Sided } from "../../../core/unit/capability/classification/index.js";
import { all, entered, ref, type Unit } from "../../../core/unit/index.js";
import type { ContactAuraDefinition } from "../../common/aura.js";

type Source = Unit & Sided;

export function circle(radius: number) {
    return (battle: BattleState, source: Source) =>
        all(battle).filter(
            targeting.inRange(source.position, [{ type: "CIRCLE", offset: [0, 0], radius }]),
        );
}

export function auraOnEntry(aura: ContactAuraDefinition<Source>): Hooks {
    return Hooks.empty().set(entered, {
        id: aura.id,
        priority: 0,
        invoke(battle, self) {
            if (!hasSide(self)) {
                return { state: battle, value: undefined };
            }

            const host = ref(self);
            const { state } = install(battle, host, aura, {
                source: host,
                scopes: [],
                expiration: { type: "INFINITE" },
                enabled: true,
                resistable: false,
                durable: true,
            });

            return { state, value: undefined };
        },
    });
}
