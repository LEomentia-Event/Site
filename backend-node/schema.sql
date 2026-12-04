-- Léomentia Event — schéma MySQL (remplace les collections MongoDB d'origine)
-- Compatible MySQL 8 / MariaDB 10.4+ (celui inclus dans les hébergements Hostinger).
-- Import : mysql -u USER -p DB_NAME < schema.sql  (ou via phpMyAdmin dans hPanel)

CREATE TABLE IF NOT EXISTS users (
  id            CHAR(36)      PRIMARY KEY,
  email         VARCHAR(190)  NOT NULL UNIQUE,
  password_hash VARCHAR(255)  NOT NULL,
  name          VARCHAR(120)  NOT NULL DEFAULT 'Admin',
  role          VARCHAR(30)   NOT NULL DEFAULT 'admin',
  created_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS login_attempts (
  identifier  VARCHAR(255) PRIMARY KEY,
  count       INT          NOT NULL DEFAULT 0,
  last        DATETIME     NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS contacts (
  id                  CHAR(36)     PRIMARY KEY,
  name                VARCHAR(190) NOT NULL,
  email               VARCHAR(190) NOT NULL,
  phone               VARCHAR(60),
  wedding_date        VARCHAR(60),
  wedding_location    VARCHAR(190),
  guest_count         VARCHAR(60),
  source              VARCHAR(120),
  message             TEXT         NOT NULL,
  created_at          DATETIME     NOT NULL,
  reminder_due_at     DATETIME     NOT NULL,
  questionnaire_completed TINYINT(1) NOT NULL DEFAULT 0,
  reminder_sent       TINYINT(1)   NOT NULL DEFAULT 0,
  reminder_sent_at    DATETIME     NULL,
  reminder_attempts   INT          NOT NULL DEFAULT 0,
  email_sent          TINYINT(1)   NOT NULL DEFAULT 0,
  client_email_sent   TINYINT(1)   NOT NULL DEFAULT 0,
  INDEX idx_email (email),
  INDEX idx_reminder (reminder_due_at, reminder_sent, questionnaire_completed)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS questionnaire_responses (
  email       VARCHAR(190) PRIMARY KEY,
  at          DATETIME     NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS cron_runs (
  id    VARCHAR(190) PRIMARY KEY,
  at    DATETIME     NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS testimonials (
  id            CHAR(36)     PRIMARY KEY,
  couple_names  VARCHAR(190) NOT NULL,
  wedding_date  VARCHAR(60)  NOT NULL,
  content       TEXT         NOT NULL,
  rating        INT          NOT NULL DEFAULT 5,
  image_url     VARCHAR(500),
  is_featured   TINYINT(1)   NOT NULL DEFAULT 0,
  created_at    DATETIME     NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS blog_posts (
  id                CHAR(36)     PRIMARY KEY,
  title             VARCHAR(255) NOT NULL,
  slug              VARCHAR(190) NOT NULL UNIQUE,
  excerpt           TEXT,
  content           LONGTEXT,
  image_url         VARCHAR(500),
  category          VARCHAR(120),
  author            VARCHAR(120) NOT NULL DEFAULT 'Virginie',
  is_published      TINYINT(1)   NOT NULL DEFAULT 1,
  post_type         VARCHAR(30)  NOT NULL DEFAULT 'article',
  couple_names      VARCHAR(190),
  location          VARCHAR(190),
  venue             VARCHAR(190),
  event_date        VARCHAR(60),
  prestations       JSON,
  gallery_images    JSON,
  drive_folder_id   VARCHAR(190),
  meta_description  VARCHAR(255),
  focus_keyword     VARCHAR(190),
  faq               JSON,
  instagram_url     VARCHAR(500),
  showcase_hotspot  VARCHAR(60) NULL UNIQUE,
  created_at        DATETIME NOT NULL,
  updated_at        DATETIME NULL,
  INDEX idx_published (is_published)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS gallery (
  id            CHAR(36)     PRIMARY KEY,
  title         VARCHAR(190) NOT NULL,
  description   TEXT,
  image_url     VARCHAR(500) NOT NULL,
  category      VARCHAR(120) NOT NULL,
  is_featured   TINYINT(1)   NOT NULL DEFAULT 0,
  `order`       INT          NOT NULL DEFAULT 0,
  created_at    DATETIME     NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS album_covers (
  album_id  VARCHAR(190) PRIMARY KEY,
  image_id  VARCHAR(190) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Petite table clé/valeur générique (remplace la collection Mongo "settings")
-- utilisée pour l'ordre des albums (`album_order`) et la version du snapshot de contenu.
CREATE TABLE IF NOT EXISTS settings (
  `key`     VARCHAR(190) PRIMARY KEY,
  value     JSON NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS manual_google_reviews (
  id              VARCHAR(30) PRIMARY KEY DEFAULT 'leomentia',
  rating          DECIMAL(2,1) NOT NULL DEFAULT 5.0,
  total_ratings   INT NOT NULL DEFAULT 0,
  google_maps_uri VARCHAR(500),
  reviews         JSON
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS ai_jobs (
  id          CHAR(36)     PRIMARY KEY,
  status      VARCHAR(30)  NOT NULL DEFAULT 'running',
  post_id     CHAR(36)     NULL,
  error       VARCHAR(500) NULL,
  created_at  DATETIME     NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Guide « Rétroplanning de mariage » offert contre l'email + séquence de 4 emails.
CREATE TABLE IF NOT EXISTS guide_leads (
  id            CHAR(36)     PRIMARY KEY,
  first_name    VARCHAR(120) NOT NULL,
  email         VARCHAR(190) NOT NULL UNIQUE,
  source_page   VARCHAR(190),
  token         CHAR(36)     NOT NULL,
  step          INT          NOT NULL DEFAULT 0,
  next_send_at  DATETIME     NULL,
  attempts      INT          NOT NULL DEFAULT 0,
  unsubscribed  TINYINT(1)   NOT NULL DEFAULT 0,
  converted     TINYINT(1)   NOT NULL DEFAULT 0,
  created_at    DATETIME     NOT NULL,
  updated_at    DATETIME     NOT NULL,
  INDEX idx_guide_due (next_send_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
;

-- Double authentification de l'espace admin : code à 6 chiffres envoyé par email
-- après le mot de passe (seule l'empreinte du code est stockée).
CREATE TABLE IF NOT EXISTS admin_otp (
  id          CHAR(36)     PRIMARY KEY,
  email       VARCHAR(190) NOT NULL,
  code_hash   CHAR(64)     NOT NULL,
  attempts    INT          NOT NULL DEFAULT 0,
  used        TINYINT(1)   NOT NULL DEFAULT 0,
  expires_at  DATETIME     NOT NULL,
  created_at  DATETIME     NOT NULL,
  INDEX idx_admin_otp_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
