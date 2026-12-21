import { isIgnited } from "arkbattle/content/enemies/initial/skullshatterer/talent.js";
import type { Skullshatterer } from "arkbattle/content/enemies/initial/skullshatterer/unit.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (_battle, unit) =>
    isIgnited(unit as Skullshatterer) ? "Ignite" : "Default";
