import type { State as BattleState } from "../../battle/state.js";
import type { Contribution } from "../../common/contribution.js";
import { forHost, reconcile, type Effect } from "../../effect/index.js";
import { end } from "../../lifetime/index.js";
import type { Restriction } from "../../restriction.js";
import { compose, optional, ref, update, type Change, type Unit } from "../../unit/index.js";
import { blockable, blocker } from "../../unit/capability/blocking/index.js";
import * as layer from "../../unit/capability/layer/index.js";
import * as locomotion from "../../unit/capability/locomotion/capability.js";
import { shiftable } from "../../unit/capability/shifting/index.js";
import { controlRestrictionsWithoutMovement, interruptActions } from "./restrictions.js";
import { isEffectiveEffect } from "./rules.js";

export const LEVITATE_ID = "control/levitate";

export const GROUND_BOUND_ID = "control/ground-bound";

type Host = Unit & layer.Layer;

type Control = typeof LEVITATE_ID | typeof GROUND_BOUND_ID;

const WINNER_ID = "control/levitate/winner";

export const levitateRestriction: Restriction<unknown> = { allows: () => false };

export function winningLayerControl(unit: Unit, control: Control): boolean {
    return layer.hasLayer(unit) && layer.resolveContribution(unit)?.id === control;
}

function winnerRestrictions(
    entry: Contribution<Restriction<unknown>>,
    enabled: boolean,
): Change<Unit> {
    const { id } = entry;

    return compose(
        controlRestrictionsWithoutMovement(id, enabled, entry.value),
        optional(
            blockable.hasBlockable,
            enabled ? blockable.setRestriction(entry) : blockable.removeRestriction(id),
        ),
        optional(
            shiftable.hasShiftable,
            enabled ? shiftable.setRestriction(entry) : shiftable.removeRestriction(id),
        ),
    );
}

function releaseOnControlEdge(levitateEntered: boolean): Change<Host> {
    return (self) => ({
        next: self,
        settlements: [
            (battle) => {
                const current = ref(self).get(battle);
                if (current === undefined) {
                    return battle;
                }
                if (blockable.hasBlockable(current)) {
                    return blockable.release(battle, ref(current));
                }
                if (levitateEntered && blocker.hasBlocker(current)) {
                    return blocker.releaseAll(battle, ref(current));
                }

                return battle;
            },
        ],
    });
}

export function updateLayerControl(
    battle: BattleState,
    self: Effect<object, Host>,
    control: Control,
    enabled: boolean,
): BattleState {
    const host = self.ref.host;
    const unit = host.get(battle);
    if (unit === undefined) {
        return battle;
    }

    // The callbacks publish ACTIVE lifecycles one at a time, even during bulk immunity reconciliation.
    const present =
        enabled ||
        forHost(battle, host).some(
            (effect) => effect.definition.id === control && effect.lifecycle === "ACTIVE",
        );
    const previous = layer.resolveContribution(unit);
    const currentEntry = unit.layer.contributions.find((entry) => entry.id === control);
    const layerChange = present
        ? layer.setContribution(
              currentEntry ?? {
                  id: control,
                  group: {
                      id: "layer",
                      priority: (previous?.group?.priority ?? 0) + 1,
                  },
                  value: control === LEVITATE_ID ? "AIR" : "GROUND",
              },
          )
        : layer.removeContribution(control);

    const winner = layer.resolveContribution(layerChange(unit).next);
    const levitateEntered = winner?.id === LEVITATE_ID && previous?.id !== LEVITATE_ID;
    const levitateExited = winner?.id !== LEVITATE_ID && previous?.id === LEVITATE_ID;
    const groundBoundEdge = (winner?.id === GROUND_BOUND_ID) !== (previous?.id === GROUND_BOUND_ID);

    const changes: [Change<Host>, ...Change<Host>[]] = [layerChange];
    if (levitateEntered || groundBoundEdge) {
        changes.push(releaseOnControlEdge(levitateEntered));
    }
    if (control === LEVITATE_ID) {
        const id = `@effect/${self.id}/levitate`;
        changes.push(
            optional(
                locomotion.hasLocomotion,
                enabled
                    ? locomotion.setRestriction({ id, group: null, value: levitateRestriction })
                    : locomotion.removeRestriction(id),
            ),
        );
    }

    const winnerEntry = { id: WINNER_ID, group: null, value: levitateRestriction };
    if (levitateEntered || levitateExited) {
        changes.push(winnerRestrictions(winnerEntry, levitateEntered));
    }

    battle = update(battle, host, compose(...changes));
    battle = reconcile(battle, host);

    if (!levitateEntered) {
        return battle;
    }

    // A nested exit and re-entry may elect the same raw contribution again.
    const active = (current: BattleState) => {
        const latest = host.get(current);

        return (
            latest?.lifecycle === "ACTIVE" &&
            shiftable.hasShiftable(latest) &&
            layer.resolveContribution(latest) === winner &&
            latest.shiftable.restrictions.includes(winnerEntry) &&
            forHost(current, host).some(
                (effect) =>
                    effect.definition.id === LEVITATE_ID && isEffectiveEffect(current, effect),
            )
        );
    };

    if (!active(battle)) {
        return battle;
    }

    const unbalance = host.get(battle);
    if (
        unbalance !== undefined &&
        shiftable.hasShiftable(unbalance) &&
        unbalance.shiftable.unbalance?.lifecycle === "ACTIVE"
    ) {
        battle = end(battle, ref(unbalance.shiftable.unbalance), "RESTRICTED");
    }

    return active(battle) ? interruptActions(battle, host, active) : battle;
}
