CREATE TABLE caregivers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT,
  shift TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE lots (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  breed TEXT,
  entry_date TEXT,
  location TEXT,
  notes TEXT
);

CREATE TABLE hens (
  id TEXT PRIMARY KEY,
  ring_number TEXT NOT NULL UNIQUE,
  birth_date TEXT,
  entry_date TEXT NOT NULL,
  lot_id TEXT REFERENCES lots(id),
  breed TEXT,
  initial_weight REAL,
  current_weight REAL,
  health_status TEXT NOT NULL DEFAULT 'Sana',
  productive_status TEXT NOT NULL DEFAULT 'Activa',
  location TEXT,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE inventory_movements (
  id TEXT PRIMARY KEY,
  movement_date TEXT NOT NULL,
  movement_time TEXT,
  movement_type TEXT NOT NULL CHECK (movement_type IN ('Alta', 'Baja')),
  cause TEXT NOT NULL,
  quantity INTEGER NOT NULL,
  caregiver_id TEXT REFERENCES caregivers(id),
  evidence_url TEXT,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE egg_production (
  id TEXT PRIMARY KEY,
  production_date TEXT NOT NULL,
  scope TEXT NOT NULL CHECK (scope IN ('Gallina', 'Lote')),
  hen_id TEXT REFERENCES hens(id),
  lot_id TEXT REFERENCES lots(id),
  egg_count INTEGER NOT NULL DEFAULT 0,
  caregiver_id TEXT REFERENCES caregivers(id),
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE health_events (
  id TEXT PRIMARY KEY,
  hen_id TEXT NOT NULL REFERENCES hens(id),
  event_date TEXT NOT NULL,
  disease TEXT,
  diagnosis TEXT NOT NULL,
  treatment TEXT,
  recovery_date TEXT,
  veterinarian_notes TEXT,
  status TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE vaccines (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  dose TEXT,
  default_interval_days INTEGER,
  notes TEXT
);

CREATE TABLE vaccination_events (
  id TEXT PRIMARY KEY,
  vaccine_id TEXT NOT NULL REFERENCES vaccines(id),
  application_date TEXT NOT NULL,
  next_application_date TEXT,
  dose TEXT,
  caregiver_id TEXT REFERENCES caregivers(id),
  lot_id TEXT REFERENCES lots(id),
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE vaccination_hens (
  vaccination_event_id TEXT NOT NULL REFERENCES vaccination_events(id),
  hen_id TEXT NOT NULL REFERENCES hens(id),
  PRIMARY KEY (vaccination_event_id, hen_id)
);

CREATE TABLE medicines (
  id TEXT PRIMARY KEY,
  product TEXT NOT NULL,
  brand TEXT,
  lot_code TEXT,
  purchase_date TEXT,
  expiry_date TEXT NOT NULL,
  min_stock REAL NOT NULL DEFAULT 0,
  notes TEXT
);

CREATE TABLE medicine_movements (
  id TEXT PRIMARY KEY,
  medicine_id TEXT NOT NULL REFERENCES medicines(id),
  movement_date TEXT NOT NULL,
  movement_type TEXT NOT NULL CHECK (movement_type IN ('Entrada', 'Salida')),
  quantity REAL NOT NULL,
  caregiver_id TEXT REFERENCES caregivers(id),
  notes TEXT
);

CREATE TABLE feed_items (
  id TEXT PRIMARY KEY,
  feed_type TEXT NOT NULL,
  supplier TEXT,
  min_stock REAL NOT NULL DEFAULT 0,
  notes TEXT
);

CREATE TABLE feed_movements (
  id TEXT PRIMARY KEY,
  feed_item_id TEXT NOT NULL REFERENCES feed_items(id),
  movement_date TEXT NOT NULL,
  movement_type TEXT NOT NULL CHECK (movement_type IN ('Entrada', 'Salida', 'Consumo')),
  quantity_kg REAL NOT NULL,
  lot_id TEXT REFERENCES lots(id),
  caregiver_id TEXT REFERENCES caregivers(id),
  notes TEXT
);

CREATE TABLE farm_events (
  id TEXT PRIMARY KEY,
  event_date TEXT NOT NULL,
  event_type TEXT NOT NULL,
  hen_id TEXT REFERENCES hens(id),
  lot_id TEXT REFERENCES lots(id),
  caregiver_id TEXT REFERENCES caregivers(id),
  severity TEXT,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE reports (
  id TEXT PRIMARY KEY,
  report_type TEXT NOT NULL CHECK (report_type IN ('Diario', 'Semanal', 'Mensual', 'Anual')),
  period_start TEXT NOT NULL,
  period_end TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  generated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_hens_ring ON hens(ring_number);
CREATE INDEX idx_production_date ON egg_production(production_date);
CREATE INDEX idx_health_hen ON health_events(hen_id);
CREATE INDEX idx_vaccination_next ON vaccination_events(next_application_date);
CREATE INDEX idx_medicine_expiry ON medicines(expiry_date);
