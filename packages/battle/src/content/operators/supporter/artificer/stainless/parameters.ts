import type { TilePosition } from "../../../../../core/geometry/coordinate.js";
import type { Placement } from "../../../../../core/placement.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import type { SpDefinition } from "../../../../../core/unit/capability/skill/index.js";
import { value } from "../../../../../data/blackboard.js";
import { denseArray, nonemptyString, record } from "../../../../../data/json.js";
import { parseRange } from "../../../../../data/range.js";
import type { Tables } from "../../../../../data/tables.js";
import { resolveAttributes, type Attributes } from "../../../common/parameters/attributes.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { selectRange } from "../../../common/parameters/range.js";
import { parsePlacement, resolveStandard } from "../../../common/parameters/resolve.js";
import { selectSkill, resolveSp, type SelectedSkill } from "../../../common/parameters/skill.js";
import { resolveTalents, type Talent } from "../../../common/parameters/talent.js";
import { resolveTrait } from "../../../common/parameters/trait.js";
import { selectTrust } from "../../../common/parameters/trust.js";
import type { SupplyParameters } from "../device-supply.js";
import { deviceSupply } from "../module.js";
import { resolveDeviceLimits } from "../parameters.js";

export const operatorId = "char_4072_ironmn";

const moduleX = "uniequip_002_ironmn";
const moduleY = "uniequip_003_ironmn";

interface Recycling {
    readonly range: readonly TilePosition[];
    readonly probability: number;
    readonly count: number;
    readonly recoverySpeed: number;
}

export interface Device extends SupplyParameters {
    readonly id: string;
    readonly position: Placement;
    readonly attributes: Attributes;
    readonly range: readonly TilePosition[];
    readonly recycling: Recycling | null;
    readonly attackSpeed: number;
}

export interface Firepower extends Device {
    readonly attack: number;
    readonly scale: number;
}

export interface SupplyMode {
    readonly intervalTicks: number;
    readonly hpRatio: number;
}

export interface Supply extends Device {
    readonly normal: SupplyMode;
    readonly enhanced: SupplyMode;
}

export interface Prototype extends Device {
    readonly reduction: number;
    readonly repair: number;
    readonly shot: {
        readonly id: string;
        readonly range: readonly TilePosition[];
        readonly sp: SpDefinition;
        readonly cost: number;
        readonly hpRatio: number;
        readonly primary: number;
        readonly splash: number;
    };
}

export type Skill = {
    readonly id: string;
    readonly sp: SpDefinition;
    readonly cost: number;
    readonly durationTicks: number;
} & (
    | { readonly type: "S1"; readonly scale: number; readonly device: Firepower }
    | {
          readonly type: "S2";
          readonly attack: number;
          readonly defense: number;
          readonly device: Supply;
      }
    | {
          readonly type: "S3";
          readonly attack: number;
          readonly attackSpeed: number;
          readonly device: Prototype;
      }
);

export interface Parameters {
    readonly attributes: Attributes;
    readonly position: Exclude<Placement, "NONE">;
    readonly groupTags: readonly string[];
    readonly range: readonly TilePosition[];
    readonly skill: Skill;
}

function talent(talents: readonly Talent[], key: string) {
    const selected = talents.find((t) => t.key === key);
    if (selected === undefined) {
        throw new TypeError("missing Stainless talent " + key);
    }

    return selected.blackboard;
}

function resolveSkill(
    { id, level }: SelectedSkill,
    { token, device, talents }: ReturnType<typeof resolveDevice>,
    configuration: Configuration & SkillSelection,
    tables: Tables,
): Skill {
    const tokenSkill = selectSkill(token, tables, configuration);
    const common = {
        id,
        sp: resolveSp(level, "TIME"),
        cost: level.cost,
        durationTicks: secondsToTicks(level.duration),
    };
    const base = talent(talents, "2");
    const enhanced = tokenSkill.level.blackboard;

    switch (id) {
        case "skchr_ironmn_1":
            resolveSp(tokenSkill.level, null);

            return {
                ...common,
                type: "S1",
                scale: value(level.blackboard, "attack@atk_scale"),
                device: {
                    ...device,
                    attack: value(base, "atk"),
                    scale: value(enhanced, "talent_scale"),
                },
            };

        case "skchr_ironmn_2":
            resolveSp(tokenSkill.level, null);

            return {
                ...common,
                type: "S2",
                attack: value(level.blackboard, "atk"),
                defense: value(level.blackboard, "def"),
                device: {
                    ...device,
                    normal: {
                        intervalTicks: secondsToTicks(value(base, "default.interval")),
                        hpRatio: value(talent(talents, "3"), "hp_ratio"),
                    },
                    enhanced: {
                        intervalTicks: secondsToTicks(value(enhanced, "s2.interval")),
                        hpRatio: value(enhanced, "s2.hp_ratio"),
                    },
                },
            };

        case "skchr_ironmn_3":
            return {
                ...common,
                type: "S3",
                attack: value(level.blackboard, "atk"),
                attackSpeed: value(level.blackboard, "attack_speed"),
                device: {
                    ...device,
                    range: parseRange(tables.ranges, "b-1"),
                    reduction: value(base, "damage_resistance"),
                    repair: value(resolveTrait(token.trait, configuration, null), "hp_ratio"),
                    shot: {
                        id: tokenSkill.id,
                        range: device.range,
                        sp: resolveSp(tokenSkill.level, "HIT"),
                        cost: tokenSkill.level.cost,
                        hpRatio: value(enhanced, "hp_ratio"),
                        primary: value(enhanced, "atk_scale"),
                        splash: value(enhanced, "atk_scale_2"),
                    },
                },
            };

        default:
            throw new TypeError("unsupported Stainless skill");
    }
}

function resolveDevice(
    standard: ReturnType<typeof resolveStandard>,
    configuration: Configuration & SkillSelection,
    tables: Tables,
) {
    const character = record(tables.characters[operatorId], "Stainless");
    const slot = record(
        denseArray(character.skills, "Stainless skills")[configuration.skillIndex],
        "Stainless skill",
    );
    const id = nonemptyString(slot.overrideTokenKey, "Stainless device id");
    const token = record(tables.characters[id], "Stainless device");
    const talents = resolveTalents(token, configuration, standard.module, "TOKEN");
    const attributes = resolveAttributes(
        token,
        { elite: configuration.elite, level: configuration.level, potential: 1 },
        selectTrust(tables.favor, 0),
        null,
    );
    const limits = resolveDeviceLimits(token, configuration.elite);
    const extra = talent(talents, "1");
    const supply = deviceSupply(standard.module, id, {
        cost: attributes.cost,
        redeployTime: attributes.redeployTime,
        stockLimit: limits.stockLimit + value(extra, "max_deck_stack_cnt"),
    });
    const issued =
        value(talent(standard.talents, "1"), "cnt") +
        (configuration.module?.id === moduleX ? value(standard.trait, "cnt") : 0);
    const recycle = standard.talents.find((t) => t.key === "2");
    const recovery = talents.find((t) => t.key === "10");
    const speed = talents.find(
        (t) => t.key === (configuration.skillIndex === 2 ? "11_root" : "10_root"),
    );
    const device: Device = {
        id,
        position: parsePlacement(token.position),
        range: selectRange(token, tables.ranges, configuration.elite),
        attributes: { ...attributes, cost: supply.cost, redeployTime: supply.redeployTime },
        initialStock: Math.min(issued, supply.stockLimit),
        stockLimit: supply.stockLimit,
        activeLimit: limits.activeLimit + value(extra, "max_deploy_count"),
        recycling:
            recycle === undefined
                ? null
                : {
                      range: parseRange(tables.ranges, recycle.rangeId),
                      probability: value(recycle.blackboard, "prob"),
                      count: value(recycle.blackboard, "cnt"),
                      recoverySpeed:
                          recovery === undefined
                              ? 0
                              : value(recovery.blackboard, "sp_recovery_per_sec"),
                  },
        attackSpeed: speed === undefined ? 0 : value(speed.blackboard, "attack_speed"),
    };

    return { device, talents, token };
}

export function resolve(configuration: Configuration & SkillSelection, tables: Tables): Parameters {
    const standard = resolveStandard(operatorId, configuration, tables, [moduleX, moduleY]);
    const device = resolveDevice(standard, configuration, tables);

    return {
        position: standard.position,
        attributes: standard.attributes,
        range: standard.range,
        groupTags: standard.groupTags,
        skill: resolveSkill(standard.skill, device, configuration, tables),
    };
}
