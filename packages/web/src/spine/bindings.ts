import type { FacingDirection } from "../scene/index.js";
import operatorBindings from "../../../../assets/spine-bindings/operators.json";
import enemyBindings from "../../../../assets/spine-bindings/enemies.json";

export interface AttackBinding {
    readonly channel?: boolean;
    readonly begin?: string;
    readonly body?: string;
    readonly end?: string;
}

type Strike = AttackBinding | { readonly variants: readonly AttackBinding[] };

interface Mode {
    readonly attack?: Strike;
    readonly idleOnce?: boolean;
    readonly idle?: string;
    readonly move?: string;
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

const operators: Readonly<Record<string, Operator>> = operatorBindings;

interface EnemyMode extends Mode {
    readonly transition?: string;
    readonly actions?: Readonly<Record<string, Strike>>;
    readonly variants?: Readonly<Record<string, Strike>>;
}

interface Enemy {
    readonly modes: readonly (Directional<EnemyMode> & { readonly name: string })[];
    readonly speeds?: Readonly<Record<string, number>>;
}

const enemies: Readonly<Record<string, Enemy>> = enemyBindings;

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

export function enemyMode(
    enemy: Enemy,
    name: string | null | undefined,
    direction: FacingDirection | null,
) {
    const selected = name == null ? enemy.modes[0] : enemy.modes.find((mode) => mode.name === name);
    return facing<EnemyMode>(selected, direction);
}

export function resolveEnemyAction(
    enemy: Enemy,
    mode: string | null | undefined,
    direction: FacingDirection | null,
    actionId: string | undefined,
    variant: string | null | undefined,
): Strike | undefined {
    const binding = enemyMode(enemy, mode, direction);
    if (variant != null) {
        return binding?.variants?.[variant];
    }
    return actionId === undefined ? undefined : binding?.actions?.[actionId];
}

export function resolveBindings(
    id: string,
    skillId: string | null | undefined,
    direction: FacingDirection | null,
    mode?: string | null,
) {
    const enemy = enemies[id];
    if (enemy) {
        const base = enemyMode(enemy, mode, direction);
        return {
            base,
            active: base,
            skill: undefined,
            speeds: enemy.speeds,
            enemy,
            mode,
            direction,
        };
    }
    const operator = id && operators[id];
    if (!operator || skillId === undefined || (skillId && !operator.skills[skillId])) {
        return undefined;
    }
    const skill = facing<Skill>(skillId ? operator.skills[skillId] : undefined, direction);
    const base = facing<Mode>(operator.modes[skill?.base ?? 0], direction);
    const active =
        skill?.mode === undefined ? base : facing<Mode>(operator.modes[skill.mode], direction);

    return { base, active, skill, speeds: operator.speeds, enemy: undefined };
}
