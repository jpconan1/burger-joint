/**
 * TUTORIAL STEPS CONFIGURATION
 * 
 * Define your interactive tutorial bubbles here.
 * See src/data/TUTORIAL_README.md for full documentation.
 * 
 * Properties:
 * - id: Unique string ID
 * - text: Message to display. Supports dynamic keys using [ACTION], e.g. "Press [INTERACT]"
 * - targetType: TILE_TYPE id to attach to (e.g. 'SODA_FOUNTAIN')
 * - predicate: (gameState, entity) => boolean. Return true to show bubble.
 */

const isPattyCooking = (gameState) => {
    const mainRoom = gameState.rooms['main'];
    if (!mainRoom) return false;

    for (let y = 0; y < mainRoom.height; y++) {
        for (let x = 0; x < mainRoom.width; x++) {
            const cell = mainRoom.getCell(x, y);
            if (cell.type.id === 'GRILL' && cell.object && cell.object.definitionId === 'beef_patty') {
                return true;
            }
        }
    }
    return false;
};

const isBurgerWithState = (gameState, isWrapped) => {
    const mainRoom = gameState.rooms['main'];
    if (!mainRoom) return false;

    const checkObject = (obj) => {
        if (!obj) return false;
        if (obj.definitionId.includes('burger') && !!obj.state.isWrapped === isWrapped) return true;
        return false;
    };

    // Check held item
    if (gameState.player && gameState.player.heldItem) {
        if (checkObject(gameState.player.heldItem)) return true;
    }

    // Check grid
    for (let y = 0; y < mainRoom.height; y++) {
        for (let x = 0; x < mainRoom.width; x++) {
            const cell = mainRoom.getCell(x, y);
            if (cell.object && checkObject(cell.object)) return true;
        }
    }
    return false;
};

const getTakeoutBagGoods = (item) => {
    if (item?.definitionId !== 'bag') return null;
    const contents = item.state?.contents || [];
    return {
        burger: contents.some(content => content.definitionId.includes('burger') && content.state?.isWrapped),
        fries: contents.some(content => content.definitionId === 'fries')
    };
};

const hasTakeoutBag = (gameState, matches) => {
    if (matches(getTakeoutBagGoods(gameState.player?.heldItem))) return true;
    const room = gameState.rooms.main;
    if (!room) return false;
    for (let y = 0; y < room.height; y++) {
        for (let x = 0; x < room.width; x++) {
            if (matches(getTakeoutBagGoods(room.getCell(x, y).object))) return true;
        }
    }
    return false;
};

const hasPartlyPackedTakeoutBag = (gameState) =>
    hasTakeoutBag(gameState, goods => goods && (goods.burger || goods.fries));

const isTakeoutBagPacked = (gameState) =>
    hasTakeoutBag(gameState, goods => goods && goods.burger && goods.fries);

const hasTakeoutItem = (gameState, matches) => {
    const check = (item) => item && (matches(item) || item.state?.contents?.some(check));
    if (check(gameState.player?.heldItem)) return true;
    const room = gameState.rooms.main;
    if (!room) return false;
    for (let y = 0; y < room.height; y++) {
        for (let x = 0; x < room.width; x++) {
            if (check(room.getCell(x, y).object)) return true;
        }
    }
    return false;
};

const isBurgerOnPlate = (gameState) => {
    const mainRoom = gameState.rooms['main'];
    if (!mainRoom) return false;

    const checkPlate = (item) => {
        if (!item || item.definitionId !== 'plate') return false;

        // Check contents
        if (item.state && item.state.contents) {
            return item.state.contents.some(content => content.definitionId.includes('burger'));
        }
        return false;
    };

    // Check held item
    if (gameState.player && checkPlate(gameState.player.heldItem)) return true;

    // Check grid
    for (let y = 0; y < mainRoom.height; y++) {
        for (let x = 0; x < mainRoom.width; x++) {
            const cell = mainRoom.getCell(x, y);
            if (cell.object && checkPlate(cell.object)) return true;
        }
    }
    return false;
};

const isHoldingPlate = (gameState) => {
    return gameState.player && gameState.player.heldItem && gameState.player.heldItem.definitionId === 'plate';
};

const isPlateOnServiceCounter = (gameState) => {
    const mainRoom = gameState.rooms['main'];
    if (!mainRoom) return false;

    for (let y = 0; y < mainRoom.height; y++) {
        for (let x = 0; x < mainRoom.width; x++) {
            const cell = mainRoom.getCell(x, y);
            if (cell.type.id === 'SERVICE' && cell.object && cell.object.definitionId === 'plate') {
                return true;
            }
        }
    }
    return false;
};

const isFryBagPresent = (gameState) => {
    const mainRoom = gameState.rooms['main'];
    if (!mainRoom) return false;

    const isBag = (obj) => obj && (obj.definitionId === 'fry_bag' || obj.definitionId === 'fry_bag_open');

    // Check held
    if (gameState.player && isBag(gameState.player.heldItem)) return true;

    // Check grid
    for (let y = 0; y < mainRoom.height; y++) {
        for (let x = 0; x < mainRoom.width; x++) {
            const cell = mainRoom.getCell(x, y);
            if (isBag(cell.object)) return true;
        }
    }
    return false;
};

const isFriesCooking = (gameState) => {
    const mainRoom = gameState.rooms['main'];
    if (!mainRoom) return false;

    // Check grid for fryer containing raw_fries in 'down' state
    for (let y = 0; y < mainRoom.height; y++) {
        for (let x = 0; x < mainRoom.width; x++) {
            const cell = mainRoom.getCell(x, y);
            if (cell.type.id === 'FRYER' && cell.object && cell.object.definitionId === 'raw_fries') {
                return true;
            }
        }
    }
    return false;
};

export const TUTORIAL_STEPS = [
    {
        id: 'pickup_patty',
        text: "Pick up!\n[PICK_UP]",
        targetType: 'patty_box',
        completionPredicate: (gameState) => {
            // Complete if player picks up the box
            return gameState.player.heldItem && gameState.player.heldItem.definitionId === 'patty_box';
        },
        predicate: (gameState, entity) => {
            if (gameState.dayNumber !== 1) return false;
            return true;
        }
    },
    {
        id: 'deal_patty',
        text: "Deal!\n[INTERACT]",
        targetType: 'GRILL',
        completionPredicate: (gameState) => isPattyCooking(gameState),
        onComplete: (gameState) => {
            gameState.tutorialFlags.pattyGrilled = true;
            if (!gameState.powerupSystem.isPowerupPresent('keroscene')) {
                gameState.powerupSystem.spawnPowerup({ id: 'keroscene', interval: 60000, timer: 0 });
            }
        },
        predicate: (gameState, entity) => {
            if (gameState.dayNumber !== 1) return false;
            if (gameState.currentRoomId !== 'main') return false;

            // Only show if holding a patty box
            if (!gameState.player.heldItem || gameState.player.heldItem.definitionId !== 'patty_box') return false;

            const mainRoom = gameState.rooms['main'];
            if (!mainRoom) return false;
            for (let x = 0; x < mainRoom.width; x++) {
                for (let y = 0; y < mainRoom.height; y++) {
                    const cell = mainRoom.getCell(x, y);
                    if (cell.type.id === 'GRILL') {
                        return entity === cell;
                    }
                }
            }
            return false;
        }
    },
    {
        id: 'cook_extra',
        text: "Cook extra!",
        targetType: 'GRILL',
        completionPredicate: (gameState) => (gameState.tutorialFlags.grilledPatties?.size || 0) >= 2,
        predicate: (gameState, entity) => {
            return gameState.dayNumber === 1 &&
                gameState.currentRoomId === 'main' &&
                gameState.tutorialFlags.pattyGrilled &&
                !entity.object;
        }
    },
    {
        id: 'get_plate',
        text: "Get a plate!",
        targetType: 'plate',
        completionPredicate: (gameState) => isHoldingPlate(gameState) || isPlateOnServiceCounter(gameState),
        predicate: (gameState, entity) => {
            if (gameState.dayNumber !== 1) return false;
            // Show after the first unwrapped burger is built if no plate yet
            return isBurgerWithState(gameState, false) && !isHoldingPlate(gameState) && !isPlateOnServiceCounter(gameState);
        }
    },
    {
        id: 'plate_here',
        text: "Plate the [burger.png]!",
        targetType: 'plain_burger',
        completionPredicate: (gameState) => isBurgerOnPlate(gameState),
        predicate: (gameState, entity) => {
            if (gameState.dayNumber !== 1) return false;
            if (!isHoldingPlate(gameState)) return false;
            return entity.object?.definitionId === 'plain_burger' && !entity.object.state?.isWrapped;
        }
    },
    {
        id: 'sell_burger',
        text: "Sell the [burger.png]!",
        targetType: 'SERVICE',
        completionPredicate: (gameState) => !!gameState.tutorialFlags.burgerSold,
        predicate: (gameState, entity) => {
            if (gameState.dayNumber !== 1 || !isBurgerOnPlate(gameState)) return false;
            const room = gameState.rooms.main;
            for (let y = 0; y < room.height; y++) {
                for (let x = 0; x < room.width; x++) {
                    const cell = room.getCell(x, y);
                    if (cell.type.id === 'SERVICE') return entity === cell;
                }
            }
            return false;
        }
    },
    {
        id: 'try_powerup',
        text: "POWERUP! Try it!",
        targetType: 'keroscene',
        completionPredicate: (gameState) => {
            return gameState.tutorialFlags.pattyGrilled &&
                !gameState.powerupSystem.isPowerupPresent('keroscene');
        },
        predicate: (gameState, entity) => {
            if (gameState.dayNumber !== 1) return false;
            return gameState.tutorialFlags.pattyGrilled &&
                gameState.powerupSystem.isPowerupPresent('keroscene');
        }
    },
    {
        id: 'get_buns',
        text: "Get your buns!",
        targetType: 'bun_box',
        completionPredicate: (gameState) => {
            return gameState.player.heldItem && gameState.player.heldItem.definitionId === 'bun_box';
        },
        predicate: (gameState, entity) => {
            if (gameState.dayNumber !== 1) return false;
            return [...(gameState.tutorialFlags.grilledPatties || [])]
                .some(patty => patty.state?.cook_level === 'cooked');
        }
    },
    {
        id: 'combine_bun_patty',
        text: "Combine with [bun.png]!",
        targetType: 'beef_patty',
        completionPredicate: (gameState) => {
            // Complete if player has a burger (bun + meat)
            // simplified check: holding item is burger OR there's a burger on grid
            if (gameState.player.heldItem && gameState.player.heldItem.definitionId.includes('burger')) return true;
            return false;
        },
        predicate: (gameState, entity) => {
            if (gameState.dayNumber !== 1) return false;

            // Show on the patty itself (whether on stove or held)
            // entity.object is the patty item
            if (entity.object && entity.object.definitionId === 'beef_patty' && entity.object.state.cook_level === 'cooked') {
                return true;
            }
            return false;
        }
    },
    {
        id: 'get_fry_bag',
        text: "Get fries!\n[INTERACT]",
        targetType: 'fry_box',
        completionPredicate: (gameState) => isFryBagPresent(gameState),
        predicate: (gameState, entity) => {
            if (gameState.dayNumber !== 1) return false;
            return !isFryBagPresent(gameState);
        }
    },
    {
        id: 'fries_in_fryer',
        text: "Put in [fryer.png]!",
        targetType: (gameState) => {
            // Priority: target held fry bag if player has one
            if (gameState.player?.heldItem && (gameState.player.heldItem.definitionId === 'fry_bag' || gameState.player.heldItem.definitionId === 'fry_bag_open')) {
                return 'player'; // This might need a trick in TutorialOverlay but findTargetsByType supports 'player' search by definitionId
            }
            return 'fry_bag'; // Default search by definitionId
        },
        completionPredicate: (gameState) => isFriesCooking(gameState),
        predicate: (gameState, entity) => {
            if (gameState.dayNumber !== 1) return false;
            if (isFriesCooking(gameState)) return false;

            // Target the fry bag (held or on grid)
            const obj = entity.object || (entity === gameState.player ? gameState.player.heldItem : null);
            return obj && (obj.definitionId === 'fry_bag' || obj.definitionId === 'fry_bag_open');
        }
    },
    {
        id: 'make_fries_plate',
        text: "Make this plate!",
        targetType: 'SERVICE',
        completionPredicate: (gameState) => !!gameState.tutorialFlags.secondTicketSold,
        predicate: (gameState, entity) => {
            if (gameState.dayNumber !== 1 || !gameState.tutorialFlags.friesFinished) return false;
            const room = gameState.rooms.main;
            for (let y = 0; y < room.height; y++) {
                for (let x = 0; x < room.width; x++) {
                    const cell = room.getCell(x, y);
                    if (cell.type.id === 'SERVICE') return entity === cell;
                }
            }
            return false;
        }
    },
    {
        id: 'get_to_go_supplies',
        text: "Get to-go supplies!",
        targetType: 'side_cup_box',
        completionPredicate: (gameState) => gameState.player?.heldItem?.definitionId === 'side_cup_box',
        onComplete: (gameState) => { gameState.tutorialFlags.sideCupBoxPickedUp = true; },
        predicate: (gameState) => gameState.dayNumber === 1 &&
            (gameState.incomingTicket?.id === 3 || gameState.activeTickets?.some(ticket => ticket.id === 3))
    },
    {
        id: 'wrap_takeout_burger',
        text: "Wrap to-go [burger.png]!",
        targetType: 'wrapper_box',
        completionPredicate: (gameState) => hasTakeoutItem(gameState, item =>
            item.definitionId.includes('burger') && !!item.state?.isWrapped),
        onComplete: (gameState) => { gameState.tutorialFlags.takeoutBurgerWrapped = true; },
        predicate: (gameState) => gameState.dayNumber === 1 && !!gameState.tutorialFlags.sideCupBoxSetDown
    },
    {
        id: 'cup_takeout_fries',
        text: "Cup to-go [fries.png]!",
        targetType: 'side_cup_box',
        completionPredicate: (gameState) => hasTakeoutItem(gameState, item => item.definitionId === 'fries'),
        onComplete: (gameState) => { gameState.tutorialFlags.takeoutFriesCupped = true; },
        predicate: (gameState) => gameState.dayNumber === 1 && !!gameState.tutorialFlags.sideCupBoxSetDown
    },

    {
        id: 'bag_takeout_order',
        text: "Bag the [wrapped-burger.png] and [cupped-fries.png]!",
        targetType: 'bag_box',
        completionPredicate: (gameState) => hasPartlyPackedTakeoutBag(gameState),
        onComplete: (gameState) => { gameState.tutorialFlags.takeoutBagStarted = true; },
        predicate: (gameState) => gameState.dayNumber === 1 &&
            gameState.tutorialFlags.takeoutBurgerWrapped && gameState.tutorialFlags.takeoutFriesCupped
    },
    {
        id: 'finish_takeout_bag',
        text: (gameState, entity) => getTakeoutBagGoods(entity.object)?.burger
            ? "Add [cupped-fries.png]!"
            : "Add [wrapped-burger.png]!",
        targetType: 'bag',
        completionPredicate: (gameState) => isTakeoutBagPacked(gameState),
        onComplete: (gameState) => { gameState.tutorialFlags.takeoutBagPacked = true; },
        predicate: (gameState, entity) => {
            const goods = getTakeoutBagGoods(entity.object);
            return gameState.dayNumber === 1 && gameState.tutorialFlags.takeoutBagStarted &&
                goods && (goods.burger || goods.fries) && !(goods.burger && goods.fries);
        }
    },
    {
        id: 'sell_takeout_order',
        text: "Sell it!!",
        targetType: 'SERVICE',
        completionPredicate: (gameState) => !!gameState.tutorialFlags.thirdTicketSold,
        predicate: (gameState, entity) => {
            if (gameState.dayNumber !== 1 || !gameState.tutorialFlags.takeoutBagPacked) return false;
            const room = gameState.rooms.main;
            for (let y = 0; y < room.height; y++) {
                for (let x = 0; x < room.width; x++) {
                    const cell = room.getCell(x, y);
                    if (cell.type.id === 'SERVICE') return entity === cell;
                }
            }
            return false;
        }
    }

];
