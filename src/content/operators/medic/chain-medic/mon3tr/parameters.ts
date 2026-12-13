import { assertPositiveSafeInteger } from "../../../../../core/common/assert.js";
import { secondsToTicks, TICKS_PER_SECOND } from "../../../../../core/tick.js";
import { value } from "../../../../../data/blackboard.js";
import { record } from "../../../../../data/json.js";
import { parseRange } from "../../../../../data/range.js";
import type { Tables } from "../../../../../data/tables.js";
import { parseGroupTags } from "../../../../common/tags.js";
import { resolveAttributes } from "../../../common/parameters/attributes.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";
import { resolveTrait } from "../../../common/parameters/trait.js";
import { selectTrust } from "../../../common/parameters/trust.js";

export const operatorId = "char_4179_monstr";

export const tokenId = "token_10050_monstr_prosts";

function resolveSkill({ id, level }: SelectedSkill) {
    const { blackboard, duration, cost, range } = level;
    const common = { id, cost, sp: resolveSp(level, "ACTION") };

    switch (id) {
        case "skchr_monstr_1": {
            const maxTargets = value(blackboard, "chain.max_target");
            assertPositiveSafeInteger(maxTargets, "enhanced chain capacity");

            return {
                ...common,
                type: "S1" as const,
                healingScale: value(blackboard, "heal_scale"),
                maxTargets,
            };
        }

        case "skchr_monstr_2":
            return {
                ...common,
                type: "S2" as const,
                durationTicks: secondsToTicks(duration),
                talentScale: value(blackboard, "talent_scale"),
            };

        case "skchr_monstr_3":
            if (!range) {
                throw new TypeError("missing Mon3tr assault range");
            }

            return {
                ...common,
                type: "S3" as const,
                durationTicks: secondsToTicks(duration),
                range,
                attack: value(blackboard, "atk"),
                maxHp: value(blackboard, "max_hp"),
                capacity: value(blackboard, "block_cnt"),
                loss: value(blackboard, "damage_per_second"),
                intervalDeltaTicks: value(blackboard, "base_attack_time") * TICKS_PER_SECOND,
                healingScale: value(blackboard, "attack@heal_scale"),
            };

        default:
            throw new TypeError(`unsupported skill ${id} for ${operatorId}`);
    }
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, skill, talents, trait, module } =
        resolveStandard(operatorId, configuration, tables, ["uniequip_002_monstr"]);
    const talent = talents.find((t) => t.key === "1");
    const speed = talents.find((t) => t.key === "2");
    const root = module === null ? trait : talents.find((t) => t.key === "10_root")?.blackboard;
    if (!talent || !root) {
        throw new TypeError("missing Mon3tr talent or chain");
    }

    const maxTargets = value(root, "attack@chain.max_target");
    const exemptionsAfter =
        1 + (module?.level === 3 ? value(talent.blackboard, "attack@chain.extra_cnt") : 0);
    assertPositiveSafeInteger(maxTargets, "chain capacity");
    assertPositiveSafeInteger(exemptionsAfter, "chain exemptions");
    const token = record(tables.characters[tokenId], "Mon3tr reconstruction");
    const tokenTrait = resolveTrait(token.trait, configuration, null);

    return {
        attributes,
        groupTags,
        position,
        range,
        skill: resolveSkill(skill),
        chain: {
            maxTargets,
            jumpMultiplier: value(root, "attack@chain.atk_scale"),
            exemptionsAfter,
        },
        speed: speed
            ? {
                  amount: value(speed.blackboard, "attack_speed"),
                  durationTicks: secondsToTicks(value(speed.blackboard, "buff_duration")),
              }
            : null,
        reconstruction: {
            attributes: resolveAttributes(
                token,
                { elite: configuration.elite, level: configuration.level, potential: 1 },
                selectTrust(tables.favor, 0),
                null,
            ),
            groupTags: parseGroupTags(token),
            range: parseRange(tables.ranges, "x-4"),
            attack: value(talent.blackboard, "atk"),
            stock: value(talent.blackboard, "cnt"),
            loss: value(tokenTrait, "damage_per_second"),
        },
    };
}

export type Parameters = ReturnType<typeof resolve>;

export type S3 = Extract<Parameters["skill"], { type: "S3" }>;
