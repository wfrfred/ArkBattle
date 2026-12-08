import { create as modifier } from "../../../../core/common/modifier.js";
import { Hooks } from "../../../../core/hook.js";
import { hasSide } from "../../../../core/unit/capability/classification/index.js";
import * as skills from "../../../../core/unit/capability/skill/index.js";
import { entered, ref, update } from "../../../../core/unit/index.js";
import { exists } from "./alchemy-unit.js";

export function alcX(recovery: number | null) {
    const hooks = Hooks.empty();

    return recovery === null
        ? hooks
        : hooks.set(entered, {
              id: "alc-x/recovery",
              priority: 0,
              invoke(battle, self) {
                  return {
                      state: skills.hasSkill(self)
                          ? update(
                                battle,
                                ref(self),
                                skills.setSpContribution("recoverySpeed", {
                                    id: "alc-x/recovery",
                                    group: null,
                                    value: (state, unit) =>
                                        hasSide(unit) && exists(state, unit)
                                            ? [modifier({ addition: recovery })]
                                            : [],
                                }),
                            )
                          : battle,
                      value: undefined,
                  };
              },
          });
}
