import { blocked } from "../../../../../core/battle/blocking/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import type { Definition } from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import { hasBlocker } from "../../../../../core/unit/capability/blocking/blocker/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { ref, update, type Unit } from "../../../../../core/unit/index.js";
import { vitalityPassive } from "../effect.js";
import type { Parameters } from "./parameters.js";

export function regeneration(recovery: Parameters["recovery"]): Hooks {
    if (recovery === null) {
        return Hooks.empty();
    }

    const { threshold, speed } = recovery;
    const bonus = [modifier({ addition: speed })];
    const effect: Definition<object, Unit & vitality.Vitality> = {
        id: "hellagur/regeneration",
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            return update(
                battle,
                self.ref.host,
                vitality.setContribution("recoverySpeed", {
                    id: `@effect/${self.id}/regeneration`,
                    group: null,
                    value: (battle, host) =>
                        (hasBlocker(host) && blocked(battle, ref(host)).length === 0) ||
                        (threshold !== null && vitality.hpRatio(host) <= threshold)
                            ? bonus
                            : [],
                }),
            );
        },
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.removeContribution("recoverySpeed", `@effect/${self.id}/regeneration`),
            ),
    };

    return vitalityPassive(effect.id, effect);
}
