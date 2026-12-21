import { sourceApplied } from "../../../../core/battle/resource/hp/damage/index.js";
import { int } from "../../../../core/battle/rng.js";
import * as effects from "../../../../core/effect/index.js";
import { blockFree, selfBind, teleportImmunity } from "../../../../core/effects/abnormal/index.js";
import { unbalanceImmunity } from "../../../../core/effects/protection/index.js";
import {
    canStart,
    hasExecution,
    type ActionCapability,
} from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import type { SkillCapability } from "../../../../core/unit/capability/skill/index.js";
import { ref, removing } from "../../../../core/unit/index.js";
import { actionAttributes } from "../../../common/capabilities.js";
import { faceRouteOnEntry, initialCooldown, innateImmunities } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { clearArmor, deployArmor, hasArmor } from "../impact-machine/armor.js";
import { spawn } from "../swarm-machine/summon.js";
import { hasSquadTarget, normal, squad } from "./action.js";
import { armor, protection } from "./armor.js";
import type { Parameters } from "./parameters.js";

export type SimulatedMachine = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<SimulatedMachine> &
    SkillCapability<SimulatedMachine>;

export type Definition = SimulatedMachine["definition"];

const stationary = effects.composeEffect(unbalanceImmunity, [
    selfBind,
    blockFree,
    teleportImmunity,
]);

export function create(parameters: Parameters): Definition {
    const { enhanced } = parameters;
    const attack = normal(parameters);
    const flood = squad(parameters.squad);
    const { check, summon, launch } = armor(parameters);
    const cover = protection(parameters.reduction);
    const hooks = innateImmunities(parameters.immunities)
        .merge(faceRouteOnEntry)
        .set(sourceApplied, {
            id: "simulated-machine/summon",
            priority: 0,
            invoke(battle, { request }) {
                const owner = request.source?.get(battle);
                const victim = request.target.get(battle);
                if (owner?.lifecycle === "ACTIVE" && victim && request.nature !== "LOSS") {
                    battle = spawn(battle, owner, victim.position);
                }

                return { state: battle, value: undefined };
            },
        })
        .set(removing, {
            id: "simulated-machine/clear-armor",
            priority: 0,
            invoke: (battle, { unit }) => ({
                state: clearArmor(battle, ref(unit)),
                value: undefined,
            }),
        });

    return {
        ...baseUnit(parameters),
        hooks:
            enhanced && launch
                ? hooks.merge(initialCooldown(launch.id, enhanced.initialTicks))
                : hooks,
        layer: { type: "GROUND" },
        hitbox: { shape: { type: "BOX", offset: [0, 1], halfExtents: [2.475, 1.475] } },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
        skill: {
            definition: {
                id: "simulated-machine/sp",
                activation: null,
                initialize: (state) => ({ state, value: {} }),
                sp: parameters.sp,
                onEnter(battle, host) {
                    const initial: effects.Initial = {
                        source: host,
                        scopes: [],
                        expiration: { type: "INFINITE" },
                        enabled: true,
                        resistable: false,
                        durable: false,
                    };
                    battle = effects.install(battle, host, stationary, initial).state;
                    battle = effects.install(battle, host, cover, initial).state;

                    return check
                        ? effects.install(battle, host, check, initial).state
                        : deployArmor(battle, host);
                },
            },
        },
        action: {
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            engagementAttack: attack.id,
            definitions: launch ? [attack, launch, summon, flood] : [attack, summon, flood],
            select(battle, self) {
                const host = ref(self);
                if (hasExecution(battle, host, null)) {
                    return { state: battle, value: [] };
                }

                const ready: string[] = [];
                const sp = self.skill.sp!.value;
                if (
                    launch &&
                    canStart(battle, ref(self.action.actions.get(launch)!)) &&
                    hasArmor(battle, host)
                ) {
                    ready.push(launch.id);
                }
                if (
                    enhanced &&
                    sp >= enhanced.cost &&
                    canStart(battle, ref(self.action.actions.get(summon)!))
                ) {
                    ready.push(summon.id);
                }
                if (
                    sp >= parameters.squad.cost &&
                    canStart(battle, ref(self.action.actions.get(flood)!)) &&
                    hasSquadTarget(battle, self)
                ) {
                    ready.push(flood.id);
                }
                if (ready.length < 2) {
                    return { state: battle, value: [ready[0] ?? attack.id] };
                }

                const draw = int(battle, ready.length);

                return { state: draw.state, value: [ready[draw.value]!] };
            },
        },
    };
}
