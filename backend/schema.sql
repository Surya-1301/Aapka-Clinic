-- Azure SQL Database schema for Aapka Clinic (shared across all shards)

IF OBJECT_ID('dbo.settings', 'U') IS NULL
CREATE TABLE dbo.settings (
  id INT NOT NULL PRIMARY KEY,
  clinic_name NVARCHAR(200) NOT NULL,
  online_token_enabled BIT NOT NULL DEFAULT 1,
  token_limit INT NOT NULL DEFAULT 60,
  opd_timing NVARCHAR(100) NOT NULL
);

IF OBJECT_ID('dbo.clinics', 'U') IS NULL
CREATE TABLE dbo.clinics (
  id NVARCHAR(64) NOT NULL PRIMARY KEY,
  name NVARCHAR(200) NOT NULL,
  specialty NVARCHAR(200) NULL,
  address NVARCHAR(300) NULL,
  phone NVARCHAR(32) NULL,
  opd_timing NVARCHAR(100) NULL,
  token_limit INT NOT NULL DEFAULT 60,
  online_token_enabled BIT NOT NULL DEFAULT 1,
  about NVARCHAR(MAX) NULL
);

IF OBJECT_ID('dbo.doctors', 'U') IS NULL
CREATE TABLE dbo.doctors (
  id NVARCHAR(64) NOT NULL PRIMARY KEY,
  clinic_id NVARCHAR(64) NOT NULL,
  name NVARCHAR(200) NOT NULL,
  opd_name NVARCHAR(200) NOT NULL,
  timing NVARCHAR(100) NOT NULL,
  avg_consult_mins INT NOT NULL DEFAULT 5,
  active BIT NOT NULL DEFAULT 1
);

IF OBJECT_ID('dbo.staff', 'U') IS NULL
CREATE TABLE dbo.staff (
  id NVARCHAR(64) NOT NULL PRIMARY KEY,
  name NVARCHAR(200) NOT NULL,
  phone NVARCHAR(32) NOT NULL,
  email NVARCHAR(255) NOT NULL,
  role NVARCHAR(64) NOT NULL,
  doctor_id NVARCHAR(64) NULL,
  password_hash NVARCHAR(255) NULL
);

IF OBJECT_ID('dbo.patients', 'U') IS NULL
CREATE TABLE dbo.patients (
  id NVARCHAR(64) NOT NULL PRIMARY KEY,
  name NVARCHAR(200) NOT NULL,
  phone NVARCHAR(32) NOT NULL
);

IF OBJECT_ID('dbo.visits', 'U') IS NULL
CREATE TABLE dbo.visits (
  id NVARCHAR(64) NOT NULL PRIMARY KEY,
  patient_id NVARCHAR(64) NOT NULL,
  date_label NVARCHAR(64) NOT NULL,
  summary NVARCHAR(500) NOT NULL,
  notes NVARCHAR(MAX) NULL,
  advice NVARCHAR(MAX) NULL,
  attachments_json NVARCHAR(MAX) NOT NULL DEFAULT '[]',
  created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);

IF OBJECT_ID('dbo.tokens', 'U') IS NULL
CREATE TABLE dbo.tokens (
  id NVARCHAR(64) NOT NULL PRIMARY KEY,
  number INT NOT NULL,
  patient_id NVARCHAR(64) NOT NULL,
  patient_name NVARCHAR(200) NOT NULL,
  phone NVARCHAR(32) NOT NULL,
  clinic_id NVARCHAR(64) NOT NULL,
  doctor_id NVARCHAR(64) NOT NULL,
  opd_name NVARCHAR(200) NOT NULL,
  day NVARCHAR(32) NOT NULL,
  source NVARCHAR(32) NOT NULL,
  status NVARCHAR(32) NOT NULL,
  arrived BIT NOT NULL DEFAULT 0,
  estimated_time NVARCHAR(64) NULL,
  created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);

-- Persistent shard directory (stored on primary shard-0)
-- Maps patient keys and token IDs to their assigned shard so adding new shards never orphans existing records
IF OBJECT_ID('dbo.shard_directory', 'U') IS NULL
CREATE TABLE dbo.shard_directory (
  entity_type NVARCHAR(32) NOT NULL,
  entity_key NVARCHAR(128) NOT NULL,
  shard_id NVARCHAR(32) NOT NULL,
  created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
  CONSTRAINT PK_shard_directory PRIMARY KEY (entity_type, entity_key)
);

-- Persist clinic membership for newly created staff accounts.
IF COL_LENGTH('dbo.staff', 'clinic_id') IS NULL
ALTER TABLE dbo.staff ADD clinic_id NVARCHAR(64) NULL;

-- Call / IVR booking configuration on settings
IF COL_LENGTH('dbo.settings', 'call_booking_enabled') IS NULL
ALTER TABLE dbo.settings ADD call_booking_enabled BIT NOT NULL DEFAULT 1;

IF COL_LENGTH('dbo.settings', 'call_booking_phone') IS NULL
ALTER TABLE dbo.settings ADD call_booking_phone NVARCHAR(32) NULL;

IF COL_LENGTH('dbo.settings', 'call_booking_webhook_secret') IS NULL
ALTER TABLE dbo.settings ADD call_booking_webhook_secret NVARCHAR(128) NULL;

IF COL_LENGTH('dbo.clinics', 'call_booking_phone') IS NULL
ALTER TABLE dbo.clinics ADD call_booking_phone NVARCHAR(32) NULL;

IF COL_LENGTH('dbo.clinics', 'email') IS NULL
ALTER TABLE dbo.clinics ADD email NVARCHAR(255) NULL;

-- Call / IVR booking log
IF OBJECT_ID('dbo.call_bookings', 'U') IS NULL
CREATE TABLE dbo.call_bookings (
  id NVARCHAR(64) NOT NULL PRIMARY KEY,
  clinic_id NVARCHAR(64) NULL,
  doctor_id NVARCHAR(64) NULL,
  token_id NVARCHAR(64) NULL,
  token_number INT NULL,
  patient_name NVARCHAR(200) NULL,
  caller_phone NVARCHAR(32) NOT NULL,
  provider NVARCHAR(32) NOT NULL DEFAULT 'webhook',
  external_call_id NVARCHAR(128) NULL,
  transcript NVARCHAR(MAX) NULL,
  status NVARCHAR(32) NOT NULL,
  error_message NVARCHAR(500) NULL,
  created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);
