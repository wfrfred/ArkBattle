import type { FacingDirection } from "../scene/index.js";
import bindings from "./bindings.json";

export interface AttackBinding {
    readonly channel?: boolean;
    readonly begin?: string;
    readonly body?: string;
    readonly end?: string;
}

interface Mode {
    readonly attack?: AttackBinding | { readonly variants: readonly AttackBinding[] };
    readonly idleOnce?: boolean;
    readonly idle?: string;
    readonly stun?: string;
    readonly die?: string;
}

interface Skill {
    readonly base?: number;
    readonly mode?: number;
    readonly begin?: string;
    readonly channel?: {
        readonly begin?: string;
        readonly body?: string;
        readonly end?: string;
    };
    readonly cast?: readonly AttackBinding[];
    readonly attack?: AttackBinding;
}

type Directional<T> = T & { readonly down?: T; readonly up?: T };

interface Operator {
    readonly modes: readonly Directional<Mode>[];
    readonly skills: Readonly<Record<string, Directional<Skill>>>;
    readonly speeds?: Readonly<Record<string, number>>;
}

const operators: Readonly<Record<string, Operator>> = bindings;

function facing<T>(
    value: Directional<T> | undefined,
    direction: FacingDirection | null,
): T | undefined {
    if (direction === "DOWN") {
        return value?.down ?? value;
    }
    if (direction === "UP") {
        return value?.up ?? value;
    }
    return value;
}

export function resolveBindings(
    id: string,
    skillId: string | null | undefined,
    direction: FacingDirection | null,
) {
    const operator = id && operators[id];
    if (!operator || skillId === undefined || (skillId && !operator.skills[skillId])) {
        return undefined;
    }
    const skill = facing<Skill>(skillId ? operator.skills[skillId] : undefined, direction);
    const base = facing<Mode>(operator.modes[skill?.base ?? 0], direction);
    const active =
        skill?.mode === undefined ? base : facing<Mode>(operator.modes[skill.mode], direction);

    return { base, active, skill, speeds: operator.speeds };
}
