import type { State as BattleState } from "../../../core/battle/index.js";
import type { Ref } from "../../../core/common/ref.js";
import { install, removeMatching, type Definition } from "../../../core/effect/index.js";
import { hasEffectiveEffect } from "../../../core/effects/abnormal/rules.js";
import { invisible } from "../../../core/effects/visibility.js";
import { cancelForUnit, hasAction } from "../../../core/unit/capability/action/index.js";
import { ref, type Unit } from "../../../core/unit/index.js";
import { periodicPassive } from "../common/periodic.js";

const visibleMode: Definition<object, Unit> = {
    id: "enemy/revealed-mode",
    group: null,
    initialize: () => ({}),
};

export function revealed(battle: BattleState, host: Ref<Unit>): boolean {
    return hasEffectiveEffect(battle, host, visibleMode);
}

export const modeHooks = periodicPassive("enemy/visibility-check", 9, (battle, self) => {
    if (!hasAction(self)) {
        return battle;
    }

    const host = ref(self);
    const visible = !hasEffectiveEffect(battle, host, invisible);
    if (visible === revealed(battle, host)) {
        return battle;
    }

    battle = cancelForUnit(battle, host, "MODE_CHANGED");

    return !visible
        ? removeMatching(battle, host, (e) => e.definition === visibleMode, "MODE_CHANGED")
        : install(battle, host, visibleMode, {
              source: host,
              scopes: [],
              enabled: true,
              resistable: false,
              durable: true,
              expiration: { type: "INFINITE" },
          }).state;
});
