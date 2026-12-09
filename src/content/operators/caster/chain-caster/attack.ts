import type { AttackHit } from "../../../../core/battle/resource/damage.js";
import type { State as BattleState, Result } from "../../../../core/battle/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import { fromTiles } from "../../../../core/geometry/range.js";
import * as projectiles from "../../../../core/projectile/index.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../core/unit/index.js";
import {
    roundHit,
    type PreparedAttackDefinition,
    type Prepared,
    type ScaledAttackTiming,
    faceTarget,
} from "../../../common/actions/attack.js";
import { hatred } from "../../../common/targeting.js";
import type { Operator } from "../../common/unit.js";
import { candidates, launcher, type Chain, type ShotRef } from "./projectile.js";

export interface ChainAttack {
    readonly projectileId: string;
    readonly chain: Chain;
    readonly maxRoots: number;
    readonly attackScale: number;
    readonly waitForShots: boolean;
    readonly timing: ScaledAttackTiming;
}

export interface Round {
    readonly shots: readonly ShotRef[];
}

function inAttackRange(battle: BattleState, unit: Operator) {
    return candidates(battle, unit).filter(
        targeting.inRange(unit.position, fromTiles(unit.range.tiles, unit.occupancy.direction)),
    );
}

export function hasTarget(battle: BattleState, unit: Operator) {
    return inAttackRange(battle, unit).some(() => true);
}

export function behavior<H extends Operator, R extends Round>(
    config: ChainAttack,
): Pick<PreparedAttackDefinition<object, R, H>, "onStart" | "output" | "canFinish" | "onEnd"> & {
    readonly prepare: (battle: BattleState, host: Ref<H>) => Result<Prepared<Round>>;
} {
    const launch = launcher(config.projectileId, config.chain, config.attackScale);

    function fire(
        battle: BattleState,
        host: Ref<Operator>,
        targets: readonly Ref<Unit & Vitality>[],
        attackHit: AttackHit,
    ) {
        const shots: ShotRef[] = [];

        for (const target of targets) {
            const result = launch(battle, host, target, attackHit);
            battle = result.state;

            if (result.value !== null) {
                shots.push(result.value);
            }
        }

        return { state: battle, value: shots };
    }

    const release: Pick<
        PreparedAttackDefinition<object, R, H>,
        "output" | "canFinish" | "onEnd"
    > = config.waitForShots
        ? {
              output(battle, host, self) {
                  const result = fire(
                      battle,
                      host,
                      self.state.round.targets,
                      roundHit(self.state.round),
                  );
                  battle = result.state;
                  const identity = ref(self);
                  const current = identity.get(battle);
                  if (current?.lifecycle !== "ACTIVE") {
                      return battle;
                  }

                  return actions.setExecutionState(battle, identity, {
                      ...current.state,
                      round: {
                          ...current.state.round,
                          data: { ...current.state.round.data, shots: result.value },
                      },
                  });
              },
              canFinish: (battle, _host, self) =>
                  self.state.round.data.shots.every((shot) => shot.get(battle) === undefined),
              onEnd(battle, _host, self) {
                  for (const shot of self.state.round.data.shots) {
                      if (shot.get(battle)?.lifecycle === "ACTIVE") {
                          battle = projectiles.remove(battle, shot, "EXPLICIT");
                      }
                  }

                  return battle;
              },
          }
        : {
              output: (battle, host, self) =>
                  fire(battle, host, self.state.round.targets, roundHit(self.state.round)).state,
          };

    return {
        prepare(battle, host) {
            const unit = host.get(battle)!;
            const targets = topK(inAttackRange(battle, unit), config.maxRoots, hatred(battle)).map(
                ref,
            );

            return {
                state: battle,
                value: { hitType: "ARTS", targets, timing: config.timing, data: { shots: [] } },
            };
        },
        onStart: faceTarget,
        ...release,
    };
}
