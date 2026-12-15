import type { State as BattleState } from "../../battle/state.js";
import type { Ref } from "../../common/ref.js";
import { update as updateUnit } from "../../unit/operations.js";
import type { Definition } from "../../effect/definition.js";
import type { Unit } from "../../unit/unit.js";
import * as action from "../../unit/capability/action/capability.js";
import { optional } from "../../unit/change.js";
import * as units from "../../unit/query.js";
import { isInvincible } from "../protection/status.js";
import { interruptActions } from "./restrictions.js";
import {
    anti,
    hasEffectiveEffect,
    immunity,
    type AntiDefinition,
    type ImmunityDefinition,
} from "./rules.js";

export type DisarmDefinition = Definition<object, Unit>;

export type ForceDisarmDefinition = Definition<object, Unit>;

export function isDisarmed(battle: BattleState, host: Ref<Unit>): boolean {
    return hasEffectiveEffect(battle, host, disarm) && !isInvincible(battle, host);
}

export function isForceDisarmed(battle: BattleState, host: Ref<Unit>): boolean {
    return hasEffectiveEffect(battle, host, forceDisarm);
}

export const disarmRestriction: action.Restriction = {
    allows: (battle, { self, definition }) =>
        !definition.normalAttack || !isDisarmed(battle, units.ref(self)),
};

const forceDisarmRestriction: action.Restriction = {
    allows: (battle, { self, definition }) =>
        !definition.normalAttack || !isForceDisarmed(battle, units.ref(self)),
};

function createDisarm(id: string, restriction: action.Restriction): DisarmDefinition {
    return {
        id,
        group: null,
        initialize: () => ({}),
        onEnable(state, self) {
            const host = self.ref.host;
            state = updateUnit(
                state,
                host,
                optional(
                    action.hasAction,
                    action.setRestriction({
                        id: `@effect/${self.id}/disarm`,
                        value: restriction,
                        group: null,
                    }),
                ),
            );

            return interruptActions(
                state,
                host,
                (battle, context) =>
                    context.self.lifecycle === "ACTIVE" && !restriction.allows(battle, context),
            );
        },
        onDisable: (state, self) =>
            updateUnit(
                state,
                self.ref.host,
                optional(action.hasAction, action.removeRestriction(`@effect/${self.id}/disarm`)),
            ),
    };
}

export const disarm: DisarmDefinition = {
    ...createDisarm("control/disarm", disarmRestriction),
    canEnable: (battle, self) => !isInvincible(battle, self.ref.host),
};

export const forceDisarm: ForceDisarmDefinition = createDisarm(
    "control/force-disarm",
    forceDisarmRestriction,
);

export const disarmImmunity: ImmunityDefinition = immunity("immunity/disarm", [disarm.id]);

export const disarmAnti: AntiDefinition = anti("anti/disarm", [disarm.id]);
