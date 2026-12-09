import type { State as BattleState } from "../../../../../core/battle/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import {
    all,
    composeEffect,
    duration,
    install,
    remove,
    type Definition,
} from "../../../../../core/effect/index.js";
import { sluggish } from "../../../../../core/effects/abnormal/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { setTiles } from "../../../../../core/unit/capability/range/index.js";
import type { Definition as SkillDefinition } from "../../../../../core/unit/capability/skill/index.js";
import * as targetable from "../../../../../core/unit/capability/targetable/capability.js";
import { optional } from "../../../../../core/unit/change.js";
import { update, type Unit } from "../../../../../core/unit/index.js";
import { createPrepared, resetAttack } from "../../../../common/actions/attack.js";
import { normalTiming, slot, strike } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Talent } from "./talent.js";
import type { Olga } from "./unit.js";

function onHit(skill: Extract<Parameters["skill"], { type: "S2" }>) {
    const tauntId = "olga/leading-taunt";
    const taunt: Definition<object, Unit> = {
        id: tauntId,
        group: { type: "EXTEND", id: tauntId, partition: (_battle, source) => source },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                optional(
                    targetable.hasTargetable,
                    targetable.setTauntContribution({
                        id: `@effect/${self.id}/taunt`,
                        group: null,
                        value: [modifier({ addition: skill.taunt })],
                    }),
                ),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                optional(
                    targetable.hasTargetable,
                    targetable.removeTauntContribution(`@effect/${self.id}/taunt`),
                ),
            ),
    };
    const id = "olga/leading-sluggish";
    const parent = composeEffect<object, Unit, [typeof sluggish]>(
        {
            id,
            group: { type: "EXTEND", id },
            initialize: () => ({}),
            onInstall(battle, self) {
                for (const previous of all(battle).filter(
                    (effect) => effect.definition.id === tauntId && effect.source === self.source,
                )) {
                    battle = remove(battle, ref(previous));
                }

                return install(battle, self.ref.host, taunt, {
                    source: self.source,
                    scopes: [],
                    enabled: true,
                    resistable: false,
                    durable: false,
                    expiration: duration(skill.debuffTicks),
                }).state;
            },
        },
        [sluggish],
    );

    return (battle: BattleState, source: Ref<Unit>, target: Ref<Unit>) =>
        install(battle, target, parent, {
            source,
            scopes: [],
            enabled: true,
            resistable: false,
            durable: false,
            expiration: duration(skill.debuffTicks),
        }).state;
}

export function createS2(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    talent: Talent,
    normal: { readonly id: string },
    baseRange: Parameters["range"],
) {
    const attack = createPrepared({
        ...slot,
        id: "olga/leading-strike",
        ...strike(1, normalTiming, onHit(skill)),
    });
    const apply = offense.setAttackContribution({
        id: skill.id,
        group: null,
        value: [modifier({ multiplier: skill.attack })],
    });
    const clear = offense.removeAttackContribution(skill.id);
    const definition: SkillDefinition<object, object, Olga> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            requirement: skill.cost,
            cost: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host) {
                battle = update(battle, host, apply);
                battle = update(battle, host, setTiles(skill.range));

                return resetAttack(talent.switchMode(battle, host, true), host, attack);
            },
            onEnd(battle, host) {
                battle = update(battle, host, clear);
                battle = update(battle, host, setTiles(baseRange));

                return resetAttack(talent.switchMode(battle, host, false), host, normal);
            },
        },
    };

    return { attack, skill: definition };
}
