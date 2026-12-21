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

export interface AnimationBinding {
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
