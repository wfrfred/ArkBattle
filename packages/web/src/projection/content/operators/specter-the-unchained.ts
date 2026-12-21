import { ref } from "arkbattle/core/unit/index.js";
import { hasExecution } from "arkbattle/core/unit/capability/action/index.js";
import { phase } from "arkbattle/content/operators/specialist/dollkeeper/trait.js";
import type { Specter } from "arkbattle/content/operators/specialist/dollkeeper/specter-the-unchained/unit.js";
import type { PresentationModule } from "../../presentations.js";
import { standMode } from "./dollkeeper.js";

const exchange = "specter-the-unchained/exchange";

export const mode: NonNullable<PresentationModule["mode"]> = (battle, unit) => {
    const self = unit as Specter;
    const form = phase(battle, ref(self));
    if (
        form === "BODY" &&
        self.skill.definition.id === "skchr_ghost2_1" &&
        self.skill.activation?.lifecycle === "ACTIVE"
    ) {
        return hasExecution(battle, ref(self), exchange) ? "Empty" : "S1";
    }

    return standMode(form);
};

export const actionMode: NonNullable<PresentationModule["actionMode"]> = ({ actionId }) =>
    actionId === exchange ? "Empty" : undefined;
