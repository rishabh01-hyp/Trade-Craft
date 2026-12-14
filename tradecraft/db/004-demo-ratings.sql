-- Installed by server/database.mjs as migration version 2.
-- Sample scores are separate from reviews and do not count as completed sessions.
CREATE TABLE IF NOT EXISTS demo_ratings (
  student_id VARCHAR(100) PRIMARY KEY,
  teaching_rating DECIMAL(2,1) NOT NULL CHECK (teaching_rating BETWEEN 1 AND 5),
  learning_rating DECIMAL(2,1) NOT NULL CHECK (learning_rating BETWEEN 1 AND 5),
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
) ENGINE=InnoDB;
