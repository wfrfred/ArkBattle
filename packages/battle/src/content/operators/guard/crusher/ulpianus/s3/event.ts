import { defineContentEvent } from "../../../../../../core/battle/index.js";
import type { Ref } from "../../../../../../core/ref.js";
import type { Ulpianus } from "../unit.js";

interface Movement {
    readonly host: Ref<Ulpianus>;
}

export const returnStarted = defineContentEvent<Movement>("ulpianus.returnStarted");

export const returnedHome = defineContentEvent<Movement>("ulpianus.returnedHome");

export const voyageResumed = defineContentEvent<Movement & { readonly inPlace: boolean }>(
    "ulpianus.voyageResumed",
);
