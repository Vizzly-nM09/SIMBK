import { sequelize } from '../../config/database.js';
import { initAssociations } from './associations.js';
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

initAssociations();

export {
  sequelize,
  initAssociations,
  // Batch 1: Lookup Models (9)
  Role,
  Gender,
  AcademicYear,
  CounselingCategory,
  CaseStatus,
  CasePriority,
  ReferralSource,
  CounselingMethod,
  SessionOutcome,
  // Batch 2: Master Models (5)
  User,
  Teacher,
  Student,
  Classroom,
  StudentClassHistory,
  // Batch 3: Transactional Models (7)
  CounselingCase,
  CounselingAppointment,
  CounselingSession,
  CounselingNote,
  CounselingFollowup,
  CounselingAttachment,
  Notification,
};
