import type { Ref } from "../../common/ref.js";
import type { State as BattleState } from "../../battle/state.js";
import type { Restriction } from "../../restriction.js";
import { reconcile, type Definition } from "../../effect/index.js";
import { compose, optional, update, type Change, type Unit } from "../../unit/index.js";
import * as blockable from "../../unit/capability/blocking/blockable/blockable.js";
import * as elemental from "../../unit/capability/elemental/index.js";
import * as targetable from "../../unit/capability/targetable/capability.js";
import * as vitality from "../../unit/capability/vitality/index.js";
import { controlRestrictions, interruptActions } from "./restrictions.js";
import { untargetableRestriction } from "../visibility.js";
import { immunity, hasEffectiveEffect, type ImmunityDefinition } from "./rules.js";

export const sleepRestriction: Restriction<unknown> = { allows: () => false };

export const sleepTargetRestriction: targetable.Restriction = {
    allows: untargetableRestriction.allows,
};

export const sleepHpDamageRestriction: vitality.Restriction = {
    allows: (_battle, { request }) => request.nature === "LOSS",
};

export const sleepEpDamageRestriction: elemental.DamageRestriction = {
    allows: () => false,
};

export type SleepDefinition = Definition<object, Unit>;

export const sleep: SleepDefinition = {
    id: "control/sleep",
    group: null,
    initialize: () => ({}),
    onEnable(state, self) {
        const host = self.ref.host;
        const id = `@effect/${self.id}/sleep`;
        state = update(state, host, restrictions(id, true));
        state = reconcile(state, host);

        return interruptActions(state, host, (battle) => isSleeping(battle, host));
    },
    onDisable(state, self) {
        const host = self.ref.host;
        state = update(state, host, restrictions(`@effect/${self.id}/sleep`, false));

        return reconcile(state, host);
    },
};

export function isSleeping(battle: BattleState, host: Ref<Unit>): boolean {
    return hasEffectiveEffect(battle, host, sleep);
}

function restrictions(id: string, enabled: boolean): Change<Unit> {
    return compose(
        controlRestrictions(id, enabled, sleepRestriction),
        optional(
            blockable.hasBlockable,
            enabled
                ? blockable.setRestriction({ id, group: null, value: sleepRestriction })
                : blockable.removeRestriction(id),
        ),
        optional(
            targetable.hasTargetable,
            enabled
                ? targetable.setRestriction({ id, group: null, value: sleepTargetRestriction })
                : targetable.removeRestriction(id),
        ),
        optional(
            vitality.hasVitality,
            enabled
                ? vitality.setRestriction({ id, group: null, value: sleepHpDamageRestriction })
                : vitality.removeRestriction(id),
        ),
        optional(
            elemental.hasElemental,
            enabled
                ? elemental.setRestriction("damageRestrictions", {
                      id,
                      group: null,
                      value: sleepEpDamageRestriction,
                  })
                : elemental.removeRestriction("damageRestrictions", id),
        ),
    );
}

export const sleepImmunity: ImmunityDefinition = immunity("immunity/sleep", [sleep.id]);
