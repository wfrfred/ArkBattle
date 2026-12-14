import type { State as BattleState } from "../../../core/battle/index.js";
import * as increase from "../../../core/battle/resource/hp/increase.js";
import { create as modifier } from "../../../core/common/modifier.js";
import type { Ref } from "../../../core/common/ref.js";
import { composeEffect, type Definition } from "../../../core/effect/index.js";
import { hasEffectiveEffect } from "../../../core/effects/abnormal/rules.js";
import * as vitality from "../../../core/unit/capability/vitality/index.js";
import { compose, removeHook, setHook, update, type Unit } from "../../../core/unit/index.js";

export type HitCountDefinition = Definition<object, Unit & vitality.Vitality>;

export const hitCount: HitCountDefinition = {
    id: "hit-count",
    group: null,
    initialize: () => ({}),
    onEnable(battle, self) {
        const id = `@effect/${self.id}/hit-count`;
        const stopRecovery = { id, group: null, value: [modifier({ finalScaler: 0 })] };

        return update(
            battle,
            self.ref.host,
            compose(
                vitality.setContribution("recoverySpeed", stopRecovery),
                vitality.setContribution("recoveryRatio", stopRecovery),
                setHook(increase.receiving, {
                    id,
                    priority: 0,
                    invoke: (state, { forbidden }, current) => ({
                        state,
                        value:
                            current.type === "NORMAL" && forbidden.has("UNSPECIFIED")
                                ? { ...increase.fix(current), amount: 0 }
                                : increase.cancel(current, "UNSPECIFIED", forbidden),
                    }),
                }),
                setHook(vitality.lossCommitting, {
                    id,
                    priority: 3000,
                    invoke: (state, { previous, received }, current) => ({
                        state,
                        value: received.amount > 0 ? { ...previous, hp: previous.hp - 1 } : current,
                    }),
                }),
            ),
        );
    },
    onDisable(battle, self) {
        const id = `@effect/${self.id}/hit-count`;

        return update(
            battle,
            self.ref.host,
            compose(
                vitality.removeContribution("recoverySpeed", id),
                vitality.removeContribution("recoveryRatio", id),
                removeHook(increase.receiving, id),
                removeHook(vitality.lossCommitting, id),
            ),
        );
    },
};

const artsOrTrue: HitCountDefinition = {
    id: "hit-count/arts-or-true",
    group: null,
    initialize: () => ({}),
    onEnable: (battle, self) =>
        update(
            battle,
            self.ref.host,
            vitality.setRestriction({
                id: `@effect/${self.id}/arts-or-true`,
                group: null,
                value: {
                    allows: (_battle, { basis }) => basis.type === "ARTS" || basis.type === "TRUE",
                },
            }),
        ),
    onDisable: (battle, self) =>
        update(
            battle,
            self.ref.host,
            vitality.removeRestriction(`@effect/${self.id}/arts-or-true`),
        ),
};

export const artsHitCount = composeEffect(artsOrTrue, [hitCount]);

export function hasHitCount(battle: BattleState, host: Ref<Unit>): boolean {
    return hasEffectiveEffect(battle, host, hitCount);
}
