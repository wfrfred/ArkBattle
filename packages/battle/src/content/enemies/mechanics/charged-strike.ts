import { assertPositiveSafeInteger } from "../../../core/common/assert.js";
import { isDue } from "../../../core/common/timer.js";
import { duration, install } from "../../../core/effect/index.js";
import { stun } from "../../../core/effects/abnormal/index.js";
import { secondsToTicks } from "../../../core/tick.js";
import { ref } from "../../../core/common/ref.js";
import {
    resolveTimeRate,
    type ActionCapability,
} from "../../../core/unit/capability/action/index.js";
import * as skills from "../../../core/unit/capability/skill/index.js";
import { canReceiveHp } from "../../../core/unit/capability/vitality/index.js";
import { value } from "../../../data/blackboard.js";
import type { EnemyData } from "../../../data/enemy-database.js";
import { faceTarget, roundHit } from "../../common/actions/attack.js";
import { meleeOutput } from "../../common/actions/melee.js";
import * as replacement from "../../common/actions/replacement.js";
import type { Host, MeleeTiming } from "../common/attack.js";
import { numeric, readSingleSkill, readSkillBlackboard, readSpData } from "../common/parameters.js";
import { selectBlocker } from "../common/targeting.js";

export function readChargedStrike(enemy: EnemyData, key: string) {
    const data = readSpData(enemy);
    const entry = readSingleSkill(enemy, key);
    if (data.spType !== "INCREASE_WHEN_ATTACK") {
        throw new TypeError(`expected attack recovery for ${key}`);
    }

    const cost = numeric(entry, "spCost");
    assertPositiveSafeInteger(cost, "enemy SP cost");
    const sp: skills.ChargedSpDefinition = {
        initial: numeric(data, "initSp"),
        cost: { default: cost, min: 1, max: null },
        maxCharges: numeric(data, "maxSp") / cost,
        recovery: { type: "ACTION", amount: numeric(data, "increment") },
        recoverySpeed: { default: 0, min: 0, max: null },
        recoveryMultiplier: { default: 1, min: 0, max: null },
    };
    const board = readSkillBlackboard(entry);

    return {
        board,
        strike: {
            id: key,
            sp,
            initialTicks: secondsToTicks(numeric(entry, "initCooldown")),
            cooldownTicks: secondsToTicks(numeric(entry, "cooldown")),
        },
    };
}

type Strike = ReturnType<typeof readChargedStrike>["strike"];

type Attacker = Host & skills.SkillCapability;

type Definition = replacement.ReplacementDefinition<object, object, Attacker>;

export function chargedStrike(
    skill: Strike,
    applyWay: "MELEE" | "RANGED",
    normal: Definition["normal"],
    enhanced: Definition["enhanced"],
) {
    const pair = replacement.create<object, object, Attacker>({
        id: "normal-attack",
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        initialize: (battle) => ({ state: battle, value: {} }),
        applyWay,
        normal,
        enhanced,
        skill,
    });
    const activation = pair.skill.activation!;
    const definition: skills.Definition<
        { readonly remaining: number; readonly startedAt: number },
        object,
        Attacker & ActionCapability
    > = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({
            state: battle,
            value: { remaining: skill.initialTicks, startedAt: battle.tick },
        }),
        onTick(battle, host, self) {
            const { remaining, startedAt } = self.state;
            if (isDue(remaining) || battle.tick === startedAt) {
                return battle;
            }

            return skills.setState(battle, ref(self), {
                startedAt,
                remaining: remaining - resolveTimeRate(host.get(battle)!),
            });
        },
        activation: {
            ...activation,
            accepts: (battle, host, self) =>
                isDue(self.state.remaining) && activation.accepts!(battle, host, self),
            onEnd: (battle, _host, _self, reference) =>
                skills.setState(battle, reference, {
                    remaining: skill.cooldownTicks,
                    startedAt: battle.tick,
                }),
        },
    };

    return { action: pair.action, skill: definition };
}

export function readStunCombat(data: EnemyData) {
    const { board, strike } = readChargedStrike(data, "stuncombat");
    const stunTicks = secondsToTicks(value(board, "stun"));
    assertPositiveSafeInteger(stunTicks, "stun duration");

    return { strike, stunTicks };
}

export function stunCombat(
    { strike, stunTicks }: ReturnType<typeof readStunCombat>,
    timing: MeleeTiming,
) {
    const hit = meleeOutput("PHYSICAL");
    const normal: Definition["normal"] = {
        prepare(battle, host) {
            return {
                state: battle,
                value: {
                    targets: selectBlocker(battle, host.get(battle)!),
                    timing: {
                        type: "SCALED",
                        beginTicks: 0,
                        durationTicks: timing.durationTicks,
                        minScale: 0.1,
                        maxScale: timing.maxScale,
                        triggers: [{ type: "RELEASE", offsetTicks: timing.releaseTicks }],
                    },
                    hitType: "PHYSICAL",
                    data: {},
                },
            };
        },
        onStart: faceTarget,
        output: hit,
    };

    return chargedStrike(strike, "MELEE", normal, {
        ...normal,
        hasTarget: (battle, unit) => selectBlocker(battle, unit).length > 0,
        output(battle, host, self, action, index) {
            const { round } = self.state;
            const target = round.targets[0];
            if (roundHit(round) === "HIT" && canReceiveHp(battle, target)) {
                battle = install(battle, target, stun, {
                    source: host,
                    scopes: [],
                    expiration: duration(stunTicks),
                    enabled: true,
                    resistable: true,
                    durable: false,
                }).state;
            }

            return host.get(battle)?.lifecycle === "ACTIVE"
                ? hit(battle, host, self, action, index)
                : battle;
        },
    });
}
