import type { InitialCard } from "../../../core/battle/index.js";
import * as cards from "../../../core/battle/deployment/deck/card/index.js";
import { associatedCard } from "./summon-owner.js";
import { Hooks } from "../../../core/hook.js";
import { deploymentOf } from "../../../core/unit/capability/classification/index.js";
import { hasDeployable } from "../../../core/unit/capability/deployable/index.js";
import { entered, ref } from "../../../core/unit/index.js";

export interface Loadout<D extends cards.UnitDefinition = cards.UnitDefinition> {
    readonly unitDefinition: D;
    readonly associatedCards: readonly InitialCard[];
}

export function withStandaloneSupply<D extends cards.UnitDefinition>({
    unitDefinition,
    associatedCards,
}: Loadout<D>): D {
    if (associatedCards.length === 0) {
        return unitDefinition;
    }

    const hooks = Hooks.empty().set(entered, {
        id: "summon/standalone",
        priority: 0,
        invoke(battle, self) {
            const deployment = deploymentOf(self);
            if (deployment === null || !hasDeployable(self) || self.deployable.card !== null) {
                return { state: battle, value: undefined };
            }

            const owner = { type: "UNIT", reference: ref(self) } satisfies cards.Owner;

            for (const input of associatedCards) {
                if (owner.reference.get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }

                if (associatedCard(battle, owner, input.unitDefinition.id) !== undefined) {
                    continue;
                }

                const created = cards.initialize(battle, deployment, input, owner);
                battle = cards.add(created.state, created.value);
            }

            return { state: battle, value: undefined };
        },
    });

    return { ...unitDefinition, hooks: hooks.merge(unitDefinition.hooks) };
}
