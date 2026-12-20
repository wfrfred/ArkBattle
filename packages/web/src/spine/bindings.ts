import type { ActionStartCue } from "./frame.js";
import type { FacingDirection } from "../scene/index.js";
import operatorBindings from "../../../../assets/spine-bindings/operators.json";
import enemyBindings from "../../../../assets/spine-bindings/enemies.json";

export interface AttackBinding {
    readonly channel?: boolean;
    readonly endOnRelease?: boolean;
    readonly begin?: string;
    readonly body?: string;
    readonly end?: string;
}

type Strike = AttackBinding | { readonly variants: readonly AttackBinding[] };

type Attack =
    | Strike
    | { readonly byVariant: Readonly<Record<string, AttackBinding>> }
    | { readonly byAction: Readonly<Record<string, AttackBinding>> };

interface Mode {
    readonly begin?: string;
    readonly transition?: string;
    readonly attack?: Attack;
    readonly idleOnce?: boolean;
    readonly idle?: string;
    readonly move?: string;
    readonly stun?: string;
    readonly die?: string;
}

interface Skill {
    readonly base?: string;
    readonly mode?: string;
    readonly begin?: string;
    readonly channel?: {
        readonly begin?: string;
        readonly body?: string;
        readonly end?: string;
    };
    readonly cast?: readonly AttackBinding[];
    readonly attack?: Strike;
    readonly attackByMode?: Readonly<Record<string, Strike>>;
}

type Directional<T> = T & { readonly down?: T; readonly up?: T };

interface Operator {
    readonly transitions?: Readonly<Record<string, string>>;
    readonly modes: Readonly<Record<string, Directional<Mode>>>;
    readonly skills: Readonly<Record<string, Directional<Skill>>>;
    readonly speeds?: Readonly<Record<string, number>>;
}

const operators: Readonly<Record<string, Operator>> = operatorBindings;

interface EnemyMode extends Mode {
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

function enemyMode(
    enemy: Enemy,
    name: string | null | undefined,
    direction: FacingDirection | null,
) {
    const selected = name == null ? enemy.modes[0] : enemy.modes.find((mode) => mode.name === name);
    return facing<EnemyMode>(selected, direction);
}

function operatorMode(
    operator: Operator,
    name: string | null | undefined,
    direction: FacingDirection | null,
) {
    return name == null ? undefined : facing<Mode>(operator.modes[name], direction);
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
            operator: undefined,
            current: undefined,
            mode,
            direction,
        };
    }
    const operator = id && operators[id];
    if (!operator || skillId === undefined || (skillId && !operator.skills[skillId])) {
        return undefined;
    }
    const skill = facing<Skill>(skillId ? operator.skills[skillId] : undefined, direction);
    const base = operatorMode(operator, skill?.base ?? "Default", direction);
    const active = operatorMode(operator, skill?.mode, direction) ?? base;
    const current = operatorMode(operator, mode, direction);

    return {
        base,
        active,
        current,
        skill,
        speeds: operator.speeds,
        operator,
        enemy: undefined,
        mode,
        direction,
    };
}

type Bindings = NonNullable<ReturnType<typeof resolveBindings>>;

export function transition(binding: Bindings, mode: string): string | undefined {
    if (binding.enemy) {
        return enemyMode(binding.enemy, mode, binding.direction)?.transition;
    }
    return (
        binding.operator.transitions?.[mode] ??
        operatorMode(binding.operator, mode, binding.direction)?.transition
    );
}

export function resolveAction(
    binding: Bindings,
    active: boolean,
    cue: ActionStartCue,
): Strike | undefined {
    const name = cue.mode === undefined ? binding.mode : cue.mode;
    if (binding.enemy) {
        const mode = enemyMode(binding.enemy, name, binding.direction);
        if (cue.variant != null) {
            return mode?.variants?.[cue.variant];
        }
        return cue.actionId === undefined ? undefined : mode?.actions?.[cue.actionId];
    }
    const skill = active ? binding.skill : undefined;
    const current = operatorMode(binding.operator, name, binding.direction);
    const attack =
        (name != null ? skill?.attackByMode?.[name] : undefined) ??
        current?.attack ??
        skill?.attack ??
        (active ? binding.active : binding.base)?.attack;
    if (attack && "byAction" in attack) {
        return cue.actionId === undefined ? undefined : attack.byAction[cue.actionId];
    }
    if (attack && "byVariant" in attack) {
        return cue.variant == null ? undefined : attack.byVariant[cue.variant];
    }
    return attack;
}
