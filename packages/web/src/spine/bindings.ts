import type { ActionStartCue } from "./frame.js";
import type { FacingDirection } from "../scene/index.js";

export type AnimKey = string;

export interface Clip {
    readonly name: string;
    readonly loop: boolean;
    readonly speed: number;
}

export type TransitionTable = Readonly<Record<AnimKey, Readonly<Record<AnimKey, AnimKey | null>>>>;

export interface Sequence {
    readonly begin?: AnimKey;
    readonly body?: AnimKey;
    readonly end?: AnimKey;
}

export interface AttackBinding extends Sequence {
    readonly channel?: Sequence;
}

export type Strike = AttackBinding | { readonly variants: readonly AttackBinding[] };
type Attack =
    | Strike
    | { readonly byVariant: Readonly<Record<string, AttackBinding>> }
    | { readonly byAction: Readonly<Record<string, AttackBinding>> };

export interface Pose {
    readonly idle?: AnimKey;
    readonly move?: AnimKey;
    readonly stun?: AnimKey;
    readonly die?: AnimKey;
}

export interface ModeAnimations {
    readonly begin?: AnimKey;
    readonly transition?: AnimKey;
    readonly attack?: Attack;
    readonly actions?: Readonly<Record<string, Strike>>;
    readonly variants?: Readonly<Record<string, Strike>>;
    readonly transitions?: TransitionTable;
}

export interface SkillAnimations {
    readonly begin?: AnimKey;
    readonly channel?: Sequence;
    readonly cast?: readonly AttackBinding[];
    readonly attack?: Strike;
    readonly attackByMode?: Readonly<Record<string, Strike>>;
}

export interface SkillPose {
    readonly base?: string;
    readonly active?: string;
}

export type Directional<T> = T & { readonly down?: T; readonly up?: T };
type Table<T> = Readonly<Record<string, Directional<T>>>;

export interface SpineBinding {
    readonly clips: Readonly<Record<AnimKey, Clip>>;
    readonly poses: {
        readonly default?: string;
        readonly modes: Table<Pose>;
        readonly skills?: Table<SkillPose>;
    };
    readonly animations: {
        readonly modes: Table<ModeAnimations>;
        readonly skills?: Table<SkillAnimations>;
        readonly events?: Readonly<Record<string, AnimKey>>;
        readonly deploy?: AnimKey;
    };
    readonly transitions: TransitionTable;
}

export function facing<T>(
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

export class UnitBindings {
    readonly skill: SkillAnimations | undefined;
    private readonly skillPose: SkillPose | undefined;

    constructor(
        readonly table: SpineBinding,
        private readonly direction: FacingDirection | null,
        skillId: string | null,
    ) {
        if (skillId !== null) {
            this.skill = facing<SkillAnimations>(table.animations.skills?.[skillId], direction);
            this.skillPose = facing<SkillPose>(table.poses.skills?.[skillId], direction);
        }
    }

    mode(active: boolean, override?: string | null): string {
        return (
            override ??
            (active ? this.skillPose?.active : undefined) ??
            this.skillPose?.base ??
            this.table.poses.default ??
            "Default"
        );
    }

    pose(mode: string): Pose | undefined {
        return facing<Pose>(this.table.poses.modes[mode], this.direction);
    }

    animations(mode: string): ModeAnimations | undefined {
        return facing<ModeAnimations>(this.table.animations.modes[mode], this.direction);
    }

    action(
        mode: string,
        active: boolean,
        { actionId: id, variant, normalAttack }: ActionStartCue,
    ): Strike | undefined {
        const skill = active ? this.skill : undefined;
        const group = this.animations(mode);
        if (variant && group?.variants?.[variant]) {
            return group.variants[variant];
        }
        if (id && group?.actions?.[id]) {
            return group.actions[id];
        }
        const explicit = skill?.attackByMode?.[mode] ?? skill?.attack;
        if (explicit) {
            return explicit;
        }
        if (normalAttack === false && (skill?.cast || skill?.channel)) {
            return undefined;
        }
        const attack = group?.attack;
        if (!attack) {
            return undefined;
        }
        if ("byAction" in attack) {
            return id ? attack.byAction[id] : undefined;
        }
        if ("byVariant" in attack) {
            return variant ? attack.byVariant[variant] : undefined;
        }
        return attack;
    }
}
