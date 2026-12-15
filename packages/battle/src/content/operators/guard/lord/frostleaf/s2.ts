import { secondsToTicks } from "../../../../../core/tick.js";
import * as rng from "../../../../../core/battle/rng.js";
import { install } from "../../../../../core/effect/index.js";
import { bind } from "../../../../../core/effects/abnormal/index.js";
import { createPrepared } from "../../../../common/actions/attack.js";
import * as singleTarget from "../../../../common/projectiles/single-target.js";
import { definition, type Swing as LordSwing } from "../action.js";
import { hitTarget, prepareNormal, type Hit as ColdHit } from "./attack.js";
import { slowdown } from "./slow.js";
import type { Talent } from "./talent.js";
import * as modifier from "../../../../../core/common/modifier.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { update } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";
import type { Frostleaf } from "./unit.js";

function createSkill(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
): skills.Definition<object, object, Frostleaf> {
    const base = {
        id: skill.id,
        sp: skill.sp,
        initialize: <S>(state: S) => ({ state, value: {} }),
    };
    const activation = {
        trigger: "MANUAL" as const,
        startup: null,
        cost: skill.cost,
        requirement: skill.cost,
        ignoreRestrictions: [],
    };

    return {
        ...base,
        activation: {
            ...activation,
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart: (state, host) =>
                update(
                    state,
                    host,
                    actions.setSpeedContribution({
                        id: skill.id,
                        group: null,
                        value: [modifier.create({ addition: skill.speed })],
                    }),
                ),
            onEnd: (state, host) => update(state, host, actions.removeSpeedContribution(skill.id)),
        },
    };
}

interface Swing extends LordSwing {
    readonly active: boolean;
}

interface Hit extends ColdHit {
    readonly slow: boolean;
    readonly bind: boolean;
}

export function createS2(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    rangedScale: number,
    talent: Talent,
) {
    const slow = slowdown(skill);
    const apply = hitTarget<Hit>(talent, (battle, source, target, hit) => {
        if (hit.slow) {
            battle = slow(battle, source, target);
        }
        if (hit.bind && target.get(battle)?.lifecycle === "ACTIVE") {
            battle = install(battle, target, bind, {
                source,
                scopes: [],
                resistable: false,
                durable: false,
                expiration: { type: "DEADLINE", tick: battle.tick + skill.debuffTicks },
                enabled: true,
            }).state;
        }

        return battle;
    });
    const launchNormal = singleTarget.create(
        { id: "projectile_frostl", speedPerSecond: 10, lifetimeTicks: secondsToTicks(10) },
        apply,
    );
    const launchSkill = singleTarget.create(
        { id: "projectile_frostl_s1", speedPerSecond: 10, lifetimeTicks: secondsToTicks(10) },
        apply,
    );
    const attack = createPrepared(
        definition<Frostleaf, Swing, Hit>({
            id: "normal-attack",
            type: "PHYSICAL",
            prepare(battle, host) {
                const unit = host.get(battle)!;
                const round = prepareNormal(battle, unit, rangedScale);

                return {
                    state: battle,
                    value: {
                        ...round,
                        data: { ...round.data, active: unit.skill.activation !== null },
                    },
                };
            },
            sample(battle, swing, hit) {
                const bound = swing.active
                    ? rng.chance(battle, skill.bindChance)
                    : { state: battle, value: false };
                const cold = talent.roll(bound.state);

                return {
                    state: cold.state,
                    value: { ...hit, slow: swing.active, bind: bound.value, cold: cold.value },
                };
            },
            impact: apply,
            launch: (battle, host, target, hit) =>
                (hit.slow ? launchSkill : launchNormal)(battle, host, target, hit),
        }),
    );

    return { action: attack, skill: createSkill(skill) };
}
