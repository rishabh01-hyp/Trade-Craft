DELIMITER $$
DROP TRIGGER IF EXISTS validate_account_email$$
CREATE TRIGGER validate_account_email BEFORE INSERT ON accounts FOR EACH ROW
BEGIN
  SET NEW.email = LOWER(TRIM(NEW.email));
  IF NEW.roll_no NOT REGEXP '^[0-9]{10}$' OR
      NEW.email NOT REGEXP '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]{2,}$' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Enter a valid roll number and email address.';
  END IF;
END$$
DROP TRIGGER IF EXISTS validate_account_email_update$$
CREATE TRIGGER validate_account_email_update BEFORE UPDATE ON accounts FOR EACH ROW
BEGIN
  SET NEW.email = LOWER(TRIM(NEW.email));
  IF NEW.roll_no NOT REGEXP '^[0-9]{10}$' OR
      NEW.email NOT REGEXP '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]{2,}$' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Enter a valid roll number and email address.';
  END IF;
END$$

DROP PROCEDURE IF EXISTS save_skill$$
CREATE PROCEDURE save_skill(IN p_student VARCHAR(100), IN p_name VARCHAR(60), IN p_kind VARCHAR(10), IN p_add BOOLEAN)
BEGIN
  IF p_add THEN
    INSERT INTO skills VALUES (LOWER(TRIM(p_name)), TRIM(p_name)) ON DUPLICATE KEY UPDATE id = id;
    INSERT INTO student_skills VALUES (p_student, LOWER(TRIM(p_name)), p_kind) ON DUPLICATE KEY UPDATE kind = kind;
  ELSE
    DELETE FROM student_skills WHERE student_id = p_student AND skill_id = LOWER(TRIM(p_name)) AND kind = p_kind;
  END IF;
END$$

DROP PROCEDURE IF EXISTS register_student$$
CREATE PROCEDURE register_student(IN p_roll CHAR(10), IN p_name VARCHAR(100), IN p_email VARCHAR(254), IN p_hash VARCHAR(200),
  IN p_campus VARCHAR(60), IN p_department VARCHAR(60), IN p_bio VARCHAR(1000), IN p_skills JSON)
BEGIN
  DECLARE v_student VARCHAR(100) DEFAULT UUID();
  DECLARE i INT DEFAULT 0;
  DECLARE EXIT HANDLER FOR 1062 SIGNAL SQLSTATE '23000' SET MYSQL_ERRNO = 1062,
    MESSAGE_TEXT = 'That roll number or email is already registered.';
  IF p_skills IS NULL OR JSON_TYPE(p_skills) <> 'ARRAY' OR JSON_LENGTH(p_skills) NOT BETWEEN 1 AND 5 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Choose one to five teaching skills.';
  END IF;
  INSERT INTO students(id, name, campus, department, bio) VALUES (v_student, TRIM(p_name), p_campus, p_department, p_bio);
  INSERT INTO accounts VALUES (p_roll, v_student, p_email, p_hash);
  INSERT INTO teaching_modes VALUES (v_student, 'Google Meet'), (v_student, 'In person');
  WHILE i < JSON_LENGTH(p_skills) DO
    CALL save_skill(v_student, JSON_UNQUOTE(JSON_EXTRACT(p_skills, CONCAT('$[', i, ']'))), 'teaches', TRUE);
    SET i = i + 1;
  END WHILE;
END$$

DROP TRIGGER IF EXISTS validate_booking_insert$$
CREATE TRIGGER validate_booking_insert BEFORE INSERT ON bookings FOR EACH ROW
BEGIN
  IF NEW.status <> 'pending' OR NOT EXISTS (SELECT 1 FROM student_skills
      WHERE student_id = NEW.teacher_id AND skill_id = NEW.skill_id AND kind = 'teaches' FOR SHARE) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Choose a skill offered by this teacher.';
  END IF;
  IF NEW.starts_at <= CURRENT_TIMESTAMP THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Choose a future date and time.';
  END IF;
END$$
DROP TRIGGER IF EXISTS validate_booking_change$$
CREATE TRIGGER validate_booking_change BEFORE UPDATE ON bookings FOR EACH ROW
BEGIN
  IF (NEW.id, NEW.learner_id, NEW.teacher_id, NEW.skill_id, NEW.mode, NEW.created_at) <>
     (OLD.id, OLD.learner_id, OLD.teacher_id, OLD.skill_id, OLD.mode, OLD.created_at) OR NOT (
     (OLD.status = 'pending' AND NEW.status IN ('confirmed','cancelled','expired') AND OLD.starts_at = NEW.starts_at) OR
     (OLD.status = 'confirmed' AND NEW.status IN ('completed','cancelled') AND OLD.starts_at = NEW.starts_at) OR
     (OLD.status = 'confirmed' AND NEW.status = 'confirmed')) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Invalid booking change.';
  END IF;
  IF NEW.status IN ('pending','confirmed') AND NEW.starts_at <= CURRENT_TIMESTAMP THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Choose a future date and time.';
  END IF;
END$$

DROP PROCEDURE IF EXISTS request_booking$$
CREATE PROCEDURE request_booking(IN p_id CHAR(36), IN p_learner VARCHAR(100), IN p_teacher VARCHAR(100),
  IN p_skill VARCHAR(60), IN p_mode VARCHAR(30), IN p_start DATETIME)
BEGIN
  DECLARE EXIT HANDLER FOR 1062 SIGNAL SQLSTATE '23000' SET MYSQL_ERRNO = 1062, MESSAGE_TEXT = 'That time slot is already booked.';
  INSERT INTO bookings(id, learner_id, teacher_id, skill_id, mode, starts_at)
  VALUES (p_id, p_learner, p_teacher, LOWER(TRIM(p_skill)), p_mode, p_start);
END$$

DROP PROCEDURE IF EXISTS change_booking$$
CREATE PROCEDURE change_booking(IN p_student VARCHAR(100), IN p_id CHAR(36), IN p_action VARCHAR(20),
  IN p_start DATETIME, OUT p_status VARCHAR(10))
BEGIN
  DECLARE v_status VARCHAR(10) DEFAULT NULL;
  DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_status = NULL;
  DECLARE EXIT HANDLER FOR 1062 SIGNAL SQLSTATE '23000' SET MYSQL_ERRNO = 1062, MESSAGE_TEXT = 'That time slot is already booked.';
  SELECT status INTO v_status FROM bookings WHERE id = p_id AND learner_id = p_student FOR UPDATE;
  IF v_status IS NULL THEN SIGNAL SQLSTATE '45001' SET MESSAGE_TEXT = 'Booking not found.'; END IF;
  CASE p_action
    WHEN 'confirm' THEN
      IF v_status <> 'pending' THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Only pending sessions can be confirmed.'; END IF;
      SET p_status = 'confirmed';
    WHEN 'complete' THEN SET p_status = 'completed';
    WHEN 'cancel' THEN SET p_status = 'cancelled';
    WHEN 'reschedule' THEN
      IF v_status <> 'confirmed' OR p_start IS NULL THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Only confirmed sessions can be rescheduled.';
      END IF;
      SET p_status = v_status;
    ELSE SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Unknown booking action.';
  END CASE;
  UPDATE bookings SET status = p_status, starts_at = CASE WHEN p_action = 'reschedule' THEN p_start ELSE starts_at END
  WHERE id = p_id;
END$$

DROP TRIGGER IF EXISTS audit_booking_insert$$
CREATE TRIGGER audit_booking_insert AFTER INSERT ON bookings FOR EACH ROW
BEGIN
  INSERT INTO booking_audit(booking_id, new_status, new_start) VALUES (NEW.id, NEW.status, NEW.starts_at);
END$$
DROP TRIGGER IF EXISTS audit_booking_change$$
CREATE TRIGGER audit_booking_change AFTER UPDATE ON bookings FOR EACH ROW
BEGIN
  INSERT INTO booking_audit(booking_id, old_status, new_status, old_start, new_start)
  VALUES (NEW.id, OLD.status, NEW.status, OLD.starts_at, NEW.starts_at);
END$$

DROP TRIGGER IF EXISTS validate_review_booking$$
CREATE TRIGGER validate_review_booking BEFORE INSERT ON reviews FOR EACH ROW
BEGIN
  IF NOT EXISTS (SELECT 1 FROM bookings WHERE id = NEW.booking_id AND status = 'completed' FOR SHARE) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Only completed bookings can be reviewed.';
  END IF;
END$$
DROP TRIGGER IF EXISTS validate_review_booking_update$$
CREATE TRIGGER validate_review_booking_update BEFORE UPDATE ON reviews FOR EACH ROW
BEGIN
  IF NEW.booking_id <> OLD.booking_id THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'A review cannot move to another booking.'; END IF;
END$$

DROP PROCEDURE IF EXISTS submit_review$$
CREATE PROCEDURE submit_review(IN p_student VARCHAR(100), IN p_booking CHAR(36), IN p_rating INT, IN p_comment VARCHAR(2000))
BEGIN
  DECLARE v_id CHAR(36) DEFAULT NULL;
  DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_id = NULL;
  DECLARE EXIT HANDLER FOR 1062 SIGNAL SQLSTATE '23000' SET MYSQL_ERRNO = 1062, MESSAGE_TEXT = 'You already reviewed this session.';
  SELECT id INTO v_id FROM bookings WHERE id = p_booking AND learner_id = p_student FOR UPDATE;
  IF v_id IS NULL THEN SIGNAL SQLSTATE '45001' SET MESSAGE_TEXT = 'Booking not found.'; END IF;
  INSERT INTO reviews(booking_id, rating, comment) VALUES (p_booking, p_rating, TRIM(p_comment));
END$$

DROP PROCEDURE IF EXISTS expire_pending$$
CREATE PROCEDURE expire_pending(OUT p_count INT)
BEGIN
  DECLARE v_done BOOLEAN DEFAULT FALSE;
  DECLARE v_id CHAR(36);
  DECLARE pending CURSOR FOR SELECT id FROM bookings WHERE status = 'pending' AND starts_at <= CURRENT_TIMESTAMP ORDER BY id;
  DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_done = TRUE;
  SET p_count = 0;
  OPEN pending;
  expiry: LOOP
    FETCH pending INTO v_id;
    IF v_done THEN LEAVE expiry; END IF;
    UPDATE bookings SET status = 'expired' WHERE id = v_id AND status = 'pending' AND starts_at <= CURRENT_TIMESTAMP;
    SET p_count = p_count + ROW_COUNT();
  END LOOP;
  CLOSE pending;
END$$

DROP VIEW IF EXISTS teacher_portfolio$$
DROP FUNCTION IF EXISTS mentor_tier$$
CREATE FUNCTION mentor_tier(p_completed BIGINT) RETURNS VARCHAR(20) DETERMINISTIC NO SQL
RETURN CASE WHEN p_completed >= 10 THEN 'Experienced' WHEN p_completed >= 1 THEN 'Active' ELSE 'New' END$$
CREATE VIEW teacher_portfolio AS
SELECT s.id, s.name, c.name AS campus_name, d.name AS department,
  COUNT(CASE WHEN b.status = 'completed' THEN b.id END) AS completed_sessions,
  COUNT(r.booking_id) AS review_count, CAST(AVG(r.rating) AS DECIMAL(4,2)) AS average_rating,
  mentor_tier(COUNT(CASE WHEN b.status = 'completed' THEN b.id END)) AS tier
FROM students s JOIN campuses c ON c.id = s.campus JOIN departments d ON d.name = s.department
LEFT JOIN bookings b ON b.teacher_id = s.id LEFT JOIN reviews r ON r.booking_id = b.id
GROUP BY s.id, s.name, c.name, d.name$$

DROP PROCEDURE IF EXISTS scan_inactive$$
CREATE PROCEDURE scan_inactive(IN p_threshold INT, OUT p_count INT)
BEGIN
  DECLARE v_done BOOLEAN DEFAULT FALSE;
  DECLARE v_id VARCHAR(100);
  DECLARE v_days INT;
  DECLARE v_scan DATE DEFAULT CURRENT_DATE;
  DECLARE activity CURSOR FOR
    SELECT s.id, DATEDIFF(v_scan, GREATEST(s.created_at, COALESCE(MAX(b.created_at), s.created_at)))
    FROM accounts a JOIN students s ON s.id = a.student_id
    LEFT JOIN bookings b ON b.learner_id = s.id OR b.teacher_id = s.id GROUP BY s.id, s.created_at;
  DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_done = TRUE;
  IF p_threshold IS NULL OR p_threshold < 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Threshold must be nonnegative.';
  END IF;
  SET p_count = 0;
  OPEN activity;
  FETCH activity INTO v_id, v_days;
  WHILE NOT v_done DO
    IF v_days >= p_threshold THEN
      BEGIN
        DECLARE CONTINUE HANDLER FOR 1062 BEGIN END;
        INSERT INTO inactivity_flags(student_id, scan_date, inactive_days) VALUES (v_id, v_scan, v_days);
        IF ROW_COUNT() = 1 THEN SET p_count = p_count + 1; END IF;
      END;
    END IF;
    FETCH activity INTO v_id, v_days;
  END WHILE;
  CLOSE activity;
END$$
DELIMITER ;
