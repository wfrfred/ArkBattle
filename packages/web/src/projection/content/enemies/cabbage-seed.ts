import { isOnFire } from "arkbattle/content/enemies/act41side/cabbage-seed/projectile.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (_battle, unit) =>
    isOnFire(unit) ? "OnFire" : "Default";

export const actionMode: NonNullable<PresentationModule["actionMode"]> = ({ actionId }) =>
    actionId === "onfire" ? "Default" : undefined;
