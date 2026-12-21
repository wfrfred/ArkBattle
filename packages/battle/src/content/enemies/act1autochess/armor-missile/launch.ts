import type { State as BattleState } from "../../../../core/battle/index.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import { World } from "../../../../core/geometry/coordinate.js";
import { Hooks } from "../../../../core/hook.js";
import * as projectiles from "../../../../core/projectile/index.js";
import { perSecondToPerTick, secondsToTicks } from "../../../../core/tick.js";
import { living } from "../../../../core/unit/capability/vitality/index.js";
import * as units from "../../../../core/unit/index.js";
import * as event from "../../../common/projectiles/event.js";
import * as tracking from "../../../common/projectiles/tracking.js";
import { explode } from "./blast.js";
import type { Parameters } from "./parameters.js";
import { create, type ArmorMissile } from "./unit.js";

interface Flight extends tracking.FlightState {
    readonly follower: Ref<ArmorMissile>;
    readonly blast: Parameters["blast"];
}

type Capabilities = projectiles.Slowable & projectiles.Eliminatable;

type Definition = projectiles.Definition<Flight, Capabilities> &
    projectiles.Eliminatable["definition"];

const speed = perSecondToPerTick(0.45);
const lifetime = secondsToTicks(100);

const flight: Definition = {
    id: "projectile_enemy_acstmr",
    eliminatable: true,
    target: tracking.target,
    onTick(battle, self) {
        const { follower, target } = self.state;
        const current = target.get(battle);
        if (!current || !living(current)) {
            return projectiles.remove(battle, ref(self), "EXPLICIT");
        }

        const delta = projectiles.resolveMoveScale(self);
        const progress = tracking.advance(battle, self, speed, delta, lifetime);
        const { position, destination, elapsedTicks, reason } = progress;
        battle = projectiles.update(battle, ref(self), {
            position,
            state: { ...self.state, destination, elapsedTicks },
        });
        battle = units.update(battle, follower, units.setPosition(position));

        return reason === null ? battle : projectiles.remove(battle, ref(self), reason);
    },
    onEnd(battle, self, reason) {
        const { follower, target, blast } = self.state;
        const missile = follower.get(battle);
        if (missile?.lifecycle !== "ACTIVE") {
            return battle;
        }
        if (reason !== "ARRIVED") {
            return units.remove(battle, follower, { reason: "SCRIPT" });
        }

        battle = event.impact(battle, self, target);
        battle = units.remove(battle, follower, { reason: "DEATH", killer: follower });

        return explode(battle, missile, blast);
    },
};

export function launch(
    battle: BattleState,
    source: Ref<units.Unit>,
    target: Ref<units.Unit>,
    parameters: Parameters,
): BattleState {
    const owner = source.get(battle);
    const victim = target.get(battle);
    if (owner?.lifecycle !== "ACTIVE" || !victim || !living(victim)) {
        return battle;
    }

    const position = owner.position;
    const missile = units.initialize(battle, {
        definition: create(parameters),
        position,
        hooks: Hooks.empty(),
        initial: {
            facing: { direction: position[0] > victim.position[0] ? "LEFT" : "RIGHT" },
            locomotion: { mode: "FLY" },
            route: {
                plan: { startPosition: World.toTile(position), destination: null, checkpoints: [] },
                offset: [0, 0],
            },
        },
    });
    const follower = ref(missile.value);
    battle = units.add(missile.state, missile.value);

    if (follower.get(battle)?.lifecycle !== "ACTIVE") {
        return battle;
    }

    const shot = projectiles.initialize<Flight, Capabilities, Definition>(battle, {
        definition: flight,
        position,
        side: missile.value.side.value,
        move: { contributions: [] },
        state: {
            follower,
            target,
            destination: victim.position,
            elapsedTicks: 0,
            blast: parameters.blast,
        },
    });
    const projectile = ref(shot.value);
    battle = units.update(
        shot.state,
        follower,
        units.setHook(units.removing, {
            id: "armor-missile/stop-flight",
            priority: 0,
            invoke(state) {
                if (projectile.get(state)?.lifecycle === "ACTIVE") {
                    state = projectiles.remove(state, projectile, "EXPLICIT");
                }

                return { state, value: undefined };
            },
        }),
    );

    return event.launch(battle, shot.value, source);
}
