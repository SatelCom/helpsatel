// Catálogo exhaustivo FMC130 - Parte 1: System, GPRS, Data Acquisition, SMS/Call,
// GSM Operators, Features, Accelerometer, Geofences (Auto + 50 Manual), Trip/Odometer/Schedule/Fuel,
// Bluetooth/BLE/Beacons, RS232/RS485 e iButton List (Págs. 2–25 y 40–41 del PDF oficial)

export type TeltonikaCategoryId =
  | "system"
  | "gprs"
  | "data_acquisition"
  | "sms_call"
  | "gsm_operators"
  | "features"
  | "accelerometer"
  | "auto_geofence"
  | "manual_geofence"
  | "trip_odometer"
  | "gps_fuel"
  | "bluetooth"
  | "beacons"
  | "ibutton_list"
  | "rs232_rs485"
  | "io"
  | "obd2"
  | "lvcan"
  | "can_flags"

export interface ParamOption {
  value: string
  label: string
}

export interface TeltonikaParamDef {
  id: number
  name: string
  category: TeltonikaCategoryId
  group: string
  dataType: string
  defaultValue: string
  min?: number
  max?: number
  unit?: string
  inputType: "number" | "text" | "select"
  options?: ParamOption[]
}

export interface TeltonikaRangeDef {
  startId: number
  endId: number
  name: string
  category: TeltonikaCategoryId
  group: string
  dataType: string
  defaultValue: string
  placeholder: string
  description: string
}

export const TELTONIKA_CATEGORIES: Array<{
  id: TeltonikaCategoryId
  label: string
  pages: string
}> = [
  { id: "system", label: "System", pages: "Págs. 2–5" },
  { id: "gprs", label: "GPRS", pages: "Págs. 5–6" },
  { id: "data_acquisition", label: "Data Acquisition", pages: "Págs. 7–9, 25" },
  { id: "sms_call", label: "SMS / Call Settings", pages: "Págs. 6–7" },
  { id: "gsm_operators", label: "GSM Operators", pages: "Pág. 7" },
  { id: "features", label: "Features", pages: "Págs. 9–12" },
  { id: "accelerometer", label: "Accelerometer Features", pages: "Págs. 19–21" },
  { id: "auto_geofence", label: "Auto Geofence", pages: "Pág. 16" },
  { id: "manual_geofence", label: "Manual Geofence (1–50)", pages: "Págs. 16–19" },
  { id: "trip_odometer", label: "Trip / Odometer & Horario", pages: "Págs. 12–15" },
  { id: "gps_fuel", label: "GPS Fuel Counter", pages: "Pág. 19" },
  { id: "bluetooth", label: "Bluetooth & BLE 4.0", pages: "Págs. 22–24" },
  { id: "beacons", label: "Beacon List & Capture", pages: "Págs. 24–25" },
  { id: "ibutton_list", label: "iButton List (30000+)", pages: "Pág. 25" },
  { id: "rs232_rs485", label: "RS232 / RS485", pages: "Págs. 40–41" },
  { id: "io", label: "I/O Parameters", pages: "Págs. 26–34" },
  { id: "obd2", label: "OBD II (Bluetooth)", pages: "Págs. 35–36" },
  { id: "lvcan", label: "LVCAN", pages: "Págs. 37–39" },
  { id: "can_flags", label: "CAN Adapter Flags", pages: "Págs. 42–47" },
]

export const OPT_DISABLE_ENABLE: ParamOption[] = [
  { value: "0", label: "0 – Disable" },
  { value: "1", label: "1 – Enable" },
]

export const OPT_SCENARIO_PRIORITY: ParamOption[] = [
  { value: "0", label: "0 – Disable" },
  { value: "1", label: "1 – Low priority" },
  { value: "2", label: "2 – High priority" },
  { value: "3", label: "3 – Panic priority" },
]

export const OPT_IO_OPERAND: ParamOption[] = [
  { value: "0", label: "0 – On Exit" },
  { value: "1", label: "1 – On Entrance" },
  { value: "2", label: "2 – On Both" },
  { value: "3", label: "3 – Monitoring" },
  { value: "4", label: "4 – On Hysteresis" },
  { value: "5", label: "5 – On Change" },
  { value: "6", label: "6 – On Delta Change" },
]

export const OPT_DOUT_SELECT: ParamOption[] = [
  { value: "0", label: "0 – None / Disable" },
  { value: "1", label: "1 – DOUT 1" },
  { value: "2", label: "2 – DOUT 2" },
]

const OPT_BAUDRATE: ParamOption[] = [
  { value: "0", label: "0 – Default" },
  { value: "1", label: "1 – 1200" },
  { value: "2", label: "2 – 2400" },
  { value: "3", label: "3 – 9600" },
  { value: "4", label: "4 – 14400" },
  { value: "5", label: "5 – 19200" },
  { value: "6", label: "6 – 38400" },
  { value: "7", label: "7 – 57600" },
  { value: "8", label: "8 – 115200" },
]

const OPT_MONTHS: ParamOption[] = [
  { value: "1", label: "1 – January" },
  { value: "2", label: "2 – February" },
  { value: "3", label: "3 – March" },
  { value: "4", label: "4 – April" },
  { value: "5", label: "5 – May" },
  { value: "6", label: "6 – June" },
  { value: "7", label: "7 – July" },
  { value: "8", label: "8 – August" },
  { value: "9", label: "9 – September" },
  { value: "10", label: "10 – October" },
  { value: "11", label: "11 – November" },
  { value: "12", label: "12 – December" },
]

const OPT_DAYS: ParamOption[] = [
  { value: "0", label: "0 – Monday" },
  { value: "1", label: "1 – Tuesday" },
  { value: "2", label: "2 – Wednesday" },
  { value: "3", label: "3 – Thursday" },
  { value: "4", label: "4 – Friday" },
  { value: "5", label: "5 – Saturday" },
  { value: "6", label: "6 – Sunday" },
]

const OPT_WEEKS: ParamOption[] = [
  { value: "0", label: "0 – First" },
  { value: "1", label: "1 – Second" },
  { value: "2", label: "2 – Third" },
  { value: "3", label: "3 – Fourth" },
  { value: "4", label: "4 – Fifth/Last" },
]

function pNum(
  id: number,
  name: string,
  category: TeltonikaCategoryId,
  group: string,
  defaultValue: string,
  min?: number,
  max?: number,
  unit?: string,
  dataType = "Uint16"
): TeltonikaParamDef {
  return {
    id,
    name,
    category,
    group,
    dataType,
    defaultValue,
    min,
    max,
    unit,
    inputType: "number",
  }
}

function pTxt(
  id: number,
  name: string,
  category: TeltonikaCategoryId,
  group: string,
  defaultValue = "",
  max?: number,
  dataType = "String"
): TeltonikaParamDef {
  return {
    id,
    name,
    category,
    group,
    dataType,
    defaultValue,
    max,
    inputType: "text",
  }
}

function pSel(
  id: number,
  name: string,
  category: TeltonikaCategoryId,
  group: string,
  defaultValue: string,
  options: ParamOption[],
  dataType = "Uint8"
): TeltonikaParamDef {
  return {
    id,
    name,
    category,
    group,
    dataType,
    defaultValue,
    inputType: "select",
    options,
  }
}

// Generador de las 50 Zonas de Geocercas Manuales (Págs. 16–19)
function buildManualGeofenceParams(): TeltonikaParamDef[] {
  const list: TeltonikaParamDef[] = []
  for (let z = 1; z <= 50; z++) {
    const base = 20100 + (z - 1) * 20
    const smsToId = z <= 5 ? 7024 + z : 7065 + z // Zonas 1-5: 7025..7029 | Zonas 6-50: 7071..7115
    const smsTxtId = z <= 5 ? 8024 + z : 8065 + z // Zonas 1-5: 8025..8029 | Zonas 6-50: 8071..8115
    const grp = `Zona ${z}`

    list.push(
      pSel(base + 0, `Z${z} Priority`, "manual_geofence", grp, "0", OPT_SCENARIO_PRIORITY),
      pSel(base + 1, `Z${z} Event Generating`, "manual_geofence", grp, "0", [
        { value: "0", label: "0 – No event" },
        { value: "1", label: "1 – On exiting zone" },
        { value: "2", label: "2 – On entering zone" },
        { value: "3", label: "3 – On both" },
      ]),
      pSel(base + 2, `Z${z} Eventual Records`, "manual_geofence", grp, "1", OPT_DISABLE_ENABLE),
      pNum(base + 3, `Z${z} Frame Border`, "manual_geofence", grp, "1", 0, 1000000, "m", "Uint32"),
      pSel(base + 4, `Z${z} Shape Type`, "manual_geofence", grp, "0", [
        { value: "0", label: "0 – Circle" },
        { value: "1", label: "1 – Rectangle" },
      ]),
      pNum(base + 5, `Z${z} Radius`, "manual_geofence", grp, "5", 0, 1000000, "m", "Uint32"),
      pNum(base + 6, `Z${z} X1 (Lon 1)`, "manual_geofence", grp, "0", -180, 180, "°", "Double"),
      pNum(base + 7, `Z${z} Y1 (Lat 1)`, "manual_geofence", grp, "0", -90, 90, "°", "Double"),
      pNum(base + 8, `Z${z} X2 (Lon 2)`, "manual_geofence", grp, "0", -180, 180, "°", "Double"),
      pNum(base + 9, `Z${z} Y2 (Lat 2)`, "manual_geofence", grp, "0", -90, 90, "°", "Double"),
      pSel(base + 10, `Z${z} Overspeeding`, "manual_geofence", grp, "0", OPT_DISABLE_ENABLE),
      pNum(base + 11, `Z${z} Max Allowed Speed`, "manual_geofence", grp, "90", 0, 1000, "km/h", "Uint16"),
      pNum(smsToId, `Z${z} Send SMS To`, "manual_geofence", grp, "0", 0, 10, undefined, "Uint8"),
      pTxt(smsTxtId, `Z${z} SMS Text`, "manual_geofence", grp, `Geozone Zone ${z}`, 160)
    )
  }
  return list
}

// Generador de Beacon Capture Configuration #1–#10 (Pág. 25: 1701–1798)
function buildBeaconCaptureParams(): TeltonikaParamDef[] {
  const list: TeltonikaParamDef[] = []
  for (let b = 0; b < 10; b++) {
    const base = 1700 + b * 10
    const grp = `Beacon Capture #${b + 1}`
    list.push(
      pNum(base + 1, `BC${b + 1} Manufacturer ID`, "beacons", grp, "0"),
      pNum(base + 2, `BC${b + 1} Manufacturer ID Offset`, "beacons", grp, "0"),
      pNum(base + 3, `BC${b + 1} Manufacturer ID Size`, "beacons", grp, "0"),
      pNum(base + 4, `BC${b + 1} Beacon ID Offset`, "beacons", grp, "0"),
      pNum(base + 5, `BC${b + 1} Beacon ID Size`, "beacons", grp, "0"),
      pNum(base + 6, `BC${b + 1} Additional Data Offset`, "beacons", grp, "0"),
      pNum(base + 7, `BC${b + 1} Additional Data Size`, "beacons", grp, "0"),
      pNum(base + 8, `BC${b + 1} Beacon ID Source`, "beacons", grp, "0")
    )
  }
  return list
}

// Generador Weekly Schedule Lun-Dom (Pág. 15: 11818–11838)
function buildWeeklyScheduleParams(): TeltonikaParamDef[] {
  const days = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
  ]
  const list: TeltonikaParamDef[] = []
  days.forEach((day, idx) => {
    const base = 11818 + idx * 3
    list.push(
      pSel(base, `Weekly ${day} Status`, "trip_odometer", "Weekly Schedule", "1", OPT_DISABLE_ENABLE),
      pNum(base + 1, `Weekly ${day} Start Time`, "trip_odometer", "Weekly Schedule", "0", 0, 1140, "min"),
      pNum(base + 2, `Weekly ${day} End Time`, "trip_odometer", "Weekly Schedule", "0", 0, 1140, "min")
    )
  })
  return list
}

export const CORE_PARAMETERS: TeltonikaParamDef[] = [
  // ==================== SYSTEM PARAMETERS (Págs. 2–5) ====================
  pSel(138, "Movement Source", "system", "General & GNSS", "2", [
    { value: "1", label: "1 – Ignition" },
    { value: "2", label: "2 – Accelerometer" },
    { value: "4", label: "4 – GNSS" },
    { value: "8", label: "8 – CAN Speed" },
  ]),
  pSel(133, "Speed Source", "system", "General & GNSS", "0", [
    { value: "0", label: "0 – GNSS" },
    { value: "1", label: "1 – OBD / CAN" },
  ]),
  pSel(106, "Static Navigation", "system", "General & GNSS", "1", OPT_DISABLE_ENABLE),
  pSel(112, "Static Navigation Source", "system", "General & GNSS", "1", [
    { value: "1", label: "1 – Movement" },
    { value: "2", label: "2 – Ignition" },
    { value: "3", label: "3 – Movement + Ignition" },
  ]),
  pSel(107, "Send/Save Records Without TS", "system", "General & GNSS", "2", [
    { value: "0", label: "0 – After Position Fix" },
    { value: "1", label: "1 – Always" },
    { value: "2", label: "2 – After Time Sync" },
  ]),
  pSel(108, "LED Indication", "system", "General & GNSS", "1", OPT_DISABLE_ENABLE),
  pSel(109, "GNSS Source", "system", "General & GNSS", "10", [
    { value: "0", label: "0 – Undefined" },
    { value: "1", label: "1 – Beidou only" },
    { value: "2", label: "2 – Glonass only" },
    { value: "3", label: "3 – Glonass and Beidou not allowed" },
    { value: "4", label: "4 – Galileo only" },
    { value: "5", label: "5 – Galileo and Beidou" },
    { value: "6", label: "6 – Galileo and Glonass" },
    { value: "7", label: "7 – Galileo, Glonass and Beidou not allowed" },
    { value: "8", label: "8 – GPS only" },
    { value: "9", label: "9 – GPS and Beidou" },
    { value: "10", label: "10 – GPS and Glonass" },
    { value: "11", label: "11 – GPS, Glonass and Beidou not allowed" },
    { value: "12", label: "12 – GPS and Galileo" },
    { value: "13", label: "13 – GPS, Galileo and Beidou" },
    { value: "14", label: "14 – GPS, Galileo and Glonass" },
    { value: "15", label: "15 – GPS, Galileo, Glonass and Beidou" },
  ]),
  pSel(110, "Battery Charge Mode", "system", "General & GNSS", "0", [
    { value: "0", label: "0 – On need" },
    { value: "1", label: "1 – After ignition on" },
    { value: "2", label: "2 – Always" },
  ]),
  pSel(111, "Analog Input Value Range", "system", "General & GNSS", "1", [
    { value: "0", label: "0 – Range 10V" },
    { value: "1", label: "1 – Range 30V" },
  ]),
  pSel(113, "Data Protocol", "system", "General & GNSS", "1", [
    { value: "0", label: "0 – Codec 8" },
    { value: "1", label: "1 – Codec 8 Extended" },
    { value: "2", label: "2 – Codec JSON" },
  ]),
  pSel(135, "Input Mode", "system", "General & GNSS", "0", [
    { value: "0", label: "0 – DIN2/AIN1" },
    { value: "1", label: "1 – Ground Sense" },
  ]),
  pSel(145, "Advance Pulse Counters", "system", "General & GNSS", "0", [
    { value: "0", label: "0 – Disable" },
    { value: "1", label: "1 – DIN2" },
    { value: "2", label: "2 – Enable" },
  ]),

  // Sleep & Ignition (Pág. 3)
  pSel(102, "Sleep Settings", "system", "Sleep & Ignición", "2", [
    { value: "0", label: "0 – Disable" },
    { value: "1", label: "1 – GPS sleep" },
    { value: "2", label: "2 – Deep sleep" },
    { value: "3", label: "3 – Online Deep sleep" },
    { value: "4", label: "4 – Ultra Deep sleep" },
    { value: "6", label: "6 – Power Off sleep (FMB965)" },
  ]),
  pNum(103, "Sleep Timeout", "system", "Sleep & Ignición", "1", 1, 3000, "min"),
  pSel(233, "1-Wire Enabled in DS and ODS", "system", "Sleep & Ignición", "0", OPT_DISABLE_ENABLE),
  pNum(60110, "Periodic Wakeup", "system", "Sleep & Ignición", "360", 0, 3000, "min"),
  pSel(60111, "Bluetooth On While In Sleep", "system", "Sleep & Ignición", "1", OPT_DISABLE_ENABLE),
  pSel(101, "Ignition Settings", "system", "Sleep & Ignición", "4", [
    { value: "1", label: "1 – DIN 1" },
    { value: "2", label: "2 – Accelerometer" },
    { value: "3", label: "3 – Digital Input or Accelerometer" },
    { value: "4", label: "4 – Power Voltage" },
    { value: "5", label: "5 – Digital Input or Power Voltage" },
    { value: "6", label: "6 – Accelerometer or Power Voltage" },
    { value: "7", label: "7 – DIN, Accelerometer or Power Voltage" },
    { value: "8", label: "8 – Engine RPM" },
    { value: "9", label: "9 – Digital Input or Engine RPM" },
    { value: "10", label: "10 – Accelerometer or Engine RPM" },
    { value: "11", label: "11 – DIN, Accelerometer or Engine RPM" },
    { value: "12", label: "12 – Power Voltage or Engine RPM" },
    { value: "13", label: "13 – DIN, Power Voltage or Engine RPM" },
    { value: "14", label: "14 – Accel, Power Voltage or Engine RPM" },
  ]),
  pNum(104, "High Voltage", "system", "Sleep & Ignición", "30000", 0, 30000, "mV"),
  pNum(105, "Low Voltage", "system", "Sleep & Ignición", "13200", 0, 29999, "mV"),
  pNum(19001, "Movement Start Delay", "system", "Sleep & Ignición", "2", 1, 60, "s"),
  pNum(19002, "Movement Stop Delay", "system", "Sleep & Ignición", "60", 5, 300, "s"),

  // NTP, Accel Calib, AGPS, Cloud/MQTT, Low Power (Págs. 4–5)
  pNum(901, "NTP Resync", "system", "NTP, AGPS & Cloud", "0", 0, 24, "h", "Uint8"),
  pTxt(902, "NTP Server 1", "system", "NTP, AGPS & Cloud", "pool.ntp.org", 55),
  pTxt(903, "NTP Server 2", "system", "NTP, AGPS & Cloud", "time.nist.gov", 55),
  pSel(169, "Accelerometer Auto Calibration", "system", "NTP, AGPS & Cloud", "1", OPT_DISABLE_ENABLE),
  pSel(170, "Gravity Filter", "system", "NTP, AGPS & Cloud", "1", OPT_DISABLE_ENABLE),
  pSel(234, "Allow AGPS in Home Network", "system", "NTP, AGPS & Cloud", "0", OPT_DISABLE_ENABLE),
  pSel(235, "Allow AGPS in Roaming Network", "system", "NTP, AGPS & Cloud", "0", OPT_DISABLE_ENABLE),
  pSel(236, "Allow AGPS in Unknown Network", "system", "NTP, AGPS & Cloud", "0", OPT_DISABLE_ENABLE),
  pSel(260, "AGPS File Duration", "system", "NTP, AGPS & Cloud", "1", [
    { value: "0", label: "0 – 3 days" },
    { value: "1", label: "1 – 6 hours" },
  ]),
  pTxt(2015, "MQTT Device ID", "system", "NTP, AGPS & Cloud", "", 25),
  pTxt(2027, "Primary SAS Key", "system", "NTP, AGPS & Cloud", "", 64),
  pTxt(2028, "Secondary SAS Key", "system", "NTP, AGPS & Cloud", "", 64),
  pTxt(2029, "SAS Policy Name", "system", "NTP, AGPS & Cloud", "", 32),
  pSel(2035, "MQTT Client Type", "system", "NTP, AGPS & Cloud", "0", [
    { value: "0", label: "0 – AWS IoT Shadow" },
    { value: "1", label: "1 – AWS IoT Custom" },
    { value: "2", label: "2 – Azure IoT" },
  ]),
  pTxt(67100, "MQTT Data Topic", "system", "NTP, AGPS & Cloud", "", 64),
  pTxt(67101, "MQTT Commands Topic", "system", "NTP, AGPS & Cloud", "", 64),
  pSel(19500, "Low Power Mode", "system", "Low Power Mode", "0", OPT_DISABLE_ENABLE),
  pNum(19501, "LPM Min Period", "system", "Low Power Mode", "3600", 120, 2592000, "s"),
  pNum(19502, "LPM GPS Search Period", "system", "Low Power Mode", "60", 30, 3600, "s"),
  pNum(19503, "LPM GPS Accuracy (HDOP)", "system", "Low Power Mode", "1.3", 0.1, 5),
  pNum(19504, "LPM GPS Satellites Quantity", "system", "Low Power Mode", "0", 0, 20),
  pNum(19505, "LPM Hold GPS Fix Timeout", "system", "Low Power Mode", "0", 0, 255, "s"),

  // ==================== GPRS PARAMETERS (Págs. 5–6) ====================
  pNum(1000, "Open Link Timeout", "gprs", "Conexión Red", "300", 30, 259200, "s", "Uint32"),
  pNum(1001, "Response Timeout", "gprs", "Conexión Red", "30", 5, 300, "s"),
  pSel(1002, "Sort By", "gprs", "Conexión Red", "0", [
    { value: "0", label: "0 – Newest" },
    { value: "1", label: "1 – Oldest" },
  ]),
  pNum(1003, "Network Ping Timeout", "gprs", "Conexión Red", "0", 0, 300, "s"),
  pSel(1004, "ACK Type", "gprs", "Conexión Red", "1", [
    { value: "0", label: "0 – TCP/IP" },
    { value: "1", label: "1 – AVL" },
  ]),
  pSel(2000, "GPRS Context", "gprs", "APN", "1", OPT_DISABLE_ENABLE),
  pTxt(2001, "APN", "gprs", "APN", "", 32),
  pTxt(2002, "APN Username", "gprs", "APN", "", 32),
  pTxt(2003, "APN Password", "gprs", "APN", "", 32),
  pSel(2038, "Limit Connection Errors", "gprs", "APN", "1", OPT_DISABLE_ENABLE),
  pSel(2016, "GPRS Authentication", "gprs", "APN", "1", [
    { value: "0", label: "0 – PAP" },
    { value: "1", label: "1 – CHAP" },
  ]),
  pSel(2025, "Auto APN Search", "gprs", "APN", "1", OPT_DISABLE_ENABLE),
  pTxt(2004, "Server Domain / IP", "gprs", "Servidor Principal", "", 55),
  pNum(2005, "Server Port", "gprs", "Servidor Principal", "0", 0, 65535),
  pSel(2006, "Protocol", "gprs", "Servidor Principal", "0", [
    { value: "0", label: "0 – TCP" },
    { value: "1", label: "1 – UDP" },
    { value: "3", label: "3 – MQTT" },
  ]),
  pSel(2020, "TLS Encryption", "gprs", "Servidor Principal", "0", [
    { value: "0", label: "0 – None" },
    { value: "1", label: "1 – TLS/DTLS" },
  ]),
  pSel(2010, "Backup Server Mode", "gprs", "Servidor Backup & FOTA", "0", [
    { value: "0", label: "0 – Disable" },
    { value: "1", label: "1 – Backup" },
    { value: "2", label: "2 – Duplicate" },
    { value: "3", label: "3 – EGTS" },
  ]),
  pTxt(2007, "Backup Server Domain", "gprs", "Servidor Backup & FOTA", "", 55),
  pNum(2008, "Backup Server Port", "gprs", "Servidor Backup & FOTA", "0", 0, 65535),
  pSel(2009, "Backup Server Protocol", "gprs", "Servidor Backup & FOTA", "0", [
    { value: "0", label: "0 – TCP" },
    { value: "1", label: "1 – UDP" },
    { value: "3", label: "3 – MQTT" },
  ]),
  pSel(2021, "Backup TLS Encryption", "gprs", "Servidor Backup & FOTA", "0", [
    { value: "0", label: "0 – None" },
    { value: "1", label: "1 – TLS/DTLS" },
  ]),
  pSel(13003, "FOTA WEB Status", "gprs", "Servidor Backup & FOTA", "1", OPT_DISABLE_ENABLE),
  pTxt(13000, "FOTA WEB Domain", "gprs", "Servidor Backup & FOTA", "fm.teltonika.lt", 55),
  pNum(13001, "FOTA WEB Port", "gprs", "Servidor Backup & FOTA", "5000", 0, 65535),
  pNum(13002, "FOTA WEB Period", "gprs", "Servidor Backup & FOTA", "720", 30, 65535, "min"),

  // ==================== DATA ACQUISITION (Págs. 7–9, 25) ====================
  pNum(10000, "Home Stop – Min Period", "data_acquisition", "On Stop", "3600", 0, 2592000, "s"),
  pNum(10004, "Home Stop – Min Saved Records", "data_acquisition", "On Stop", "1", 1, 255),
  pNum(10005, "Home Stop – Send Period", "data_acquisition", "On Stop", "120", 0, 2592000, "s"),
  pNum(10100, "Roaming Stop – Min Period", "data_acquisition", "On Stop", "3600", 0, 2592000, "s"),
  pNum(10104, "Roaming Stop – Min Saved Records", "data_acquisition", "On Stop", "1", 1, 255),
  pNum(10105, "Roaming Stop – Send Period", "data_acquisition", "On Stop", "0", 0, 2592000, "s"),
  pNum(10200, "Unknown Stop – Min Period", "data_acquisition", "On Stop", "3600", 0, 2592000, "s"),
  pNum(10204, "Unknown Stop – Min Saved Records", "data_acquisition", "On Stop", "1", 1, 255),
  pNum(10205, "Unknown Stop – Send Period", "data_acquisition", "On Stop", "120", 0, 2592000, "s"),

  pNum(10050, "Home Moving – Min Period", "data_acquisition", "Moving", "300", 0, 2592000, "s"),
  pNum(10051, "Home Moving – Min Distance", "data_acquisition", "Moving", "100", 0, 65535, "m"),
  pNum(10052, "Home Moving – Min Angle", "data_acquisition", "Moving", "10", 0, 180, "°"),
  pNum(10053, "Home Moving – Min Speed Delta", "data_acquisition", "Moving", "10", 0, 100, "km/h"),
  pNum(10054, "Home Moving – Min Saved Records", "data_acquisition", "Moving", "1", 1, 255),
  pNum(10055, "Home Moving – Send Period", "data_acquisition", "Moving", "120", 0, 2592000, "s"),

  pNum(10150, "Roaming Moving – Min Period", "data_acquisition", "Moving", "300", 0, 2592000, "s"),
  pNum(10151, "Roaming Moving – Min Distance", "data_acquisition", "Moving", "100", 0, 65535, "m"),
  pNum(10152, "Roaming Moving – Min Angle", "data_acquisition", "Moving", "10", 0, 180, "°"),
  pNum(10153, "Roaming Moving – Min Speed Delta", "data_acquisition", "Moving", "10", 0, 100, "km/h"),
  pNum(10154, "Roaming Moving – Min Saved Records", "data_acquisition", "Moving", "1", 1, 255),
  pNum(10155, "Roaming Moving – Send Period", "data_acquisition", "Moving", "0", 0, 2592000, "s"),

  pNum(10250, "Unknown Moving – Min Period", "data_acquisition", "Moving", "300", 0, 2592000, "s"),
  pNum(10251, "Unknown Moving – Min Distance", "data_acquisition", "Moving", "100", 0, 65535, "m"),
  pNum(10252, "Unknown Moving – Min Angle", "data_acquisition", "Moving", "10", 0, 180, "°"),
  pNum(10253, "Unknown Moving – Min Speed Delta", "data_acquisition", "Moving", "10", 0, 100, "km/h"),
  pNum(10254, "Unknown Moving – Min Saved Records", "data_acquisition", "Moving", "1", 1, 255),
  pNum(10255, "Unknown Moving – Send Period", "data_acquisition", "Moving", "0", 0, 2592000, "s"),

  pNum(10990, "Tracking Period", "data_acquisition", "On Demand Tracking", "10", 5, 60, "s", "Uint8"),
  pNum(10991, "Tracking Duration", "data_acquisition", "On Demand Tracking", "600", 300, 3600, "s"),
  pSel(10992, "Activation By", "data_acquisition", "On Demand Tracking", "0", [
    { value: "0", label: "0 – Disable" },
    { value: "1", label: "1 – DIN1" },
    { value: "2", label: "2 – DIN2" },
    { value: "4", label: "4 – DIN3" },
    { value: "8", label: "8 – DIN4" },
    { value: "65536", label: "65536 – AIN1" },
    { value: "131072", label: "131072 – AIN2" },
  ], "Uint32"),

  // ==================== SMS / CALL SETTINGS (Págs. 6–7) ====================
  pSel(3000, "Allow SMS Data Sending", "sms_call", "SMS & Seguridad", "0", OPT_DISABLE_ENABLE),
  pTxt(3001, "Data Send Number", "sms_call", "SMS & Seguridad", "", 16),
  pTxt(3003, "SMS Login", "sms_call", "SMS & Seguridad", "", 5),
  pTxt(3004, "SMS Password", "sms_call", "SMS & Seguridad", "", 5),
  pTxt(3006, "SMS Event Time Zone", "sms_call", "SMS & Seguridad", "0"),
  pSel(3005, "Incoming Call Action", "sms_call", "Llamadas", "0", [
    { value: "0", label: "0 – Do nothing" },
    { value: "1", label: "1 – Hangup" },
    { value: "2", label: "2 – Report position" },
    { value: "3", label: "3 – Not used" },
    { value: "4", label: "4 – Auto answer" },
  ]),
  pSel(3007, "Outgoing Call Trigger", "sms_call", "Llamadas", "0", [
    { value: "0", label: "0 – Disable" },
    { value: "1", label: "1 – DIN1" },
    { value: "2", label: "2 – Crash event" },
    { value: "3", label: "3 – DIN1 and Crash event" },
    { value: "4", label: "4 – DIN2" },
    { value: "5", label: "5 – DIN1 and DIN2" },
    { value: "6", label: "6 – DIN2 and Crash event" },
    { value: "7", label: "7 – DIN1, DIN2 and Crash event" },
  ]),
  pNum(3008, "GSM Number Index", "sms_call", "Llamadas", "0", 0, 10, undefined, "Uint8"),

  // ==================== GSM OPERATORS (Pág. 7) ====================
  pSel(2018, "Ban List Control", "gsm_operators", "Control de Operadores", "0", OPT_DISABLE_ENABLE),

  // ==================== FEATURES PARAMETERS (Págs. 9–12) ====================
  // Green Driving
  pSel(11000, "Green Driving Scenario", "features", "Green Driving", "0", OPT_SCENARIO_PRIORITY),
  pNum(11004, "Max Acceleration", "features", "Green Driving", "2.5", 0.5, 10, "m/s²"),
  pNum(11005, "Max Braking", "features", "Green Driving", "2.7", 0.5, 10, "m/s²"),
  pNum(11006, "Max Cornering", "features", "Green Driving", "3.4", 0.5, 10, "m/s²"),
  pSel(11007, "Green Driving Source", "features", "Green Driving", "0", [
    { value: "0", label: "0 – GPS" },
    { value: "1", label: "1 – Accelerometer" },
  ]),
  pSel(11008, "Green Driving Duration", "features", "Green Driving", "0", OPT_DISABLE_ENABLE),
  pSel(11003, "Green Driving Output Control", "features", "Green Driving", "0", OPT_DOUT_SELECT),
  pNum(11001, "Green Driving DOUT ON Duration", "features", "Green Driving", "200", 100, 5000, "ms", "Int32"),
  pNum(11002, "Green Driving DOUT OFF Duration", "features", "Green Driving", "200", 0, 5000, "ms", "Int32"),
  pNum(7034, "Green Driving Send SMS To", "features", "Green Driving", "0", 0, 10, undefined, "Uint8"),
  pTxt(8034, "Green Driving SMS Text", "features", "Green Driving", "Green Driving", 160),

  // Overspeeding
  pSel(11100, "Overspeeding Scenario", "features", "Overspeeding", "0", OPT_SCENARIO_PRIORITY),
  pNum(11104, "Overspeeding Max Speed", "features", "Overspeeding", "90", 0, 260, "km/h"),
  pSel(11103, "Overspeeding Output Control", "features", "Overspeeding", "0", OPT_DOUT_SELECT),
  pNum(11101, "Overspeeding DOUT ON Duration", "features", "Overspeeding", "200", 100, 5000, "ms", "Int32"),
  pNum(11102, "Overspeeding DOUT OFF Duration", "features", "Overspeeding", "200", 0, 5000, "ms", "Int32"),
  pNum(7032, "Overspeeding Send SMS To", "features", "Overspeeding", "0", 0, 10, undefined, "Uint8"),
  pTxt(8032, "Overspeeding SMS Text", "features", "Overspeeding", "Overspeeding", 160),

  // Jamming
  pSel(11300, "Jamming Scenario", "features", "Jamming", "0", OPT_SCENARIO_PRIORITY),
  pSel(11303, "Jamming Eventual Records", "features", "Jamming", "1", OPT_DISABLE_ENABLE),
  pSel(11304, "Jamming Output Control", "features", "Jamming", "0", OPT_DOUT_SELECT),
  pNum(11301, "Jamming DOUT ON Duration", "features", "Jamming", "200", 100, 5000, "ms", "Int32"),
  pNum(11302, "Jamming DOUT OFF Duration", "features", "Jamming", "200", 0, 5000, "ms", "Int32"),
  pNum(11305, "Jamming Timeout", "features", "Jamming", "60", 0, 65535, "s"),

  // Immobilizer
  pSel(11700, "Immobilizer Scenario", "features", "Immobilizer", "0", OPT_SCENARIO_PRIORITY),
  pSel(11701, "Immobilizer Eventual Records", "features", "Immobilizer", "1", OPT_DISABLE_ENABLE),
  pSel(11702, "Immobilizer Output Control", "features", "Immobilizer", "0", OPT_DOUT_SELECT),
  pSel(11703, "Immobilizer iButton List Check", "features", "Immobilizer", "0", OPT_DISABLE_ENABLE),
  pNum(7140, "Immobilizer Send SMS To", "features", "Immobilizer", "0", 0, 10, undefined, "Uint8"),
  pTxt(8140, "Immobilizer SMS Text", "features", "Immobilizer", "Immobilizer", 160),
  pNum(60068, "Ignition Off Timeout", "features", "Immobilizer", "30", 1, 65535, "s"),
  pSel(60076, "Alcotester Check", "features", "Immobilizer", "0", OPT_DISABLE_ENABLE),
  pNum(60077, "BAC Threshold", "features", "Immobilizer", "0.4", 0, 4, "‰", "Double"),
  pSel(11708, "Blood Alcohol Content Event", "features", "Immobilizer", "1", OPT_DISABLE_ENABLE),
  pNum(7268, "BAC Send SMS To", "features", "Immobilizer", "0", 0, 10, undefined, "Uint8"),
  pTxt(8268, "BAC SMS Text", "features", "Immobilizer", "Blood Alcohol Content", 160),
  pNum(11029, "No Authentication Timeout", "features", "Immobilizer", "0", 0, 65535, "s"),

  // DOUT via Call, DOUT1 Type & iButton Read Notification
  pSel(12000, "DOUT via Call – Output", "features", "DOUT & iButton Notification", "0", OPT_DOUT_SELECT),
  pSel(12001, "DOUT Deactivation", "features", "DOUT & iButton Notification", "0", [
    { value: "0", label: "0 – None" },
    { value: "1", label: "1 – DIN 1" },
    { value: "2", label: "2 – DIN 2" },
    { value: "3", label: "3 – DIN 3" },
  ]),
  pNum(12002, "DOUT via Call – Duration Timeout", "features", "DOUT & iButton Notification", "5", 0, 2147483647, "s", "Int32"),
  pSel(60067, "DOUT 1 Output Type", "features", "DOUT & iButton Notification", "0", [
    { value: "0", label: "0 – Normal" },
    { value: "1", label: "1 – Inverted" },
  ]),
  pSel(11704, "iButton Read – DOUT Control", "features", "DOUT & iButton Notification", "0", [
    { value: "0", label: "0 – Disabled" },
    { value: "1", label: "1 – DOUT 1" },
    { value: "2", label: "2 – DOUT 2" },
    { value: "3", label: "3 – DOUT 3" },
  ]),
  pNum(11705, "iButton Read – DOUT Duration", "features", "DOUT & iButton Notification", "200", 100, 50000, "ms"),
  pSel(11706, "iButton Notification List", "features", "DOUT & iButton Notification", "0", OPT_DISABLE_ENABLE),
  pSel(11707, "iButton Read – Depend on Ignition", "features", "DOUT & iButton Notification", "0", OPT_DISABLE_ENABLE),

  // ==================== ACCELEROMETER FEATURES (Págs. 19–21) ====================
  // Unplug
  pSel(11500, "Unplug Scenario", "accelerometer", "Unplug Detection", "0", OPT_SCENARIO_PRIORITY),
  pSel(11501, "Unplug Eventual Records", "accelerometer", "Unplug Detection", "1", OPT_DISABLE_ENABLE),
  pSel(11502, "Unplug Detection Mode", "accelerometer", "Unplug Detection", "1", [
    { value: "0", label: "0 – Simple" },
    { value: "1", label: "1 – Advanced" },
  ]),
  pNum(7036, "Unplug Send SMS To", "accelerometer", "Unplug Detection", "0", 0, 10, undefined, "Uint8"),
  pTxt(8036, "Unplug SMS Text", "accelerometer", "Unplug Detection", "Unplug", 160),

  // Towing
  pSel(11600, "Towing Priority", "accelerometer", "Towing Detection", "0", OPT_SCENARIO_PRIORITY),
  pSel(11601, "Towing Eventual Records", "accelerometer", "Towing Detection", "1", OPT_DISABLE_ENABLE),
  pNum(11602, "Towing Activation Timeout", "accelerometer", "Towing Detection", "5", 0, 65535, "min"),
  pNum(11603, "Towing Event Timeout", "accelerometer", "Towing Detection", "0", 0, 60, "s", "Uint8"),
  pNum(11604, "Towing Make Call To", "accelerometer", "Towing Detection", "0", 0, 10, undefined, "Uint8"),
  pNum(11605, "Towing Threshold", "accelerometer", "Towing Detection", "0.22", 0.1, 5, "mG", "Double"),
  pNum(11606, "Towing Angle", "accelerometer", "Towing Detection", "1", 0.1, 5, "°", "Double"),
  pNum(11607, "Towing Duration", "accelerometer", "Towing Detection", "1000", 1, 5000, "ms"),
  pNum(7035, "Towing Send SMS To", "accelerometer", "Towing Detection", "0", 0, 10, undefined, "Uint8"),
  pTxt(8035, "Towing SMS Text", "accelerometer", "Towing Detection", "Towing", 160),

  // Crash
  pSel(11400, "Crash Scenario", "accelerometer", "Crash Detection", "0", OPT_SCENARIO_PRIORITY),
  pNum(11401, "Crash Duration", "accelerometer", "Crash Detection", "5", 0, 1000, "ms", "Uint8"),
  pNum(11402, "Crash Threshold", "accelerometer", "Crash Detection", "1500", 0, 7900, "mG"),
  pSel(11406, "Crash Trace", "accelerometer", "Crash Detection", "0", OPT_DISABLE_ENABLE, "Int8"),
  pNum(7037, "Crash Send SMS To", "accelerometer", "Crash Detection", "0", 0, 10, undefined, "Uint8"),
  pTxt(8037, "Crash SMS Text", "accelerometer", "Crash Detection", "Crash", 160),

  // Excessive Idling
  pSel(11200, "Excessive Idling Scenario", "accelerometer", "Excessive Idling", "0", OPT_SCENARIO_PRIORITY),
  pSel(11203, "Idling Eventual Records", "accelerometer", "Excessive Idling", "1", OPT_DISABLE_ENABLE),
  pNum(11205, "Time to Stopped", "accelerometer", "Excessive Idling", "5", 0, 3600, "s"),
  pNum(11206, "Time to Moving", "accelerometer", "Excessive Idling", "2", 0, 3600, "s"),
  pSel(11204, "Idling Output Control", "accelerometer", "Excessive Idling", "0", OPT_DOUT_SELECT),
  pNum(11201, "Idling DOUT ON Duration", "accelerometer", "Excessive Idling", "200", 100, 5000, "ms", "Int16"),
  pNum(11202, "Idling DOUT OFF Duration", "accelerometer", "Excessive Idling", "200", 100, 5000, "ms", "Int16"),
  pNum(7033, "Idling Send SMS To", "accelerometer", "Excessive Idling", "0", 0, 10, undefined, "Uint8"),
  pTxt(8033, "Idling SMS Text", "accelerometer", "Excessive Idling", "Idling Event", 160),

  // Motorcycle Fall Detection
  pSel(13700, "Motorcycle Fall Scenario", "accelerometer", "Motorcycle Fall Detection", "0", OPT_SCENARIO_PRIORITY),
  pNum(13701, "Fall Angle Value", "accelerometer", "Motorcycle Fall Detection", "45", 30, 150, "°", "Uint8"),
  pNum(13702, "Fall Alarm Delay", "accelerometer", "Motorcycle Fall Detection", "5", 0, 60, "s", "Uint8"),
  pNum(13703, "Fall Active Time", "accelerometer", "Motorcycle Fall Detection", "15", 0, 65500, "s"),
  pSel(13704, "Fall Output Control", "accelerometer", "Motorcycle Fall Detection", "0", OPT_DOUT_SELECT),
  pNum(13705, "Fall DOUT ON Duration", "accelerometer", "Motorcycle Fall Detection", "200", 100, 2147483647, "ms", "Uint32"),
  pNum(13706, "Fall DOUT OFF Duration", "accelerometer", "Motorcycle Fall Detection", "200", 0, 2147483647, "ms", "Uint32"),
  pNum(7585, "Fall Send SMS To", "accelerometer", "Motorcycle Fall Detection", "0", 0, 10, undefined, "Byte"),
  pTxt(8585, "Fall SMS Text", "accelerometer", "Motorcycle Fall Detection", "MotorcycleFallDetection", 160),

  // ==================== AUTO GEOFENCE (Pág. 16) ====================
  pSel(20000, "AutoGeofence Priority", "auto_geofence", "Auto Geofence", "0", OPT_SCENARIO_PRIORITY),
  pSel(20002, "AutoGeofence Eventual Records", "auto_geofence", "Auto Geofence", "1", OPT_DISABLE_ENABLE),
  pNum(20003, "AutoGeofence Activation Timeout", "auto_geofence", "Auto Geofence", "60", 0, 65535, "s"),
  pSel(20001, "AutoGeofence Event Generating", "auto_geofence", "Auto Geofence", "0", [
    { value: "0", label: "0 – On exiting zone" },
    { value: "1", label: "1 – On entering zone" },
    { value: "2", label: "2 – On both" },
  ]),
  pSel(20005, "AutoGeofence Deactivate By", "auto_geofence", "Auto Geofence", "0", [
    { value: "0", label: "0 – Power voltage" },
    { value: "1", label: "1 – Digital input 1" },
    { value: "2", label: "2 – Engine RPM" },
    { value: "3", label: "3 – Digital input 2" },
    { value: "4", label: "4 – Digital input 3" },
    { value: "5", label: "5 – iButton" },
  ]),
  pNum(20004, "AutoGeofence Radius", "auto_geofence", "Auto Geofence", "100", 5, 1000000, "m", "Uint32"),
  pNum(7030, "AutoGeofence Send SMS To", "auto_geofence", "Auto Geofence", "0", 0, 10, undefined, "Uint64"),
  pTxt(8030, "AutoGeofence SMS Text", "auto_geofence", "Auto Geofence", "AutoGeofence", 160),

  // ==================== MANUAL GEOFENCE 1–50 (Págs. 16–19) ====================
  ...buildManualGeofenceParams(),

  // ==================== TRIP / ODOMETER & HORARIO (Págs. 12–15) ====================
  pSel(11800, "Trip Scenario", "trip_odometer", "Trip & Odometer", "0", OPT_SCENARIO_PRIORITY),
  pSel(11801, "Trip Eventual Records", "trip_odometer", "Trip & Odometer", "1", OPT_DISABLE_ENABLE),
  pSel(11802, "Trip Mode", "trip_odometer", "Trip & Odometer", "0", [
    { value: "0", label: "0 – Continuous" },
    { value: "1", label: "1 – Between records" },
  ]),
  pNum(11803, "Trip Start Speed", "trip_odometer", "Trip & Odometer", "5", 0, 255, "km/h", "Uint8"),
  pNum(11804, "Trip Ignition Off Timeout", "trip_odometer", "Trip & Odometer", "60", 0, 65535, "s"),
  pNum(7031, "Trip Send SMS To", "trip_odometer", "Trip & Odometer", "0", 0, 10, undefined, "Uint8"),
  pTxt(8031, "Trip SMS Text", "trip_odometer", "Trip & Odometer", "Trip", 160),
  pNum(700, "Eco Score Allowed Events", "trip_odometer", "Trip & Odometer", "100", 0, 65535),
  pSel(11805, "Remember iButton", "trip_odometer", "Trip & Odometer", "0", OPT_DISABLE_ENABLE),
  pSel(11806, "Odometer Calculation Source", "trip_odometer", "Trip & Odometer", "0", [
    { value: "0", label: "0 – GNSS" },
    { value: "1", label: "1 – OBD" },
    { value: "2", label: "2 – LVCAN" },
  ]),
  pNum(11807, "Odometer Value", "trip_odometer", "Trip & Odometer", "0", 0, 4294967, "km", "Uint32"),

  // Private / Business Mode
  pSel(11850, "Private/Business Mode", "trip_odometer", "Private / Business Mode", "0", OPT_SCENARIO_PRIORITY),
  pSel(11814, "PB Eventual Records", "trip_odometer", "Private / Business Mode", "0", OPT_DISABLE_ENABLE),
  pSel(11811, "PB Triggers", "trip_odometer", "Private / Business Mode", "0", [
    { value: "0", label: "0 – Disable" },
    { value: "16", label: "16 – BTApp" },
    { value: "32", label: "32 – NBL-1 Button1" },
    { value: "64", label: "64 – NBL-1 Button2" },
    { value: "128", label: "128 – FMP100 Button" },
    { value: "255", label: "255 – Enable All" },
  ]),
  pSel(11813, "GPS Data Masking", "trip_odometer", "Private / Business Mode", "0", [
    { value: "0", label: "0 – Normal" },
    { value: "1", label: "1 – Data sent as Zero" },
    { value: "2", label: "2 – Last good known position" },
  ]),
  pSel(11815, "PB Odometer Calculation", "trip_odometer", "Private / Business Mode", "0", OPT_DISABLE_ENABLE),
  pSel(11816, "PB Deactivate By", "trip_odometer", "Private / Business Mode", "0", [
    { value: "0", label: "0 – Disable" },
    { value: "1", label: "1 – Towing detection" },
    { value: "2", label: "2 – Unplug detection" },
    { value: "4", label: "4 – Crash detection" },
    { value: "8", label: "8 – Autogeofence" },
    { value: "15", label: "15 – Enable All" },
  ]),
  pSel(11849, "PB Trigger Type", "trip_odometer", "Private / Business Mode", "0", [
    { value: "0", label: "0 – External" },
    { value: "1", label: "1 – Weekly Schedule" },
  ]),

  // Daylight Saving & Weekly Schedule
  pNum(11839, "Weekly Schedule Time Zone (GMT+)", "trip_odometer", "Daylight Saving", "0", -720, 840, "min"),
  pSel(11840, "Daylight Saving", "trip_odometer", "Daylight Saving", "0", OPT_DISABLE_ENABLE),
  pSel(11841, "Start on DLS Week", "trip_odometer", "Daylight Saving", "0", OPT_WEEKS),
  pSel(11842, "Start on DLS Month", "trip_odometer", "Daylight Saving", "1", OPT_MONTHS),
  pSel(11843, "Start on DLS Day", "trip_odometer", "Daylight Saving", "0", OPT_DAYS),
  pNum(11844, "Start on DLS Time", "trip_odometer", "Daylight Saving", "0", 0, 1140, "min"),
  pSel(11845, "End on DLS Week", "trip_odometer", "Daylight Saving", "0", OPT_WEEKS),
  pSel(11846, "End on DLS Month", "trip_odometer", "Daylight Saving", "1", OPT_MONTHS),
  pSel(11847, "End on DLS Day", "trip_odometer", "Daylight Saving", "0", OPT_DAYS),
  pNum(11848, "End on DLS Time", "trip_odometer", "Daylight Saving", "0", 0, 1140, "min"),
  ...buildWeeklyScheduleParams(),

  // ==================== GPS FUEL COUNTER (Pág. 19) ====================
  pNum(11900, "City Consumption", "gps_fuel", "GPS Fuel Counter", "0", 0, 50, "L/100km", "Double"),
  pNum(11901, "Highway Consumption", "gps_fuel", "GPS Fuel Counter", "0", 0, 50, "L/100km", "Double"),
  pNum(11902, "Average Consumption", "gps_fuel", "GPS Fuel Counter", "0", 0, 50, "L/100km", "Double"),
  pNum(11903, "City Speed", "gps_fuel", "GPS Fuel Counter", "30", 0, 250, "km/h", "Uint8"),
  pNum(11904, "Highway Speed", "gps_fuel", "GPS Fuel Counter", "90", 0, 250, "km/h", "Uint8"),
  pNum(11905, "Average Speed", "gps_fuel", "GPS Fuel Counter", "60", 0, 250, "km/h", "Uint8"),
  pNum(11906, "Correction Coefficient", "gps_fuel", "GPS Fuel Counter", "1", 0.01, 2, undefined, "Double"),
  pNum(11907, "Fuel Consumption on Idling", "gps_fuel", "GPS Fuel Counter", "1", 0, 5, "L/h", "Double"),
  pNum(11908, "Higher Speeds Add", "gps_fuel", "GPS Fuel Counter", "20", 0, 250, "%", "Uint8"),
  pNum(11909, "Highway Consumption Every km/h", "gps_fuel", "GPS Fuel Counter", "50", 0, 100, undefined, "Uint8"),

  // ==================== BLUETOOTH & BLE 4.0 (Págs. 22–24) ====================
  pSel(800, "Bluetooth Scenario", "bluetooth", "Bluetooth Classic", "0", [
    { value: "0", label: "0 – Disable" },
    { value: "1", label: "1 – Enable hidden" },
    { value: "2", label: "2 – Enable visible" },
  ]),
  pTxt(801, "BT Local Name", "bluetooth", "Bluetooth Classic", "", 16),
  pTxt(802, "BT Local PIN", "bluetooth", "Bluetooth Classic", "5555", 4),
  pSel(803, "BT Security Mode", "bluetooth", "Bluetooth Classic", "0", [
    { value: "0", label: "0 – PIN only" },
    { value: "1", label: "1 – PIN and MAC" },
    { value: "2", label: "2 – MAC only" },
    { value: "3", label: "3 – None" },
  ]),
  pTxt(804, "BT External MAC", "bluetooth", "Bluetooth Classic", "0", 12),
  pTxt(805, "BT External Name", "bluetooth", "Bluetooth Classic", "0", 30),
  pTxt(806, "BT External PIN", "bluetooth", "Bluetooth Classic", "0", 8),
  pSel(807, "BT Connection Mode", "bluetooth", "Bluetooth Classic", "0", [
    { value: "0", label: "0 – None" },
    { value: "1", label: "1 – Hands free" },
    { value: "2", label: "2 – OBDII" },
    { value: "3", label: "3 – Data link" },
  ]),
  pSel(1115, "BLE Non Stop Scan", "bluetooth", "Bluetooth 4.0 (BLE)", "0", OPT_DISABLE_ENABLE),
  pNum(1100, "TZ-BT04/05 Update Frequency", "bluetooth", "Bluetooth 4.0 (BLE)", "120", 30, 65535, "s", "Int32"),
  pNum(1113, "BLE Scan Duration", "bluetooth", "Bluetooth 4.0 (BLE)", "60", 5, 120, "s", "Int32"),
  pNum(1114, "Scan Retries Until Error", "bluetooth", "Bluetooth 4.0 (BLE)", "30", 0, 65535, "s", "Int32"),
  pSel(1110, "BT Power Level (1–7)", "bluetooth", "Bluetooth 4.0 (BLE)", "5", [
    { value: "1", label: "1 (< 0.5m)" },
    { value: "2", label: "2 (0.5m)" },
    { value: "3", label: "3 (11m)" },
    { value: "4", label: "4 (13m)" },
    { value: "5", label: "5 (15m)" },
    { value: "6", label: "6 (27m)" },
    { value: "7", label: "7 (50m)" },
  ]),
  pTxt(1111, "BLE Broadcasting Service ID", "bluetooth", "Bluetooth 4.0 (BLE)", "", 4),
  pSel(1112, "BLE Connection Control", "bluetooth", "Bluetooth 4.0 (BLE)", "1", [
    { value: "0", label: "0 – Prohibit" },
    { value: "1", label: "1 – Allow" },
  ]),
  // BLE Connections #1–#4
  ...[1, 2, 3, 4].flatMap((n) => {
    const base = 1150 + n * 50 // 1200, 1250, 1300, 1350
    const grp = `BLE Connection #${n}`
    return [
      pSel(base, `BLE #${n} Working Mode`, "bluetooth", grp, "0", [
        { value: "0", label: "0 – Disabled" },
        { value: "1", label: "1 – TZ-BT04/05/05B sensor" },
        { value: "2", label: "2 – Efento sensor" },
      ]),
      pTxt(base + 1, `BLE #${n} TZ-BT Sensor ID`, "bluetooth", grp, "0", 8),
      pTxt(base + 2, `BLE #${n} Efento Sensor MAC`, "bluetooth", grp, "0", 12),
    ]
  }),

  // ==================== BEACONS (Págs. 24–25) ====================
  pSel(134, "Beacon Detection", "beacons", "Beacon General", "0", [
    { value: "0", label: "0 – Disabled" },
    { value: "1", label: "1 – All" },
    { value: "2", label: "2 – Configured" },
  ]),
  pSel(136, "Beacon Record", "beacons", "Beacon General", "0", [
    { value: "0", label: "0 – Eventual" },
    { value: "1", label: "1 – Periodic" },
  ]),
  pNum(137, "Beacon Record Period on Move", "beacons", "Beacon General", "60", 0, 259200, "s", "Uint32"),
  pNum(139, "Beacon Record Period on Stop", "beacons", "Beacon General", "60", 0, 259200, "s", "Uint32"),
  ...buildBeaconCaptureParams(),

  // ==================== RS232 / RS485 (Págs. 40–41) ====================
  pSel(150, "External UART Mode", "rs232_rs485", "RS232", "0", [
    { value: "0", label: "0 – Disable" },
    { value: "1", label: "1 – RS232" },
    { value: "2", label: "2 – RS485" },
  ]),
  pSel(151, "RS232 Mode", "rs232_rs485", "RS232", "0", [
    { value: "0", label: "0 – Log Mode" },
    { value: "1", label: "1 – NMEA" },
    { value: "2", label: "2 – LLS" },
    { value: "3", label: "3 – LCD" },
    { value: "4", label: "4 – RFID HID" },
    { value: "5", label: "5 – RFID MF7" },
    { value: "6", label: "6 – Garmin FMI" },
    { value: "7", label: "7 – TCP ASCII" },
    { value: "8", label: "8 – TCP Binary" },
    { value: "9", label: "9 – TCP ASCII Buffered" },
    { value: "10", label: "10 – TCP Binary Buffered" },
    { value: "11", label: "11 – REC to LCD" },
    { value: "12", label: "12 – ATOL Tachograph" },
    { value: "13", label: "13 – UL202-2 Fuel Sensor" },
    { value: "14", label: "14 – Magnetic Card Reader (FMU126)" },
  ]),
  pSel(152, "RS232 Baudrate", "rs232_rs485", "RS232", "0", OPT_BAUDRATE),
  pSel(153, "RS232 Parity", "rs232_rs485", "RS232", "0", [
    { value: "0", label: "0 – Default" },
    { value: "1", label: "1 – None" },
    { value: "2", label: "2 – Odd" },
    { value: "3", label: "3 – Even" },
  ]),
  pNum(154, "RS232 Prefix 1", "rs232_rs485", "RS232", "0", 0, 255, undefined, "Uint8"),
  pNum(155, "RS232 Prefix 2", "rs232_rs485", "RS232", "0", 0, 255, undefined, "Uint8"),
  pNum(156, "RS232 Prefix 3", "rs232_rs485", "RS232", "0", 0, 255, undefined, "Uint8"),
  pSel(157, "Garmin Features", "rs232_rs485", "RS232", "0", [
    { value: "0", label: "0 – No filter" },
    { value: "1", label: "1 – Ping filter" },
    { value: "2", label: "2 – Unicode filter" },
    { value: "3", label: "3 – Ping and Unicode filters" },
  ]),
  pSel(160, "RS485 Mode", "rs232_rs485", "RS485 & LLS Addresses", "3", [
    { value: "0", label: "0 – Log Mode" },
    { value: "1", label: "1 – NMEA" },
    { value: "2", label: "2 – LLS" },
    { value: "3", label: "3 – TCP ASCII" },
    { value: "4", label: "4 – TCP Binary" },
  ]),
  pSel(161, "RS485 Baudrate", "rs232_rs485", "RS485 & LLS Addresses", "0", OPT_BAUDRATE),
  pNum(162, "LLS 1 Address", "rs232_rs485", "RS485 & LLS Addresses", "0", 0, 254, undefined, "Uint8"),
  pNum(163, "LLS 2 Address", "rs232_rs485", "RS485 & LLS Addresses", "0", 0, 254, undefined, "Uint8"),
  pNum(164, "LLS 3 Address", "rs232_rs485", "RS485 & LLS Addresses", "0", 0, 254, undefined, "Uint8"),
  pNum(165, "LLS 4 Address", "rs232_rs485", "RS485 & LLS Addresses", "0", 0, 254, undefined, "Uint8"),
  pNum(166, "LLS 5 Address", "rs232_rs485", "RS485 & LLS Addresses", "0", 0, 254, undefined, "Uint8"),
]

// Rangos indexados masivos del PDF (Números autorizados, Operadores, MACs, Beacons, iButtons)
export const RANGE_PARAMETERS: TeltonikaRangeDef[] = [
  {
    startId: 4000,
    endId: 4199,
    name: "Authorized Numbers (4000–4199)",
    category: "sms_call",
    group: "Authorized & Predefined Numbers",
    dataType: "Char",
    defaultValue: "",
    placeholder: "+51999888777\n+51988777666",
    description: "Hasta 200 números autorizados (uno por línea, asigna 4000, 4001...).",
  },
  {
    startId: 6000,
    endId: 6009,
    name: "Predefined Numbers (6000–6009)",
    category: "sms_call",
    group: "Authorized & Predefined Numbers",
    dataType: "Char",
    defaultValue: "",
    placeholder: "+51999888777",
    description: "Hasta 10 números predefinidos para envío de alertas SMS (6000–6009).",
  },
  {
    startId: 5000,
    endId: 5049,
    name: "SIM1 Roaming Operator List (5000–5049)",
    category: "gsm_operators",
    group: "Listas de Operadores GSM",
    dataType: "Uint32",
    defaultValue: "0",
    placeholder: "71606\n71610",
    description: "Códigos MCC+MNC de operadores roaming SIM1 (uno por línea).",
  },
  {
    startId: 9500,
    endId: 9549,
    name: "SIM2 Roaming/Home Operator List (9500–9549)",
    category: "gsm_operators",
    group: "Listas de Operadores GSM",
    dataType: "Uint32",
    defaultValue: "0",
    placeholder: "71606\n71610",
    description: "Códigos MCC+MNC de operadores SIM2 (uno por línea).",
  },
  {
    startId: 5500,
    endId: 5549,
    name: "Operator Blacklist (5500–5549)",
    category: "gsm_operators",
    group: "Listas de Operadores GSM",
    dataType: "Uint32",
    defaultValue: "0",
    placeholder: "71615",
    description: "Códigos MCC+MNC bloqueados en lista negra (uno por línea).",
  },
  {
    startId: 830,
    endId: 834,
    name: "Authorized BT Devices MAC List (830–834)",
    category: "bluetooth",
    group: "Bluetooth Classic",
    dataType: "String",
    defaultValue: "",
    placeholder: "001122334455",
    description: "Hasta 5 direcciones MAC Bluetooth autorizadas (830–834).",
  },
  {
    startId: 1600,
    endId: 1624,
    name: "Beacon List iBeacon / Eddystone (1600–1624)",
    category: "beacons",
    group: "Beacon List",
    dataType: "String",
    defaultValue: "",
    placeholder: "4B5C049F515341FCA950D2C264414E10-0005-0006",
    description: "Hasta 25 Beacons UUID-Major-Minor o Namespace-Instance (1600–1624).",
  },
  {
    startId: 30000,
    endId: 33999,
    name: "iButton ID List (30000–33999)",
    category: "ibutton_list",
    group: "Lista Autorizada iButton",
    dataType: "Uint64",
    defaultValue: "0",
    placeholder: "53F7250000004C\n4C00000025F753",
    description: "Hasta 4,000 códigos iButton hexadecimales (asigna 30000, 30001...).",
  },
]
