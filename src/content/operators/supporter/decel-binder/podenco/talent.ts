import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as battleUnits from "../../../../../core/battle/unit-hook.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { install, remove, type Definition, forHost } from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import {
    hasClassification,
    matchesProfession,
} from "../../../../../core/unit/capability/classification/index.js";
import { hasLayer } from "../../../../../core/unit/capability/layer/index.js";
import {
    hasOffense,
    setAttackContribution,
    removeAttackContribution,
} from "../../../../../core/unit/capability/offense/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/capability.js";
import {
    allowsRestrictions,
    hasTargetable,
} from "../../../../../core/unit/capability/targetable/capability.js";
import * as units from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

const id = "podenco/gardener";

function gardener(talent: NonNullable<Parameters["gardener"]>): Definition<object, units.Unit> {
    const grantSpeed: (
        battle: BattleState,
        host: Ref<units.Unit>,
        contributionId: string,
    ) => BattleState =
        talent.speed === 0
            ? (battle) => battle
            : (battle, host, contributionId) => {
                  const current = host.get(battle);

                  return current !== undefined && actions.hasAction(current)
                      ? units.update(
                            battle,
                            ref(current),
                            actions.setSpeedContribution({
                                id: contributionId,
                                group: null,
                                value: [modifier({ addition: talent.speed })],
                            }),
                        )
                      : battle;
              };
    const revokeSpeed: typeof grantSpeed =
        talent.speed === 0
            ? (battle) => battle
            : (battle, host, contributionId) => {
                  const current = host.get(battle);

                  return current !== undefined && actions.hasAction(current)
                      ? units.update(
                            battle,
                            ref(current),
                            actions.removeSpeedContribution(contributionId),
                        )
                      : battle;
              };

    const child: Definition<object, units.Unit> = {
        id,
        group: { id, type: "DEFAULT", priority: -1 },
        initialize: () => ({}),
        onEnable(battle, self) {
            const target = self.ref.host.get(battle);
            const contributionId = `${id}/${self.id}`;
            if (target !== undefined && hasOffense(target)) {
                battle = units.update(
                    battle,
                    ref(target),
                    setAttackContribution({
                        id: contributionId,
                        group: null,
                        value: [modifier({ multiplier: talent.attack })],
                    }),
                );
            }

            return grantSpeed(battle, self.ref.host, contributionId);
        },
        onDisable(battle, self) {
            const target = self.ref.host.get(battle);
            const contributionId = `${id}/${self.id}`;
            if (target !== undefined && hasOffense(target)) {
                battle = units.update(
                    battle,
                    ref(target),
                    removeAttackContribution(contributionId),
                );
            }

            return revokeSpeed(battle, self.ref.host, contributionId);
        },
    };

    return {
        id: `${id}/aura`,
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const hookId = `${id}/${self.id}`;

            function apply(state: BattleState, candidate: units.Unit): BattleState {
                const source = self.ref.host.get(state);
                const target = ref(candidate).get(state);
                if (
                    source?.lifecycle !== "ACTIVE" ||
                    !hasClassification(source) ||
                    ref(self).get(state)?.lifecycle !== "ACTIVE" ||
                    target?.lifecycle !== "ACTIVE" ||
                    !isPresent(target) ||
                    !hasClassification(target) ||
                    target.definition.classification.side !==
                        source.definition.classification.side ||
                    !matchesProfession(target, ["SUPPORTER"], false) ||
                    !hasLayer(target) ||
                    !hasTargetable(target) ||
                    target.targetable.category !== "DEFAULT" ||
                    !allowsRestrictions(state, source)(target) ||
                    forHost(state, ref(target)).some(
                        (effect) => effect.definition === child && effect.source === self.ref.host,
                    )
                ) {
                    return state;
                }

                return install(state, ref(target), child, {
                    source: self.ref.host,
                    scopes: [ref(self)],
                    enabled: true,
                    resistable: false,
                    expiration: { type: "INFINITE" },
                }).state;
            }

            // GlobalAuraAbility with forceTick=0 samples existing units and new births.
            battle = battleUnits.setHook(battle, battleUnits.entered, {
                id: hookId,
                priority: 0,
                invoke: (state, target) => ({ state: apply(state, target), value: undefined }),
            });

            for (const target of units.all(battle)) {
                battle = apply(battle, target);
            }

            return battle;
        },
        onDisable(battle, self) {
            battle = battleUnits.removeHook(battle, battleUnits.entered, `${id}/${self.id}`);

            for (const unit of units.all(battle)) {
                for (const effect of forHost(battle, ref(unit))) {
                    if (effect.definition === child && effect.source === self.ref.host) {
                        battle = remove(battle, ref(effect), "AURA_ENDED");
                    }
                }
            }

            return battle;
        },
    };
}

export function hooks({ gardener: talent }: Parameters) {
    if (talent === null) {
        return Hooks.empty();
    }

    const aura = gardener(talent);

    return Hooks.empty().set(units.entered, {
        id: "podenco/talents",
        priority: 0,
        invoke(battle, self) {
            const source = ref(self);

            return {
                state:
                    source.get(battle)?.lifecycle === "ACTIVE"
                        ? install(battle, source, aura, {
                              source,
                              scopes: [],
                              enabled: true,
                              resistable: false,
                              expiration: { type: "INFINITE" },
                          }).state
                        : battle,
                value: undefined,
            };
        },
    });
}
