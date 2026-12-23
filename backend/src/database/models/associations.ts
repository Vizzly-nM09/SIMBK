import { AcademicYear } from './lookup/academicYear.model.js';
import { CasePriority } from './lookup/casePriority.model.js';
import { CaseStatus } from './lookup/caseStatus.model.js';
import { CounselingCategory } from './lookup/counselingCategory.model.js';
import { CounselingMethod } from './lookup/counselingMethod.model.js';
import { Gender } from './lookup/gender.model.js';
import { ReferralSource } from './lookup/referralSource.model.js';
import { Role } from './lookup/role.model.js';
import { SessionOutcome } from './lookup/sessionOutcome.model.js';
import { Classroom } from './master/classroom.model.js';
import { Student } from './master/student.model.js';
import { StudentClassHistory } from './master/studentClassHistory.model.js';
import { Teacher } from './master/teacher.model.js';
import { User } from './master/user.model.js';
import { CounselingAppointment } from './transactional/counselingAppointment.model.js';
import { CounselingAttachment } from './transactional/counselingAttachment.model.js';
import { CounselingCase } from './transactional/counselingCase.model.js';
import { CounselingFollowup } from './transactional/counselingFollowup.model.js';
import { CounselingNote } from './transactional/counselingNote.model.js';
import { CounselingSession } from './transactional/counselingSession.model.js';
import { Notification } from './transactional/notification.model.js';

let associationsInitialized = false;

export function initAssociations(): void {
  if (associationsInitialized) {
    return;
  }
  associationsInitialized = true;

  // =========================================================================
  // Batch 2: Master Tables Associations (9 Foreign Keys)
  // =========================================================================

  // 1. users.role_id -> roles.id
  Role.hasMany(User, { foreignKey: 'role_id', as: 'users' });
  User.belongsTo(Role, { foreignKey: 'role_id', as: 'role' });

  // 2. teachers.gender_id -> genders.id
  Gender.hasMany(Teacher, { foreignKey: 'gender_id', as: 'teachers' });
  Teacher.belongsTo(Gender, { foreignKey: 'gender_id', as: 'gender' });

  // 3. teachers.user_id -> users.id (1:1 optional)
  User.hasOne(Teacher, { foreignKey: 'user_id', as: 'teacher_profile' });
  Teacher.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

  // 4. students.gender_id -> genders.id
  Gender.hasMany(Student, { foreignKey: 'gender_id', as: 'students' });
  Student.belongsTo(Gender, { foreignKey: 'gender_id', as: 'gender' });

  // 5. students.user_id -> users.id (1:1 optional)
  User.hasOne(Student, { foreignKey: 'user_id', as: 'student_profile' });
  Student.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

  // 6. classrooms.academic_year_id -> academic_years.id
  AcademicYear.hasMany(Classroom, {
    foreignKey: 'academic_year_id',
    as: 'classrooms',
  });
  Classroom.belongsTo(AcademicYear, {
    foreignKey: 'academic_year_id',
    as: 'academic_year',
  });

  // 7. classrooms.homeroom_teacher_id -> teachers.id
  Teacher.hasMany(Classroom, {
    foreignKey: 'homeroom_teacher_id',
    as: 'homeroom_classrooms',
  });
  Classroom.belongsTo(Teacher, {
    foreignKey: 'homeroom_teacher_id',
    as: 'homeroom_teacher',
  });

  // 8. student_class_histories.student_id -> students.id
  Student.hasMany(StudentClassHistory, {
    foreignKey: 'student_id',
    as: 'class_histories',
  });
  StudentClassHistory.belongsTo(Student, {
    foreignKey: 'student_id',
    as: 'student',
  });

  // 9. student_class_histories.classroom_id -> classrooms.id
  Classroom.hasMany(StudentClassHistory, {
    foreignKey: 'classroom_id',
    as: 'student_histories',
  });
  StudentClassHistory.belongsTo(Classroom, {
    foreignKey: 'classroom_id',
    as: 'classroom',
  });

  // =========================================================================
  // Batch 3: Transactional Tables Associations (25 Foreign Keys)
  // =========================================================================

  // --- counseling_cases (7 FKs) ---
  // 10. counseling_cases.student_id -> students.id
  Student.hasMany(CounselingCase, {
    foreignKey: 'student_id',
    as: 'counseling_cases',
  });
  CounselingCase.belongsTo(Student, {
    foreignKey: 'student_id',
    as: 'student',
  });

  // 11. counseling_cases.category_id -> counseling_categories.id
  CounselingCategory.hasMany(CounselingCase, {
    foreignKey: 'category_id',
    as: 'counseling_cases',
  });
  CounselingCase.belongsTo(CounselingCategory, {
    foreignKey: 'category_id',
    as: 'category',
  });

  // 12. counseling_cases.status_id -> case_statuses.id
  CaseStatus.hasMany(CounselingCase, {
    foreignKey: 'status_id',
    as: 'counseling_cases',
  });
  CounselingCase.belongsTo(CaseStatus, {
    foreignKey: 'status_id',
    as: 'status',
  });

  // 13. counseling_cases.priority_id -> case_priorities.id
  CasePriority.hasMany(CounselingCase, {
    foreignKey: 'priority_id',
    as: 'counseling_cases',
  });
  CounselingCase.belongsTo(CasePriority, {
    foreignKey: 'priority_id',
    as: 'priority',
  });

  // 14. counseling_cases.referral_source_id -> referral_sources.id
  ReferralSource.hasMany(CounselingCase, {
    foreignKey: 'referral_source_id',
    as: 'counseling_cases',
  });
  CounselingCase.belongsTo(ReferralSource, {
    foreignKey: 'referral_source_id',
    as: 'referral_source',
  });

  // 15. counseling_cases.counselor_id -> teachers.id
  Teacher.hasMany(CounselingCase, {
    foreignKey: 'counselor_id',
    as: 'counseling_cases',
  });
  CounselingCase.belongsTo(Teacher, {
    foreignKey: 'counselor_id',
    as: 'counselor',
  });

  // 16. counseling_cases.reported_by -> users.id
  User.hasMany(CounselingCase, {
    foreignKey: 'reported_by',
    as: 'reported_cases',
  });
  CounselingCase.belongsTo(User, {
    foreignKey: 'reported_by',
    as: 'reporter',
  });

  // --- counseling_appointments (4 FKs) ---
  // 17. counseling_appointments.student_id -> students.id
  Student.hasMany(CounselingAppointment, {
    foreignKey: 'student_id',
    as: 'appointments',
  });
  CounselingAppointment.belongsTo(Student, {
    foreignKey: 'student_id',
    as: 'student',
  });

  // 18. counseling_appointments.counselor_id -> teachers.id
  Teacher.hasMany(CounselingAppointment, {
    foreignKey: 'counselor_id',
    as: 'appointments',
  });
  CounselingAppointment.belongsTo(Teacher, {
    foreignKey: 'counselor_id',
    as: 'counselor',
  });

  // 19. counseling_appointments.case_id -> counseling_cases.id
  CounselingCase.hasMany(CounselingAppointment, {
    foreignKey: 'case_id',
    as: 'appointments',
  });
  CounselingAppointment.belongsTo(CounselingCase, {
    foreignKey: 'case_id',
    as: 'counseling_case',
  });

  // 20. counseling_appointments.status_id -> case_statuses.id
  CaseStatus.hasMany(CounselingAppointment, {
    foreignKey: 'status_id',
    as: 'appointments',
  });
  CounselingAppointment.belongsTo(CaseStatus, {
    foreignKey: 'status_id',
    as: 'status',
  });

  // --- counseling_sessions (4 FKs) ---
  // 21. counseling_sessions.case_id -> counseling_cases.id
  CounselingCase.hasMany(CounselingSession, {
    foreignKey: 'case_id',
    as: 'sessions',
  });
  CounselingSession.belongsTo(CounselingCase, {
    foreignKey: 'case_id',
    as: 'counseling_case',
  });

  // 22. counseling_sessions.counselor_id -> teachers.id
  Teacher.hasMany(CounselingSession, {
    foreignKey: 'counselor_id',
    as: 'counseling_sessions',
  });
  CounselingSession.belongsTo(Teacher, {
    foreignKey: 'counselor_id',
    as: 'counselor',
  });

  // 23. counseling_sessions.method_id -> counseling_methods.id
  CounselingMethod.hasMany(CounselingSession, {
    foreignKey: 'method_id',
    as: 'counseling_sessions',
  });
  CounselingSession.belongsTo(CounselingMethod, {
    foreignKey: 'method_id',
    as: 'method',
  });

  // 24. counseling_sessions.outcome_id -> session_outcomes.id
  SessionOutcome.hasMany(CounselingSession, {
    foreignKey: 'outcome_id',
    as: 'counseling_sessions',
  });
  CounselingSession.belongsTo(SessionOutcome, {
    foreignKey: 'outcome_id',
    as: 'outcome',
  });

  // --- counseling_notes (3 FKs) ---
  // 25. counseling_notes.case_id -> counseling_cases.id
  CounselingCase.hasMany(CounselingNote, {
    foreignKey: 'case_id',
    as: 'notes',
  });
  CounselingNote.belongsTo(CounselingCase, {
    foreignKey: 'case_id',
    as: 'counseling_case',
  });

  // 26. counseling_notes.session_id -> counseling_sessions.id
  CounselingSession.hasMany(CounselingNote, {
    foreignKey: 'session_id',
    as: 'notes',
  });
  CounselingNote.belongsTo(CounselingSession, {
    foreignKey: 'session_id',
    as: 'session',
  });

  // 27. counseling_notes.counselor_id -> teachers.id
  Teacher.hasMany(CounselingNote, {
    foreignKey: 'counselor_id',
    as: 'counseling_notes',
  });
  CounselingNote.belongsTo(Teacher, {
    foreignKey: 'counselor_id',
    as: 'counselor',
  });

  // --- counseling_followups (3 FKs) ---
  // 28. counseling_followups.case_id -> counseling_cases.id
  CounselingCase.hasMany(CounselingFollowup, {
    foreignKey: 'case_id',
    as: 'followups',
  });
  CounselingFollowup.belongsTo(CounselingCase, {
    foreignKey: 'case_id',
    as: 'counseling_case',
  });

  // 29. counseling_followups.session_id -> counseling_sessions.id
  CounselingSession.hasMany(CounselingFollowup, {
    foreignKey: 'session_id',
    as: 'followups',
  });
  CounselingFollowup.belongsTo(CounselingSession, {
    foreignKey: 'session_id',
    as: 'session',
  });

  // 30. counseling_followups.counselor_id -> teachers.id
  Teacher.hasMany(CounselingFollowup, {
    foreignKey: 'counselor_id',
    as: 'counseling_followups',
  });
  CounselingFollowup.belongsTo(Teacher, {
    foreignKey: 'counselor_id',
    as: 'counselor',
  });

  // --- counseling_attachments (3 FKs) ---
  // 31. counseling_attachments.case_id -> counseling_cases.id
  CounselingCase.hasMany(CounselingAttachment, {
    foreignKey: 'case_id',
    as: 'attachments',
  });
  CounselingAttachment.belongsTo(CounselingCase, {
    foreignKey: 'case_id',
    as: 'counseling_case',
  });

  // 32. counseling_attachments.session_id -> counseling_sessions.id
  CounselingSession.hasMany(CounselingAttachment, {
    foreignKey: 'session_id',
    as: 'attachments',
  });
  CounselingAttachment.belongsTo(CounselingSession, {
    foreignKey: 'session_id',
    as: 'session',
  });

  // 33. counseling_attachments.uploaded_by -> users.id
  User.hasMany(CounselingAttachment, {
    foreignKey: 'uploaded_by',
    as: 'uploaded_attachments',
  });
  CounselingAttachment.belongsTo(User, {
    foreignKey: 'uploaded_by',
    as: 'uploader',
  });

  // --- notifications (1 FK) ---
  // 34. notifications.user_id -> users.id
  User.hasMany(Notification, {
    foreignKey: 'user_id',
    as: 'notifications',
  });
  Notification.belongsTo(User, {
    foreignKey: 'user_id',
    as: 'user',
  });
}
