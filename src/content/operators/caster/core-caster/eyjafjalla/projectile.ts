import type { State as BattleState } from "../../../../../core/battle/index.js";
import { Vec2 } from "../../../../../core/common/vector.js";
import type { Ref } from "../../../../../core/common/ref.js";
import * as projectiles from "../../../../../core/projectile/index.js";
import { perSecondToPerTick, secondsToTicks } from "../../../../../core/tick.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { hasVitality, isAlive } from "../../../../../core/unit/capability/vitality/index.js";
import { ref, type Unit } from "../../../../../core/unit/index.js";
import * as hit from "../../../../common/projectiles/hit.js";
import * as tracking from "../../../../common/projectiles/tracking.js";
import { artsDamage } from "./damage.js";
import type { Parameters } from "./parameters.js";
import type { Eyjafjalla } from "./unit.js";

interface ProjectileState extends tracking.State, hit.State {
    readonly source: Ref<Eyjafjalla>;
    readonly target: hit.State["target"];
    readonly attack: number;
    readonly penetration: number;
    readonly speedPerTick: number;
    readonly elapsedTicks: number;
}

type Bolt = tracking.Definition<ProjectileState, projectiles.Slowable> & {
    readonly eliminatable: true;
};

const lifetime = secondsToTicks(10);

export function move<S extends tracking.State>(
    battle: BattleState,
    self: projectiles.Projectile<S>,
    speedPerTick: number,
    deltaTicks: number,
) {
    const moved = tracking.move(battle, self, speedPerTick, deltaTicks);
    const current = projectiles.ref(self).get(moved.state)!;

    return {
        state: moved.state,
        value:
            moved.value ||
            Vec2.distanceSquared(current.position, current.state.destination) <= 0.1 ** 2,
    };
}

function hitTarget(battle: BattleState, self: projectiles.Projectile<ProjectileState>) {
    return hit.traceTargetOnce(battle, self, (state, current, target) => {
        const data = current.state;
        const source = data.source.get(state);

        return artsDamage(state, {
            source: source === undefined ? null : data.source,
            target: ref(target),
            attackType: "NORMAL",
            applyWay: "RANGED",
            hitRecovery: true,
            power: source === undefined ? data.attack : resolveAttack(state, source),
            multiplier: 1,
            penetration: data.penetration,
        }).state;
    });
}

function createProjectile(id: string): Bolt {
    return {
        id,
        tracking: true,
        eliminatable: true,
        onTick(battle, self) {
            const reference = projectiles.ref(self);
            const delta = projectiles.resolveMoveScale(self);
            const elapsedTicks = self.state.elapsedTicks + delta;
            battle = projectiles.update(battle, reference, {
                state: { ...self.state, elapsedTicks },
            });

            if (elapsedTicks >= lifetime) {
                return projectiles.remove(battle, reference, "EXPIRED");
            }

            const moved = move(battle, reference.get(battle)!, self.state.speedPerTick, delta);

            return moved.value
                ? projectiles.remove(moved.state, reference, "ARRIVED")
                : moved.state;
        },
        onEnd: (battle, self, reason) =>
            reason === "ELIMINATED" ? battle : hitTarget(battle, self),
    };
}

const normalProjectile = createProjectile("projectile_amgoat");
const volcanoProjectile = createProjectile("projectile_amgoat_s3");

function launch(
    battle: BattleState,
    host: Ref<Eyjafjalla>,
    targetRef: Ref<Unit>,
    parameters: Parameters,
    definition: Bolt,
    speed: number,
) {
    const source = host.get(battle);
    const target = targetRef.get(battle);
    if (
        source === undefined ||
        target?.lifecycle !== "ACTIVE" ||
        !hasVitality(target) ||
        !isAlive(target)
    ) {
        return battle;
    }

    const initialized = projectiles.initialize<ProjectileState, projectiles.Slowable, Bolt>(
        battle,
        {
            definition,
            move: { contributions: [] },
            side: source.definition.classification.side,
            position: source.position,
            state: {
                source: host,
                target: ref(target),
                destination: target.position,
                attack: resolveAttack(battle, source),
                penetration: parameters.penetration,
                speedPerTick: perSecondToPerTick(speed),
                elapsedTicks: 0,
                hitAttempted: false,
                launchedAtTick: battle.tick,
            },
        },
    );

    return projectiles.add(initialized.state, initialized.value);
}

export function releaseNormal(
    battle: BattleState,
    host: Ref<Eyjafjalla>,
    target: Ref<Unit>,
    parameters: Parameters,
) {
    return launch(battle, host, target, parameters, normalProjectile, 10);
}

export function releaseVolcano(
    battle: BattleState,
    host: Ref<Eyjafjalla>,
    target: Ref<Unit>,
    parameters: Parameters,
) {
    return launch(battle, host, target, parameters, volcanoProjectile, 6);
}
