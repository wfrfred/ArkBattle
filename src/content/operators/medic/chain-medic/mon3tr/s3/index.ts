import type { State } from "../../../../../../core/battle/index.js";
import { ref, type Ref } from "../../../../../../core/common/ref.js";
import type { TilePosition } from "../../../../../../core/geometry/coordinate.js";
import { defer } from "../../../../../../core/lifetime/index.js";
import * as actions from "../../../../../../core/unit/capability/action/index.js";
import type { Deployable } from "../../../../../../core/unit/capability/deployable/index.js";
import type { Unit } from "../../../../../../core/unit/index.js";
import * as skills from "../../../../../../core/unit/capability/skill/index.js";
import { hpRatio } from "../../../../../../core/unit/capability/vitality/index.js";
import { resetAttack } from "../../../../../common/actions/attack.js";
import * as paidCast from "../../../../../common/actions/paid-cast.js";
import { forceRetreat } from "../../../../common/forced-retreat.js";
import { createNormal } from "../attack.js";
import type { Parameters, S3 } from "../parameters.js";
import { current } from "../summons/card.js";
import type { Mon3tr } from "../unit.js";
import { createAssault, resume } from "./assault.js";
import { journeyCard, pending, type Meltdown } from "./card.js";
import { outbound, restore, returnHome } from "./movement.js";

interface Cast {
    readonly activation: skills.ActivationRef;
    readonly landing: TilePosition;
    readonly token: Ref<Unit & Deployable>;
}

function createCast(): actions.Definition<object, Cast, Mon3tr> {
    return {
        id: "mon3tr/meltdown-begin",
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "FIXED", ticks: 0 },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const token = current(battle, host);
            const active = host.get(battle)?.skill.activation;
            if (!token || active?.lifecycle !== "ACTIVE") {
                return { state: battle, value: null };
            }

            return {
                state: battle,
                value: {
                    activation: ref(active),
                    landing: token.get(battle)!.occupancy.tile,
                    token,
                },
            };
        },
        onStart: (battle, _host, self) => forceRetreat(battle, self.state.token),
        onTick: (battle, _host, self) =>
            battle.tick >= self.startedAtTick + 20 ? actions.finish(battle, ref(self)) : battle,
        onEnd(battle, host, self, _action, end) {
            const { activation, landing } = self.state;
            if (activation.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            return end.type === "FINISHED"
                ? defer(battle, (battle) => outbound(battle, host, activation, landing))
                : skills.cancel(battle, activation, end.reason);
        },
    };
}

export function createS3(parameters: Parameters, skill: S3) {
    const normal = createNormal(parameters);
    const cast = createCast();
    const assault = createAssault(parameters, skill);
    const definition: skills.Definition<object, Meltdown, Mon3tr> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        onEnter: restore,
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            accepts(battle, host) {
                const card = host.get(battle)!.deployable.card;

                return (
                    card !== null &&
                    !pending(journeyCard(battle, card)) &&
                    current(battle, host) !== undefined
                );
            },
            initialize: () => ({
                state: { journey: null, lethalRatio: null },
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, self) {
                battle = actions.cancelForUnit(battle, host, "MODE_CHANGED");

                return paidCast.start(battle, host, ref(self), cast, "REDEPLOY_FAILED");
            },
            onResume: (battle, host, self) =>
                resume(battle, host, self, parameters.reconstruction, skill),
            onEnd(battle, host, self, _skill, end) {
                const unit = host.get(battle);
                if (unit?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                const { journey, lethalRatio } = self.state;
                if (journey) {
                    const ratio = lethalRatio ?? hpRatio(unit);

                    return defer(battle, (battle) => returnHome(battle, host, journey, ratio));
                }

                battle = paidCast.cancel(
                    battle,
                    host,
                    ref(self),
                    cast,
                    (state) => state.activation,
                    "MODE_CHANGED",
                );
                battle = resetAttack(battle, host, normal);

                return end.type === "CANCELLED" && end.reason === "REDEPLOY_FAILED"
                    ? skills.modify(battle, host, skill.cost, true).state
                    : battle;
            },
        },
    };

    return {
        skill: definition,
        action: {
            definitions: [normal, cast, assault],
            select: (battle: State, self: Mon3tr) => ({
                state: battle,
                value: self.action.actions.get(cast)!.execution
                    ? []
                    : [self.skill.activation?.lifecycle === "ACTIVE" ? assault.id : normal.id],
            }),
        },
    };
}
