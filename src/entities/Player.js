import { ASSETS, TILE_TYPES } from '../constants.js';
import { ItemInstance } from './Item.js';
import { DEFINITIONS, ItemType } from '../data/definitions.js';
import { InteractionSystem } from '../systems/InteractionSystem.js';

export class Player {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.texture = ASSETS.PLAYER.NEUTRAL;
        this.isHappy = false;

        // Tool State - Simplified to just Hands
        this.toolTexture = ASSETS.TOOLS.HANDS;

        // Held Item State
        this.heldItem = null; // Can be ItemInstance or legacy object (during migration)

        // Direction State
        this.facing = { x: 0, y: 1 }; // Default down

        // Appliance Holding State
        this.heldAppliance = null;

        // Visual position for interpolation/animation
        this.visualX = x;
        this.visualY = y;
        this.targetX = x + this.facing.x;
        this.targetY = y + this.facing.y;

        // Juice
        this.tilt = 0;
        this.walkBob = 0;
        this.moveSpeed = 15;
    }

    update(dt) {
        if (!dt) return;

        // Constant speed movement in tiles per second
        const step = (this.moveSpeed * dt) / 1000;

        // Move visualX towards x
        if (Math.abs(this.x - this.visualX) > step) {
            this.visualX += Math.sign(this.x - this.visualX) * step;
        } else {
            this.visualX = this.x;
        }

        // Move visualY towards y
        if (Math.abs(this.y - this.visualY) > step) {
            this.visualY += Math.sign(this.y - this.visualY) * step;
        } else {
            this.visualY = this.y;
        }

        const targetX = this.x + this.facing.x;
        const targetY = this.y + this.facing.y;
        const targetDistance = Math.hypot(targetX - this.targetX, targetY - this.targetY);
        const targetStep = step * (targetDistance > 1 ? 1.25 : 1);
        this.targetX += Math.sign(targetX - this.targetX) * Math.min(Math.abs(targetX - this.targetX), targetStep);
        this.targetY += Math.sign(targetY - this.targetY) * Math.min(Math.abs(targetY - this.targetY), targetStep);

        // Juice: Tilt and Bob while moving
        const isMoving = this.visualX !== this.x || this.visualY !== this.y;
        if (isMoving) {
            this.tilt = Math.sin(Date.now() / 50) * 0.15;
            this.walkBob = Math.sin(Date.now() / 40) * 4;
        } else {
            this.tilt *= 0.7; // Fast decay
            this.walkBob *= 0.7;
            if (Math.abs(this.tilt) < 0.01) this.tilt = 0;
            if (Math.abs(this.walkBob) < 0.1) this.walkBob = 0;
        }
    }

    snap() {
        this.visualX = this.x;
        this.visualY = this.y;
        this.targetX = this.x + this.facing.x;
        this.targetY = this.y + this.facing.y;
        this.tilt = 0;
        this.walkBob = 0;
    }

    move(dx, dy, grid) {
        // Feature: Turn before Move when holding appliance
        if (this.heldAppliance) {
            const wasFacingCardinal = Math.abs(this.facing.x) + Math.abs(this.facing.y) === 1;
            if (wasFacingCardinal && (this.facing.x !== dx || this.facing.y !== dy)) {
                this.facing = { x: dx, y: dy };
                return true; // We "moved" (turned)
            }
        }

        // Always update facing direction on input
        this.facing = { x: dx, y: dy };

        const newX = this.x + dx;
        const newY = this.y + dy;

        if (grid.isWalkable(newX, newY)) {
            this.x = newX;
            this.y = newY;
            return true;
        }
        return false;
    }

    getTargetCell(grid) {
        const targetX = this.x + this.facing.x;
        const targetY = this.y + this.facing.y;
        return grid.getCell(targetX, targetY);
    }

    // Put Down / Combine / Pick Up
    // Q (or Space) KEY: Pick Up / Put Down / Combine
    // Space KEY: Pick Up / Put Down / Combine
    actionPickUp(grid, game) {
        return this.performItemAction(grid, game, () => InteractionSystem.handlePickUp(this, grid, game));
    }

    // Enter KEY: Interact (Change State)
    actionInteract(grid, game) {
        console.log("Player interacting via System");
        return this.performItemAction(grid, game, () => InteractionSystem.handleInteract(this, grid, game));
    }

    performItemAction(grid, game, action) {
        const targetX = this.x + this.facing.x;
        const targetY = this.y + this.facing.y;
        const isSpecialCounter = game.currentRoomId === 'main' && targetX === 14 && targetY === 4;
        const target = isSpecialCounter ? grid.getCell(targetX, targetY) : null;
        const cell = target?.type.id === 'COUNTER' ? target : null;
        const heldBefore = this.heldItem;
        const before = cell?.object ? JSON.stringify(cell.object.serialize()) : null;
        const result = action();
        if (heldBefore && cell?.object) {
            const after = JSON.stringify(cell.object.serialize());
            if (before !== after) game.startChefCounterInfraction(cell.object);
        }
        return result;
    }


    // New: Action to Place Appliance
    actionPlaceAppliance(grid) {
        if (!this.heldAppliance) return;

        const targetX = this.x + this.facing.x;
        const targetY = this.y + this.facing.y;
        const cell = grid.getCell(targetX, targetY);

        if (!cell) return;

        console.log("Trying to place on " + cell.type.id);

        // Validation (Target must be FLOOR)
        if (cell.type.id !== 'FLOOR') {
            console.log("Cannot place here. Blocked by " + cell.type.id);
            return;
        }

        // Cannot place on top of items (unless we implement swapping logic later, simpler to block)
        if (cell.object) {
            console.log("Cannot place here. Blocked by object.");
            return;
        }

        // Place it!
        // We need TILE_TYPES reference. Imported at top.
        const typeDef = TILE_TYPES[this.heldAppliance.tileType];
        if (typeDef) {
            grid.setTileType(targetX, targetY, typeDef);

            // Restore State
            const newCell = grid.getCell(targetX, targetY);
            if (this.heldAppliance.savedState && newCell.state) {
                Object.assign(newCell.state, this.heldAppliance.savedState);
            }

            // Restore attached object
            if (this.heldAppliance.attachedObject) {
                newCell.object = this.heldAppliance.attachedObject;
            }

            this.heldAppliance = null;
            console.log("Placed appliance.");
        }
    }
}
