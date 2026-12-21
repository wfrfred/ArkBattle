import { mode as guardianMode } from "arkbattle/content/enemies/act1autochess/yan-guardian/bond.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (_battle, unit) =>
    String(guardianMode(unit));
