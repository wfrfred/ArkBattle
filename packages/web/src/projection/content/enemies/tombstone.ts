import { isIgnited } from "arkbattle/content/enemies/act12d6/tombstone/action.js";
import type { Tombstone } from "arkbattle/content/enemies/act12d6/tombstone/unit.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (_battle, unit) =>
    isIgnited(unit as Tombstone) ? "Ignite" : "Default";
