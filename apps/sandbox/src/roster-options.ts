import {
    isUnlocked,
    type Unlock,
} from "arkbattle/content/operators/common/parameters/configuration.js";
import type { OperatorOption, OperatorSelection } from "./catalog.js";

type Module = OperatorOption["modules"][number];
export const phases = ["未精英", "精一", "精二"] as const;
export const stages = [1, 2, 3] as const;

export function rank(level: number) {
    return ["专一", "专二", "专三"][level - 8] ?? `${level} 级`;
}

export function requirement(unlock: Unlock, selection: OperatorSelection) {
    return isUnlocked(unlock, selection) ? "" : `需${phases[unlock.elite]} ${unlock.level} 级`;
}

export function moduleLock(item: Module, selection: OperatorSelection, stage = 1) {
    if (!item.supported) {
        return "尚未接入";
    }
    const trust = item.trust[stage - 1];
    if (trust === undefined) {
        return "无此阶段";
    }
    return (
        requirement(item.unlock, selection) || (selection.trust < trust ? `需信赖 ${trust}%` : "")
    );
}

export function skillLimit(option: OperatorOption, selection: OperatorSelection) {
    const { levels } = option.skills[selection.skillIndex]!;
    const index = levels.findIndex((unlock) => !isUnlocked(unlock, selection));
    return index < 0 ? levels.length : index;
}

export function adjust(option: OperatorOption, next: OperatorSelection) {
    const changes: string[] = [];
    const level = Math.min(next.level, option.maxLevels[next.elite]!);
    if (level !== next.level) {
        changes.push(`等级上限为 ${level}，已调低等级`);
    }
    let selection = { ...next, level };
    const lock = requirement(option.skills[next.skillIndex]!.unlock, selection);
    if (lock) {
        const skillIndex = option.skills.findIndex((skill) => isUnlocked(skill.unlock, selection));
        selection = { ...selection, skillIndex };
        changes.push(`S${next.skillIndex + 1} ${lock}，已改用 S${skillIndex + 1}`);
    }
    const limit = skillLimit(option, selection);
    if (limit < next.skillLevel) {
        selection.skillLevel = limit;
        changes.push(`技能等级已降至${rank(limit)}`);
    }
    if (next.module) {
        const item = option.modules.find((entry) => entry.id === next.module?.id)!;
        const reason = moduleLock(item, selection, next.module.level);
        if (reason) {
            const stage = [...stages]
                .reverse()
                .find(
                    (value) => value <= next.module!.level && !moduleLock(item, selection, value),
                );
            selection.module = stage ? { id: item.id, level: stage } : null;
            changes.push(`${item.type} 模组${reason}，${stage ? `已降至阶段 ${stage}` : "已卸下"}`);
        }
    }
    return { selection, message: changes.join("；") };
}
