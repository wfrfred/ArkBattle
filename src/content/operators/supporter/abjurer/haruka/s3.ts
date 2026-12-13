import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import { TICKS_PER_SECOND } from "../../../../../core/tick.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { setTiles } from "../../../../../core/unit/capability/range/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import { enhanceExisting } from "./bubble.js";
import type { Parameters } from "./parameters.js";
import type { Haruka } from "./unit.js";

export function createS3(
    p: Parameters,
    s: Extract<Parameters["skill"], { type: "S3" }>,
    startup: string,
): Definition<object, object, Haruka> {
    const bonus = compose(
        setTiles(s.range),
        offense.setAttackContribution({
            id: s.id,
            group: null,
            value: [modifier({ multiplier: s.attack })],
        }),
        actions.setIntervalContribution({
            id: s.id,
            group: null,
            value: [modifier({ addition: s.interval * TICKS_PER_SECOND })],
        }),
    );
    const remove = compose(
        setTiles(p.range),
        offense.removeAttackContribution(s.id),
        actions.removeIntervalContribution(s.id),
    );

    return {
        id: s.id,
        sp: s.sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup,
            cost: s.cost,
            requirement: s.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: s.durationTicks },
            }),
            onStart(battle, host, active) {
                battle = resetAttack(update(battle, host, bonus), host, "normal-heal");

                return enhanceExisting(battle, host, ref(active), p.shelter * s.shelterScale);
            },
            onEnd(battle, host) {
                return resetAttack(update(battle, host, remove), host, "normal-attack");
            },
        },
    };
}
