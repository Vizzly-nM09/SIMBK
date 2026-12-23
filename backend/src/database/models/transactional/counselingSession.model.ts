import {
  type CreationOptional,
  DataTypes,
  type ForeignKey,
  type InferAttributes,
  type InferCreationAttributes,
  Model,
} from 'sequelize';
import { sequelize } from '../../../config/database.js';

export class CounselingSession extends Model<
  InferAttributes<CounselingSession>,
  InferCreationAttributes<CounselingSession>
> {
  declare id: CreationOptional<string>;
  declare case_id: ForeignKey<string>;
  declare counselor_id: ForeignKey<string>;
  declare method_id: ForeignKey<string>;
  declare outcome_id: CreationOptional<ForeignKey<string> | null>;
  declare session_number: number;
  declare session_date: string;
  declare start_time: CreationOptional<string | null>;
  declare end_time: CreationOptional<string | null>;
  declare location: CreationOptional<string | null>;
  declare discussion: CreationOptional<string | null>;
  declare result: CreationOptional<string | null>;
  declare create_at: CreationOptional<Date>;
  declare update_at: CreationOptional<Date>;
  declare delete_at: CreationOptional<Date | null>;
}

CounselingSession.init(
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
    counselor_id: {
      type: DataTypes.BIGINT,
      allowNull: false,
    },
    method_id: {
      type: DataTypes.BIGINT,
      allowNull: false,
    },
    outcome_id: {
      type: DataTypes.BIGINT,
      allowNull: true,
    },
    session_number: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    session_date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    start_time: {
      type: DataTypes.TIME,
      allowNull: true,
    },
    end_time: {
      type: DataTypes.TIME,
      allowNull: true,
    },
    location: {
      type: DataTypes.STRING(150),
      allowNull: true,
    },
    discussion: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    result: {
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
    modelName: 'CounselingSession',
    tableName: 'counseling_sessions',
  },
);
