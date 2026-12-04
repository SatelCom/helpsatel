// Catálogo exhaustivo FMC130 - Parte 2:
// I/O Parameters (Págs. 26–34), OBD II (Págs. 35–36), LVCAN (Págs. 37–39)
// y CAN Adapter Flags: SSF, CSF, ISF, ASF, USF, CiSF, ADAS (Págs. 42–47)

import {
  OPT_DISABLE_ENABLE,
  OPT_IO_OPERAND,
  OPT_SCENARIO_PRIORITY,
  type TeltonikaParamDef,
} from "./catalog-core"

interface IoGroupSeed {
  name: string
  prioId: number
  opId?: number
  highId?: number
  lowId?: number
  eventId?: number
  avgId?: number
  smsToId?: number
  smsTxtId?: number
  defPrio?: string
  defOp?: string
  defHigh?: string
  defLow?: string
  defAvg?: string
  minLvl?: number
  maxLvl?: number
}

function expandIoGroup(g: IoGroupSeed): TeltonikaParamDef[] {
  const out: TeltonikaParamDef[] = [
    {
      id: g.prioId,
      name: `${g.name} – Priority`,
      category: "io",
      group: g.name,
      dataType: "Uint8",
      defaultValue: g.defPrio ?? "0",
      inputType: "select",
      options: OPT_SCENARIO_PRIORITY,
    },
  ]

  if (g.opId !== undefined) {
    out.push({
      id: g.opId,
      name: `${g.name} – Operand`,
      category: "io",
      group: g.name,
      dataType: "Uint8",
      defaultValue: g.defOp ?? "3",
      inputType: "select",
      options: OPT_IO_OPERAND,
    })
  }
  if (g.highId !== undefined) {
    out.push({
      id: g.highId,
      name: `${g.name} – High Level`,
      category: "io",
      group: g.name,
      dataType: "Int32",
      defaultValue: g.defHigh ?? "0",
      min: g.minLvl ?? 0,
      max: g.maxLvl ?? 65535,
      inputType: "number",
    })
  }
  if (g.lowId !== undefined) {
    out.push({
      id: g.lowId,
      name: `${g.name} – Low Level`,
      category: "io",
      group: g.name,
      dataType: "Int32",
      defaultValue: g.defLow ?? "0",
      min: g.minLvl ?? 0,
      max: g.maxLvl ?? 65535,
      inputType: "number",
    })
  }
  if (g.eventId !== undefined) {
    out.push({
      id: g.eventId,
      name: `${g.name} – Event Only`,
      category: "io",
      group: g.name,
      dataType: "Uint8",
      defaultValue: "0",
      inputType: "select",
      options: OPT_DISABLE_ENABLE,
    })
  }
  if (g.avgId !== undefined) {
    out.push({
      id: g.avgId,
      name: `${g.name} – Average`,
      category: "io",
      group: g.name,
      dataType: "Uint16",
      defaultValue: g.defAvg ?? "1",
      min: 0,
      max: 65535,
      inputType: "number",
    })
  }
  if (g.smsToId !== undefined) {
    out.push({
      id: g.smsToId,
      name: `${g.name} – Send SMS To`,
      category: "io",
      group: g.name,
      dataType: "Uint8",
      defaultValue: "0",
      min: 0,
      max: 10,
      inputType: "number",
    })
  }
  if (g.smsTxtId !== undefined) {
    out.push({
      id: g.smsTxtId,
      name: `${g.name} – SMS Text`,
      category: "io",
      group: g.name,
      dataType: "String",
      defaultValue: "",
      max: 160,
      inputType: "text",
    })
  }

  return out
}

function stdIo(
  base: number,
  name: string,
  opts: Partial<IoGroupSeed> = {}
): IoGroupSeed {
  return {
    name,
    prioId: base,
    opId: opts.opId === -1 ? undefined : (opts.opId ?? base + 1),
    highId: opts.highId === -1 ? undefined : (opts.highId ?? base + 2),
    lowId: opts.lowId === -1 ? undefined : (opts.lowId ?? base + 3),
    eventId: opts.eventId === -1 ? undefined : (opts.eventId ?? base + 4),
    avgId: opts.avgId === -1 ? undefined : (opts.avgId ?? base + 5),
    smsToId: opts.smsToId,
    smsTxtId: opts.smsTxtId,
    defPrio: opts.defPrio,
    defOp: opts.defOp,
    defHigh: opts.defHigh,
    defLow: opts.defLow,
    defAvg: opts.defAvg,
    minLvl: opts.minLvl,
    maxLvl: opts.maxLvl,
  }
}

// ==================== 1. I/O PARAMETERS (Págs. 26–34) ====================
const IO_SEEDS: IoGroupSeed[] = [
  stdIo(50000, "Ignition", { defPrio: "1", defOp: "5", defAvg: "10", maxLvl: 1, smsToId: 7000, smsTxtId: 8000 }),
  stdIo(50010, "Movement", { defPrio: "1", defOp: "5", defAvg: "1", maxLvl: 1, smsToId: 7001, smsTxtId: 8001 }),
  stdIo(50020, "Data Mode", { defPrio: "1", avgId: -1, maxLvl: 5, smsToId: 7002, smsTxtId: 8002 }),
  stdIo(50030, "GSM Signal", { defPrio: "1", defAvg: "1", maxLvl: 5, smsToId: 7003, smsTxtId: 8003 }),
  stdIo(50040, "Deep Sleep", { defPrio: "1", avgId: -1, maxLvl: 2, smsToId: 7004, smsTxtId: 8004 }),
  stdIo(50050, "GNSS Status", { defPrio: "1", avgId: -1, maxLvl: 5, smsToId: 7005, smsTxtId: 8005 }),
  // Nota oficial pág. 26-27: Priority es 50060 y 5061..5065 en wiki FMC130
  {
    name: "GNSS PDOP",
    prioId: 50060,
    opId: 5061,
    highId: 5062,
    lowId: 5063,
    eventId: 5064,
    avgId: 5065,
    defAvg: "10",
    maxLvl: 1000,
    smsToId: 7006,
    smsTxtId: 8006,
  },
  stdIo(50070, "GNSS HDOP", { defPrio: "1", defAvg: "10", maxLvl: 1000, smsToId: 7007, smsTxtId: 8007 }),
  stdIo(50080, "External Voltage", { defPrio: "1", defOp: "6", defHigh: "1000", defAvg: "10", maxLvl: 60000, smsToId: 7008, smsTxtId: 8008 }),
  stdIo(50090, "Speed", { defPrio: "1", defAvg: "1", maxLvl: 300, smsToId: 7009, smsTxtId: 8009 }),
  stdIo(50100, "GSM Cell ID", { avgId: -1, maxLvl: 999999, smsToId: 7010, smsTxtId: 8010 }),
  stdIo(50110, "GSM Area Code", { avgId: -1, maxLvl: 999999, smsToId: 7011, smsTxtId: 8011 }),
  stdIo(50120, "Battery Voltage", { defPrio: "1", defAvg: "0", maxLvl: 5000, smsToId: 7012, smsTxtId: 8012 }),
  stdIo(50130, "Battery Current", { defPrio: "1", defAvg: "0", maxLvl: 5000, smsToId: 7013, smsTxtId: 8013 }),
  stdIo(50140, "Active GSM Operator", { avgId: -1, maxLvl: 999999, smsToId: 7014, smsTxtId: 8014 }),
  stdIo(50150, "Trip Odometer", { avgId: -1, maxLvl: 1000000, smsToId: 7015, smsTxtId: 8015 }),
  stdIo(50160, "Total Odometer", { avgId: -1, maxLvl: 10000000, smsToId: 7016, smsTxtId: 8016 }),
  stdIo(50170, "Digital Input 1", { maxLvl: 1, smsToId: 7017, smsTxtId: 8017 }),
  stdIo(50180, "Analog Input 1", { defAvg: "10", maxLvl: 30000, smsToId: 7018, smsTxtId: 8018 }),
  stdIo(50190, "Digital Output 1", { defOp: "0", maxLvl: 1, smsToId: 7019, smsTxtId: 8019 }),
  stdIo(50200, "Fuel Used GPS", { maxLvl: 1000000, smsToId: 7020, smsTxtId: 8020 }),
  stdIo(50210, "Fuel Rate GPS", { maxLvl: 1000000, smsToId: 7021, smsTxtId: 8021 }),
  stdIo(50220, "Axis X", { minLvl: -8000, maxLvl: 8000, smsToId: 7022, smsTxtId: 8022 }),
  stdIo(50230, "Axis Y", { minLvl: -8000, maxLvl: 8000, smsToId: 7023, smsTxtId: 8023 }),
  stdIo(50240, "Axis Z", { minLvl: -8000, maxLvl: 8000, smsToId: 7024, smsTxtId: 8024 }),
  stdIo(50250, "ICCID", { highId: -1, lowId: -1, avgId: -1, smsToId: 7069, smsTxtId: 8069 }),
  stdIo(50260, "SD Status", { eventId: -1, avgId: -1, maxLvl: 1, smsToId: 7070, smsTxtId: 8070 }),
  stdIo(50270, "Digital Input 2", { defAvg: "0", maxLvl: 1, smsToId: 7116, smsTxtId: 8116 }),
  stdIo(50280, "Digital Input 3", { defAvg: "0", maxLvl: 1 }),
  stdIo(50290, "Analog Input 2", { defAvg: "0", maxLvl: 30000 }),
  stdIo(50300, "Digital Output 2", { maxLvl: 1, smsToId: 7119, smsTxtId: 8119 }),
  stdIo(50310, "Dallas Temperature 1", { defAvg: "0", minLvl: -55, maxLvl: 125, smsToId: 7120, smsTxtId: 8120 }),
  stdIo(50320, "Dallas Temperature 2", { defAvg: "0", minLvl: -55, maxLvl: 125, smsToId: 7121, smsTxtId: 8121 }),
  stdIo(50330, "Dallas Temperature 3", { defAvg: "0", minLvl: -55, maxLvl: 125, smsToId: 7122, smsTxtId: 8122 }),
  stdIo(50340, "Dallas Temperature 4", { defAvg: "0", minLvl: -55, maxLvl: 125, smsToId: 7123, smsTxtId: 8123 }),
  stdIo(50350, "Dallas Temperature ID 1", { defAvg: "0", maxLvl: 999999999, smsToId: 7124, smsTxtId: 8124 }),
  stdIo(50360, "Dallas Temperature ID 2", { defAvg: "0", maxLvl: 999999999, smsToId: 7125, smsTxtId: 8125 }),
  stdIo(50370, "Dallas Temperature ID 3", { defAvg: "0", maxLvl: 999999999, smsToId: 7126, smsTxtId: 8126 }),
  stdIo(50380, "Dallas Temperature ID 4", { defAvg: "0", maxLvl: 999999999, smsToId: 7127, smsTxtId: 8127 }),
  stdIo(50390, "iButton", { defAvg: "0", maxLvl: 999999999, smsToId: 7128, smsTxtId: 8128 }),
  stdIo(50400, "RFID", { maxLvl: 999999999, smsToId: 7129, smsTxtId: 8129 }),
  stdIo(50410, "LLS1 Fuel Level", { maxLvl: 65535, smsToId: 7130, smsTxtId: 8130 }),
  stdIo(50420, "LLS2 Fuel Level", { maxLvl: 65535, smsToId: 7131, smsTxtId: 8131 }),
  stdIo(50430, "LLS3 Fuel Level", { maxLvl: 65535, smsToId: 7132, smsTxtId: 8132 }),
  stdIo(50440, "LLS4 Fuel Level", { maxLvl: 65535, smsToId: 7133, smsTxtId: 8133 }),
  stdIo(50450, "LLS5 Fuel Level", { maxLvl: 65535, smsToId: 7134, smsTxtId: 8134 }),
  stdIo(50460, "LLS1 Temperature", { minLvl: -128, maxLvl: 127, smsToId: 7135, smsTxtId: 8135 }),
  stdIo(50470, "LLS2 Temperature", { minLvl: -128, maxLvl: 127, smsToId: 7136, smsTxtId: 8136 }),
  stdIo(50480, "LLS3 Temperature", { minLvl: -128, maxLvl: 127, smsToId: 7137, smsTxtId: 8137 }),
  stdIo(50490, "LLS4 Temperature", { minLvl: -128, maxLvl: 127, smsToId: 7138, smsTxtId: 8138 }),
  stdIo(50500, "LLS5 Temperature", { minLvl: -128, maxLvl: 127, smsToId: 7139, smsTxtId: 8139 }),
  stdIo(50510, "Eco Score", { avgId: -1, maxLvl: 1, smsToId: 7220, smsTxtId: 8220 }),
  stdIo(50690, "Battery Level %", { defOp: "0", maxLvl: 100, smsToId: 7243, smsTxtId: 8243 }),
  stdIo(50720, "BT Status", { defOp: "5", maxLvl: 4, smsToId: 7250, smsTxtId: 8250 }),
  stdIo(51730, "ISO6709 Coordinates", { highId: -1, lowId: -1, avgId: -1, smsToId: 7376 }),
]

const EXTRA_LTE_IO: TeltonikaParamDef[] = [
  {
    id: 53790,
    name: "LTE Signal Quality (RSSI/RSRP/SINR/RSRQ)",
    category: "io",
    group: "LTE Network Info",
    dataType: "Uint32",
    defaultValue: "0",
    min: 0,
    max: 2147483647,
    inputType: "number",
  },
  {
    id: 53800,
    name: "LTE Band Info",
    category: "io",
    group: "LTE Network Info",
    dataType: "Uint8",
    defaultValue: "0",
    min: 0,
    max: 255,
    inputType: "number",
  },
]

// ==================== 2. OBD II PARAMETERS (Págs. 35–36) ====================
// Tupla: [Nombre, BaseID, SmsTo (0 si no tiene), SmsTxt, tieneLowHigh]
const OBD_ROWS: Array<[string, number, number, number, boolean]> = [
  ["Number Of DTC", 40100, 7038, 8038, true],
  ["Engine Load", 40110, 7039, 8039, true],
  ["Coolant Temperature", 40120, 7040, 8040, true],
  ["Short Fuel Trim", 40130, 7041, 8041, true],
  ["Fuel Pressure", 40140, 7042, 8042, true],
  ["Intake Map", 40150, 7043, 8043, true],
  ["Engine RPM", 40160, 7044, 8044, true],
  ["Vehicle Speed", 40170, 7045, 8045, true],
  ["Timing Advance", 40180, 7046, 8046, true],
  ["Intake Air Temperature", 40190, 7047, 8047, true],
  ["MAF", 40200, 7048, 8048, true],
  ["Throttle Position", 40210, 7049, 8049, true],
  ["Run Time Since Engine Start", 40220, 7050, 8050, true],
  ["Distance Traveled MIL On", 40230, 7051, 8051, true],
  ["Relative Fuel Rail Pressure", 40240, 7052, 8052, true],
  ["Direct Fuel Rail Pressure", 40250, 7053, 8053, true],
  ["Commanded EGR", 40260, 7054, 8054, true],
  ["EGR Error", 40270, 7055, 8055, true],
  ["Fuel Level", 40280, 7056, 8056, true],
  ["Distance Traveled Since Codes Clear", 40290, 7057, 8057, true],
  ["Barometric Pressure", 40300, 7058, 8058, true],
  ["Control Module Voltage", 40310, 7059, 8059, true],
  ["Absolute Load Value", 40320, 7060, 8060, true],
  ["Ambient Air Temperature", 40330, 7061, 8061, true],
  ["Time Run With MIL On", 40340, 7062, 8062, true],
  ["Time Since Trouble Codes Cleared", 40350, 7063, 8063, true],
  ["Fuel Type", 40560, 7633, 8633, true],
  ["Absolute Fuel Rail Pressure", 40360, 7064, 8064, true],
  ["Hybrid Battery Pack Remaining Life", 40370, 7065, 8065, true],
  ["Engine Oil Temperature", 40380, 7066, 8066, true],
  ["Fuel Injection Timing", 40390, 7067, 8067, true],
  ["Fuel Rate", 40400, 7068, 8068, true],
  ["Command Equivalence Ratio", 40460, 7524, 8524, true],
  ["Intake MAP (2 Bytes)", 40470, 7525, 8525, true],
  ["Hybrid Vehicle System Voltage", 40480, 7526, 8526, true],
  ["Hybrid Vehicle System Current", 40490, 7527, 8527, true],
  ["Fault Codes", 40420, 7264, 8264, false],
  ["VIN", 40410, 7241, 8241, false],
  ["OEM Total Mileage", 40430, 7522, 8522, true],
  ["OEM Fuel Level", 40440, 7529, 8529, true],
  ["OEM Remaining Distance", 40520, 7628, 8628, true],
  ["OEM Distance Until Service", 40510, 0, 0, true],
  ["OEM Battery Charge State", 40570, 7634, 8634, true],
  ["OEM Battery Charge Level", 40580, 7635, 8635, true],
  ["OEM Battery State of Health", 40600, 0, 0, true],
]

function buildObdParams(): TeltonikaParamDef[] {
  const out: TeltonikaParamDef[] = []
  for (const [name, base, smsTo, smsTxt, hasLevels] of OBD_ROWS) {
    const grp = `OBD – ${name}`
    out.push(
      {
        id: base,
        name: `OBD ${name} – Priority`,
        category: "obd2",
        group: grp,
        dataType: "Uint8",
        defaultValue: "0",
        inputType: "select",
        options: OPT_SCENARIO_PRIORITY,
      },
      {
        id: base + 1,
        name: `OBD ${name} – Operand`,
        category: "obd2",
        group: grp,
        dataType: "Uint8",
        defaultValue: "3",
        inputType: "select",
        options: OPT_IO_OPERAND,
      }
    )
    if (hasLevels) {
      out.push(
        {
          id: base + 2,
          name: `OBD ${name} – High Level`,
          category: "obd2",
          group: grp,
          dataType: "Uint32",
          defaultValue: "0",
          inputType: "number",
        },
        {
          id: base + 3,
          name: `OBD ${name} – Low Level`,
          category: "obd2",
          group: grp,
          dataType: "Uint32",
          defaultValue: "0",
          inputType: "number",
        }
      )
    }
    out.push({
      id: base + 4,
      name: `OBD ${name} – Event Only`,
      category: "obd2",
      group: grp,
      dataType: "Uint8",
      defaultValue: "0",
      inputType: "select",
      options: OPT_DISABLE_ENABLE,
    })
    if (smsTo > 0) {
      out.push({
        id: smsTo,
        name: `OBD ${name} – Send SMS To`,
        category: "obd2",
        group: grp,
        dataType: "Uint8",
        defaultValue: "0",
        min: 0,
        max: 10,
        inputType: "number",
      })
    }
    if (smsTxt > 0) {
      out.push({
        id: smsTxt,
        name: `OBD ${name} – SMS Text`,
        category: "obd2",
        group: grp,
        dataType: "String",
        defaultValue: name,
        max: 160,
        inputType: "text",
      })
    }
  }
  return out
}

// ==================== 3. LVCAN PARAMETERS (Págs. 37–39) ====================
// Tupla: [Nombre, BaseID, SmsTo, SmsTxt, tieneAvgConst]
const LVCAN_ROWS: Array<[string, number, number, number, boolean]> = [
  ["Vehicle Speed", 45100, 7141, 8141, true],
  ["Acceleration Pedal Position (%)", 45110, 7142, 8142, true],
  ["Fuel Consumed (liters)", 45120, 7143, 8143, true],
  ["Fuel Level (liters)", 45130, 7144, 8144, true],
  ["Engine RPM", 45140, 7145, 8145, true],
  ["Total Mileage", 45150, 7146, 8146, true],
  ["Fuel Level (%)", 45160, 7147, 8147, true],
  ["Door Status", 45170, 7148, 8148, true],
  ["Program Number", 45180, 7149, 8149, true],
  ["Module ID", 45190, 7150, 8150, true],
  ["Engine Worktime", 45200, 7151, 8151, true],
  ["Engine Worktime (counted)", 45210, 7152, 8152, true],
  ["Total Mileage (counted)", 45220, 7153, 8153, true],
  ["Fuel Consumed (counted)", 45230, 7154, 8154, true],
  ["Fuel Rate", 45240, 7155, 8155, true],
  ["AdBlue Level (%)", 45250, 7156, 8156, true],
  ["AdBlue Level (liters)", 45260, 7157, 8157, true],
  ["Engine Load (%)", 45270, 7158, 8158, true],
  ["Engine Temperature", 45280, 7159, 8159, true],
  ["Axle 1 Load", 45290, 7160, 8160, true],
  ["Axle 2 Load", 45300, 7161, 8161, true],
  ["Axle 3 Load", 45310, 7162, 8162, true],
  ["Axle 4 Load", 45320, 7163, 8163, true],
  ["Axle 5 Load", 45330, 7164, 8164, true],
  ["Control State Flags", 45340, 7165, 8165, true],
  ["Agricultural Machinery Flags", 45350, 7166, 8166, true],
  ["Harvesting Time", 45360, 7167, 8167, true],
  ["Area of Harvest", 45370, 7168, 8168, true],
  ["Mowing Efficiency", 45380, 7169, 8169, true],
  ["Grain Mown Volume", 45390, 7170, 8170, true],
  ["Grain Moisture", 45400, 7171, 8171, true],
  ["Harvesting Drum RPM", 45410, 7172, 8172, true],
  ["Gap Under Harvesting Drum", 45420, 7173, 8173, true],
  ["Security State Flags", 45430, 7174, 8174, true],
  ["Tachograph Total Vehicle Distance", 45440, 7175, 8175, true],
  ["Trip Distance", 45450, 7176, 8176, true],
  ["Tachograph Vehicle Speed", 45460, 7177, 8177, true],
  ["Tachograph Driver Card Presence", 45470, 7178, 8178, true],
  ["Driver 1 States", 45480, 7179, 8179, true],
  ["Driver 2 States", 45490, 7180, 8180, true],
  ["Driver 1 Continuous Driving Time", 45500, 7181, 8181, true],
  ["Driver 2 Continuous Driving Time", 45510, 7182, 8182, true],
  ["Driver 1 Cumulative Break Time", 45520, 7183, 8183, true],
  ["Driver 2 Cumulative Break Time", 45530, 7184, 8184, true],
  ["Driver 1 Selected Activity Duration", 45540, 7185, 8185, true],
  ["Driver 2 Selected Activity Duration", 45550, 7186, 8186, true],
  ["Driver 1 Cumulative Driving Time", 45560, 7187, 8187, true],
  ["Driver 2 Cumulative Driving Time", 45570, 7188, 8188, true],
  ["Driver 1 ID High", 45580, 7189, 8189, true],
  ["Driver 1 ID Low", 45590, 7190, 8190, true],
  ["Driver 2 ID High", 45600, 7191, 8191, true],
  ["Driver 2 ID Low", 45610, 7192, 8192, true],
  ["Battery Temperature", 45620, 7193, 8193, true],
  ["Battery Level", 45630, 7194, 8194, true],
  ["DTC Faults", 45640, 7195, 8195, true],
  ["Slope of Arm", 45650, 7196, 8196, true],
  ["Rotation of Arm", 45660, 7197, 8197, true],
  ["Eject of Arm", 45670, 7198, 8198, true],
  ["Horizontal Distance Arm Vehicle", 45680, 7199, 8199, true],
  ["Height Arm Above Ground", 45690, 7200, 8200, true],
  ["Drill RPM", 45700, 7201, 8201, true],
  ["Amount of Spread Salt Square Meter", 45710, 7202, 8202, true],
  ["Battery Voltage", 45720, 7203, 8203, true],
  ["Amount of Spread Fine Grained Salt", 45730, 7204, 8204, true],
  ["Amount of Spread Coarse Grained Salt", 45740, 7205, 8205, true],
  ["Amount of Spread DiMix", 45750, 7206, 8206, true],
  ["Amount of Spread Coarse Grained Calcium", 45760, 7207, 8207, true],
  ["Amount of Spread Calcium Chloride", 45770, 7208, 8208, true],
  ["Amount of Spread Sodium Chloride", 45780, 7209, 8209, true],
  ["Amount of Spread Magnesium Chloride", 45790, 7210, 8210, true],
  ["Amount of Spread Gravel", 45800, 7211, 8211, true],
  ["Amount of Spread Sand", 45810, 7212, 8212, true],
  ["Width Pouring Left", 45820, 7213, 8213, true],
  ["Width Pouring Right", 45830, 7214, 8214, true],
  ["Salt Spreader Working Hours", 45840, 7215, 8215, true],
  ["Distance During Salting", 45850, 7216, 8216, true],
  ["Load Weight", 45860, 7217, 8217, true],
  ["Retarder Load", 45870, 7218, 8218, true],
  ["Cruise Time", 45880, 7219, 8219, true],
  ["CNG Status", 45890, 7236, 8236, true],
  ["CNG Used", 45900, 7237, 8237, true],
  ["CNG Level", 45910, 7238, 8238, true],
  ["Oil Level", 45920, 7239, 8239, true],
  ["Security State Flags P4", 46030, 7443, 8443, false],
  ["Control State Flags P4", 46040, 7444, 8444, false],
  ["Indicator State Flags P4", 46050, 7445, 8445, false],
  ["Agricultural State Flags P4", 46060, 7446, 8446, false],
  ["Utility State Flags P4", 46070, 7447, 8447, false],
  ["LNG Used", 46090, 7574, 8574, false],
  ["LNG Used (counted)", 46100, 7575, 8575, false],
  ["LNG Level (%)", 46110, 7576, 8576, false],
  ["LNG Level (Kg)", 46120, 7577, 8577, false],
]

function buildLvcanParams(): TeltonikaParamDef[] {
  const out: TeltonikaParamDef[] = [
    {
      id: 45000,
      name: "LVCAN Mode",
      category: "lvcan",
      group: "Configuración General CAN",
      dataType: "Uint8",
      defaultValue: "0",
      inputType: "select",
      options: [
        { value: "0", label: "0 – Auto detect" },
        { value: "1", label: "1 – LV-CAN200" },
        { value: "2", label: "2 – ALL-CAN300" },
      ],
    },
    {
      id: 45001,
      name: "LVCAN Send Data With 0 If Ignition Off",
      category: "lvcan",
      group: "Configuración General CAN",
      dataType: "Uint8",
      defaultValue: "0",
      inputType: "select",
      options: OPT_DISABLE_ENABLE,
    },
    {
      id: 45002,
      name: "LVCAN Program Number",
      category: "lvcan",
      group: "Configuración General CAN",
      dataType: "Uint16",
      defaultValue: "0",
      min: 0,
      max: 999,
      inputType: "number",
    },
  ]

  for (const [name, base, smsTo, smsTxt, hasAvg] of LVCAN_ROWS) {
    const grp = `CAN – ${name}`
    out.push(
      {
        id: base,
        name: `CAN ${name} – Priority`,
        category: "lvcan",
        group: grp,
        dataType: "Uint8",
        defaultValue: "0",
        inputType: "select",
        options: OPT_SCENARIO_PRIORITY,
      },
      {
        id: base + 1,
        name: `CAN ${name} – Operand`,
        category: "lvcan",
        group: grp,
        dataType: "Uint8",
        defaultValue: "3",
        inputType: "select",
        options: OPT_IO_OPERAND,
      },
      {
        id: base + 2,
        name: `CAN ${name} – High Level`,
        category: "lvcan",
        group: grp,
        dataType: "Uint32",
        defaultValue: "0",
        inputType: "number",
      },
      {
        id: base + 3,
        name: `CAN ${name} – Low Level`,
        category: "lvcan",
        group: grp,
        dataType: "Uint32",
        defaultValue: "0",
        inputType: "number",
      },
      {
        id: base + 4,
        name: `CAN ${name} – Event Only`,
        category: "lvcan",
        group: grp,
        dataType: "Uint8",
        defaultValue: "0",
        inputType: "select",
        options: OPT_DISABLE_ENABLE,
      }
    )
    if (hasAvg) {
      out.push({
        id: base + 5,
        name: `CAN ${name} – Averaging Constant`,
        category: "lvcan",
        group: grp,
        dataType: "Uint16",
        defaultValue: "10",
        min: 0,
        max: 65535,
        inputType: "number",
      })
    }
    out.push(
      {
        id: smsTo,
        name: `CAN ${name} – Send SMS To`,
        category: "lvcan",
        group: grp,
        dataType: "Uint8",
        defaultValue: "0",
        min: 0,
        max: 10,
        inputType: "number",
      },
      {
        id: smsTxt,
        name: `CAN ${name} – SMS Text`,
        category: "lvcan",
        group: grp,
        dataType: "String",
        defaultValue: `LVC ${name}`,
        max: 160,
        inputType: "text",
      }
    )
  }

  return out
}

// ==================== 4. CAN ADAPTER FLAGS (Págs. 42–47) ====================
// Tupla: [Subgrupo, NombreFlag, BaseID] -> genera BaseID+0..+4
const CAN_FLAG_ROWS: Array<[string, string, number]> = [
  // Security State Flags (SSF)
  ["Security State Flags (SSF)", "SSF Key In Ignition Lock", 46210],
  ["Security State Flags (SSF)", "SSF Handbrake Is Active", 46220],
  ["Security State Flags (SSF)", "SSF Front Left Door Opened", 46230],
  ["Security State Flags (SSF)", "SSF Front Right Door Opened", 46240],
  ["Security State Flags (SSF)", "SSF Rear Left Door Opened", 46250],
  ["Security State Flags (SSF)", "SSF Rear Right Door Opened", 46260],
  ["Security State Flags (SSF)", "SSF Trunk Door Opened", 46270],
  ["Security State Flags (SSF)", "SSF Neutral Gear Is Active", 46280],
  ["Security State Flags (SSF)", "SSF Parking Gear Is Active", 46290],
  ["Security State Flags (SSF)", "SSF Reverse Gear Is Active", 46300],
  ["Security State Flags (SSF)", "SSF Car Is Closed", 46310],
  ["Security State Flags (SSF)", "SSF Ignition", 46620],
  ["Security State Flags (SSF)", "SSF Webasto", 46630],
  ["Security State Flags (SSF)", "SSF Engine Working", 46640],
  ["Security State Flags (SSF)", "SSF Standalone Engine", 46650],
  ["Security State Flags (SSF)", "SSF Ready To Drive", 46660],
  ["Security State Flags (SSF)", "SSF Engine Working On CNG", 46670],
  ["Security State Flags (SSF)", "SSF Work Mode", 46680],
  ["Security State Flags (SSF)", "SSF Operator", 46690],
  ["Security State Flags (SSF)", "SSF Interlock", 46700],
  ["Security State Flags (SSF)", "SSF Engine Lock Active", 46710],
  ["Security State Flags (SSF)", "SSF Request To Lock Engine", 46720],
  ["Security State Flags (SSF)", "SSF Roof Open", 46730],
  ["Security State Flags (SSF)", "SSF Footbrake Is Active", 46740],
  ["Security State Flags (SSF)", "SSF Clutch Pushed", 46750],
  ["Security State Flags (SSF)", "SSF Hazard Warning Lights", 46760],
  ["Security State Flags (SSF)", "SSF Engine Cover Open", 46770],
  ["Security State Flags (SSF)", "SSF Charging Wire Plugged", 46780],
  ["Security State Flags (SSF)", "SSF Battery Charging", 46790],
  ["Security State Flags (SSF)", "SSF Electric Engine State", 46800],
  ["Security State Flags (SSF)", "SSF Car Closed Factory Remote", 46810],
  ["Security State Flags (SSF)", "SSF Factory Alarm Actuated", 46820],
  ["Security State Flags (SSF)", "SSF Factory Alarm Emulated", 46830],
  ["Security State Flags (SSF)", "SSF Signal Close Factory Remote", 46840],
  ["Security State Flags (SSF)", "SSF Signal Open Factory Remote", 46850],
  ["Security State Flags (SSF)", "SSF Rearming Signal", 46860],
  ["Security State Flags (SSF)", "SSF Trunk Door Opened Factory Remote", 46870],
  ["Security State Flags (SSF)", "SSF CAN Module In Sleep", 46880],
  ["Security State Flags (SSF)", "SSF Factory Remote 3x", 46890],
  ["Security State Flags (SSF)", "SSF Factory Armed", 46900],
  ["Security State Flags (SSF)", "SSF Drive Is Active", 46910],
  ["Security State Flags (SSF)", "SSF Engine Working On Dual Fuel", 48450],
  ["Security State Flags (SSF)", "SSF Engine Working On LPG", 48460],
  ["Security State Flags (SSF)", "SSF Front Left Window Open", 48850],
  ["Security State Flags (SSF)", "SSF Front Right Window Open", 48860],
  ["Security State Flags (SSF)", "SSF Rear Left Window Open", 48870],
  ["Security State Flags (SSF)", "SSF Rear Right Window Open", 48880],

  // Control State Flags (CSF)
  ["Control State Flags (CSF)", "CSF Parking Lights", 46920],
  ["Control State Flags (CSF)", "CSF Dipped Headlights", 46930],
  ["Control State Flags (CSF)", "CSF Full Beam Headlights", 46940],
  ["Control State Flags (CSF)", "CSF Rear Fog Lights", 46950],
  ["Control State Flags (CSF)", "CSF Front Fog Lights", 46960],
  ["Control State Flags (CSF)", "CSF Additional Front Lights", 46970],
  ["Control State Flags (CSF)", "CSF Additional Rear Lights", 46980],
  ["Control State Flags (CSF)", "CSF Light Signal", 46990],
  ["Control State Flags (CSF)", "CSF Air Conditioning", 47000],
  ["Control State Flags (CSF)", "CSF Cruise Control", 47010],
  ["Control State Flags (CSF)", "CSF Automatic Retarder", 47020],
  ["Control State Flags (CSF)", "CSF Manual Retarder", 47030],
  ["Control State Flags (CSF)", "CSF Drivers Seatbelt Fastened", 47040],
  ["Control State Flags (CSF)", "CSF Front Passengers Seatbelt Fastened", 47050],
  ["Control State Flags (CSF)", "CSF Rear Left Passengers Seatbelt Fastened", 47060],
  ["Control State Flags (CSF)", "CSF Rear Right Passengers Seatbelt Fastened", 47070],
  ["Control State Flags (CSF)", "CSF Rear Centre Passengers Seatbelt Fastened", 47080],
  ["Control State Flags (CSF)", "CSF Front Passenger Present", 47090],
  ["Control State Flags (CSF)", "CSF PTO", 47100],
  ["Control State Flags (CSF)", "CSF Front Differential Locked", 47110],
  ["Control State Flags (CSF)", "CSF Rear Differential Locked", 47120],
  ["Control State Flags (CSF)", "CSF Central Differential 4HI Locked", 47130],
  ["Control State Flags (CSF)", "CSF Central Differential 4LO Locked", 47140],
  ["Control State Flags (CSF)", "CSF Trailer Axle 1 Lift Active", 47150],
  ["Control State Flags (CSF)", "CSF Trailer Axle 2 Lift Active", 47160],
  ["Control State Flags (CSF)", "CSF Trailer Connected", 48470],
  ["Control State Flags (CSF)", "CSF Start Stop System Inactive", 48480],

  // Indicator Flags (ISF)
  ["Indicator Flags (ISF)", "ISF Check Engine Indicator", 47170],
  ["Indicator Flags (ISF)", "ISF ABS Indicator", 47180],
  ["Indicator Flags (ISF)", "ISF ESP Indicator", 47190],
  ["Indicator Flags (ISF)", "ISF ESP Turned Off", 47200],
  ["Indicator Flags (ISF)", "ISF STOP Indicator", 47210],
  ["Indicator Flags (ISF)", "ISF Oil Level Indicator", 47220],
  ["Indicator Flags (ISF)", "ISF Coolant Liquid Level", 47230],
  ["Indicator Flags (ISF)", "ISF Battery Not Charging Indicator", 47240],
  ["Indicator Flags (ISF)", "ISF Handbrake System Indicator", 47250],
  ["Indicator Flags (ISF)", "ISF AIRBAG Indicator", 47260],
  ["Indicator Flags (ISF)", "ISF EPS Indicator", 47270],
  ["Indicator Flags (ISF)", "ISF Warning Indicator", 47280],
  ["Indicator Flags (ISF)", "ISF Lights Failure Indicator", 47290],
  ["Indicator Flags (ISF)", "ISF Low Tire Pressure", 47300],
  ["Indicator Flags (ISF)", "ISF Wear Of Brake Pads Indicator", 47310],
  ["Indicator Flags (ISF)", "ISF Low Fuel Level Indicator", 47320],
  ["Indicator Flags (ISF)", "ISF Maintenance Required Indicator", 47330],
  ["Indicator Flags (ISF)", "ISF Glow Plug Indicator", 47340],
  ["Indicator Flags (ISF)", "ISF FAP Indicator", 47350],
  ["Indicator Flags (ISF)", "ISF EPC Indicator", 47360],
  ["Indicator Flags (ISF)", "ISF Clogged Engine Oil Filter Indicator", 47370],
  ["Indicator Flags (ISF)", "ISF Low Engine Oil Pressure Indicator", 47380],
  ["Indicator Flags (ISF)", "ISF Too High Engine Oil Temperature Indicator", 47390],
  ["Indicator Flags (ISF)", "ISF Low Coolant Level Indicator", 47400],
  ["Indicator Flags (ISF)", "ISF Clogged Hydraulic System Oil Filter Indicator", 47410],
  ["Indicator Flags (ISF)", "ISF Hydraulic System Low Pressure Indicator", 47420],
  ["Indicator Flags (ISF)", "ISF Hydraulic Oil Low Level Indicator", 47430],
  ["Indicator Flags (ISF)", "ISF Hydraulic System High Temperature Indicator", 47440],
  ["Indicator Flags (ISF)", "ISF Oil Overflow In Hydraulic Chamber Indicator", 47450],
  ["Indicator Flags (ISF)", "ISF Clogged Air Filter Indicator", 47460],
  ["Indicator Flags (ISF)", "ISF Clogged Fuel Filter Indicator", 47470],
  ["Indicator Flags (ISF)", "ISF Water in Fuel Indicator", 47480],
  ["Indicator Flags (ISF)", "ISF Clogged Brake System Filter Indicator", 47490],
  ["Indicator Flags (ISF)", "ISF Low Washer Fluid Level Indicator", 47500],
  ["Indicator Flags (ISF)", "ISF Low AdBlue Level Indicator", 47510],
  ["Indicator Flags (ISF)", "ISF Low Trailer Tyre Pressure Indicator", 47520],
  ["Indicator Flags (ISF)", "ISF Wear Of Trailer Brake Lining Indicator", 47530],
  ["Indicator Flags (ISF)", "ISF High Trailer Brake Temperature Indicator", 47540],
  ["Indicator Flags (ISF)", "ISF Incorrect Trailer Pneumatic Supply Indicator", 47550],
  ["Indicator Flags (ISF)", "ISF Low CNG Level Indicator", 47560],

  // Agricultural Flags (ASF)
  ["Agricultural Flags (ASF)", "ASF Right Joystick Moved Right Active", 47570],
  ["Agricultural Flags (ASF)", "ASF Right Joystick Moved Left Active", 47580],
  ["Agricultural Flags (ASF)", "ASF Right Joystick Moved Forward Active", 47590],
  ["Agricultural Flags (ASF)", "ASF Right Joystick Moved Back Active", 47600],
  ["Agricultural Flags (ASF)", "ASF Left Joystick Moved Right Active", 47610],
  ["Agricultural Flags (ASF)", "ASF Left Joystick Moved Left Active", 47620],
  ["Agricultural Flags (ASF)", "ASF Left Joystick Moved Forward Active", 47630],
  ["Agricultural Flags (ASF)", "ASF Left Joystick Moved Back Active", 47640],
  ["Agricultural Flags (ASF)", "ASF First Rear Hydraulic", 47650],
  ["Agricultural Flags (ASF)", "ASF Second Rear Hydraulic", 47660],
  ["Agricultural Flags (ASF)", "ASF Third Rear Hydraulic", 47670],
  ["Agricultural Flags (ASF)", "ASF Fourth Rear Hydraulic", 47680],
  ["Agricultural Flags (ASF)", "ASF First Front Hydraulic", 47690],
  ["Agricultural Flags (ASF)", "ASF Second Front Hydraulic", 47700],
  ["Agricultural Flags (ASF)", "ASF Third Front Hydraulic", 47710],
  ["Agricultural Flags (ASF)", "ASF Fourth Front Hydraulic", 47720],
  ["Agricultural Flags (ASF)", "ASF Front Three-point Hitch", 47730],
  ["Agricultural Flags (ASF)", "ASF Rear Three-point Hitch", 47740],
  ["Agricultural Flags (ASF)", "ASF Front Power Take-off", 47750],
  ["Agricultural Flags (ASF)", "ASF Rear Power Take-off", 47760],
  ["Agricultural Flags (ASF)", "ASF Mowing Active", 47770],
  ["Agricultural Flags (ASF)", "ASF Threshing Active", 47780],
  ["Agricultural Flags (ASF)", "ASF Grain Release From Hopper", 47790],
  ["Agricultural Flags (ASF)", "ASF Grain Tank Is 100% Full", 47800],
  ["Agricultural Flags (ASF)", "ASF Grain Tank Is 70% Full", 47810],
  ["Agricultural Flags (ASF)", "ASF Grain Tank Is Opened", 47820],
  ["Agricultural Flags (ASF)", "ASF Unloader Drive", 47830],
  ["Agricultural Flags (ASF)", "ASF Cleaning Fan Control Turned Off", 47840],
  ["Agricultural Flags (ASF)", "ASF Threshing Drum Control Turned Off", 47850],
  ["Agricultural Flags (ASF)", "ASF Straw Walker Is Clogged", 47860],
  ["Agricultural Flags (ASF)", "ASF Excessive Clearance Under Threshing Drum", 47870],
  ["Agricultural Flags (ASF)", "ASF Low Temp Drive System Hydraulics (<5°C)", 47880],
  ["Agricultural Flags (ASF)", "ASF High Temp Drive System Hydraulics (>86°C)", 47890],
  ["Agricultural Flags (ASF)", "ASF Ear Auger Speed Below Norm", 47900],
  ["Agricultural Flags (ASF)", "ASF Grain Auger Speed Below Norm", 47910],
  ["Agricultural Flags (ASF)", "ASF Straw Chopper Speed Below Norm", 47920],
  ["Agricultural Flags (ASF)", "ASF Straw Shaker Speed Below Norm", 47930],
  ["Agricultural Flags (ASF)", "ASF Feeder Speed Below Norm", 47940],
  ["Agricultural Flags (ASF)", "ASF Straw Chopper Switched On", 47950],
  ["Agricultural Flags (ASF)", "ASF Corn Header Connected", 47960],
  ["Agricultural Flags (ASF)", "ASF Grain Header Connected", 47970],
  ["Agricultural Flags (ASF)", "ASF Feeder Reverse Switched On", 47980],
  ["Agricultural Flags (ASF)", "ASF Hydraulic Pump Pressure Filter Clogged", 47990],
  ["Agricultural Flags (ASF)", "ASF Adapter Pressure Filter", 48490],
  ["Agricultural Flags (ASF)", "ASF Service 2 Required Indicator", 48500],
  ["Agricultural Flags (ASF)", "ASF Drain Filter Clogged Indicator", 48510],
  ["Agricultural Flags (ASF)", "ASF Section 1 Spraying", 48520],
  ["Agricultural Flags (ASF)", "ASF Section 2 Spraying", 48530],
  ["Agricultural Flags (ASF)", "ASF Section 3 Spraying", 48540],
  ["Agricultural Flags (ASF)", "ASF Section 4 Spraying", 48550],
  ["Agricultural Flags (ASF)", "ASF Section 5 Spraying", 48560],
  ["Agricultural Flags (ASF)", "ASF Section 6 Spraying", 48570],
  ["Agricultural Flags (ASF)", "ASF Section 7 Spraying", 48580],
  ["Agricultural Flags (ASF)", "ASF Section 8 Spraying", 48590],
  ["Agricultural Flags (ASF)", "ASF Section 9 Spraying", 48600],

  // Utility Flags (USF)
  ["Utility Flags (USF)", "USF Spreading", 48000],
  ["Utility Flags (USF)", "USF Pouring Chemicals", 48010],
  ["Utility Flags (USF)", "USF Conveyor Belt", 48020],
  ["Utility Flags (USF)", "USF Salt Spreaders Drive Wheel", 48030],
  ["Utility Flags (USF)", "USF Brushes", 48040],
  ["Utility Flags (USF)", "USF Vacuum Cleaner", 48050],
  ["Utility Flags (USF)", "USF Water Supply", 48060],
  ["Utility Flags (USF)", "USF High Pressure Washer", 48070],
  ["Utility Flags (USF)", "USF Liquid Pump", 48080],
  ["Utility Flags (USF)", "USF Unloading From The Hopper", 48090],
  ["Utility Flags (USF)", "USF Low Salt Level In Container Indicator", 48100],
  ["Utility Flags (USF)", "USF Low Water Level In Container Indicator", 48110],
  ["Utility Flags (USF)", "USF Chemicals", 48120],
  ["Utility Flags (USF)", "USF Compressor", 48130],
  ["Utility Flags (USF)", "USF Water Valve Is Opened", 48140],
  ["Utility Flags (USF)", "USF Cabin Moved Up Status Active", 48150],
  ["Utility Flags (USF)", "USF Cabin Moved Down Status Active", 48160],
  ["Utility Flags (USF)", "USF Hydraulics Work Not Permitted", 48610],

  // Cistern Flags (CiSF) - Sections 1..8
  ...[1, 2, 3, 4, 5, 6, 7, 8].flatMap((sec): Array<[string, string, number]> => {
    const base = 48170 + (sec - 1) * 30
    return [
      ["Cistern Flags (CiSF)", `CiSF Section ${sec} Presence Of Fluid In Downpipe`, base],
      ["Cistern Flags (CiSF)", `CiSF Section ${sec} Filled`, base + 10],
      ["Cistern Flags (CiSF)", `CiSF Section ${sec} Overfilled`, base + 20],
    ]
  }),

  // ADAS Flags (AF)
  ["ADAS Flags (AF)", "AF Speed Limit Sign", 48800],
  ["ADAS Flags (AF)", "AF End Of Speed Limit Sign", 48810],
  ["ADAS Flags (AF)", "AF Speed Exceeded", 48820],
  ["ADAS Flags (AF)", "AF Time Speed Limit Sign", 48830],
  ["ADAS Flags (AF)", "AF Weather Speed Limit Sign", 48840],
]

function buildCanFlagParams(): TeltonikaParamDef[] {
  const out: TeltonikaParamDef[] = []
  for (const [subGroup, name, base] of CAN_FLAG_ROWS) {
    out.push(
      {
        id: base,
        name: `${name} – Priority`,
        category: "can_flags",
        group: subGroup,
        dataType: "Uint8",
        defaultValue: "0",
        inputType: "select",
        options: OPT_SCENARIO_PRIORITY,
      },
      {
        id: base + 1,
        name: `${name} – Operand`,
        category: "can_flags",
        group: subGroup,
        dataType: "Uint8",
        defaultValue: "3",
        inputType: "select",
        options: OPT_IO_OPERAND,
      },
      {
        id: base + 2,
        name: `${name} – High Level`,
        category: "can_flags",
        group: subGroup,
        dataType: "Int32",
        defaultValue: "0",
        min: 0,
        max: 2147483647,
        inputType: "number",
      },
      {
        id: base + 3,
        name: `${name} – Low Level`,
        category: "can_flags",
        group: subGroup,
        dataType: "Int32",
        defaultValue: "0",
        min: 0,
        max: 2147483647,
        inputType: "number",
      },
      {
        id: base + 4,
        name: `${name} – Event Only`,
        category: "can_flags",
        group: subGroup,
        dataType: "Uint8",
        defaultValue: "0",
        inputType: "select",
        options: OPT_DISABLE_ENABLE,
      }
    )
  }
  return out
}

export const IO_AND_CAN_PARAMETERS: TeltonikaParamDef[] = [
  ...IO_SEEDS.flatMap(expandIoGroup),
  ...EXTRA_LTE_IO,
  ...buildObdParams(),
  ...buildLvcanParams(),
  ...buildCanFlagParams(),
]
