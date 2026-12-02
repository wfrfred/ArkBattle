import { secondsToTicks } from "../../../../../core/tick.js";
import { record } from "../../../../../data/json.js";
import type { Tables } from "../../../../../data/tables.js";
import { parseGroupTags } from "../../../../common/tags.js";
import type { Configuration, SkillSelection } from "../../../common/parameters/configuration.js";
import { growth, resolveAttributes, resolveTrust } from "../../../common/parameters/growth.js";
import { selectModule } from "../../../common/parameters/module.js";
import { selectSkill } from "../../../common/parameters/skill.js";
import { selectTalents, selectTrait } from "../../../common/parameters/talent.js";
import { type Blackboard } from "../../../common/parameters/blackboard.js";

export const operatorId = "char_180_amgoat";

const moduleX = "uniequip_002_amgoat";
const moduleY = "uniequip_003_amgoat";

function value(blackboard: Blackboard, key: string): number {
    const entry = blackboard.find((item) => item.key === key);
    if (entry?.valueStr !== null) {
        throw new TypeError(`Eyjafjalla requires numeric ${key}`);
    }

    return entry.value;
}

function resolveSkill({ id, level }: ReturnType<typeof selectSkill>) {
    const { sp, trigger, cost, durationType, duration, blackboard, range } = level;
    const base = { id, sp, trigger, cost };
    if (durationType !== "NONE" || level.prefabId !== id) {
        throw new TypeError("unsupported Eyjafjalla skill configuration");
    }

    switch (id) {
        case "skchr_amgoat_1":
            return {
                ...base,
                type: "CHANT" as const,
                durationTicks: secondsToTicks(duration),
                firstAttackSpeed: value(blackboard, "amgoat_s_1[a].attack_speed"),
                repeatAttackSpeed: value(blackboard, "amgoat_s_1[b].attack_speed"),
                repeatAttackBonus: value(blackboard, "amgoat_s_1[b].atk"),
            };

        case "skchr_amgoat_2":
            return {
                ...base,
                type: "IGNITION" as const,
                attackScale: value(blackboard, "atk_scale"),
                secondaryAttackScale: value(blackboard, "atk_scale_2"),
                resistanceMultiplier: value(blackboard, "magic_resistance"),
                debuffTicks: secondsToTicks(value(blackboard, "duration")),
            };

        case "skchr_amgoat_3":
            if (range === null) {
                throw new TypeError("Volcano requires its own attack range");
            }

            return {
                ...base,
                type: "VOLCANO" as const,
                durationTicks: secondsToTicks(duration),
                range,
                attackBonus: value(blackboard, "atk"),
                baseAttackTimeDelta: value(blackboard, "base_attack_time"),
                maxTargets: value(blackboard, "attack@max_target"),
            };

        default:
            throw new TypeError(`unsupported Eyjafjalla skill ${id}`);
    }
}

export type Chant = Extract<ReturnType<typeof resolveSkill>, { type: "CHANT" }>;

export type Ignition = Extract<ReturnType<typeof resolveSkill>, { type: "IGNITION" }>;

export type Volcano = Extract<ReturnType<typeof resolveSkill>, { type: "VOLCANO" }>;

export function resolve(configuration: Configuration & SkillSelection, tables: Tables) {
    const module = configuration.module;
    if (module !== null && module.id !== moduleX && module.id !== moduleY) {
        throw new RangeError(`unsupported Eyjafjalla module ${module.id}`);
    }

    const character = record(tables.characters[operatorId], "Eyjafjalla character record");
    const progression = growth(character, tables.ranges, configuration);
    const trust = resolveTrust(tables.favor, configuration.trust);
    const stage = selectModule(operatorId, tables, configuration, trust);
    const talents = selectTalents(character, configuration, stage);
    const breath = talents.find((talent) => talent.key === "1");
    const fire = talents.find((talent) => talent.key === "2");
    const trait = selectTrait(configuration, stage);
    const upgradedFire = module?.id === moduleY && module.level >= 2;

    return {
        groupTags: parseGroupTags(character),
        attributes: resolveAttributes(progression, configuration, stage, trust),
        range: progression.phase.range,
        skill: resolveSkill(selectSkill(character, tables, configuration)),
        penetration: module?.id === moduleX ? value(trait, "magic_resist_penetrate_fixed") : 0,
        eliteHitSp: module?.id === moduleY ? value(trait, "sp") : 0,
        flameBreath:
            breath === undefined
                ? null
                : {
                      attackBonus: value(breath.blackboard, "atk"),
                      roster: module?.id === moduleX && module.level >= 2,
                  },
        wildFire:
            fire === undefined
                ? null
                : {
                      spMin: value(fire.blackboard, "sp_min"),
                      spMax: value(fire.blackboard, "sp_max"),
                      maximizeOnElite: upgradedFire,
                      factor: upgradedFire ? value(fire.blackboard, "factor") : 0,
                      attackSpeedMin: upgradedFire ? value(fire.blackboard, "attack_speed_min") : 0,
                      attackSpeedMax: upgradedFire ? value(fire.blackboard, "attack_speed_max") : 0,
                  },
    };
}

export type Parameters = ReturnType<typeof resolve>;
