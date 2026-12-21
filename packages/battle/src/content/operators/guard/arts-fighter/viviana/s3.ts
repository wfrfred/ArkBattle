import { create as modifier } from "../../../../../core/common/modifier.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import {
    createPrepared,
    faceTarget,
    resetAttack,
    type SingleScaledAttackTiming,
} from "../../../../common/actions/attack.js";
import { create as createStartup } from "../../../../common/actions/startup.js";
import { hatred, melee } from "../../../../common/targeting.js";
import { artsOutput } from "../attack.js";
import { consecutive, elite, expandedReach, normalReach } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Viviana } from "./unit.js";

interface Mode {
    readonly enhanced: boolean;
}

const timing: SingleScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 60,
    minScale: 0.1,
    maxScale: 1,
    triggers: [{ type: "RELEASE", offsetTicks: 15 }],
};
const doubleStrike = consecutive(timing, 2);
const tripleStrike = consecutive(timing, 3);

export function isEnhanced(skill: skills.Skill) {
    return "enhanced" in skill.state && skill.state.enhanced === true;
}

export function createS3(
    skill: Extract<Parameters["skill"], { type: "S3" }>,
    normalAttackId: string,
) {
    const { id } = skill;
    const startup = createStartup("viviana/flicker-start", 5);
    const attack = createPrepared<object, object, Viviana>({
        id: "viviana/flicker",
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const source = host.get(battle)!;
            const enhanced = source.skill.definition === definition && isEnhanced(source.skill);
            const compare = hatred(battle);

            return {
                state: battle,
                value: {
                    hitType: "ARTS",
                    timing: enhanced ? tripleStrike : doubleStrike,
                    ...(enhanced && { variant: "ENHANCED" }),
                    data: {},
                    targets: melee(
                        battle,
                        source,
                        resolveRange(source),
                        1,
                        (left, right) =>
                            Number(elite(right)) - Number(elite(left)) || compare(left, right),
                    ),
                },
            };
        },
        onStart: faceTarget,
        output: artsOutput,
    });
    const bonus = compose(
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        vitality.setContribution("defense", {
            id,
            group: null,
            value: [modifier({ multiplier: skill.defense })],
        }),
        vitality.setContribution("resistance", {
            id,
            group: null,
            value: [modifier({ addition: skill.resistance })],
        }),
        actions.setIntervalContribution({
            id,
            group: null,
            value: [modifier({ addition: skill.intervalTicks })],
        }),
    );
    const enhancedBonus = compose(bonus, expandedReach(skill.range));
    const clear = compose(
        offense.removeAttackContribution(id),
        vitality.removeContribution("defense", id),
        vitality.removeContribution("resistance", id),
        actions.removeIntervalContribution(id),
    );
    const definition: skills.Definition<Mode, object, Viviana> = {
        id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: { enhanced: false } }),
        activation: {
            trigger: "MANUAL",
            startup: startup.id,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: (_battle, _host, self) => ({
                state: {},
                duration: {
                    type: "TIME",
                    durationTicks: self.state.enhanced ? skill.enhancedTicks : skill.durationTicks,
                },
            }),
            onStart(battle, host, _self, skillRef) {
                const changes = skillRef.get(battle)!.state.enhanced ? enhancedBonus : bonus;

                return resetAttack(update(battle, host, changes), host, attack);
            },
            onEnd(battle, host, _self, skillRef) {
                const changes = skillRef.get(battle)!.state.enhanced
                    ? compose(clear, normalReach(host.get(battle)!))
                    : clear;
                battle = skills.setState(battle, skillRef, { enhanced: true });

                return resetAttack(update(battle, host, changes), host, normalAttackId);
            },
        },
    };

    return { attack, startup, skill: definition };
}
