import { normal as normalSite } from "arkbattle/content/terrain/condition.js";
import {
    acquireEquipment,
    type ChessDefinition,
    type ChessForm,
    type GoldenChessForm,
    type SelectedPlayer,
    type GarrisonTriggerContext,
    type Hook,
} from "../../core/index.js";
import { leithanienDrum } from "../equipment/leithanien-drum.js";

function grantDrums(count: number): Hook<GarrisonTriggerContext> {
    return {
        id: "czerny/grant-drums",
        priority: 0,
        invoke(match, { player }) {
            for (let i = 0; i < count; i++) {
                match = acquireEquipment(
                    match,
                    player,
                    { definition: leithanienDrum, form: leithanienDrum.normal },
                    "GRANT",
                );
            }

            return { state: match, value: undefined };
        },
    };
}

const placement = {
    position: "MELEE",
    slot: "OCCUPANT",
    deploymentCost: 1,
    allowsSiteCondition: (condition: symbol) => condition === normalSite,
} as const;

const normal: ChessForm = {
    id: "chess_char_3_01_a",
    equipmentSlots: 2,
    placement,
    summons: [],
    sellPrice: 1,
    garrisons: [{ id: "garrison_210_a", location: "BOARD_AND_BENCH", gain: [grantDrums(1)] }],
};

const golden: GoldenChessForm = {
    id: "chess_char_3_01_b",
    requiredCopies: 3,
    equipmentSlots: 2,
    placement,
    summons: [],
    sellPrice: 1,
    garrisons: [{ id: "garrison_210_b", location: "BOARD_AND_BENCH", gain: [grantDrums(2)] }],
};

export const czerny: ChessDefinition = {
    type: "OPERATOR",
    operatorId: "char_4047_pianst",
    tier: 3,
    covenants: ["LEITHANIEN", "FORTITUDE"],
    normal,
    golden,
};

export const czernyLoadouts: SelectedPlayer["loadouts"] = new Map([
    [
        normal,
        {
            elite: 2,
            level: 1,
            skillLevel: 4,
            potential: 1,
            trust: 0,
            skillIndex: 1,
            module: null,
        },
    ],
    [
        golden,
        {
            elite: 2,
            level: 60,
            skillLevel: 7,
            potential: 1,
            trust: 0,
            skillIndex: 1,
            module: { id: "uniequip_002_pianst", level: 1 },
        },
    ],
]);
