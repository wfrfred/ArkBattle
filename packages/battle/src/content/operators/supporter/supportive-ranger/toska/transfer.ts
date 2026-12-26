import type { State as BattleState } from "../../../../../core/battle/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { TICKS_PER_SECOND } from "../../../../../core/tick.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import {
    canReceiveHp,
    living,
    type Vitality,
} from "../../../../../core/unit/capability/vitality/index.js";
import {
    optional,
    setHook,
    removeHook,
    update,
    type Unit,
} from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";
import { allies, hasActiveSkill, inRange, type Talents } from "./talent.js";
import type { Toska } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S3" }>;

type Target = Unit & Vitality & offense.Offense;

const markId = "toska/s3-trigger";
const bonusId = "toska/s3-attack";

function group(unit: Unit) {
    if (!hasActiveSkill(unit)) {
        return 2;
    }

    return unit.skill.activation === null ? 0 : 1;
}

function ratio(battle: BattleState, unit: Unit) {
    if (!skills.hasSkill(unit) || !skills.hasSp(unit)) {
        return 0;
    }

    const capacity = skills.resolveSpCapacity(battle, unit);

    return capacity > 0 ? unit.skill.sp.value / capacity : 0;
}

function bonus(
    skill: Skill,
): effects.Definition<{ readonly next: number; readonly amount: number }, Target> {
    function apply(id: number, multiplier: number) {
        return offense.setAttackContribution({
            id: `@effect/${id}/attack`,
            group: null,
            value: [modifier({ multiplier })],
        });
    }

    return {
        id: bonusId,
        group: null,
        initialize: (battle) => ({ next: battle.tick + TICKS_PER_SECOND, amount: skill.bonus }),
        onEnable: (battle, self) =>
            update(battle, self.ref.host, apply(self.id, self.state.amount)),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                offense.removeAttackContribution(`@effect/${self.id}/attack`),
            ),
        onTick(battle, self) {
            if (battle.tick < self.state.next) {
                return battle;
            }

            const amount = Math.max(0, self.state.amount - skill.decay);
            battle = effects.setState(battle, ref(self), {
                amount,
                next: battle.tick + TICKS_PER_SECOND,
            });

            return update(battle, self.ref.host, apply(self.id, amount));
        },
    };
}

function refresh(battle: BattleState, source: Ref<Toska>, target: Ref<Target>, skill: Skill) {
    battle = effects.removeMatching(
        battle,
        target,
        (e) => e.definition.id === bonusId && e.source === source,
        "REFRESH",
    );

    return effects.install(battle, target, bonus(skill), {
        source,
        scopes: [],
        expiration: { type: "DEADLINE", tick: battle.tick + skill.bonusTicks },
        enabled: true,
        resistable: false,
        durable: target !== source,
    }).state;
}

function mark(
    source: Ref<Toska>,
    skill: Skill,
    talents: Talents,
): effects.Definition<{ readonly next: number }, Target> {
    return {
        id: markId,
        group: { id: markId, type: "UNIQUE", partition: (_state, owner) => owner },
        initialize: (battle) => ({ next: battle.tick + TICKS_PER_SECOND }),
        onInstall: (battle) => talents.applied(battle, source),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                optional(
                    skills.hasSkill,
                    setHook(skills.activationStarted, {
                        id: `@effect/${self.id}/skill`,
                        priority: 0,
                        invoke: (state) => ({
                            state: effects.remove(state, ref(self), "TRIGGER"),
                            value: undefined,
                        }),
                    }),
                ),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                optional(
                    skills.hasSkill,
                    removeHook(skills.activationStarted, `@effect/${self.id}/skill`),
                ),
            ),
        onTick(battle, self) {
            if (battle.tick < self.state.next) {
                return battle;
            }

            battle = effects.setState(battle, ref(self), { next: battle.tick + TICKS_PER_SECOND });
            const unit = self.ref.host.get(battle)!;

            return source.get(battle)?.skill.activation?.lifecycle === "ACTIVE" &&
                skills.hasSkill(unit)
                ? skills.modify(battle, ref(unit), skill.spGain, false).state
                : battle;
        },
        onEnd(battle, self, reason) {
            const target = self.ref.host;
            if (
                reason !== "TRIGGER" ||
                !canReceiveHp(battle, source) ||
                !canReceiveHp(battle, target)
            ) {
                return battle;
            }

            battle = refresh(battle, source, target, skill);
            battle = refresh(battle, source, source, skill);
            battle = talents.triggered(battle, source);

            return assign(battle, source, target, skill, talents);
        },
    };
}

function assign(
    battle: BattleState,
    source: Ref<Toska>,
    previous: Ref<Target> | null,
    skill: Skill,
    talents: Talents,
) {
    const unit = source.get(battle);
    if (!unit || !living(unit)) {
        return battle;
    }

    const eligible = allies(battle, unit)
        .filter(inRange(unit))
        .filter(offense.hasOffense)
        .filter((candidate) => ref(candidate) !== source && ref(candidate) !== previous);
    const [target] = topK(
        eligible,
        1,
        (a, b) => group(a) - group(b) || ratio(battle, b) - ratio(battle, a) || b.ref.id - a.ref.id,
    );

    return target
        ? effects.install(battle, ref(target), mark(source, skill, talents), {
              source,
              scopes: [source],
              expiration: { type: "INFINITE" },
              enabled: true,
              resistable: false,
              durable: true,
          }).state
        : battle;
}

export function assignOrTrigger(
    battle: BattleState,
    source: Ref<Toska>,
    skill: Skill,
    talents: Talents,
) {
    const old = effects
        .all(battle)
        .find(
            (effect) =>
                effect.source === source &&
                effect.definition.id === markId &&
                effect.lifecycle === "ACTIVE",
        );

    return old
        ? effects.remove(battle, ref(old), "TRIGGER")
        : assign(battle, source, null, skill, talents);
}
