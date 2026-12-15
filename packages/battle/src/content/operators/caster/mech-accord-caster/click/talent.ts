import * as modifier from "../../../../../core/common/modifier.js";
import { Hooks } from "../../../../../core/hook.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { entered, ref, update } from "../../../../../core/unit/index.js";

export function hooks(attackSpeed: number) {
    if (attackSpeed === 0) {
        return Hooks.empty();
    }

    return Hooks.empty().set(entered, {
        id: "click/talent",
        priority: 0,
        invoke(battle, unit) {
            return {
                state: actions.hasAction(unit)
                    ? update(
                          battle,
                          ref(unit),
                          actions.setSpeedContribution({
                              id: "click/talent",
                              group: null,
                              value: [modifier.create({ addition: attackSpeed })],
                          }),
                      )
                    : battle,
                value: undefined,
            };
        },
    });
}
