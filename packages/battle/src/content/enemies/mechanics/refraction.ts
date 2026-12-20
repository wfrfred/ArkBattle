import type { State as BattleState } from "../../../core/battle/index.js";
import { assertNonnegativeNumber } from "../../../core/common/assert.js";
import { create as modifier } from "../../../core/common/modifier.js";
import type { Ref } from "../../../core/common/ref.js";
import { install, type Definition, type Effect } from "../../../core/effect/index.js";
import { silenceable } from "../../../core/effects/abnormal/index.js";
import { hasEffectiveEffect } from "../../../core/effects/abnormal/rules.js";
import { Hooks } from "../../../core/hook.js";
import * as vitality from "../../../core/unit/capability/vitality/index.js";
import { entered, ref, update, type Unit } from "../../../core/unit/index.js";
import { value, type Blackboard } from "../../../data/blackboard.js";

const id = "enemy/refraction";
const groupId = "enemy_refracting";

export function readRefractionResistance(board: Blackboard): number {
    const resistance = value(board, "refracting.magic_resistance");
    assertNonnegativeNumber(resistance, "refracting.magic_resistance");

    return resistance;
}

export function isRefraction(effect: Effect): boolean {
    return effect.definition.id === id;
}

export function isInRefractionGroup(effect: Effect): boolean {
    return effect.definition.group?.id === groupId;
}

export function isRefracting(battle: BattleState, host: Ref<Unit>): boolean {
    return hasEffectiveEffect(battle, host, { id });
}

export function refraction(resistance: number): Hooks {
    const definition: Definition<object, Unit & vitality.Vitality> = {
        id,
        group: { id: groupId, type: "DEFAULT", priority: -1 },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.setContribution("resistance", {
                    id: `@effect/${self.id}/resistance`,
                    group: null,
                    value: [modifier({ addition: resistance })],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.removeContribution("resistance", `@effect/${self.id}/resistance`),
            ),
    };
    const passive = silenceable(definition);

    return Hooks.empty().set(entered, {
        id,
        priority: 0,
        invoke(battle, self) {
            if (vitality.hasVitality(self)) {
                const host = ref(self);
                battle = install(battle, host, passive, {
                    source: host,
                    scopes: [],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: false,
                }).state;
            }

            return { state: battle, value: undefined };
        },
    });
}
