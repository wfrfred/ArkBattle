import { create as modifier } from "../../../../../core/common/modifier.js";
import { install, ref } from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import { hasSide } from "../../../../../core/unit/capability/classification/index.js";
import { hasOccupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { hasRange } from "../../../../../core/unit/capability/range/index.js";
import { entered, update } from "../../../../../core/unit/index.js";
import { receivedHealing } from "../healing.js";
import { aura } from "./aura.js";
import type { Parameters } from "./parameters.js";

export function createHooks(talent: Parameters["talent"]) {
    const id = "rose-salt/healing-aura";
    const child = receivedHealing(id, talent.healingScale);
    const field = aura(`${id}/field`, child);
    const penalty = offense.setAttackContribution({
        id,
        group: null,
        value: [modifier({ multiplier: talent.attack })],
    });

    return Hooks.empty().set(entered, {
        id,
        priority: 0,
        invoke(battle, host) {
            if (offense.hasOffense(host)) {
                battle = update(battle, ref(host), penalty);
            }

            const current = ref(host).get(battle);
            if (
                current?.lifecycle !== "ACTIVE" ||
                !hasSide(current) ||
                !hasRange(current) ||
                !hasOccupancy(current)
            ) {
                return { state: battle, value: undefined };
            }

            return {
                state: install(battle, ref(current), field, {
                    source: ref(current),
                    scopes: [],
                    enabled: true,
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                }).state,
                value: undefined,
            };
        },
    });
}
