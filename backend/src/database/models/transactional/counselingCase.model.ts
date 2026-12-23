import {
  type CreationOptional,
  DataTypes,
  type ForeignKey,
  type InferAttributes,
  type InferCreationAttributes,
  Model,
} from 'sequelize';
import { sequelize } from '../../../config/database.js';

export class CounselingCase extends Model<
  InferAttributes<CounselingCase>,
  InferCreationAttributes<CounselingCase>
> {
  declare id: CreationOptional<string>;
  declare case_number: string;
  declare student_id: ForeignKey<string>;
  declare category_id: ForeignKey<string>;
  declare status_id: ForeignKey<string>;
  declare priority_id: ForeignKey<string>;
  declare referral_source_id: CreationOptional<ForeignKey<string> | null>;
  declare counselor_id: ForeignKey<string>;
  declare reported_by: CreationOptional<ForeignKey<string> | null>;
  declare title: string;
  declare description: string;
  declare incident_date: CreationOptional<string | null>;
  declare reported_date: string;
  declare resolution_date: CreationOptional<string | null>;
  declare create_at: CreationOptional<Date>;
  declare update_at: CreationOptional<Date>;
  declare delete_at: CreationOptional<Date | null>;
}

CounselingCase.init(
  {
    id: {
      type: DataTypes.BIGINT,
      primaryKey: true,
      autoIncrement: true,
    },
    case_number: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    student_id: {
      type: DataTypes.BIGINT,
      allowNull: false,
    },
    category_id: {
      type: DataTypes.BIGINT,
      allowNull: false,
    },
    status_id: {
      type: DataTypes.BIGINT,
      allowNull: false,
    },
    priority_id: {
      type: DataTypes.BIGINT,
      allowNull: false,
    },
    referral_source_id: {
      type: DataTypes.BIGINT,
      allowNull: true,
    },
    counselor_id: {
      type: DataTypes.BIGINT,
      allowNull: false,
    },
    reported_by: {
      type: DataTypes.BIGINT,
      allowNull: true,
    },
    title: {
      type: DataTypes.STRING(200),
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    incident_date: {
      type: DataTypes.DATEONLY,
      allowNull: true,
    },
    reported_date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    resolution_date: {
      type: DataTypes.DATEONLY,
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
    modelName: 'CounselingCase',
    tableName: 'counseling_cases',
  },
);
