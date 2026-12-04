import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as battleUnits from "../../../../../core/battle/unit-hook.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import {
    install,
    remove,
    setState,
    type Definition,
    forHost,
} from "../../../../../core/effect/index.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { Hooks } from "../../../../../core/hook.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import {
    hasClassification,
    matchesProfession,
} from "../../../../../core/unit/capability/classification/index.js";
import { hasLayer } from "../../../../../core/unit/capability/layer/index.js";
import { hasOccupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import {
    hasOffense,
    setAttackContribution,
    removeAttackContribution,
} from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/capability.js";
import {
    allowsRestrictions,
    hasTargetable,
} from "../../../../../core/unit/capability/targetable/capability.js";
import { hasVitality, isAlive } from "../../../../../core/unit/capability/vitality/index.js";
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

const recoveryId = "podenco/module-recovery";
const interval = secondsToTicks(0.2);

interface Recovery {
    readonly next: number;
    readonly present: boolean;
}

function recovery(
    parameters: Parameters,
): Definition<Recovery, units.Unit & skills.SkillCapability> {
    return {
        id: recoveryId,
        group: null,
        initialize: (battle) => ({ next: battle.tick + interval, present: false }),
        onEnable: (battle, self) =>
            setState(battle, ref(self), { next: battle.tick + interval, present: false }),
        onTick(battle, self) {
            if (battle.tick < self.state.next) {
                return battle;
            }

            const owner = self.ref.host.get(battle);
            if (
                owner?.lifecycle !== "ACTIVE" ||
                !hasOccupancy(owner) ||
                owner.occupancy.direction === null
            ) {
                return battle;
            }

            const inRange = targeting.inRange(
                owner.position,
                fromTiles(parameters.recoveryRange, owner.occupancy.direction),
            );
            const present = units
                .all(battle)
                .some(
                    (target) =>
                        target.lifecycle === "ACTIVE" &&
                        isPresent(target) &&
                        hasClassification(target) &&
                        target.definition.classification.side === "ENEMY" &&
                        hasLayer(target) &&
                        hasTargetable(target) &&
                        target.targetable.category === "DEFAULT" &&
                        hasVitality(target) &&
                        isAlive(target) &&
                        inRange(target),
                );
            battle = setState(battle, ref(self), { next: battle.tick + interval, present });

            if (present === self.state.present) {
                return battle;
            }

            return units.update(
                battle,
                self.ref.host,
                present
                    ? skills.setSpContribution("recoverySpeed", {
                          id: recoveryId,
                          group: null,
                          value: [modifier({ addition: parameters.recoverySpeed })],
                      })
                    : skills.removeSpContribution("recoverySpeed", recoveryId),
            );
        },
        onDisable: (battle, self) =>
            units.update(
                battle,
                self.ref.host,
                skills.removeSpContribution("recoverySpeed", recoveryId),
            ),
    };
}

export function hooks(parameters: Parameters) {
    const programs: ((battle: BattleState, source: Ref<units.Unit>) => BattleState)[] = [];
    if (parameters.gardener !== null) {
        const aura = gardener(parameters.gardener);
        programs.push(
            (battle, source) =>
                install(battle, source, aura, {
                    source,
                    scopes: [],
                    enabled: true,
                    resistable: false,
                    expiration: { type: "INFINITE" },
                }).state,
        );
    }
    if (parameters.recoverySpeed !== 0) {
        const module = recovery(parameters);
        programs.push((battle, source) => {
            const current = source.get(battle);

            return current !== undefined && skills.hasSkill(current)
                ? install(battle, ref(current), module, {
                      source,
                      scopes: [],
                      enabled: true,
                      resistable: false,
                      expiration: { type: "INFINITE" },
                  }).state
                : battle;
        });
    }

    if (programs.length === 0) {
        return Hooks.empty();
    }

    return Hooks.empty().set(units.entered, {
        id: "podenco/talents",
        priority: 0,
        invoke(battle, self) {
            const source = ref(self);

            for (const program of programs) {
                if (source.get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }

                battle = program(battle, source);
            }

            return { state: battle, value: undefined };
        },
    });
}
