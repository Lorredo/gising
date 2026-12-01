/**
 * All user-facing strings live here so a Tagalog/English toggle
 * can be added later without touching components.
 */
export const copy = {
  appName: 'Para Po',
  tagline: 'Your stop, never missed.',
  map: {
    label: 'Map. Tap to set your stop.',
    destinationMarker: 'Your stop',
    unavailable: 'The map can’t be shown on this phone. Search still works.',
  },
  search: {
    label: 'Search for your stop',
    placeholder: 'Search a station or landmark',
    submit: 'Search',
    searching: 'Searching…',
    tooShort: 'Type at least 3 letters.',
    noResults:
      'No places found. Try a station or landmark name, like "Ayala Station", or tap the map.',
    resultsFound: (count: number) =>
      count === 1 ? '1 place found' : `${count} places found`,
    errors: {
      'rate-limited': 'Search is busy right now. Wait a moment and try again.',
      network: "Can't reach search. Check your connection, or tap the map.",
      server: 'Search is having trouble right now. Tap the map instead.',
    },
    credit: 'Search by Nominatim · © OpenStreetMap contributors',
  },
  setup: {
    sectionLabel: 'Trip setup',
    emptyTitle: 'Where are you getting off?',
    emptyHint: 'Search above, or tap the map to drop a pin.',
    outsideMap:
      'The street map only covers Mega Manila. The alarm still works here.',
    droppedPin: 'Dropped pin',
    destinationHint: 'Tap the map or drag the pin to move it.',
    clear: 'Clear stop',
    away: (distance: string) => `${distance} away`,
  },
  location: {
    locate: 'Show my location',
    recenter: 'Center on my location',
    locating: 'Finding your location…',
    weakSignal:
      'GPS signal is weak, so the distance may be off. Try near a window.',
    signalLost:
      'Lost GPS signal (tunnels and covered stations do this). Still trying.',
    accuracy: (meters: number) => `GPS ±${Math.round(meters)} m`,
    dismiss: 'OK',
    errors: {
      'permission-denied': {
        title: 'Location is blocked',
        body: 'Allow it in Settings › Apps › Para Po › Permissions › Location, then try again.',
      },
    },
  },
  sim: {
    label: 'Demo ride controls',
    badge: 'Demo',
    startHint: 'Set the stop, then tap Start trip.',
    play: 'Play',
    pause: 'Pause',
    speed: 'Playback speed',
    progress: 'Ride progress',
    progressText: (done: string, total: string) => `${done} of ${total}`,
    useStop: (name: string) => `Set stop: ${name}`,
    exit: 'Exit demo',
  },
  trip: {
    start: 'Start trip',
    end: 'End trip',
    yourStop: 'your stop',
    toGo: 'to go',
    watching:
      "Watching. You can lock your phone; just don't swipe Para Po away.",
    watchingPreview: 'Watching your ride.',
    startedNear: (name: string) =>
      `You're already near ${name}. Para Po will ring after you move away and come back.`,
    gpsStale: 'No GPS update for 30 seconds. The distance may be out of date.',
    poorAccuracy: (meters: number) =>
      `GPS accuracy is poor (±${meters} m). Waiting for a better reading.`,
    ended: {
      title: 'Ingat! Safe travels.',
      body: 'Trip finished.',
      done: 'Plan another trip',
    },
  },
  announce: {
    distance: (distance: string) => `${distance} to your stop`,
    entering: "Entering your stop's alert zone",
  },
  tripIntro: {
    title: 'Before your first trip',
    lockOk:
      "Lock your phone if you like. Para Po keeps watching; just don't swipe it away from recent apps.",
    volume: 'It rings at alarm volume, even on silent.',
    permissions:
      'Next, allow location and notifications. Your location never leaves your phone.',
    start: 'Got it, start trip',
    cancel: 'Not now',
  },
  status: {
    alarmSetup: 'Para Po may not be able to ring. Check Phone setup.',
    batteryTip: 'For reliable alarms, let Para Po run without battery limits.',
    fix: 'Fix',
    offline:
      "You're offline. GPS and the alarm still work; the map and search need a connection.",
  },
  record: {
    label: 'Save a GPS log of my next trip',
    hint: "For testing. It stays on this phone until you download it, and it's your exact route.",
    recording: 'Recording a GPS log of this trip.',
    ready: (readings: number, alarms: number) =>
      `GPS log ready: ${readings} readings, ${alarms} ${alarms === 1 ? 'alarm' : 'alarms'}.`,
    download: 'Download',
    discard: 'Discard',
  },
  settings: {
    open: 'Settings',
    title: 'Settings',
    back: 'Back',
    alarm: 'Alarm',
    test: 'Test alarm',
    testHint: 'Rings exactly like the real thing.',
    distance: 'Alert distance',
    phone: 'Phone setup',
    notifications: 'Notifications',
    notificationsHint: 'Needed to show the alarm.',
    fullScreen: 'Full-screen alarm',
    fullScreenHint: "Wakes the screen when it's time to get off.",
    battery: 'Unrestricted battery',
    batteryHint:
      'Keeps Para Po running in your pocket. On Samsung, also keep it out of Sleeping apps.',
    on: 'On',
    fix: 'Fix',
    fixWhat: (what: string) => `Fix: ${what}`,
    tryIt: 'Try it',
    demo: 'Demo ride',
    demoHint: 'A simulated ride down EDSA that rings at Ayala.',
    exitDemo: 'Exit the demo ride',
    exitDemoHint: 'Go back to real GPS.',
    help: 'Help and testing',
    about: 'About',
    version: (version: string) => `Para Po ${version}`,
    source: 'Source code on GitHub',
    credits:
      'Map © Protomaps · data © OpenStreetMap contributors. Search by Nominatim. Made in the Philippines.',
  },
  diagnostics: {
    copy: 'Copy diagnostics',
    hint: 'If something goes wrong, send this to the developer. No location data.',
    copied: 'Copied',
    show: 'Show diagnostics',
  },
  demo: {
    try: 'Try a demo ride',
  },
  preview: {
    banner: 'Preview of the Android app',
    getApp: 'Get the app',
  },
  radius: {
    label: 'Alert me within',
    hint: 'Go bigger for fast rides like the MRT or LRT.',
  },
  sound: {
    label: 'Sound',
    playing: 'Playing',
    volumeHint: "Turn your volume up. Para Po can't change it for you.",
    unsupported: "This browser can't play alarm sounds.",
    ringtones: {
      jeepney: 'Jeepney beep',
      bell: 'Bell',
      chime: 'Chime',
      beeps: 'Beeps',
    },
  },
  alarm: {
    title: 'Para po!',
    body: {
      arrived: "You're near your stop.",
      passed: 'You may have just passed your stop.',
      test: 'This is how your alarm will sound.',
    },
    whereWithDistance: (name: string, distance: string) =>
      `${name} · ${distance} away`,
    stop: "I'm getting off",
    done: 'Done',
    snooze: 'Snooze 1 min',
    snoozed: (seconds: number) => `Snoozed. Ringing again in ${seconds} s.`,
  },
} as const
