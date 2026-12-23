-- ==============================================================================
-- SCHEMA POSTGRESQL / SUPABASE OPTIMIZADO (ALTO RENDIMIENTO):
-- 1. areas_priorizadas (Municipalidades con cuentas, sin contraseñas asignadas)
-- 2. tareas            (Calendario y registro de tareas - tabla inicialmente vacía)
-- 3. recursos          (Metadatos de carpetas y archivos alojados en Google Drive)
-- ==============================================================================

-- 1. Habilitar extensiones para UUIDs y búsqueda de texto ultrarrápida (Trigram GIN)
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- ==============================================================================
-- TABLA 1: areas_priorizadas (Monitoreo y Credenciales de Municipalidades)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.areas_priorizadas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nombre TEXT NOT NULL UNIQUE,                    -- Ej: ALBARRACIN, TACNA (UNIQUE ya crea índice B-Tree)
    cuenta TEXT NOT NULL,                           -- Cuenta / Usuario en plataforma GPS
    password TEXT DEFAULT NULL,                     -- Contraseña (sin asignar por defecto: NULL)
    fecha_vigencia DATE DEFAULT NULL,               -- Fecha de vigencia referencial (opcional, solo informativo)
    visible BOOLEAN NOT NULL DEFAULT TRUE,          -- Visibilidad activa (FALSE = oculta conservando todos sus datos)
    prioritaria BOOLEAN NOT NULL DEFAULT FALSE,     -- Destacada / Prioritaria (Estrella / Verde)
    manana BOOLEAN NOT NULL DEFAULT FALSE,          -- Turno Mañana
    tarde BOOLEAN NOT NULL DEFAULT FALSE,           -- Turno Tarde
    noche BOOLEAN NOT NULL DEFAULT FALSE,           -- Turno Noche
    manana_repite BOOLEAN NOT NULL DEFAULT FALSE,   -- Si el turno Mañana repite del mes anterior (Ámbar / History)
    tarde_repite BOOLEAN NOT NULL DEFAULT FALSE,    -- Si el turno Tarde repite del mes anterior (Ámbar / History)
    noche_repite BOOLEAN NOT NULL DEFAULT FALSE,    -- Si el turno Noche repite del mes anterior (Ámbar / History)
    continua_mes_ant BOOLEAN NOT NULL DEFAULT FALSE,-- Si continúa del mes anterior
    estado_password TEXT NOT NULL DEFAULT 'Vigente'
        CHECK (estado_password IN ('Vigente', 'Actualizada', 'Desactualizada')),
    enviado_mensaje BOOLEAN NOT NULL DEFAULT FALSE, -- Notificación enviada
    llamado BOOLEAN NOT NULL DEFAULT FALSE,         -- Confirmación telefónica
    contesto BOOLEAN NOT NULL DEFAULT FALSE,        -- Si la municipalidad contestó mensaje o llamada
    completado BOOLEAN NOT NULL DEFAULT FALSE,      -- Si ya se realizó la extracción del Excel y está completo
    observaciones TEXT DEFAULT '',                  -- Notas u observaciones
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Migración idempotente para estado "Repite del mes anterior" por turno, Contestó, Completo (Extracción Excel), Visibilidad y Fecha de Vigencia:
ALTER TABLE public.areas_priorizadas ADD COLUMN IF NOT EXISTS fecha_vigencia DATE DEFAULT NULL;
ALTER TABLE public.areas_priorizadas ADD COLUMN IF NOT EXISTS visible BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE public.areas_priorizadas ADD COLUMN IF NOT EXISTS manana_repite BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.areas_priorizadas ADD COLUMN IF NOT EXISTS tarde_repite BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.areas_priorizadas ADD COLUMN IF NOT EXISTS noche_repite BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.areas_priorizadas ADD COLUMN IF NOT EXISTS contesto BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.areas_priorizadas ADD COLUMN IF NOT EXISTS completado BOOLEAN NOT NULL DEFAULT FALSE;

-- Limpieza de índices antiguos redundantes o de baja cardinalidad
DROP INDEX IF EXISTS public.idx_areas_priorizadas_nombre;
DROP INDEX IF EXISTS public.idx_areas_priorizadas_prioritaria;

-- Índice parcial: solo indexa las áreas marcadas como prioritarias (muy ligero en RAM)
CREATE INDEX IF NOT EXISTS idx_areas_priorizadas_activas
    ON public.areas_priorizadas (nombre ASC)
    WHERE prioritaria = TRUE;

-- Índice para filtro por estado de contraseña
CREATE INDEX IF NOT EXISTS idx_areas_priorizadas_estado_password
    ON public.areas_priorizadas (estado_password, nombre ASC);

-- Índice GIN Trigram para búsqueda instantánea (ILIKE '%texto%') en nombre, cuenta y observaciones
CREATE INDEX IF NOT EXISTS idx_areas_priorizadas_busqueda_trgm
    ON public.areas_priorizadas
    USING GIN ((nombre || ' ' || cuenta || ' ' || COALESCE(observaciones, '')) gin_trgm_ops);

-- ==============================================================================
-- TABLA 2: tareas (Calendario Mensual y Tabla de Tareas de Campo / Oficina)
-- NOTA: Esta tabla se crea con su estructura completa pero vacía (sin filas).
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.tareas (
    id TEXT PRIMARY KEY,                            -- Código identificador (Ej: 'TAR-201')
    fecha DATE NOT NULL DEFAULT CURRENT_DATE,       -- Fecha programada de la tarea
    modalidad TEXT NOT NULL
        CHECK (modalidad IN ('Campo', 'Oficina')),
    tipo_campo TEXT NOT NULL DEFAULT '-'
        CHECK (tipo_campo IN (
            'Instalación',
            'Mantenimiento Correctivo',
            'Mantenimiento Preventivo',
            'Desinstalación',
            'Consulta',
            '-'
        )),
    placa TEXT NOT NULL DEFAULT '-',                -- Placa de la unidad o '-' si es Oficina
    descripcion TEXT NOT NULL,                      -- Descripción detallada de la tarea
    nota_cierre TEXT NOT NULL DEFAULT '',           -- Evidencia o nota técnica al completar la tarea
    tecnico TEXT NOT NULL,                          -- Responsable asignado
    estado TEXT NOT NULL DEFAULT 'Pendiente'
        CHECK (estado IN ('Pendiente', 'Completada')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Migración idempotente por si la tabla tareas ya existía antes:
ALTER TABLE public.tareas ADD COLUMN IF NOT EXISTS nota_cierre TEXT NOT NULL DEFAULT '';

-- Limpieza de índices individuales antiguos reemplazados por índices compuestos
DROP INDEX IF EXISTS public.idx_tareas_fecha;
DROP INDEX IF EXISTS public.idx_tareas_modalidad;
DROP INDEX IF EXISTS public.idx_tareas_tipo_campo;
DROP INDEX IF EXISTS public.idx_tareas_estado;

-- Índice compuesto principal para el Calendario y Tabla (ordena por fecha DESC y filtra estado/modalidad/tipo)
CREATE INDEX IF NOT EXISTS idx_tareas_fecha_estado_modalidad
    ON public.tareas (fecha DESC, estado, modalidad, tipo_campo);

-- Índice parcial para tareas pendientes (acelera consultas operativas del día a día)
CREATE INDEX IF NOT EXISTS idx_tareas_pendientes_fecha
    ON public.tareas (fecha ASC, tecnico)
    WHERE estado = 'Pendiente';

-- Índices específicos para búsqueda por técnico o placa
CREATE INDEX IF NOT EXISTS idx_tareas_tecnico ON public.tareas (tecnico, fecha DESC);
CREATE INDEX IF NOT EXISTS idx_tareas_placa ON public.tareas (placa);

-- Índice GIN Trigram para búsqueda de texto libre instantánea en calendario y tabla
CREATE INDEX IF NOT EXISTS idx_tareas_busqueda_trgm
    ON public.tareas
    USING GIN ((id || ' ' || descripcion || ' ' || placa || ' ' || tecnico) gin_trgm_ops);

-- ==============================================================================
-- TABLA 3: recursos (Metadatos de Carpetas y Archivos guardados en Google Drive)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.recursos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    drive_id TEXT NOT NULL UNIQUE,                  -- ID del archivo o carpeta en Google Drive
    nombre TEXT NOT NULL,                           -- Nombre personalizado asignado en el Dialog
    mime_type TEXT NOT NULL,                        -- Tipo MIME (ej. application/pdf, folder)
    es_carpeta BOOLEAN NOT NULL DEFAULT FALSE,      -- TRUE si es carpeta, FALSE si es archivo
    size BIGINT NOT NULL DEFAULT 0,                 -- Tamaño en bytes
    parent_id TEXT NOT NULL DEFAULT 'root',         -- ID de la carpeta contenedora ('root' o drive_id)
    web_view_link TEXT DEFAULT NULL,                -- Enlace para abrir/ver en Google Drive
    web_content_link TEXT DEFAULT NULL,             -- Enlace de descarga directa
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Limpieza de índices simples antiguos
DROP INDEX IF EXISTS public.idx_recursos_parent_id;
DROP INDEX IF EXISTS public.idx_recursos_es_carpeta;
DROP INDEX IF EXISTS public.idx_recursos_nombre;

-- Índice compuesto Covering para navegación de carpetas:
-- Resuelve WHERE parent_id = ? ORDER BY es_carpeta DESC, updated_at DESC, nombre ASC en un solo Index Scan
CREATE INDEX IF NOT EXISTS idx_recursos_navegacion
    ON public.recursos (parent_id, es_carpeta DESC, updated_at DESC, nombre ASC);

-- Índice GIN Trigram para búsqueda rápida de archivos por nombre
CREATE INDEX IF NOT EXISTS idx_recursos_nombre_trgm
    ON public.recursos
    USING GIN (nombre gin_trgm_ops);

-- ==============================================================================
-- TABLA 4: personal_usuarios (Personal Técnico/Oficina y Credenciales de Acceso)
-- NOTA: Solo el Admin puede crear/editar usuarios y decidir quién tiene
-- credenciales (username + password) para iniciar sesión en la plataforma.
-- Todos los miembros activos aparecen en el selector "Personal" del Calendario.
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.personal_usuarios (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nombre TEXT NOT NULL UNIQUE,                    -- Nombre que aparece en el selector "Personal"
    cargo TEXT NOT NULL DEFAULT 'Técnico de Campo', -- Cargo o especialidad
    rol TEXT NOT NULL DEFAULT 'Personal'
        CHECK (rol IN ('Admin', 'Personal')),
    tiene_acceso BOOLEAN NOT NULL DEFAULT FALSE,    -- TRUE si el Admin le dio credenciales para entrar al sistema
    username TEXT UNIQUE DEFAULT NULL,              -- Usuario para login asignado por el Admin
    password TEXT DEFAULT NULL,                     -- Contraseña asignada por el Admin
    activo BOOLEAN NOT NULL DEFAULT TRUE,           -- Si está activo para asignarle tareas en el Calendario
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Índice compuesto para cargar rápidamente la lista de personal activo en el Calendario
CREATE INDEX IF NOT EXISTS idx_personal_usuarios_activos
    ON public.personal_usuarios (activo, nombre ASC)
    WHERE activo = TRUE;

-- Índice parcial para login ultrarrápido de usuarios con credenciales habilitadas
CREATE INDEX IF NOT EXISTS idx_personal_usuarios_login
    ON public.personal_usuarios (username)
    WHERE tiene_acceso = TRUE AND activo = TRUE;

-- Índice GIN Trigram para búsqueda rápida de personal
CREATE INDEX IF NOT EXISTS idx_personal_usuarios_busqueda_trgm
    ON public.personal_usuarios
    USING GIN ((nombre || ' ' || cargo || ' ' || COALESCE(username, '')) gin_trgm_ops);

-- ==============================================================================
-- FUNCIÓN Y TRIGGERS: Actualización automática de updated_at en PostgreSQL
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = timezone('utc'::text, now());
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_updated_at_areas_priorizadas ON public.areas_priorizadas;
CREATE TRIGGER set_updated_at_areas_priorizadas
    BEFORE UPDATE ON public.areas_priorizadas
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS set_updated_at_tareas ON public.tareas;
CREATE TRIGGER set_updated_at_tareas
    BEFORE UPDATE ON public.tareas
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS set_updated_at_recursos ON public.recursos;
CREATE TRIGGER set_updated_at_recursos
    BEFORE UPDATE ON public.recursos
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS set_updated_at_personal_usuarios ON public.personal_usuarios;
CREATE TRIGGER set_updated_at_personal_usuarios
    BEFORE UPDATE ON public.personal_usuarios
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

-- ==============================================================================
-- SEGURIDAD: Permisos de Roles (GRANT), Row Level Security (RLS) y Políticas
-- ==============================================================================
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.areas_priorizadas TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.tareas TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.recursos TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.personal_usuarios TO anon, authenticated, service_role;

-- ==============================================================================
-- TABLA 5: configuracion_mensajes (Plantillas y Mensajes del Sistema en BD)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.configuracion_mensajes (
    id TEXT PRIMARY KEY,                            -- Clave única (ej: 'areas_priorizadas')
    titulo TEXT NOT NULL,                           -- Título del mensaje (ej: 'Recordatorio Áreas Priorizadas SIPCOP-M')
    mensaje TEXT NOT NULL,                          -- Contenido de la plantilla con comodín {MES}
    mes_seleccionado TEXT DEFAULT 'DICIEMBRE',      -- Último mes seleccionado
    descripcion TEXT DEFAULT '',                    -- Descripción u orientación técnica
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

DROP TRIGGER IF EXISTS set_updated_at_configuracion_mensajes ON public.configuracion_mensajes;
CREATE TRIGGER set_updated_at_configuracion_mensajes
    BEFORE UPDATE ON public.configuracion_mensajes
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

GRANT ALL ON TABLE public.configuracion_mensajes TO anon, authenticated, service_role;
ALTER TABLE public.configuracion_mensajes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Permitir acceso completo a configuracion_mensajes" ON public.configuracion_mensajes;
CREATE POLICY "Permitir acceso completo a configuracion_mensajes"
    ON public.configuracion_mensajes
    FOR ALL
    USING (true)
    WITH CHECK (true);

-- Registro por defecto inicial para Áreas Priorizadas
INSERT INTO public.configuracion_mensajes (id, titulo, mensaje, mes_seleccionado, descripcion)
VALUES (
    'areas_priorizadas',
    'Recordatorio Áreas Priorizadas SIPCOP-M',
    'Buen día, le saluda el área de Soporte Técnico de Satelcom. No se olviden de poner sus áreas priorizadas correspondientes al mes de {MES}, se les agradecería notificarnos cuando lo hayan realizado en SIPCOP-M para nosotros poder replicarlo en nuestra plataforma. Se les agradecería que lo realicen días antes del último día permitido para evitar dificultades y problemas para subir sus áreas. Gracias.',
    'DICIEMBRE',
    'Plantilla oficial de recordatorio mensual para que las municipalidades registren sus áreas en SIPCOP-M'
)
ON CONFLICT (id) DO NOTHING;

-- Registro inicial para credenciales compartidas de comandos Teltonika (Login / Password)
INSERT INTO public.configuracion_mensajes (id, titulo, mensaje, descripcion)
VALUES (
    'teltonika_sms_credenciales',
    'Credenciales Comandos Teltonika',
    '{"login":"","password":""}',
    'Login y Password compartidos para generación de comandos setparam Teltonika'
)
ON CONFLICT (id) DO NOTHING;

-- Registro inicial para valores frecuentes (dominios, puertos, APNs) y plantillas de comandos
INSERT INTO public.configuracion_mensajes (id, titulo, mensaje, descripcion)
VALUES (
    'teltonika_valores_guardados',
    'Valores y Plantillas Comandos Teltonika',
    '{"paramValues":{},"presets":[]}',
    'Valores frecuentes por parámetro (dominios, puertos, APNs) y bloques guardados'
)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.areas_priorizadas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tareas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recursos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.personal_usuarios ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Permitir acceso completo a areas_priorizadas" ON public.areas_priorizadas;
CREATE POLICY "Permitir acceso completo a areas_priorizadas"
    ON public.areas_priorizadas
    FOR ALL
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS "Permitir acceso completo a tareas" ON public.tareas;
CREATE POLICY "Permitir acceso completo a tareas"
    ON public.tareas
    FOR ALL
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS "Permitir acceso completo a recursos" ON public.recursos;
CREATE POLICY "Permitir acceso completo a recursos"
    ON public.recursos
    FOR ALL
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS "Permitir acceso completo a personal_usuarios" ON public.personal_usuarios;
CREATE POLICY "Permitir acceso completo a personal_usuarios"
    ON public.personal_usuarios
    FOR ALL
    USING (true)
    WITH CHECK (true);

-- ==============================================================================
-- DATOS INICIALES (SEED DATA):
-- 10 Municipalidades creadas con sus cuentas pero SIN contraseña asignada (NULL).
-- La tabla public.tareas (Calendario) queda completamente vacía.
-- ==============================================================================
INSERT INTO public.areas_priorizadas (
    nombre,
    cuenta,
    password,
    prioritaria,
    manana,
    tarde,
    noche,
    continua_mes_ant,
    estado_password,
    enviado_mensaje,
    llamado,
    observaciones
)
VALUES
    ('ALBARRACIN',         'NZAVALAM',   NULL, false, false, false, false, false, 'Vigente', false, false, ''),
    ('ALTO DE LA ALIANZA', 'DCUTIPAV',   NULL, false, false, false, false, false, 'Vigente', false, false, ''),
    ('CIUDAD NUEVA',       'WCARDZAC',   NULL, false, false, false, false, false, 'Vigente', false, false, ''),
    ('HUAMANCACA',         'PPAUCARB',   NULL, false, false, false, false, false, 'Vigente', false, false, ''),
    ('ICHUÑA',             'JVENTURAB',  NULL, false, false, false, false, false, 'Vigente', false, false, ''),
    ('LOCUMBA',            'JDAVALOSF',  NULL, false, false, false, false, false, 'Vigente', false, false, ''),
    ('MARISCAL NIETO',     'JCOAYLA',    NULL, false, false, false, false, false, 'Vigente', false, false, ''),
    ('SAMEGUA',            'DDAVILAG',   NULL, false, false, false, false, false, 'Vigente', false, false, ''),
    ('SAN ANTONIO',        'SVILLEGASM', NULL, false, false, false, false, false, 'Vigente', false, false, ''),
    ('TACNA',              'PGUISAB',    NULL, false, false, false, false, false, 'Vigente', false, false, '')
ON CONFLICT (nombre) DO NOTHING;

-- ==============================================================================
-- REALTIME (SINCRONIZACIÓN EN VIVO ENTRE SUPABASE Y LA PLATAFORMA):
-- Habilita transmisión en tiempo real de INSERT, UPDATE y DELETE para las 4 tablas
-- ==============================================================================
ALTER TABLE public.areas_priorizadas REPLICA IDENTITY FULL;
ALTER TABLE public.tareas REPLICA IDENTITY FULL;
ALTER TABLE public.recursos REPLICA IDENTITY FULL;
ALTER TABLE public.personal_usuarios REPLICA IDENTITY FULL;
ALTER TABLE public.configuracion_mensajes REPLICA IDENTITY FULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'areas_priorizadas'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.areas_priorizadas;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'tareas'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.tareas;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'recursos'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.recursos;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'personal_usuarios'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.personal_usuarios;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'configuracion_mensajes'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.configuracion_mensajes;
    END IF;
END $$;

-- ==============================================================================
-- TABLA 6: inventario_equipos (Inventario de Equipos GPS / Hardware y Accesorios)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.inventario_equipos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tipo_equipo TEXT NOT NULL,                      -- Tipo de equipo predefinido (ej. FMB920, CABLES)
    modo TEXT NOT NULL DEFAULT 'serial'
        CHECK (modo IN ('serial', 'cantidad')),     -- 'serial' = Con IMEI/Serie | 'cantidad' = Solo cantidad
    imei TEXT NOT NULL DEFAULT '-',                 -- IMEI/Serie del equipo, o '-' si es por cantidad
    fecha_ingreso DATE NOT NULL DEFAULT CURRENT_DATE, -- Fecha de ingreso al inventario
    codigo TEXT NOT NULL DEFAULT '',                -- Código automático o manual (COD.00001)
    estado TEXT NOT NULL DEFAULT 'Disponible'
        CHECK (estado IN ('Disponible', 'Asignado')), -- 'Disponible' (Verde) | 'Asignado' (Rojo)
    cantidad_disponible INTEGER NOT NULL DEFAULT 1, -- Unidades sin asignar (Verde)
    cantidad_asignada INTEGER NOT NULL DEFAULT 0,   -- Unidades utilizadas/asignadas (Rojo)
    placa TEXT NOT NULL DEFAULT '',                 -- Placa asignada cuando pasa a utilizado/asignado
    cliente TEXT NOT NULL DEFAULT '',               -- Cliente asignado cuando pasa a utilizado/asignado
    fecha_asignacion DATE DEFAULT NULL,             -- Fecha en que fue asignado (define mes actual vs histórico)
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Migración idempotente por si la tabla inventario_equipos ya fue creada previamente:
ALTER TABLE public.inventario_equipos ADD COLUMN IF NOT EXISTS modo TEXT NOT NULL DEFAULT 'serial';
ALTER TABLE public.inventario_equipos ADD COLUMN IF NOT EXISTS estado TEXT NOT NULL DEFAULT 'Disponible';
ALTER TABLE public.inventario_equipos ADD COLUMN IF NOT EXISTS cantidad_disponible INTEGER NOT NULL DEFAULT 1;
ALTER TABLE public.inventario_equipos ADD COLUMN IF NOT EXISTS cantidad_asignada INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.inventario_equipos ADD COLUMN IF NOT EXISTS placa TEXT NOT NULL DEFAULT '';
ALTER TABLE public.inventario_equipos ADD COLUMN IF NOT EXISTS cliente TEXT NOT NULL DEFAULT '';
ALTER TABLE public.inventario_equipos ADD COLUMN IF NOT EXISTS fecha_asignacion DATE DEFAULT NULL;

CREATE INDEX IF NOT EXISTS idx_inventario_equipos_tipo_fecha
    ON public.inventario_equipos (tipo_equipo, estado, fecha_ingreso DESC);

CREATE INDEX IF NOT EXISTS idx_inventario_equipos_imei
    ON public.inventario_equipos (imei);

CREATE INDEX IF NOT EXISTS idx_inventario_equipos_busqueda_trgm
    ON public.inventario_equipos
    USING GIN ((tipo_equipo || ' ' || imei || ' ' || COALESCE(codigo, '') || ' ' || COALESCE(placa, '') || ' ' || COALESCE(cliente, '')) gin_trgm_ops);

DROP TRIGGER IF EXISTS set_updated_at_inventario_equipos ON public.inventario_equipos;
CREATE TRIGGER set_updated_at_inventario_equipos
    BEFORE UPDATE ON public.inventario_equipos
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

GRANT ALL ON TABLE public.inventario_equipos TO anon, authenticated, service_role;
ALTER TABLE public.inventario_equipos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Permitir acceso completo a inventario_equipos" ON public.inventario_equipos;
CREATE POLICY "Permitir acceso completo a inventario_equipos"
    ON public.inventario_equipos
    FOR ALL
    USING (true)
    WITH CHECK (true);

ALTER TABLE public.inventario_equipos REPLICA IDENTITY FULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'inventario_equipos'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.inventario_equipos;
    END IF;
END $$;

-- Registro inicial para tipos de equipo predefinidos en Inventario (Con IMEI/Serie y Solo Cantidad)
INSERT INTO public.configuracion_mensajes (id, titulo, mensaje, descripcion)
VALUES (
    'inventario_tipos_equipo',
    'Tipos de Equipo Predefinidos (Inventario)',
    '{"tipos":[{"nombre":"FMB920","modo":"serial"},{"nombre":"FMC920","modo":"serial"},{"nombre":"FMC130","modo":"serial"},{"nombre":"FTC134","modo":"serial"},{"nombre":"EYE SENSOR","modo":"serial"},{"nombre":"SENSOR TEMP","modo":"serial"},{"nombre":"CABLES","modo":"cantidad"},{"nombre":"CAMARA BALA","modo":"cantidad"},{"nombre":"DASH CAM","modo":"cantidad"},{"nombre":"VARILLAS","modo":"cantidad"},{"nombre":"SD","modo":"cantidad"}]}',
    'Catálogo de tipos de equipo con modo de control (serial o cantidad)'
)
ON CONFLICT (id) DO NOTHING;
