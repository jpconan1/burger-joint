import assert from 'node:assert/strict';
import { ItemInstance } from '../src/entities/Item.js';
import { InteractionSystem } from '../src/systems/InteractionSystem.js';

const item = id => new ItemInstance(id);
const run = (action, held, target) => {
    const cell = { type: { id: 'COUNTER', holdsItems: true }, object: target, state: {} };
    const player = { heldItem: held, heldAppliance: null, getTargetCell: () => cell };
    const infractions = [];
    const game = { startChefInfraction: (pages, penalty) => infractions.push({ pages, penalty }) };
    const grid = { getCell: () => cell };
    InteractionSystem[action](player, grid, game);
    return { player, cell, infractions };
};

for (const action of ['handleInteract', 'handlePickUp']) {
    for (const heldPlate of [true, false]) {
        const plate = item('plate');
        const bun = item('plain_bun');
        const result = run(action, heldPlate ? plate : bun, heldPlate ? bun : plate);
        const plated = result.player.heldItem?.definitionId === 'plate' ? result.player.heldItem : result.cell.object;
        assert.equal(plated.definitionId, 'plate');
        assert.equal(plated.state.contents[0].definitionId, 'plain_bun');
    }
}

const plate = item('plate');
let result = run('handleInteract', item('lettuce_leaf'), plate);
assert.equal(result.cell.object.state.contents[0].definitionId, 'lettuce_leaf');
result = run('handleInteract', item('plain_bun'), result.cell.object);
assert.equal(result.cell.object.state.contents[0].category, 'burger');
assert.equal(result.player.heldItem, null);

for (const slice of ['tomato_slice', 'pickle_slice']) {
    const plateWithSide = item('plate');
    plateWithSide.state.contents = [item('fries')];
    const offense = run('handleInteract', item(slice), plateWithSide);
    assert.equal(offense.cell.object.definitionId, 'dirty_plate');
    assert.deepEqual(offense.cell.object.state.contents.map(food => food.definitionId), ['fries', slice]);
    assert.equal(offense.infractions.length, 1);
    assert.equal(offense.infractions[0].penalty, 0.1);
    assert.match(offense.infractions[0].pages[1], new RegExp(slice.split('_')[0]));
    const blocked = run('handleInteract', item('lettuce_leaf'), offense.cell.object);
    assert.equal(blocked.cell.object.state.contents.length, 2);
    const removed = run('handleInteract', null, offense.cell.object);
    assert.equal(removed.player.heldItem.definitionId, slice);
    assert.equal(removed.cell.object.state.contents[0].definitionId, 'fries');
}

for (const forbidden of ['mayo', 'tomato', 'cheddar_block', 'raw_fries']) {
    const plate = item('plate');
    const result = run('handleInteract', item(forbidden), plate);
    assert.equal(result.cell.object.state.contents?.length || 0, 0, forbidden);
}

console.log('plate interaction scenarios passed');
