import { defineContentEvent } from "../../../../../../core/battle/index.js";
import type { Ref } from "../../../../../../core/common/ref.js";
import type { Bellone } from "../unit.js";

interface Movement {
    readonly host: Ref<Bellone>;
}

export const flightStarted = defineContentEvent<Movement>("bellone.flightStarted");

export const returnStarted = defineContentEvent<Movement>("bellone.returnStarted");

export const returnedHome = defineContentEvent<Movement>("bellone.returnedHome");

export const pursuitResumed = defineContentEvent<Movement>("bellone.pursuitResumed");
