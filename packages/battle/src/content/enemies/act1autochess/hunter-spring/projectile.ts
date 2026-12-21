import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import type { WorldPosition } from "../../../../core/geometry/coordinate.js";
import * as projectiles from "../../../../core/projectile/index.js";
import { perSecondToPerTick, secondsToTicks } from "../../../../core/tick.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import { roundHit, type AttackDefinition } from "../../../common/actions/attack.js";
import { selectPreferUnvisited } from "../../../common/chain.js";
import * as event from "../../../common/projectiles/event.js";
import * as single from "../../../common/projectiles/single-target.js";
import * as tracking from "../../../common/projectiles/tracking.js";
import type { Host } from "../../common/attack.js";
import { deal as elementalDamage } from "../../common/elemental-damage.js";
import type { Shield } from "./parameters.js";

type Launcher = Unit & Host;

type Target = Unit & Vitality;

type Output = AttackDefinition<Host>["output"];

interface Shot {
    readonly power: number;
    readonly attackHit: damage.AttackHit;
}

function hit(
    battle: BattleState,
    host: Ref<Launcher>,
    target: Ref<Target>,
    shot: Shot,
    multiplier: number,
    erosion: number,
) {
    const source = host.get(battle);
    const power = source ? resolveAttack(battle, source) : shot.power;
    battle = damage.deal(
        battle,
        damage.createRequest({
            source: source ? host : null,
            killer: host,
            target,
            attackHit: shot.attackHit,
            applyWay: "RANGED",
            parameters: { type: "PHYSICAL", attack: { power, multiplier } },
        }),
    ).state;

    return elementalDamage(
        battle,
        host.get(battle) ? host : null,
        target,
        "EROSION",
        power * erosion,
    );
}

export function bullet(multiplier: number): Output {
    const launch = single.create<Launcher, Shot>(
        { id: "projectile_enemy_actrpc", speedPerSecond: 10, lifetimeTicks: secondsToTicks(10) },
        (battle, host, target, shot) => hit(battle, host, target, shot, multiplier, 0),
    );

    return (battle, host, self) => {
        const { round } = self.state;

        return launch(battle, host, round.targets[0], {
            power: resolveAttack(battle, host.get(battle)!),
            attackHit: roundHit(round),
        });
    };
}

interface Flight extends Shot {
    readonly launcher: Launcher;
    readonly target: Ref<Target>;
    readonly destination: WorldPosition;
    readonly elapsedTicks: number;
    readonly history: readonly { readonly target: Ref<Target>; readonly tick: number }[];
}

type Capabilities = projectiles.Slowable & projectiles.Eliminatable;

export function bounce({ hits, erosion }: Extract<Shield, { type: "ELEMENTAL" }>): Output {
    const definition: projectiles.Definition<Flight, Capabilities> &
        projectiles.Eliminatable["definition"] = {
        id: "projectile_enemy_actrpb",
        eliminatable: true,
        target: tracking.target,
        onTick(battle, self) {
            const identity = ref(self);
            const { launcher, target, history } = self.state;
            const host = ref(launcher);
            const { position, destination, elapsedTicks, reason } = tracking.advance(
                battle,
                self,
                perSecondToPerTick(history.length === 0 ? 15 : 6),
                projectiles.resolveMoveScale(self),
                secondsToTicks(25),
            );
            const state = { ...self.state, destination, elapsedTicks };
            battle = projectiles.update(battle, identity, { position, state });

            if (reason === null) {
                return battle;
            }
            if (reason === "EXPIRED") {
                return projectiles.remove(battle, identity, reason);
            }

            if (canReceiveHp(battle, target)) {
                battle = event.impact(battle, self, target, position);
                battle = hit(battle, host, target, state, 0.8 ** history.length, erosion);
            }
            if (identity.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const visited = [...history, { target, tick: battle.tick }];
            if (visited.length >= hits) {
                return projectiles.remove(battle, identity, "ARRIVED");
            }

            const candidates = all(battle)
                .filter(targeting.damage(host.get(battle) ?? launcher)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(
                    targeting.inRange(position, [{ type: "CIRCLE", offset: [0, 0], radius: 1.7 }]),
                );
            const recent = visited.filter((item) => battle.tick - item.tick < secondsToTicks(0.7));
            const next = selectPreferUnvisited(
                candidates,
                targeting.distance(position),
                recent.map((item) => item.target),
            );

            return next === undefined
                ? projectiles.remove(battle, identity, "ARRIVED")
                : projectiles.update(battle, identity, {
                      position,
                      state: {
                          ...state,
                          history: visited,
                          target: ref(next),
                          destination: next.position,
                      },
                  });
        },
    };

    return (battle, host, self) => {
        const { round } = self.state;
        const target = round.targets[0].get(battle);
        if (!target || !canReceiveHp(battle, ref(target))) {
            return battle;
        }

        const launcher = host.get(battle)!;
        const created = projectiles.initialize<Flight, Capabilities, typeof definition>(battle, {
            definition,
            side: launcher.side.value,
            position: launcher.position,
            move: { contributions: [] },
            state: {
                launcher,
                target: ref(target),
                power: resolveAttack(battle, launcher),
                attackHit: roundHit(round),
                destination: target.position,
                elapsedTicks: 0,
                history: [],
            },
        });

        return event.launch(created.state, created.value, host);
    };
}
