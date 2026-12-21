import type { Taraxacum } from "arkbattle/content/operators/medic/watchman/taraxacum/unit.js";
import type { PresentationModule } from "../../presentations.js";

function flightMode(skillId: string, phase: Taraxacum["skill"]["state"]["phase"]) {
    const skill = skillId === "skchr_taraxa_1" ? "S1" : "S2";
    switch (phase) {
        case "GROUND":
            return null;
        case "TAKEOFF":
            return `${skill}_FlyStart`;
        case "FLIGHT":
            return `${skill}_FlyLoop`;
        case "LANDING":
            return `${skill}_FlyEnd`;
    }
}

export const mode: NonNullable<PresentationModule["mode"]> = (_battle, unit) => {
    const { skill } = unit as Taraxacum;

    return flightMode(skill.definition.id, skill.state.phase);
};

export const actionMode: NonNullable<PresentationModule["actionMode"]> = ({
    actionId,
    variant,
}) => {
    switch (actionId) {
        case "taraxacum/s1":
            return "S1_FlyLoop";
        case "taraxacum/s2":
            return "S2_FlyLoop";
        case "taraxacum/takeoff":
            return variant ? flightMode(variant, "TAKEOFF") : undefined;
        case "taraxacum/landing":
            return variant ? flightMode(variant, "LANDING") : undefined;
        default:
            return null;
    }
};
