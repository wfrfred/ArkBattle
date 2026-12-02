import type { State as BattleState } from "../../../../../core/battle/index.js";
import {
    applyDamage,
    calculateDamage,
    type Request,
} from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { install, type Definition as EffectDefinition } from "../../../../../core/effect/index.js";
import { camouflageRestriction } from "../../../../../core/effects/visibility.js";
import * as projectiles from "../../../../../core/projectile/index.js";
import { perSecondToPerTick, secondsToTicks } from "../../../../../core/tick.js";
import * as attribute from "../../../../../core/unit/attribute.js";
import { hasLayer } from "../../../../../core/unit/capability/layer/index.js";
import { hasTargetable } from "../../../../../core/unit/capability/targetable/capability.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { all, update, type Unit } from "../../../../../core/unit/index.js";
import { move } from "../../../../common/projectiles/bolt.js";
import type * as tracking from "../../../../common/projectiles/tracking.js";
import type { Meteorite } from "./unit.js";

type Target = Unit & vitality.Vitality;

export interface Shell {
    readonly attackBonus: number;
    readonly scale: number;
    readonly radius: number;
    readonly penetration: number;
    readonly debuff: { readonly defense: number; readonly ticks: number } | null;
}

interface State extends tracking.State {
    readonly source: Ref<Meteorite>;
    readonly target: Ref<Target>;
    readonly selectionSource: Meteorite;
    readonly cachedAttack: number;
    readonly shell: Shell;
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

function reduction(defense: number): EffectDefinition<object, Target> {
    return {
        id: "meteorite/high-explosive-shell",
        group: {
            id: "meteorite/high-explosive-shell",
            type: "DEFAULT",
            priority: -1,
        },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.setContribution("defense", {
                    id: `effect/${self.id}/defense`,
                    group: null,
                    value: [modifier({ addition: defense })],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.removeContribution("defense", `effect/${self.id}/defense`),
            ),
    };
}

function explode(battle: BattleState, self: projectiles.Projectile<State>) {
    const { target: main, source, selectionSource, shell } = self.state;
    const target = main.get(battle);
    // Normal splash (including S1) survives loss of the selected target.
    // The S2 program requires that the original target is still available.
    const direct = target?.lifecycle === "ACTIVE" && vitality.isAlive(target);
    if (shell.debuff !== null && !direct) {
        return battle;
    }

    const origin = target?.position ?? self.state.destination;
    const selector = source.get(battle) ?? selectionSource;
    const candidates: Ref<Target>[] = direct ? [main] : [];
    candidates.push(
        ...all(battle)
            .filter(hasTargetable)
            .filter(
                targeting.damage(
                    selector,
                    (restriction) => restriction === camouflageRestriction,
                )(battle),
            )
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(hasLayer)
            .filter(
                targeting.inRange(origin, [
                    { type: "CIRCLE", offset: [0, 0], radius: shell.radius },
                ]),
            )
            .map(ref)
            .filter((reference) => reference !== main)
            .toArray(),
    );

    for (const receiver of candidates) {
        const current = receiver.get(battle);
        if (current?.lifecycle !== "ACTIVE" || !vitality.isAlive(current)) {
            continue;
        }
        if (shell.debuff !== null) {
            battle = install(battle, receiver, reduction(shell.debuff.defense), {
                source: source.get(battle) === undefined ? null : source,
                scopes: [],
                enabled: true,
                expiration: { type: "DEADLINE", tick: battle.tick + shell.debuff.ticks },
            }).state;
        }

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
                            : attack(battle, owner, shell.attackBonus),
                    multiplier: shell.scale,
                    addition: 0,
                },
                penetration: { fixed: shell.penetration, proportional: 0 },
            },
        };
        battle = applyDamage(request, calculateDamage(battle, request, null), null).state;
    }

    return battle;
}

function create(id: string): Projectile {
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
        onEnd: (battle, self, reason) => (reason === "ARRIVED" ? explode(battle, self) : battle),
    };
}

const normal = create("projectile_meteo");
const enhanced = create("projectile_meteo_s1");
const highExplosive = create("projectile_meteo_s2");

export function launch(
    battle: BattleState,
    host: Ref<Meteorite>,
    targetRef: Ref<Unit>,
    shell: Shell,
): BattleState {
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

    let definition = shell.radius === 2 ? enhanced : normal;
    if (shell.debuff !== null) {
        definition = highExplosive;
    }

    const initialized = projectiles.initialize<State, projectiles.Slowable, Projectile>(battle, {
        definition,
        side: source.definition.classification.side,
        position: source.position,
        move: { contributions: [] },
        state: {
            source: host,
            target: ref(target),
            selectionSource: source,
            cachedAttack: attack(battle, source, shell.attackBonus),
            destination: target.position,
            shell,
            elapsedTicks: 0,
            launchedAtTick: battle.tick,
        },
    });

    return projectiles.add(initialized.state, initialized.value);
}
