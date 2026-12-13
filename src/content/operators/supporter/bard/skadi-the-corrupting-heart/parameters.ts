import { secondsToTicks } from "../../../../../core/tick.js";
import { parseBlackboard, value } from "../../../../../data/blackboard.js";
import { record } from "../../../../../data/json.js";
import type { Tables } from "../../../../../data/tables.js";
import { resolveAttributes } from "../../../common/parameters/attributes.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import type { ModuleStage } from "../../../common/parameters/module.js";
import { selectRange } from "../../../common/parameters/range.js";
import { resolveStandard } from "../../../common/parameters/resolve.js";
import { resolveSp, selectSkill, type SelectedSkill } from "../../../common/parameters/skill.js";
import { resolveTalents } from "../../../common/parameters/talent.js";
import { selectTrust } from "../../../common/parameters/trust.js";
import { barX } from "../trait.js";

export const operatorId = "char_1012_skadi2";

export const tokenId = "token_10017_skadi2_dedant";

const x = "uniequip_002_skadi2";
const y = "uniequip_003_skadi2";
const rate = "attack@atk_to_hp_recovery_ratio";

function resolveSkill({ id, level }: SelectedSkill) {
    const base = { id, sp: resolveSp(level, "TIME"), cost: level.cost };
    const board = level.blackboard;

    switch (id) {
        case "skchr_skadi2_1":
            return {
                ...base,
                type: "S1",
                durationTicks: secondsToTicks(level.duration),
                maxHp: value(board, "max_hp"),
                recovery: value(board, rate),
                share: value(board, "damage_resistance"),
            } as const;

        case "skchr_skadi2_2":
            return {
                ...base,
                type: "S2",
                attack: value(board, "atk"),
                defense: value(board, "def"),
                recovery: value(board, rate),
            } as const;

        case "skchr_skadi2_3":
            return {
                ...base,
                type: "S3",
                durationTicks: secondsToTicks(level.duration),
                scale: value(board, "atk_scale"),
                attack: value(board, "atk"),
                loss: value(board, "hp_ratio"),
            } as const;

        default:
            throw new TypeError("unsupported Skadi the Corrupting Heart skill");
    }
}

function seaborn(
    configuration: Configuration & SkillSelection,
    tables: Tables,
    module: ModuleStage | null,
) {
    const token = record(tables.characters[tokenId], "Seaborn");
    const lifetime = resolveTalents(token, configuration, module, "TOKEN").find(
        (t) => t.key === "1",
    );
    if (!lifetime) {
        throw new TypeError("missing Seaborn lifetime");
    }

    const panel = module?.tokenAttributeBlackboard[tokenId];
    const offset =
        panel === undefined
            ? 0
            : value(
                  parseBlackboard(panel, "Seaborn module", {
                      allowEmptyKeys: false,
                      allowMissingValueStr: false,
                  }),
                  "respawn_time",
              );
    const attributes = resolveAttributes(
        token,
        { elite: configuration.elite, level: configuration.level, potential: 1 },
        selectTrust(tables.favor, 0),
        null,
    );
    const { id, level } = selectSkill(token, tables, configuration);

    return {
        attributes: { ...attributes, redeployTime: attributes.redeployTime + offset },
        range: selectRange(token, tables.ranges, configuration.elite),
        durationTicks: secondsToTicks(value(lifetime.blackboard, "duration")),
        skill: { id, sp: resolveSp(level, null) },
    } as const;
}

export type Parameters = ReturnType<typeof resolve>;

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const { attributes, groupTags, position, range, skill, trait, talents, module } =
        resolveStandard(operatorId, configuration, tables, [x, y]);
    const talent = talents.find((t) => t.key === "2")?.blackboard;
    const upgrade = configuration.module?.id === y && configuration.module.level >= 2;
    const prefix = upgrade ? "skadi2_e_003_t_2" : "skadi2_t_2";
    const root = talents.find((t) => t.key === "10_root");

    return {
        attributes,
        groupTags,
        position,
        range,
        skill: resolveSkill(skill),
        recovery: value(trait, rate),
        seaborn: configuration.elite === 0 ? null : seaborn(configuration, tables, module),
        predation: talent
            ? {
                  attack: value(talent, prefix + "[atk][1].atk"),
                  hunter: value(talent, prefix + "[atk][2].atk"),
                  defense: upgrade ? value(talent, prefix + "[def].def") : 0,
                  sp: upgrade ? value(talent, "sp") : 0,
              }
            : null,
        ensemble: root && configuration.module?.id === x ? barX(root) : null,
        reduction:
            root && configuration.module?.id === y
                ? -value(root.blackboard, "damage_resistance")
                : null,
    } as const;
}
