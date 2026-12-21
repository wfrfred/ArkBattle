import { MACHINE_SHIELD } from "arkbattle/content/operators/supporter/artificer/roberta/summons/machine/effect.js";
import type { PresentationModule } from "../../presentations.js";

export const effectFlags: NonNullable<PresentationModule["effectFlags"]> = new Map([
    [MACHINE_SHIELD, "SHIELD"],
]);
