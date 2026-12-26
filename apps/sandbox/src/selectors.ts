import { playerDeployment } from "./data.js";
import { availableSummons } from "./formation.js";
import type { State as BattleState } from "arkbattle/core/battle/index.js";
import * as deployment from "arkbattle/core/battle/deployment/index.js";
import * as deck from "arkbattle/core/battle/deployment/deck/index.js";
import * as cards from "arkbattle/core/battle/deployment/deck/card/index.js";
import type { Card } from "arkbattle/core/battle/deployment/deck/card/index.js";
import type { Ref } from "arkbattle/core/common/ref.js";
import { TICKS_PER_SECOND } from "arkbattle/core/tick.js";
import { all as allUnits, ref as unitRef, type Unit } from "arkbattle/core/unit/index.js";
import { belongsTo, side } from "arkbattle/core/unit/capability/classification/index.js";
import { canRetreat, hasDeployable } from "arkbattle/core/unit/capability/deployable/index.js";
import {
    canActivate,
    hasSkill,
    hasSp,
    ref as skillRef,
    resolveSpCapacity,
    resolveSpCost,
    type SkillCapability,
    startupExecution,
} from "arkbattle/core/unit/capability/skill/index.js";
import {
    hasVitality,
    hpRatio,
    resolveDefense,
    resolveMaxHp,
    resolveResistance,
} from "arkbattle/core/unit/capability/vitality/index.js";
import { hasOffense, resolveAttack } from "arkbattle/core/unit/capability/offense/index.js";
import { hasOccupancy } from "arkbattle/core/unit/capability/occupancy/index.js";
import { hasFacing } from "arkbattle/core/unit/capability/facing/index.js";
import { usedCapacity } from "arkbattle/core/battle/blocking/index.js";
import { isPresent } from "arkbattle/core/unit/capability/presence/index.js";
import { blocker } from "arkbattle/core/unit/capability/blocking/index.js";
import type { FacingDirection, SkillView, TileCoord } from "arkbattle-web";
import {
    projectSkillTrigger,
    unitKeyForId,
    type BattleRunner,
    type PlaybackSpeed,
} from "arkbattle-web/integration";
import type { SandboxScenario } from "./scenario.js";

const isAlly = side("ALLY");

export function hasAlliedSkill(unit: Unit): unit is Unit & SkillCapability {
    return isAlly(unit) && hasSkill(unit);
}

export interface DeckCardSummary {
    readonly ref: Ref<Card>;
    readonly unitDefId: string;
    readonly label: string;
    readonly cost: number;
    readonly stock: number;
    readonly stockSufficient: boolean;
    readonly cooldownSeconds: number;
    readonly ready: boolean;
    readonly affordable: boolean;
}

export interface SelectedUnitSummary {
    readonly key: string;
    readonly unit: Unit;
    readonly label: string;
    readonly hp: number | null;
    readonly maxHp: number | null;
    readonly atk: number | null;
    readonly def: number | null;
    readonly res: number | null;
    readonly blockCurrent: number | null;
    readonly blockCapacity: number | null;
    readonly tile: TileCoord | null;
    readonly deployDirection: FacingDirection | null;
    readonly horizontalFacing: "LEFT" | "RIGHT" | null;
    readonly canRetreatNow: boolean;
    readonly skill: {
        readonly trigger: SkillView["trigger"];
        readonly sp: {
            readonly current: number;
            readonly max: number;
            readonly cost: number | null;
        } | null;
        readonly active: boolean;
        readonly startup: boolean;
        readonly canActivate: boolean;
        readonly hasStop: boolean;
        readonly hasRetrigger: boolean;
    } | null;
}

export interface UiSnapshot {
    readonly tick: number;
    readonly historyLength: number;
    readonly cursorIndex: number;
    readonly paused: boolean;
    readonly speed: PlaybackSpeed;
    readonly dp: number;
    readonly dpMax: number;
    readonly slotsRemaining: number | null;
    readonly slotsUsed: number;
    readonly slotsLimit: number | null;
    readonly lpBalance: number;
    readonly lpTemporary: number;
    readonly killed: number;
    readonly finished: number;
    readonly total: number;
    readonly bossHpRatio: number | null;
    readonly deck: readonly DeckCardSummary[];
    readonly selectedUnit: SelectedUnitSummary | null;
    readonly draggingCardRef: Ref<Card> | null;
    readonly pendingPickerLabel: string | null;
}

export function formatTime(tick: number): string {
    const seconds = tick / TICKS_PER_SECOND;
    const mins = Math.floor(seconds / 60);
    const secs = (seconds % 60).toFixed(1).padStart(4, "0");

    return `${String(mins).padStart(2, "0")}:${secs}`;
}

export function selectUiSnapshot(
    runner: BattleRunner,
    scenario: SandboxScenario,
    selectedUnitKey: string | null,
    draggingCardRef: Ref<Card> | null,
    pendingPickerLabel: string | null,
    planned?: BattleState,
): UiSnapshot {
    const battle = runner.currentState();
    const account = playerDeployment(battle);
    const { dp } = account.get(battle)!;
    const dpMax = deployment.dp.resolveMax(dp);
    const layout = planned ?? battle;
    const slotsLimit = deployment.slot.resolveLimit(layout, account);
    const slotsRemaining = deployment.slot.remaining(layout, account);

    const hand: DeckCardSummary[] = [];
    for (const initial of deck.ordered(battle, account)) {
        const summon = planned && initial.owner?.type === "CARD";
        const current = summon ? planned : battle;
        const card = summon ? cards.ref(initial).get(current)! : initial;
        const stock = summon ? availableSummons(current, card) : card.supply.stock;
        if (summon ? stock === 0 : !cards.isInHand(current, card)) {
            continue;
        }

        const cost = cards.dp.resolveCost(current, card);
        hand.push({
            ref: cards.ref(card),
            unitDefId: card.unitDefinition.id,
            label: scenario.resolveLabel(card.unitDefinition.id),
            cost,
            stock,
            stockSufficient: card.supply.stock >= card.definition.supply.consumption,
            cooldownSeconds: summon ? 0 : card.supply.cooldown / TICKS_PER_SECOND,
            ready: summon || cards.supply.isReady(card),
            affordable: deployment.dp.canPay(dp, cost),
        });
    }

    const { bossEnemyId } = scenario.plan;
    let bossHpRatio: number | null = null;
    if (bossEnemyId !== null) {
        const boss = allUnits(battle).find((unit) => unit.definition.id === bossEnemyId);
        if (boss && hasVitality(boss)) {
            bossHpRatio = hpRatio(boss);
        } else {
            const spawned = scenario.plan.entries.some(
                (entry) => entry.definition.id === bossEnemyId && entry.atTick < battle.tick,
            );
            bossHpRatio = spawned ? 0 : 1;
        }
    }

    let selectedUnit: SelectedUnitSummary | null = null;
    if (selectedUnitKey !== null) {
        for (const unit of allUnits(battle)) {
            if (
                unit.lifecycle === "ACTIVE" &&
                isPresent(unit) &&
                unitKeyForId(unit.ref.id) === selectedUnitKey
            ) {
                const skill =
                    belongsTo(unit, account) && hasAlliedSkill(unit)
                        ? {
                              trigger: projectSkillTrigger(
                                  unit.skill.definition.activation?.trigger,
                              ),
                              sp: hasSp(unit)
                                  ? {
                                        current: unit.skill.sp.value,
                                        max: resolveSpCapacity(battle, unit),
                                        cost:
                                            unit.skill.sp.cost === null
                                                ? null
                                                : resolveSpCost(battle, unit),
                                    }
                                  : null,
                              active: unit.skill.activation?.lifecycle === "ACTIVE",
                              startup: startupExecution(unit) !== null,
                              canActivate: canActivate(battle, skillRef(unit.skill), null),
                              hasStop: Boolean(unit.skill.definition.activation?.operations?.STOP),
                              hasRetrigger: Boolean(
                                  unit.skill.definition.activation?.operations?.RETRIGGER,
                              ),
                          }
                        : null;

                selectedUnit = {
                    key: selectedUnitKey,
                    unit,
                    label: scenario.resolveLabel(unit.definition.id),
                    hp: hasVitality(unit) ? unit.vitality.health.hp : null,
                    maxHp: hasVitality(unit)
                        ? resolveMaxHp(unit.definition.vitality, unit.vitality)
                        : null,
                    atk: hasOffense(unit) ? resolveAttack(battle, unit) : null,
                    def: hasVitality(unit) ? resolveDefense(battle, unit) : null,
                    res: hasVitality(unit) ? resolveResistance(battle, unit) : null,
                    blockCurrent: blocker.hasBlocker(unit)
                        ? usedCapacity(battle, unitRef(unit))
                        : null,
                    blockCapacity: blocker.hasBlocker(unit)
                        ? blocker.resolveCapacity(unit.definition.blocker, unit.blocker)
                        : null,
                    tile: hasOccupancy(unit)
                        ? [unit.occupancy.tile[0], unit.occupancy.tile[1]]
                        : null,
                    deployDirection: hasOccupancy(unit) ? unit.occupancy.direction : null,
                    horizontalFacing: hasFacing(unit) ? unit.facing.direction : null,
                    canRetreatNow:
                        belongsTo(unit, account) &&
                        hasDeployable(unit) &&
                        canRetreat(battle, unitRef(unit)),
                    skill,
                };
                break;
            }
        }
    }

    return {
        tick: battle.tick,
        historyLength: runner.historyLength(),
        cursorIndex: runner.cursorIndex(),
        paused: runner.isPaused(),
        speed: runner.playbackSpeed(),
        dp: dp.balance,
        dpMax,
        slotsRemaining,
        slotsUsed: account.get(layout)!.slot.used,
        slotsLimit,
        lpBalance: battle.lifePoints.balance,
        lpTemporary: battle.lifePoints.temporary,
        killed: battle.statistics.killed,
        finished: battle.statistics.finished,
        total: battle.statistics.total,
        bossHpRatio,
        deck: hand,
        selectedUnit,
        draggingCardRef,
        pendingPickerLabel,
    };
}
