import {
  type CreationOptional,
  DataTypes,
  type ForeignKey,
  type InferAttributes,
  type InferCreationAttributes,
  Model,
} from 'sequelize';
import { sequelize } from '../../../config/database.js';

export class CounselingAttachment extends Model<
  InferAttributes<CounselingAttachment>,
  InferCreationAttributes<CounselingAttachment>
> {
  declare id: CreationOptional<string>;
  declare case_id: ForeignKey<string>;
  declare session_id: CreationOptional<ForeignKey<string> | null>;
  declare uploaded_by: ForeignKey<string>;
  declare file_name: string;
  declare file_path: string;
  declare file_type: CreationOptional<string | null>;
  declare file_size: CreationOptional<string | null>;
  declare create_at: CreationOptional<Date>;
  declare update_at: CreationOptional<Date>;
  declare delete_at: CreationOptional<Date | null>;
}

CounselingAttachment.init(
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
    uploaded_by: {
      type: DataTypes.BIGINT,
      allowNull: false,
    },
    file_name: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    file_path: {
      type: DataTypes.STRING(500),
      allowNull: false,
    },
    file_type: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    file_size: {
      type: DataTypes.BIGINT,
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
    modelName: 'CounselingAttachment',
    tableName: 'counseling_attachments',
  },
);
