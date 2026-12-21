import type { FacingDirection } from "../scene/index.js";
import type { AnimationBinding } from "./bindings.js";

export interface ClipLibrary {
    readonly binding: Pick<AnimationBinding, "clips" | "transitions">;
    duration(name: string): number | undefined;
}

export interface AnimationModel extends ClipLibrary {
    readonly binding: AnimationBinding;
}

export type ResolveAnimation = (
    definitionId: string,
    direction: FacingDirection | null,
    skillSlot: number | null,
) => AnimationModel | undefined | Promise<AnimationModel | undefined>;
