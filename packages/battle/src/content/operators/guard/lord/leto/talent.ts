import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import { install, type Definition } from "../../../../../core/effect/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/capability.js";
import type * as skills from "../../../../../core/unit/capability/skill/index.js";
import * as units from "../../../../../core/unit/index.js";
import type { Leto } from "./unit.js";
import { entryAura } from "../../../../common/aura.js";
import { groupTag, side } from "../../../../../core/unit/capability/classification/index.js";

const allySide = side("ALLY");
const studentGroup = groupTag("student");

const talentId = "leto/student-speed";

export function student(target: units.Unit): boolean {
    return (
        target.lifecycle === "ACTIVE" &&
        isPresent(target) &&
        allySide(target) &&
        studentGroup(target)
    );
}

export function studentAura(speed: number) {
    const child = {
        id: talentId,
        group: { id: talentId, type: "DEFAULT", priority: speed },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            units.update(
                battle,
                self.ref.host,
                actions.setSpeedContribution({
                    id: `${talentId}/${self.id}`,
                    group: null,
                    value: [modifier({ addition: speed })],
                }),
            ),
        onDisable: (battle, self) =>
            units.update(
                battle,
                self.ref.host,
                actions.removeSpeedContribution(`${talentId}/${self.id}`),
            ),
    } satisfies Definition<object, units.Unit & actions.ActionCapability>;

    return entryAura(
        `${talentId}/aura`,
        child,
        (_battle, _source, target): target is units.Unit & actions.ActionCapability =>
            student(target) && actions.hasAction(target),
    );
}

export function attachStudentAura(
    speed: number,
): NonNullable<skills.ActivationDefinition<object, object, Leto>["onStart"]> {
    if (speed === 0) {
        return (battle) => battle;
    }

    const aura = studentAura(speed);

    return (battle, host, activation) =>
        install(battle, host, aura, {
            source: host,
            scopes: [ref(activation)],
            resistable: false,
            durable: false,
            expiration: { type: "INFINITE" },
            enabled: true,
        }).state;
}
