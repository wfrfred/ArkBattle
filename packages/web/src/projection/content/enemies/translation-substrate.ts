import { currentForm } from "arkbattle/content/enemies/main-15/translation-substrate/transformation.js";
import type { TranslationSubstrate } from "arkbattle/content/enemies/main-15/translation-substrate/unit.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (_battle, unit) => {
    switch (currentForm(unit as TranslationSubstrate)) {
        case null:
            return "Default";
        case "AVENGER":
            return "ModeB";
        case "GHOST":
            return "MoveC";
        case "CASTER":
            return "ModeD";
    }
};

export const actionMode: NonNullable<PresentationModule["actionMode"]> = ({ actionId }) => {
    switch (actionId) {
        case "translate":
            return "Default";
        case "avenger":
            return "ModeB";
        case "caster":
            return "ModeD";
    }
    return undefined;
};
