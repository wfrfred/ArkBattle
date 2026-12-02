import { create as modifier } from "../../../../../core/common/modifier.js";
import { install } from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import * as action from "../../../../../core/unit/capability/action/index.js";
import { blocker } from "../../../../../core/unit/capability/blocking/index.js";
import * as range from "../../../../../core/unit/capability/range/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import {
    setTauntContribution,
    removeTauntContribution,
} from "../../../../../core/unit/capability/targetable/capability.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { compose, entered, ref, update } from "../../../../../core/unit/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { createMeleeAttack } from "../../../melee-attack.js";
import type { Operator } from "../../../operator.js";
import { baseUnit } from "../../../standard.js";
import { selectNormalMeleeTargets } from "../../../targeting.js";
import { protectionAura } from "./effect.js";
import { operatorId, type Parameters } from "./parameters.js";

export type Bison = Operator & action.ActionCapability<Bison> & skills.SkillCapability<Bison>;

function createSkill(skill: Parameters["skill"]): skills.Definition<object, object, Bison> {
    const { id, sp, trigger, cost, durationTicks, defense, formation } = skill;
    const aura =
        formation === null
            ? null
            : protectionAura(
                  "bison/formation",
                  formation.range,
                  modifier({ multiplier: formation.defense }),
                  false,
                  false,
              );
    const bonus = vitality.setContribution("defense", {
        id,
        group: null,
        value: [modifier({ multiplier: defense })],
    });

    return {
        id,
        sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger,
            requirement: cost,
            cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks } }),
            onStart(state, host, activation) {
                if (formation === null || aura === null) {
                    return update(state, host, bonus);
                }

                state = update(
                    state,
                    host,
                    compose(
                        compose(bonus, range.setTiles([])),
                        compose(
                            setTauntContribution({
                                id,
                                group: null,
                                value: [modifier({ addition: formation.taunt })],
                            }),
                            action.setRestriction({
                                id,
                                group: null,
                                value: { allows: () => false },
                            }),
                        ),
                    ),
                );
                state = action.cancelForUnit(state, host, "MODE_CHANGED");

                if (skills.ref(activation).get(state)?.lifecycle !== "ACTIVE") {
                    return state;
                }

                return install(state, host, aura, {
                    source: host,
                    scopes: [skills.ref(activation)],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }).state;
            },
            onEnd(state, host) {
                const unit = host.get(state);
                const clear = vitality.removeContribution("defense", id);
                state =
                    unit === undefined
                        ? state
                        : update(
                              state,
                              host,
                              formation === null
                                  ? clear
                                  : compose(
                                        compose(clear, range.setTiles(unit.definition.range.tiles)),
                                        compose(
                                            removeTauntContribution(id),
                                            action.removeRestriction(id),
                                        ),
                                    ),
                          );
                const current = host.get(state);

                return formation !== null && current?.lifecycle === "ACTIVE"
                    ? action.clearCooldown(
                          state,
                          action.ref(current.action.actions.get("normal-attack")!),
                      )
                    : state;
            },
        },
    };
}

export function create(parameters: Parameters) {
    const { attributes, talent, blockedDefense } = parameters;
    const normal = createMeleeAttack(
        {
            type: "ATTACK_SPEED",
            beginTicks: 0,
            durationTicks: 35,
            releaseTicks: 16,
            minScale: 0.1,
            maxScale: 2,
        },
        (battle, source) => selectNormalMeleeTargets(battle, source, source.range.tiles, 1),
    );
    const aura =
        talent === null
            ? null
            : protectionAura(
                  "bison/cross-cover",
                  talent.range,
                  modifier({ addition: talent.defense }),
                  true,
                  !talent.allProfessions,
              );

    return {
        ...baseUnit(operatorId, { profession: "DEFENDER", subProfession: "PROTECTOR" }, parameters),
        action: {
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [normal],
        },
        skill: { definition: createSkill(parameters.skill) },
        hooks: Hooks.empty().set(entered, {
            id: "bison/deployment",
            priority: 0,
            invoke(state, self) {
                if (!vitality.hasVitality(self)) {
                    return { state, value: undefined };
                }

                const host = ref(self);
                state = update(
                    state,
                    host,
                    compose(
                        vitality.setContribution("defense", {
                            id: "bison/cross-cover/self",
                            group: null,
                            value: [modifier({ addition: talent?.defense ?? 0 })],
                        }),
                        vitality.setContribution("defense", {
                            id: "bison/blocked-defense",
                            group: null,
                            value: (_battle, target) =>
                                blocker.hasBlocker(target) && target.blocker.relations.length > 0
                                    ? [modifier({ multiplier: blockedDefense })]
                                    : [],
                        }),
                    ),
                );

                return {
                    state:
                        aura === null
                            ? state
                            : install(state, host, aura, {
                                  source: host,
                                  scopes: [],
                                  expiration: { type: "INFINITE" },
                                  enabled: true,
                              }).state,
                    value: undefined,
                };
            },
        }),
    } satisfies Bison["definition"];
}
