import type { State as BattleState } from "../../../../../core/battle/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { dp } from "../../../../../core/battle/deployment/index.js";
import * as effects from "../../../../../core/effect/index.js";
import { damageBlockOnce } from "../../../../../core/effects/protection/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { living } from "../../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../../core/unit/index.js";
import { ownerOf, type Owner } from "../../../common/summon-owner.js";
import type { Skill } from "./parameters.js";
import { isFriend } from "./summons/unit.js";
import type { Closure } from "./unit.js";

interface State {
    readonly casts: number;
}

interface Income {
    readonly total: number;
}

const shield = damageBlockOnce();

function hasShield(battle: BattleState, target: Ref<Unit>, owner: Owner) {
    return effects
        .forHost(battle, target)
        .some(
            (effect) =>
                effect.definition === shield &&
                effect.lifecycle !== "ENDING" &&
                effect.source !== null &&
                ownerOf(battle, effect.source).reference === owner.reference,
        );
}

export function createS1(
    skill: Extract<Skill, { type: "S1" }>,
): skills.Definition<State, Income, Closure> {
    return {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: { casts: 0 } }),
        activation: {
            trigger: "AUTO",
            startup: null,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: (_battle, _host, self) => ({
                state: {
                    total: Math.min(skill.limit, skill.dp + self.state.casts * skill.increment),
                },
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, active, reference) {
                battle = skills.setState(battle, reference, {
                    casts: reference.get(battle)!.state.casts + 1,
                });
                const recipients = all(battle)
                    .filter(living)
                    .filter((target) => isFriend(battle, host, target))
                    .map(ref)
                    .toArray();
                const owner = ownerOf(battle, host);

                for (const target of recipients) {
                    if (ref(active).get(battle)?.lifecycle !== "ACTIVE") {
                        break;
                    }
                    if (hasShield(battle, target, owner)) {
                        continue;
                    }

                    battle = effects.install(battle, target, shield, {
                        source: host,
                        scopes: [],
                        expiration: { type: "INFINITE" },
                        enabled: true,
                        durable: false,
                        resistable: false,
                    }).state;
                }

                return battle;
            },
            onTick(battle, _host, active) {
                const elapsed = battle.tick - active.startedAtTick;
                const paid = (ticks: number) =>
                    Math.floor((ticks * active.state.total) / skill.durationTicks + 0.5);

                return paid(elapsed) > paid(elapsed - 1) ? dp.modify(battle, 1) : battle;
            },
        },
    };
}
