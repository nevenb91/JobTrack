-- Import into the MariaDB database created for JobTrack.
CREATE TABLE IF NOT EXISTS users (
  id CHAR(36) NOT NULL,
  name VARCHAR(80) NOT NULL,
  email VARCHAR(254) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  skills_text TEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY users_email_unique (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS applications (
  id CHAR(36) NOT NULL,
  user_id CHAR(36) NOT NULL,
  company VARCHAR(120) NOT NULL,
  position VARCHAR(160) NOT NULL,
  job_url VARCHAR(1000) NOT NULL DEFAULT '',
  applied_on DATE NULL,
  status ENUM('SAVED','APPLIED','SCREENING','INTERVIEW','OFFER','REJECTED','WITHDRAWN') NOT NULL DEFAULT 'APPLIED',
  salary VARCHAR(100) NOT NULL DEFAULT '',
  follow_up_on DATE NULL,
  interview_notes TEXT NOT NULL,
  notes TEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY applications_user_status_idx (user_id, status),
  KEY applications_user_followup_idx (user_id, follow_up_on),
  KEY applications_user_applied_idx (user_id, applied_on),
  CONSTRAINT applications_user_fk FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
