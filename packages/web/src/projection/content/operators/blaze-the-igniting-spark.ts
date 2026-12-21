import { isRekindled } from "arkbattle/content/operators/caster/primal-caster/blaze-the-igniting-spark/rekindle.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (battle, unit) =>
    isRekindled(battle, unit) ? "Reborn" : null;
