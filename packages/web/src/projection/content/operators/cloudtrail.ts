import type { Cloudtrail } from "arkbattle/content/operators/specialist/skyranger/cloudtrail/unit.js";
import type { PresentationModule } from "../../presentations.js";

function flightMode(skillId: string, phase: Cloudtrail["skill"]["state"]["phase"]) {
    const skill = skillId === "skchr_ctrail_1" ? "S1" : "S2";
    switch (phase) {
        case "GROUND":
            return null;
        case "TAKEOFF":
            return `${skill}_TakeOff`;
        case "FLIGHT":
            return skill;
        case "LANDING":
            return `${skill}_Landing`;
    }
}

export const mode: NonNullable<PresentationModule["mode"]> = (_battle, unit) => {
    const { skill } = unit as Cloudtrail;

    return flightMode(skill.definition.id, skill.state.phase);
};

export const actionMode: NonNullable<PresentationModule["actionMode"]> = ({
    actionId,
    variant,
}) => {
    switch (actionId) {
        case "cloudtrail/flight-attack":
            return "S1";
        case "cloudtrail/multi-attack":
            return "S2";
        case "cloudtrail/takeoff":
            return variant ? flightMode(variant, "TAKEOFF") : undefined;
        case "cloudtrail/landing":
            return variant ? flightMode(variant, "LANDING") : undefined;
        default:
            return null;
    }
};
