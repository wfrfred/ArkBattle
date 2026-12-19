import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { chain, topK } from "../../../../../core/common/collection/order.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import type { TilePosition } from "../../../../../core/geometry/coordinate.js";
import * as projectiles from "../../../../../core/projectile/index.js";
import { secondsToTicks, perSecondToPerTick } from "../../../../../core/tick.js";
import {
    resolveAttack,
    setAttackContribution,
    removeAttackContribution,
} from "../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { create, faceTarget, type Attack } from "../../../../common/actions/attack.js";
import * as singleTarget from "../../../../common/projectiles/single-target.js";
import * as projectileEvents from "../../../../common/projectiles/event.js";
import * as tracking from "../../../../common/projectiles/tracking.js";
import { candidates, heal, inRange, priority, type Recipient } from "../healing.js";
import { createFlight } from "./flight.js";
import { flying } from "./talent.js";
import type { Parameters } from "./parameters.js";
import type { Taraxacum } from "./unit.js";
import type { Operator } from "../../../common/unit.js";

type Skill = Extract<Parameters["skill"], { type: "S2" }>;

interface Splash extends tracking.FlightState {
    readonly target: Ref<Recipient>;
    readonly source: Ref<Operator>;
    readonly attack: number;
}

const splashTiles: readonly TilePosition[] = [
    [-1, -1],
    [0, -1],
    [1, -1],
    [-1, 0],
    [0, 0],
    [1, 0],
    [-1, 1],
    [0, 1],
    [1, 1],
];

const lifetimeTicks = secondsToTicks(10);

function splashProjectile(scale: number) {
    type Capabilities = projectiles.Slowable & projectiles.Eliminatable;

    const definition: projectiles.Definition<Splash, Capabilities> &
        projectiles.Eliminatable["definition"] = {
        id: "projectile_chr_taraxa_s2_2",
        eliminatable: true,
        target: tracking.target,
        onTick(battle, self) {
            const progress = tracking.advance(
                battle,
                self,
                perSecondToPerTick(5),
                projectiles.resolveMoveScale(self),
                lifetimeTicks,
            );
            battle = projectiles.update(battle, ref(self), {
                position: progress.position,
                state: {
                    ...self.state,
                    destination: progress.destination,
                    elapsedTicks: progress.elapsedTicks,
                },
            });

            return progress.reason === null
                ? battle
                : projectiles.remove(battle, ref(self), progress.reason);
        },
        onEnd(battle, self, reason) {
            const { source, target, attack } = self.state;

            if (reason === "ELIMINATED" || !canReceiveHp(battle, target)) {
                return battle;
            }

            battle = projectileEvents.impact(battle, self, target);

            return heal(battle, source, target, attack, scale);
        },
    };

    return (
        battle: BattleState,
        source: Ref<Operator>,
        center: Ref<Recipient>,
        target: Ref<Recipient>,
    ) => {
        const owner = source.get(battle);
        const origin = center.get(battle);
        const receiver = target.get(battle);
        if (
            owner?.lifecycle !== "ACTIVE" ||
            origin?.lifecycle !== "ACTIVE" ||
            receiver?.lifecycle !== "ACTIVE"
        ) {
            return battle;
        }

        const initialized = projectiles.initialize<Splash, Capabilities, typeof definition>(
            battle,
            {
                definition,
                position: origin.position,
                side: owner.side.value,
                move: { contributions: [] },
                state: {
                    target,
                    source,
                    attack: resolveAttack(battle, owner),
                    destination: receiver.position,
                    elapsedTicks: 0,
                },
            },
        );

        return projectileEvents.launch(initialized.state, initialized.value, center);
    };
}

export function createS2(skill: Skill, normal: Attack<object, object, Taraxacum>) {
    const splash = splashProjectile(skill.splashScale);
    const primary = singleTarget.create<Operator, { readonly attack: number }>(
        { id: "projectile_chr_taraxa_s2_1", speedPerSecond: 10, lifetimeTicks },
        (battle, source, center, snapshot) => {
            battle = heal(battle, source, center, snapshot.attack, skill.healingScale);
            const owner = source.get(battle);
            const target = center.get(battle);
            if (owner?.lifecycle !== "ACTIVE" || target?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const recipients = topK(
                candidates(battle, owner)
                    .filter((unit) => ref(unit) !== center)
                    .filter(targeting.inRange(target.position, fromTiles(splashTiles, "RIGHT"))),
                skill.splashCount,
                priority(battle),
            );

            for (const recipient of recipients) {
                battle = splash(battle, source, center, ref(recipient));
            }

            return battle;
        },
    );
    const attack = create<Taraxacum>({
        id: "taraxacum/s2",
        normalAttack: true,
        applyWay: "NONE",
        period: { type: "ATTACK_SPEED" },
        hitType: null,
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 45,
            triggers: [{ type: "RELEASE", offsetTicks: 18 }],
            minScale: 0.1,
            maxScale: 1,
        },
        select(battle, host) {
            const source = host.get(battle)!;
            const compare = chain(
                (left: Recipient, right: Recipient) => Number(flying(right)) - Number(flying(left)),
                priority(battle),
            );

            return {
                state: battle,
                value: topK(candidates(battle, source).filter(inRange(source)), 1, compare).map(
                    ref,
                ),
            };
        },
        onStart: faceTarget,
        output(battle, host, execution) {
            const target = execution.state.round.targets[0];
            const source = host.get(battle)!;
            const unit = target.get(battle);
            const extra =
                unit !== undefined && flying(unit) && canReceiveHp(battle, target)
                    ? topK(
                          candidates(battle, source)
                              .filter(inRange(source))
                              .filter((candidate) => ref(candidate) !== target),
                          1,
                          priority(battle),
                      )
                    : [];
            const snapshot = { attack: resolveAttack(battle, source) };
            battle = primary(battle, host, target, snapshot);

            for (const candidate of extra) {
                battle = primary(battle, host, ref(candidate), snapshot);
            }

            return battle;
        },
    });

    return createFlight(
        skill,
        normal,
        attack,
        setAttackContribution({
            id: skill.id,
            group: null,
            value: [modifier({ multiplier: skill.attackBonus })],
        }),
        removeAttackContribution(skill.id),
    );
}
