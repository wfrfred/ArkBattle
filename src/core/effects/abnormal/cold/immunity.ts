import type { Definition } from "../../../effect/index.js";
import type { Unit } from "../../../unit/unit.js";
import { setImmunity, removeImmunity, anti, type AntiDefinition } from "../rules.js";
import { coldForEnemy, syncColdSpeeds } from "./for-enemy.js";
import { coldForAlly } from "./for-ally.js";
import { frozenForEnemy, frozenForAlly } from "./frozen.js";
import { COLD_IMMUNITY_ID, FROZEN_IMMUNITY_ID } from "./shared.js";

export type ColdImmunityDefinition = Definition<object, Unit>;

export type FrozenImmunityDefinition = Definition<object, Unit>;

export const coldImmunity: ColdImmunityDefinition = {
    id: COLD_IMMUNITY_ID,
    group: null,
    initialize: () => ({}),
    onEnable: (battle, self) => syncColdSpeeds(battle, self.ref.host),
    onDisable: (battle, self) => syncColdSpeeds(battle, self.ref.host),
};

export const frozenImmunity: FrozenImmunityDefinition = {
    id: FROZEN_IMMUNITY_ID,
    group: null,
    initialize: () => ({}),
    onEnable: (battle, self) =>
        syncColdSpeeds(
            setImmunity(battle, self, [frozenForEnemy.id, frozenForAlly.id]),
            self.ref.host,
        ),
    onDisable: (battle, self) => syncColdSpeeds(removeImmunity(battle, self), self.ref.host),
};

export const coldAnti: AntiDefinition = anti("anti/cold", [coldForEnemy.id, coldForAlly.id]);

export const frozenAnti: AntiDefinition = anti("anti/frozen", [
    frozenForEnemy.id,
    frozenForAlly.id,
]);
