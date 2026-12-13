import { heal } from "../../../../core/battle/resource/hp/healing/index.js";
import { ref, remove, type Definition, type Effect } from "../../../../core/effect/index.js";
import { isUndead, shelter } from "../../../../core/effects/protection/index.js";
import { Hooks } from "../../../../core/hook.js";
import { compose, removeHook, setHook, update, type Unit } from "../../../../core/unit/index.js";
import * as vitality from "../../../../core/unit/capability/vitality/index.js";
import { value, type Blackboard } from "../../../../data/blackboard.js";
import { belowHp, vitalityPassive } from "./effect.js";

export function resolveShelter(board: Blackboard) {
    return {
        threshold: value(board, "hp_ratio"),
        ratio: value(board, "damage_resistance"),
    };
}

export function lowHpShelter(parameters: ReturnType<typeof resolveShelter> | null): Hooks {
    return parameters === null
        ? Hooks.empty()
        : vitalityPassive(
              "soloblade/module-shelter",
              belowHp(parameters.threshold, shelter(parameters.ratio)),
          );
}

function recoverAfterLoss(
    self: Effect<object, Unit & vitality.Vitality>,
    ratio: number,
    { request, received }: vitality.LossCommittingContext,
): vitality.LossCommittedHook {
    const host = self.ref.host;

    return {
        id: `@effect/${self.id}/last-stand`,
        priority: 0,
        // Nested losses can commit before the protected request.
        accepts: (_battle, context) => context.request === request && context.received === received,
        invoke(battle) {
            battle = remove(battle, ref(self));
            const current = host.get(battle);
            if (current?.lifecycle !== "ACTIVE") {
                return { state: battle, value: undefined };
            }

            const maxHp = vitality.resolveMaxHp(current.definition.vitality, current.vitality);
            const healed = heal(battle, {
                source: host,
                target: host,
                parameters: { power: maxHp * ratio, multiplier: 1 },
            });

            return { state: healed.state, value: undefined };
        },
    };
}

export function lastStand(ratio: number | null): Hooks {
    if (ratio === null) {
        return Hooks.empty();
    }

    const protection: Definition<object, Unit & vitality.Vitality> = {
        id: "soloblade/last-stand",
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const host = self.ref.host;
            const id = `@effect/${self.id}/last-stand`;

            return update(
                battle,
                host,
                setHook(vitality.lossCommitting, {
                    id,
                    priority: 0,
                    invoke(battle, context, pending) {
                        if (pending.hp > 0 || isUndead(battle, host)) {
                            return { state: battle, value: pending };
                        }

                        const target = host.get(battle)!;
                        const limit = vitality.resolveMaxMinusHp(
                            target.definition.vitality,
                            target.vitality,
                        );
                        const recover = setHook(
                            vitality.lossCommitted,
                            recoverAfterLoss(self, ratio, context),
                        );

                        return {
                            state: update(
                                battle,
                                host,
                                compose(removeHook(vitality.lossCommitting, id), recover),
                            ),
                            value: {
                                hp: 1,
                                minusHp:
                                    limit > 0
                                        ? Math.min(pending.minusHp, Math.max(0, limit - 1))
                                        : pending.minusHp,
                            },
                        };
                    },
                }),
            );
        },
        onDisable(battle, self) {
            const id = `@effect/${self.id}/last-stand`;

            return update(
                battle,
                self.ref.host,
                compose(
                    removeHook(vitality.lossCommitting, id),
                    removeHook(vitality.lossCommitted, id),
                ),
            );
        },
    };

    return vitalityPassive(protection.id, protection);
}
