function addEpisode(episodes, date, type, startHour, hourCount, minDuration, maxDuration, random, details = {}) {
    if (random() >= details.chance)
        return;
    const startsAt = new Date(date.getFullYear(), date.getMonth(), date.getDate(),
        startHour + Math.floor(random() * hourCount), Math.floor(random() * 60));
    const duration = minDuration + Math.floor(random() * (maxDuration - minDuration + 1));
    episodes.push({type, details, startsAt, endsAt: new Date(startsAt.getTime() + duration * 60000)});
}

function dateKey(date) {
    return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

export function parkDayKey(date) {
    const day = new Date(date);
    if (day.getHours() < 5)
        day.setDate(day.getDate() - 1);
    return dateKey(day);
}

export function guardPatrolAt(seconds) {
    const progress = (seconds % 36) / 18;
    return {
        x: Math.round((0.18 + 0.66 * (progress <= 1 ? progress : 2 - progress)) * 1000) / 1000,
        direction: progress <= 1 ? 1 : -1,
    };
}

export function createDailyPlan(date, random = Math.random) {
    const planDate = new Date(date);
    if (planDate.getHours() < 5)
        planDate.setDate(planDate.getDate() - 1);
    const episodes = [];
    const weekend = planDate.getDay() === 0 || planDate.getDay() === 6;
    addEpisode(episodes, planDate, 'dog-walk', 6, 3, 18, 25, random, {chance: 0.48});
    addEpisode(episodes, planDate, 'picnic', 11, 3, 25, 45, random, {chance: weekend ? 0.72 : 0.12});
    addEpisode(episodes, planDate, 'kite', 15, 2, 15, 30, random, {chance: 0.55});
    addEpisode(episodes, planDate, 'jogger', 18, 3, 15, 30, random, {chance: 0.62});
    addEpisode(episodes, planDate, 'wildlife', 22, 7, 2, 4, random,
        {chance: 0.38, animal: random() < 0.5 ? 'cat' : 'opossum'});
    return {dateKey: dateKey(planDate), episodes};
}

export function activitiesAt(date, plan) {
    const episode = plan.episodes.find(({startsAt, endsAt}) => date >= startsAt && date < endsAt);
    const hour = date.getHours();
    return {
        activity: episode?.type ?? null,
        visitor: episode?.type === 'wildlife' ? episode.details.animal : null,
        visitorStart: episode?.type === 'wildlife' ? episode.startsAt.getTime() : null,
        guard: (hour >= 22 || hour < 5) && date.getMinutes() < 4,
    };
}

export function pickUnoccupiedTree(occupiedTrees, random = Math.random, treeCount = 4) {
    const occupied = new Set(occupiedTrees);
    const available = Array.from({length: treeCount}, (_, index) => index).filter(index => !occupied.has(index));
    return available.length ? available[Math.min(available.length - 1, Math.floor(random() * available.length))] : null;
}
