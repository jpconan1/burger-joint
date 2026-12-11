import { ItemInstance } from '../entities/Item.js';
import { DEFINITIONS } from '../data/definitions.js';
import { ASSETS } from '../constants.js';

export class PowerupSystem {
    constructor(game) {
        this.game = game;

        this.powerupConfigs = [
            { id: 'keroscene', interval: 60000, timer: 0 },
            { id: 'magic_bag', interval: 90000, timer: 0 },
            { id: 'freeze_clock', interval: 150000, timer: 0 }
        ];
        this.AUTO_RESUME_DURATION = 45000; // 45 seconds
        this.BOMB_STABILITY_THRESHOLD = 0.33;
        this.resetRunState();
    }

    resetRunState() {
        this.powerupConfigs.forEach(config => {
            config.timer = 0;
        });
        this.tutorialPowerupSpawned = false;

        // Freeze-clock tracking
        this.freezeClockItem = null; // reference to the active freeze_clock item
        this.autoResumeTimer = 0; // counts up while time is frozen

        this.bombUsed = false;
        this.wasStabilityRed = false;
    }

    update(dt) {
        const timeFrozen = this.game.timeFreezeManual;

        // Auto-resume after 45 seconds of frozen time
        if (timeFrozen) {
            this.autoResumeTimer += dt;
            if (this.autoResumeTimer >= this.AUTO_RESUME_DURATION) {
                this.resumeTime();
                return;
            }
        }

        if (!this.game.isTutorialMode) {
            this.powerupConfigs.forEach(config => {
                // Pause powerup spawn timers while time is frozen
                if (timeFrozen) return;

                if (this.isPowerupPresent(config.id)) {
                    config.timer = 0; // Reset and wait while present
                } else {
                    config.timer += dt;
                    if (config.timer >= config.interval) {
                        this.spawnPowerup(config);
                    }
                }
            });
        }

        // An unused bomb may return on a later transition into the red zone.
        const stabilityPct = Math.max(0, this.game.stability / this.game.maxStability);
        const isStabilityRed = stabilityPct <= this.BOMB_STABILITY_THRESHOLD;
        if (this.game.stability >= this.game.maxStability) {
            this.removeUnusedBomb();
        }
        if (!this.game.isTutorialMode && !this.bombUsed && !this.wasStabilityRed && isStabilityRed && !this.isPowerupPresent('bomb')) {
            this.spawnPowerup({ id: 'bomb' });
        }
        this.wasStabilityRed = isStabilityRed;
    }

    removeUnusedBomb() {
        if (this.bombUsed || this.game.stability < this.game.maxStability) return;
        const grid = this.game.grid;
        if (!grid) return;
        for (let y = 0; y < grid.height; y++) {
            for (let x = 0; x < grid.width; x++) {
                const cell = grid.getCell(x, y);
                if (cell?.object?.definitionId === 'bomb') cell.object = null;
            }
        }
    }

    isPowerupPresent(id) {
        const grid = this.game.grid;
        if (!grid) return false;

        const checkItem = (item) => {
            if (!item) return false;
            if (item.definitionId === id) return true;

            // Check contents (bags)
            if (item.state && item.state.contents && Array.isArray(item.state.contents)) {
                for (const subItem of item.state.contents) {
                    if (checkItem(subItem)) return true;
                }
            }

            // Check toppings (burgers)
            if (item.state && item.state.toppings && Array.isArray(item.state.toppings)) {
                for (const topping of item.state.toppings) {
                    if (typeof topping === 'object' && checkItem(topping)) return true;
                }
            }

            return false;
        };

        // Check Grid
        for (let y = 0; y < grid.height; y++) {
            for (let x = 0; x < grid.width; x++) {
                const cell = grid.getCell(x, y);
                if (cell.object && checkItem(cell.object)) return true;
            }
        }

        // Check Player
        if (this.game.player && this.game.player.heldItem && checkItem(this.game.player.heldItem)) {
            return true;
        }

        return false;
    }

    spawnPowerup(config) {
        const grid = this.game.grid;
        if (!grid) return false;

        // Find all counters
        const potentialCells = [];
        for (let y = 0; y < grid.height; y++) {
            for (let x = 0; x < grid.width; x++) {
                const cell = grid.getCell(x, y);
                if (cell && cell.type && cell.type.id === 'COUNTER' && !cell.object) {
                    // Skip cells that are visually covered by a large object in the left neighbor
                    const leftCell = grid.getCell(x - 1, y);
                    if (leftCell?.object?.definition?.widthTiles > 1) continue;
                    potentialCells.push(cell);
                }
            }
        }

        if (potentialCells.length > 0) {
            const randomCell = this.game.randPick(potentialCells);
            const powerup = new ItemInstance(config.id);
            randomCell.object = powerup;
            config.timer = 0; // Reset timer after successful spawn
            if (config.id === 'keroscene') this.tutorialPowerupSpawned = true;
            this.game.addFloatingText("Powerup Spawned!", randomCell.x, randomCell.y, '#ff00ff');
            console.log(`Spawned ${config.id} at ${randomCell.x},${randomCell.y}`);
            return true;
        }
        return false;
    }

    checkInteraction(item, cell) {
        const powerupId = item?.definitionId;
        const isConfiguredPowerup = this.powerupConfigs.some(config => config.id === powerupId);
        const isBombPowerup = powerupId === 'bomb';

        if (isConfiguredPowerup || isBombPowerup) {
            const shouldRemove = this.activatePowerup(powerupId, item);
            if (shouldRemove && cell) {
                cell.object = null;
                console.log(`Powerup ${powerupId} removed from cell via PowerupSystem`);
            }
            return true; // Interaction handled
        }
        return false;
    }

    activatePowerup(id, item) {
        if (id === 'keroscene') {
            this._activateKeroscene();
            return true;
        } else if (id === 'freeze_clock') {
            return this._activateFreezeClock(item);
        } else if (id === 'magic_bag') {
            return this._activateMagicBag(item);
        } else if (id === 'bomb') {
            this.bombUsed = true;
            this._activateBomb();
            return true;
        }
        return true;
    }

    /** Publicly callable — ends the freeze from any trigger (ticket complete, timeout, re-interaction). */
    resumeTime() {
        if (!this.game.timeFreezeManual) return; // Nothing to resume
        console.log('Resuming Time (auto/external)!');
        this.game.addFloatingText('TIME RESUMED', this.game.player.x, this.game.player.y, '#ffff00');
        this.game.timeFreezeTimer = 0;
        this.game.timeFreezeManual = false;
        this.autoResumeTimer = 0;
        this.freezeClockItem = null;
    }

    _activateKeroscene() {
        console.log("Activating Keroscene Powerup!");
        // Finish every cooking bar
        const grid = this.game.grid;
        let count = 0;
        const effectLocations = [];

        // Iterate all cells
        for (let y = 0; y < grid.height; y++) {
            for (let x = 0; x < grid.width; x++) {
                const cell = grid.getCell(x, y);
                // Finish only items that are actively cooking on an appliance.
                if (cell.type.id === 'GRILL' && cell.object) {
                    if (this._finishGrillItem(cell.object)) {
                        count++;
                        effectLocations.push({ x, y });
                    }
                }

                // Check Fryer Tile (fill bar completely)
                if (cell.type.id === 'FRYER' && cell.state && cell.state.status === 'down') {
                    if (cell.object) this._finishCooking(cell.object);
                    cell.state.timer = 0;
                    cell.state.status = 'done';
                    count++;
                    effectLocations.push({ x, y });
                }

                // Check Dishwasher Tile
                if (cell.type.id === 'DISHWASHER' && cell.state && cell.state.status === 'washing') {
                    cell.state.timer = 0;
                    count++;
                    effectLocations.push({ x, y });
                }
            }
        }

        if (count > 0) {
            this.game.addFloatingText("INSTA-COOK!", this.game.player.x, this.game.player.y, '#00ffff');
            this.game.audioSystem.playSFX(ASSETS.AUDIO.PRINTER); // Placeholder sound

            // Spawn fire effects on affected items
            effectLocations.forEach(loc => {
                this.game.addEffect(this.game.createEffect({
                    type: 'fire',
                    x: Math.floor(loc.x),
                    y: Math.floor(loc.y),
                    rotation: this.game.randFloat(0, Math.PI * 2),
                    duration: 250
                }));
            });
        } else {
            this.game.addFloatingText("Powerup Used", this.game.player.x, this.game.player.y, '#aaaaaa');
        }
    }

    _finishGrillItem(item) {
        if (item?.definitionId === 'insert' && item.state?.isGrillBatch) {
            const contents = item.state.contents || [];
            const sample = contents[0];
            if (!sample) return false;

            const modified = this._finishCooking(sample);
            if (!modified) return false;

            const cookedLevel = sample.state.cook_level;
            contents.forEach(entry => {
                entry.state.cook_level = cookedLevel;
                entry.state.cookingProgress = 0;
            });
            item.state.cook_level = cookedLevel;
            item.state.cookingProgress = 0;
            return true;
        }

        return this._finishCooking(item);
    }

    _activateFreezeClock(item) {
        if (!item.state.isActivated) {
            console.log('Freezing Time (Manual Mode)!');
            this.game.addFloatingText('TIME FROZEN!', this.game.player.x, this.game.player.y, '#00ffff');
            this.game.timeFreezeTimer = 1; // Any value > 0
            this.game.timeFreezeManual = true;
            item.state.isActivated = true;
            this.freezeClockItem = item;
            this.autoResumeTimer = 0;
            return true; // DESPAWN powerup after start
        } else {
            // Player re-interacted (though it should be despawned now)
            this.resumeTime();
            return true;
        }
    }

    _finishCooking(item) {
        let modified = false;
        // Check if item has cooking state
        if (item.state && item.state.cookingProgress !== undefined) {
            const def = DEFINITIONS[item.definitionId];
            if (!def) return false;

            const currentStage = item.state.cook_level || 'raw';
            if (def.cooking && def.cooking.stages && def.cooking.stages[currentStage]) {
                const stageDef = def.cooking.stages[currentStage];
                if (stageDef.next) {
                    // Directly advance cook_level so it works even while time is frozen.
                    // (Only bumping cookingProgress would get ignored by the grill/fryer loops
                    // which are gated by timeFreezeTimer <= 0.)
                    item.state.cook_level = stageDef.next;
                    item.state.cookingProgress = 0;
                    modified = true;
                }
            }
        }
        return modified;
    }

    _activateMagicBag(item) {
        if (this.game.player.heldItem) {
            this.game.addFloatingText("Hands Full!", this.game.player.x, this.game.player.y, '#ff0000');
            return false; // Don't remove from counter
        }
        this.game.player.heldItem = item;
        this.game.addFloatingText("MAGIC BAG!", this.game.player.x, this.game.player.y, '#ff00ff');
        return true; // Remove from counter
    }

    _activateBomb() {
        console.log("ACTIVATE BOMB: Burn rail and 1.5s flash");

        // 1. Spawn Fire Effects on the rail (2x scale)
        let railCount = this.game.activeTickets.length;
        
        // Cheat/Test Fallback: if rail is empty, spawn fire at first 3 slots anyway
        const effectiveCount = Math.max(railCount, 3);
        
        for (let i = 0; i < effectiveCount; i++) {
            this.game.addEffect(this.game.createEffect({
                type: 'fire',
                x: 2 + i, // World X coordinate
                y: 0.2,   // Slightly down from top
                duration: 250,
                scale: 2.0
            }));
        }

        // 2. Wipe everything
        this.game.activeTickets = [];
        this.game.ticketQueue = [];
        this.game.incomingTicket = null;
        this.game.ticketSpawnTimer = 0;

        // 3. Trigger Game Logic Pause & Renderer Effect
        this.game.bombEffectActive = true;
        this.game.bombEffectTimer = 1500; // 1.5 Seconds total

        // 4. Shake the screen
        this.game.screenShake = 45; 
    }
}
