import type { State as BattleState } from "../../../../../core/battle/index.js";
import {
    applyDamage,
    calculateDamage,
    type Request,
} from "../../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as projectiles from "../../../../../core/projectile/index.js";
import { perSecondToPerTick, secondsToTicks } from "../../../../../core/tick.js";
import * as attribute from "../../../../../core/unit/attribute.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { type Unit } from "../../../../../core/unit/index.js";
import { move } from "../../../../common/projectiles/bolt.js";
import type * as tracking from "../../../../common/projectiles/tracking.js";
import { blastTargets, NORMAL_SPLASH_RADIUS } from "../targeting.js";
import type { Meteorite } from "./unit.js";

type Target = Unit & vitality.Vitality;

interface Shell {
    readonly scale: number;
    readonly radius: number;
    readonly penetration: number;
    readonly needsMain: boolean;
    readonly beforeImpact?: (
        battle: BattleState,
        source: Ref<Meteorite>,
        target: Ref<Target>,
    ) => BattleState;
}

interface State extends tracking.State {
    readonly source: Ref<Meteorite>;
    readonly target: Ref<Target>;
    readonly selectionSource: Meteorite;
    readonly cachedAttack: number;
    readonly attackBonus: number;
    readonly elapsedTicks: number;
}

type Projectile = tracking.Definition<State, projectiles.Slowable> & {
    readonly eliminatable: true;
};

function attack(battle: BattleState, source: Meteorite, bonus: number) {
    const { offense } = source;
    // The talent is an additive ATK coefficient for this attack only.
    const stat = attribute.setContribution(offense.attack, {
        id: "meteorite/shot-talent",
        group: null,
        value: [modifier({ multiplier: bonus })],
    });

    return attribute.resolve(source.definition.offense.attack, stat, battle, source);
}

function explode(shell: Shell) {
    return function (battle: BattleState, self: projectiles.Projectile<State>) {
        const { target: main, source, selectionSource, attackBonus } = self.state;
        const target = main.get(battle);
        // Normal splash (including S1) survives loss of the selected target.
        // The S2 program requires that the original target is still available.
        const direct = target?.lifecycle === "ACTIVE" && vitality.isAlive(target);
        if (shell.needsMain && !direct) {
            return battle;
        }

        const origin = target?.position ?? self.state.destination;
        const selector = source.get(battle) ?? selectionSource;
        const candidates = blastTargets(battle, selector, origin, main, direct, shell.radius);

        for (const receiver of candidates) {
            const current = receiver.get(battle);
            if (current?.lifecycle !== "ACTIVE" || !vitality.isAlive(current)) {
                continue;
            }

            battle = shell.beforeImpact?.(battle, source, receiver) ?? battle;

            const owner = source.get(battle);
            const identity = owner === undefined ? null : source;
            const request: Request = {
                source: identity,
                killer: identity,
                target: receiver,
                attackType: "NORMAL",
                nature: "DAMAGE",
                applyWay: "RANGED",
                hitRecovery: true,
                parameters: {
                    type: "PHYSICAL",
                    attack: {
                        power:
                            owner === undefined
                                ? self.state.cachedAttack
                                : attack(battle, owner, attackBonus),
                        multiplier: shell.scale,
                        addition: 0,
                    },
                    penetration: {
                        fixed: owner === undefined ? 0 : shell.penetration,
                        proportional: 0,
                    },
                },
            };
            battle = applyDamage(request, calculateDamage(battle, request, null), null).state;
        }

        return battle;
    };
}

function create(id: string, shell: Shell): Projectile {
    const impact = explode(shell);

    return {
        id,
        tracking: true,
        eliminatable: true,
        onTick(battle, self) {
            const delta = projectiles.resolveMoveScale(self);
            const elapsedTicks = self.state.elapsedTicks + delta;
            if (elapsedTicks >= secondsToTicks(10)) {
                return projectiles.remove(battle, ref(self), "EXPIRED");
            }

            const moved = move(battle, self, perSecondToPerTick(10), delta);
            battle = projectiles.update(battle, ref(self), {
                position: moved.position,
                state: { ...self.state, elapsedTicks, destination: moved.destination },
            });

            return moved.reached ? projectiles.remove(battle, ref(self), "ARRIVED") : battle;
        },
        onEnd: (battle, self, reason) => (reason === "ARRIVED" ? impact(battle, self) : battle),
    };
}

export function launcher(id: string, shell: Shell) {
    const definition = create(id, shell);

    return (
        battle: BattleState,
        host: Ref<Meteorite>,
        targetRef: Ref<Unit>,
        attackBonus: number,
    ): BattleState => {
        const source = host.get(battle);
        const target = targetRef.get(battle);
        if (
            source?.lifecycle !== "ACTIVE" ||
            target?.lifecycle !== "ACTIVE" ||
            !vitality.hasVitality(target) ||
            !vitality.isAlive(target)
        ) {
            return battle;
        }

        const initialized = projectiles.initialize<State, projectiles.Slowable, Projectile>(
            battle,
            {
                definition,
                side: source.definition.classification.side,
                position: source.position,
                move: { contributions: [] },
                state: {
                    source: host,
                    target: ref(target),
                    selectionSource: source,
                    cachedAttack: attack(battle, source, attackBonus),
                    destination: target.position,
                    attackBonus,
                    elapsedTicks: 0,
                    launchedAtTick: battle.tick,
                },
            },
        );

        return projectiles.add(initialized.state, initialized.value);
    };
}

export function normal(penetration: number) {
    return launcher("projectile_meteo", {
        scale: 1,
        radius: NORMAL_SPLASH_RADIUS,
        penetration,
        needsMain: false,
    });
}
