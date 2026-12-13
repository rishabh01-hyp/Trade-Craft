-- MySQL 8.0.16+ (enforced CHECK constraints); InnoDB for atomic writes and row locks.
CREATE TABLE IF NOT EXISTS schema_migrations (version INT PRIMARY KEY) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS campuses (id VARCHAR(60) PRIMARY KEY, name VARCHAR(100) NOT NULL UNIQUE) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS departments (name VARCHAR(60) PRIMARY KEY) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS students (
  id VARCHAR(100) PRIMARY KEY, name VARCHAR(100) NOT NULL CHECK (CHAR_LENGTH(TRIM(name)) BETWEEN 3 AND 100),
  campus VARCHAR(60) NOT NULL, department VARCHAR(60) NOT NULL,
  bio VARCHAR(1000) NOT NULL DEFAULT '', study_year VARCHAR(30) NOT NULL DEFAULT '',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (campus) REFERENCES campuses(id), FOREIGN KEY (department) REFERENCES departments(name)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS accounts (
  roll_no CHAR(10) PRIMARY KEY, student_id VARCHAR(100) NOT NULL UNIQUE,
  email VARCHAR(254) NOT NULL UNIQUE, password_hash VARCHAR(200) NOT NULL,
  FOREIGN KEY (student_id) REFERENCES students(id)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS login_sessions (
  token_hash CHAR(64) PRIMARY KEY, roll_no CHAR(10) NOT NULL,
  expires_at DATETIME NOT NULL, INDEX (expires_at),
  FOREIGN KEY (roll_no) REFERENCES accounts(roll_no) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS skills (
  id VARCHAR(60) PRIMARY KEY, name VARCHAR(60) NOT NULL,
  CHECK (CHAR_LENGTH(TRIM(name)) BETWEEN 2 AND 60), CHECK (id = LOWER(TRIM(name)))
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS student_skills (
  student_id VARCHAR(100), skill_id VARCHAR(60), kind VARCHAR(10),
  PRIMARY KEY (student_id, skill_id, kind), CHECK (kind IN ('teaches','learning')),
  FOREIGN KEY (student_id) REFERENCES students(id), FOREIGN KEY (skill_id) REFERENCES skills(id)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS teaching_modes (
  student_id VARCHAR(100), mode VARCHAR(30), PRIMARY KEY (student_id, mode),
  CHECK (mode IN ('Google Meet','Zoom','In person','Live chat')),
  FOREIGN KEY (student_id) REFERENCES students(id)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS availability_labels (
  student_id VARCHAR(100), label VARCHAR(100), PRIMARY KEY (student_id, label),
  FOREIGN KEY (student_id) REFERENCES students(id)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS bookings (
  id CHAR(36) PRIMARY KEY, learner_id VARCHAR(100) NOT NULL,
  teacher_id VARCHAR(100) NOT NULL, skill_id VARCHAR(60) NOT NULL,
  mode VARCHAR(30) NOT NULL, starts_at DATETIME NOT NULL,
  status VARCHAR(10) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed','completed','cancelled','expired')),
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  -- MySQL has no partial indexes. UNIQUE permits repeated NULLs for inactive slots.
  learner_slot VARCHAR(19) GENERATED ALWAYS AS (CASE WHEN status IN ('pending','confirmed') THEN CAST(starts_at AS CHAR(19)) ELSE NULL END) VIRTUAL,
  teacher_slot VARCHAR(19) GENERATED ALWAYS AS (CASE WHEN status = 'confirmed' THEN CAST(starts_at AS CHAR(19)) ELSE NULL END) VIRTUAL,
  UNIQUE KEY learner_active_slot (learner_id, learner_slot), UNIQUE KEY teacher_confirmed_slot (teacher_id, teacher_slot),
  INDEX bookings_pending (status, starts_at),
  CHECK (learner_id <> teacher_id), FOREIGN KEY (learner_id) REFERENCES students(id),
  FOREIGN KEY (skill_id) REFERENCES skills(id), FOREIGN KEY (teacher_id, mode) REFERENCES teaching_modes(student_id, mode)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS reviews (
  booking_id CHAR(36) PRIMARY KEY, rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment VARCHAR(2000) NOT NULL CHECK (CHAR_LENGTH(TRIM(comment)) > 0),
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (booking_id) REFERENCES bookings(id)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS booking_audit (
  id BIGINT AUTO_INCREMENT PRIMARY KEY, booking_id CHAR(36) NOT NULL,
  old_status VARCHAR(10), new_status VARCHAR(10) NOT NULL, old_start DATETIME, new_start DATETIME NOT NULL,
  changed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (booking_id) REFERENCES bookings(id)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS inactivity_flags (
  student_id VARCHAR(100), scan_date DATE, inactive_days INT NOT NULL CHECK (inactive_days >= 0),
  PRIMARY KEY (student_id, scan_date), FOREIGN KEY (student_id) REFERENCES students(id)
) ENGINE=InnoDB;
