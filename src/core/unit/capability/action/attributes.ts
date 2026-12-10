import type { Unit } from "../../unit.js";
import * as units from "../../query.js";
import { createChange, type Change } from "../../change.js";
import type * as contribution from "../../../common/contribution.js";
import * as attribute from "../../attribute.js";
import { refreshCooldowns } from "./operations.js";
import { timeRateDefinition, type Action, type Input, type State } from "./capability.js";

export function setIntervalContribution(
    entry: contribution.Contribution<Input>,
): Change<Unit & Action> {
    return createChange<Unit & Action>(
        (self) =>
            setAttribute(self, "interval", attribute.setContribution(self.action.interval, entry)),
        (battle, previous) => refreshCooldowns(battle, units.ref(previous), "ATTACK_SPEED"),
    );
}

export function removeIntervalContribution(id: string): Change<Unit & Action> {
    return createChange<Unit & Action>(
        (self) =>
            setAttribute(self, "interval", attribute.removeContribution(self.action.interval, id)),
        (battle, previous) => refreshCooldowns(battle, units.ref(previous), "ATTACK_SPEED"),
    );
}

export function setSpeedContribution(
    entry: contribution.Contribution<Input>,
): Change<Unit & Action> {
    return createChange<Unit & Action>(
        (self) => setAttribute(self, "speed", attribute.setContribution(self.action.speed, entry)),
        (battle, previous) => refreshCooldowns(battle, units.ref(previous), "ATTACK_SPEED"),
    );
}

export function removeSpeedContribution(id: string): Change<Unit & Action> {
    return createChange<Unit & Action>(
        (self) => setAttribute(self, "speed", attribute.removeContribution(self.action.speed, id)),
        (battle, previous) => refreshCooldowns(battle, units.ref(previous), "ATTACK_SPEED"),
    );
}

export function setIntervalRange(range: attribute.Range): Change<Unit & Action> {
    return createChange<Unit & Action>(
        (self) =>
            setAttribute(
                self,
                "interval",
                attribute.setRange(self.definition.action.interval, self.action.interval, range),
            ),
        (battle, previous) => refreshCooldowns(battle, units.ref(previous), "ATTACK_SPEED"),
    );
}

export function clearIntervalRange(): Change<Unit & Action> {
    return createChange<Unit & Action>(
        (self) =>
            setAttribute(
                self,
                "interval",
                attribute.clearRange(self.definition.action.interval, self.action.interval),
            ),
        (battle, previous) => refreshCooldowns(battle, units.ref(previous), "ATTACK_SPEED"),
    );
}

export function setSpeedRange(range: attribute.Range): Change<Unit & Action> {
    return createChange<Unit & Action>(
        (self) =>
            setAttribute(
                self,
                "speed",
                attribute.setRange(self.definition.action.speed, self.action.speed, range),
            ),
        (battle, previous) => refreshCooldowns(battle, units.ref(previous), "ATTACK_SPEED"),
    );
}

export function clearSpeedRange(): Change<Unit & Action> {
    return createChange<Unit & Action>(
        (self) =>
            setAttribute(
                self,
                "speed",
                attribute.clearRange(self.definition.action.speed, self.action.speed),
            ),
        (battle, previous) => refreshCooldowns(battle, units.ref(previous), "ATTACK_SPEED"),
    );
}

export function setTimeRateContribution(
    entry: contribution.Contribution<Input>,
): Change<Unit & Action> {
    return createChange<Unit & Action>(
        (self) =>
            setAttribute(self, "timeRate", attribute.setContribution(self.action.timeRate, entry)),
        (battle, previous) => refreshCooldowns(battle, units.ref(previous), "TIME_RATE"),
    );
}

export function removeTimeRateContribution(id: string): Change<Unit & Action> {
    return createChange<Unit & Action>(
        (self) =>
            setAttribute(self, "timeRate", attribute.removeContribution(self.action.timeRate, id)),
        (battle, previous) => refreshCooldowns(battle, units.ref(previous), "TIME_RATE"),
    );
}

export function setTimeRateRange(range: attribute.Range): Change<Unit & Action> {
    return createChange<Unit & Action>(
        (self) =>
            setAttribute(
                self,
                "timeRate",
                attribute.setRange(timeRateDefinition, self.action.timeRate, range),
            ),
        (battle, previous) => refreshCooldowns(battle, units.ref(previous), "TIME_RATE"),
    );
}

export function clearTimeRateRange(): Change<Unit & Action> {
    return createChange<Unit & Action>(
        (self) =>
            setAttribute(
                self,
                "timeRate",
                attribute.clearRange(timeRateDefinition, self.action.timeRate),
            ),
        (battle, previous) => refreshCooldowns(battle, units.ref(previous), "TIME_RATE"),
    );
}

function setAttribute<U extends Unit & Action>(
    self: U,
    key: "interval" | "speed" | "timeRate",
    next: State["interval"],
): U {
    return next === self.action[key] ? self : { ...self, action: { ...self.action, [key]: next } };
}
