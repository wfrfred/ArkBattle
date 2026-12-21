import { install } from "../../../../core/effect/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { hasSide } from "../../../../core/unit/capability/classification/index.js";
import { setRestriction } from "../../../../core/unit/capability/locomotion/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import { hasRoute, type Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { compose, entered, ref, update } from "../../../../core/unit/index.js";
import { actionAttributes } from "../../../common/capabilities.js";
import {
    faceRouteOnEntry,
    initialCooldown,
    innateImmunities,
    stopDuringAction,
} from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { pursuit } from "../../mechanics/pursuit.js";
import { createNormal, targets } from "./action.js";
import { gather, mode } from "./bond.js";
import { createFlame } from "./flame.js";
import type { Parameters } from "./parameters.js";
import { talents } from "./talent.js";

export { mode, yanBond, type YanBond } from "./bond.js";

export type YanGuardian = Enemy &
    Shiftable &
    Route &
    Presence &
    actions.ActionCapability<YanGuardian>;

export type Definition = YanGuardian["definition"];

const trace = pursuit({
    intervalTicks: secondsToTicks(0.25),
    layer: "ALL",
    offset: 0.4,
    preferUnengaged: false,
    clearOnMiss: false,
    clearOnArrival: false,
    fallback: "RANDOM",
});

export function create(parameters: Parameters): Definition {
    const attack = createNormal(parameters);
    const single = createFlame(parameters.single);
    const splash = createFlame(parameters.splash);

    return {
        ...baseUnit(parameters),
        side: { value: "ALLY" },
        hooks: innateImmunities(parameters.immunities)
            .merge(gather(parameters.attributeScale))
            .merge(talents(parameters))
            .merge(initialCooldown(single.id, parameters.single.initialTicks))
            .merge(initialCooldown(splash.id, parameters.splash.initialTicks))
            .merge(stopDuringAction)
            .set(entered, {
                id: "yan-guardian/flight",
                priority: 0,
                invoke(battle, self) {
                    if (!hasSide(self) || !hasRoute(self) || !actions.hasAction(self)) {
                        return { state: battle, value: undefined };
                    }

                    const host = ref(self);
                    battle = install(battle, host, trace, {
                        source: host,
                        scopes: [],
                        expiration: { type: "INFINITE" },
                        enabled: true,
                        resistable: false,
                        durable: true,
                    }).state;
                    battle = update(
                        battle,
                        host,
                        compose(
                            setRestriction({
                                id: "yan-guardian/in-range",
                                group: null,
                                value: {
                                    allows: (state, { self }) =>
                                        !hasSide(self) ||
                                        !targets(state, self, parameters.rangeRadius).some(
                                            () => true,
                                        ),
                                },
                            }),
                            actions.setRestriction({
                                id: "yan-guardian/casting",
                                group: null,
                                value: {
                                    allows: (state, { self }) =>
                                        !actions.hasExecution(state, ref(self), null),
                                },
                            }),
                        ),
                    );

                    return { state: battle, value: undefined };
                },
            })
            .merge(faceRouteOnEntry),
        layer: { type: "AIR" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        action: {
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            engagementAttack: null,
            definitions: [single, splash, attack],
            select: (battle, self) => ({
                state: battle,
                value: [mode(self) === 1 ? single.id : splash.id, attack.id],
            }),
        },
    };
}
