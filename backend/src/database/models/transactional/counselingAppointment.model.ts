import {
  type CreationOptional,
  DataTypes,
  type ForeignKey,
  type InferAttributes,
  type InferCreationAttributes,
  Model,
} from 'sequelize';
import { sequelize } from '../../../config/database.js';

export class CounselingAppointment extends Model<
  InferAttributes<CounselingAppointment>,
  InferCreationAttributes<CounselingAppointment>
> {
  declare id: CreationOptional<string>;
  declare student_id: ForeignKey<string>;
  declare counselor_id: ForeignKey<string>;
  declare case_id: CreationOptional<ForeignKey<string> | null>;
  declare appointment_date: string;
  declare start_time: string;
  declare end_time: string;
  declare purpose: CreationOptional<string | null>;
  declare status_id: ForeignKey<string>;
  declare notes: CreationOptional<string | null>;
  declare create_at: CreationOptional<Date>;
  declare update_at: CreationOptional<Date>;
  declare delete_at: CreationOptional<Date | null>;
}

CounselingAppointment.init(
  {
    id: {
      type: DataTypes.BIGINT,
      primaryKey: true,
      autoIncrement: true,
    },
    student_id: {
      type: DataTypes.BIGINT,
      allowNull: false,
    },
    counselor_id: {
      type: DataTypes.BIGINT,
      allowNull: false,
    },
    case_id: {
      type: DataTypes.BIGINT,
      allowNull: true,
    },
    appointment_date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    start_time: {
      type: DataTypes.TIME,
      allowNull: false,
    },
    end_time: {
      type: DataTypes.TIME,
      allowNull: false,
    },
    purpose: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    status_id: {
      type: DataTypes.BIGINT,
      allowNull: false,
    },
    notes: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    create_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    update_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    delete_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  },
  {
    sequelize,
    modelName: 'CounselingAppointment',
    tableName: 'counseling_appointments',
  },
);
