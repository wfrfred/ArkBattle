import type { EffectMount, FacingDirection } from "../scene/index.js";
import type { Directional, SkillPose } from "./bindings.js";

export interface BoundEffect {
    readonly prefab: string;
    readonly mount?: EffectMount;
}

export interface CastEffect extends BoundEffect {
    readonly oneshot: boolean;
    readonly startEvent: "ON_CAST_START" | "ON_SPELL_ON";
    readonly slot?: {
        readonly source: "HORIZONTAL" | "VERTICAL" | "DEPLOYMENT";
        readonly facing: FacingDirection;
    };
}

export interface HitEffect extends BoundEffect {
    readonly oneshot: boolean;
    readonly onlyOnce?: boolean;
    readonly group?: number;
}

export interface AbilityEffects {
    readonly cast?: readonly CastEffect[];
    readonly hit?: readonly HitEffect[];
}

type AbilityBinding = AbilityEffects | readonly CastEffect[];

export function abilityEffects(binding: AbilityBinding | undefined): AbilityEffects | undefined {
    return binding && "length" in binding ? { cast: binding } : binding;
}

export interface ActionEffects {
    readonly attack?: AbilityBinding;
    readonly actions?: Readonly<Record<string, AbilityBinding>>;
    readonly variants?: Readonly<Record<string, AbilityBinding>>;
}

interface ModeEffects extends ActionEffects {
    readonly combat?: readonly (readonly HitEffect[])[];
}

export interface SkillEffects extends ActionEffects, AbilityEffects {
    readonly pose?: Directional<SkillPose>;
    readonly healing?: readonly HitEffect[];
    readonly sustained?: readonly BoundEffect[];
}

export interface UnitEffectBinding {
    readonly default?: string;
    readonly start?: BoundEffect;
    readonly dead?: BoundEffect | null;
    readonly modes?: Readonly<Record<string, ModeEffects>>;
    readonly skills?: Readonly<Record<string, SkillEffects>>;
}

export type ResolveEffects = (definitionId: string) => UnitEffectBinding | undefined;
