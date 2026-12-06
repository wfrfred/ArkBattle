import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import { install, type Definition } from "../../../../../core/effect/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/capability.js";
import type * as skills from "../../../../../core/unit/capability/skill/index.js";
import * as units from "../../../../../core/unit/index.js";
import type { Leto } from "./unit.js";
import { alliedGroup, groupAura } from "../../common/group-aura.js";

const talentId = "leto/student-speed";

export function student(target: units.Unit): boolean {
    return target.lifecycle === "ACTIVE" && isPresent(target) && alliedGroup(target, "student");
}

export function studentAura(speed: number) {
    const child: Definition<object, units.Unit & actions.ActionCapability> = {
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
    };

    return groupAura(
        `${talentId}/aura`,
        child,
        (target): target is units.Unit & actions.ActionCapability =>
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
            expiration: { type: "INFINITE" },
            enabled: true,
        }).state;
}
