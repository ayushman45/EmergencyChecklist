// PA-28-181 Archer III emergency procedures.
// Transcribed from the academy card: ISSUE 01 - REV 00 - (01 JUNE 2024).
// Obvious spelling slips on the card are corrected; the procedures are unchanged.
//
// Each item is [challenge, response, nameKeys, actionKeys].
// Keys describe the "major things" an answer must contain:
//   "a & b"  both needed      "a|b"  either is accepted

export type Item = {
  label: string
  name: string
  action: string
  nameKeys: string
  actionKeys: string
}
export type Section = { title: string; items: Item[] }
export type Checklist = { id: string; title: string; group: string; sections: Section[] }

type Raw = [name: string, action: string, nameKeys: string, actionKeys: string]

const ASAP: Raw = ['Land as soon as possible', '', 'land', 'possible|asap']
const PRACTICAL: Raw = ['Land as soon as practical', '', 'land', 'practical']
const PREPARE: Raw = ['Prepare for emergency landing', '', 'prepare', 'landing|emergency']
const EXPECT: Raw = ['Expect engine failure', '', 'expect|anticipate', 'engine|failure']
const INFORM: Raw = ['Inform after landing', '', 'inform|report|tell', 'landing']
const BATTS: Raw = ['Batt master & emerg batt', 'Off', 'battery & emergency', 'off']
const MASTER_OFF: Raw = ['Engine master', 'Off', 'engine & master', 'off']
const ALT_OFF: Raw = ['Alternator', 'Off', 'alternator', 'off']
const FUEL_CLOSED: Raw = ['Fuel selector', 'Closed', 'fuel|selector', 'closed|off|shut']
const PROPER_TANK: Raw = ['Fuel selector', 'Proper tank', 'fuel|selector', 'proper|correct|fullest']
const PUMP_ON: Raw = ['Electrical fuel pump', 'On', 'pump', 'on']
const PUMP_OFF: Raw = ['Electrical fuel pump', 'Off', 'pump', 'off']
const PARAMS: Raw = ['Engine parameters', 'Check', 'parameters|instruments|gauges', 'check|monitor|verify']
const NO_OVERSPEED: Raw = ['Airspeed', 'Avoid overspeed', 'speed|overspeed', 'overspeed']
const SPEED_UP: Raw = ['Airspeed', 'Increase', 'speed', 'increase']
const POWER_DOWN: Raw = ['Power', 'Reduce', 'power|thrust|throttle|lever', 'reduce']
const GLIDE_BOTH: Raw = [
  'Airspeed (glide)', '73 KIAS without flaps, 65 KIAS with flaps', 'speed|glide', '73 & 65',
]
const FADEC_TEST: Raw = ['FADEC test', 'Press 2 sec', 'fadec|test', '2']
const WARN_OUT: Raw = [
  'Warning', 'Extinguished. Continue normal flight. Inform after landing.',
  'warning|light|fadec|extinguished', 'extinguished|out|off & continue|normal & inform|report',
]
const WARN_STEADY: Raw = [
  'Warning', 'Steady. Observe other FADEC warning. Land as soon as practical.',
  'warning|light|fadec|steady', 'steady & observe|other|monitor & practical',
]

const LETTERS = 'ABCDEFGH'

const sec = (title: string, ...raw: Raw[]): Section => ({
  title,
  items: raw.map(([name, action, nameKeys, actionKeys], i) => ({
    label: title ? LETTERS[i] : String(i + 1),
    name, action, nameKeys, actionKeys,
  })),
})

const list = (id: string, group: string, title: string, ...sections: Section[]): Checklist => ({
  id, group, title, sections,
})

const ENGINE = 'Engine'
const LAND_FIRE = 'Landing & fire'
const TEMPS = 'Pressures & temperatures'
const ELEC = 'Electrical'
const FADEC = 'FADEC & propeller'

export const CHECKLISTS: Checklist[] = [
  list('ef-takeoff', ENGINE, 'Engine failure during take-off', sec('',
    ['Thrust lever', 'Idle', 'thrust|throttle|lever|power', 'idle|closed'],
    ['Brakes', 'Apply', 'brakes', 'apply|on|press'],
    ['Flaps', 'Retract', 'flaps', 'retract|up'],
    MASTER_OFF, ALT_OFF, BATTS)),

  list('ef-after-takeoff', ENGINE, 'Engine failure after take-off', sec('',
    GLIDE_BOTH, FUEL_CLOSED, MASTER_OFF,
    ['Flaps', 'As required (40° recommended)', 'flaps', 'required|40'],
    ALT_OFF, BATTS)),

  list('power-loss', ENGINE, 'Power loss during flight',
    sec('',
      ['Thrust lever', 'Full forward', 'thrust|throttle|lever|power', 'forward|full|max'],
      PROPER_TANK,
      ['Fuel quantity & temp', 'Check', 'quantity & temperature', 'check|verify'],
      PUMP_ON, GLIDE_BOTH, PARAMS),
    sec('If engine performance is not normal', ASAP, PREPARE, EXPECT)),

  list('ef-flight', ENGINE, 'Engine failure during flight', sec('',
    PROPER_TANK, PUMP_ON, PARAMS,
    ['Thrust', 'Check engine responds to power changes', 'thrust|throttle|power|lever', 'responds|response|changes'],
    PRACTICAL)),

  list('abnormal-engine', ENGINE, 'Abnormal engine behaviour',
    sec('',
      NO_OVERSPEED,
      ['Force switch', 'Select Force B', 'force|switch', 'b'],
      ['Engine operation', 'Normal, land as soon as practical', 'engine|operation|land', 'practical']),
    sec('If abnormal',
      ['Select FADEC auto', '', 'fadec', 'auto'],
      PRACTICAL)),

  list('restart', ENGINE, 'Restart after engine failure',
    sec('',
      ['Airspeed', '65 - 85 KIAS, max 100 KIAS', 'speed', '65 & 85 & 100'],
      ['Glide', 'Below 13000 ft', 'glide|below|altitude', '13000'],
      PROPER_TANK, PUMP_ON,
      ['Thrust lever', 'Idle', 'thrust|throttle|lever|power', 'idle|closed'],
      ['Engine master', 'Off then on', 'engine & master', 'off & on']),
    sec('If propeller does not turn',
      ['Starter', 'On', 'starter', 'on'],
      ['Engine power', 'Check', 'power|thrust', 'check|verify'],
      ['Thrust lever', 'Full forward, check engine parameters normal', 'thrust|throttle|lever|power', 'forward|full & parameters|normal'])),

  list('landing-no-power', LAND_FIRE, 'Emergency landing without power',
    sec('',
      ['Field', 'Selected', 'field|site', 'select|chosen|pick'],
      ['Airspeed (glide)', '73 KIAS', 'speed|glide', '73'],
      FUEL_CLOSED, MASTER_OFF,
      ['Flaps', 'As required', 'flaps', 'required'],
      ['Airspeed (glide)', '65 KIAS', 'speed|glide', '65'],
      ALT_OFF, BATTS,
      ['Cabin door', 'Unlatch before touch down', 'door', 'unlatch|open|unlock']),
    sec('At touch down',
      ['Touch down', 'Slightly nose up attitude', 'touch|attitude|nose', 'nose & up'],
      ['Brakes', 'Apply firmly', 'brakes', 'apply|firmly'])),

  list('fire-ground', LAND_FIRE, 'Engine fire when start-up or take-off', sec('',
    MASTER_OFF, FUEL_CLOSED, PUMP_OFF, BATTS,
    ['Fire extinguisher', 'Activate', 'extinguisher', 'activate|use|discharge'],
    ['Vacate', 'Immediately', 'vacate|evacuate|exit|leave', 'immediately|now'])),

  list('fire-flight', LAND_FIRE, 'Engine fire in flight',
    sec('',
      MASTER_OFF, FUEL_CLOSED, NO_OVERSPEED, PUMP_OFF,
      ['Main bus switch', 'Off', 'bus', 'off'],
      ['Cabin heat & defroster', 'Off', 'heat & defroster', 'off']),
    sec('Then',
      ['Perform emergency landing with engine out', '', 'landing', 'emergency|out'])),

  list('fire-electrical', LAND_FIRE, 'Electrical fire in flight', sec('',
    ['Main bus switch', 'Off', 'bus', 'off'],
    ['Avionics switch', 'Off', 'avionics', 'off'],
    ['Vents', 'Open', 'vents', 'open'],
    ['Cabin heat', 'Off', 'heat', 'off|closed'],
    ['Fire extinguisher', 'Activate', 'extinguisher', 'activate|use|discharge'])),

  list('total-electrical', ELEC, 'Total electrical failure', sec('',
    ['Alternator', 'Check on', 'alternator', 'on'],
    ['Master battery', 'Check on', 'battery', 'on'],
    ASAP, PREPARE, EXPECT)),

  list('oil-pressure', TEMPS, 'Loss of oil pressure',
    sec('',
      ['Power', 'Reduce, as quick as possible', 'power|thrust|throttle|lever', 'reduce'],
      ['Oil pressure', 'Check', 'pressure', 'check|verify']),
    sec('If high', ASAP, PREPARE, EXPECT)),

  list('oil-temp', TEMPS, 'High oil temperature',
    sec('', SPEED_UP, POWER_DOWN, ['Oil pressure', 'Check', 'pressure', 'check|verify']),
    sec('If low', ASAP, PREPARE, EXPECT),
    sec('If normal', PRACTICAL)),

  list('coolant-temp', TEMPS, 'High coolant temperature',
    sec('',
      SPEED_UP, POWER_DOWN,
      ['Heat', 'Cold', 'heat', 'cold'],
      ['Cabin heat', 'Closed', 'cabin|heat', 'closed|off|shut'],
      ['Coolant temperature', 'Check', 'coolant|temperature', 'check|verify']),
    sec('If normal', ['Continue as normal', '', 'continue', 'normal']),
    sec('If high', ASAP, PREPARE, EXPECT)),

  list('water-level', TEMPS, 'Water level warning',
    sec('',
      SPEED_UP, POWER_DOWN,
      ['Coolant temperature', 'Check, green', 'coolant', 'check|green'],
      ['Oil temperature', 'Check, green', 'oil', 'check|green']),
    sec('If CT or OT is high', ASAP, PREPARE,
      ['Expect engine failure', 'Squawk 7700', 'expect|anticipate|failure', '7700'])),

  list('gearbox-temp', TEMPS, 'High gearbox temperature', sec('',
    ['Power', 'Reduce 55-75%', 'power|thrust|throttle|lever', '55 & 75'],
    PRACTICAL)),

  list('alternator', ELEC, 'Alternator failure',
    sec('',
      ['Alternator amps', 'Verify indication', 'amps|ammeter|alternator', 'verify|check|indication'],
      ALT_OFF,
      ['Circuit breaker', 'Reset if tripped', 'breaker', 'reset'],
      ['Alternator', 'On', 'alternator', 'on']),
    sec('If alternator still failed',
      ALT_OFF,
      ['Power remaining', '30 min or less', 'power|battery|remaining', '30'],
      ['Non-ess bus CB', 'Pull', 'nonessential', 'pull'],
      ['Lighting bus CB', 'Pull', 'lighting', 'pull'],
      ['Avionics', 'Off', 'avionics', 'off'],
      ASAP)),

  list('complete-electrical', ELEC, 'Complete electrical failure', sec('',
    ['Emergency battery', 'Verify arm', 'emergency & battery', 'arm'],
    ['Standby flt instruments', 'Verify ops normal', 'standby|instruments', 'normal|operational|working'],
    ['Aircraft control', 'Use PFD & standby instruments', 'control|aircraft|use', 'pfd & standby'],
    ['Master battery', 'Off', 'battery', 'off'],
    ALT_OFF, ASAP)),

  list('ammeter', ELEC, 'Ammeter shows battery discharge > 5 min', sec('',
    ['Alternator', 'Check on', 'alternator', 'on'],
    ['Master battery', 'Check on', 'battery', 'on'],
    ['Electrical load', 'Reduce', 'load', 'reduce'],
    ASAP, PREPARE, EXPECT)),

  list('fadec-one', FADEC, 'One FADEC warning', sec('',
    FADEC_TEST, WARN_OUT, WARN_STEADY, NO_OVERSPEED)),

  list('fadec-both', FADEC, 'Both FADEC warning',
    sec('', FADEC_TEST, WARN_OUT, WARN_STEADY, NO_OVERSPEED, ASAP, PREPARE, INFORM),
    sec('In case fuel tank was flown dry', PROPER_TANK, PUMP_ON, NO_OVERSPEED, PARAMS, PRACTICAL)),

  list('prop-high', FADEC, 'Propeller RPM high', sec('',
    POWER_DOWN,
    ['Airspeed', 'Below 100 KIAS', 'speed', '100'],
    ['Power', 'As required', 'power|thrust|throttle|lever', 'required'],
    PRACTICAL)),

  list('prop-fluctuation', FADEC, 'Fluctuations in propeller RPM (+/- 100 RPM)',
    sec('', ['Thrust setting for', 'Stable RPM', 'thrust|throttle|power|lever|rpm', 'stable']),
    sec('If fails',
      ['Power', 'Max', 'power|thrust|throttle|lever', 'max|full'],
      ['Airspeed', 'Below 100 KIAS', 'speed', '100'],
      ['If stabilizes, continue flight', '', 'stable|stabilizes', 'continue']),
    sec('If unstable',
      ['Power', '55-75%', 'power|thrust|throttle|lever', '55 & 75'],
      ['Airspeed', 'Below 110 KIAS', 'speed', '110'],
      PRACTICAL)),
]

export const byId = (id: string) => CHECKLISTS.find((c) => c.id === id)
export const itemText = (i: Item) => (i.action ? `${i.name}: ${i.action}` : i.name)
export const itemCount = (c: Checklist) => c.sections.reduce((n, s) => n + s.items.length, 0)
