import { create as modifier } from "../../../../core/common/modifier.js";
import * as effects from "../../../../core/effect/index.js";
import {
    blockFree,
    groundBoundImmunity,
    selfBind,
} from "../../../../core/effects/abnormal/index.js";
import { invincible, unbalanceImmunity } from "../../../../core/effects/protection/index.js";
import {
    hasAction,
    setState,
    type ActionCapability,
} from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import * as locomotion from "../../../../core/unit/capability/locomotion/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import { hasRoute, reassign, type Route } from "../../../../core/unit/capability/route/index.js";
import { shiftable, type Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { hasTargetable } from "../../../../core/unit/capability/targetable/capability.js";
import { compose, entered, ref, update, type Unit } from "../../../../core/unit/index.js";
import { actionAttributes } from "../../../common/capabilities.js";
import { innateImmunities } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { launcher, phase, select } from "./action.js";
import { falldown } from "./falldown.js";
import type { Parameters } from "./parameters.js";
import { recoil } from "./recoil.js";

export { launch, phase } from "./action.js";

export type ImpactMachine = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<ImpactMachine>;

export type Definition = ImpactMachine["definition"];

const protection = effects.composeEffect(unbalanceImmunity, [blockFree, groundBoundImmunity]);

const startup: effects.Definition<object, Unit & ActionCapability> = {
    id: "impact-machine/startup",
    group: null,
    initialize: () => ({}),
    onEnd(battle, self, reason) {
        const unit = self.ref.host.get(battle);
        if (reason !== "EXPIRED" || unit?.lifecycle !== "ACTIVE") {
            return battle;
        }

        return setState(battle, ref(unit.action.actions.get(launcher)!), { phase: "DOCKED" });
    },
};

export function create(parameters: Parameters): Definition {
    const speed = [modifier({ finalScaler: parameters.speedScale })];
    const hooks = innateImmunities(parameters.immunities)
        .merge(recoil(parameters.recoil))
        .set(entered, {
            id: "impact-machine/initialize",
            priority: 0,
            invoke(battle, unit) {
                if (
                    hasAction(unit) &&
                    hasTargetable(unit) &&
                    shiftable.hasShiftable(unit) &&
                    hasRoute(unit)
                ) {
                    const host = ref(unit);
                    const initial: effects.Initial = {
                        source: host,
                        scopes: [],
                        expiration: { type: "INFINITE" },
                        enabled: true,
                        resistable: false,
                        durable: true,
                    };
                    battle = effects.install(battle, host, protection, initial).state;
                    battle = effects.install(battle, host, invincible, initial).state;
                    battle = effects.install(battle, host, selfBind, initial).state;
                    battle = effects.install(battle, host, startup, {
                        ...initial,
                        expiration: effects.duration(75),
                    }).state;
                    battle = update(
                        battle,
                        host,
                        compose(
                            locomotion.setMode("FLY"),
                            locomotion.setRestriction({
                                id: "impact-machine/flight",
                                group: null,
                                value: { allows: (_battle, { self }) => phase(self) === "MOVING" },
                            }),
                            locomotion.setSpeedContribution({
                                id: "impact-machine/speed",
                                group: null,
                                value: (_battle, self) => (phase(self) === "MOVING" ? speed : []),
                            }),
                        ),
                    );

                    const { main } = unit.route;
                    const { destination } = main.plan;
                    if (destination?.type === "EXIT") {
                        battle = update(
                            battle,
                            host,
                            reassign(ref(main), {
                                ...main.plan,
                                destination: { type: "MOVE", position: destination.position },
                            }),
                        );
                    }
                }

                return { state: battle, value: undefined };
            },
        });

    return {
        ...baseUnit(parameters),
        hooks,
        layer: { type: "AIR" },
        hitbox: { shape: { type: "BOX", offset: [0, 0], halfExtents: [0.5, 1.475] } },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
        action: {
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            engagementAttack: null,
            definitions: [launcher, falldown(parameters.attackScale)],
            select: (battle, self) => select(battle, self, parameters.limit),
        },
    };
}
