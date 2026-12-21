import { defineContentEvent } from "../../../../../../core/battle/index.js";
import type { Ref } from "../../../../../../core/common/ref.js";
import type { Mon3tr } from "../unit.js";

interface Movement {
    readonly host: Ref<Mon3tr>;
}

export const returnedHome = defineContentEvent<Movement>("mon3tr.returnedHome");

export const assaultResumed = defineContentEvent<Movement>("mon3tr.assaultResumed");
