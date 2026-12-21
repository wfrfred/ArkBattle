import { phase } from "arkbattle/content/enemies/act3autochess/sleepless-mountain/mode.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (_battle, unit) => phase(unit);
