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

interface ModeEffects {
    readonly attack?: readonly CastEffect[];
    readonly actions?: Readonly<Record<string, readonly CastEffect[]>>;
    readonly variants?: Readonly<Record<string, readonly CastEffect[]>>;
}

export interface SkillEffects {
    readonly pose?: Directional<SkillPose>;
    readonly attack?: readonly CastEffect[];
    readonly cast?: readonly CastEffect[];
    readonly sustained?: readonly BoundEffect[];
}

export interface UnitEffectBinding {
    readonly default?: string;
    readonly start?: BoundEffect;
    readonly dead?: BoundEffect;
    readonly modes?: Readonly<Record<string, ModeEffects>>;
    readonly skills?: Readonly<Record<string, SkillEffects>>;
}

export type ResolveEffects = (definitionId: string) => UnitEffectBinding | undefined;
