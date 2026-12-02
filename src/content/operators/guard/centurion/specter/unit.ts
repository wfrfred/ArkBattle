import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { install } from "../../../../../core/effect/index.js";
import { stun } from "../../../../../core/effects/control.js";
import { Hooks } from "../../../../../core/hook.js";
import type { ActionCapability } from "../../../../../core/unit/capability/action/index.js";
import { blocker, blockable } from "../../../../../core/unit/capability/blocking/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import {
    compose,
    entered,
    ref,
    setHook,
    removeHook,
    update,
} from "../../../../../core/unit/index.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { createMeleeAttack } from "../../../melee-attack.js";
import type { Operator } from "../../../operator.js";
import { baseUnit } from "../../../standard.js";
import { selectNormalMeleeTargets } from "../../../targeting.js";
import { abyssalAura } from "./effect.js";
import { operatorId, type Parameters } from "./parameters.js";

export type Specter = Operator & ActionCapability<Specter> & skills.SkillCapability<Specter>;

function createSkill(skill: Parameters["skill"]): skills.Definition<object, object, Specter> {
    const { id, sp, trigger, cost, durationTicks, attack, stunTicks } = skill;
    const bonus = offense.setAttackContribution({
        id,
        group: null,
        value: [modifier({ multiplier: attack })],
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
            onStart(state, host) {
                return update(
                    state,
                    host,
                    stunTicks === null
                        ? bonus
                        : compose(
                              bonus,
                              setHook(vitality.lossCommitting, {
                                  id,
                                  priority: -10000,
                                  invoke(battle, context, pending) {
                                      const unit = context.request.target.get(battle);
                                      if (unit === undefined) {
                                          return { state: battle, value: pending };
                                      }

                                      const maxMinusHp = vitality.resolveMaxMinusHp(
                                          unit.definition.vitality,
                                          unit.vitality,
                                      );

                                      return {
                                          state: battle,
                                          value: {
                                              hp: Math.max(1, pending.hp),
                                              minusHp: Math.min(
                                                  pending.minusHp,
                                                  Math.max(0, maxMinusHp - 1),
                                              ),
                                          },
                                      };
                                  },
                              }),
                          ),
                );
            },
            onEnd(state, host) {
                state = update(
                    state,
                    host,
                    stunTicks === null
                        ? offense.removeAttackContribution(id)
                        : compose(
                              offense.removeAttackContribution(id),
                              removeHook(vitality.lossCommitting, id),
                          ),
                );

                return stunTicks === null || host.get(state)?.lifecycle !== "ACTIVE"
                    ? state
                    : install(state, host, stun, {
                          source: host,
                          scopes: [],
                          expiration: { type: "DEADLINE", tick: state.tick + stunTicks },
                          enabled: true,
                      }).state;
            },
        },
    };
}

export function create(parameters: Parameters) {
    const { attributes, maxHpBonus, recoveryRatio, blockedAttackScale, abyssalDamageScale } =
        parameters;
    const normal = createMeleeAttack(
        {
            type: "ATTACK_SPEED",
            beginTicks: 0,
            durationTicks: 30,
            releaseTicks: 13,
            minScale: 0.1,
            maxScale: 2,
        },
        (battle, source) =>
            selectNormalMeleeTargets(
                battle,
                source,
                source.range.tiles,
                Math.max(1, blocker.resolveCapacity(source.definition.blocker, source.blocker)),
                (left, right) => left.ref.id - right.ref.id,
            ),
    );
    const aura = abyssalDamageScale === 1 ? null : abyssalAura(abyssalDamageScale);

    return {
        ...baseUnit(operatorId, { profession: "GUARD", subProfession: "CENTURION" }, parameters),
        action: {
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            definitions: [normal],
        },
        skill: { definition: createSkill(parameters.skill) },
        hooks: Hooks.empty()
            .set(entered, {
                id: "specter/regeneration",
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
                            vitality.setMaxHpContribution({
                                id: "specter/regeneration",
                                group: null,
                                value: [modifier({ multiplier: maxHpBonus })],
                            }),
                            vitality.setContribution("recoveryRatio", {
                                id: "specter/regeneration",
                                group: null,
                                value: [modifier({ addition: recoveryRatio })],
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
            })
            .set(damage.sourceFormula, {
                id: "specter/blocked-attack",
                priority: 0,
                accepts(state, { request }) {
                    const target = request.target.get(state);

                    return (
                        request.nature !== "LOSS" &&
                        target !== undefined &&
                        ((blocker.hasBlocker(target) && target.blocker.relations.length > 0) ||
                            (blockable.hasBlockable(target) && target.blockable.relation !== null))
                    );
                },
                invoke: (state, _context, value) => ({
                    state,
                    value: {
                        ...value,
                        attack: {
                            ...value.attack,
                            multiplier: value.attack.multiplier * blockedAttackScale,
                        },
                    },
                }),
            }),
    } satisfies Specter["definition"];
}
