import {
  type CreationOptional,
  DataTypes,
  type ForeignKey,
  type InferAttributes,
  type InferCreationAttributes,
  Model,
} from 'sequelize';
import { sequelize } from '../../../config/database.js';

export class CounselingFollowup extends Model<
  InferAttributes<CounselingFollowup>,
  InferCreationAttributes<CounselingFollowup>
> {
  declare id: CreationOptional<string>;
  declare case_id: ForeignKey<string>;
  declare session_id: CreationOptional<ForeignKey<string> | null>;
  declare counselor_id: ForeignKey<string>;
  declare followup_date: string;
  declare description: string;
  declare evaluation: CreationOptional<string | null>;
  declare next_followup_date: CreationOptional<string | null>;
  declare is_completed: CreationOptional<boolean>;
  declare create_at: CreationOptional<Date>;
  declare update_at: CreationOptional<Date>;
  declare delete_at: CreationOptional<Date | null>;
}

CounselingFollowup.init(
  {
    id: {
      type: DataTypes.BIGINT,
      primaryKey: true,
      autoIncrement: true,
    },
    case_id: {
      type: DataTypes.BIGINT,
      allowNull: false,
    },
    session_id: {
      type: DataTypes.BIGINT,
      allowNull: true,
    },
    counselor_id: {
      type: DataTypes.BIGINT,
      allowNull: false,
    },
    followup_date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    evaluation: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    next_followup_date: {
      type: DataTypes.DATEONLY,
      allowNull: true,
    },
    is_completed: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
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
    modelName: 'CounselingFollowup',
    tableName: 'counseling_followups',
  },
);
