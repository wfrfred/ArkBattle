import {
    acquireEquipment,
    type ChessDefinition,
    type ChessFormDefinition,
    type SelectedPlayer,
    type GarrisonDefinition,
} from "../../core/index.js";
import { leithanienDrum } from "../equipment/leithanien-drum.js";

function grantDrums(id: string, count: number): GarrisonDefinition {
    return {
        id,
        location: "BOARD_AND_BENCH",
        initialize: () => ({}),
        onGain(match, self) {
            for (let i = 0; i < count; i++) {
                match = acquireEquipment(
                    match,
                    self.ref.host.player,
                    { definition: leithanienDrum, form: leithanienDrum.normal },
                    "GRANT",
                );
            }

            return match;
        },
    };
}

const normal: ChessFormDefinition = {
    id: "chess_char_3_01_a",
    sellPrice: 1,
    equipmentSlots: 2,
    summons: [],
    garrisons: [grantDrums("garrison_210_a", 1)],
};

export const czerny: ChessDefinition = {
    type: "OPERATOR",
    tier: 3,
    covenants: ["LEITHANIEN", "FORTITUDE"],
    forms: {
        NORMAL: normal,
        GOLDEN: {
            ...normal,
            id: "chess_char_3_01_b",
            garrisons: [grantDrums("garrison_210_b", 2)],
        },
    },
};

export const czernyLoadouts: SelectedPlayer["loadouts"] = new Map([
    [
        czerny,
        {
            operatorId: "char_4047_pianst",
            forms: {
                NORMAL: {
                    elite: 2,
                    level: 1,
                    skillLevel: 4,
                    potential: 1,
                    trust: 0,
                    skillIndex: 1,
                    module: null,
                },
                GOLDEN: {
                    elite: 2,
                    level: 60,
                    skillLevel: 7,
                    potential: 1,
                    trust: 0,
                    skillIndex: 1,
                    module: { id: "uniequip_002_pianst", level: 1 },
                },
            },
        },
    ],
]);
