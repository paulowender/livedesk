import assert from 'node:assert/strict';
import {test} from 'node:test';
import {activitiesAt, createDailyPlan, guardPatrolAt, parkDayKey, pickUnoccupiedTree} from '../director.js';

const localTime = (day, hour, minute = 0) => new Date(2026, 0, day, hour, minute);

test('routines are active at their start and inactive at their end', () => {
    const plan = createDailyPlan(localTime(6, 12), () => 0);
    assert.equal(activitiesAt(localTime(6, 6), plan).activity, 'dog-walk');
    assert.equal(activitiesAt(localTime(6, 6, 18), plan).activity, null);
    assert.equal(activitiesAt(localTime(6, 15), plan).activity, 'kite');
});

test('a family picnic is more likely on weekends', () => {
    const someChance = () => 0.5;
    const weekday = createDailyPlan(localTime(6, 12), someChance);
    const weekend = createDailyPlan(localTime(10, 12), someChance);
    assert.equal(weekday.episodes.some(({type}) => type === 'picnic'), false);
    assert.equal(weekend.episodes.some(({type}) => type === 'picnic'), true);
});

test('the night guard patrols at the start of each late hour only', () => {
    const plan = {episodes: []};
    for (const hour of [22, 0, 4])
        assert.equal(activitiesAt(localTime(6, hour, 2), plan).guard, true);
    assert.equal(activitiesAt(localTime(6, 4, 5), plan).guard, false);
    assert.equal(activitiesAt(localTime(6, 5), plan).guard, false);
});

test('the guard patrol follows a continuous route away from the bench', () => {
    assert.deepEqual(guardPatrolAt(0), {x: 0.18, direction: 1});
    assert.deepEqual(guardPatrolAt(18), {x: 0.84, direction: 1});
    assert.deepEqual(guardPatrolAt(36), {x: 0.18, direction: 1});
});

test('wildlife activity can overlap a patrol and chooses one animal kind', () => {
    const plan = createDailyPlan(localTime(6, 12), () => 0);
    const activity = activitiesAt(localTime(6, 22), plan);
    assert.equal(activity.guard, true);
    assert.equal(activity.visitor, 'cat');
    assert.equal(activity.visitorStart, plan.episodes.find(({type}) => type === 'wildlife').startsAt.getTime());
});

test('the overnight plan remains active after midnight until the park day changes', () => {
    let call = 0;
    const random = () => call++ === 18 ? 0.99 : 0;
    const plan = createDailyPlan(localTime(6, 12), random);
    assert.equal(parkDayKey(localTime(6, 22)), parkDayKey(localTime(7, 4)));
    assert.equal(activitiesAt(localTime(7, 4, 1), plan).visitor, 'cat');
});

test('birds choose an unoccupied tree and stay put when none is free', () => {
    assert.equal(pickUnoccupiedTree([1], () => 0), 0);
    assert.equal(pickUnoccupiedTree([0, 1, 2, 3], () => 0), null);
});
