import { inCategories } from "../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import { Hooks } from "../../../../core/hook.js";
import { side } from "../../../../core/unit/capability/classification/index.js";
import { isPresent } from "../../../../core/unit/capability/presence/index.js";
import { allowsRestrictions } from "../../../../core/unit/capability/targetable/capability.js";
import {
    living,
    removeContribution,
    setContribution,
} from "../../../../core/unit/capability/vitality/index.js";
import { all, compose, entered, ref, update } from "../../../../core/unit/index.js";
import { confinement, liberate, libertyAttack } from "../../mechanics/confinement.js";
import type { Parameters } from "./parameters.js";

export function uprising(parameters: Parameters): Hooks {
    const id = "recidivist/defense";
    const defense = setContribution("defense", {
        id,
        group: null,
        value: [modifier({ addition: parameters.defenseBonus })],
    });
    const liberty = compose(
        removeContribution("defense", id),
        libertyAttack(parameters.confinement.attackBonus),
    );

    return Hooks.empty()
        .set(entered, {
            id,
            priority: 0,
            invoke: (battle, self) => ({
                state: living(self) ? update(battle, ref(self), defense) : battle,
                value: undefined,
            }),
        })
        .merge(
            confinement(parameters.confinement, (battle, host) => {
                battle = update(battle, host, liberty);
                const self = host.get(battle)!;
                const targets = all(battle)
                    .filter(living)
                    .filter(side(self.side.value))
                    .filter(isPresent)
                    .filter(inCategories(["DEFAULT"]))
                    .filter(allowsRestrictions(battle, self))
                    .filter((target) => target.ref !== host)
                    .map(ref)
                    .toArray();

                for (const target of targets) {
                    battle = liberate(battle, target);
                }

                return battle;
            }),
        );
}
