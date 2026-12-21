import { shiftable } from "arkbattle/core/unit/capability/shifting/index.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (_battle, unit) =>
    shiftable.isUnbalanced(unit) ? "Unbalanced" : "Default";
