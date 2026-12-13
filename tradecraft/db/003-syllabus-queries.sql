-- ALTER (run once)
ALTER TABLE students ADD COLUMN phone VARCHAR(15);
ALTER TABLE students DROP COLUMN phone;
-- HAVING
SELECT skill_id, COUNT(*) AS teachers FROM student_skills
WHERE kind='teaches' GROUP BY skill_id HAVING COUNT(*) > 1;
-- RIGHT JOIN
SELECT s.name, b.id FROM bookings b RIGHT JOIN students s ON s.id=b.teacher_id;
-- FULL OUTER JOIN (MySQL has none, so emulate with UNION)
SELECT s.name, b.id FROM students s LEFT JOIN bookings b ON s.id=b.teacher_id
UNION
SELECT s.name, b.id FROM students s RIGHT JOIN bookings b ON s.id=b.teacher_id;
-- UNION
SELECT skill_id FROM student_skills WHERE kind='teaches'
UNION SELECT skill_id FROM student_skills WHERE kind='learning';
-- INTERSECT (MySQL 8.0.31+)
SELECT skill_id FROM student_skills WHERE kind='teaches'
INTERSECT SELECT skill_id FROM student_skills WHERE kind='learning';
-- EXCEPT (MySQL's form of MINUS, 8.0.31+)
SELECT skill_id FROM student_skills WHERE kind='learning'
EXCEPT SELECT skill_id FROM student_skills WHERE kind='teaches';
-- DCL
CREATE USER IF NOT EXISTS 'tc_reader'@'localhost' IDENTIFIED BY 'Reader#2026';
GRANT SELECT ON tradecraft.teacher_portfolio TO 'tc_reader'@'localhost';
REVOKE SELECT ON tradecraft.teacher_portfolio FROM 'tc_reader'@'localhost';
-- Transaction with SAVEPOINT
START TRANSACTION;
UPDATE students SET bio='draft' WHERE id='rishabh';
SAVEPOINT s1;
UPDATE students SET study_year='x' WHERE id='rishabh';
ROLLBACK TO SAVEPOINT s1;
ROLLBACK;
-- Teachers who have never been booked
SELECT name FROM students
WHERE id IN (SELECT student_id FROM student_skills WHERE kind='teaches')
  AND id NOT IN (SELECT teacher_id FROM bookings);