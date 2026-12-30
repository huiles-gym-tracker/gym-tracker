// type decides what a set records: weight = load + reps, body = reps (+ optional added load), time = seconds, cardio = minutes + km
const LIST = {
  Chest: ['Bench press', 'Incline bench press', 'Dumbbell bench press', 'Incline dumbbell press', 'Machine chest press', 'Cable fly', 'Pec deck', 'Push-up|body', 'Chest dip|body'],
  Back: ['Deadlift', 'Barbell row', 'Dumbbell row', 'Seated cable row', 'Chest-supported row', 'T-bar row', 'Lat pulldown', 'Straight-arm pulldown', 'Pull-up|body', 'Chin-up|body', 'Assisted pull-up', 'Back extension|body', 'Shrug'],
  Shoulders: ['Overhead press', 'Dumbbell shoulder press', 'Machine shoulder press', 'Arnold press', 'Lateral raise', 'Cable lateral raise', 'Front raise', 'Rear delt fly', 'Face pull', 'Upright row'],
  Biceps: ['Barbell curl', 'Dumbbell curl', 'Hammer curl', 'Incline dumbbell curl', 'Preacher curl', 'Cable curl'],
  Triceps: ['Triceps pushdown', 'Overhead triceps extension', 'Skull crusher', 'Close-grip bench press', 'Bench dip|body'],
  Quads: ['Back squat', 'Front squat', 'Goblet squat', 'Hack squat', 'Leg press', 'Leg extension', 'Walking lunge', 'Bulgarian split squat', 'Step-up'],
  Hamstrings: ['Romanian deadlift', 'Lying leg curl', 'Seated leg curl', 'Good morning', 'Nordic curl|body'],
  Glutes: ['Hip thrust', 'Glute bridge', 'Cable kickback', 'Hip abduction', 'Sumo deadlift', 'Kettlebell swing'],
  Calves: ['Standing calf raise', 'Seated calf raise', 'Leg press calf raise'],
  Core: ['Plank|time', 'Side plank|time', 'Dead hang|time', 'Hanging leg raise|body', 'Crunch|body', 'Cable crunch', 'Russian twist|body', 'Ab wheel rollout|body'],
  Cardio: ['Treadmill run|cardio', 'Outdoor run|cardio', 'Walk|cardio', 'Cycling|cardio', 'Rowing machine|cardio', 'Elliptical|cardio', 'Stair climber|cardio', 'Swimming|cardio', 'Jump rope|cardio'],
};
export const MUSCLES = Object.keys(LIST);
export const TYPES = { weight: 'Weight and reps', body: 'Bodyweight reps', time: 'Time held', cardio: 'Minutes and distance' };
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
export const EXERCISES = {};
for (const [muscle, names] of Object.entries(LIST)) for (const n of names) {
  const [name, type = 'weight'] = n.split('|');
  EXERCISES[slug(name)] = { id: slug(name), name, muscle, type };
}
const plan = (name, rows) => ({ name, exercises: rows.map(([n, sets, reps]) => ({ exId: slug(n), sets, reps })) });
export const PLANS = [
  { name: 'Full body', days: '2 to 3 days a week', routines: [
    plan('Full body A', [['Back squat', 3, '5-8'], ['Bench press', 3, '5-8'], ['Seated cable row', 3, '8-12'], ['Romanian deadlift', 2, '8-10'], ['Lateral raise', 2, '12-15'], ['Plank', 2, '45']]),
    plan('Full body B', [['Leg press', 3, '8-12'], ['Overhead press', 3, '5-8'], ['Lat pulldown', 3, '8-12'], ['Lying leg curl', 2, '10-12'], ['Incline dumbbell press', 2, '8-12'], ['Dumbbell curl', 2, '10-12']]),
  ] },
  { name: 'Upper / lower', days: '4 days a week', routines: [
    plan('Upper', [['Bench press', 4, '6-8'], ['Barbell row', 4, '6-8'], ['Overhead press', 3, '8-10'], ['Lat pulldown', 3, '8-12'], ['Triceps pushdown', 3, '10-12'], ['Dumbbell curl', 3, '10-12']]),
    plan('Lower', [['Back squat', 4, '6-8'], ['Romanian deadlift', 3, '8-10'], ['Leg press', 3, '10-12'], ['Lying leg curl', 3, '10-12'], ['Standing calf raise', 4, '10-15'], ['Hanging leg raise', 3, '10-15']]),
  ] },
  { name: 'Push / pull / legs', days: '3 or 6 days a week', routines: [
    plan('Push', [['Bench press', 4, '6-8'], ['Dumbbell shoulder press', 3, '8-10'], ['Incline dumbbell press', 3, '8-12'], ['Lateral raise', 3, '12-15'], ['Triceps pushdown', 3, '10-12']]),
    plan('Pull', [['Pull-up', 3, '6-10'], ['Barbell row', 4, '6-8'], ['Seated cable row', 3, '8-12'], ['Face pull', 3, '12-15'], ['Barbell curl', 3, '8-12']]),
    plan('Legs', [['Back squat', 4, '6-8'], ['Romanian deadlift', 3, '8-10'], ['Leg extension', 3, '10-15'], ['Lying leg curl', 3, '10-12'], ['Standing calf raise', 4, '10-15']]),
  ] },
];
