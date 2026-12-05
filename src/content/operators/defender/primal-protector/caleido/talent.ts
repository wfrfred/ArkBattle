import { create as modifier } from "../../../../../core/common/modifier.js";
import { Hooks } from "../../../../../core/hook.js";
import * as elemental from "../../../../../core/unit/capability/elemental/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { compose, entered, ref, update } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

const id = "caleido/artisans-aptitude";

export function talentHooks(talent: Parameters["talent"]): Hooks {
    if (talent === null) {
        return Hooks.empty();
    }

    const recovery = (type: elemental.Type) =>
        vitality.setContribution("recoveryRatio", {
            id,
            group: null,
            value: [
                modifier({
                    addition: type === "MANIA" ? talent.maniaRecoveryRatio : talent.recoveryRatio,
                }),
            ],
        });
    const clear = vitality.removeContribution("recoveryRatio", id);
    const maxHp = vitality.setMaxHpContribution({
        id,
        group: null,
        value: [modifier({ multiplier: talent.maxHp })],
    });

    return Hooks.empty()
        .set(entered, {
            id,
            priority: 0,
            invoke(battle, enteredUnit) {
                const self = ref(enteredUnit).get(battle);
                if (
                    self === undefined ||
                    !elemental.hasElemental(self) ||
                    !vitality.hasVitality(self)
                ) {
                    return { state: battle, value: undefined };
                }

                const current = elemental.getRecovery(self);

                return {
                    state: update(
                        battle,
                        ref(self),
                        compose(maxHp, current === null ? clear : recovery(current.type)),
                    ),
                    value: undefined,
                };
            },
        })
        .set(elemental.recoveryStarted, {
            id,
            priority: 0,
            invoke(battle, { host }) {
                // Higher-priority callbacks may have changed or finished recovery.
                const self = host.get(battle);
                const current = self === undefined ? null : elemental.getRecovery(self);

                return {
                    state:
                        self !== undefined && vitality.hasVitality(self) && current !== null
                            ? update(battle, ref(self), recovery(current.type))
                            : battle,
                    value: undefined,
                };
            },
        })
        .set(elemental.recoveryEnded, {
            id,
            priority: 0,
            invoke(battle, { host }) {
                const self = host.get(battle);

                return {
                    state:
                        self !== undefined &&
                        vitality.hasVitality(self) &&
                        !elemental.isRecovering(self)
                            ? update(battle, ref(self), clear)
                            : battle,
                    value: undefined,
                };
            },
        });
}
