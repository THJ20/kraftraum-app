// Vorlagen-Programme. Jede Vorlage erzeugt einen oder mehrere Pläne.
// Übung: [exId, Sätze, Wdh. bzw. Sekunden bei Halten/Cardio, Pause in s]

export const PROGRAMS = [
  {
    id: 'wiedereinstieg',
    name: 'Wiedereinstieg',
    desc: 'Zwei Ganzkörper-Einheiten an Maschinen. Ideal nach einer Pause, sicher und schnell erlernbar.',
    perWeek: 2,
    minutes: 50,
    plans: [
      { name: 'Ganzkörper A', days: [0], items: [
        ['crosstrainer', 1, 480, 60],
        ['beinpresse', 3, 12, 90],
        ['brustpresse-maschine', 3, 12, 90],
        ['latzug-breit', 3, 12, 90],
        ['schulterdruecken-maschine', 2, 12, 75],
        ['beinbeuger-sitzend', 2, 12, 75],
        ['plank', 3, 30, 45],
      ] },
      { name: 'Ganzkörper B', days: [3], items: [
        ['rudergeraet', 1, 480, 60],
        ['goblet-squat', 3, 10, 90],
        ['rudern-maschine', 3, 12, 90],
        ['schraegbankdruecken-kh', 3, 10, 90],
        ['seitheben-kh', 2, 15, 60],
        ['hip-thrust-maschine', 2, 12, 75],
        ['kabel-crunch', 3, 15, 45],
      ] },
    ],
  },
  {
    id: 'beintag',
    name: 'Beintag',
    desc: 'Eine Einheit für alle Beinmuskeln: Kniebeuge mit der Langhantel, der Rest an sicheren Maschinen.',
    perWeek: 1,
    minutes: 45,
    plans: [
      { name: 'Beintag', days: [], items: [
        ['fahrradergometer', 1, 300, 60],
        ['kniebeuge-lh', 3, 8, 150],
        ['beinstrecker', 3, 12, 75],
        ['beinbeuger-sitzend', 3, 12, 75],
        ['adduktoren-maschine', 2, 15, 60],
        ['abduktoren-maschine', 2, 15, 60],
        ['wadenheben-stehend', 3, 15, 60],
      ] },
    ],
  },
  {
    id: 'ganzkoerper-3',
    name: 'Ganzkörper Kraft',
    desc: 'Drei Einheiten pro Woche mit freien Grundübungen. Klassischer Aufbau für Kraft und Muskeln.',
    perWeek: 3,
    minutes: 60,
    plans: [
      { name: 'Ganzkörper 1', days: [0], items: [
        ['kniebeuge-lh', 4, 6, 150], ['bankdruecken-lh', 4, 6, 150], ['rudern-langhantel', 3, 8, 120],
        ['rumaenisches-kreuzheben-kh', 3, 10, 90], ['face-pulls', 3, 15, 60], ['plank', 3, 45, 45],
      ] },
      { name: 'Ganzkörper 2', days: [2], items: [
        ['kreuzheben', 3, 5, 180], ['schulterdruecken-lh', 4, 6, 150], ['klimmzug-unterstuetzt', 3, 8, 120],
        ['bulgarian-split-squat', 3, 10, 90], ['hammer-curls', 3, 12, 60], ['beinheben-haengend', 3, 12, 60],
      ] },
      { name: 'Ganzkörper 3', days: [4], items: [
        ['frontkniebeuge', 3, 8, 150], ['schraegbankdruecken-kh', 3, 10, 120], ['latzug-eng', 3, 10, 90],
        ['hip-thrust-lh', 3, 10, 90], ['trizepsdruecken-seil', 3, 12, 60], ['pallof-press', 3, 12, 45],
      ] },
    ],
  },
  {
    id: 'ppl',
    name: 'Push, Pull, Beine',
    desc: 'Drei getrennte Einheiten für Drücken, Ziehen und Beine. Viel Volumen pro Muskelgruppe.',
    perWeek: 3,
    minutes: 65,
    plans: [
      { name: 'Push', days: [0], items: [
        ['bankdruecken-lh', 4, 8, 150], ['schraegbankdruecken-kh', 3, 10, 120], ['schulterdruecken-kh', 3, 10, 90],
        ['seitheben-kabel', 3, 15, 60], ['cable-crossover-hoch', 3, 12, 60], ['trizepsdruecken-seil', 3, 12, 60], ['trizeps-ueberkopf-seil', 2, 12, 60],
      ] },
      { name: 'Pull', days: [2], items: [
        ['klimmzug', 4, 6, 150], ['rudern-langhantel', 3, 8, 120], ['latzug-untergriff', 3, 10, 90],
        ['rudern-kabel-eng', 3, 12, 90], ['face-pulls', 3, 15, 60], ['sz-curl', 3, 10, 60], ['hammer-curls', 2, 12, 60],
      ] },
      { name: 'Beine', days: [4], items: [
        ['kniebeuge-lh', 4, 6, 180], ['rumaenisches-kreuzheben-lh', 3, 8, 150], ['beinpresse', 3, 12, 120],
        ['beinbeuger-liegend', 3, 12, 75], ['beinstrecker', 3, 15, 75], ['wadenheben-stehend', 4, 12, 60], ['kabel-crunch', 3, 15, 45],
      ] },
    ],
  },
  {
    id: 'ok-uk',
    name: 'Oberkörper und Unterkörper',
    desc: 'Vier Einheiten im Wechsel. Gute Balance aus Frequenz und Erholung für Fortgeschrittene.',
    perWeek: 4,
    minutes: 60,
    plans: [
      { name: 'Oberkörper A', days: [0], items: [
        ['bankdruecken-lh', 4, 6, 150], ['rudern-langhantel', 4, 8, 120], ['schulterdruecken-kh', 3, 10, 90],
        ['latzug-breit', 3, 10, 90], ['sz-curl', 2, 12, 60], ['french-press-sz', 2, 12, 60],
      ] },
      { name: 'Unterkörper A', days: [1], items: [
        ['kniebeuge-lh', 4, 6, 180], ['rumaenisches-kreuzheben-lh', 3, 8, 150], ['ausfallschritt-gehend', 3, 12, 90],
        ['beinbeuger-sitzend', 3, 12, 75], ['wadenheben-sitzend', 3, 15, 60], ['ab-wheel', 3, 10, 60],
      ] },
      { name: 'Oberkörper B', days: [3], items: [
        ['schulterdruecken-lh', 4, 6, 150], ['klimmzug-unterstuetzt', 4, 8, 120], ['schraegbankdruecken-kh', 3, 10, 90],
        ['rudern-brustgestuetzt-maschine', 3, 12, 90], ['seitheben-kh', 3, 15, 60], ['hammer-curls-seil', 2, 12, 60], ['trizepsdruecken-stange', 2, 12, 60],
      ] },
      { name: 'Unterkörper B', days: [4], items: [
        ['kreuzheben', 3, 5, 180], ['beinpresse', 3, 10, 120], ['hip-thrust-lh', 3, 10, 90],
        ['beinstrecker', 3, 15, 75], ['adduktoren-maschine', 2, 15, 60], ['hollow-hold', 3, 30, 45],
      ] },
    ],
  },
  {
    id: 'athletik',
    name: 'Athletik und Kondition',
    desc: 'Functional-Zirkel mit Kettlebell, Schlitten und Cardio. Viel Puls, viele Kalorien.',
    perWeek: 2,
    minutes: 45,
    plans: [
      { name: 'Athletik-Zirkel', days: [], items: [
        ['rudergeraet', 1, 300, 60], ['kettlebell-swing', 4, 15, 60], ['thruster', 3, 10, 75], ['box-jumps', 3, 8, 60],
        ['sled-push', 4, 20, 90], ['battle-ropes', 4, 30, 45], ['burpees', 3, 10, 60], ['air-bike', 1, 600, 0],
      ] },
      { name: 'Core und Cardio', days: [], items: [
        ['laufband-steigung', 1, 900, 60], ['dead-bug', 3, 12, 45], ['pallof-press', 3, 12, 45], ['seitstuetz', 3, 30, 30],
        ['russian-twist', 3, 20, 45], ['mountain-climbers', 3, 30, 45], ['crosstrainer', 1, 900, 0],
      ] },
    ],
  },
];
