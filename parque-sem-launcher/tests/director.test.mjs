import assert from 'node:assert/strict';
import {test} from 'node:test';
import {activitiesAt, createDailyPlan, guardPatrolAt, parkDayKey, pickUnoccupiedTree, walkerPathAt} from '../director.js';

const localTime = (day, hour, minute = 0, second = 0) => new Date(2026, 0, day, hour, minute, second);

test('routines are active at their start and inactive at their end', () => {
    const plan = createDailyPlan(localTime(6, 12), () => 0);
    assert.equal(activitiesAt(localTime(6, 6), plan).activity, 'dog-walk');
    assert.equal(activitiesAt(localTime(6, 6, 18), plan).activity, null);
    assert.equal(activitiesAt(localTime(6, 15), plan).activity, 'kite');
});

test('random episode durations stay inside their time windows', () => {
    const rolls = [
        ...Array.from({length: 4}, () => [0, 0.99, 0.99]).flat(),
        0, 0.99, 0.99, 0,
    ];
    let index = 0;
    const plan = createDailyPlan(localTime(6, 12), () => rolls[index++]);
    const windows = {
        'dog-walk': [localTime(6, 6), localTime(6, 9)],
        picnic: [localTime(6, 11), localTime(6, 15)],
        kite: [localTime(6, 15), localTime(6, 17)],
        jogger: [localTime(6, 18), localTime(6, 21)],
        wildlife: [localTime(6, 22), localTime(7, 5)],
    };
    assert.equal(plan.episodes.length, 5);
    for (const episode of plan.episodes) {
        const [opens, closes] = windows[episode.type];
        assert.ok(episode.startsAt >= opens);
        assert.ok(episode.endsAt <= closes);
    }
});

test('a family picnic is more likely on weekends', () => {
    const someChance = () => 0.5;
    const weekday = createDailyPlan(localTime(6, 12), someChance);
    const weekend = createDailyPlan(localTime(10, 12), someChance);
    assert.equal(weekday.episodes.some(({type}) => type === 'picnic'), false);
    assert.equal(weekend.episodes.some(({type}) => type === 'picnic'), true);
});

test('the night guard leaves after one patrol and returns only on the next hour', () => {
    const plan = {episodes: []};
    for (const hour of [22, 0, 4]) {
        assert.equal(activitiesAt(localTime(6, hour), plan).guard, true);
        assert.equal(activitiesAt(localTime(6, hour, 0, 59), plan).guard, true);
        assert.equal(activitiesAt(localTime(6, hour, 1), plan).guard, false);
        assert.equal(activitiesAt(localTime(6, hour, 30), plan).guard, false);
    }
    assert.equal(activitiesAt(localTime(6, 23), plan).guard, true);
    assert.equal(activitiesAt(localTime(6, 5), plan).guard, false);
});

test('the guard crosses the scene and exits before the next hourly round', () => {
    assert.deepEqual(guardPatrolAt(0), {x: -0.08, direction: 1});
    assert.deepEqual(guardPatrolAt(30), {x: 0.5, direction: 1});
    assert.deepEqual(guardPatrolAt(60), {x: 1.08, direction: 1});
});

test('the walker route meets at each stop and closes its loop', () => {
    assert.deepEqual(walkerPathAt(0), {x: 0.25, sitting: false, direction: 1});
    assert.deepEqual(walkerPathAt(12), {x: 0.552, sitting: true, direction: 1});
    assert.deepEqual(walkerPathAt(22), {x: 0.552, sitting: false, direction: 1});
    assert.deepEqual(walkerPathAt(34), {x: 0.782, sitting: false, direction: -1});
    assert.deepEqual(walkerPathAt(42), {x: 0.552, sitting: true, direction: -1});
    assert.deepEqual(walkerPathAt(52), {x: 0.552, sitting: false, direction: -1});
    assert.deepEqual(walkerPathAt(60), walkerPathAt(0));
});

test('wildlife activity can overlap a patrol and chooses one animal kind', () => {
    const plan = createDailyPlan(localTime(6, 12), () => 0);
    const activity = activitiesAt(localTime(6, 22), plan);
    assert.equal(activity.guard, true);
    assert.equal(activity.visitor, 'cat');
    assert.equal(activity.visitorStart, plan.episodes.find(({type}) => type === 'wildlife').startsAt.getTime());
});

test('the overnight plan remains active after midnight until the park day changes', () => {
    const rolls = [0.99, 0.99, 0.99, 0.99, 0, 0.99, 0.8654, 0];
    const plan = createDailyPlan(localTime(6, 12), () => rolls.shift());
    assert.equal(parkDayKey(localTime(6, 22)), parkDayKey(localTime(7, 4)));
    assert.equal(activitiesAt(localTime(7, 4, 1), plan).visitor, 'cat');
});

test('birds choose an unoccupied tree and stay put when none is free', () => {
    assert.equal(pickUnoccupiedTree([1], () => 0), 0);
    assert.equal(pickUnoccupiedTree([0, 1, 2, 3], () => 0), null);
});
