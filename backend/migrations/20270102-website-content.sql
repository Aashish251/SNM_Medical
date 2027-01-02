-- One contact row owns an immutable snapshot. Publishing only changes which
-- snapshot the newest history entry points to. No live rows are overwritten.
CREATE TABLE IF NOT EXISTS website_contact (
  version_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  address VARCHAR(600) NOT NULL,
  phone VARCHAR(40) NOT NULL,
  email VARCHAR(254) NOT NULL,
  map_url VARCHAR(2000) NOT NULL,
  active_samagam_id VARCHAR(80),
  featured_quote_id VARCHAR(80),
  PRIMARY KEY (version_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS website_banners (
  version_id BIGINT UNSIGNED NOT NULL,
  sort_order SMALLINT UNSIGNED NOT NULL,
  item_id VARCHAR(80) NOT NULL,
  image_url VARCHAR(600) NOT NULL,
  alt VARCHAR(250) NOT NULL,
  visible BOOLEAN NOT NULL,
  PRIMARY KEY (version_id, sort_order),
  UNIQUE (version_id, item_id),
  FOREIGN KEY (version_id) REFERENCES website_contact(version_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS website_about (
  version_id BIGINT UNSIGNED NOT NULL,
  sort_order SMALLINT UNSIGNED NOT NULL,
  item_id VARCHAR(80) NOT NULL,
  image_url VARCHAR(600) NOT NULL,
  title VARCHAR(180) NOT NULL,
  content TEXT NOT NULL,
  PRIMARY KEY (version_id, sort_order),
  UNIQUE (version_id, item_id),
  FOREIGN KEY (version_id) REFERENCES website_contact(version_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS website_samagams (
  version_id BIGINT UNSIGNED NOT NULL,
  sort_order SMALLINT UNSIGNED NOT NULL,
  item_id VARCHAR(80) NOT NULL,
  title VARCHAR(180) NOT NULL,
  subtitle VARCHAR(300) NOT NULL,
  blood_donation BOOLEAN NOT NULL,
  health_checkups BOOLEAN NOT NULL,
  PRIMARY KEY (version_id, sort_order),
  UNIQUE (version_id, item_id),
  FOREIGN KEY (version_id) REFERENCES website_contact(version_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS website_quotes (
  version_id BIGINT UNSIGNED NOT NULL,
  placement ENUM('home','first','second') NOT NULL,
  sort_order SMALLINT UNSIGNED NOT NULL,
  item_id VARCHAR(80),
  quote_text VARCHAR(1200) NOT NULL,
  source VARCHAR(180) NOT NULL,
  PRIMARY KEY (version_id, placement, sort_order),
  UNIQUE (version_id, item_id),
  FOREIGN KEY (version_id) REFERENCES website_contact(version_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS website_content_history (
  revision BIGINT UNSIGNED NOT NULL,
  operation ENUM('import','draft','publish','restore') NOT NULL,
  editor_id BIGINT UNSIGNED,
  changed_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  draft_id BIGINT UNSIGNED,
  published_id BIGINT UNSIGNED,
  previous_id BIGINT UNSIGNED,
  can_restore BOOLEAN NOT NULL,
  PRIMARY KEY (revision),
  FOREIGN KEY (draft_id) REFERENCES website_contact(version_id),
  FOREIGN KEY (published_id) REFERENCES website_contact(version_id),
  FOREIGN KEY (previous_id) REFERENCES website_contact(version_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
