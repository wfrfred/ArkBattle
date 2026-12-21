import { hasSkill } from "arkbattle/core/unit/capability/skill/index.js";
import { isFinalAttack } from "arkbattle/content/operators/defender/arts-protector/czerny/s2.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (battle, unit) =>
    hasSkill(unit) && isFinalAttack(battle, unit.skill.activation) ? "Empty" : null;

export const actionMode: NonNullable<PresentationModule["actionMode"]> = ({ actionId }) =>
    actionId === "czerny/final-attack" ? "Empty" : null;
