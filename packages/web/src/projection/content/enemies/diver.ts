import { ref } from "arkbattle/core/unit/index.js";
import { swimming } from "arkbattle/content/enemies/act12side/diver/talent.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (battle, unit) =>
    swimming(battle, ref(unit)) ? "Swim" : "Default";

export const actionMode: NonNullable<PresentationModule["actionMode"]> = ({ variant }) =>
    variant === "UNDERWATER" ? "Swim" : "Default";
