import { sample } from "arkbattle/core/common/rng.js";
import type { PersonalChoiceOption } from "../choice.js";
import { acquireEquipment } from "../equipment/acquire.js";
import type { EquipmentDefinition } from "../equipment/equipment.js";
import type { StrategyState } from "../player.js";

export function createIngeniousDesign(pool: readonly EquipmentDefinition[]): StrategyState {
    if (pool.length < 3 || new Set(pool.map((item) => item.id)).size !== pool.length) {
        throw new RangeError("Ingenious Design requires at least three candidates with unique IDs");
    }

    const rewards = pool.map<PersonalChoiceOption>((definition) => ({
        id: definition.id,
        price: 0,
        grant: (player) => acquireEquipment(player, definition),
    }));

    return {
        id: "band_equipment",
        command: null,
        onEquipmentMerged(player, product) {
            if (player.roundStats.equipmentMerges !== 1) {
                return player;
            }

            const { state, value: options } = sample(player.rngState, rewards, 3);
            const choice = { id: `equipment/${product.id}`, options, remaining: 1 };
            return { ...player, rngState: state, choices: [...player.choices, choice] };
        },
    };
}
