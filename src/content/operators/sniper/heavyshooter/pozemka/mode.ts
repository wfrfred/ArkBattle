import { ref } from "../../../../../core/common/ref.js";
import type * as skills from "../../../../../core/unit/capability/skill/index.js";
import { update, type Change } from "../../../../../core/unit/index.js";
import { resetAttack, type Attack } from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import type { Gunner } from "./attack.js";
import { synchronize } from "./summons/link.js";

type Control =
    | {
          readonly trigger: "AUTO" | "MANUAL";
          readonly startupTicks: number;
          readonly duration: skills.DurationDefinition;
      }
    | { readonly trigger: "CONTENT" };

export function mode(
    { id, sp, cost }: { id: string; sp: skills.SpDefinition | null; cost: number },
    control: Control,
    attack: Attack<object, object, Gunner>,
    enable: Change<Gunner>,
    disable: Change<Gunner>,
) {
    const opening =
        control.trigger === "CONTENT"
            ? null
            : startup.create(attack.id + "-startup", control.startupTicks);
    const skill: skills.Definition<object, object, Gunner> = {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: control.trigger,
            startup: opening?.id ?? null,
            requirement: cost,
            cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: control.trigger === "CONTENT" ? { type: "INFINITE" } : control.duration,
            }),
            onStart(battle, host, active) {
                battle = resetAttack(battle, host, attack);

                if (
                    host.get(battle)?.lifecycle !== "ACTIVE" ||
                    ref(active).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    return battle;
                }

                battle = update(battle, host, enable);

                return control.trigger === "CONTENT"
                    ? battle
                    : synchronize(battle, host, ref(active));
            },
            onEnd(battle, host) {
                return resetAttack(update(battle, host, disable), host, "normal-attack");
            },
        },
    };

    return {
        skill,
        definitions: opening === null ? [attack] : [opening, attack],
        active: [attack.id],
    };
}
