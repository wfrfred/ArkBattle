import type { State } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../core/common/vector.js";
import type { WorldPosition } from "../../../../../core/geometry/coordinate.js";
import * as projectiles from "../../../../../core/projectile/index.js";
import { TICKS_PER_SECOND } from "../../../../../core/tick.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import * as singleTarget from "../../../../common/projectiles/single-target.js";
import type { Amiya } from "./unit.js";

type Target = Ref<Unit & Vitality>;

interface Snapshot {
    readonly attack: number;
    readonly hit: damage.AttackHit;
}

interface Flight extends Snapshot {
    readonly source: Ref<Amiya>;
    readonly target: Target;
    readonly destination: WorldPosition;
    readonly elapsed: number;
}

type Capabilities = projectiles.Slowable & projectiles.Eliminatable;

function impact(
    battle: State,
    host: Ref<Amiya>,
    target: Target,
    snapshot: Snapshot,
    type: "ARTS" | "TRUE",
    multiplier: number,
) {
    const source = host.get(battle);
    const power = source === undefined ? snapshot.attack : resolveAttack(battle, source);

    return damage.deal(
        battle,
        damage.createRequest({
            source: source === undefined ? null : host,
            killer: host,
            target,
            applyWay: "RANGED",
            attackHit: snapshot.hit,
            parameters: { type, attack: { power, multiplier } },
        }),
    ).state;
}

const warmup = 0.15 * TICKS_PER_SECOND;
const arrival = warmup + 0.15 * TICKS_PER_SECOND;

export function artsProjectile(id: string, scale: number) {
    const definition: projectiles.Definition<Flight, Capabilities> &
        projectiles.Eliminatable["definition"] = {
        id,
        eliminatable: true,
        onTick(battle, self) {
            const { target, elapsed } = self.state;
            const next = elapsed + projectiles.resolveMoveScale(self);
            const destination = target.get(battle)?.position ?? self.state.destination;
            const start = Math.max(warmup, elapsed);
            const progress = Math.max(0, Math.min(1, (next - start) / (arrival - start)));
            const identity = ref(self);
            battle = projectiles.update(battle, identity, {
                position: Vec2.lerp(self.position, destination, progress),
                state: { ...self.state, destination, elapsed: next },
            });

            return next >= arrival ? projectiles.remove(battle, identity, "ARRIVED") : battle;
        },
        onEnd(battle, self, reason) {
            const { source, target } = self.state;

            return reason === "ELIMINATED" || !canReceiveHp(battle, target)
                ? battle
                : impact(battle, source, target, self.state, "ARTS", scale);
        },
    };

    return (battle: State, host: Ref<Amiya>, target: Target, hit: damage.AttackHit) => {
        const source = host.get(battle);
        const recipient = target.get(battle);
        if (
            source?.lifecycle !== "ACTIVE" ||
            recipient === undefined ||
            !canReceiveHp(battle, target)
        ) {
            return battle;
        }

        const initialized = projectiles.initialize<Flight, Capabilities, typeof definition>(
            battle,
            {
                definition,
                move: { contributions: [] },
                position: source.position,
                side: source.side.value,
                state: {
                    source: host,
                    target,
                    destination: recipient.position,
                    elapsed: 0,
                    hit,
                    attack: resolveAttack(battle, source),
                },
            },
        );

        return projectiles.add(initialized.state, initialized.value);
    };
}

const launchChimera = singleTarget.create<Amiya, Snapshot>(
    { id: "projectile_amiya_s3", speedPerSecond: 10, lifetimeTicks: 300 },
    (battle, host, target, snapshot) => impact(battle, host, target, snapshot, "TRUE", 1),
);

export function chimeraProjectile(
    battle: State,
    host: Ref<Amiya>,
    target: Target,
    hit: damage.AttackHit,
) {
    const source = host.get(battle)!;

    return launchChimera(battle, host, target, { attack: resolveAttack(battle, source), hit });
}
