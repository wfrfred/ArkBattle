import type { Restriction } from "../../../restriction.js";
import * as modifier from "../../../common/modifier.js";
import { reconcile, type Definition } from "../../../effect/index.js";
import * as vitality from "../../../unit/capability/vitality/index.js";
import { compose, optional, type Change } from "../../../unit/change.js";
import { update as updateUnit } from "../../../unit/operations.js";
import type { Unit } from "../../../unit/unit.js";
import { controlRestrictions, interruptForEffect } from "../restrictions.js";

export type FrozenDefinition = Definition<object, Unit>;

export const frozenRestriction: Restriction<unknown> = { allows: () => false };

const frozenControl = (key: string, enabled: boolean) =>
    controlRestrictions(key, enabled, frozenRestriction);

function frozenWithResistance(key: string, enabled: boolean): Change<Unit> {
    return compose(
        frozenControl(key, enabled),
        optional(
            vitality.hasVitality,
            enabled
                ? vitality.setContribution("resistance", {
                      id: key,
                      group: { id: "@control/frozen", priority: 0 },
                      value: [modifier.create({ addition: -15 })],
                  })
                : vitality.removeContribution("resistance", key),
        ),
    );
}

function createFrozen(
    id: string,
    changes: (key: string, enabled: boolean) => Change<Unit>,
): Definition<object, Unit> {
    return {
        id,
        group: null,
        initialize: () => ({}),
        onEnable(state, self) {
            state = updateUnit(state, self.ref.host, changes(`@effect/${self.id}/frozen`, true));
            state = reconcile(state, self.ref.host);

            return interruptForEffect(state, self);
        },
        onDisable(state, self) {
            state = updateUnit(state, self.ref.host, changes(`@effect/${self.id}/frozen`, false));

            return reconcile(state, self.ref.host);
        },
    };
}

export const frozenForEnemy: FrozenDefinition = createFrozen(
    "control/frozen/for-enemy",
    frozenWithResistance,
);

export const frozenHolder: FrozenDefinition = createFrozen(
    "control/frozen/holder",
    frozenWithResistance,
);

export const frozenForAlly: FrozenDefinition = createFrozen(
    "control/frozen/for-ally",
    frozenControl,
);

export const frozenDefinitions: readonly FrozenDefinition[] = [
    frozenForEnemy,
    frozenHolder,
    frozenForAlly,
];
